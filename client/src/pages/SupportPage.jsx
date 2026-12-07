import { useState } from 'react';
import { LifeBuoy, Mail, PhoneCall, Send } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from '../components/StateFeedback';

export default function SupportPage() {
  const { user } = useAuth();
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/support', form);
      setSubmittedTicket(data.ticket);
      setForm((prev) => ({ ...prev, subject: '', message: '' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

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
    </div>
  );
}
