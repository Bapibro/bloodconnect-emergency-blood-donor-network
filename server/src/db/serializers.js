/**
 * Maps PostgreSQL snake_case rows into the API DTO shapes expected by the React UI.
 */

export function serializeUser(row, { includeSensitive = false } = {}) {
  if (!row) return null;
  const base = {
    _id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    isActive: row.is_active,
    isSuspended: row.is_suspended,
    reportedCount: row.reported_count ?? 0,
    reportNotes: Array.isArray(row.report_notes) ? row.report_notes : [],
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
  if (includeSensitive) {
    base.passwordHash = row.password_hash;
    base.passwordResetTokenHash = row.password_reset_token_hash;
    base.passwordResetExpiresAt = row.password_reset_expires_at;
  }
  return base;
}

export function serializeDonorProfile(row) {
  if (!row) return null;
  return {
    _id: row.id,
    user: row.user_id,
    age: row.age,
    weightKg: row.weight_kg,
    bloodGroup: row.blood_group,
    availabilityStatus: row.availability_status,
    verificationStatus: row.verification_status,
    lastDonationDate: row.last_donation_date,
    totalDonations: row.total_donations ?? 0,
    medicalNotes: row.medical_notes || '',
    contactPreferences: {
      allowPhone: row.allow_phone ?? true,
      allowEmail: row.allow_email ?? true,
      allowInApp: row.allow_in_app ?? true,
    },
    location: {
      address: row.address || '',
      area: row.area || '',
      city: row.city || '',
      state: row.state || '',
      coordinates: {
        type: 'Point',
        coordinates: [Number(row.lng), Number(row.lat)],
      },
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializePatientProfile(row) {
  if (!row) return null;
  return {
    _id: row.id,
    user: row.user_id,
    bloodGroup: row.blood_group || '',
    emergencyContactName: row.emergency_contact_name || '',
    emergencyContactPhone: row.emergency_contact_phone || '',
    medicalConditionNotes: row.medical_condition_notes || '',
    location: {
      address: row.address || '',
      area: row.area || '',
      city: row.city || '',
      state: row.state || '',
      coordinates:
        row.lat !== null && row.lng !== null
          ? { type: 'Point', coordinates: [Number(row.lng), Number(row.lat)] }
          : null,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeHospital(row) {
  if (!row) return null;
  return {
    _id: row.id,
    user: row.user_id,
    hospitalName: row.hospital_name,
    registrationNumber: row.registration_number,
    hospitalType: row.hospital_type,
    verificationStatus: row.verification_status,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at,
    verificationNotes: row.verification_notes || '',
    contactEmail: row.contact_email || '',
    contactPhone: row.contact_phone,
    emergencyDeskPhone: row.emergency_desk_phone || '',
    hasBloodBank: row.has_blood_bank ?? true,
    location: {
      address: row.address,
      area: row.area || '',
      city: row.city,
      state: row.state || '',
      coordinates: {
        type: 'Point',
        coordinates: [Number(row.lng), Number(row.lat)],
      },
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeResponse(row, donorUser = null) {
  if (!row) return null;
  return {
    _id: row.id,
    donor: donorUser
      ? {
          _id: donorUser.id,
          name: donorUser.name,
          email: donorUser.email,
          phone: donorUser.phone,
        }
      : row.donor_id,
    donorProfile: row.donor_profile_id,
    status: row.status,
    message: row.message || '',
    consentToShareContact: Boolean(row.consent_to_share_contact),
    respondedAt: row.responded_at,
  };
}

export function serializeBloodRequest(row, { responses = [], hospital = null, requester = null } = {}) {
  if (!row) return null;
  return {
    _id: row.id,
    requester: requester
      ? { _id: requester.id, name: requester.name, role: requester.role, email: requester.email }
      : row.requester_id,
    requesterRole: row.requester_role,
    hospitalRef: hospital
      ? {
          _id: hospital.id,
          hospitalName: hospital.hospital_name,
          verificationStatus: hospital.verification_status,
          emergencyDeskPhone: hospital.emergency_desk_phone,
        }
      : row.hospital_id,
    patientName: row.patient_name,
    bloodGroup: row.blood_group,
    componentType: row.component_type,
    unitsRequired: row.units_required,
    unitsFulfilled: row.units_fulfilled ?? 0,
    hospitalName: row.hospital_name,
    hospitalAddress: row.hospital_address,
    city: row.city,
    location: {
      type: 'Point',
      coordinates: [Number(row.lng), Number(row.lat)],
    },
    requiredByDate: row.required_by_date,
    urgencyLevel: row.urgency_level,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    additionalInstructions: row.additional_instructions || '',
    status: row.status,
    responses,
    notifiedDonorCount: row.notified_donor_count ?? 0,
    fulfilledAt: row.fulfilled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeDonationRecord(row, requestInfo = null) {
  if (!row) return null;
  return {
    _id: row.id,
    donor: row.donor_id,
    donorProfile: row.donor_profile_id,
    bloodRequest: requestInfo
      ? {
          _id: requestInfo.id,
          patientName: requestInfo.patient_name,
          urgencyLevel: requestInfo.urgency_level,
          bloodGroup: requestInfo.blood_group,
        }
      : row.blood_request_id,
    hospitalName: row.hospital_name,
    city: row.city,
    bloodGroup: row.blood_group,
    componentType: row.component_type,
    unitsDonated: row.units_donated,
    donationDate: row.donation_date,
    status: row.status,
    verifiedByHospital: Boolean(row.verified_by_hospital),
    notes: row.notes || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeNotification(row, relatedRequest = null) {
  if (!row) return null;
  return {
    _id: row.id,
    recipient: row.recipient_id,
    type: row.type,
    title: row.title,
    message: row.message,
    relatedRequest: relatedRequest
      ? {
          _id: relatedRequest.id,
          patientName: relatedRequest.patient_name,
          bloodGroup: relatedRequest.blood_group,
          status: relatedRequest.status,
          urgencyLevel: relatedRequest.urgency_level,
          hospitalName: relatedRequest.hospital_name,
        }
      : row.related_request_id,
    channels: {
      inApp: row.in_app ?? true,
      emailSent: row.email_sent ?? false,
      smsReady: row.sms_ready ?? true,
      pushReady: row.push_ready ?? true,
    },
    isRead: Boolean(row.is_read),
    readAt: row.read_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeAdminLog(row, actorUser = null) {
  if (!row) return null;
  return {
    _id: row.id,
    actor: actorUser
      ? { _id: actorUser.id, name: actorUser.name, email: actorUser.email, role: actorUser.role }
      : row.actor_id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    details: row.details,
    ipAddress: row.ip_address,
    createdAt: row.created_at,
  };
}

export function serializeSupportTicket(row) {
  if (!row) return null;
  return {
    _id: row.id,
    user: row.user_id,
    name: row.name,
    email: row.email,
    category: row.category,
    subject: row.subject,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
