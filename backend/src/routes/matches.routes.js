const express = require('express');
const { body } = require('express-validator');
const LostItem = require('../models/LostItem');
const MatchCandidate = require('../models/MatchCandidate');
const { ROLES } = require('../constants/domain');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/security');
const { notifyUser } = require('../services/notificationService');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

// Student / Faculty: view admin-approved matches for their own lost items + pending count
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const myLostItems = await LostItem.find({ reportedBy: req.user._id }).select('_id');
    const lostIds = myLostItems.map((i) => i._id);

    const [approvedMatches, pendingAdminCount] = await Promise.all([
      MatchCandidate.find({
        lostItem: { $in: lostIds },
        status: { $in: ['approved', 'claimed', 'recovered'] },
      })
        .populate('lostItem', 'title category color brand lastSeenLocation lostDate status')
        .populate(
          'foundItem',
          'title description category color brand distinctiveFeatures foundLocation custodyLocation foundDate imageUrl status imageMetadata'
        )
        .sort({ 'scores.overallScore': -1, updatedAt: -1 }),
      MatchCandidate.countDocuments({
        lostItem: { $in: lostIds },
        status: 'pending_admin',
      }),
    ]);

    return res.json({
      matches: approvedMatches,
      pendingAdminCount,
    });
  } catch (err) {
    return next(err);
  }
});

// Admin & Staff: inspect AI match candidate queue
router.get(
  '/admin/queue',
  authenticate,
  authorizeRoles(ROLES.ADMIN, ROLES.STAFF_SECURITY),
  async (req, res, next) => {
    try {
      const { status } = req.query;
      const filter = {};
      if (status && status !== 'all') {
        filter.status = status;
      }

      const matches = await MatchCandidate.find(filter)
        .populate({
          path: 'lostItem',
          populate: { path: 'reportedBy', select: 'name email subRole campusId department' },
        })
        .populate({
          path: 'foundItem',
          populate: { path: 'reportedBy', select: 'name email subRole campusId department' },
        })
        .populate('reviewedBy', 'name role')
        .sort({ 'scores.overallScore': -1, createdAt: -1 })
        .limit(80);

      return res.json({ matches });
    } catch (err) {
      return next(err);
    }
  }
);

// Admin: approve or reject an AI match candidate
router.patch(
  '/:id/review',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  [
    body('decision').isIn(['approved', 'rejected']).withMessage('Decision must be approved or rejected.'),
    body('reviewNotes').optional().trim().isLength({ max: 600 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { decision, reviewNotes } = req.body;

      const match = await MatchCandidate.findById(req.params.id)
        .populate({
          path: 'lostItem',
          populate: { path: 'reportedBy', select: 'name email' },
        })
        .populate('foundItem', 'title foundLocation custodyLocation');

      if (!match) {
        return res.status(404).json({ message: 'Match candidate not found.' });
      }

      match.status = decision;
      match.reviewedBy = req.user._id;
      match.reviewNotes = reviewNotes || '';
      match.reviewedAt = new Date();
      await match.save();

      if (decision === 'approved') {
        await LostItem.updateOne(
          { _id: match.lostItem._id, status: { $in: ['searching', 'match_pending_review'] } },
          { $set: { status: 'match_approved' } }
        );

        const owner = match.lostItem.reportedBy;
        if (owner) {
          const pct = Math.round((match.scores?.overallScore || 0) * 100);
          await notifyUser({
            user: owner,
            type: 'match_approved',
            title: `Potential Match Found: ${match.lostItem.title}`,
            message: `An administrator verified a ${pct}% AI match for your lost "${match.lostItem.title}" (found near ${match.foundItem.foundLocation}). Open Potential Matches to review and submit your ownership claim.`,
            link: '/matches',
            relatedItemId: match.foundItem._id,
            relatedMatchId: match._id,
            sendMail: true,
          });
        }
      } else {
        // Check if any other pending/approved matches remain for this lost item
        const remaining = await MatchCandidate.countDocuments({
          lostItem: match.lostItem._id,
          status: { $in: ['pending_admin', 'approved'] },
        });
        if (remaining === 0) {
          await LostItem.updateOne(
            { _id: match.lostItem._id, status: 'match_pending_review' },
            { $set: { status: 'searching' } }
          );
        }
      }

      await recordAudit({
        actorId: req.user._id,
        action: decision === 'approved' ? 'MATCH_APPROVED' : 'MATCH_REJECTED',
        targetType: 'MatchCandidate',
        targetId: match._id,
        details: { overallScore: match.scores?.overallScore, reviewNotes: match.reviewNotes },
        req,
      });

      return res.json({ match });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
