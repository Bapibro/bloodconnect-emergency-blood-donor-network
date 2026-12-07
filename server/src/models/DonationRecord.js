import mongoose from 'mongoose';
import { BLOOD_GROUPS, COMPONENT_TYPES } from '../utils/bloodCompatibility.js';

const donationRecordSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    donorProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonorProfile',
      required: true,
    },
    bloodRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'BloodRequest',
      default: null,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    componentType: {
      type: String,
      enum: COMPONENT_TYPES,
      default: 'rbc',
    },
    unitsDonated: {
      type: Number,
      default: 1,
      min: 1,
      max: 5,
    },
    donationDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'deferred'],
      default: 'completed',
    },
    verifiedByHospital: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

donationRecordSchema.index({ donor: 1, donationDate: -1 });

export const DonationRecord = mongoose.model('DonationRecord', donationRecordSchema);
