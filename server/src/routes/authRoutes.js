import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { DonorProfile } from '../models/DonorProfile.js';
import { PatientProfile } from '../models/PatientProfile.js';
import { Hospital } from '../models/Hospital.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { toGeoPoint } from '../utils/geo.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().min(7).max(20),
  role: z.enum(['donor', 'patient', 'hospital']),
  // Optional donor fields
  age: z.coerce.number().min(18).max(65).optional(),
  weightKg: z.coerce.number().min(40).max(250).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  lastDonationDate: z.string().optional().nullable(),
  // Location fields
  city: z.string().trim().min(2).max(80).optional(),
  area: z.string().trim().max(100).optional(),
  address: z.string().trim().max(250).optional(),
  state: z.string().trim().max(80).optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  // Optional hospital fields
  hospitalName: z.string().trim().min(2).max(150).optional(),
  registrationNumber: z.string().trim().min(3).max(80).optional(),
  hospitalType: z.enum(['government', 'private', 'blood_bank', 'clinic']).optional(),
  emergencyDeskPhone: z.string().trim().max(20).optional(),
  hasBloodBank: z.boolean().optional(),
  // Optional patient fields
  emergencyContactName: z.string().trim().max(100).optional(),
  emergencyContactPhone: z.string().trim().max(20).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const data = req.body;
    const existing = await User.findOne({ email: data.email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    if (data.role === 'donor') {
      if (!data.bloodGroup || !data.age || !data.city) {
        return res.status(400).json({
          error: 'Donor registration requires age (18–65), blood group, and city.',
        });
      }
    }

    if (data.role === 'hospital') {
      if (!data.hospitalName || !data.registrationNumber || !data.city || !data.address) {
        return res.status(400).json({
          error: 'Hospital registration requires hospital name, registration number, address, and city.',
        });
      }
      const dupReg = await Hospital.findOne({ registrationNumber: data.registrationNumber });
      if (dupReg) {
        return res.status(409).json({ error: 'A hospital with this registration number is already registered.' });
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await User.create({
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash,
      phone: data.phone,
      role: data.role,
      lastLoginAt: new Date(),
    });

    const geoPoint = toGeoPoint({ lat: data.lat, lng: data.lng, city: data.city });
    let profile = null;

    if (data.role === 'donor') {
      profile = await DonorProfile.create({
        user: user._id,
        age: data.age,
        weightKg: data.weightKg || 60,
        bloodGroup: data.bloodGroup,
        availabilityStatus: 'available',
        lastDonationDate: data.lastDonationDate ? new Date(data.lastDonationDate) : null,
        location: {
          address: data.address || '',
          area: data.area || '',
          city: data.city,
          state: data.state || '',
          coordinates: geoPoint,
        },
      });
    } else if (data.role === 'patient') {
      profile = await PatientProfile.create({
        user: user._id,
        bloodGroup: data.bloodGroup || '',
        emergencyContactName: data.emergencyContactName || '',
        emergencyContactPhone: data.emergencyContactPhone || '',
        location: {
          address: data.address || '',
          area: data.area || '',
          city: data.city || '',
          state: data.state || '',
          coordinates: geoPoint,
        },
      });
    } else if (data.role === 'hospital') {
      profile = await Hospital.create({
        user: user._id,
        hospitalName: data.hospitalName,
        registrationNumber: data.registrationNumber,
        hospitalType: data.hospitalType || 'private',
        verificationStatus: 'pending',
        contactEmail: data.email.toLowerCase(),
        contactPhone: data.phone,
        emergencyDeskPhone: data.emergencyDeskPhone || data.phone,
        hasBloodBank: data.hasBloodBank ?? true,
        location: {
          address: data.address,
          area: data.area || '',
          city: data.city,
          state: data.state || '',
          coordinates: geoPoint,
        },
      });
    }

    const token = signToken(user);

    res.status(201).json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      profile,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(401).json({ error: 'This account has been deactivated.' });
    }
    if (user.isSuspended) {
      return res.status(403).json({
        error: 'This account is currently suspended. Please contact an administrator.',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user);

    let profile = null;
    if (user.role === 'donor') {
      profile = await DonorProfile.findOne({ user: user._id });
    } else if (user.role === 'patient') {
      profile = await PatientProfile.findOne({ user: user._id });
    } else if (user.role === 'hospital') {
      profile = await Hospital.findOne({ user: user._id });
    }

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      profile,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res, next) => {
  try {
    let profile = null;
    if (req.user.role === 'donor') {
      profile = await DonorProfile.findOne({ user: req.user._id });
    } else if (req.user.role === 'patient') {
      profile = await PatientProfile.findOne({ user: req.user._id });
    } else if (req.user.role === 'hospital') {
      profile = await Hospital.findOne({ user: req.user._id });
    }

    res.json({
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
        lastLoginAt: req.user.lastLoginAt,
        createdAt: req.user.createdAt,
      },
      profile,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/password', authenticate, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(req.body.currentPassword, user.passwordHash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }
    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
    await user.save();
    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// Forgot Password Workflow
router.post(
  '/forgot-password',
  validateBody(z.object({ email: z.string().trim().email() })),
  async (req, res, next) => {
    try {
      const user = await User.findOne({ email: req.body.email.toLowerCase() });
      // Always return neutral confirmation to prevent account enumeration
      if (!user || !user.isActive) {
        return res.json({
          message:
            'If an account exists for that email, a password reset instruction has been generated.',
        });
      }

      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      user.passwordResetTokenHash = tokenHash;
      user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      const responsePayload = {
        message:
          'If an account exists for that email, a password reset instruction has been generated.',
      };

      // In local development without SMTP configured, expose demo reset token for localhost testing
      if (env.nodeEnv !== 'production' && !env.smtp.host) {
        responsePayload.devResetToken = rawToken;
      }

      res.json(responsePayload);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/reset-password',
  validateBody(
    z.object({
      token: z.string().trim().min(16),
      newPassword: z.string().min(8).max(100),
    })
  ),
  async (req, res, next) => {
    try {
      const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
      const user = await User.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpiresAt: { $gt: new Date() },
      }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired password reset token.' });
      }

      user.passwordHash = await bcrypt.hash(req.body.newPassword, 12);
      user.passwordResetTokenHash = null;
      user.passwordResetExpiresAt = null;
      await user.save();

      res.json({ message: 'Password has been reset successfully. You may now sign in.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
