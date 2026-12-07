import mongoose from 'mongoose';
import { BLOOD_GROUPS, COMPONENT_TYPES } from '../utils/bloodCompatibility.js';

export const REQUEST_STATUSES = [
  'Pending',
  'Matching Donors',
  'Donor Responded',
  'Fulfilled',
  'Cancelled',
  'Expired',
];

const donorResponseSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    donorProfile: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonorProfile',
      required: true,
    },
    status: {
      type: String,
      enum: ['accepted', 'declined', 'completed'],
      required: true,
    },
    message: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    consentToShareContact: {
      type: Boolean,
      default: false,
    },
    respondedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const bloodRequestSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    requesterRole: {
      type: String,
      enum: ['patient', 'hospital', 'admin'],
      required: true,
    },
    hospitalRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      default: null,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
      index: true,
    },
    componentType: {
      type: String,
      enum: COMPONENT_TYPES,
      default: 'rbc',
      index: true,
    },
    unitsRequired: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
    },
    unitsFulfilled: {
      type: Number,
      default: 0,
      min: 0,
    },
    hospitalName: {
      type: String,
      required: true,
      trim: true,
    },
    hospitalAddress: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    location: {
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
    requiredByDate: {
      type: Date,
      required: true,
      index: true,
    },
    urgencyLevel: {
      type: String,
      enum: ['critical', 'urgent', 'standard'],
      default: 'urgent',
      index: true,
    },
    contactName: {
      type: String,
      required: true,
      trim: true,
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
    },
    additionalInstructions: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'Pending',
      index: true,
    },
    responses: [donorResponseSchema],
    notifiedDonorCount: {
      type: Number,
      default: 0,
    },
    fulfilledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

bloodRequestSchema.index({ location: '2dsphere' });
bloodRequestSchema.index({ status: 1, urgencyLevel: 1, bloodGroup: 1, city: 1 });

export const BloodRequest = mongoose.model('BloodRequest', bloodRequestSchema);
