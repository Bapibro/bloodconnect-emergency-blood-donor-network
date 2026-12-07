import { useEffect, useState } from 'react';
import { Building2, Save, ShieldCheck } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { CITIES } from '../utils/constants';
import { ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function HospitalProfilePage() {
  const { refreshSession } = useAuth();
  const [hospital, setHospital] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    hospitalName: '',
    hospitalType: 'private',
    contactEmail: '',
    contactPhone: '',
    emergencyDeskPhone: '',
    hasBloodBank: true,
    address: '',
    area: '',
    city: '',
    state: '',
  });

  useEffect(() => {
    api
      .get('/hospitals/me/profile')
      .then(({ data }) => {
        const h = data.hospital;
        setHospital(h);
        setForm({
          hospitalName: h.hospitalName || '',
          hospitalType: h.hospitalType || 'private',
          contactEmail: h.contactEmail || '',
          contactPhone: h.contactPhone || '',
          emergencyDeskPhone: h.emergencyDeskPhone || '',
          hasBloodBank: h.hasBloodBank ?? true,
          address: h.location?.address || '',
          area: h.location?.area || '',
          city: h.location?.city || '',
          state: h.location?.state || '',
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const { data } = await api.put('/hospitals/me/profile', {
        hospitalName: form.hospitalName,
        hospitalType: form.hospitalType,
        contactEmail: form.contactEmail,
        contactPhone: form.contactPhone,
        emergencyDeskPhone: form.emergencyDeskPhone,
        hasBloodBank: form.hasBloodBank,
        location: {
          address: form.address,
          area: form.area,
          city: form.city,
          state: form.state,
        },
      });
      setHospital(data.hospital);
      await refreshSession();
      setSuccess('Hospital profile updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <LoadingState label="Loading hospital profile..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-crimson">
            <Building2 className="h-3.5 w-3.5" />
            Institutional Profile
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            {hospital?.hospitalName}
          </h1>
          <p className="text-xs text-slate-500">
            Registration Number: <strong>{hospital?.registrationNumber}</strong>
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
            hospital?.verificationStatus === 'verified'
              ? 'border border-emerald-200 bg-emerald-50 text-emerald-clinical'
              : 'border border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          Status: {hospital?.verificationStatus}
        </span>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="card space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Hospital Name *</label>
            <input
              type="text"
              required
              value={form.hospitalName}
              onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Facility Type</label>
            <select
              value={form.hospitalType}
              onChange={(e) => setForm({ ...form, hospitalType: e.target.value })}
              className="input-field"
            >
              <option value="private">Private Hospital</option>
              <option value="government">Government Hospital</option>
              <option value="blood_bank">Licensed Blood Bank</option>
              <option value="clinic">Specialty Clinic</option>
            </select>
          </div>
          <div>
            <label className="label-text">Primary Phone *</label>
            <input
              type="tel"
              required
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">24/7 Emergency Desk Phone</label>
            <input
              type="tel"
              value={form.emergencyDeskPhone}
              onChange={(e) => setForm({ ...form, emergencyDeskPhone: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Official Contact Email</label>
            <input
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.hasBloodBank}
                onChange={(e) => setForm({ ...form, hasBloodBank: e.target.checked })}
              />
              In-house Licensed Blood Storage / Bank Available
            </label>
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <label className="label-text">City *</label>
            <input
              type="text"
              list="hosp-cities"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="input-field"
            />
            <datalist id="hosp-cities">
              {CITIES.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label-text">Area / Locality</label>
            <input
              type="text"
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Full Street Address *</label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Hospital Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
