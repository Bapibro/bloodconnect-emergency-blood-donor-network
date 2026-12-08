import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { env } from '../config/env.js';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import {
  serializeDonorProfile,
  serializeHospital,
  serializePatientProfile,
  serializeUser,
} from '../db/serializers.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';
import { resolveCoordinates } from '../utils/geo.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  phone: z.string().trim().min(7).max(20),
  role: z.enum(['donor', 'patient', 'hospital']),
  age: z.coerce.number().min(18).max(65).optional(),
  weightKg: z.coerce.number().min(40).max(250).optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  lastDonationDate: z.string().optional().nullable(),
  city: z.string().trim().min(2).max(80).optional(),
  area: z.string().trim().max(100).optional(),
  address: z.string().trim().max(250).optional(),
  state: z.string().trim().max(80).optional(),
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  hospitalName: z.string().trim().min(2).max(150).optional(),
  registrationNumber: z.string().trim().min(3).max(80).optional(),
  hospitalType: z.enum(['government', 'private', 'blood_bank', 'clinic']).optional(),
  emergencyDeskPhone: z.string().trim().max(20).optional(),
  hasBloodBank: z.boolean().optional(),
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

async function loadRoleProfile(role, userId) {
  const supabase = getSupabase();
  if (role === 'donor') {
    const { data } = await supabase
      .from('donor_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    return serializeDonorProfile(data);
  }
  if (role === 'patient') {
    const { data } = await supabase
      .from('patient_profiles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    return serializePatientProfile(data);
  }
  if (role === 'hospital') {
    const { data } = await supabase
      .from('hospitals')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    return serializeHospital(data);
  }
  return null;
}

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const data = req.body;
    const normalizedEmail = data.email.toLowerCase();

    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (existingUser) {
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
      const { data: dupReg } = await supabase
        .from('hospitals')
        .select('id')
        .eq('registration_number', data.registrationNumber)
        .maybeSingle();

      if (dupReg) {
        return res
          .status(409)
          .json({ error: 'A hospital with this registration number is already registered.' });
      }
    }

    const passwordHash = await bcrypt.hash(data.password, 12);

    const { data: userRow, error: userErr } = await supabase
      .from('users')
      .insert({
        name: data.name,
        email: normalizedEmail,
        password_hash: passwordHash,
        phone: data.phone,
        role: data.role,
        last_login_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    throwIfDbError(userErr);

    const coords = resolveCoordinates({ lat: data.lat, lng: data.lng, city: data.city });
    let profile = null;

    try {
      if (data.role === 'donor') {
        const { data: dpRow, error: dpErr } = await supabase
          .from('donor_profiles')
          .insert({
            user_id: userRow.id,
            age: data.age,
            weight_kg: data.weightKg || 60,
            blood_group: data.bloodGroup,
            availability_status: 'available',
            last_donation_date: data.lastDonationDate
              ? new Date(data.lastDonationDate).toISOString()
              : null,
            address: data.address || '',
            area: data.area || '',
            city: data.city,
            state: data.state || '',
            lat: coords.lat,
            lng: coords.lng,
          })
          .select('*')
          .single();
        throwIfDbError(dpErr);
        profile = serializeDonorProfile(dpRow);
      } else if (data.role === 'patient') {
        const { data: ppRow, error: ppErr } = await supabase
          .from('patient_profiles')
          .insert({
            user_id: userRow.id,
            blood_group: data.bloodGroup || '',
            emergency_contact_name: data.emergencyContactName || '',
            emergency_contact_phone: data.emergencyContactPhone || '',
            address: data.address || '',
            area: data.area || '',
            city: data.city || '',
            state: data.state || '',
            lat: coords.lat,
            lng: coords.lng,
          })
          .select('*')
          .single();
        throwIfDbError(ppErr);
        profile = serializePatientProfile(ppRow);
      } else if (data.role === 'hospital') {
        const { data: hospRow, error: hospErr } = await supabase
          .from('hospitals')
          .insert({
            user_id: userRow.id,
            hospital_name: data.hospitalName,
            registration_number: data.registrationNumber,
            hospital_type: data.hospitalType || 'private',
            verification_status: 'pending',
            contact_email: normalizedEmail,
            contact_phone: data.phone,
            emergency_desk_phone: data.emergencyDeskPhone || data.phone,
            has_blood_bank: data.hasBloodBank ?? true,
            address: data.address,
            area: data.area || '',
            city: data.city,
            state: data.state || '',
            lat: coords.lat,
            lng: coords.lng,
          })
          .select('*')
          .single();
        throwIfDbError(hospErr);
        profile = serializeHospital(hospRow);
      }
    } catch (profileErr) {
      // Roll back user row if profile insertion fails
      await supabase.from('users').delete().eq('id', userRow.id);
      throw profileErr;
    }

    const user = serializeUser(userRow);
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
    const supabase = getSupabase();
    const { email, password } = req.body;

    const { data: userRow, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase())
      .maybeSingle();

    throwIfDbError(error);

    if (!userRow) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!userRow.is_active) {
      return res.status(401).json({ error: 'This account has been deactivated.' });
    }
    if (userRow.is_suspended) {
      return res.status(403).json({
        error: 'This account is currently suspended. Please contact an administrator.',
      });
    }

    const valid = await bcrypt.compare(password, userRow.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    await supabase
      .from('users')
      .update({ last_login_at: new Date().toISOString() })
      .eq('id', userRow.id);

    const user = serializeUser(userRow);
    const token = signToken(user);
    const profile = await loadRoleProfile(user.role, user._id);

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
    const profile = await loadRoleProfile(req.user.role, req.user._id);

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
    const supabase = getSupabase();
    const { data: userRow, error } = await supabase
      .from('users')
      .select('id, password_hash')
      .eq('id', req.user._id)
      .single();

    throwIfDbError(error);

    const valid = await bcrypt.compare(req.body.currentPassword, userRow.password_hash);
    if (!valid) {
      return res.status(400).json({ error: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(req.body.newPassword, 12);
    const { error: updErr } = await supabase
      .from('users')
      .update({ password_hash: newHash })
      .eq('id', req.user._id);
    throwIfDbError(updErr);

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/forgot-password',
  validateBody(z.object({ email: z.string().trim().email() })),
  async (req, res, next) => {
    try {
      const supabase = getSupabase();
      const { data: userRow } = await supabase
        .from('users')
        .select('id, is_active')
        .eq('email', req.body.email.toLowerCase())
        .maybeSingle();

      if (!userRow || !userRow.is_active) {
        return res.json({
          message:
            'If an account exists for that email, a password reset instruction has been generated.',
        });
      }

      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      const { error: updErr } = await supabase
        .from('users')
        .update({
          password_reset_token_hash: tokenHash,
          password_reset_expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        })
        .eq('id', userRow.id);
      throwIfDbError(updErr);

      const responsePayload = {
        message:
          'If an account exists for that email, a password reset instruction has been generated.',
      };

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
      const supabase = getSupabase();
      const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');

      const { data: userRow } = await supabase
        .from('users')
        .select('id')
        .eq('password_reset_token_hash', tokenHash)
        .gt('password_reset_expires_at', new Date().toISOString())
        .maybeSingle();

      if (!userRow) {
        return res.status(400).json({ error: 'Invalid or expired password reset token.' });
      }

      const newHash = await bcrypt.hash(req.body.newPassword, 12);
      const { error: updErr } = await supabase
        .from('users')
        .update({
          password_hash: newHash,
          password_reset_token_hash: null,
          password_reset_expires_at: null,
        })
        .eq('id', userRow.id);
      throwIfDbError(updErr);

      res.json({ message: 'Password has been reset successfully. You may now sign in.' });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
