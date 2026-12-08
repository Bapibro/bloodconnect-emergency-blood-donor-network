import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeDonationRecord } from '../db/serializers.js';
import { hydrateBloodRequests } from '../repositories/requestHydrator.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { findMatchingDonors } from '../services/matchingService.js';
import {
  createBulkNotifications,
  createNotification,
  getSocketIO,
} from '../services/notificationService.js';
import {
  BLOOD_GROUPS,
  COMPONENT_LABELS,
  COMPONENT_TYPES,
  getCompatibilitySummary,
  isDonorCompatible,
} from '../utils/bloodCompatibility.js';
import { haversineDistanceKm, resolveCoordinates } from '../utils/geo.js';

const router = express.Router();

export const REQUEST_STATUSES = [
  'Pending',
  'Matching Donors',
  'Donor Responded',
  'Fulfilled',
  'Cancelled',
  'Expired',
];

const createRequestSchema = z.object({
  patientName: z.string().trim().min(2).max(120),
  bloodGroup: z.enum(BLOOD_GROUPS),
  componentType: z.enum(COMPONENT_TYPES).default('rbc'),
  unitsRequired: z.coerce.number().int().min(1).max(20),
  hospitalName: z.string().trim().min(2).max(160),
  hospitalAddress: z.string().trim().min(3).max(260),
  city: z.string().trim().min(2).max(80),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  requiredByDate: z.string(),
  urgencyLevel: z.enum(['critical', 'urgent', 'standard']).default('urgent'),
  contactName: z.string().trim().min(2).max(100),
  contactPhone: z.string().trim().min(7).max(20),
  additionalInstructions: z.string().max(1000).optional(),
});

const respondSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
  message: z.string().max(400).optional(),
  consentToShareContact: z.boolean().optional(),
});

function sanitizeRequestForViewer(reqObj, viewer) {
  const obj = { ...reqObj };
  const requesterId = obj.requester?._id || obj.requester;
  const isRequester = viewer && String(requesterId) === String(viewer._id);
  const isAdmin = viewer?.role === 'admin';
  const hasAcceptedDonor =
    viewer?.role === 'donor' &&
    (obj.responses || []).some(
      (r) =>
        String(r.donor?._id || r.donor) === String(viewer._id) && r.status === 'accepted'
    );

  if (!viewer) {
    obj.contactPhone = 'Sign in to view verified emergency contact';
  }

  if (Array.isArray(obj.responses)) {
    obj.responses = obj.responses.map((resp) => {
      const donorObj = resp.donor && typeof resp.donor === 'object' ? { ...resp.donor } : resp.donor;
      const canSeeDonorContact =
        (isRequester || isAdmin) &&
        resp.status === 'accepted' &&
        resp.consentToShareContact === true;

      if (donorObj && typeof donorObj === 'object') {
        if (!canSeeDonorContact && String(donorObj._id) !== String(viewer?._id)) {
          delete donorObj.phone;
          delete donorObj.email;
        }
      }
      return {
        ...resp,
        donor: donorObj,
      };
    });
  }

  return {
    ...obj,
    viewerPermissions: {
      isRequester: Boolean(isRequester),
      isAdmin: Boolean(isAdmin),
      hasAcceptedDonor: Boolean(hasAcceptedDonor),
    },
  };
}

router.post(
  '/',
  authenticate,
  authorize('patient', 'hospital', 'admin'),
  validateBody(createRequestSchema),
  async (req, res, next) => {
    try {
      const supabase = getSupabase();
      const data = req.body;
      const requiredDate = new Date(data.requiredByDate);
      if (Number.isNaN(requiredDate.getTime())) {
        return res.status(400).json({ error: 'Invalid required date provided.' });
      }

      let hospitalId = null;
      if (req.user.role === 'hospital') {
        const { data: hospRow } = await supabase
          .from('hospitals')
          .select('id')
          .eq('user_id', req.user._id)
          .maybeSingle();
        if (hospRow) hospitalId = hospRow.id;
      }

      const coords = resolveCoordinates({ lat: data.lat, lng: data.lng, city: data.city });

      const { data: createdRow, error: insErr } = await supabase
        .from('blood_requests')
        .insert({
          requester_id: req.user._id,
          requester_role: req.user.role,
          hospital_id: hospitalId,
          patient_name: data.patientName,
          blood_group: data.bloodGroup,
          component_type: data.componentType,
          units_required: data.unitsRequired,
          hospital_name: data.hospitalName,
          hospital_address: data.hospitalAddress,
          city: data.city,
          lat: coords.lat,
          lng: coords.lng,
          required_by_date: requiredDate.toISOString(),
          urgency_level: data.urgencyLevel,
          contact_name: data.contactName,
          contact_phone: data.contactPhone,
          additional_instructions: data.additionalInstructions || '',
          status: 'Pending',
        })
        .select('*')
        .single();
      throwIfDbError(insErr);

      const matches = await findMatchingDonors({
        bloodGroup: data.bloodGroup,
        componentType: data.componentType,
        city: data.city,
        lat: coords.lat,
        lng: coords.lng,
        maxDistanceKm: 100,
        onlyAvailable: true,
        limit: 30,
      });

      let finalRow = createdRow;
      if (matches.donors.length > 0) {
        const { data: updRow, error: updErr } = await supabase
          .from('blood_requests')
          .update({
            status: 'Matching Donors',
            notified_donor_count: matches.donors.length,
          })
          .eq('id', createdRow.id)
          .select('*')
          .single();
        throwIfDbError(updErr);
        finalRow = updRow;

        const componentLabel = COMPONENT_LABELS[data.componentType] || 'Blood';
        const recipients = matches.donors.filter(
          (d) => String(d.userId) !== String(req.user._id)
        );
        if (recipients.length > 0) {
          await createBulkNotifications(
            recipients.map((d) => ({
              recipientId: d.userId,
              type: 'new_request',
              title: `${data.urgencyLevel.toUpperCase()}: ${data.bloodGroup} (${componentLabel}) Needed`,
              message: `${data.unitsRequired} unit(s) needed for ${data.patientName} at ${data.hospitalName}, ${data.city}. Compatibility: ${d.matchType}.`,
              relatedRequest: finalRow.id,
            }))
          );
        }
      }

      const [hydrated] = await hydrateBloodRequests([finalRow]);

      const io = getSocketIO();
      if (io) {
        io.emit('request:created', {
          _id: hydrated._id,
          bloodGroup: hydrated.bloodGroup,
          urgencyLevel: hydrated.urgencyLevel,
          city: hydrated.city,
          status: hydrated.status,
        });
      }

      res.status(201).json({
        request: hydrated,
        matchedDonorCount: matches.totalMatched,
        compatibility: matches.compatibility,
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/', optionalAuthenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const {
      status = '',
      urgencyLevel = '',
      bloodGroup = '',
      componentType = '',
      city = '',
      activeOnly = 'false',
    } = req.query;

    let query = supabase
      .from('blood_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);

    if (status && REQUEST_STATUSES.includes(status)) {
      query = query.eq('status', status);
    } else if (activeOnly === 'true') {
      query = query.in('status', ['Pending', 'Matching Donors', 'Donor Responded']);
    }
    if (urgencyLevel) query = query.eq('urgency_level', urgencyLevel);
    if (bloodGroup && BLOOD_GROUPS.includes(bloodGroup)) {
      query = query.eq('blood_group', bloodGroup);
    }
    if (componentType && COMPONENT_TYPES.includes(componentType)) {
      query = query.eq('component_type', componentType);
    }
    if (city) query = query.ilike('city', `%${city.trim()}%`);

    const { data: rows, error } = await query;
    throwIfDbError(error);

    const urgencyOrder = { critical: 0, urgent: 1, standard: 2 };
    const sortedRows = [...(rows || [])].sort(
      (a, b) => (urgencyOrder[a.urgency_level] ?? 3) - (urgencyOrder[b.urgency_level] ?? 3)
    );

    const hydrated = await hydrateBloodRequests(sortedRows);
    const sanitized = hydrated.map((r) => sanitizeRequestForViewer(r, req.user));

    const summary = {
      activeCount: sanitized.filter((r) =>
        ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
      ).length,
      criticalCount: sanitized.filter(
        (r) =>
          r.urgencyLevel === 'critical' &&
          ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
      ).length,
      respondedCount: sanitized.filter((r) => r.status === 'Donor Responded').length,
      fulfilledCount: sanitized.filter((r) => r.status === 'Fulfilled').length,
    };

    res.json({ requests: sanitized, summary });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: rows, error } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('requester_id', req.user._id)
      .order('created_at', { ascending: false });
    throwIfDbError(error);

    const hydrated = await hydrateBloodRequests(rows || []);
    res.json({
      requests: hydrated.map((r) => sanitizeRequestForViewer(r, req.user)),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/nearby', authenticate, authorize('donor'), async (req, res, next) => {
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

    const { data: reqRows, error: reqErr } = await supabase
      .from('blood_requests')
      .select('*')
      .in('status', ['Pending', 'Matching Donors', 'Donor Responded'])
      .order('created_at', { ascending: false })
      .limit(60);
    throwIfDbError(reqErr);

    const hydrated = await hydrateBloodRequests(reqRows || []);

    const compatibleRequests = hydrated
      .filter((r) => isDonorCompatible(dpRow.blood_group, r.bloodGroup, r.componentType))
      .map((r) => {
        const [reqLng, reqLat] = r.location?.coordinates || [];
        const distanceKm = haversineDistanceKm(dpRow.lat, dpRow.lng, reqLat, reqLng);
        const myResponse = (r.responses || []).find(
          (resp) => String(resp.donor?._id || resp.donor) === String(req.user._id)
        );
        return {
          ...sanitizeRequestForViewer(r, req.user),
          distanceKm,
          myResponse: myResponse || null,
        };
      })
      .sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));

    res.json({ requests: compatibleRequests });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuthenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: row, error } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(error);

    if (!row) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const [hydrated] = await hydrateBloodRequests([row], { includeRequester: true });

    const matching = await findMatchingDonors({
      bloodGroup: hydrated.bloodGroup,
      componentType: hydrated.componentType,
      city: hydrated.city,
      lat: row.lat,
      lng: row.lng,
      maxDistanceKm: 100,
      onlyAvailable: true,
      limit: 20,
    });

    const compatibility = getCompatibilitySummary(hydrated.bloodGroup, hydrated.componentType);

    res.json({
      request: sanitizeRequestForViewer(hydrated, req.user),
      compatibility,
      matchedDonors: matching.donors,
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/:id/respond',
  authenticate,
  authorize('donor'),
  validateBody(respondSchema),
  async (req, res, next) => {
    try {
      const supabase = getSupabase();
      const { decision, message = '', consentToShareContact = false } = req.body;

      const { data: reqRow, error: reqErr } = await supabase
        .from('blood_requests')
        .select('*')
        .eq('id', req.params.id)
        .maybeSingle();
      throwIfDbError(reqErr);

      if (!reqRow) {
        return res.status(404).json({ error: 'Blood request not found.' });
      }

      if (['Fulfilled', 'Cancelled', 'Expired'].includes(reqRow.status)) {
        return res.status(400).json({
          error: `Cannot respond to a request that is already ${reqRow.status}.`,
        });
      }

      const { data: dpRow, error: dpErr } = await supabase
        .from('donor_profiles')
        .select('*')
        .eq('user_id', req.user._id)
        .maybeSingle();
      throwIfDbError(dpErr);

      if (!dpRow) {
        return res.status(404).json({ error: 'Donor profile not found.' });
      }

      if (
        decision === 'accepted' &&
        !isDonorCompatible(dpRow.blood_group, reqRow.blood_group, reqRow.component_type)
      ) {
        return res.status(400).json({
          error: `Your blood group (${dpRow.blood_group}) is not compatible with ${reqRow.blood_group} for ${COMPONENT_LABELS[reqRow.component_type]}.`,
        });
      }

      const { error: upsertErr } = await supabase
        .from('request_responses')
        .upsert(
          {
            request_id: reqRow.id,
            donor_id: req.user._id,
            donor_profile_id: dpRow.id,
            status: decision,
            message,
            consent_to_share_contact: decision === 'accepted' ? Boolean(consentToShareContact) : false,
            responded_at: new Date().toISOString(),
          },
          { onConflict: 'request_id,donor_id' }
        )
        .select('*');
      throwIfDbError(upsertErr);

      let updatedReqRow = reqRow;
      if (decision === 'accepted') {
        const { data: upd, error: updErr } = await supabase
          .from('blood_requests')
          .update({ status: 'Donor Responded' })
          .eq('id', reqRow.id)
          .select('*')
          .single();
        throwIfDbError(updErr);
        updatedReqRow = upd;
      }

      await createNotification({
        recipientId: reqRow.requester_id,
        type: decision === 'accepted' ? 'request_accepted' : 'request_declined',
        title:
          decision === 'accepted'
            ? `Donor Accepted Request for ${reqRow.patient_name}`
            : `Donor Declined Request for ${reqRow.patient_name}`,
        message:
          decision === 'accepted'
            ? `${req.user.name} (${dpRow.blood_group}) accepted your ${reqRow.blood_group} request at ${reqRow.hospital_name}.${consentToShareContact ? ' Contact details shared with consent.' : ''}`
            : `${req.user.name} could not fulfill the ${reqRow.blood_group} request right now.`,
        relatedRequest: reqRow.id,
        sendEmail: decision === 'accepted',
      });

      const io = getSocketIO();
      if (io) {
        io.emit('request:updated', { _id: updatedReqRow.id, status: updatedReqRow.status });
      }

      const [hydrated] = await hydrateBloodRequests([updatedReqRow]);
      res.json({
        message:
          decision === 'accepted'
            ? 'Thank you for stepping up! The requester has been notified.'
            : 'Response recorded.',
        request: sanitizeRequestForViewer(hydrated, req.user),
      });
    } catch (err) {
      next(err);
    }
  }
);

async function updateStatusHandler(req, res, next) {
  try {
    const supabase = getSupabase();
    const { status } = z.object({ status: z.enum(REQUEST_STATUSES) }).parse(req.body);

    const { data: reqRow, error: findErr } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(findErr);

    if (!reqRow) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const isOwner = String(reqRow.requester_id) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Only the requester or an admin can update status.' });
    }

    const updates = { status };
    if (status === 'Fulfilled') {
      updates.fulfilled_at = new Date().toISOString();
      updates.units_fulfilled = Math.max(reqRow.units_fulfilled || 0, reqRow.units_required);
    }

    const { data: updatedRow, error: updErr } = await supabase
      .from('blood_requests')
      .update(updates)
      .eq('id', reqRow.id)
      .select('*')
      .single();
    throwIfDbError(updErr);

    if (['Fulfilled', 'Cancelled'].includes(status)) {
      const { data: acceptedResps } = await supabase
        .from('request_responses')
        .select('donor_id')
        .eq('request_id', reqRow.id)
        .eq('status', 'accepted');

      if (acceptedResps?.length) {
        const notifType = status === 'Fulfilled' ? 'request_fulfilled' : 'request_cancelled';
        await createBulkNotifications(
          acceptedResps.map((r) => ({
            recipientId: r.donor_id,
            type: notifType,
            title: `Blood Request ${status}: ${reqRow.patient_name}`,
            message: `The ${reqRow.blood_group} request at ${reqRow.hospital_name} has been marked as ${status}.`,
            relatedRequest: reqRow.id,
          }))
        );
      }
    }

    const [hydrated] = await hydrateBloodRequests([updatedRow]);
    res.json({ request: sanitizeRequestForViewer(hydrated, req.user) });
  } catch (err) {
    next(err);
  }
}

router.patch('/:id/status', authenticate, updateStatusHandler);
router.put('/:id/status', authenticate, updateStatusHandler);

router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: reqRow, error: findErr } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(findErr);

    if (!reqRow) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const isOwner = String(reqRow.requester_id) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Only the requester or an admin can delete this request.' });
    }

    const { data: acceptedResps } = await supabase
      .from('request_responses')
      .select('donor_id')
      .eq('request_id', reqRow.id)
      .eq('status', 'accepted');

    if (acceptedResps?.length) {
      await createBulkNotifications(
        acceptedResps.map((r) => ({
          recipientId: r.donor_id,
          type: 'request_cancelled',
          title: `Blood Request Cancelled: ${reqRow.patient_name}`,
          message: `The ${reqRow.blood_group} request at ${reqRow.hospital_name} was cancelled.`,
          relatedRequest: null,
        }))
      );
    }

    const { error: delErr } = await supabase.from('blood_requests').delete().eq('id', reqRow.id);
    throwIfDbError(delErr);

    res.json({ message: 'Blood request deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/complete', authenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { donorId, unitsDonated = 1, notes = '' } = z
      .object({
        donorId: z.string(),
        unitsDonated: z.coerce.number().int().min(1).max(3).default(1),
        notes: z.string().max(400).optional(),
      })
      .parse(req.body);

    const { data: reqRow, error: findErr } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(findErr);

    if (!reqRow) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const isOwner = String(reqRow.requester_id) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ error: 'Not authorized to record donation for this request.' });
    }

    const { data: dpRow, error: dpErr } = await supabase
      .from('donor_profiles')
      .select('*')
      .eq('user_id', donorId)
      .maybeSingle();
    throwIfDbError(dpErr);

    if (!dpRow) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    await supabase
      .from('request_responses')
      .update({ status: 'completed' })
      .eq('request_id', reqRow.id)
      .eq('donor_id', donorId);

    const nextUnitsFulfilled = (reqRow.units_fulfilled || 0) + unitsDonated;
    const reqUpdates = { units_fulfilled: nextUnitsFulfilled };
    if (nextUnitsFulfilled >= reqRow.units_required) {
      reqUpdates.status = 'Fulfilled';
      reqUpdates.fulfilled_at = new Date().toISOString();
    }

    const { data: updatedReqRow, error: updErr } = await supabase
      .from('blood_requests')
      .update(reqUpdates)
      .eq('id', reqRow.id)
      .select('*')
      .single();
    throwIfDbError(updErr);

    const nowIso = new Date().toISOString();
    const { data: donRow, error: donErr } = await supabase
      .from('donation_records')
      .insert({
        donor_id: donorId,
        donor_profile_id: dpRow.id,
        blood_request_id: reqRow.id,
        hospital_name: reqRow.hospital_name,
        city: reqRow.city,
        blood_group: dpRow.blood_group,
        component_type: reqRow.component_type,
        units_donated: unitsDonated,
        donation_date: nowIso,
        status: 'completed',
        verified_by_hospital: req.user.role === 'hospital' || req.user.role === 'admin',
        notes,
      })
      .select('*')
      .single();
    throwIfDbError(donErr);

    await supabase
      .from('donor_profiles')
      .update({
        total_donations: (dpRow.total_donations || 0) + 1,
        last_donation_date: nowIso,
        availability_status: 'cooldown',
      })
      .eq('id', dpRow.id);

    await createNotification({
      recipientId: donorId,
      type: 'request_fulfilled',
      title: 'Donation Recorded — Thank You!',
      message: `Your donation at ${reqRow.hospital_name} has been recorded. Your profile is now in recovery cooldown.`,
      relatedRequest: reqRow.id,
    });

    const [hydrated] = await hydrateBloodRequests([updatedReqRow]);
    res.json({
      request: sanitizeRequestForViewer(hydrated, req.user),
      donationRecord: serializeDonationRecord(donRow),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
