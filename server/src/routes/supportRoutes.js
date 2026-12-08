import express from 'express';
import { z } from 'zod';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeSupportTicket } from '../db/serializers.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { logAdminAction } from '../services/auditService.js';

const router = express.Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ticketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  category: z
    .enum(['emergency_help', 'account_issue', 'hospital_verification', 'privacy_report', 'general'])
    .default('general'),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2000),
});

const updateStatusSchema = z.object({
  status: z.enum(['open', 'resolved']),
});

router.post('/', optionalAuthenticate, validateBody(ticketSchema), async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: row, error } = await supabase
      .from('support_tickets')
      .insert({
        user_id: req.user?._id || null,
        name: req.body.name,
        email: req.body.email.toLowerCase(),
        category: req.body.category,
        subject: req.body.subject,
        message: req.body.message,
      })
      .select('*')
      .single();
    throwIfDbError(error);

    res.status(201).json({
      message: 'Support request submitted. Our coordination team will respond shortly.',
      ticket: serializeSupportTicket(row),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: rows, error } = await supabase
      .from('support_tickets')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100);
    throwIfDbError(error);

    res.json({ tickets: (rows || []).map((r) => serializeSupportTicket(r)) });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validateBody(updateStatusSchema),
  async (req, res, next) => {
    try {
      if (!UUID_REGEX.test(req.params.id)) {
        return res.status(404).json({ error: 'Support ticket not found.' });
      }
      const supabase = getSupabase();
      const { data: row, error } = await supabase
        .from('support_tickets')
        .update({ status: req.body.status })
        .eq('id', req.params.id)
        .select('*')
        .maybeSingle();
      throwIfDbError(error);

      if (!row) {
        return res.status(404).json({ error: 'Support ticket not found.' });
      }

      await logAdminAction({
        actorId: req.user._id,
        action: `support_ticket_${req.body.status}`,
        targetType: 'system',
        targetId: row.id,
        details: `Support ticket "${row.subject}" marked ${req.body.status}`,
        ipAddress: req.ip || '',
      });

      res.json({
        message: `Support ticket marked ${req.body.status}.`,
        ticket: serializeSupportTicket(row),
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
