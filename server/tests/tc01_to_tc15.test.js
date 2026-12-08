import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';

describe('BloodConnect Formal Test Cases (TC01–TC15 + AI & Forgot Password)', () => {
  let mongod;
  let app;

  let donorToken;
  let donorUserId;
  let patientToken;
  let hospitalToken;
  let hospitalUserId;
  let adminToken;
  let createdRequestId;
  let createdNotificationId;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    app = createApp();

    // Seed an admin account directly for admin verification test cases
    await User.create({
      name: 'QA Admin',
      email: 'qa.admin@bloodconnect.test',
      passwordHash: await bcrypt.hash('AdminPass@123', 10),
      phone: '+91-90000-00001',
      role: 'admin',
    });
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('TC01: Successful user registration (patient & hospital)', async () => {
    const patientRes = await request(app).post('/api/auth/register').send({
      name: 'TC01 Patient',
      email: 'tc01.patient@example.com',
      password: 'Password@123',
      phone: '+91-98100-11111',
      role: 'patient',
      city: 'New Delhi',
    });
    assert.equal(patientRes.status, 201);
    assert.ok(patientRes.body.token);
    patientToken = patientRes.body.token;

    const hospRes = await request(app).post('/api/auth/register').send({
      name: 'TC01 Hospital Coordinator',
      email: 'tc01.hospital@example.com',
      password: 'Password@123',
      phone: '+91-11-40001111',
      role: 'hospital',
      hospitalName: 'City Trauma Center',
      registrationNumber: 'DL-QA-2026-001',
      city: 'New Delhi',
      address: 'Ring Road, New Delhi',
    });
    assert.equal(hospRes.status, 201);
    hospitalToken = hospRes.body.token;
    hospitalUserId = hospRes.body.user._id;
  });

  it('TC02: Duplicate email registration rejection', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Duplicate Patient',
      email: 'tc01.patient@example.com',
      password: 'Password@123',
      phone: '+91-98100-11112',
      role: 'patient',
      city: 'New Delhi',
    });
    assert.equal(res.status, 409);
  });

  it('TC03: Successful login', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'tc01.patient@example.com',
      password: 'Password@123',
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  it('TC04: Invalid password rejection', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'tc01.patient@example.com',
      password: 'WrongPassword!',
    });
    assert.equal(res.status, 401);
  });

  it('TC05: Donor profile creation (plus incompatible donor B+)', async () => {
    const resO = await request(app).post('/api/auth/register').send({
      name: 'TC05 Compatible Donor',
      email: 'tc05.donor.oneg@example.com',
      password: 'Password@123',
      phone: '+91-98100-22222',
      role: 'donor',
      age: 26,
      weightKg: 68,
      bloodGroup: 'O-',
      city: 'New Delhi',
      area: 'Saket',
    });
    assert.equal(resO.status, 201);
    assert.equal(resO.body.profile.bloodGroup, 'O-');
    donorToken = resO.body.token;
    donorUserId = resO.body.user._id;

    // Register incompatible B+ donor for TC10
    const resB = await request(app).post('/api/auth/register').send({
      name: 'TC10 Incompatible Donor',
      email: 'tc10.donor.bpos@example.com',
      password: 'Password@123',
      phone: '+91-98100-33333',
      role: 'donor',
      age: 28,
      weightKg: 70,
      bloodGroup: 'B+',
      city: 'New Delhi',
      area: 'Dwarka',
    });
    assert.equal(resB.status, 201);
  });

  it('TC06: Donor availability update via PUT /api/donors/availability', async () => {
    const unavail = await request(app)
      .put('/api/donors/availability')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ availabilityStatus: 'unavailable' });
    assert.equal(unavail.status, 200);
    assert.equal(unavail.body.profile.availabilityStatus, 'unavailable');

    const avail = await request(app)
      .put('/api/donors/availability')
      .set('Authorization', `Bearer ${donorToken}`)
      .send({ availabilityStatus: 'available' });
    assert.equal(avail.status, 200);
    assert.equal(avail.body.profile.availabilityStatus, 'available');
  });

  it('TC07: Blood request creation', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'TC07 Emergency Patient',
        bloodGroup: 'A+',
        componentType: 'rbc',
        unitsRequired: 2,
        hospitalName: 'City Trauma Center',
        hospitalAddress: 'Ring Road',
        city: 'New Delhi',
        requiredByDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'critical',
        contactName: 'TC01 Patient',
        contactPhone: '+91-98100-11111',
      });
    assert.equal(res.status, 201);
    createdRequestId = res.body.request._id;
    assert.ok(createdRequestId);
  });

  it('TC08: Invalid blood group rejection', async () => {
    const res = await request(app)
      .post('/api/requests')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        patientName: 'Invalid Group Patient',
        bloodGroup: 'Z+',
        componentType: 'rbc',
        unitsRequired: 1,
        hospitalName: 'City Trauma Center',
        hospitalAddress: 'Ring Road',
        city: 'New Delhi',
        requiredByDate: new Date(Date.now() + 86400000).toISOString(),
        urgencyLevel: 'urgent',
        contactName: 'TC01 Patient',
        contactPhone: '+91-98100-11111',
      });
    assert.equal(res.status, 400);
  });

  it('TC09 & TC10: Compatible donor matching & incompatible donor exclusion via GET /api/matching/:requestId', async () => {
    const res = await request(app).get(`/api/matching/${createdRequestId}`);
    assert.equal(res.status, 200);
    const groups = res.body.donors.map((d) => d.bloodGroup);
    assert.ok(groups.includes('O-'), 'Expected O- donor to match A+ RBC request');
    assert.equal(groups.includes('B+'), false, 'Expected B+ donor to be excluded from A+ RBC request');
  });

  it('TC11: Unauthorized API access rejection', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('TC12: Request status update via PUT /api/requests/:id/status', async () => {
    const res = await request(app)
      .put(`/api/requests/${createdRequestId}/status`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ status: 'Fulfilled' });
    assert.equal(res.status, 200);
    assert.equal(res.body.request.status, 'Fulfilled');
  });

  it('TC13: Notification creation & mark read via PUT /api/notifications/:id/read', async () => {
    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${donorToken}`);
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.notifications.length >= 1);
    createdNotificationId = listRes.body.notifications[0]._id;

    const readRes = await request(app)
      .put(`/api/notifications/${createdNotificationId}/read`)
      .set('Authorization', `Bearer ${donorToken}`);
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.notification.isRead, true);
  });

  it('TC14 & TC15: Admin role authorization & hospital verification via PUT /api/admin/users/:id/verify', async () => {
    const nonAdminRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(nonAdminRes.status, 403);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'qa.admin@bloodconnect.test',
      password: 'AdminPass@123',
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.token;

    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(dashRes.status, 200);

    const verifyRes = await request(app)
      .put(`/api/admin/users/${hospitalUserId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified' });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.hospital.verificationStatus, 'verified');
  });

  it('Forgot password workflow & AI Blood Request Assistant fallback verification', async () => {
    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'tc01.patient@example.com' });
    assert.equal(forgotRes.status, 200);
    assert.ok(forgotRes.body.devResetToken);

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: forgotRes.body.devResetToken, newPassword: 'NewPassword@123' });
    assert.equal(resetRes.status, 200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'tc01.patient@example.com',
      password: 'NewPassword@123',
    });
    assert.equal(loginNew.status, 200);

    const aiAnalyze = await request(app)
      .post('/api/ai/analyze-request')
      .send({
        draft: {
          patientName: 'ICU Emergency',
          bloodGroup: 'O-',
          componentType: 'rbc',
          additionalInstructions: 'Immediate ICU trauma support needed',
        },
      });
    assert.equal(aiAnalyze.status, 200);
    assert.equal(aiAnalyze.body.urgencyClassification.suggestedLevel, 'critical');
    assert.ok(aiAnalyze.body.missingFields.length > 0);

    const aiSafety = await request(app)
      .post('/api/ai/assist')
      .send({ question: 'Can you diagnose my patient anemia and tell me if I am medically eligible?' });
    assert.equal(aiSafety.status, 200);
    assert.equal(aiSafety.body.mode, 'safety_guardrail');
  });

  it('TC00: Health endpoint reports ok status and connected database', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });
});
