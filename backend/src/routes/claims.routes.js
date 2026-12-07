const crypto = require('crypto');
const express = require('express');
const { body } = require('express-validator');
const Claim = require('../models/Claim');
const FoundItem = require('../models/FoundItem');
const LostItem = require('../models/LostItem');
const MatchCandidate = require('../models/MatchCandidate');
const { ROLES } = require('../constants/domain');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/security');
const { notifyUser } = require('../services/notificationService');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// Submit ownership claim
router.post(
  '/',
  authenticate,
  [
    body('foundItemId').isMongoId().withMessage('Valid found item ID is required.'),
    body('lostItemId').optional({ values: 'falsy' }).isMongoId(),
    body('matchCandidateId').optional({ values: 'falsy' }).isMongoId(),
    body('ownershipProof')
      .trim()
      .isLength({ min: 10, max: 1500 })
      .withMessage('Please provide detailed proof of ownership (at least 10 characters).'),
    body('identifyingDetails').optional().trim().isLength({ max: 1000 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { foundItemId, lostItemId, matchCandidateId, ownershipProof, identifyingDetails } =
        req.body;

      const foundItem = await FoundItem.findById(foundItemId);
      if (!foundItem) {
        return res.status(404).json({ message: 'Found item does not exist.' });
      }
      if (foundItem.status === 'recovered' || foundItem.status === 'archived') {
        return res.status(400).json({ message: 'This item has already been recovered or archived.' });
      }

      const duplicate = await Claim.findOne({
        foundItem: foundItemId,
        claimant: req.user._id,
        status: { $in: ['pending', 'under_review', 'approved'] },
      });
      if (duplicate) {
        return res.status(409).json({
          message: 'You already have an active ownership claim for this item.',
        });
      }

      let resolvedLostId = lostItemId || null;
      if (matchCandidateId) {
        const mc = await MatchCandidate.findById(matchCandidateId);
        if (mc) {
          resolvedLostId = resolvedLostId || mc.lostItem;
          if (mc.status === 'approved') {
            mc.status = 'claimed';
            await mc.save();
          }
        }
      }

      const claim = await Claim.create({
        foundItem: foundItem._id,
        lostItem: resolvedLostId,
        matchCandidate: matchCandidateId || null,
        claimant: req.user._id,
        ownershipProof,
        identifyingDetails: identifyingDetails || '',
        pickupLocation: foundItem.custodyLocation || 'Main Campus Lost & Found Desk',
        status: 'pending',
      });

      if (foundItem.status === 'available' || foundItem.status === 'matched') {
        foundItem.status = 'claim_pending';
        await foundItem.save();
      }
      if (resolvedLostId) {
        await LostItem.updateOne(
          { _id: resolvedLostId },
          { $set: { status: 'claim_submitted' } }
        );
      }

      await recordAudit({
        actorId: req.user._id,
        action: 'CLAIM_SUBMITTED',
        targetType: 'Claim',
        targetId: claim._id,
        details: { foundItemId: String(foundItem._id) },
        req,
      });

      const populated = await Claim.findById(claim._id)
        .populate('foundItem', 'title category color imageUrl foundLocation custodyLocation status')
        .populate('lostItem', 'title status');

      return res.status(201).json({ claim: populated });
    } catch (err) {
      return next(err);
    }
  }
);

// My claims
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .populate(
        'foundItem',
        'title description category color brand imageUrl foundLocation custodyLocation status'
      )
      .populate('lostItem', 'title category lostDate status')
      .sort({ createdAt: -1 });

    return res.json({ claims });
  } catch (err) {
    return next(err);
  }
});

// Admin & Staff: view claims queue
router.get(
  '/admin/queue',
  authenticate,
  authorizeRoles(ROLES.ADMIN, ROLES.STAFF_SECURITY),
  async (req, res, next) => {
    try {
      const { status } = req.query;
      const filter = {};
      if (status && status !== 'all') filter.status = status;

      const claims = await Claim.find(filter)
        .populate('claimant', 'name email subRole campusId department phone')
        .populate(
          'foundItem',
          'title description category color brand distinctiveFeatures imageUrl foundLocation custodyLocation status'
        )
        .populate(
          'lostItem',
          'title description distinctiveFeatures privateProofNotes lastSeenLocation lostDate status'
        )
        .populate('reviewedBy', 'name role')
        .populate('confirmedBy', 'name role')
        .sort({ createdAt: -1 })
        .limit(80);

      return res.json({ claims });
    } catch (err) {
      return next(err);
    }
  }
);

// Admin: approve or reject claim
router.patch(
  '/:id/review',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  [
    body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected.'),
    body('reviewNotes').optional().trim().isLength({ max: 600 }),
    body('pickupLocation').optional().trim().isLength({ max: 160 }),
    body('pickupInstructions').optional().trim().isLength({ max: 600 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { decision, reviewNotes, pickupLocation, pickupInstructions } = req.body;

      const claim = await Claim.findById(req.params.id)
        .populate('claimant', 'name email')
        .populate('foundItem', 'title custodyLocation status');

      if (!claim) {
        return res.status(404).json({ message: 'Claim not found.' });
      }
      if (claim.status === 'recovered') {
        return res.status(400).json({ message: 'Claim has already been recovered.' });
      }

      claim.status = decision;
      claim.reviewedBy = req.user._id;
      claim.reviewNotes = reviewNotes || '';
      claim.reviewedAt = new Date();

      if (decision === 'approved') {
        claim.handoverCode = crypto.randomBytes(3).toString('hex').toUpperCase();
        claim.pickupLocation =
          pickupLocation || claim.foundItem.custodyLocation || 'Main Campus Security Desk';
        claim.pickupInstructions =
          pickupInstructions ||
          'Bring your Campus ID card and present this 6-character handover verification code at pickup.';

        await notifyUser({
          user: claim.claimant,
          type: 'claim_update',
          title: `Ownership Claim Approved: ${claim.foundItem.title}`,
          message: `Your ownership claim has been verified! Handover Code: ${claim.handoverCode}. Pickup Location: ${claim.pickupLocation}. ${claim.pickupInstructions}`,
          link: '/claims',
          relatedItemId: claim.foundItem._id,
          sendMail: true,
        });
      } else {
        // Restore foundItem availability if no other active claims exist
        const otherActive = await Claim.countDocuments({
          foundItem: claim.foundItem._id,
          _id: { $ne: claim._id },
          status: { $in: ['pending', 'under_review', 'approved'] },
        });
        if (otherActive === 0) {
          await FoundItem.updateOne(
            { _id: claim.foundItem._id, status: 'claim_pending' },
            { $set: { status: 'available' } }
          );
        }

        await notifyUser({
          user: claim.claimant,
          type: 'claim_update',
          title: `Ownership Claim Update: ${claim.foundItem.title}`,
          message: `Your claim could not be verified at this time.${reviewNotes ? ` Note: ${reviewNotes}` : ''}`,
          link: '/claims',
          relatedItemId: claim.foundItem._id,
          sendMail: true,
        });
      }

      await claim.save();

      await recordAudit({
        actorId: req.user._id,
        action: decision === 'approved' ? 'CLAIM_APPROVED' : 'CLAIM_REJECTED',
        targetType: 'Claim',
        targetId: claim._id,
        details: { reviewNotes: claim.reviewNotes },
        req,
      });

      return res.json({ claim });
    } catch (err) {
      return next(err);
    }
  }
);

// Admin or Staff/Security: verify handover code and mark item as recovered
router.patch(
  '/:id/recover',
  authenticate,
  authorizeRoles(ROLES.ADMIN, ROLES.STAFF_SECURITY),
  [
    body('handoverCode')
      .trim()
      .isLength({ min: 4, max: 12 })
      .withMessage('Handover verification code is required.'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const submittedCode = req.body.handoverCode.trim().toUpperCase();

      const claim = await Claim.findById(req.params.id)
        .populate('claimant', 'name email')
        .populate('foundItem', 'title');

      if (!claim) {
        return res.status(404).json({ message: 'Claim not found.' });
      }
      if (claim.status !== 'approved') {
        return res.status(400).json({ message: 'Only approved claims can complete handover recovery.' });
      }
      if (claim.handoverCode !== submittedCode) {
        return res.status(400).json({ message: 'Invalid handover verification code.' });
      }

      claim.status = 'recovered';
      claim.recoveredAt = new Date();
      claim.confirmedBy = req.user._id;
      await claim.save();

      await FoundItem.updateOne({ _id: claim.foundItem._id }, { $set: { status: 'recovered' } });
      if (claim.lostItem) {
        await LostItem.updateOne({ _id: claim.lostItem }, { $set: { status: 'recovered' } });
      }
      if (claim.matchCandidate) {
        await MatchCandidate.updateOne(
          { _id: claim.matchCandidate },
          { $set: { status: 'recovered' } }
        );
      }

      await notifyUser({
        user: claim.claimant,
        type: 'recovery_confirmed',
        title: `Item Recovered: ${claim.foundItem.title}`,
        message: `Handover confirmed! "${claim.foundItem.title}" has been marked as successfully recovered.`,
        link: '/claims',
        relatedItemId: claim.foundItem._id,
        sendMail: true,
      });

      await recordAudit({
        actorId: req.user._id,
        action: 'ITEM_RECOVERED',
        targetType: 'Claim',
        targetId: claim._id,
        details: { foundItemId: String(claim.foundItem._id) },
        req,
      });

      return res.json({ claim });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
