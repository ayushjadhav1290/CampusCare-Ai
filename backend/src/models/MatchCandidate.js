const mongoose = require('mongoose');

const matchCandidateSchema = new mongoose.Schema(
  {
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LostItem',
      required: true,
      index: true,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoundItem',
      required: true,
      index: true,
    },
    scores: {
      overallScore: { type: Number, required: true },
      visualScore: { type: Number, default: null },
      textScore: { type: Number, default: 0 },
      metadataScore: { type: Number, default: 0 },
      categoryMatch: { type: Boolean, default: false },
      colorMatch: { type: Boolean, default: false },
      brandMatch: { type: Boolean, default: false },
      locationProximity: { type: Number, default: 0 },
    },
    explanation: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['pending_admin', 'approved', 'rejected', 'claimed', 'recovered'],
      default: 'pending_admin',
      index: true,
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
  },
  { timestamps: true }
);

matchCandidateSchema.index({ lostItem: 1, foundItem: 1 }, { unique: true });

module.exports = mongoose.model('MatchCandidate', matchCandidateSchema);
