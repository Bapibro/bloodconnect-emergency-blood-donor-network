import express from 'express';
import { z } from 'zod';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { SupportTicket } from '../models/SupportTicket.js';

const router = express.Router();

const ticketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  category: z
    .enum(['emergency_help', 'account_issue', 'hospital_verification', 'privacy_report', 'general'])
    .default('general'),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2000),
});

router.post('/', optionalAuthenticate, validateBody(ticketSchema), async (req, res, next) => {
  try {
    const ticket = await SupportTicket.create({
      user: req.user?._id || null,
      ...req.body,
    });
    res.status(201).json({
      message: 'Support request submitted. Our coordination team will respond shortly.',
      ticket,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const tickets = await SupportTicket.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ tickets });
  } catch (err) {
    next(err);
  }
});

export default router;
