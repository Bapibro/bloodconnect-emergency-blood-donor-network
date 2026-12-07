import express from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { User } from '../models/User.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { toGeoPoint } from '../utils/geo.js';

const router = express.Router();

const updatePatientSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  bloodGroup: z.enum([...BLOOD_GROUPS, '']).optional(),
  emergencyContactName: z.string().max(100).optional(),
  emergencyContactPhone: z.string().max(20).optional(),
  medicalConditionNotes: z.string().max(500).optional(),
  location: z
    .object({
      address: z.string().max(250).optional(),
      area: z.string().max(100).optional(),
      city: z.string().max(80).optional(),
      state: z.string().max(80).optional(),
      lat: z.coerce.number().optional(),
      lng: z.coerce.number().optional(),
    })
    .optional(),
});

router.get('/me/profile', authenticate, authorize('patient'), async (req, res, next) => {
  try {
    let profile = await PatientProfile.findOne({ user: req.user._id });
    if (!profile) {
      profile = await PatientProfile.create({ user: req.user._id });
    }
    res.json({
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
      },
      profile,
    });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/me/profile',
  authenticate,
  authorize('patient'),
  validateBody(updatePatientSchema),
  async (req, res, next) => {
    try {
      const data = req.body;
      if (data.name || data.phone) {
        await User.findByIdAndUpdate(req.user._id, {
          ...(data.name ? { name: data.name } : {}),
          ...(data.phone ? { phone: data.phone } : {}),
        });
      }

      let profile = await PatientProfile.findOne({ user: req.user._id });
      if (!profile) {
        profile = new PatientProfile({ user: req.user._id });
      }

      if (data.bloodGroup !== undefined) profile.bloodGroup = data.bloodGroup;
      if (data.emergencyContactName !== undefined) {
        profile.emergencyContactName = data.emergencyContactName;
      }
      if (data.emergencyContactPhone !== undefined) {
        profile.emergencyContactPhone = data.emergencyContactPhone;
      }
      if (data.medicalConditionNotes !== undefined) {
        profile.medicalConditionNotes = data.medicalConditionNotes;
      }
      if (data.location) {
        profile.location = {
          address: data.location.address ?? profile.location?.address ?? '',
          area: data.location.area ?? profile.location?.area ?? '',
          city: data.location.city ?? profile.location?.city ?? '',
          state: data.location.state ?? profile.location?.state ?? '',
          coordinates: toGeoPoint({
            lat: data.location.lat,
            lng: data.location.lng,
            city: data.location.city,
          }),
        };
      }

      await profile.save();
      const updatedUser = await User.findById(req.user._id);

      res.json({
        user: {
          _id: updatedUser._id,
          name: updatedUser.name,
          email: updatedUser.email,
          phone: updatedUser.phone,
          role: updatedUser.role,
        },
        profile,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me/dashboard', authenticate, authorize('patient'), async (req, res, next) => {
  try {
    const profile = await PatientProfile.findOne({ user: req.user._id });
    const requests = await BloodRequest.find({ requester: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const activeCount = requests.filter((r) =>
      ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
    ).length;
    const fulfilledCount = requests.filter((r) => r.status === 'Fulfilled').length;
    const respondedCount = requests.reduce(
      (sum, r) => sum + (r.responses?.filter((resp) => resp.status === 'accepted').length || 0),
      0
    );

    res.json({
      profile,
      stats: {
        totalRequests: requests.length,
        activeCount,
        fulfilledCount,
        acceptedResponses: respondedCount,
      },
      requests,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
