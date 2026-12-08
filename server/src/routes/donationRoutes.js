import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeDonationRecord } from '../db/serializers.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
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
    const supabase = getSupabase();
    const { data: rows, error } = await supabase
      .from('donation_records')
      .select('*')
      .eq('donor_id', req.user._id)
      .order('donation_date', { ascending: false });
    throwIfDbError(error);

    const requestIds = Array.from(
      new Set((rows || []).map((r) => r.blood_request_id).filter(Boolean))
    );
    let reqMap = {};
    if (requestIds.length) {
      const { data: reqRows } = await supabase
        .from('blood_requests')
        .select('id, patient_name, urgency_level, blood_group')
        .in('id', requestIds);
      reqMap = Object.fromEntries((reqRows || []).map((r) => [r.id, r]));
    }

    res.json({
      donations: (rows || []).map((d) =>
        serializeDonationRecord(d, d.blood_request_id ? reqMap[d.blood_request_id] : null)
      ),
    });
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

      const date = new Date(req.body.donationDate);
      if (Number.isNaN(date.getTime()) || date > new Date()) {
        return res
          .status(400)
          .json({ error: 'Please provide a valid past or current donation date.' });
      }

      const { data: created, error: insErr } = await supabase
        .from('donation_records')
        .insert({
          donor_id: req.user._id,
          donor_profile_id: dpRow.id,
          hospital_name: req.body.hospitalName,
          city: req.body.city,
          blood_group: dpRow.blood_group,
          component_type: req.body.componentType,
          units_donated: req.body.unitsDonated,
          donation_date: date.toISOString(),
          status: 'completed',
          verified_by_hospital: false,
          notes: req.body.notes || '',
        })
        .select('*')
        .single();
      throwIfDbError(insErr);

      const currentLast = dpRow.last_donation_date ? new Date(dpRow.last_donation_date) : null;
      const nextLast = !currentLast || date > currentLast ? date.toISOString() : dpRow.last_donation_date;

      await supabase
        .from('donor_profiles')
        .update({
          total_donations: (dpRow.total_donations || 0) + 1,
          last_donation_date: nextLast,
        })
        .eq('id', dpRow.id);

      res.status(201).json({ donation: serializeDonationRecord(created) });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
