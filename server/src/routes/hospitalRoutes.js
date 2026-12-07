import express from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { Hospital } from '../models/Hospital.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { User } from '../models/User.js';
import { toGeoPoint } from '../utils/geo.js';

const router = express.Router();

const updateHospitalSchema = z.object({
  hospitalName: z.string().trim().min(2).max(150).optional(),
  hospitalType: z.enum(['government', 'private', 'blood_bank', 'clinic']).optional(),
  contactEmail: z.string().trim().email().optional(),
  contactPhone: z.string().trim().min(7).max(20).optional(),
  emergencyDeskPhone: z.string().trim().max(20).optional(),
  hasBloodBank: z.boolean().optional(),
  location: z
    .object({
      address: z.string().min(3).max(250),
      area: z.string().max(100).optional(),
      city: z.string().min(2).max(80),
      state: z.string().max(80).optional(),
      lat: z.coerce.number().optional(),
      lng: z.coerce.number().optional(),
    })
    .optional(),
});

// Public directory of verified hospitals
router.get('/', async (req, res, next) => {
  try {
    const { city = '' } = req.query;
    const filter = { verificationStatus: 'verified' };
    if (city) {
      filter['location.city'] = new RegExp(city.trim(), 'i');
    }
    const hospitals = await Hospital.find(filter)
      .select('hospitalName hospitalType emergencyDeskPhone hasBloodBank location verificationStatus')
      .sort({ hospitalName: 1 })
      .lean();
    res.json({ hospitals });
  } catch (err) {
    next(err);
  }
});

// Create or upsert hospital profile for an authenticated hospital account
router.post(
  '/',
  authenticate,
  authorize('hospital'),
  validateBody(
    z.object({
      hospitalName: z.string().trim().min(2).max(150),
      registrationNumber: z.string().trim().min(3).max(80),
      hospitalType: z.enum(['government', 'private', 'blood_bank', 'clinic']).default('private'),
      contactEmail: z.string().trim().email().optional(),
      contactPhone: z.string().trim().min(7).max(20),
      emergencyDeskPhone: z.string().trim().max(20).optional(),
      hasBloodBank: z.boolean().optional(),
      location: z.object({
        address: z.string().min(3).max(250),
        area: z.string().max(100).optional(),
        city: z.string().min(2).max(80),
        state: z.string().max(80).optional(),
        lat: z.coerce.number().optional(),
        lng: z.coerce.number().optional(),
      }),
    })
  ),
  async (req, res, next) => {
    try {
      const data = req.body;
      const existing = await Hospital.findOne({ user: req.user._id });
      const geo = toGeoPoint({
        lat: data.location.lat,
        lng: data.location.lng,
        city: data.location.city,
      });

      if (existing) {
        existing.hospitalName = data.hospitalName;
        existing.hospitalType = data.hospitalType;
        existing.contactEmail = data.contactEmail || req.user.email;
        existing.contactPhone = data.contactPhone;
        existing.emergencyDeskPhone = data.emergencyDeskPhone || data.contactPhone;
        existing.hasBloodBank = data.hasBloodBank ?? true;
        existing.location = { ...data.location, coordinates: geo };
        await existing.save();
        return res.json({ hospital: existing });
      }

      const created = await Hospital.create({
        user: req.user._id,
        hospitalName: data.hospitalName,
        registrationNumber: data.registrationNumber,
        hospitalType: data.hospitalType,
        verificationStatus: 'pending',
        contactEmail: data.contactEmail || req.user.email,
        contactPhone: data.contactPhone,
        emergencyDeskPhone: data.emergencyDeskPhone || data.contactPhone,
        hasBloodBank: data.hasBloodBank ?? true,
        location: { ...data.location, coordinates: geo },
      });
      res.status(201).json({ hospital: created });
    } catch (err) {
      next(err);
    }
  }
);

async function getHospitalProfileHandler(req, res, next) {
  try {
    const hospital = await Hospital.findOne({ user: req.user._id });
    if (!hospital) {
      return res.status(404).json({ error: 'Hospital profile not found.' });
    }
    res.json({
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
      },
      hospital,
    });
  } catch (err) {
    next(err);
  }
}

router.get('/me/profile', authenticate, authorize('hospital'), getHospitalProfileHandler);
router.get('/profile', authenticate, authorize('hospital'), getHospitalProfileHandler);

router.put(
  '/me/profile',
  authenticate,
  authorize('hospital'),
  validateBody(updateHospitalSchema),
  async (req, res, next) => {
    try {
      const data = req.body;
      const hospital = await Hospital.findOne({ user: req.user._id });
      if (!hospital) {
        return res.status(404).json({ error: 'Hospital profile not found.' });
      }

      if (data.hospitalName) hospital.hospitalName = data.hospitalName;
      if (data.hospitalType) hospital.hospitalType = data.hospitalType;
      if (data.contactEmail) hospital.contactEmail = data.contactEmail;
      if (data.contactPhone) {
        hospital.contactPhone = data.contactPhone;
        await User.findByIdAndUpdate(req.user._id, { phone: data.contactPhone });
      }
      if (data.emergencyDeskPhone !== undefined) {
        hospital.emergencyDeskPhone = data.emergencyDeskPhone;
      }
      if (data.hasBloodBank !== undefined) hospital.hasBloodBank = data.hasBloodBank;
      if (data.location) {
        hospital.location = {
          address: data.location.address,
          area: data.location.area ?? hospital.location.area,
          city: data.location.city,
          state: data.location.state ?? hospital.location.state,
          coordinates: toGeoPoint({
            lat: data.location.lat,
            lng: data.location.lng,
            city: data.location.city,
          }),
        };
      }

      await hospital.save();
      res.json({ hospital });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me/dashboard', authenticate, authorize('hospital'), async (req, res, next) => {
  try {
    const hospital = await Hospital.findOne({ user: req.user._id });
    if (!hospital) {
      return res.status(404).json({ error: 'Hospital profile not found.' });
    }

    const requests = await BloodRequest.find({ requester: req.user._id })
      .populate('responses.donor', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const activeCount = requests.filter((r) =>
      ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
    ).length;
    const criticalCount = requests.filter(
      (r) =>
        r.urgencyLevel === 'critical' &&
        ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
    ).length;
    const fulfilledCount = requests.filter((r) => r.status === 'Fulfilled').length;
    const totalAcceptedResponses = requests.reduce(
      (sum, r) => sum + (r.responses?.filter((resp) => resp.status === 'accepted').length || 0),
      0
    );

    res.json({
      hospital,
      stats: {
        totalRequests: requests.length,
        activeCount,
        criticalCount,
        fulfilledCount,
        totalAcceptedResponses,
      },
      requests,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
