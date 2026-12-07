const express = require('express');
const { body, query } = require('express-validator');
const FoundItem = require('../models/FoundItem');
const { ITEM_CATEGORIES, ROLES } = require('../constants/domain');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/security');
const { upload, hasValidImageMagicBytes } = require('../middleware/upload');
const { validateImageWithAI } = require('../services/aiClient');
const { uploadItemImage } = require('../config/cloudinary');
const { matchFoundItemAgainstLostReports } = require('../services/matchingService');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

router.post(
  '/',
  authenticate,
  upload.single('image'),
  [
    body('title').trim().isLength({ min: 3, max: 140 }).withMessage('Item title is required (3-140 chars).'),
    body('description')
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage('Description must be at least 10 characters.'),
    body('category').isIn(ITEM_CATEGORIES).withMessage('Valid category is required.'),
    body('color').trim().isLength({ min: 2, max: 60 }).withMessage('Color is required.'),
    body('brand').optional().trim().isLength({ max: 80 }),
    body('distinctiveFeatures').optional().trim().isLength({ max: 500 }),
    body('foundLocation').trim().isLength({ min: 2, max: 160 }).withMessage('Found location is required.'),
    body('custodyLocation').optional().trim().isLength({ max: 160 }),
    body('foundDate').optional().isISO8601().withMessage('Found date must be a valid date.'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'A photograph of the found item is required.' });
      }
      if (!hasValidImageMagicBytes(req.file.buffer)) {
        return res.status(400).json({ message: 'Uploaded file failed binary image verification.' });
      }

      const {
        title,
        description,
        category,
        color,
        brand,
        distinctiveFeatures,
        foundLocation,
        custodyLocation,
        foundDate,
      } = req.body;

      // 1. Validate photo via independent Python AI microservice
      const aiValidation = await validateImageWithAI({
        buffer: req.file.buffer,
        filename: req.file.originalname,
        mimetype: req.file.mimetype,
        title,
        description,
        category,
        color,
        brand: brand || '',
        distinctiveFeatures: distinctiveFeatures || '',
        location: foundLocation,
      });

      if (!aiValidation.accepted) {
        return res.status(422).json({
          message: 'AI Image Validation rejected this photograph.',
          aiValidation,
        });
      }

      // 2. Upload accepted photo to Cloudinary (or local dev fallback)
      const uploaded = await uploadItemImage(
        req.file.buffer,
        req.file.mimetype,
        'campuscare/found-items'
      );

      // 3. Store metadata + embeddings in MongoDB
      const defaultCustody =
        req.user.role === ROLES.STAFF_SECURITY || req.user.role === ROLES.ADMIN
          ? 'Main Campus Security Desk'
          : `Reported by ${req.user.name} (Pending Desk Drop-off)`;

      const foundItem = await FoundItem.create({
        title,
        description,
        category,
        color,
        brand: brand || 'Unknown',
        distinctiveFeatures: distinctiveFeatures || '',
        foundLocation,
        custodyLocation: custodyLocation || defaultCustody,
        foundDate: foundDate ? new Date(foundDate) : new Date(),
        imageUrl: uploaded.url,
        imagePublicId: uploaded.publicId,
        imageStorage: uploaded.storage,
        imageMetadata: {
          width: aiValidation.width,
          height: aiValidation.height,
          format: aiValidation.format,
          qualityScore: aiValidation.qualityScore,
          consistencyScore: aiValidation.consistencyScore,
          blurScore: aiValidation.blurScore,
          brightnessScore: aiValidation.brightnessScore,
          aiValidated: true,
          aiMode: aiValidation.mode,
          aiTags: aiValidation.aiTags || [],
          detectedObjects: aiValidation.detectedObjects || [],
          warnings: aiValidation.warnings || [],
        },
        embeddings: {
          clipVector: aiValidation.clipEmbedding || [],
          textVector: aiValidation.textEmbedding || [],
        },
        status: 'available',
        reportedBy: req.user._id,
      });

      // 4. Trigger AI matching against existing lost-item reports
      let matchesQueued = [];
      try {
        matchesQueued = await matchFoundItemAgainstLostReports(foundItem._id);
      } catch (matchErr) {
        console.warn('[Matching] Found-item matching deferred:', matchErr.message);
      }

      await recordAudit({
        actorId: req.user._id,
        action: 'FOUND_ITEM_REPORTED',
        targetType: 'FoundItem',
        targetId: foundItem._id,
        details: { category, matchesQueued: matchesQueued.length },
        req,
      });

      const safeItem = await FoundItem.findById(foundItem._id).populate(
        'reportedBy',
        'name subRole department'
      );

      return res.status(201).json({
        item: safeItem,
        aiValidation: {
          accepted: aiValidation.accepted,
          mode: aiValidation.mode,
          qualityScore: aiValidation.qualityScore,
          consistencyScore: aiValidation.consistencyScore,
          detectedObjects: aiValidation.detectedObjects,
          aiTags: aiValidation.aiTags,
          warnings: aiValidation.warnings,
        },
        matchesQueuedCount: matchesQueued.length,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/',
  authenticate,
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 50 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { q, category, color, location, status, mine } = req.query;
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 18;

      const filter = {};
      if (category && category !== 'All') filter.category = category;
      if (color) filter.color = { $regex: color.trim(), $options: 'i' };
      if (location) filter.foundLocation = { $regex: location.trim(), $options: 'i' };
      if (status && status !== 'all') {
        filter.status = status;
      } else if (!mine && req.user.role === ROLES.STUDENT_FACULTY) {
        // Browse shows active/claimable items by default
        filter.status = { $in: ['available', 'matched', 'claim_pending'] };
      }
      if (mine === 'true') {
        filter.reportedBy = req.user._id;
      }
      if (q && q.trim()) {
        const rx = { $regex: q.trim(), $options: 'i' };
        filter.$or = [
          { title: rx },
          { description: rx },
          { brand: rx },
          { color: rx },
          { foundLocation: rx },
          { distinctiveFeatures: rx },
          { 'imageMetadata.aiTags': rx },
        ];
      }

      const [items, total] = await Promise.all([
        FoundItem.find(filter)
          .populate('reportedBy', 'name subRole department')
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        FoundItem.countDocuments(filter),
      ]);

      return res.json({
        items,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit) || 1,
        },
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const item = await FoundItem.findById(req.params.id).populate(
      'reportedBy',
      'name subRole department'
    );
    if (!item) {
      return res.status(404).json({ message: 'Found item not found.' });
    }
    return res.json({ item });
  } catch (err) {
    return next(err);
  }
});

router.patch(
  '/:id',
  authenticate,
  authorizeRoles(ROLES.STAFF_SECURITY, ROLES.ADMIN),
  [
    body('custodyLocation').optional().trim().isLength({ min: 2, max: 160 }),
    body('status')
      .optional()
      .isIn(['available', 'matched', 'claim_pending', 'recovered', 'archived']),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const updates = {};
      if (req.body.custodyLocation) updates.custodyLocation = req.body.custodyLocation;
      if (req.body.status) updates.status = req.body.status;

      const item = await FoundItem.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { new: true }
      ).populate('reportedBy', 'name subRole department');

      if (!item) {
        return res.status(404).json({ message: 'Found item not found.' });
      }

      await recordAudit({
        actorId: req.user._id,
        action: 'FOUND_ITEM_UPDATED',
        targetType: 'FoundItem',
        targetId: item._id,
        details: updates,
        req,
      });

      return res.json({ item });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
