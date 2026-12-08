import { getSupabase } from '../db/supabaseClient.js';

export async function logAdminAction({
  actorId,
  action,
  targetType,
  targetId = '',
  details = '',
  ipAddress = '',
}) {
  try {
    const supabase = getSupabase();
    await supabase.from('admin_logs').insert({
      actor_id: actorId || null,
      action,
      target_type: targetType,
      target_id: targetId ? String(targetId) : '',
      details,
      ip_address: ipAddress || '',
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record admin log:', err.message);
  }
}
