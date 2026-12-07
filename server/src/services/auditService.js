import { AdminLog } from '../models/AdminLog.js';

export async function logAdminAction({
  actorId,
  action,
  targetType,
  targetId = '',
  details = '',
  ipAddress = '',
}) {
  try {
    await AdminLog.create({
      actor: actorId,
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      details,
      ipAddress,
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record admin log:', err.message);
  }
}
