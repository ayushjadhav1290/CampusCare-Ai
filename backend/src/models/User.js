const mongoose = require('mongoose');
const { ROLES, SUB_ROLES } = require('../constants/domain');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.STUDENT_FACULTY,
      index: true,
    },
    subRole: {
      type: String,
      enum: SUB_ROLES,
      default: 'student',
    },
    campusId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    department: {
      type: String,
      trim: true,
      default: 'General',
      maxlength: 100,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    subRole: this.subRole,
    campusId: this.campusId,
    department: this.department,
    phone: this.phone,
    isActive: this.isActive,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
