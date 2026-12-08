import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeDonorProfile } from '../db/serializers.js';
import {
  evaluateDonorReadiness,
  getCompatibilitySummary,
  getCompatibleDonorGroups,
} from '../utils/bloodCompatibility.js';
import { haversineDistanceKm, resolveCoordinates } from '../utils/geo.js';

/**
 * Smart Donor Matching Engine (Supabase PostgreSQL)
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
  const supabase = getSupabase();
  const compatibleGroups = bloodGroup
    ? getCompatibleDonorGroups(bloodGroup, componentType)
    : [];

  let query = supabase.from('donor_profiles').select('*').limit(200);
  if (compatibleGroups.length > 0) {
    query = query.in('blood_group', compatibleGroups);
  }
  if (onlyAvailable) {
    query = query.eq('availability_status', 'available');
  }
  if (city && !lat && !lng) {
    query = query.ilike('city', `%${city.trim()}%`);
  }

  const { data: donorRows, error: donorErr } = await query;
  throwIfDbError(donorErr);

  const origin = resolveCoordinates({ lat, lng, city });
  const userIds = Array.from(new Set((donorRows || []).map((d) => d.user_id)));

  let userMap = {};
  if (userIds.length > 0) {
    const { data: usersData, error: userErr } = await supabase
      .from('users')
      .select('id, name, role, is_active, is_suspended')
      .in('id', userIds);
    throwIfDbError(userErr);

    userMap = Object.fromEntries(
      (usersData || [])
        .filter((u) => u.is_active && !u.is_suspended)
        .map((u) => [u.id, u])
    );
  }

  const results = [];

  for (const row of donorRows || []) {
    const owner = userMap[row.user_id];
    if (!owner) continue;

    const donor = serializeDonorProfile(row);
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
      const sameCity =
        city &&
        donor.location?.city &&
        donor.location.city.toLowerCase().includes(city.trim().toLowerCase());
      if (!sameCity) continue;
    }

    const isExactMatch = bloodGroup ? donor.bloodGroup === bloodGroup : false;

    let matchScore = 60;
    if (isExactMatch) matchScore += 20;
    if (donor.verificationStatus === 'verified') matchScore += 10;
    if (readiness.isReady) matchScore += 10;
    if (distanceKm !== null) {
      matchScore -= Math.min(30, Math.round(distanceKm / 3));
    }

    results.push({
      _id: donor._id,
      userId: owner.id,
      name: owner.name,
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
        coordinates: donor.location?.coordinates?.coordinates || null,
      },
      distanceKm,
      contactPreferences: {
        allowInApp: donor.contactPreferences?.allowInApp ?? true,
        allowPhoneAfterConsent: donor.contactPreferences?.allowPhone ?? true,
      },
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
