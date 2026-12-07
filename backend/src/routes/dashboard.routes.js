const express = require('express');
const FoundItem = require('../models/FoundItem');
const LostItem = require('../models/LostItem');
const MatchCandidate = require('../models/MatchCandidate');
const Claim = require('../models/Claim');
const { authenticate } = require('../middleware/auth');
const { checkAiHealth } = require('../services/aiClient');

const router = express.Router();

// Public platform stats for landing page
router.get('/public-stats', async (_req, res, next) => {
  try {
    const [foundCount, lostCount, recoveredCount, aiHealth] = await Promise.all([
      FoundItem.countDocuments(),
      LostItem.countDocuments(),
      FoundItem.countDocuments({ status: 'recovered' }),
      checkAiHealth(),
    ]);
    return res.json({
      foundCount,
      lostCount,
      recoveredCount,
      aiStatus: aiHealth.status || 'unreachable',
      aiMode: aiHealth.mode || 'unknown',
    });
  } catch (err) {
    return next(err);
  }
});

// Authenticated personal dashboard summary
router.get('/summary', authenticate, async (req, res, next) => {
  try {
    const myLostIds = await LostItem.find({ reportedBy: req.user._id }).distinct('_id');

    const [
      myLostCount,
      myFoundCount,
      myApprovedMatchesCount,
      myPendingAdminMatchesCount,
      myClaimsCount,
      campusAvailableFoundCount,
      recentFound,
    ] = await Promise.all([
      LostItem.countDocuments({ reportedBy: req.user._id }),
      FoundItem.countDocuments({ reportedBy: req.user._id }),
      MatchCandidate.countDocuments({
        lostItem: { $in: myLostIds },
        status: { $in: ['approved', 'claimed'] },
      }),
      MatchCandidate.countDocuments({
        lostItem: { $in: myLostIds },
        status: 'pending_admin',
      }),
      Claim.countDocuments({ claimant: req.user._id }),
      FoundItem.countDocuments({ status: { $in: ['available', 'matched', 'claim_pending'] } }),
      FoundItem.find({ status: { $in: ['available', 'matched'] } })
        .sort({ createdAt: -1 })
        .limit(4)
        .select('title category color foundLocation foundDate imageUrl status'),
    ]);

    return res.json({
      summary: {
        myLostCount,
        myFoundCount,
        myApprovedMatchesCount,
        myPendingAdminMatchesCount,
        myClaimsCount,
        campusAvailableFoundCount,
      },
      recentFound,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
