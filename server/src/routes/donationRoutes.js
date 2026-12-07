import express from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { DonationRecord } from '../models/DonationRecord.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { COMPONENT_TYPES } from '../utils/bloodCompatibility.js';

const router = express.Router();

const logDonationSchema = z.object({
  hospitalName: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(80),
  componentType: z.enum(COMPONENT_TYPES).default('rbc'),
  unitsDonated: z.coerce.number().int().min(1).max(3).default(1),
  donationDate: z.string(),
  notes: z.string().max(400).optional(),
});

router.get('/me', authenticate, authorize('donor'), async (req, res, next) => {
  try {
    const records = await DonationRecord.find({ donor: req.user._id })
      .populate('bloodRequest', 'patientName urgencyLevel bloodGroup')
      .sort({ donationDate: -1 })
      .lean();
    res.json({ donations: records });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/me',
  authenticate,
  authorize('donor'),
  validateBody(logDonationSchema),
  async (req, res, next) => {
    try {
      const donorProfile = await DonorProfile.findOne({ user: req.user._id });
      if (!donorProfile) {
        return res.status(404).json({ error: 'Donor profile not found.' });
      }

      const date = new Date(req.body.donationDate);
      if (Number.isNaN(date.getTime()) || date > new Date()) {
        return res.status(400).json({ error: 'Please provide a valid past or current donation date.' });
      }

      const record = await DonationRecord.create({
        donor: req.user._id,
        donorProfile: donorProfile._id,
        hospitalName: req.body.hospitalName,
        city: req.body.city,
        bloodGroup: donorProfile.bloodGroup,
        componentType: req.body.componentType,
        unitsDonated: req.body.unitsDonated,
        donationDate: date,
        status: 'completed',
        verifiedByHospital: false,
        notes: req.body.notes || '',
      });

      donorProfile.totalDonations += 1;
      if (!donorProfile.lastDonationDate || date > donorProfile.lastDonationDate) {
        donorProfile.lastDonationDate = date;
      }
      await donorProfile.save();

      res.status(201).json({ donation: record });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
