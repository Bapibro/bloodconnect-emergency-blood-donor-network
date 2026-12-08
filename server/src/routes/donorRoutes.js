import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeDonationRecord, serializeDonorProfile } from '../db/serializers.js';
import { hydrateBloodRequests } from '../repositories/requestHydrator.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { findMatchingDonors } from '../services/matchingService.js';
import {
  BLOOD_GROUPS,
  COMPONENT_TYPES,
  evaluateDonorReadiness,
  getCompatibleDonorGroups,
} from '../utils/bloodCompatibility.js';
import { resolveCoordinates } from '../utils/geo.js';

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

router.get('/me/profile', authenticate, authorize('donor'), async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: row, error } = await supabase
      .from('donor_profiles')
      .select('*')
      .eq('user_id', req.user._id)
      .maybeSingle();

    throwIfDbError(error);
    if (!row) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }
    const profile = serializeDonorProfile(row);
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
    const supabase = getSupabase();
    const data = req.body;

    if (data.name || data.phone) {
      const userUpdates = {};
      if (data.name) userUpdates.name = data.name;
      if (data.phone) userUpdates.phone = data.phone;
      const { error: uErr } = await supabase
        .from('users')
        .update(userUpdates)
        .eq('id', req.user._id);
      throwIfDbError(uErr);
    }

    const { data: existing, error: findErr } = await supabase
      .from('donor_profiles')
      .select('*')
      .eq('user_id', req.user._id)
      .maybeSingle();
    throwIfDbError(findErr);

    if (!existing) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    const updates = {};
    if (data.age !== undefined) updates.age = data.age;
    if (data.weightKg !== undefined) updates.weight_kg = data.weightKg;
    if (data.bloodGroup !== undefined) updates.blood_group = data.bloodGroup;
    if (data.availabilityStatus !== undefined) {
      updates.availability_status = data.availabilityStatus;
    }
    if (data.lastDonationDate !== undefined) {
      updates.last_donation_date = data.lastDonationDate
        ? new Date(data.lastDonationDate).toISOString()
        : null;
    }
    if (data.medicalNotes !== undefined) updates.medical_notes = data.medicalNotes;
    if (data.contactPreferences) {
      if (data.contactPreferences.allowPhone !== undefined) {
        updates.allow_phone = data.contactPreferences.allowPhone;
      }
      if (data.contactPreferences.allowEmail !== undefined) {
        updates.allow_email = data.contactPreferences.allowEmail;
      }
      if (data.contactPreferences.allowInApp !== undefined) {
        updates.allow_in_app = data.contactPreferences.allowInApp;
      }
    }
    if (data.location) {
      const coords = resolveCoordinates({
        lat: data.location.lat,
        lng: data.location.lng,
        city: data.location.city,
      });
      updates.address = data.location.address ?? existing.address;
      updates.area = data.location.area ?? existing.area;
      updates.city = data.location.city;
      updates.state = data.location.state ?? existing.state;
      updates.lat = coords.lat;
      updates.lng = coords.lng;
    }

    let savedRow = existing;
    if (Object.keys(updates).length > 0) {
      const { data: updRow, error: updErr } = await supabase
        .from('donor_profiles')
        .update(updates)
        .eq('id', existing.id)
        .select('*')
        .single();
      throwIfDbError(updErr);
      savedRow = updRow;
    }

    const { data: updatedUser } = await supabase
      .from('users')
      .select('id, name, email, phone, role')
      .eq('id', req.user._id)
      .single();

    const profile = serializeDonorProfile(savedRow);
    const readiness = evaluateDonorReadiness(profile);

    res.json({
      user: {
        _id: updatedUser.id,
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
    const supabase = getSupabase();
    const { availabilityStatus } = z
      .object({ availabilityStatus: z.enum(['available', 'unavailable', 'cooldown']) })
      .parse(req.body);

    const { data: row, error } = await supabase
      .from('donor_profiles')
      .update({ availability_status: availabilityStatus })
      .eq('user_id', req.user._id)
      .select('*')
      .maybeSingle();

    throwIfDbError(error);
    if (!row) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    const profile = serializeDonorProfile(row);
    res.json({ profile, readiness: evaluateDonorReadiness(profile) });
  } catch (err) {
    next(err);
  }
}

router.patch('/me/availability', authenticate, authorize('donor'), updateAvailabilityHandler);
router.put('/availability', authenticate, authorize('donor'), updateAvailabilityHandler);

router.get('/me/dashboard', authenticate, authorize('donor'), async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: dpRow, error: dpErr } = await supabase
      .from('donor_profiles')
      .select('*')
      .eq('user_id', req.user._id)
      .maybeSingle();
    throwIfDbError(dpErr);

    if (!dpRow) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    const profile = serializeDonorProfile(dpRow);
    const readiness = evaluateDonorReadiness(profile);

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

    const { data: activeRows, error: reqErr } = await supabase
      .from('blood_requests')
      .select('*')
      .in('status', ['Pending', 'Matching Donors', 'Donor Responded'])
      .order('created_at', { ascending: false })
      .limit(50);
    throwIfDbError(reqErr);

    const activeRequests = await hydrateBloodRequests(activeRows || []);

    const incomingRequests = [];
    const acceptedRequests = [];

    for (const r of activeRequests) {
      const compatibleDonors = getCompatibleDonorGroups(r.bloodGroup, r.componentType);
      const myResponse = (r.responses || []).find(
        (resp) => String(resp.donor?._id || resp.donor) === String(req.user._id)
      );

      if (myResponse?.status === 'accepted') {
        acceptedRequests.push({ ...r, myResponse });
      } else if (compatibleDonors.includes(profile.bloodGroup) && !myResponse) {
        incomingRequests.push(r);
      }
    }

    const { data: donationRows, error: donErr } = await supabase
      .from('donation_records')
      .select('*')
      .eq('donor_id', req.user._id)
      .order('donation_date', { ascending: false })
      .limit(10);
    throwIfDbError(donErr);

    const donations = (donationRows || []).map((d) => serializeDonationRecord(d));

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

router.post('/report/:userId', authenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { reason } = z.object({ reason: z.string().trim().min(5).max(300) }).parse(req.body);

    const { data: targetUser, error } = await supabase
      .from('users')
      .select('id, role, reported_count, report_notes')
      .eq('id', req.params.userId)
      .maybeSingle();
    throwIfDbError(error);

    if (!targetUser) {
      return res.status(404).json({ error: 'Account not found.' });
    }

    const nextCount = (targetUser.reported_count || 0) + 1;
    const notes = Array.isArray(targetUser.report_notes) ? [...targetUser.report_notes] : [];
    notes.push({
      reportedBy: req.user._id,
      reason,
      createdAt: new Date().toISOString(),
    });

    const { error: updErr } = await supabase
      .from('users')
      .update({ reported_count: nextCount, report_notes: notes })
      .eq('id', targetUser.id);
    throwIfDbError(updErr);

    if (targetUser.role === 'donor' && nextCount >= 3) {
      await supabase
        .from('donor_profiles')
        .update({ verification_status: 'flagged' })
        .eq('user_id', targetUser.id);
    }

    res.json({ message: 'Report submitted for administrator review.' });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuthenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: dpRow, error } = await supabase
      .from('donor_profiles')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(error);

    if (!dpRow) {
      return res.status(404).json({ error: 'Donor not found.' });
    }

    const { data: owner } = await supabase
      .from('users')
      .select('id, name, role, is_active, is_suspended')
      .eq('id', dpRow.user_id)
      .maybeSingle();

    if (!owner || !owner.is_active || owner.is_suspended) {
      return res.status(404).json({ error: 'Donor not found.' });
    }

    const donor = serializeDonorProfile(dpRow);
    const readiness = evaluateDonorReadiness(donor);

    res.json({
      donor: {
        _id: donor._id,
        userId: owner.id,
        name: owner.name,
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
