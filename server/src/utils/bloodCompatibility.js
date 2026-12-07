/**
 * Medically reviewed blood product compatibility rules.
 * Explicitly separates Red Blood Cells (RBC), Whole Blood, Plasma (FFP), and Platelets.
 *
 * IMPORTANT CLINICAL DISCLAIMER:
 * Compatibility tables are decision-support aids only and do NOT replace
 * ABO/Rh typing, antibody screening, TTI testing, or crossmatching by a licensed blood bank.
 */

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const COMPONENT_TYPES = ['rbc', 'whole_blood', 'plasma', 'platelets'];

// Recipient blood group -> compatible donor blood groups for Packed Red Blood Cells (RBC)
export const RBC_COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

// Whole blood contains both RBCs and donor plasma antibodies, so ABO group must match;
// Rh-negative of the same ABO group may safely supply Rh-positive of that ABO group.
export const WHOLE_BLOOD_COMPATIBLE_DONORS = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['A-'],
  'A+': ['A-', 'A+'],
  'B-': ['B-'],
  'B+': ['B-', 'B+'],
  'AB-': ['AB-'],
  'AB+': ['AB-', 'AB+'],
};

// Plasma (FFP) compatibility is INVERTED for ABO relative to RBCs:
// AB plasma has neither anti-A nor anti-B antibodies (universal plasma donor).
// O recipients lack A/B antigens on their RBCs (universal plasma recipient).
export const PLASMA_COMPATIBLE_DONORS = {
  'AB+': ['AB+', 'AB-'],
  'AB-': ['AB+', 'AB-'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'A-': ['A+', 'A-', 'AB+', 'AB-'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'B-': ['B+', 'B-', 'AB+', 'AB-'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'O-': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
};

// Platelets prioritize ABO-identical or group AB/A plasma-compatible donors,
// with Rh-negative preferred for Rh-negative recipients to avoid alloimmunization.
export const PLATELET_COMPATIBLE_DONORS = {
  'O-': ['O-', 'A-', 'B-', 'AB-'],
  'O+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'A-': ['A-', 'AB-'],
  'A+': ['A-', 'A+', 'AB-', 'AB+'],
  'B-': ['B-', 'AB-'],
  'B+': ['B-', 'B+', 'AB-', 'AB+'],
  'AB-': ['AB-'],
  'AB+': ['AB-', 'AB+'],
};

const COMPONENT_TABLES = {
  rbc: RBC_COMPATIBLE_DONORS,
  whole_blood: WHOLE_BLOOD_COMPATIBLE_DONORS,
  plasma: PLASMA_COMPATIBLE_DONORS,
  platelets: PLATELET_COMPATIBLE_DONORS,
};

export const COMPONENT_LABELS = {
  rbc: 'Red Blood Cells (RBC)',
  whole_blood: 'Whole Blood',
  plasma: 'Plasma (FFP)',
  platelets: 'Platelets',
};

export function getCompatibleDonorGroups(recipientBloodGroup, componentType = 'rbc') {
  const table = COMPONENT_TABLES[componentType] || RBC_COMPATIBLE_DONORS;
  return table[recipientBloodGroup] || [];
}

export function isDonorCompatible(donorBloodGroup, recipientBloodGroup, componentType = 'rbc') {
  const allowed = getCompatibleDonorGroups(recipientBloodGroup, componentType);
  return allowed.includes(donorBloodGroup);
}

export function getCompatibilitySummary(recipientBloodGroup, componentType = 'rbc') {
  const groups = getCompatibleDonorGroups(recipientBloodGroup, componentType);
  const label = COMPONENT_LABELS[componentType] || COMPONENT_LABELS.rbc;
  const noteByComponent = {
    rbc: 'RBC compatibility follows red cell antigen rules (O- is universal RBC donor; AB+ is universal RBC recipient).',
    whole_blood: 'Whole blood requires ABO-identical matching because donor plasma contains anti-A/anti-B antibodies.',
    plasma: 'Plasma compatibility is inverted relative to RBCs (AB is universal plasma donor; O is universal plasma recipient).',
    platelets: 'Platelet matching prioritizes ABO/plasma compatibility and Rh matching when clinically available.',
  };

  return {
    recipientBloodGroup,
    componentType,
    componentLabel: label,
    compatibleDonorGroups: groups,
    clinicalNote: noteByComponent[componentType] || noteByComponent.rbc,
    disclaimer:
      'Preliminary compatibility guide only. Final crossmatching and medical screening must be performed by a licensed blood bank.',
  };
}

/**
 * Evaluates self-reported preliminary donor readiness (NOT medical clearance).
 * Uses a 56-day interval since last whole-blood/RBC donation as a baseline guideline.
 */
export function evaluateDonorReadiness(donorProfile, referenceDate = new Date()) {
  const reasons = [];
  let isReady = true;

  if (!donorProfile) {
    return { isReady: false, statusLabel: 'Incomplete Profile', reasons: ['Donor profile not found'] };
  }

  if (donorProfile.availabilityStatus !== 'available') {
    isReady = false;
    reasons.push(`Donor marked status as ${donorProfile.availabilityStatus}`);
  }

  if (donorProfile.age < 18 || donorProfile.age > 65) {
    isReady = false;
    reasons.push('Age outside typical 18–65 donation guideline');
  }

  if (donorProfile.weightKg && donorProfile.weightKg < 50) {
    isReady = false;
    reasons.push('Weight below 50 kg baseline guideline');
  }

  let daysSinceLastDonation = null;
  let nextEligibleDate = null;

  if (donorProfile.lastDonationDate) {
    const lastDate = new Date(donorProfile.lastDonationDate);
    const diffMs = referenceDate.getTime() - lastDate.getTime();
    daysSinceLastDonation = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (daysSinceLastDonation < 56) {
      isReady = false;
      nextEligibleDate = new Date(lastDate.getTime() + 56 * 24 * 60 * 60 * 1000);
      reasons.push(`Recent donation (${daysSinceLastDonation} days ago; 56-day baseline interval)`);
    }
  }

  return {
    isReady,
    statusLabel: isReady ? 'Self-Reported Available' : 'Currently Ineligible / Unavailable',
    daysSinceLastDonation,
    nextEligibleDate,
    reasons,
    medicalNotice:
      'Self-reported indicator only — does not verify medical eligibility or replace clinical screening.',
  };
}
