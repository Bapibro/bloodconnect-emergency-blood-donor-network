import mongoose from 'mongoose';

const hospitalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    hospitalType: {
      type: String,
      enum: ['government', 'private', 'blood_bank', 'clinic'],
      default: 'private',
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verificationNotes: {
      type: String,
      trim: true,
      default: '',
    },
    contactEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    emergencyDeskPhone: {
      type: String,
      trim: true,
      default: '',
    },
    hasBloodBank: {
      type: Boolean,
      default: true,
    },
    location: {
      address: { type: String, required: true, trim: true },
      area: { type: String, trim: true, default: '' },
      city: { type: String, required: true, trim: true, index: true },
      state: { type: String, trim: true, default: '' },
      coordinates: {
        type: {
          type: String,
          enum: ['Point'],
          default: 'Point',
        },
        coordinates: {
          type: [Number],
          required: true,
          default: [77.209, 28.6139],
        },
      },
    },
  },
  {
    timestamps: true,
  }
);

hospitalSchema.index({ 'location.coordinates': '2dsphere' });
hospitalSchema.index({ verificationStatus: 1, 'location.city': 1 });

export const Hospital = mongoose.model('Hospital', hospitalSchema);
