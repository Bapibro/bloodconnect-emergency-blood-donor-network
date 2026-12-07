import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';

const router = express.Router();

router.get('/', authenticate, async (req, res, next) => {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .populate('relatedRequest', 'patientName bloodGroup status urgencyLevel hospitalName')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const unreadCount = notifications.filter((n) => !n.isRead).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

async function markReadHandler(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipient: req.user._id },
      { isRead: true, readAt: new Date() },
      { new: true }
    );
    if (!notif) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    res.json({ notification: notif });
  } catch (err) {
    next(err);
  }
}

router.patch('/:id/read', authenticate, markReadHandler);
router.put('/:id/read', authenticate, markReadHandler);

router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

export default router;
