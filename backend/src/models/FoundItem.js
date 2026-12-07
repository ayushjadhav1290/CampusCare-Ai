const mongoose = require('mongoose');
const { ITEM_CATEGORIES } = require('../constants/domain');

const detectedObjectSchema = new mongoose.Schema(
  {
    label: String,
    confidence: Number,
    bbox: [Number],
    campusRelevant: Boolean,
  },
  { _id: false }
);

const foundItemSchema = new mongoose.Schema(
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
      index: true,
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
    foundLocation: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
      index: true,
    },
    custodyLocation: {
      type: String,
      trim: true,
      default: 'Main Campus Lost & Found Desk',
      maxlength: 160,
    },
    foundDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    imageUrl: {
      type: String,
      required: true,
    },
    imagePublicId: {
      type: String,
      required: true,
    },
    imageStorage: {
      type: String,
      enum: ['cloudinary', 'local_fallback', 'seeded'],
      default: 'cloudinary',
    },
    imageMetadata: {
      width: Number,
      height: Number,
      format: String,
      qualityScore: Number,
      consistencyScore: Number,
      blurScore: Number,
      brightnessScore: Number,
      aiValidated: { type: Boolean, default: true },
      aiMode: String,
      aiTags: [String],
      detectedObjects: [detectedObjectSchema],
      warnings: [String],
    },
    embeddings: {
      clipVector: { type: [Number], select: false },
      textVector: { type: [Number], select: false },
    },
    status: {
      type: String,
      enum: ['available', 'matched', 'claim_pending', 'recovered', 'archived'],
      default: 'available',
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

foundItemSchema.index({
  title: 'text',
  description: 'text',
  brand: 'text',
  color: 'text',
  foundLocation: 'text',
  distinctiveFeatures: 'text',
});

module.exports = mongoose.model('FoundItem', foundItemSchema);
