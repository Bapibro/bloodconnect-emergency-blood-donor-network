import express from 'express';
import { z } from 'zod';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { User } from '../models/User.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { DonationRecord } from '../models/DonationRecord.js';
import { findMatchingDonors } from '../services/matchingService.js';
import {
  BLOOD_GROUPS,
  COMPONENT_TYPES,
  evaluateDonorReadiness,
  getCompatibleDonorGroups,
} from '../utils/bloodCompatibility.js';
import { toGeoPoint } from '../utils/geo.js';

const router = express.Router();

const updateDonorProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  age: z.coerce.number().min(18).max(65).optional(),
  weightKg: z.coerce.number().min(40).max(250).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  availabilityStatus: z.enum(['available', 'unavailable', 'cooldown']).optional(),
  lastDonationDate: z.string().nullable().optional(),
  medicalNotes: z.string().max(500).optional(),
  contactPreferences: z
    .object({
      allowPhone: z.boolean().optional(),
      allowEmail: z.boolean().optional(),
      allowInApp: z.boolean().optional(),
    })
    .optional(),
  location: z
    .object({
      address: z.string().max(250).optional(),
      area: z.string().max(100).optional(),
      city: z.string().min(2).max(80),
      state: z.string().max(80).optional(),
      lat: z.coerce.number().optional(),
      lng: z.coerce.number().optional(),
    })
    .optional(),
});

// Public / authenticated smart donor search (privacy-preserving)
async function searchDonorsHandler(req, res, next) {
  try {
    const {
      bloodGroup,
      componentType = 'rbc',
      city = '',
      lat,
      lng,
      maxDistanceKm = '100',
      onlyAvailable = 'true',
      includeIneligible = 'false',
    } = req.query;

    if (bloodGroup && !BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ error: 'Invalid blood group specified.' });
    }
    if (componentType && !COMPONENT_TYPES.includes(componentType)) {
      return res.status(400).json({ error: 'Invalid blood component type.' });
    }

    const result = await findMatchingDonors({
      bloodGroup,
      componentType,
      city,
      lat: lat ? Number(lat) : undefined,
      lng: lng ? Number(lng) : undefined,
      maxDistanceKm: Number(maxDistanceKm) || 100,
      onlyAvailable: onlyAvailable !== 'false',
      includeIneligible: includeIneligible === 'true',
    });

    res.json({
      ...result,
      medicalDisclaimer:
        'Listed donors have self-reported their blood group and availability. BloodConnect does not certify medical eligibility or replace clinical screening and crossmatching.',
    });
  } catch (err) {
    next(err);
  }
}

router.get('/', optionalAuthenticate, searchDonorsHandler);
router.get('/search', optionalAuthenticate, searchDonorsHandler);

// Get logged-in donor profile & profile completion score
router.get('/me/profile', authenticate, authorize('donor'), async (req, res, next) => {
  try {
    const profile = await DonorProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }
    const readiness = evaluateDonorReadiness(profile);
    res.json({
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
      },
      profile,
      readiness,
    });
  } catch (err) {
    next(err);
  }
});

async function updateDonorProfileHandler(req, res, next) {
  try {
    const data = req.body;
    if (data.name || data.phone) {
      await User.findByIdAndUpdate(req.user._id, {
        ...(data.name ? { name: data.name } : {}),
        ...(data.phone ? { phone: data.phone } : {}),
      });
    }

    const profile = await DonorProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    if (data.age !== undefined) profile.age = data.age;
    if (data.weightKg !== undefined) profile.weightKg = data.weightKg;
    if (data.bloodGroup !== undefined) profile.bloodGroup = data.bloodGroup;
    if (data.availabilityStatus !== undefined) profile.availabilityStatus = data.availabilityStatus;
    if (data.lastDonationDate !== undefined) {
      profile.lastDonationDate = data.lastDonationDate ? new Date(data.lastDonationDate) : null;
    }
    if (data.medicalNotes !== undefined) profile.medicalNotes = data.medicalNotes;
    if (data.contactPreferences) {
      profile.contactPreferences = {
        ...profile.contactPreferences.toObject(),
        ...data.contactPreferences,
      };
    }
    if (data.location) {
      profile.location = {
        address: data.location.address ?? profile.location.address,
        area: data.location.area ?? profile.location.area,
        city: data.location.city,
        state: data.location.state ?? profile.location.state,
        coordinates: toGeoPoint({
          lat: data.location.lat,
          lng: data.location.lng,
          city: data.location.city,
        }),
      };
    }

    await profile.save();
    const updatedUser = await User.findById(req.user._id);
    const readiness = evaluateDonorReadiness(profile);

    res.json({
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        role: updatedUser.role,
      },
      profile,
      readiness,
    });
  } catch (err) {
    next(err);
  }
}

router.put(
  '/me/profile',
  authenticate,
  authorize('donor'),
  validateBody(updateDonorProfileSchema),
  updateDonorProfileHandler
);
router.put(
  '/profile',
  authenticate,
  authorize('donor'),
  validateBody(updateDonorProfileSchema),
  updateDonorProfileHandler
);

async function updateAvailabilityHandler(req, res, next) {
  try {
    const { availabilityStatus } = z
      .object({ availabilityStatus: z.enum(['available', 'unavailable', 'cooldown']) })
      .parse(req.body);

    const profile = await DonorProfile.findOneAndUpdate(
      { user: req.user._id },
      { availabilityStatus },
      { new: true }
    );
    if (!profile) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    res.json({ profile, readiness: evaluateDonorReadiness(profile) });
  } catch (err) {
    next(err);
  }
}

router.patch('/me/availability', authenticate, authorize('donor'), updateAvailabilityHandler);
router.put('/availability', authenticate, authorize('donor'), updateAvailabilityHandler);

// Personalized Donor Dashboard
router.get('/me/dashboard', authenticate, authorize('donor'), async (req, res, next) => {
  try {
    const profile = await DonorProfile.findOne({ user: req.user._id });
    if (!profile) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    const readiness = evaluateDonorReadiness(profile);

    // Calculate profile completion percentage
    const checks = [
      Boolean(req.user.name),
      Boolean(req.user.phone),
      Boolean(profile.age),
      Boolean(profile.weightKg),
      Boolean(profile.bloodGroup),
      Boolean(profile.location?.city),
      Boolean(profile.location?.area),
      Boolean(profile.location?.address),
      profile.verificationStatus === 'verified',
    ];
    const profileCompletion = Math.round((checks.filter(Boolean).length / checks.length) * 100);

    // Find active requests compatible with this donor's blood group
    const activeRequests = await BloodRequest.find({
      status: { $in: ['Pending', 'Matching Donors', 'Donor Responded'] },
    })
      .sort({ urgencyLevel: 1, createdAt: -1 })
      .limit(50)
      .lean();

    const incomingRequests = [];
    const acceptedRequests = [];

    for (const r of activeRequests) {
      const compatibleDonors = getCompatibleDonorGroups(r.bloodGroup, r.componentType);
      const myResponse = (r.responses || []).find(
        (resp) => resp.donor?.toString() === req.user._id.toString()
      );

      if (myResponse?.status === 'accepted') {
        acceptedRequests.push({ ...r, myResponse });
      } else if (compatibleDonors.includes(profile.bloodGroup) && !myResponse) {
        incomingRequests.push(r);
      }
    }

    const donations = await DonationRecord.find({ donor: req.user._id })
      .sort({ donationDate: -1 })
      .limit(10)
      .lean();

    res.json({
      profile,
      readiness,
      profileCompletion,
      stats: {
        totalDonations: profile.totalDonations || donations.length,
        incomingCount: incomingRequests.length,
        acceptedCount: acceptedRequests.length,
      },
      incomingRequests: incomingRequests.slice(0, 10),
      acceptedRequests,
      recentDonations: donations,
    });
  } catch (err) {
    next(err);
  }
});

// Report suspicious or unresponsive donor account
router.post('/report/:userId', authenticate, async (req, res, next) => {
  try {
    const { reason } = z.object({ reason: z.string().trim().min(5).max(300) }).parse(req.body);
    const targetUser = await User.findById(req.params.userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'Account not found.' });
    }
    targetUser.reportedCount += 1;
    targetUser.reportNotes.push({ reportedBy: req.user._id, reason });
    await targetUser.save();

    if (targetUser.role === 'donor' && targetUser.reportedCount >= 3) {
      await DonorProfile.findOneAndUpdate(
        { user: targetUser._id },
        { verificationStatus: 'flagged' }
      );
    }

    res.json({ message: 'Report submitted for administrator review.' });
  } catch (err) {
    next(err);
  }
});

// Privacy-safe single donor summary (placed after /me/* routes)
router.get('/:id', optionalAuthenticate, async (req, res, next) => {
  try {
    const donor = await DonorProfile.findById(req.params.id)
      .populate('user', 'name role isActive isSuspended')
      .lean();

    if (!donor || !donor.user || !donor.user.isActive || donor.user.isSuspended) {
      return res.status(404).json({ error: 'Donor not found.' });
    }

    const readiness = evaluateDonorReadiness(donor);
    res.json({
      donor: {
        _id: donor._id,
        userId: donor.user._id,
        name: donor.user.name,
        bloodGroup: donor.bloodGroup,
        availabilityStatus: donor.availabilityStatus,
        verificationStatus: donor.verificationStatus,
        lastDonationDate: donor.lastDonationDate,
        totalDonations: donor.totalDonations,
        readiness,
        location: {
          area: donor.location?.area || '',
          city: donor.location?.city || '',
          state: donor.location?.state || '',
        },
        privacyProtected: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
