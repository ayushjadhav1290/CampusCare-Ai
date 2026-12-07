const express = require('express');
const { body } = require('express-validator');
const User = require('../models/User');
const FoundItem = require('../models/FoundItem');
const LostItem = require('../models/LostItem');
const MatchCandidate = require('../models/MatchCandidate');
const Claim = require('../models/Claim');
const AuditLog = require('../models/AuditLog');
const { ROLES, SUB_ROLES } = require('../constants/domain');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/security');
const { recordAudit } = require('../services/auditService');
const { checkAiHealth } = require('../services/aiClient');

const router = express.Router();

router.get(
  '/analytics',
  authenticate,
  authorizeRoles(ROLES.ADMIN, ROLES.STAFF_SECURITY),
  async (_req, res, next) => {
    try {
      const [
        totalFound,
        recoveredFound,
        totalLost,
        pendingMatches,
        approvedMatches,
        pendingClaims,
        approvedClaims,
        recoveredClaims,
        totalUsers,
        categoryBreakdown,
        aiHealth,
      ] = await Promise.all([
        FoundItem.countDocuments(),
        FoundItem.countDocuments({ status: 'recovered' }),
        LostItem.countDocuments(),
        MatchCandidate.countDocuments({ status: 'pending_admin' }),
        MatchCandidate.countDocuments({ status: 'approved' }),
        Claim.countDocuments({ status: 'pending' }),
        Claim.countDocuments({ status: 'approved' }),
        Claim.countDocuments({ status: 'recovered' }),
        User.countDocuments(),
        FoundItem.aggregate([
          { $group: { _id: '$category', count: { $sum: 1 } } },
          { $sort: { count: -1 } },
        ]),
        checkAiHealth(),
      ]);

      const recoveryRate =
        totalFound > 0 ? Math.round((recoveredFound / totalFound) * 100) : 0;

      return res.json({
        metrics: {
          totalFound,
          recoveredFound,
          totalLost,
          pendingMatches,
          approvedMatches,
          pendingClaims,
          approvedClaims,
          recoveredClaims,
          totalUsers,
          recoveryRate,
        },
        categoryBreakdown: categoryBreakdown.map((c) => ({
          category: c._id,
          count: c.count,
        })),
        aiHealth,
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/users',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (_req, res, next) => {
    try {
      const users = await User.find().sort({ createdAt: -1 }).limit(100);
      return res.json({ users: users.map((u) => u.toSafeJSON()) });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/users/:id/role',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  [
    body('role').isIn(Object.values(ROLES)).withMessage('Invalid role.'),
    body('subRole').optional().isIn(SUB_ROLES).withMessage('Invalid sub-role.'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const updates = { role: req.body.role };
      if (req.body.subRole) updates.subRole = req.body.subRole;

      const user = await User.findByIdAndUpdate(
        req.params.id,
        { $set: updates },
        { new: true }
      );
      if (!user) return res.status(404).json({ message: 'User not found.' });

      await recordAudit({
        actorId: req.user._id,
        action: 'USER_ROLE_UPDATED',
        targetType: 'User',
        targetId: user._id,
        details: updates,
        req,
      });

      return res.json({ user: user.toSafeJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.patch(
  '/users/:id/status',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  [body('isActive').isBoolean().withMessage('isActive must be boolean.')],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      if (String(req.params.id) === String(req.user._id) && !req.body.isActive) {
        return res.status(400).json({ message: 'You cannot deactivate your own admin account.' });
      }
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { $set: { isActive: req.body.isActive } },
        { new: true }
      );
      if (!user) return res.status(404).json({ message: 'User not found.' });

      await recordAudit({
        actorId: req.user._id,
        action: 'USER_STATUS_UPDATED',
        targetType: 'User',
        targetId: user._id,
        details: { isActive: req.body.isActive },
        req,
      });

      return res.json({ user: user.toSafeJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

router.get(
  '/audit-logs',
  authenticate,
  authorizeRoles(ROLES.ADMIN),
  async (_req, res, next) => {
    try {
      const logs = await AuditLog.find()
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .limit(80);
      return res.json({ logs });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
