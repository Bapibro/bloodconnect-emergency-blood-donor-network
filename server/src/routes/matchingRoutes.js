import express from 'express';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { optionalAuthenticate } from '../middleware/auth.js';
import { findMatchingDonors } from '../services/matchingService.js';

const router = express.Router();

// GET /api/matching/:requestId — Smart Donor Matching for a specific BloodRequest
router.get('/:requestId', optionalAuthenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: requestRow, error } = await supabase
      .from('blood_requests')
      .select('*')
      .eq('id', req.params.requestId)
      .maybeSingle();
    throwIfDbError(error);

    if (!requestRow) {
      return res.status(404).json({ error: 'Blood request not found.' });
    }

    const maxDistanceKm = Number(req.query.maxDistanceKm || 100);
    const onlyAvailable = req.query.onlyAvailable !== 'false';

    const matchResult = await findMatchingDonors({
      bloodGroup: requestRow.blood_group,
      componentType: requestRow.component_type,
      city: requestRow.city,
      lat: requestRow.lat,
      lng: requestRow.lng,
      maxDistanceKm,
      onlyAvailable,
      limit: 50,
    });

    res.json({
      requestId: requestRow.id,
      requestedBloodGroup: requestRow.blood_group,
      componentType: requestRow.component_type,
      city: requestRow.city,
      ...matchResult,
      medicalDisclaimer:
        'Donor matching uses blood component compatibility and self-reported availability. It does not certify medical eligibility or replace clinical crossmatching.',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
