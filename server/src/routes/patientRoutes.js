import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializePatientProfile } from '../db/serializers.js';
import { hydrateBloodRequests } from '../repositories/requestHydrator.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { resolveCoordinates } from '../utils/geo.js';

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

async function getOrCreatePatientProfile(userId) {
  const supabase = getSupabase();
  const { data: existing, error } = await supabase
    .from('patient_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  throwIfDbError(error);

  if (existing) return existing;

  const { data: created, error: insErr } = await supabase
    .from('patient_profiles')
    .insert({ user_id: userId })
    .select('*')
    .single();
  throwIfDbError(insErr);
  return created;
}

router.get('/me/profile', authenticate, authorize('patient'), async (req, res, next) => {
  try {
    const row = await getOrCreatePatientProfile(req.user._id);
    res.json({
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
      },
      profile: serializePatientProfile(row),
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

      const existing = await getOrCreatePatientProfile(req.user._id);
      const updates = {};

      if (data.bloodGroup !== undefined) updates.blood_group = data.bloodGroup;
      if (data.emergencyContactName !== undefined) {
        updates.emergency_contact_name = data.emergencyContactName;
      }
      if (data.emergencyContactPhone !== undefined) {
        updates.emergency_contact_phone = data.emergencyContactPhone;
      }
      if (data.medicalConditionNotes !== undefined) {
        updates.medical_condition_notes = data.medicalConditionNotes;
      }
      if (data.location) {
        const coords = resolveCoordinates({
          lat: data.location.lat,
          lng: data.location.lng,
          city: data.location.city,
        });
        updates.address = data.location.address ?? existing.address;
        updates.area = data.location.area ?? existing.area;
        updates.city = data.location.city ?? existing.city;
        updates.state = data.location.state ?? existing.state;
        updates.lat = coords.lat;
        updates.lng = coords.lng;
      }

      let saved = existing;
      if (Object.keys(updates).length > 0) {
        const { data: updRow, error: updErr } = await supabase
          .from('patient_profiles')
          .update(updates)
          .eq('id', existing.id)
          .select('*')
          .single();
        throwIfDbError(updErr);
        saved = updRow;
      }

      const { data: updatedUser } = await supabase
        .from('users')
        .select('id, name, email, phone, role')
        .eq('id', req.user._id)
        .single();

      res.json({
        user: {
          _id: updatedUser.id,
          name: updatedUser.name,
          email: updatedUser.email,
          phone: updatedUser.phone,
          role: updatedUser.role,
        },
        profile: serializePatientProfile(saved),
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me/dashboard', authenticate, authorize('patient'), async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const profileRow = await getOrCreatePatientProfile(req.user._id);

    const { data: reqRows, error: reqErr } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('requester_id', req.user._id)
      .order('created_at', { ascending: false });
    throwIfDbError(reqErr);

    const requests = await hydrateBloodRequests(reqRows || []);

    const activeCount = requests.filter((r) =>
      ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
    ).length;
    const fulfilledCount = requests.filter((r) => r.status === 'Fulfilled').length;
    const respondedCount = requests.reduce(
      (sum, r) => sum + (r.responses?.filter((resp) => resp.status === 'accepted').length || 0),
      0
    );

    res.json({
      profile: serializePatientProfile(profileRow),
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
