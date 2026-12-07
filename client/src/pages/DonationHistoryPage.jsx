import { useCallback, useEffect, useState } from 'react';
import { Award, PlusCircle, ShieldCheck } from 'lucide-react';
import api from '../api/client';
import { COMPONENT_LABEL_MAP, COMPONENT_OPTIONS, formatDate } from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function DonationHistoryPage() {
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [form, setForm] = useState({
    hospitalName: '',
    city: '',
    componentType: 'rbc',
    unitsDonated: '1',
    donationDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const { data } = await api.get('/donations/me');
      setDonations(data.donations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleLogDonation = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/donations/me', {
        ...form,
        unitsDonated: Number(form.unitsDonated),
      });
      setShowAdd(false);
      setForm({
        hospitalName: '',
        city: '',
        componentType: 'rbc',
        unitsDonated: '1',
        donationDate: new Date().toISOString().slice(0, 10),
        notes: '',
      });
      await loadHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <LoadingState label="Loading donation history..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-crimson">
            Donor Record
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Donation History
          </h1>
        </div>
        <button type="button" onClick={() => setShowAdd((v) => !v)} className="btn-primary">
          <PlusCircle className="h-4 w-4" />
          Log External Donation
        </button>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {showAdd && (
        <form onSubmit={handleLogDonation} className="card space-y-4">
          <h2 className="text-base font-bold text-ink">Record Past / External Blood Bank Donation</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Hospital / Blood Bank Name *</label>
              <input
                type="text"
                required
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">City *</label>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Component</label>
              <select
                value={form.componentType}
                onChange={(e) => setForm({ ...form, componentType: e.target.value })}
                className="input-field"
              >
                {COMPONENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Donation Date *</label>
              <input
                type="date"
                required
                value={form.donationDate}
                onChange={(e) => setForm({ ...form, donationDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : 'Save Donation Record'}
            </button>
          </div>
        </form>
      )}

      {!donations.length ? (
        <EmptyState
          icon={Award}
          title="No donations recorded yet"
          description="Your completed BloodConnect donations and self-logged external blood bank donations will appear here."
        />
      ) : (
        <div className="card overflow-hidden p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Facility & City</th>
                <th className="px-6 py-3">Blood & Component</th>
                <th className="px-6 py-3">Units</th>
                <th className="px-6 py-3">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {donations.map((d) => (
                <tr key={d._id}>
                  <td className="px-6 py-4 text-xs font-medium text-ink">
                    {formatDate(d.donationDate)}
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-semibold text-ink">{d.hospitalName}</p>
                    <p className="text-xs text-slate-500">{d.city}</p>
                  </td>
                  <td className="px-6 py-4 text-xs">
                    <span className="rounded bg-crimson-light px-2 py-0.5 font-bold text-crimson">
                      {d.bloodGroup}
                    </span>{' '}
                    <span className="text-slate-600">{COMPONENT_LABEL_MAP[d.componentType]}</span>
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold text-ink">{d.unitsDonated}</td>
                  <td className="px-6 py-4 text-xs">
                    {d.verifiedByHospital ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-clinical">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Hospital Verified
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                        Self-Logged
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
