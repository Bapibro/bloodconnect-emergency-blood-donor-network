import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Mail, Smartphone } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function NotificationCenterPage() {
  const { setUnreadCount, socket } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterUnread, setFilterUnread] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!socket) return;
    const onNew = () => loadNotifications();
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, loadNotifications]);

  const markOneRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
    } catch (err) {
      setError(err.message);
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      await loadNotifications();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <LoadingState label="Loading notifications..." />
      </div>
    );
  }

  const displayed = filterUnread ? notifications.filter((n) => !n.isRead) : notifications;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-crimson">
            Real-Time Alerts
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Notification Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterUnread((v) => !v)}
            className={`btn-secondary py-2 text-xs ${filterUnread ? 'border-crimson text-crimson' : ''}`}
          >
            {filterUnread ? 'Showing Unread Only' : 'Filter Unread'}
          </button>
          <button type="button" onClick={markAllRead} className="btn-primary py-2 text-xs">
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {!displayed.length ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description="Emergency request alerts, donor responses, and status updates appear here in real time."
        />
      ) : (
        <div className="space-y-3">
          {displayed.map((n) => (
            <div
              key={n._id}
              className={`card flex flex-col justify-between gap-3 sm:flex-row sm:items-center ${
                !n.isRead ? 'border-red-200 bg-crimson-light/25' : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-crimson" />}
                  <h3 className="text-sm font-bold text-ink">{n.title}</h3>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                    {n.type.replace('_', ' ')}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.message}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                  <span>{formatDateTime(n.createdAt)}</span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    Email: {n.channels?.emailSent ? 'Sent' : 'In-App'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Smartphone className="h-3 w-3" />
                    SMS/Push Hook Ready
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {n.relatedRequest?._id && (
                  <Link
                    to={`/requests/${n.relatedRequest._id}`}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Open Request
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markOneRead(n._id)}
                    className="text-xs font-semibold text-crimson hover:underline"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
