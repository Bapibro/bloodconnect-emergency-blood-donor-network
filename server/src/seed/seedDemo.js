/**
 * Development / Demo Seeder for BloodConnect (Supabase PostgreSQL).
 * Clearly identified synthetic DEMO DATA — ONLY runs when explicitly triggered via
 * `npm run seed` or when `SEED_DEMO_DATA=true` in a non-production environment.
 */
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'url';
import { connectDatabase, disconnectDatabase, getSupabase, throwIfDbError } from '../db/supabaseClient.js';

export async function ensureDemoSeed() {
  const supabase = getSupabase();
  const { count, error: countErr } = await supabase
    .from('users')
    .select('id', { count: 'exact', head: true });
  throwIfDbError(countErr);

  if ((count || 0) > 0) {
    return { seeded: false, reason: 'Database already contains records' };
  }

  const passwordHash = await bcrypt.hash('Demo@12345', 10);

  // 1. Admin Account [DEMO DATA]
  const { data: admin, error: adminErr } = await supabase
    .from('users')
    .insert({
      name: 'Dr. Kavita Sharma (Demo Admin)',
      email: 'admin@bloodconnect.demo',
      password_hash: passwordHash,
      phone: '+91-98100-00001',
      role: 'admin',
    })
    .select('*')
    .single();
  throwIfDbError(adminErr);

  // 2. Demo Hospital Accounts
  const { data: hospitalUser1, error: hu1Err } = await supabase
    .from('users')
    .insert({
      name: 'Demo Regional Blood Center',
      email: 'hospital@bloodconnect.demo',
      password_hash: passwordHash,
      phone: '+91-712-2550101',
      role: 'hospital',
    })
    .select('*')
    .single();
  throwIfDbError(hu1Err);

  const { data: hospital1, error: h1Err } = await supabase
    .from('hospitals')
    .insert({
      user_id: hospitalUser1.id,
      hospital_name: 'Demo Central Emergency Blood Bank',
      registration_number: 'DEMO-MH-NGP-2024-01',
      hospital_type: 'blood_bank',
      verification_status: 'verified',
      verified_by: admin.id,
      verified_at: new Date().toISOString(),
      contact_email: 'hospital@bloodconnect.demo',
      contact_phone: '+91-712-2550101',
      emergency_desk_phone: '+91-712-2550100',
      has_blood_bank: true,
      address: 'Medical Square Road (DEMO DATA)',
      area: 'Ajni',
      city: 'Nagpur',
      state: 'Maharashtra',
      lat: 21.1322,
      lng: 79.0942,
    })
    .select('*')
    .single();
  throwIfDbError(h1Err);

  const { data: hospitalUser2, error: hu2Err } = await supabase
    .from('users')
    .insert({
      name: 'Demo Trauma Care Hospital',
      email: 'citycare@bloodconnect.demo',
      password_hash: passwordHash,
      phone: '+91-22-40987711',
      role: 'hospital',
    })
    .select('*')
    .single();
  throwIfDbError(hu2Err);

  const { error: h2Err } = await supabase.from('hospitals').insert({
    user_id: hospitalUser2.id,
    hospital_name: 'Demo City Care Trauma & Blood Bank',
    registration_number: 'DEMO-MH-MUM-2025-02',
    hospital_type: 'blood_bank',
    verification_status: 'pending',
    contact_email: 'citycare@bloodconnect.demo',
    contact_phone: '+91-22-40987711',
    emergency_desk_phone: '+91-22-40987700',
    has_blood_bank: true,
    address: 'Link Road (DEMO DATA)',
    area: 'Andheri West',
    city: 'Mumbai',
    state: 'Maharashtra',
    lat: 19.1363,
    lng: 72.8336,
  });
  throwIfDbError(h2Err);

  // 3. Patient / Requester Account [DEMO DATA]
  const { data: patientUser, error: patErr } = await supabase
    .from('users')
    .insert({
      name: 'Rohan Verma (Demo Patient)',
      email: 'patient@bloodconnect.demo',
      password_hash: passwordHash,
      phone: '+91-98711-22334',
      role: 'patient',
    })
    .select('*')
    .single();
  throwIfDbError(patErr);

  await supabase.from('patient_profiles').insert({
    user_id: patientUser.id,
    blood_group: 'A+',
    emergency_contact_name: 'Meera Verma (Demo)',
    emergency_contact_phone: '+91-98711-22335',
    address: 'Dharampeth (DEMO DATA)',
    area: 'Dharampeth',
    city: 'Nagpur',
    state: 'Maharashtra',
    lat: 21.1422,
    lng: 79.0605,
  });

  // 4. Demo Donors across blood groups & cities [DEMO DATA]
  const donorSeedList = [
    {
      name: 'Aarav Mehta (Demo)',
      email: 'donor@bloodconnect.demo',
      phone: '+91-98111-10101',
      bloodGroup: 'O-',
      age: 26,
      weightKg: 72,
      city: 'Nagpur',
      area: 'Sitabuldi',
      state: 'Maharashtra',
      lat: 21.1458,
      lng: 79.0882,
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 120 * 86400000).toISOString(),
      totalDonations: 4,
    },
    {
      name: 'Priya Nair (Demo)',
      email: 'priya.nair@bloodconnect.demo',
      phone: '+91-98111-20202',
      bloodGroup: 'A+',
      age: 29,
      weightKg: 58,
      city: 'Nagpur',
      area: 'Dharampeth',
      state: 'Maharashtra',
      lat: 21.1425,
      lng: 79.0612,
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 95 * 86400000).toISOString(),
      totalDonations: 3,
    },
    {
      name: 'Siddharth Rao (Demo)',
      email: 'siddharth.rao@bloodconnect.demo',
      phone: '+91-98111-30303',
      bloodGroup: 'AB+',
      age: 31,
      weightKg: 75,
      city: 'Nagpur',
      area: 'Sadar',
      state: 'Maharashtra',
      lat: 21.1612,
      lng: 79.0785,
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 180 * 86400000).toISOString(),
      totalDonations: 5,
    },
    {
      name: 'Ananya Sen (Demo)',
      email: 'ananya.sen@bloodconnect.demo',
      phone: '+91-98111-40404',
      bloodGroup: 'B+',
      age: 24,
      weightKg: 55,
      city: 'Pune',
      area: 'Shivajinagar',
      state: 'Maharashtra',
      lat: 18.5308,
      lng: 73.8475,
      availabilityStatus: 'available',
      verificationStatus: 'pending',
      lastDonationDate: null,
      totalDonations: 1,
    },
    {
      name: 'Vikram Kulkarni (Demo)',
      email: 'vikram.k@bloodconnect.demo',
      phone: '+91-98200-50505',
      bloodGroup: 'O+',
      age: 34,
      weightKg: 78,
      city: 'Mumbai',
      area: 'Bandra West',
      state: 'Maharashtra',
      lat: 19.0596,
      lng: 72.8362,
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 75 * 86400000).toISOString(),
      totalDonations: 6,
    },
    {
      name: 'Neha Deshmukh (Demo)',
      email: 'neha.d@bloodconnect.demo',
      phone: '+91-98450-60606',
      bloodGroup: 'AB-',
      age: 27,
      weightKg: 60,
      city: 'Nagpur',
      area: 'Ramdaspeth',
      state: 'Maharashtra',
      lat: 21.1365,
      lng: 79.0748,
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 150 * 86400000).toISOString(),
      totalDonations: 2,
    },
  ];

  const createdDonors = [];
  for (const item of donorSeedList) {
    const { data: uRow, error: uErr } = await supabase
      .from('users')
      .insert({
        name: item.name,
        email: item.email,
        password_hash: passwordHash,
        phone: item.phone,
        role: 'donor',
      })
      .select('*')
      .single();
    throwIfDbError(uErr);

    const { data: dpRow, error: dpErr } = await supabase
      .from('donor_profiles')
      .insert({
        user_id: uRow.id,
        age: item.age,
        weight_kg: item.weightKg,
        blood_group: item.bloodGroup,
        availability_status: item.availabilityStatus,
        verification_status: item.verificationStatus,
        last_donation_date: item.lastDonationDate,
        total_donations: item.totalDonations,
        address: `${item.area}, ${item.city} (DEMO DATA)`,
        area: item.area,
        city: item.city,
        state: item.state,
        lat: item.lat,
        lng: item.lng,
      })
      .select('*')
      .single();
    throwIfDbError(dpErr);
    createdDonors.push({ user: uRow, profile: dpRow });
  }

  // 5. Historical Donation Records [DEMO DATA]
  const now = new Date();
  await supabase.from('donation_records').insert([
    {
      donor_id: createdDonors[0].user.id,
      donor_profile_id: createdDonors[0].profile.id,
      hospital_name: hospital1.hospital_name,
      city: 'Nagpur',
      blood_group: 'O-',
      component_type: 'rbc',
      units_donated: 1,
      donation_date: new Date(now.getFullYear(), now.getMonth() - 4, 12).toISOString(),
      status: 'completed',
      verified_by_hospital: true,
      notes: 'Demo emergency ward support',
    },
    {
      donor_id: createdDonors[1].user.id,
      donor_profile_id: createdDonors[1].profile.id,
      hospital_name: hospital1.hospital_name,
      city: 'Nagpur',
      blood_group: 'A+',
      component_type: 'rbc',
      units_donated: 1,
      donation_date: new Date(now.getFullYear(), now.getMonth() - 3, 19).toISOString(),
      status: 'completed',
      verified_by_hospital: true,
    },
    {
      donor_id: createdDonors[2].user.id,
      donor_profile_id: createdDonors[2].profile.id,
      hospital_name: hospital1.hospital_name,
      city: 'Nagpur',
      blood_group: 'AB+',
      component_type: 'plasma',
      units_donated: 1,
      donation_date: new Date(now.getFullYear(), now.getMonth() - 2, 8).toISOString(),
      status: 'completed',
      verified_by_hospital: true,
    },
    {
      donor_id: createdDonors[4].user.id,
      donor_profile_id: createdDonors[4].profile.id,
      hospital_name: 'Demo Mumbai Blood Bank',
      city: 'Mumbai',
      blood_group: 'O+',
      component_type: 'rbc',
      units_donated: 1,
      donation_date: new Date(now.getFullYear(), now.getMonth() - 1, 21).toISOString(),
      status: 'completed',
      verified_by_hospital: true,
    },
  ]);

  // 6. Demo Emergency Blood Requests [DEMO DATA]
  const { data: req1, error: req1Err } = await supabase
    .from('blood_requests')
    .insert({
      requester_id: hospitalUser1.id,
      requester_role: 'hospital',
      hospital_id: hospital1.id,
      patient_name: 'Demo Cardiac Surgery (Ward 4B)',
      blood_group: 'A+',
      component_type: 'rbc',
      units_required: 2,
      hospital_name: hospital1.hospital_name,
      hospital_address: hospital1.address,
      city: 'Nagpur',
      lat: 21.1322,
      lng: 79.0942,
      required_by_date: new Date(Date.now() + 12 * 3600000).toISOString(),
      urgency_level: 'critical',
      contact_name: 'Blood Bank Desk (Demo)',
      contact_phone: '+91-712-2550100',
      additional_instructions: 'DEMO DATA: Bring government ID to blood bank desk.',
      status: 'Matching Donors',
      notified_donor_count: 2,
    })
    .select('*')
    .single();
  throwIfDbError(req1Err);

  const { error: req2Err } = await supabase.from('blood_requests').insert([
    {
      requester_id: patientUser.id,
      requester_role: 'patient',
      patient_name: 'Suresh Verma (Demo Patient)',
      blood_group: 'AB+',
      component_type: 'plasma',
      units_required: 2,
      hospital_name: 'Demo Nagpur Medical Center',
      hospital_address: 'Central Avenue (DEMO DATA)',
      city: 'Nagpur',
      lat: 21.1498,
      lng: 79.0915,
      required_by_date: new Date(Date.now() + 24 * 3600000).toISOString(),
      urgency_level: 'urgent',
      contact_name: 'Rohan Verma (Demo)',
      contact_phone: '+91-98711-22334',
      additional_instructions: 'DEMO DATA: Plasma (FFP) units required prior to procedure.',
      status: 'Pending',
      notified_donor_count: 1,
    },
    {
      requester_id: hospitalUser1.id,
      requester_role: 'hospital',
      hospital_id: hospital1.id,
      patient_name: 'Demo Orthopedic Trauma Unit',
      blood_group: 'O-',
      component_type: 'rbc',
      units_required: 1,
      units_fulfilled: 1,
      hospital_name: hospital1.hospital_name,
      hospital_address: hospital1.address,
      city: 'Nagpur',
      lat: 21.1322,
      lng: 79.0942,
      required_by_date: new Date(Date.now() - 2 * 86400000).toISOString(),
      urgency_level: 'critical',
      contact_name: 'Blood Bank Coordinator (Demo)',
      contact_phone: '+91-712-2550100',
      status: 'Fulfilled',
      fulfilled_at: new Date(Date.now() - 86400000).toISOString(),
    },
  ]);
  throwIfDbError(req2Err);

  // 7. Initial Demo Notification & Admin Log
  await supabase.from('notifications').insert({
    recipient_id: createdDonors[0].user.id,
    type: 'new_request',
    title: 'CRITICAL (DEMO): A+ (Red Blood Cells) Needed in Nagpur',
    message: `2 unit(s) needed at ${hospital1.hospital_name}, Nagpur. Your O- blood group is compatible.`,
    related_request_id: req1.id,
  });

  await supabase.from('admin_logs').insert({
    actor_id: admin.id,
    action: 'HOSPITAL_VERIFIED',
    target_type: 'hospital',
    target_id: hospital1.id,
    details: `Verified ${hospital1.hospital_name} (${hospital1.registration_number})`,
  });

  console.log('[Seed] Supabase PostgreSQL development/demo data initialized.');
  return { seeded: true };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  connectDatabase()
    .then(() => ensureDemoSeed())
    .then((result) => {
      console.log('[Seed Result]', result);
      return disconnectDatabase();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}
