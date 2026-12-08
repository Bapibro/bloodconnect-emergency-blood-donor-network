import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Inbox, LifeBuoy, Mail, PhoneCall, RotateCcw, Send } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from '../components/StateFeedback';

export default function SupportPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    category: 'general',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState(null);

  const [tickets, setTickets] = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [updatingId, setUpdatingId] = useState('');

  const loadTickets = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingTickets(true);
    try {
      const { data } = await api.get('/support');
      setTickets(data.tickets || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingTickets(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleTicketStatus = async (ticketId, nextStatus) => {
    setUpdatingId(ticketId);
    setError('');
    try {
      const { data } = await api.patch(`/support/${ticketId}`, { status: nextStatus });
      setTickets((prev) => prev.map((t) => (t._id === ticketId ? data.ticket : t)));
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingId('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/support', form);
      setSubmittedTicket(data.ticket);
      setForm((prev) => ({ ...prev, subject: '', message: '' }));
      if (isAdmin) {
        setTickets((prev) => [data.ticket, ...prev]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const visibleTickets =
    statusFilter === 'all' ? tickets : tickets.filter((t) => t.status === statusFilter);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-crimson">
          <LifeBuoy className="h-3.5 w-3.5" />
          Help & Safety Desk
        </span>
        <h1 className="mt-1 font-display text-3xl font-extrabold text-ink">
          Contact & Support
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Need assistance with hospital verification, reporting an account concern, or coordinating
          an urgent issue? Reach out to the BloodConnect coordination team.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <div className="card">
            <div className="flex items-center gap-2 text-crimson">
              <PhoneCall className="h-4 w-4" />
              <h2 className="text-sm font-bold text-ink">Medical Emergency Reminder</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              For life-threatening medical emergencies, contact your local ambulance/emergency
              services and hospital trauma desk immediately alongside creating a BloodConnect
              request.
            </p>
          </div>

          <div className="card">
            <div className="flex items-center gap-2 text-crimson">
              <Mail className="h-4 w-4" />
              <h2 className="text-sm font-bold text-ink">Hospital Verification</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              Hospitals registering with a valid state/national blood bank license number are
              reviewed by an administrator to enable the Verified Hospital badge.
            </p>
          </div>
        </div>

        <div className="lg:col-span-8">
          <form onSubmit={handleSubmit} className="card space-y-4">
            <ErrorAlert message={error} onDismiss={() => setError('')} />

            {submittedTicket && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <strong>Ticket Recorded (#{submittedTicket._id.slice(-6)}):</strong> Thank you for
                reaching out. Our team has logged your inquiry under “{submittedTicket.subject}”.
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Your Name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-text">Email Address *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-text">Topic Category</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  <option value="general">General Question</option>
                  <option value="emergency_help">Emergency Request Assistance</option>
                  <option value="hospital_verification">Hospital Verification</option>
                  <option value="privacy_report">Privacy or Safety Report</option>
                  <option value="account_issue">Account Access Issue</option>
                </select>
              </div>
              <div>
                <label className="label-text">Subject *</label>
                <input
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="input-field"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Message *</label>
              <textarea
                rows={4}
                required
                minLength={10}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Describe how we can assist..."
                className="input-field"
              />
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting} className="btn-primary">
                <Send className="h-4 w-4" />
                {submitting ? 'Submitting...' : 'Submit Support Request'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {isAdmin && (
        <section className="card mt-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                <Inbox className="h-4 w-4 text-crimson" />
                Admin Support Inbox
              </h2>
              <p className="text-xs text-slate-500">
                Review user inquiries, safety reports, and hospital verification escalations.
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {['all', 'open', 'resolved'].map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setStatusFilter(filter)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    statusFilter === filter
                      ? 'bg-crimson text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          {loadingTickets ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading support tickets...</p>
          ) : visibleTickets.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              No support tickets match the selected filter.
            </p>
          ) : (
            <div className="space-y-3">
              {visibleTickets.map((ticket) => (
                <div
                  key={ticket._id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-start"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          ticket.status === 'resolved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {ticket.status}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                        {ticket.category.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-400">
                        #{ticket._id.slice(-6)} · {new Date(ticket.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-ink">{ticket.subject}</h3>
                    <p className="text-xs text-slate-600">
                      From <span className="font-semibold text-ink">{ticket.name}</span> ({ticket.email})
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{ticket.message}</p>
                  </div>

                  <div className="shrink-0">
                    {ticket.status === 'open' ? (
                      <button
                        type="button"
                        disabled={updatingId === ticket._id}
                        onClick={() => handleTicketStatus(ticket._id, 'resolved')}
                        className="btn-primary py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {updatingId === ticket._id ? 'Updating...' : 'Mark Resolved'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={updatingId === ticket._id}
                        onClick={() => handleTicketStatus(ticket._id, 'open')}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {updatingId === ticket._id ? 'Updating...' : 'Reopen'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
