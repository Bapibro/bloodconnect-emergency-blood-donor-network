import { DonorProfile } from '../models/DonorProfile.js';
import {
  evaluateDonorReadiness,
  getCompatibilitySummary,
  getCompatibleDonorGroups,
} from '../utils/bloodCompatibility.js';
import { haversineDistanceKm, resolveCoordinates } from '../utils/geo.js';

/**
 * Smart Donor Matching Engine
 * Filters by compatibility (component-aware), location/distance, availability, and readiness.
 * Enforces privacy: never exposes raw phone/email/street address in matching results.
 */
export async function findMatchingDonors({
  bloodGroup,
  componentType = 'rbc',
  city = '',
  lat,
  lng,
  maxDistanceKm = 100,
  onlyAvailable = true,
  includeIneligible = false,
  limit = 50,
}) {
  const compatibleGroups = bloodGroup
    ? getCompatibleDonorGroups(bloodGroup, componentType)
    : [];

  const query = {};
  if (compatibleGroups.length > 0) {
    query.bloodGroup = { $in: compatibleGroups };
  }
  if (onlyAvailable) {
    query.availabilityStatus = 'available';
  }
  if (city && !lat && !lng) {
    query['location.city'] = new RegExp(city.trim(), 'i');
  }

  const origin = resolveCoordinates({ lat, lng, city });

  const candidates = await DonorProfile.find(query)
    .populate({
      path: 'user',
      select: 'name role isActive isSuspended',
      match: { isActive: true, isSuspended: false },
    })
    .limit(200)
    .lean();

  const results = [];

  for (const donor of candidates) {
    if (!donor.user) continue;

    const readiness = evaluateDonorReadiness(donor);
    if (!includeIneligible && onlyAvailable && !readiness.isReady) {
      continue;
    }

    const [donorLng, donorLat] = donor.location?.coordinates?.coordinates || [];
    const distanceKm = haversineDistanceKm(origin.lat, origin.lng, donorLat, donorLng);

    if (
      (lat || lng || city) &&
      maxDistanceKm &&
      distanceKm !== null &&
      distanceKm > Number(maxDistanceKm)
    ) {
      // If user explicitly searched by city name and coordinates are same city, allow; otherwise filter by radius
      const sameCity =
        city &&
        donor.location?.city &&
        donor.location.city.toLowerCase().includes(city.trim().toLowerCase());
      if (!sameCity) continue;
    }

    const isExactMatch = bloodGroup ? donor.bloodGroup === bloodGroup : false;

    // Score: lower is better for sorting, or higher matchScore 0-100
    let matchScore = 60;
    if (isExactMatch) matchScore += 20;
    if (donor.verificationStatus === 'verified') matchScore += 10;
    if (readiness.isReady) matchScore += 10;
    if (distanceKm !== null) {
      matchScore -= Math.min(30, Math.round(distanceKm / 3));
    }

    results.push({
      _id: donor._id,
      userId: donor.user._id,
      name: donor.user.name,
      bloodGroup: donor.bloodGroup,
      matchType: bloodGroup ? (isExactMatch ? 'Exact Group Match' : 'Compatible Group') : 'Registered Donor',
      matchScore: Math.max(10, Math.min(100, matchScore)),
      availabilityStatus: donor.availabilityStatus,
      verificationStatus: donor.verificationStatus,
      readiness: {
        isReady: readiness.isReady,
        statusLabel: readiness.statusLabel,
        daysSinceLastDonation: readiness.daysSinceLastDonation,
        reasons: readiness.reasons,
      },
      lastDonationDate: donor.lastDonationDate,
      totalDonations: donor.totalDonations,
      location: {
        area: donor.location?.area || '',
        city: donor.location?.city || '',
        state: donor.location?.state || '',
        // Approximate jittered or city-level coordinates for map pins (never exact house address)
        coordinates: donor.location?.coordinates?.coordinates || null,
      },
      distanceKm,
      contactPreferences: {
        allowInApp: donor.contactPreferences?.allowInApp ?? true,
        allowPhoneAfterConsent: donor.contactPreferences?.allowPhone ?? true,
      },
      // Privacy guard: phone & email are intentionally omitted until donor consents on a request
      privacyProtected: true,
    });
  }

  results.sort((a, b) => {
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
    return 0;
  });

  const compatibility = bloodGroup
    ? getCompatibilitySummary(bloodGroup, componentType)
    : null;

  return {
    compatibility,
    origin,
    totalMatched: results.length,
    donors: results.slice(0, limit),
  };
}
