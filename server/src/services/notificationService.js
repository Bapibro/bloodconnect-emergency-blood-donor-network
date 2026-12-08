import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { getSupabase } from '../db/supabaseClient.js';
import { serializeNotification } from '../db/serializers.js';

let ioInstance = null;
let mailTransporter = null;

export function setSocketIO(io) {
  ioInstance = io;
}

export function getSocketIO() {
  return ioInstance;
}

function getMailTransporter() {
  if (mailTransporter) return mailTransporter;
  if (env.smtp.host && env.smtp.user && env.smtp.pass) {
    mailTransporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return mailTransporter;
}

export async function createNotification({
  recipientId,
  type,
  title,
  message,
  relatedRequest = null,
  sendEmail = false,
}) {
  const supabase = getSupabase();
  let emailSent = false;

  if (sendEmail) {
    const transporter = getMailTransporter();
    if (transporter) {
      try {
        const { data: user } = await supabase
          .from('users')
          .select('email, name')
          .eq('id', recipientId)
          .maybeSingle();

        if (user?.email) {
          await transporter.sendMail({
            from: env.smtp.from,
            to: user.email,
            subject: `[BloodConnect] ${title}`,
            text: `Hello ${user.name},\n\n${message}\n\n— BloodConnect Emergency Blood Donor Network`,
          });
          emailSent = true;
        }
      } catch (err) {
        console.warn('[Email] Failed to send notification email:', err.message);
      }
    }
  }

  const { data: inserted, error } = await supabase
    .from('notifications')
    .insert({
      recipient_id: recipientId,
      type,
      title,
      message,
      related_request_id: relatedRequest || null,
      in_app: true,
      email_sent: emailSent,
      sms_ready: true,
      push_ready: true,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(`Failed to create notification: ${error.message}`);
  }

  const notification = serializeNotification(inserted);

  if (ioInstance) {
    ioInstance.to(`user:${String(recipientId)}`).emit('notification:new', notification);
  }

  return notification;
}

export async function createBulkNotifications(items = []) {
  if (!items.length) return [];
  const supabase = getSupabase();

  const rows = items.map((item) => ({
    recipient_id: item.recipientId,
    type: item.type,
    title: item.title,
    message: item.message,
    related_request_id: item.relatedRequest || null,
    in_app: true,
    email_sent: false,
    sms_ready: true,
    push_ready: true,
  }));

  const { data: inserted, error } = await supabase
    .from('notifications')
    .insert(rows)
    .select('*');

  if (error) {
    throw new Error(`Failed to create bulk notifications: ${error.message}`);
  }

  const created = (inserted || []).map((row) => serializeNotification(row));

  if (ioInstance) {
    for (const notif of created) {
      ioInstance.to(`user:${String(notif.recipient)}`).emit('notification:new', notif);
    }
  }

  return created;
}
