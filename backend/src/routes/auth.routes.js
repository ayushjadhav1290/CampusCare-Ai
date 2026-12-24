const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const User = require('../models/User');
const config = require('../config/env');
const { ROLES } = require('../constants/domain');
const { authenticate } = require('../middleware/auth');
const { authLimiter, handleValidationErrors } = require('../middleware/security');
const { recordAudit } = require('../services/auditService');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, email: user.email },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
    body('email').trim().isEmail().normalizeEmail().withMessage('Valid campus email is required.')
      .custom((value) => {
        if (!/@indiraicem\.ac\.in$/i.test(value)) {
          throw new Error('Only @indiraicem.ac.in campus emails are allowed.');
        }
        return true;
      }),
    body('password')
      .isLength({ min: 8, max: 128 })
      .withMessage('Password must be at least 8 characters long.'),
    body('campusId').trim().isLength({ min: 3, max: 40 }).withMessage('Campus ID is required.'),
    body('subRole')
      .optional()
      .isIn(['student', 'faculty'])
      .withMessage('Public registration supports student or faculty accounts.'),
    body('department').optional().trim().isLength({ max: 100 }),
    body('phone').optional().trim().isLength({ max: 30 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { name, email, password, campusId, subRole, department, phone } = req.body;

      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(409).json({ message: 'An account with this email already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        name,
        email,
        passwordHash,
        role: ROLES.STUDENT_FACULTY,
        subRole: subRole || 'student',
        campusId,
        department: department || 'General',
        phone: phone || '',
      });

      const token = signToken(user);
      await recordAudit({
        actorId: user._id,
        action: 'USER_REGISTERED',
        targetType: 'User',
        targetId: user._id,
        details: { subRole: user.subRole },
        req,
      });

      return res.status(201).json({
        token,
        user: user.toSafeJSON(),
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').trim().isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const user = await User.findOne({ email }).select('+passwordHash');

      if (!user) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }
      if (!user.isActive) {
        return res.status(403).json({ message: 'Account is deactivated. Contact campus admin.' });
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        return res.status(401).json({ message: 'Invalid email or password.' });
      }

      user.lastLoginAt = new Date();
      await user.save();

      const token = signToken(user);
      return res.json({
        token,
        user: user.toSafeJSON(),
      });
    } catch (err) {
      return next(err);
    }
  }
);

router.get('/me', authenticate, async (req, res) => {
  return res.json({ user: req.user.toSafeJSON() });
});

router.patch(
  '/profile',
  authenticate,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('department').optional().trim().isLength({ max: 100 }),
    body('phone').optional().trim().isLength({ max: 30 }),
  ],
  handleValidationErrors,
  async (req, res, next) => {
    try {
      const updates = {};
      if (req.body.name) updates.name = req.body.name;
      if (req.body.department !== undefined) updates.department = req.body.department;
      if (req.body.phone !== undefined) updates.phone = req.body.phone;

      const updated = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true });
      return res.json({ user: updated.toSafeJSON() });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
