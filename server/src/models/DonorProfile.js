import mongoose from 'mongoose';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const donorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    age: {
      type: Number,
      required: true,
      min: 18,
      max: 65,
    },
    weightKg: {
      type: Number,
      default: 60,
      min: 40,
      max: 250,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
      index: true,
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'unavailable', 'cooldown'],
      default: 'available',
      index: true,
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'flagged'],
      default: 'pending',
      index: true,
    },
    lastDonationDate: {
      type: Date,
      default: null,
    },
    totalDonations: {
      type: Number,
      default: 0,
      min: 0,
    },
    medicalNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    contactPreferences: {
      allowPhone: { type: Boolean, default: true },
      allowEmail: { type: Boolean, default: true },
      allowInApp: { type: Boolean, default: true },
    },
    location: {
      address: { type: String, trim: true, default: '' },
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
          type: [Number], // [lng, lat]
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

donorProfileSchema.index({ 'location.coordinates': '2dsphere' });
donorProfileSchema.index({ bloodGroup: 1, availabilityStatus: 1, 'location.city': 1 });

export const DonorProfile = mongoose.model('DonorProfile', donorProfileSchema);
