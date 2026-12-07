import express from 'express';
import { z } from 'zod';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { BloodRequest, REQUEST_STATUSES } from '../models/BloodRequest.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { Hospital } from '../models/Hospital.js';
import { DonationRecord } from '../models/DonationRecord.js';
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
  getCompatibleDonorGroups,
  isDonorCompatible,
} from '../utils/bloodCompatibility.js';
import { haversineDistanceKm, toGeoPoint } from '../utils/geo.js';

const router = express.Router();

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

function sanitizeRequestForViewer(reqDoc, viewer) {
  const obj = typeof reqDoc.toObject === 'function' ? reqDoc.toObject() : { ...reqDoc };
  const isRequester =
    viewer && obj.requester && obj.requester._id
      ? obj.requester._id.toString() === viewer._id.toString()
      : viewer && obj.requester?.toString() === viewer._id.toString();
  const isAdmin = viewer?.role === 'admin';
  const hasAcceptedDonor =
    viewer?.role === 'donor' &&
    (obj.responses || []).some(
      (r) =>
        (r.donor?._id || r.donor)?.toString() === viewer._id.toString() &&
        r.status === 'accepted'
    );

  // Mask requester contactPhone from anonymous public browsers
  if (!viewer) {
    obj.contactPhone = 'Sign in to view verified emergency contact';
  }

  // Privacy: only share responding donor phone/email when consented AND viewer is requester/admin
  if (Array.isArray(obj.responses)) {
    obj.responses = obj.responses.map((resp) => {
      const donorObj = resp.donor && typeof resp.donor === 'object' ? { ...resp.donor } : resp.donor;
      const canSeeDonorContact =
        (isRequester || isAdmin) &&
        resp.status === 'accepted' &&
        resp.consentToShareContact === true;

      if (donorObj && typeof donorObj === 'object') {
        if (!canSeeDonorContact && donorObj._id?.toString() !== viewer?._id?.toString()) {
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

// Create a new emergency blood request
router.post(
  '/',
  authenticate,
  authorize('patient', 'hospital', 'admin'),
  validateBody(createRequestSchema),
  async (req, res, next) => {
    try {
      const data = req.body;
      const requiredDate = new Date(data.requiredByDate);
      if (Number.isNaN(requiredDate.getTime())) {
        return res.status(400).json({ error: 'Invalid required date provided.' });
      }

      let hospitalRef = null;
      if (req.user.role === 'hospital') {
        const hospital = await Hospital.findOne({ user: req.user._id });
        if (hospital) hospitalRef = hospital._id;
      }

      const geoPoint = toGeoPoint({ lat: data.lat, lng: data.lng, city: data.city });

      const bloodRequest = await BloodRequest.create({
        requester: req.user._id,
        requesterRole: req.user.role,
        hospitalRef,
        patientName: data.patientName,
        bloodGroup: data.bloodGroup,
        componentType: data.componentType,
        unitsRequired: data.unitsRequired,
        hospitalName: data.hospitalName,
        hospitalAddress: data.hospitalAddress,
        city: data.city,
        location: geoPoint,
        requiredByDate: requiredDate,
        urgencyLevel: data.urgencyLevel,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        additionalInstructions: data.additionalInstructions || '',
        status: 'Pending',
      });

      // Run Smart Donor Matching immediately
      const [lng, lat] = geoPoint.coordinates;
      const matches = await findMatchingDonors({
        bloodGroup: data.bloodGroup,
        componentType: data.componentType,
        city: data.city,
        lat,
        lng,
        maxDistanceKm: 100,
        onlyAvailable: true,
        limit: 30,
      });

      if (matches.donors.length > 0) {
        bloodRequest.status = 'Matching Donors';
        bloodRequest.notifiedDonorCount = matches.donors.length;
        await bloodRequest.save();

        const componentLabel = COMPONENT_LABELS[data.componentType] || 'Blood';
        await createBulkNotifications(
          matches.donors
            .filter((d) => d.userId.toString() !== req.user._id.toString())
            .map((d) => ({
              recipientId: d.userId,
              type: 'new_request',
              title: `${data.urgencyLevel.toUpperCase()}: ${data.bloodGroup} (${componentLabel}) Needed`,
              message: `${data.unitsRequired} unit(s) needed for ${data.patientName} at ${data.hospitalName}, ${data.city}. Compatibility: ${d.matchType}.`,
              relatedRequest: bloodRequest._id,
            }))
        );
      }

      const io = getSocketIO();
      if (io) {
        io.emit('request:created', {
          _id: bloodRequest._id,
          bloodGroup: bloodRequest.bloodGroup,
          urgencyLevel: bloodRequest.urgencyLevel,
          city: bloodRequest.city,
          status: bloodRequest.status,
        });
      }

      res.status(201).json({
        request: bloodRequest,
        matchedDonorCount: matches.totalMatched,
        compatibility: matches.compatibility,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Emergency feed (publicly viewable without sensitive donor phones)
router.get('/', optionalAuthenticate, async (req, res, next) => {
  try {
    const {
      status = '',
      urgencyLevel = '',
      bloodGroup = '',
      componentType = '',
      city = '',
      activeOnly = 'false',
    } = req.query;

    const filter = {};
    if (status && REQUEST_STATUSES.includes(status)) {
      filter.status = status;
    } else if (activeOnly === 'true') {
      filter.status = { $in: ['Pending', 'Matching Donors', 'Donor Responded'] };
    }
    if (urgencyLevel) filter.urgencyLevel = urgencyLevel;
    if (bloodGroup && BLOOD_GROUPS.includes(bloodGroup)) filter.bloodGroup = bloodGroup;
    if (componentType && COMPONENT_TYPES.includes(componentType)) {
      filter.componentType = componentType;
    }
    if (city) filter.city = new RegExp(city.trim(), 'i');

    const requests = await BloodRequest.find(filter)
      .populate('hospitalRef', 'hospitalName verificationStatus')
      .sort({ urgencyLevel: 1, createdAt: -1 })
      .limit(100)
      .lean();

    const sanitized = requests.map((r) => sanitizeRequestForViewer(r, req.user));

    const summary = {
      activeCount: requests.filter((r) =>
        ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
      ).length,
      criticalCount: requests.filter(
        (r) =>
          r.urgencyLevel === 'critical' &&
          ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status)
      ).length,
      respondedCount: requests.filter((r) => r.status === 'Donor Responded').length,
      fulfilledCount: requests.filter((r) => r.status === 'Fulfilled').length,
    };

    res.json({ requests: sanitized, summary });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', authenticate, async (req, res, next) => {
  try {
    const requests = await BloodRequest.find({ requester: req.user._id })
      .populate('responses.donor', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      requests: requests.map((r) => sanitizeRequestForViewer(r, req.user)),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/nearby', authenticate, authorize('donor'), async (req, res, next) => {
  try {
    const donorProfile = await DonorProfile.findOne({ user: req.user._id });
    if (!donorProfile) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    const activeRequests = await BloodRequest.find({
      status: { $in: ['Pending', 'Matching Donors', 'Donor Responded'] },
    })
      .sort({ urgencyLevel: 1, createdAt: -1 })
      .limit(60)
      .lean();

    const [donorLng, donorLat] = donorProfile.location?.coordinates?.coordinates || [];

    const compatibleRequests = activeRequests
      .filter((r) => isDonorCompatible(donorProfile.bloodGroup, r.bloodGroup, r.componentType))
      .map((r) => {
        const [reqLng, reqLat] = r.location?.coordinates || [];
        const distanceKm = haversineDistanceKm(donorLat, donorLng, reqLat, reqLng);
        const myResponse = (r.responses || []).find(
          (resp) => resp.donor?.toString() === req.user._id.toString()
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

// Single request detail with smart matching donors and compatibility guidance
router.get('/:id', optionalAuthenticate, async (req, res, next) => {
  try {
    const requestDoc = await BloodRequest.findById(req.params.id)
      .populate('requester', 'name role')
      .populate('hospitalRef', 'hospitalName verificationStatus emergencyDeskPhone')
      .populate('responses.donor', 'name email phone')
      .lean();

    if (!requestDoc) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const [lng, lat] = requestDoc.location?.coordinates || [];
    const matching = await findMatchingDonors({
      bloodGroup: requestDoc.bloodGroup,
      componentType: requestDoc.componentType,
      city: requestDoc.city,
      lat,
      lng,
      maxDistanceKm: 100,
      onlyAvailable: true,
      limit: 20,
    });

    const compatibility = getCompatibilitySummary(
      requestDoc.bloodGroup,
      requestDoc.componentType
    );

    res.json({
      request: sanitizeRequestForViewer(requestDoc, req.user),
      compatibility,
      matchedDonors: matching.donors,
    });
  } catch (err) {
    next(err);
  }
});

// Donor responds (accept or decline) to an emergency request
router.post(
  '/:id/respond',
  authenticate,
  authorize('donor'),
  validateBody(respondSchema),
  async (req, res, next) => {
    try {
      const { decision, message = '', consentToShareContact = false } = req.body;
      const requestDoc = await BloodRequest.findById(req.params.id);
      if (!requestDoc) {
        return res.status(404).json({ error: 'Blood request not found.' });
      }

      if (['Fulfilled', 'Cancelled', 'Expired'].includes(requestDoc.status)) {
        return res.status(400).json({
          error: `Cannot respond to a request that is already ${requestDoc.status}.`,
        });
      }

      const donorProfile = await DonorProfile.findOne({ user: req.user._id });
      if (!donorProfile) {
        return res.status(404).json({ error: 'Donor profile not found.' });
      }

      if (
        decision === 'accepted' &&
        !isDonorCompatible(donorProfile.bloodGroup, requestDoc.bloodGroup, requestDoc.componentType)
      ) {
        return res.status(400).json({
          error: `Your blood group (${donorProfile.bloodGroup}) is not compatible with ${requestDoc.bloodGroup} for ${COMPONENT_LABELS[requestDoc.componentType]}.`,
        });
      }

      const existingIdx = requestDoc.responses.findIndex(
        (r) => r.donor.toString() === req.user._id.toString()
      );

      const responseEntry = {
        donor: req.user._id,
        donorProfile: donorProfile._id,
        status: decision,
        message,
        consentToShareContact: decision === 'accepted' ? Boolean(consentToShareContact) : false,
        respondedAt: new Date(),
      };

      if (existingIdx >= 0) {
        requestDoc.responses[existingIdx] = responseEntry;
      } else {
        requestDoc.responses.push(responseEntry);
      }

      if (decision === 'accepted') {
        requestDoc.status = 'Donor Responded';
      }

      await requestDoc.save();

      await createNotification({
        recipientId: requestDoc.requester,
        type: decision === 'accepted' ? 'request_accepted' : 'request_declined',
        title:
          decision === 'accepted'
            ? `Donor Accepted Request for ${requestDoc.patientName}`
            : `Donor Declined Request for ${requestDoc.patientName}`,
        message:
          decision === 'accepted'
            ? `${req.user.name} (${donorProfile.bloodGroup}) accepted your ${requestDoc.bloodGroup} request at ${requestDoc.hospitalName}.${consentToShareContact ? ' Contact details shared with consent.' : ''}`
            : `${req.user.name} could not fulfill the ${requestDoc.bloodGroup} request right now.`,
        relatedRequest: requestDoc._id,
        sendEmail: decision === 'accepted',
      });

      const io = getSocketIO();
      if (io) {
        io.emit('request:updated', { _id: requestDoc._id, status: requestDoc.status });
      }

      res.json({
        message:
          decision === 'accepted'
            ? 'Thank you for stepping up! The requester has been notified.'
            : 'Response recorded.',
        request: sanitizeRequestForViewer(requestDoc, req.user),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Update request status (Requester or Admin)
async function updateStatusHandler(req, res, next) {
  try {
    const { status } = z.object({ status: z.enum(REQUEST_STATUSES) }).parse(req.body);
    const requestDoc = await BloodRequest.findById(req.params.id);
    if (!requestDoc) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const isOwner = requestDoc.requester.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Only the requester or an admin can update status.' });
    }

    requestDoc.status = status;
    if (status === 'Fulfilled') {
      requestDoc.fulfilledAt = new Date();
      requestDoc.unitsFulfilled = Math.max(requestDoc.unitsFulfilled, requestDoc.unitsRequired);
    }
    await requestDoc.save();

    // Notify responding donors if Fulfilled or Cancelled
    if (['Fulfilled', 'Cancelled'].includes(status) && requestDoc.responses.length > 0) {
      const notifType = status === 'Fulfilled' ? 'request_fulfilled' : 'request_cancelled';
      const acceptedDonors = requestDoc.responses.filter((r) => r.status === 'accepted');
      await createBulkNotifications(
        acceptedDonors.map((r) => ({
          recipientId: r.donor,
          type: notifType,
          title: `Blood Request ${status}: ${requestDoc.patientName}`,
          message: `The ${requestDoc.bloodGroup} request at ${requestDoc.hospitalName} has been marked as ${status}.`,
          relatedRequest: requestDoc._id,
        }))
      );
    }

    res.json({ request: sanitizeRequestForViewer(requestDoc, req.user) });
  } catch (err) {
    next(err);
  }
}

router.patch('/:id/status', authenticate, updateStatusHandler);
router.put('/:id/status', authenticate, updateStatusHandler);

// Cancel / delete blood request (Requester or Admin)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const requestDoc = await BloodRequest.findById(req.params.id);
    if (!requestDoc) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const isOwner = requestDoc.requester.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Only the requester or an admin can delete this request.' });
    }

    if (requestDoc.responses.length > 0) {
      const acceptedDonors = requestDoc.responses.filter((r) => r.status === 'accepted');
      await createBulkNotifications(
        acceptedDonors.map((r) => ({
          recipientId: r.donor,
          type: 'request_cancelled',
          title: `Blood Request Cancelled: ${requestDoc.patientName}`,
          message: `The ${requestDoc.bloodGroup} request at ${requestDoc.hospitalName} was cancelled.`,
          relatedRequest: requestDoc._id,
        }))
      );
    }

    await BloodRequest.deleteOne({ _id: requestDoc._id });
    res.json({ message: 'Blood request deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

// Record completed donation toward a request
router.post('/:id/complete', authenticate, async (req, res, next) => {
  try {
    const { donorId, unitsDonated = 1, notes = '' } = z
      .object({
        donorId: z.string(),
        unitsDonated: z.coerce.number().int().min(1).max(3).default(1),
        notes: z.string().max(400).optional(),
      })
      .parse(req.body);

    const requestDoc = await BloodRequest.findById(req.params.id);
    if (!requestDoc) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const isOwner = requestDoc.requester.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to record donation for this request.' });
    }

    const donorProfile = await DonorProfile.findOne({ user: donorId });
    if (!donorProfile) {
      return res.status(404).json({ error: 'Donor profile not found.' });
    }

    const respIdx = requestDoc.responses.findIndex(
      (r) => r.donor.toString() === donorId.toString()
    );
    if (respIdx >= 0) {
      requestDoc.responses[respIdx].status = 'completed';
    }

    requestDoc.unitsFulfilled += unitsDonated;
    if (requestDoc.unitsFulfilled >= requestDoc.unitsRequired) {
      requestDoc.status = 'Fulfilled';
      requestDoc.fulfilledAt = new Date();
    }
    await requestDoc.save();

    const record = await DonationRecord.create({
      donor: donorId,
      donorProfile: donorProfile._id,
      bloodRequest: requestDoc._id,
      hospitalName: requestDoc.hospitalName,
      city: requestDoc.city,
      bloodGroup: donorProfile.bloodGroup,
      componentType: requestDoc.componentType,
      unitsDonated,
      donationDate: new Date(),
      status: 'completed',
      verifiedByHospital: req.user.role === 'hospital' || req.user.role === 'admin',
      notes,
    });

    donorProfile.totalDonations += 1;
    donorProfile.lastDonationDate = new Date();
    donorProfile.availabilityStatus = 'cooldown';
    await donorProfile.save();

    await createNotification({
      recipientId: donorId,
      type: 'request_fulfilled',
      title: 'Donation Recorded — Thank You!',
      message: `Your donation at ${requestDoc.hospitalName} has been recorded. Your profile is now in recovery cooldown.`,
      relatedRequest: requestDoc._id,
    });

    res.json({ request: sanitizeRequestForViewer(requestDoc, req.user), donationRecord: record });
  } catch (err) {
    next(err);
  }
});

export default router;
