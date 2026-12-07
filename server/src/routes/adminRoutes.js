import express from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { BloodRequest, REQUEST_STATUSES } from '../models/BloodRequest.js';
import { DonationRecord } from '../models/DonationRecord.js';
import { AdminLog } from '../models/AdminLog.js';
import { logAdminAction } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const router = express.Router();

router.use(authenticate, authorize('admin'));

// Admin Analytics & Charts Data
async function getAnalyticsHandler(_req, res, next) {
  try {
    const [
      totalDonors,
      availableDonors,
      verifiedDonors,
      totalHospitals,
      verifiedHospitals,
      pendingHospitals,
      totalRequests,
      activeRequests,
      fulfilledRequests,
      criticalRequests,
      flaggedAccounts,
    ] = await Promise.all([
      DonorProfile.countDocuments(),
      DonorProfile.countDocuments({ availabilityStatus: 'available' }),
      DonorProfile.countDocuments({ verificationStatus: 'verified' }),
      Hospital.countDocuments(),
      Hospital.countDocuments({ verificationStatus: 'verified' }),
      Hospital.countDocuments({ verificationStatus: 'pending' }),
      BloodRequest.countDocuments(),
      BloodRequest.countDocuments({
        status: { $in: ['Pending', 'Matching Donors', 'Donor Responded'] },
      }),
      BloodRequest.countDocuments({ status: 'Fulfilled' }),
      BloodRequest.countDocuments({
        urgencyLevel: 'critical',
        status: { $in: ['Pending', 'Matching Donors', 'Donor Responded'] },
      }),
      User.countDocuments({ $or: [{ reportedCount: { $gt: 0 } }, { isSuspended: true }] }),
    ]);

    const rawGroupAgg = await DonorProfile.aggregate([
      { $group: { _id: '$bloodGroup', count: { $sum: 1 } } },
    ]);
    const groupMap = Object.fromEntries(rawGroupAgg.map((g) => [g._id, g.count]));
    const bloodGroupDistribution = BLOOD_GROUPS.map((bg) => ({
      bloodGroup: bg,
      donors: groupMap[bg] || 0,
    }));

    const now = new Date();
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [donationsByMonth, requestsByMonth] = await Promise.all([
      DonationRecord.aggregate([
        { $match: { donationDate: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$donationDate' }, month: { $month: '$donationDate' } },
            donations: { $sum: '$unitsDonated' },
          },
        },
      ]),
      BloodRequest.aggregate([
        { $match: { createdAt: { $gte: sixMonthsAgo } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            requests: { $sum: 1 },
          },
        },
      ]),
    ]);

    const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyActivity = [];
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const don = donationsByMonth.find((x) => x._id.year === y && x._id.month === m);
      const req = requestsByMonth.find((x) => x._id.year === y && x._id.month === m);
      monthlyActivity.push({
        month: `${monthLabels[m - 1]} ${String(y).slice(2)}`,
        donations: don?.donations || 0,
        requests: req?.requests || 0,
      });
    }

    res.json({
      totals: {
        totalDonors,
        availableDonors,
        verifiedDonors,
        totalHospitals,
        verifiedHospitals,
        pendingHospitals,
        totalRequests,
        activeRequests,
        fulfilledRequests,
        criticalRequests,
        flaggedAccounts,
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

// List users with role/search filters
router.get('/users', async (req, res, next) => {
  try {
    const { role = '', search = '', flagged = '' } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (flagged === 'true') {
      filter.$or = [{ reportedCount: { $gt: 0 } }, { isSuspended: true }];
    }
    if (search) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$and = [...(filter.$and || []), { $or: [{ name: regex }, { email: regex }] }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).limit(150).lean();
    const donorProfiles = await DonorProfile.find({
      user: { $in: users.map((u) => u._id) },
    }).lean();
    const hospitals = await Hospital.find({
      user: { $in: users.map((u) => u._id) },
    }).lean();

    const donorMap = Object.fromEntries(donorProfiles.map((d) => [d.user.toString(), d]));
    const hospitalMap = Object.fromEntries(hospitals.map((h) => [h.user.toString(), h]));

    res.json({
      users: users.map((u) => ({
        ...u,
        donorProfile: donorMap[u._id.toString()] || null,
        hospitalProfile: hospitalMap[u._id.toString()] || null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Suspend / unsuspend / activate user
router.patch('/users/:id', async (req, res, next) => {
  try {
    const body = z
      .object({
        isSuspended: z.boolean().optional(),
        isActive: z.boolean().optional(),
        clearReports: z.boolean().optional(),
      })
      .parse(req.body);

    if (req.params.id === req.user._id.toString() && body.isSuspended) {
      return res.status(400).json({ error: 'You cannot suspend your own administrator account.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (body.isSuspended !== undefined) user.isSuspended = body.isSuspended;
    if (body.isActive !== undefined) user.isActive = body.isActive;
    if (body.clearReports) {
      user.reportedCount = 0;
      user.reportNotes = [];
    }
    await user.save();

    await logAdminAction({
      actorId: req.user._id,
      action: body.isSuspended ? 'USER_SUSPENDED' : 'USER_UPDATED',
      targetType: 'user',
      targetId: user._id,
      details: `Updated user ${user.email}: suspended=${user.isSuspended}, active=${user.isActive}`,
      ipAddress: req.ip,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Unified verification endpoint by User ID (supports donor or hospital accounts)
router.put('/users/:id/verify', async (req, res, next) => {
  try {
    const { verificationStatus = 'verified', verificationNotes = '' } = z
      .object({
        verificationStatus: z.enum(['pending', 'verified', 'rejected', 'flagged']).default('verified'),
        verificationNotes: z.string().max(300).optional(),
      })
      .parse(req.body || {});

    const targetUser = await User.findById(req.params.id);
    if (!targetUser) return res.status(404).json({ error: 'User not found.' });

    if (targetUser.role === 'hospital') {
      const mapped = verificationStatus === 'flagged' ? 'rejected' : verificationStatus;
      const hospital = await Hospital.findOneAndUpdate(
        { user: targetUser._id },
        {
          verificationStatus: mapped,
          verificationNotes,
          verifiedBy: req.user._id,
          verifiedAt: new Date(),
        },
        { new: true }
      );
      if (!hospital) return res.status(404).json({ error: 'Hospital profile not found.' });

      await logAdminAction({
        actorId: req.user._id,
        action: `HOSPITAL_${mapped.toUpperCase()}`,
        targetType: 'hospital',
        targetId: hospital._id,
        details: `${hospital.hospitalName} verified via /users/:id/verify -> ${mapped}`,
        ipAddress: req.ip,
      });

      return res.json({ user: targetUser, hospital });
    }

    if (targetUser.role === 'donor') {
      const mapped = verificationStatus === 'rejected' ? 'flagged' : verificationStatus;
      const donor = await DonorProfile.findOneAndUpdate(
        { user: targetUser._id },
        { verificationStatus: mapped },
        { new: true }
      );
      if (!donor) return res.status(404).json({ error: 'Donor profile not found.' });

      await logAdminAction({
        actorId: req.user._id,
        action: `DONOR_${mapped.toUpperCase()}`,
        targetType: 'donor',
        targetId: donor._id,
        details: `Donor ${targetUser.email} -> ${mapped}`,
        ipAddress: req.ip,
      });

      return res.json({ user: targetUser, donor });
    }

    return res.status(400).json({ error: 'Verification applies to donor or hospital accounts.' });
  } catch (err) {
    next(err);
  }
});

// Verify / flag donor profile
router.patch('/donors/:id/verify', async (req, res, next) => {
  try {
    const { verificationStatus } = z
      .object({ verificationStatus: z.enum(['pending', 'verified', 'flagged']) })
      .parse(req.body);

    const donor = await DonorProfile.findByIdAndUpdate(
      req.params.id,
      { verificationStatus },
      { new: true }
    ).populate('user', 'name email');

    if (!donor) return res.status(404).json({ error: 'Donor profile not found.' });

    await logAdminAction({
      actorId: req.user._id,
      action: `DONOR_${verificationStatus.toUpperCase()}`,
      targetType: 'donor',
      targetId: donor._id,
      details: `Donor ${donor.user?.email || donor._id} marked as ${verificationStatus}`,
      ipAddress: req.ip,
    });

    if (donor.user?._id) {
      await createNotification({
        recipientId: donor.user._id,
        type: 'system',
        title: `Donor Verification Status: ${verificationStatus}`,
        message: `An administrator updated your donor verification status to "${verificationStatus}".`,
      });
    }

    res.json({ donor });
  } catch (err) {
    next(err);
  }
});

// Hospitals management
router.get('/hospitals', async (req, res, next) => {
  try {
    const { status = '' } = req.query;
    const filter = status ? { verificationStatus: status } : {};
    const hospitals = await Hospital.find(filter)
      .populate('user', 'name email phone isSuspended')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ hospitals });
  } catch (err) {
    next(err);
  }
});

router.patch('/hospitals/:id/verify', async (req, res, next) => {
  try {
    const { verificationStatus, verificationNotes = '' } = z
      .object({
        verificationStatus: z.enum(['pending', 'verified', 'rejected']),
        verificationNotes: z.string().max(300).optional(),
      })
      .parse(req.body);

    const hospital = await Hospital.findByIdAndUpdate(
      req.params.id,
      {
        verificationStatus,
        verificationNotes,
        verifiedBy: req.user._id,
        verifiedAt: new Date(),
      },
      { new: true }
    );

    if (!hospital) return res.status(404).json({ error: 'Hospital not found.' });

    await logAdminAction({
      actorId: req.user._id,
      action: `HOSPITAL_${verificationStatus.toUpperCase()}`,
      targetType: 'hospital',
      targetId: hospital._id,
      details: `${hospital.hospitalName} (${hospital.registrationNumber}) -> ${verificationStatus}`,
      ipAddress: req.ip,
    });

    await createNotification({
      recipientId: hospital.user,
      type: 'system',
      title: `Hospital Account ${verificationStatus.toUpperCase()}`,
      message: `Your hospital account "${hospital.hospitalName}" verification status is now "${verificationStatus}".`,
      sendEmail: true,
    });

    res.json({ hospital });
  } catch (err) {
    next(err);
  }
});

// Requests management
router.get('/requests', async (req, res, next) => {
  try {
    const { status = '', urgencyLevel = '' } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (urgencyLevel) filter.urgencyLevel = urgencyLevel;

    const requests = await BloodRequest.find(filter)
      .populate('requester', 'name email role')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.patch('/requests/:id', async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(REQUEST_STATUSES) }).parse(req.body);
    const requestDoc = await BloodRequest.findByIdAndUpdate(
      req.params.id,
      { status, ...(status === 'Fulfilled' ? { fulfilledAt: new Date() } : {}) },
      { new: true }
    );
    if (!requestDoc) return res.status(404).json({ error: 'Blood request not found.' });

    await logAdminAction({
      actorId: req.user._id,
      action: 'REQUEST_STATUS_MODERATED',
      targetType: 'request',
      targetId: requestDoc._id,
      details: `Request for ${requestDoc.patientName} (${requestDoc.bloodGroup}) set to ${status}`,
      ipAddress: req.ip,
    });

    res.json({ request: requestDoc });
  } catch (err) {
    next(err);
  }
});

// Audit logs
router.get('/logs', async (_req, res, next) => {
  try {
    const logs = await AdminLog.find()
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

export default router;
