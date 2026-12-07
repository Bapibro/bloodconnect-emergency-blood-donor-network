import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { ensureDemoSeed } from '../src/seed/seedDemo.js';

describe('BloodConnect Demo Seed & Role Endpoints Verification', () => {
  let mongod;
  let app;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
    await ensureDemoSeed();
    app = createApp();
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongod) await mongod.stop();
  });

  it('allows all four roles to log in and access their dedicated dashboards', async () => {
    const login = async (email) => {
      const res = await request(app).post('/api/auth/login').send({
        email,
        password: 'Demo@12345',
      });
      assert.equal(res.status, 200);
      return res.body.token;
    };

    const [donorToken, patientToken, hospitalToken, adminToken] = await Promise.all([
      login('donor@bloodconnect.demo'),
      login('patient@bloodconnect.demo'),
      login('hospital@bloodconnect.demo'),
      login('admin@bloodconnect.demo'),
    ]);

    const donorDash = await request(app)
      .get('/api/donors/me/dashboard')
      .set('Authorization', `Bearer ${donorToken}`);
    assert.equal(donorDash.status, 200);
    assert.equal(donorDash.body.profile.bloodGroup, 'O-');

    const patientDash = await request(app)
      .get('/api/patients/me/dashboard')
      .set('Authorization', `Bearer ${patientToken}`);
    assert.equal(patientDash.status, 200);
    assert.ok(patientDash.body.requests.length >= 1);

    const hospDash = await request(app)
      .get('/api/hospitals/me/dashboard')
      .set('Authorization', `Bearer ${hospitalToken}`);
    assert.equal(hospDash.status, 200);
    assert.equal(hospDash.body.hospital.verificationStatus, 'verified');

    const adminAnalytics = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminAnalytics.status, 200);
    assert.equal(adminAnalytics.body.totals.totalDonors, 6);
    assert.equal(adminAnalytics.body.totals.totalHospitals, 2);
  });

  it('supports support ticket creation and admin hospital verification', async () => {
    const supportRes = await request(app).post('/api/support').send({
      name: 'Visitor User',
      email: 'visitor@example.com',
      category: 'hospital_verification',
      subject: 'Checking verification status',
      message: 'Please review our submitted hospital license number.',
    });
    assert.equal(supportRes.status, 201);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@bloodconnect.demo',
      password: 'Demo@12345',
    });
    const adminToken = adminLogin.body.token;

    const hospList = await request(app)
      .get('/api/admin/hospitals?status=pending')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(hospList.status, 200);
    assert.equal(hospList.body.hospitals.length, 1);

    const verifyRes = await request(app)
      .patch(`/api/admin/hospitals/${hospList.body.hospitals[0]._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'verified' });
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.body.hospital.verificationStatus, 'verified');
  });
});
