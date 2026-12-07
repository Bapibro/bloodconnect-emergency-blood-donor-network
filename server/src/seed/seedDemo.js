/**
 * Development / Demo Seeder for BloodConnect.
 * Clearly identified demo dataset — ONLY runs when explicitly triggered via `npm run seed`
 * or when `SEED_DEMO_DATA=true` in a non-production environment.
 */
import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { Hospital } from '../models/Hospital.js';
import { BloodRequest } from '../models/BloodRequest.js';
import { DonationRecord } from '../models/DonationRecord.js';
import { Notification } from '../models/Notification.js';
import { AdminLog } from '../models/AdminLog.js';

export async function ensureDemoSeed() {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0) {
    return { seeded: false, reason: 'Database already contains records' };
  }

  const passwordHash = await bcrypt.hash('Demo@12345', 10);

  // 1. Admin Account
  const admin = await User.create({
    name: 'Dr. Kavita Sharma (Admin)',
    email: 'admin@bloodconnect.demo',
    passwordHash,
    phone: '+91-98100-00001',
    role: 'admin',
  });

  // 2. Verified Hospital & Pending Hospital
  const hospitalUser1 = await User.create({
    name: 'Apollo Emergency Blood Bank',
    email: 'hospital@bloodconnect.demo',
    passwordHash,
    phone: '+91-11-26925858',
    role: 'hospital',
  });

  const hospital1 = await Hospital.create({
    user: hospitalUser1._id,
    hospitalName: 'Indraprastha Apollo Emergency Center',
    registrationNumber: 'DL-MED-2024-8841',
    hospitalType: 'private',
    verificationStatus: 'verified',
    verifiedBy: admin._id,
    verifiedAt: new Date(),
    contactEmail: 'hospital@bloodconnect.demo',
    contactPhone: '+91-11-26925858',
    emergencyDeskPhone: '+91-11-26925800',
    hasBloodBank: true,
    location: {
      address: 'Sarita Vihar, Delhi Mathura Road',
      area: 'Sarita Vihar',
      city: 'New Delhi',
      state: 'Delhi',
      coordinates: { type: 'Point', coordinates: [77.2836, 28.5416] },
    },
  });

  const hospitalUser2 = await User.create({
    name: 'City Care Trauma Hospital',
    email: 'citycare@bloodconnect.demo',
    passwordHash,
    phone: '+91-22-40987711',
    role: 'hospital',
  });

  await Hospital.create({
    user: hospitalUser2._id,
    hospitalName: 'City Care Trauma & Blood Bank',
    registrationNumber: 'MH-MED-2025-1904',
    hospitalType: 'blood_bank',
    verificationStatus: 'pending',
    contactEmail: 'citycare@bloodconnect.demo',
    contactPhone: '+91-22-40987711',
    emergencyDeskPhone: '+91-22-40987700',
    hasBloodBank: true,
    location: {
      address: 'Andheri West, Link Road',
      area: 'Andheri West',
      city: 'Mumbai',
      state: 'Maharashtra',
      coordinates: { type: 'Point', coordinates: [72.8336, 19.1363] },
    },
  });

  // 3. Patient / Requester Account
  const patientUser = await User.create({
    name: 'Rohan Verma',
    email: 'patient@bloodconnect.demo',
    passwordHash,
    phone: '+91-98711-22334',
    role: 'patient',
  });

  await PatientProfile.create({
    user: patientUser._id,
    bloodGroup: 'A+',
    emergencyContactName: 'Meera Verma',
    emergencyContactPhone: '+91-98711-22335',
    location: {
      address: 'Lajpat Nagar II',
      area: 'Lajpat Nagar',
      city: 'New Delhi',
      state: 'Delhi',
      coordinates: { type: 'Point', coordinates: [77.2433, 28.5677] },
    },
  });

  // 4. Demo Donors across blood groups and locations
  const donorSeedList = [
    {
      name: 'Aarav Mehta',
      email: 'donor@bloodconnect.demo',
      phone: '+91-98111-10101',
      bloodGroup: 'O-',
      age: 26,
      weightKg: 72,
      city: 'New Delhi',
      area: 'Saket',
      state: 'Delhi',
      coords: [77.2066, 28.5245],
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 120 * 86400000),
      totalDonations: 4,
    },
    {
      name: 'Priya Nair',
      email: 'priya.nair@bloodconnect.demo',
      phone: '+91-98111-20202',
      bloodGroup: 'A+',
      age: 29,
      weightKg: 58,
      city: 'New Delhi',
      area: 'Dwarka',
      state: 'Delhi',
      coords: [77.0469, 28.5921],
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 95 * 86400000),
      totalDonations: 3,
    },
    {
      name: 'Siddharth Rao',
      email: 'siddharth.rao@bloodconnect.demo',
      phone: '+91-98111-30303',
      bloodGroup: 'AB+',
      age: 31,
      weightKg: 75,
      city: 'Noida',
      area: 'Sector 62',
      state: 'Uttar Pradesh',
      coords: [77.3639, 28.6279],
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 180 * 86400000),
      totalDonations: 5,
    },
    {
      name: 'Ananya Sen',
      email: 'ananya.sen@bloodconnect.demo',
      phone: '+91-98111-40404',
      bloodGroup: 'B+',
      age: 24,
      weightKg: 55,
      city: 'Gurugram',
      area: 'DLF Phase 3',
      state: 'Haryana',
      coords: [77.091, 28.4926],
      availabilityStatus: 'available',
      verificationStatus: 'pending',
      lastDonationDate: null,
      totalDonations: 1,
    },
    {
      name: 'Vikram Kulkarni',
      email: 'vikram.k@bloodconnect.demo',
      phone: '+91-98200-50505',
      bloodGroup: 'O+',
      age: 34,
      weightKg: 78,
      city: 'Mumbai',
      area: 'Bandra West',
      state: 'Maharashtra',
      coords: [72.8362, 19.0596],
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 75 * 86400000),
      totalDonations: 6,
    },
    {
      name: 'Neha Deshmukh',
      email: 'neha.d@bloodconnect.demo',
      phone: '+91-98450-60606',
      bloodGroup: 'AB-',
      age: 27,
      weightKg: 60,
      city: 'Bengaluru',
      area: 'Indiranagar',
      state: 'Karnataka',
      coords: [77.6408, 12.9784],
      availabilityStatus: 'available',
      verificationStatus: 'verified',
      lastDonationDate: new Date(Date.now() - 150 * 86400000),
      totalDonations: 2,
    },
  ];

  const createdDonors = [];
  for (const item of donorSeedList) {
    const u = await User.create({
      name: item.name,
      email: item.email,
      passwordHash,
      phone: item.phone,
      role: 'donor',
    });
    const dp = await DonorProfile.create({
      user: u._id,
      age: item.age,
      weightKg: item.weightKg,
      bloodGroup: item.bloodGroup,
      availabilityStatus: item.availabilityStatus,
      verificationStatus: item.verificationStatus,
      lastDonationDate: item.lastDonationDate,
      totalDonations: item.totalDonations,
      location: {
        address: `${item.area}, ${item.city}`,
        area: item.area,
        city: item.city,
        state: item.state,
        coordinates: { type: 'Point', coordinates: item.coords },
      },
    });
    createdDonors.push({ user: u, profile: dp });
  }

  // 5. Historical Donation Records for Analytics & Donor History
  const primaryDonor = createdDonors[0];
  const now = new Date();
  await DonationRecord.insertMany([
    {
      donor: primaryDonor.user._id,
      donorProfile: primaryDonor.profile._id,
      hospitalName: 'AIIMS Trauma Center',
      city: 'New Delhi',
      bloodGroup: 'O-',
      componentType: 'rbc',
      unitsDonated: 1,
      donationDate: new Date(now.getFullYear(), now.getMonth() - 4, 12),
      status: 'completed',
      verifiedByHospital: true,
      notes: 'Emergency trauma ward support',
    },
    {
      donor: createdDonors[1].user._id,
      donorProfile: createdDonors[1].profile._id,
      hospitalName: 'Indraprastha Apollo Emergency Center',
      city: 'New Delhi',
      bloodGroup: 'A+',
      componentType: 'rbc',
      unitsDonated: 1,
      donationDate: new Date(now.getFullYear(), now.getMonth() - 3, 19),
      status: 'completed',
      verifiedByHospital: true,
    },
    {
      donor: createdDonors[2].user._id,
      donorProfile: createdDonors[2].profile._id,
      hospitalName: 'Max Super Speciality Hospital',
      city: 'Noida',
      bloodGroup: 'AB+',
      componentType: 'plasma',
      unitsDonated: 1,
      donationDate: new Date(now.getFullYear(), now.getMonth() - 2, 8),
      status: 'completed',
      verifiedByHospital: true,
    },
    {
      donor: createdDonors[4].user._id,
      donorProfile: createdDonors[4].profile._id,
      hospitalName: 'Lilavati Hospital Blood Bank',
      city: 'Mumbai',
      bloodGroup: 'O+',
      componentType: 'rbc',
      unitsDonated: 1,
      donationDate: new Date(now.getFullYear(), now.getMonth() - 1, 21),
      status: 'completed',
      verifiedByHospital: true,
    },
  ]);

  // 6. Demo Emergency Blood Requests
  const req1 = await BloodRequest.create({
    requester: hospitalUser1._id,
    requesterRole: 'hospital',
    hospitalRef: hospital1._id,
    patientName: 'Emergency Cardiac Surgery (Ward 4B)',
    bloodGroup: 'A+',
    componentType: 'rbc',
    unitsRequired: 2,
    hospitalName: hospital1.hospitalName,
    hospitalAddress: hospital1.location.address,
    city: 'New Delhi',
    location: { type: 'Point', coordinates: [77.2836, 28.5416] },
    requiredByDate: new Date(Date.now() + 12 * 3600000),
    urgencyLevel: 'critical',
    contactName: 'Dr. S. Kapoor (Blood Bank Desk)',
    contactPhone: '+91-11-26925800',
    additionalInstructions: 'Donor should bring government ID to Blood Bank Gate 2.',
    status: 'Matching Donors',
    notifiedDonorCount: 2,
  });

  await BloodRequest.create({
    requester: patientUser._id,
    requesterRole: 'patient',
    patientName: 'Suresh Verma',
    bloodGroup: 'AB+',
    componentType: 'plasma',
    unitsRequired: 2,
    hospitalName: 'Safdarjung Hospital',
    hospitalAddress: 'Ansari Nagar East, Ring Road',
    city: 'New Delhi',
    location: { type: 'Point', coordinates: [77.206, 28.5672] },
    requiredByDate: new Date(Date.now() + 24 * 3600000),
    urgencyLevel: 'urgent',
    contactName: 'Rohan Verma',
    contactPhone: '+91-98711-22334',
    additionalInstructions: 'Plasma (FFP) units required prior to scheduled procedure.',
    status: 'Pending',
    notifiedDonorCount: 1,
  });

  await BloodRequest.create({
    requester: hospitalUser1._id,
    requesterRole: 'hospital',
    hospitalRef: hospital1._id,
    patientName: 'Orthopedic Trauma Unit',
    bloodGroup: 'O-',
    componentType: 'rbc',
    unitsRequired: 1,
    unitsFulfilled: 1,
    hospitalName: hospital1.hospitalName,
    hospitalAddress: hospital1.location.address,
    city: 'New Delhi',
    location: { type: 'Point', coordinates: [77.2836, 28.5416] },
    requiredByDate: new Date(Date.now() - 2 * 86400000),
    urgencyLevel: 'critical',
    contactName: 'Blood Bank Coordinator',
    contactPhone: '+91-11-26925800',
    status: 'Fulfilled',
    fulfilledAt: new Date(Date.now() - 86400000),
  });

  // 7. Initial Notifications & Admin Audit Log
  await Notification.create({
    recipient: primaryDonor.user._id,
    type: 'new_request',
    title: 'CRITICAL: A+ (Red Blood Cells) Needed Nearby',
    message: `2 unit(s) needed at ${hospital1.hospitalName}, New Delhi. Your O- blood group is compatible.`,
    relatedRequest: req1._id,
  });

  await AdminLog.create({
    actor: admin._id,
    action: 'HOSPITAL_VERIFIED',
    targetType: 'hospital',
    targetId: hospital1._id.toString(),
    details: 'Verified Indraprastha Apollo Emergency Center (DL-MED-2024-8841)',
  });

  console.log('[Seed] Development/demo data initialized.');
  return { seeded: true };
}

// Allow running directly: `node src/seed/seedDemo.js`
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
