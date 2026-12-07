import express from 'express';
import { optionalAuthenticate } from '../middleware/auth.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { findMatchingDonors } from '../services/matchingService.js';

const router = express.Router();

// GET /api/matching/:requestId — Smart Donor Matching for a specific BloodRequest
router.get('/:requestId', optionalAuthenticate, async (req, res, next) => {
  try {
    const requestDoc = await BloodRequest.findById(req.params.requestId).lean();
    if (!requestDoc) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const maxDistanceKm = Number(req.query.maxDistanceKm || 100);
    const onlyAvailable = req.query.onlyAvailable !== 'false';
    const [lng, lat] = requestDoc.location?.coordinates || [];

    const matchResult = await findMatchingDonors({
      bloodGroup: requestDoc.bloodGroup,
      componentType: requestDoc.componentType,
      city: requestDoc.city,
      lat,
      lng,
      maxDistanceKm,
      onlyAvailable,
      limit: 50,
    });

    res.json({
      requestId: requestDoc._id,
      requestedBloodGroup: requestDoc.bloodGroup,
      componentType: requestDoc.componentType,
      city: requestDoc.city,
      ...matchResult,
      medicalDisclaimer:
        'Donor matching uses blood component compatibility and self-reported availability. It does not certify medical eligibility or replace clinical crossmatching.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
