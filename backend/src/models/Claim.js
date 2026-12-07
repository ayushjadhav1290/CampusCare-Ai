const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    matchCandidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MatchCandidate',
      default: null,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoundItem',
      required: true,
      index: true,
    },
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LostItem',
      default: null,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    ownershipProof: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1500,
    },
    identifyingDetails: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'approved', 'rejected', 'recovered'],
      default: 'pending',
      index: true,
    },
    handoverCode: {
      type: String,
      default: '',
    },
    pickupLocation: {
      type: String,
      trim: true,
      default: 'Main Campus Lost & Found Desk',
      maxlength: 160,
    },
    pickupInstructions: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reviewNotes: {
      type: String,
      trim: true,
      maxlength: 600,
    },
    reviewedAt: {
      type: Date,
    },
    recoveredAt: {
      type: Date,
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Claim', claimSchema);
