const express = require('express');
const { body } = require('express-validator');
const LostItem = require('../models/LostItem');
const { ITEM_CATEGORIES, ROLES } = require('../constants/domain');
const { authenticate } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/security');
const { upload, hasValidImageMagicBytes } = require('../middleware/upload');
const { validateImageWithAI, embedTextWithAI } = require('../services/aiClient');
const { uploadItemImage } = require('../config/cloudinary');
const { matchLostItemAgainstFoundInventory } = require('../services/matchingService');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

router.post(
  '/',
  authenticate,
  upload.single('image'),
  [
    body('title').trim().isLength({ min: 3, max: 140 }).withMessage('Item name is required (3-140 chars).'),
    body('description')
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage('Description must be at least 10 characters.'),
    body('category').isIn(ITEM_CATEGORIES).withMessage('Valid category is required.'),
    body('color').trim().isLength({ min: 2, max: 60 }).withMessage('Color is required.'),
    body('brand').optional().trim().isLength({ max: 80 }),
    body('distinctiveFeatures').optional().trim().isLength({ max: 500 }),
    body('privateProofNotes').optional().trim().isLength({ max: 600 }),
    body('lastSeenLocation')
      .trim()
      .isLength({ min: 2, max: 160 })
      .withMessage('Last-seen location is required.'),
    body('lostDate').isISO8601().withMessage('Approximate lost date is required.'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const {
        title,
        description,
        category,
        color,
        brand,
        distinctiveFeatures,
        privateProofNotes,
        lastSeenLocation,
        lostDate,
      } = req.body;

      let exampleImageUrl = '';
      let exampleImagePublicId = '';
      let imageMetadata = {};
      let clipVector = [];
      let textVector = [];
      let aiValidation = null;

      if (req.file) {
        if (!hasValidImageMagicBytes(req.file.buffer)) {
          return res.status(400).json({ message: 'Uploaded example file is not a valid image.' });
        }

        aiValidation = await validateImageWithAI({
          buffer: req.file.buffer,
          filename: req.file.originalname,
          mimetype: req.file.mimetype,
          title,
          description,
          category,
          color,
          brand: brand || '',
          distinctiveFeatures: distinctiveFeatures || '',
          location: lastSeenLocation,
        });

        if (!aiValidation.accepted) {
          return res.status(422).json({
            message: 'AI Image Validation rejected the example photograph.',
            aiValidation,
          });
        }

        const uploaded = await uploadItemImage(
          req.file.buffer,
          req.file.mimetype,
          'campuscare/lost-examples'
        );
        exampleImageUrl = uploaded.url;
        exampleImagePublicId = uploaded.publicId;
        imageMetadata = {
          width: aiValidation.width,
          height: aiValidation.height,
          format: aiValidation.format,
          qualityScore: aiValidation.qualityScore,
          consistencyScore: aiValidation.consistencyScore,
          aiValidated: true,
          aiMode: aiValidation.mode,
          aiTags: aiValidation.aiTags || [],
          detectedObjects: aiValidation.detectedObjects || [],
        };
        clipVector = aiValidation.clipEmbedding || [];
        textVector = aiValidation.textEmbedding || [];
      } else {
        const textRes = await embedTextWithAI({
          title,
          description,
          category,
          color,
          brand: brand || '',
          distinctiveFeatures: distinctiveFeatures || '',
          location: lastSeenLocation,
        });
        textVector = textRes.textEmbedding || [];
      }

      const lostItem = await LostItem.create({
        title,
        description,
        category,
        color,
        brand: brand || 'Unknown',
        distinctiveFeatures: distinctiveFeatures || '',
        privateProofNotes: privateProofNotes || '',
        lastSeenLocation,
        lostDate: new Date(lostDate),
        exampleImageUrl,
        exampleImagePublicId,
        imageMetadata,
        embeddings: {
          clipVector,
          textVector,
        },
        status: 'searching',
        reportedBy: req.user._id,
      });

      let matchesQueued = [];
      try {
        matchesQueued = await matchLostItemAgainstFoundInventory(lostItem._id);
      } catch (matchErr) {
        console.warn('[Matching] Lost-item matching deferred:', matchErr.message);
      }

      await recordAudit({
        actorId: req.user._id,
        action: 'LOST_ITEM_REPORTED',
        targetType: 'LostItem',
        targetId: lostItem._id,
        details: { category, matchesQueued: matchesQueued.length },
        req,
      });

      const populated = await LostItem.findById(lostItem._id).populate(
        'reportedBy',
        'name email subRole department'
      );

      return res.status(201).json({
        item: populated,
        aiValidation,
        matchesQueuedCount: matchesQueued.length,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/', authenticate, async (req, res, next) => {
  try {
    const { status, category, q, scope } = req.query;
    const isPrivileged =
      req.user.role === ROLES.ADMIN || req.user.role === ROLES.STAFF_SECURITY;

    const filter = {};
    if (!isPrivileged || scope === 'mine') {
      filter.reportedBy = req.user._id;
    }
    if (status && status !== 'all') filter.status = status;
    if (category && category !== 'All') filter.category = category;
    if (q && q.trim()) {
      const rx = { $regex: q.trim(), $options: 'i' };
      filter.$or = [{ title: rx }, { description: rx }, { brand: rx }, { lastSeenLocation: rx }];
    }

    const items = await LostItem.find(filter)
      .populate('reportedBy', 'name email subRole campusId department')
      .sort({ createdAt: -1 })
      .limit(60);

    return res.json({ items });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const item = await LostItem.findById(req.params.id).populate(
      'reportedBy',
      'name email subRole campusId department'
    );
    if (!item) {
      return res.status(404).json({ message: 'Lost item report not found.' });
    }
    const isPrivileged =
      req.user.role === ROLES.ADMIN || req.user.role === ROLES.STAFF_SECURITY;
    if (!isPrivileged && String(item.reportedBy._id) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    return res.json({ item });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
