import express from 'express';
import { getSupabase, throwIfDbError } from '../db/supabaseClient.js';
import { serializeNotification } from '../db/serializers.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { data: rows, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('recipient_id', req.user._id)
      .order('created_at', { ascending: false })
      .limit(100);
    throwIfDbError(error);

    const requestIds = Array.from(
      new Set((rows || []).map((n) => n.related_request_id).filter(Boolean))
    );
    let reqMap = {};
    if (requestIds.length) {
      const { data: reqRows } = await supabase
        .from('blood_requests')
        .select('id, patient_name, blood_group, status, urgency_level, hospital_name')
        .in('id', requestIds);
      reqMap = Object.fromEntries((reqRows || []).map((r) => [r.id, r]));
    }

    const notifications = (rows || []).map((n) =>
      serializeNotification(n, n.related_request_id ? reqMap[n.related_request_id] : null)
    );
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

async function markReadHandler(req, res, next) {
  try {
    const supabase = getSupabase();
    const { data: row, error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('recipient_id', req.user._id)
      .select('*')
      .maybeSingle();
    throwIfDbError(error);

    if (!row) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    res.json({ notification: serializeNotification(row) });
  } catch (err) {
    next(err);
  }
}

router.patch('/:id/read', authenticate, markReadHandler);
router.put('/:id/read', authenticate, markReadHandler);

router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    const supabase = getSupabase();
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('recipient_id', req.user._id)
      .eq('is_read', false);
    throwIfDbError(error);

    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

export default router;
