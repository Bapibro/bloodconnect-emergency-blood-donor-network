import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';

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

/**
 * Sends an in-app notification, emits Socket.IO event if connected,
 * and dispatches email if SMTP is configured. Keeps SMS/Push hooks ready.
 */
export async function createNotification({
  recipientId,
  type,
  title,
  message,
  relatedRequest = null,
  sendEmail = false,
}) {
  let emailSent = false;

  if (sendEmail) {
    const transporter = getMailTransporter();
    if (transporter) {
      try {
        const user = await User.findById(recipientId).select('email name');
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

  const notification = await Notification.create({
    recipient: recipientId,
    type,
    title,
    message,
    relatedRequest,
    channels: {
      inApp: true,
      emailSent,
      smsReady: true,
      pushReady: true,
    },
  });

  if (ioInstance) {
    ioInstance.to(`user:${recipientId.toString()}`).emit('notification:new', notification);
  }

  return notification;
}

export async function createBulkNotifications(items = []) {
  if (!items.length) return [];
  const created = await Notification.insertMany(
    items.map((item) => ({
      recipient: item.recipientId,
      type: item.type,
      title: item.title,
      message: item.message,
      relatedRequest: item.relatedRequest || null,
      channels: {
        inApp: true,
        emailSent: false,
        smsReady: true,
        pushReady: true,
      },
    }))
  );

  if (ioInstance) {
    for (const notif of created) {
      ioInstance.to(`user:${notif.recipient.toString()}`).emit('notification:new', notif);
    }
  }

  return created;
}
