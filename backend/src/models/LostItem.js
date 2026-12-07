const mongoose = require('mongoose');
const { ITEM_CATEGORIES } = require('../constants/domain');

const lostItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: true,
      enum: ITEM_CATEGORIES,
      index: true,
    },
    color: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    brand: {
      type: String,
      trim: true,
      default: 'Unknown',
      maxlength: 80,
    },
    distinctiveFeatures: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    // Private proof kept hidden from public finders so only genuine owner & admin see it
    privateProofNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 600,
    },
    lastSeenLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    lostDate: {
      type: Date,
      required: true,
      index: true,
    },
    exampleImageUrl: {
      type: String,
      default: '',
    },
    exampleImagePublicId: {
      type: String,
      default: '',
    },
    imageMetadata: {
      width: Number,
      height: Number,
      format: String,
      qualityScore: Number,
      consistencyScore: Number,
      aiValidated: { type: Boolean, default: false },
      aiMode: String,
      aiTags: [String],
      detectedObjects: [
        {
          label: String,
          confidence: Number,
          bbox: [Number],
          campusRelevant: Boolean,
        },
      ],
    },
    embeddings: {
      clipVector: { type: [Number], select: false },
      textVector: { type: [Number], select: false },
    },
    status: {
      type: String,
      enum: [
        'searching',
        'match_pending_review',
        'match_approved',
        'claim_submitted',
        'recovered',
        'closed',
      ],
      default: 'searching',
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

lostItemSchema.index({
  title: 'text',
  description: 'text',
  brand: 'text',
  color: 'text',
  lastSeenLocation: 'text',
});

module.exports = mongoose.model('LostItem', lostItemSchema);
