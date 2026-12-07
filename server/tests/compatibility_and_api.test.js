import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import {
  getCompatibleDonorGroups,
  isDonorCompatible,
} from '../src/utils/bloodCompatibility.js';
import { User } from '../src/models/User.js';
import bcrypt from 'bcryptjs';

describe('BloodConnect Compatibility Rules & API Integration', () => {
  let mongod;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  describe('Medical Blood Compatibility Engine (RBC vs Plasma vs Whole Blood)', () => {
    it('applies RBC compatibility rules accurately (O- universal donor, AB+ universal recipient)', () => {
      assert.deepEqual(getCompatibleDonorGroups('O-', 'rbc'), ['O-']);
      assert.equal(getCompatibleDonorGroups('AB+', 'rbc').length, 8);
      assert.equal(isDonorCompatible('O-', 'A+', 'rbc'), true);
      assert.equal(isDonorCompatible('A+', 'O-', 'rbc'), false);
    });

    it('distinguishes Plasma compatibility from RBC compatibility (AB universal plasma donor, O universal plasma recipient)', () => {
      // AB+ recipient can ONLY receive AB plasma, NOT O- plasma
      assert.deepEqual(getCompatibleDonorGroups('AB+', 'plasma'), ['AB+', 'AB-']);
      assert.equal(isDonorCompatible('O-', 'AB+', 'plasma'), false);
      // O- recipient can receive plasma from any ABO group
      assert.equal(getCompatibleDonorGroups('O-', 'plasma').length, 8);
      assert.equal(isDonorCompatible('AB+', 'O-', 'plasma'), true);
    });

    it('restricts Whole Blood to ABO-identical matching', () => {
      assert.equal(isDonorCompatible('O-', 'A+', 'whole_blood'), false);
      assert.equal(isDonorCompatible('A-', 'A+', 'whole_blood'), true);
    });
  });

  describe('End-to-End Auth, Matching, Privacy & Request Workflow', () => {
    let donorToken;
    let patientToken;
    let adminToken;
    let requestId;

    it('registers a donor, a patient, and creates an admin', async () => {
      const donorRes = await request(app).post('/api/auth/register').send({
        name: 'Test Donor O-Neg',
        email: 'donor.test@example.com',
        password: 'Password@123',
        phone: '+91-99999-11111',
        role: 'donor',
        age: 25,
        weightKg: 68,
        bloodGroup: 'O-',
        city: 'New Delhi',
        area: 'Saket',
      });
      assert.equal(donorRes.status, 201);
      assert.ok(donorRes.body.token);
      donorToken = donorRes.body.token;

      const patientRes = await request(app).post('/api/auth/register').send({
        name: 'Test Patient',
        email: 'patient.test@example.com',
        password: 'Password@123',
        phone: '+91-99999-22222',
        role: 'patient',
        city: 'New Delhi',
      });
      assert.equal(patientRes.status, 201);
      patientToken = patientRes.body.token;

      const adminUser = await User.create({
        name: 'Test Admin',
        email: 'admin.test@example.com',
        passwordHash: await bcrypt.hash('Admin@12345', 10),
        phone: '+91-99999-00000',
        role: 'admin',
      });
      const adminLogin = await request(app).post('/api/auth/login').send({
        email: adminUser.email,
        password: 'Admin@12345',
      });
      assert.equal(adminLogin.status, 200);
      adminToken = adminLogin.body.token;
    });

    it('protects donor phone & email in smart matching search results', async () => {
      const searchRes = await request(app).get('/api/donors/search?bloodGroup=A%2B&componentType=rbc&city=New%20Delhi');
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.donors.length, 1);
      const donor = searchRes.body.donors[0];
      assert.equal(donor.bloodGroup, 'O-');
      assert.equal(donor.phone, undefined);
      assert.equal(donor.email, undefined);
      assert.equal(donor.privacyProtected, true);
    });

    it('creates an emergency blood request, notifies compatible donor, and handles consented response', async () => {
      const createRes = await request(app)
        .post('/api/requests')
        .set('Authorization', `Bearer ${patientToken}`)
        .send({
          patientName: 'Emergency Patient',
          bloodGroup: 'A+',
          componentType: 'rbc',
          unitsRequired: 1,
          hospitalName: 'AIIMS Delhi',
          hospitalAddress: 'Ansari Nagar',
          city: 'New Delhi',
          requiredByDate: new Date(Date.now() + 86400000).toISOString(),
          urgencyLevel: 'critical',
          contactName: 'Test Patient',
          contactPhone: '+91-99999-22222',
        });

      assert.equal(createRes.status, 201);
      assert.equal(createRes.body.request.status, 'Matching Donors');
      requestId = createRes.body.request._id;

      // Donor sees notification
      const notifRes = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${donorToken}`);
      assert.equal(notifRes.status, 200);
      assert.ok(notifRes.body.unreadCount >= 1);

      // Donor accepts WITH contact sharing consent
      const respRes = await request(app)
        .post(`/api/requests/${requestId}/respond`)
        .set('Authorization', `Bearer ${donorToken}`)
        .send({
          decision: 'accepted',
          message: 'On my way in 30 mins',
          consentToShareContact: true,
        });
      assert.equal(respRes.status, 200);
      assert.equal(respRes.body.request.status, 'Donor Responded');

      // Patient now sees donor phone because consentToShareContact is true
      const detailRes = await request(app)
        .get(`/api/requests/${requestId}`)
        .set('Authorization', `Bearer ${patientToken}`);
      assert.equal(detailRes.status, 200);
      assert.equal(detailRes.body.request.responses[0].donor.phone, '+91-99999-11111');
    });

    it('restricts admin analytics to admin role only', async () => {
      const forbidden = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${patientToken}`);
      assert.equal(forbidden.status, 403);

      const allowed = await request(app)
        .get('/api/admin/analytics')
        .set('Authorization', `Bearer ${adminToken}`);
      assert.equal(allowed.status, 200);
      assert.equal(allowed.body.totals.totalDonors, 1);
    });
  });
});
