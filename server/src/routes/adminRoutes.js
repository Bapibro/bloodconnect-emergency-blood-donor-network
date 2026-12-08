import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import {
  serializeAdminLog,
  serializeDonorProfile,
  serializeHospital,
  serializeUser,
} from '../db/serializers.js';
import { hydrateBloodRequests } from '../repositories/requestHydrator.js';
import { REQUEST_STATUSES } from './requestRoutes.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { logAdminAction } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const router = express.Router();

router.use(authenticate, authorize('admin'));

async function getAnalyticsHandler(_req, res, next) {
  try {
    const supabase = getSupabase();
    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [
      { data: donors, error: dErr },
      { data: hospitals, error: hErr },
      { data: requests, error: rErr },
      { data: donations, error: donErr },
      { data: flaggedUsers, error: uErr },
    ] = await Promise.all([
      supabase.from('donor_profiles').select('blood_group, availability_status, verification_status'),
      supabase.from('hospitals').select('verification_status'),
      supabase.from('blood_requests').select('status, urgency_level, created_at'),
      supabase
        .from('donation_records')
        .select('units_donated, donation_date')
        .gte('donation_date', sixMonthsAgo.toISOString()),
      supabase
        .from('users')
        .select('id')
        .or('reported_count.gt.0,is_suspended.eq.true'),
    ]);

    throwIfDbError(dErr);
    throwIfDbError(hErr);
    throwIfDbError(rErr);
    throwIfDbError(donErr);
    throwIfDbError(uErr);

    const donorList = donors || [];
    const hospList = hospitals || [];
    const reqList = requests || [];
    const donList = donations || [];

    const activeStatuses = new Set(['Pending', 'Matching Donors', 'Donor Responded']);

    const groupCounts = Object.fromEntries(BLOOD_GROUPS.map((bg) => [bg, 0]));
    for (const d of donorList) {
      if (groupCounts[d.blood_group] !== undefined) {
        groupCounts[d.blood_group] += 1;
      }
    }
    const bloodGroupDistribution = BLOOD_GROUPS.map((bloodGroup) => ({
      bloodGroup,
      donors: groupCounts[bloodGroup],
    }));

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyActivity = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();

      const donUnits = donList
        .filter((x) => {
          const dt = new Date(x.donation_date);
          return dt.getFullYear() === y && dt.getMonth() === m;
        })
        .reduce((sum, x) => sum + (x.units_donated || 0), 0);

      const reqCount = reqList.filter((x) => {
        const dt = new Date(x.created_at);
        return dt.getFullYear() === y && dt.getMonth() === m;
      }).length;

      monthlyActivity.push({
        month: `${monthLabels[m]} ${String(y).slice(2)}`,
        donations: donUnits,
        requests: reqCount,
      });
    }

    res.json({
      totals: {
        totalDonors: donorList.length,
        availableDonors: donorList.filter((d) => d.availability_status === 'available').length,
        verifiedDonors: donorList.filter((d) => d.verification_status === 'verified').length,
        totalHospitals: hospList.length,
        verifiedHospitals: hospList.filter((h) => h.verification_status === 'verified').length,
        pendingHospitals: hospList.filter((h) => h.verification_status === 'pending').length,
        totalRequests: reqList.length,
        activeRequests: reqList.filter((r) => activeStatuses.has(r.status)).length,
        fulfilledRequests: reqList.filter((r) => r.status === 'Fulfilled').length,
        criticalRequests: reqList.filter(
          (r) => r.urgency_level === 'critical' && activeStatuses.has(r.status)
        ).length,
        flaggedAccounts: (flaggedUsers || []).length,
      },
      bloodGroupDistribution,
      monthlyActivity,
    });
  } catch (err) {
    next(err);
  }
}

router.get('/analytics', getAnalyticsHandler);
router.get('/dashboard', getAnalyticsHandler);

router.get('/users', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { role = '', search = '', flagged = '' } = req.query;

    let query = supabase
      .from('users')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(150);

    if (role) query = query.eq('role', role);
    if (flagged === 'true') {
      query = query.or('reported_count.gt.0,is_suspended.eq.true');
    }
    if (search) {
      const term = `%${search.trim()}%`;
      query = query.or(`name.ilike.${term},email.ilike.${term}`);
    }

    const { data: userRows, error: uErr } = await query;
    throwIfDbError(uErr);

    const userIds = (userRows || []).map((u) => u.id);
    let donorMap = {};
    let hospitalMap = {};

    if (userIds.length > 0) {
      const [{ data: dpRows }, { data: hRows }] = await Promise.all([
        supabase.from('donor_profiles').select('*').in('user_id', userIds),
        supabase.from('hospitals').select('*').in('user_id', userIds),
      ]);
      donorMap = Object.fromEntries((dpRows || []).map((d) => [d.user_id, serializeDonorProfile(d)]));
      hospitalMap = Object.fromEntries((hRows || []).map((h) => [h.user_id, serializeHospital(h)]));
    }

    res.json({
      users: (userRows || []).map((u) => ({
        ...serializeUser(u),
        donorProfile: donorMap[u.id] || null,
        hospitalProfile: hospitalMap[u.id] || null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const body = z
      .object({
        isSuspended: z.boolean().optional(),
        isActive: z.boolean().optional(),
        clearReports: z.boolean().optional(),
      })
      .parse(req.body);

    if (String(req.params.id) === String(req.user._id) && body.isSuspended) {
      return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    }

    const { data: existing, error: findErr } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(findErr);

    if (!existing) return res.status(404).json({ error: 'User not found.' });

    const updates = {};
    if (body.isSuspended !== undefined) updates.is_suspended = body.isSuspended;
    if (body.isActive !== undefined) updates.is_active = body.isActive;
    if (body.clearReports) {
      updates.reported_count = 0;
      updates.report_notes = [];
    }

    let saved = existing;
    if (Object.keys(updates).length > 0) {
      const { data: updRow, error: updErr } = await supabase
        .from('users')
        .update(updates)
        .eq('id', existing.id)
        .select('*')
        .single();
      throwIfDbError(updErr);
      saved = updRow;
    }

    await logAdminAction({
      actorId: req.user._id,
      action: body.isSuspended ? 'USER_SUSPENDED' : 'USER_UPDATED',
      targetType: 'user',
      targetId: saved.id,
      details: `Updated user ${saved.email}: suspended=${saved.is_suspended}, active=${saved.is_active}`,
      ipAddress: req.ip,
    });

    res.json({ user: serializeUser(saved) });
  } catch (err) {
    next(err);
  }
});

router.put('/users/:id/verify', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { verificationStatus = 'verified', verificationNotes = '' } = z
      .object({
        verificationStatus: z.enum(['pending', 'verified', 'rejected', 'flagged']).default('verified'),
        verificationNotes: z.string().max(300).optional(),
      })
      .parse(req.body || {});

    const { data: targetUser, error: uErr } = await supabase
      .from('users')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    throwIfDbError(uErr);

    if (!targetUser) return res.status(404).json({ error: 'User not found.' });

    if (targetUser.role === 'hospital') {
      const mapped = verificationStatus === 'flagged' ? 'rejected' : verificationStatus;
      const { data: hospRow, error: hErr } = await supabase
        .from('hospitals')
        .update({
          verification_status: mapped,
          verification_notes: verificationNotes,
          verified_by: req.user._id,
          verified_at: new Date().toISOString(),
        })
        .eq('user_id', targetUser.id)
        .select('*')
        .maybeSingle();
      throwIfDbError(hErr);

      if (!hospRow) return res.status(404).json({ error: 'Hospital profile not found.' });

      await logAdminAction({
        actorId: req.user._id,
        action: `HOSPITAL_${mapped.toUpperCase()}`,
        targetType: 'hospital',
        targetId: hospRow.id,
        details: `${hospRow.hospital_name} verified via /users/:id/verify -> ${mapped}`,
        ipAddress: req.ip,
      });

      return res.json({ user: serializeUser(targetUser), hospital: serializeHospital(hospRow) });
    }

    if (targetUser.role === 'donor') {
      const mapped = verificationStatus === 'rejected' ? 'flagged' : verificationStatus;
      const { data: dpRow, error: dpErr } = await supabase
        .from('donor_profiles')
        .update({ verification_status: mapped })
        .eq('user_id', targetUser.id)
        .select('*')
        .maybeSingle();
      throwIfDbError(dpErr);

      if (!dpRow) return res.status(404).json({ error: 'Donor profile not found.' });

      await logAdminAction({
        actorId: req.user._id,
        action: `DONOR_${mapped.toUpperCase()}`,
        targetType: 'donor',
        targetId: dpRow.id,
        details: `Donor ${targetUser.email} -> ${mapped}`,
        ipAddress: req.ip,
      });

      return res.json({ user: serializeUser(targetUser), donor: serializeDonorProfile(dpRow) });
    }

    return res.status(400).json({ error: 'Verification applies to donor or hospital accounts.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/donors/:id/verify', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { verificationStatus } = z
      .object({ verificationStatus: z.enum(['pending', 'verified', 'flagged']) })
      .parse(req.body);

    const { data: dpRow, error: dpErr } = await supabase
      .from('donor_profiles')
      .update({ verification_status: verificationStatus })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    throwIfDbError(dpErr);

    if (!dpRow) return res.status(404).json({ error: 'Donor profile not found.' });

    const { data: donorUser } = await supabase
      .from('users')
      .select('id, name, email')
      .eq('id', dpRow.user_id)
      .maybeSingle();

    await logAdminAction({
      actorId: req.user._id,
      action: `DONOR_${verificationStatus.toUpperCase()}`,
      targetType: 'donor',
      targetId: dpRow.id,
      details: `Donor ${donorUser?.email || dpRow.id} marked as ${verificationStatus}`,
      ipAddress: req.ip,
    });

    if (donorUser?.id) {
      await createNotification({
        recipientId: donorUser.id,
        type: 'system',
        title: `Donor Verification Status: ${verificationStatus}`,
        message: `An administrator updated your donor verification status to "${verificationStatus}".`,
      });
    }

    res.json({
      donor: {
        ...serializeDonorProfile(dpRow),
        user: donorUser ? { _id: donorUser.id, name: donorUser.name, email: donorUser.email } : dpRow.user_id,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/hospitals', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { status = '' } = req.query;

    let query = supabase.from('hospitals').select('*').order('created_at', { ascending: false });
    if (status) query = query.eq('verification_status', status);

    const { data: rows, error } = await query;
    throwIfDbError(error);

    const userIds = Array.from(new Set((rows || []).map((h) => h.user_id)));
    let userMap = {};
    if (userIds.length) {
      const { data: uRows } = await supabase
        .from('users')
        .select('id, name, email, phone, is_suspended')
        .in('id', userIds);
      userMap = Object.fromEntries((uRows || []).map((u) => [u.id, u]));
    }

    res.json({
      hospitals: (rows || []).map((h) => {
        const u = userMap[h.user_id];
        return {
          ...serializeHospital(h),
          user: u
            ? {
                _id: u.id,
                name: u.name,
                email: u.email,
                phone: u.phone,
                isSuspended: u.is_suspended,
              }
            : h.user_id,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/hospitals/:id/verify', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { verificationStatus, verificationNotes = '' } = z
      .object({
        verificationStatus: z.enum(['pending', 'verified', 'rejected']),
        verificationNotes: z.string().max(300).optional(),
      })
      .parse(req.body);

    const { data: hospRow, error: hErr } = await supabase
      .from('hospitals')
      .update({
        verification_status: verificationStatus,
        verification_notes: verificationNotes,
        verified_by: req.user._id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    throwIfDbError(hErr);

    if (!hospRow) return res.status(404).json({ error: 'Hospital not found.' });

    await logAdminAction({
      actorId: req.user._id,
      action: `HOSPITAL_${verificationStatus.toUpperCase()}`,
      targetType: 'hospital',
      targetId: hospRow.id,
      details: `${hospRow.hospital_name} (${hospRow.registration_number}) -> ${verificationStatus}`,
      ipAddress: req.ip,
    });

    await createNotification({
      recipientId: hospRow.user_id,
      type: 'system',
      title: `Hospital Account ${verificationStatus.toUpperCase()}`,
      message: `Your hospital account "${hospRow.hospital_name}" verification status is now "${verificationStatus}".`,
      sendEmail: true,
    });

    res.json({ hospital: serializeHospital(hospRow) });
  } catch (err) {
    next(err);
  }
});

router.get('/requests', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { status = '', urgencyLevel = '' } = req.query;

    let query = supabase
      .from('blood_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (status) query = query.eq('status', status);
    if (urgencyLevel) query = query.eq('urgency_level', urgencyLevel);

    const { data: rows, error } = await query;
    throwIfDbError(error);

    const hydrated = await hydrateBloodRequests(rows || [], { includeRequester: true });
    res.json({ requests: hydrated });
  } catch (err) {
    next(err);
  }
});

router.patch('/requests/:id', async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { status } = z.object({ status: z.enum(REQUEST_STATUSES) }).parse(req.body);

    const updates = { status };
    if (status === 'Fulfilled') {
      updates.fulfilled_at = new Date().toISOString();
    }

    const { data: reqRow, error: rErr } = await supabase
      .from('blood_requests')
      .update(updates)
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    throwIfDbError(rErr);

    if (!reqRow) return res.status(404).json({ error: 'Blood request not found.' });

    await logAdminAction({
      actorId: req.user._id,
      action: 'REQUEST_STATUS_MODERATED',
      targetType: 'request',
      targetId: reqRow.id,
      details: `Request for ${reqRow.patient_name} (${reqRow.blood_group}) set to ${status}`,
      ipAddress: req.ip,
    });

    const [hydrated] = await hydrateBloodRequests([reqRow]);
    res.json({ request: hydrated });
  } catch (err) {
    next(err);
  }
});

router.get('/logs', async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: rows, error } = await supabase
      .from('admin_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    throwIfDbError(error);

    const actorIds = Array.from(new Set((rows || []).map((l) => l.actor_id).filter(Boolean)));
    let actorMap = {};
    if (actorIds.length) {
      const { data: actors } = await supabase
        .from('users')
        .select('id, name, email, role')
        .in('id', actorIds);
      actorMap = Object.fromEntries((actors || []).map((a) => [a.id, a]));
    }

    res.json({
      logs: (rows || []).map((l) => serializeAdminLog(l, l.actor_id ? actorMap[l.actor_id] : null)),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
