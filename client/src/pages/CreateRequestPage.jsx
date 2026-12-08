import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin, Siren, Sparkles } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS, CITIES, COMPONENT_OPTIONS } from '../utils/constants';
import { ErrorAlert, MedicalDisclaimerBanner } from '../components/StateFeedback';

export default function CreateRequestPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const defaultTomorrow = new Date(Date.now() + 24 * 3600000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    patientName: '',
    bloodGroup: searchParams.get('bloodGroup') || 'A+',
    componentType: 'rbc',
    unitsRequired: '1',
    hospitalName: profile?.hospitalName || '',
    hospitalAddress: profile?.location?.address || '',
    city: searchParams.get('city') || profile?.location?.city || 'Nagpur',
    lat: '',
    lng: '',
    requiredByDate: defaultTomorrow,
    urgencyLevel: 'urgent',
    contactName: user?.name || '',
    contactPhone: profile?.emergencyDeskPhone || user?.phone || '',
    additionalInstructions: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [aiReview, setAiReview] = useState(null);
  const [checkingAi, setCheckingAi] = useState(false);

  const handleAiReview = async () => {
    setCheckingAi(true);
    setError('');
    try {
      const { data } = await api.post('/ai/analyze-request', { draft: form });
      setAiReview(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckingAi(false);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
        }));
      },
      () => setError('Could not access GPS coordinates.')
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        unitsRequired: Number(form.unitsRequired),
        lat: form.lat ? Number(form.lat) : undefined,
        lng: form.lng ? Number(form.lng) : undefined,
      };
      const { data } = await api.post('/requests', payload);
      navigate(`/requests/${data.request._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (user?.role === 'donor') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="card text-center">
          <h1 className="text-xl font-bold text-ink">Requester / Hospital Account Required</h1>
          <p className="mt-2 text-sm text-slate-600">
            You are signed in as a Blood Donor. Emergency blood requests are created by Patient /
            Requester or Hospital accounts so donor history and requests remain separated.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson-light px-3 py-1 text-xs font-semibold text-crimson">
          <Siren className="h-3.5 w-3.5" />
          Emergency Broadcast
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-ink">
          Create Emergency Blood Request
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Compatible nearby donors will be matched immediately based on component rules and
          notified in-app.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Patient Name / Case Label *</label>
            <input
              type="text"
              required
              value={form.patientName}
              onChange={(e) => setForm({ ...form, patientName: e.target.value })}
              placeholder="e.g., Suresh Verma or ICU Bed 4"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Urgency Level *</label>
            <select
              value={form.urgencyLevel}
              onChange={(e) => setForm({ ...form, urgencyLevel: e.target.value })}
              className="input-field"
            >
              <option value="critical">Critical (Immediate / Life-Threatening)</option>
              <option value="urgent">Urgent (Within 24 Hours)</option>
              <option value="standard">Standard (Scheduled Procedure)</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="label-text">Blood Group *</label>
            <select
              value={form.bloodGroup}
              onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              className="input-field"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="label-text">Blood Component *</label>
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
            <label className="label-text">Units Needed *</label>
            <input
              type="number"
              min={1}
              max={20}
              required
              value={form.unitsRequired}
              onChange={(e) => setForm({ ...form, unitsRequired: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Hospital & Location</h2>
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" />
              Attach Current GPS
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Hospital Name *</label>
              <input
                type="text"
                required
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                placeholder="e.g., GMCH Nagpur or AIIMS Nagpur"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">City *</label>
              <input
                type="text"
                list="req-cities"
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-field"
              />
              <datalist id="req-cities">
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
            </div>
            <div className="sm:col-span-2">
              <label className="label-text">Hospital Address *</label>
              <input
                type="text"
                required
                value={form.hospitalAddress}
                onChange={(e) => setForm({ ...form, hospitalAddress: e.target.value })}
                placeholder="Street, wing, or blood bank gate"
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div>
            <label className="label-text">Required By Date *</label>
            <input
              type="date"
              required
              value={form.requiredByDate}
              onChange={(e) => setForm({ ...form, requiredByDate: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Contact Person *</label>
            <input
              type="text"
              required
              value={form.contactName}
              onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Coordinator Phone *</label>
            <input
              type="tel"
              required
              value={form.contactPhone}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div>
          <label className="label-text">Additional Medical / Gate Instructions</label>
          <textarea
            rows={3}
            value={form.additionalInstructions}
            onChange={(e) => setForm({ ...form, additionalInstructions: e.target.value })}
            placeholder="e.g., Report to Blood Bank Desk 2 with ID card and request reference."
            className="input-field"
          />
        </div>

        <MedicalDisclaimerBanner compact />

        {aiReview && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-ink">
                AI Draft Review — Completeness: {aiReview.completenessScore}%
              </span>
              <span className="rounded-full bg-crimson-light px-2.5 py-0.5 font-bold uppercase text-crimson">
                Suggested Urgency (Human Review): {aiReview.urgencyClassification.suggestedLevel}
              </span>
            </div>
            {aiReview.missingFields.length > 0 && (
              <p className="text-amber-800">
                Missing: {aiReview.missingFields.join(', ')}
              </p>
            )}
            <p className="text-slate-600">{aiReview.urgencyClassification.rationale.join(' ')}</p>
            {aiReview.urgencyClassification.suggestedLevel !== form.urgencyLevel && (
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    urgencyLevel: aiReview.urgencyClassification.suggestedLevel,
                  }))
                }
                className="font-semibold text-crimson hover:underline"
              >
                Apply suggested urgency ({aiReview.urgencyClassification.suggestedLevel})
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={checkingAi}
            onClick={handleAiReview}
            className="btn-secondary"
          >
            <Sparkles className="h-4 w-4 text-crimson" />
            {checkingAi ? 'Reviewing Draft...' : 'AI Draft Check & Urgency Review'}
          </button>
          <div className="flex gap-3">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary px-6">
              {submitting ? 'Matching & Publishing...' : 'Publish Emergency Request'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
