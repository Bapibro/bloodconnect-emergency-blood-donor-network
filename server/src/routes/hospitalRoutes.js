import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeHospital } from '../db/serializers.js';
import { hydrateBloodRequests } from '../repositories/requestHydrator.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { resolveCoordinates } from '../utils/geo.js';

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
    const supabase = getSupabase();
    const { city = '' } = req.query;

    let query = supabase
      .from('hospitals')
      .select('*')
      .eq('verification_status', 'verified')
      .order('hospital_name', { ascending: true });

    if (city) {
      query = query.ilike('city', `%${city.trim()}%`);
    }

    const { data: rows, error } = await query;
    throwIfDbError(error);

    res.json({
      hospitals: (rows || []).map((r) => {
        const h = serializeHospital(r);
        return {
          _id: h._id,
          hospitalName: h.hospitalName,
          hospitalType: h.hospitalType,
          emergencyDeskPhone: h.emergencyDeskPhone,
          hasBloodBank: h.hasBloodBank,
          location: h.location,
          verificationStatus: h.verificationStatus,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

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
      const supabase = getSupabase();
      const data = req.body;
      const coords = resolveCoordinates({
        lat: data.location.lat,
        lng: data.location.lng,
        city: data.location.city,
      });

      const { data: existing } = await supabase
        .from('hospitals')
        .select('*')
        .eq('user_id', req.user._id)
        .maybeSingle();

      if (existing) {
        const { data: updated, error: updErr } = await supabase
          .from('hospitals')
          .update({
            hospital_name: data.hospitalName,
            hospital_type: data.hospitalType,
            contact_email: data.contactEmail || req.user.email,
            contact_phone: data.contactPhone,
            emergency_desk_phone: data.emergencyDeskPhone || data.contactPhone,
            has_blood_bank: data.hasBloodBank ?? true,
            address: data.location.address,
            area: data.location.area || '',
            city: data.location.city,
            state: data.location.state || '',
            lat: coords.lat,
            lng: coords.lng,
          })
          .eq('id', existing.id)
          .select('*')
          .single();
        throwIfDbError(updErr);
        return res.json({ hospital: serializeHospital(updated) });
      }

      const { data: created, error: insErr } = await supabase
        .from('hospitals')
        .insert({
          user_id: req.user._id,
          hospital_name: data.hospitalName,
          registration_number: data.registrationNumber,
          hospital_type: data.hospitalType,
          verification_status: 'pending',
          contact_email: data.contactEmail || req.user.email,
          contact_phone: data.contactPhone,
          emergency_desk_phone: data.emergencyDeskPhone || data.contactPhone,
          has_blood_bank: data.hasBloodBank ?? true,
          address: data.location.address,
          area: data.location.area || '',
          city: data.location.city,
          state: data.location.state || '',
          lat: coords.lat,
          lng: coords.lng,
        })
        .select('*')
        .single();

      throwIfDbError(insErr);
      res.status(201).json({ hospital: serializeHospital(created) });
    } catch (err) {
      next(err);
    }
  }
);

async function getHospitalProfileHandler(req, res, next) {
  try {
    const supabase = getSupabase();
    const { data: row, error } = await supabase
      .from('hospitals')
      .select('*')
      .eq('user_id', req.user._id)
      .maybeSingle();
    throwIfDbError(error);

    if (!row) {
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
      hospital: serializeHospital(row),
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
      const supabase = getSupabase();
      const data = req.body;

      const { data: existing, error: findErr } = await supabase
        .from('hospitals')
        .select('*')
        .eq('user_id', req.user._id)
        .maybeSingle();
      throwIfDbError(findErr);

      if (!existing) {
        return res.status(404).json({ error: 'Hospital profile not found.' });
      }

      const updates = {};
      if (data.hospitalName) updates.hospital_name = data.hospitalName;
      if (data.hospitalType) updates.hospital_type = data.hospitalType;
      if (data.contactEmail) updates.contact_email = data.contactEmail;
      if (data.contactPhone) {
        updates.contact_phone = data.contactPhone;
        await supabase.from('users').update({ phone: data.contactPhone }).eq('id', req.user._id);
      }
      if (data.emergencyDeskPhone !== undefined) {
        updates.emergency_desk_phone = data.emergencyDeskPhone;
      }
      if (data.hasBloodBank !== undefined) updates.has_blood_bank = data.hasBloodBank;
      if (data.location) {
        const coords = resolveCoordinates({
          lat: data.location.lat,
          lng: data.location.lng,
          city: data.location.city,
        });
        updates.address = data.location.address;
        updates.area = data.location.area ?? existing.area;
        updates.city = data.location.city;
        updates.state = data.location.state ?? existing.state;
        updates.lat = coords.lat;
        updates.lng = coords.lng;
      }

      let saved = existing;
      if (Object.keys(updates).length > 0) {
        const { data: updRow, error: updErr } = await supabase
          .from('hospitals')
          .update(updates)
          .eq('id', existing.id)
          .select('*')
          .single();
        throwIfDbError(updErr);
        saved = updRow;
      }

      res.json({ hospital: serializeHospital(saved) });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/me/dashboard', authenticate, authorize('hospital'), async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: hospRow, error: hErr } = await supabase
      .from('hospitals')
      .select('*')
      .eq('user_id', req.user._id)
      .maybeSingle();
    throwIfDbError(hErr);

    if (!hospRow) {
      return res.status(404).json({ error: 'Hospital profile not found.' });
    }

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
      hospital: serializeHospital(hospRow),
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
