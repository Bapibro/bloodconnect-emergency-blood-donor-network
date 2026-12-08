import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Droplet, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS, CITIES } from '../utils/constants';
import { ErrorAlert, MedicalDisclaimerBanner } from '../components/StateFeedback';

export default function DonorRegistrationPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    age: '24',
    weightKg: '62',
    bloodGroup: 'O+',
    city: 'Nagpur',
    area: '',
    address: '',
    state: 'Maharashtra',
    lat: '',
    lng: '',
    lastDonationDate: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleCityChange = (cityName) => {
    const matched = CITIES.find((c) => c.name === cityName);
    setForm((prev) => ({
      ...prev,
      city: cityName,
      lat: matched ? String(matched.lat) : prev.lat,
      lng: matched ? String(matched.lng) : prev.lng,
    }));
  };

  const handleUseBrowserLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
        }));
      },
      () => {
        setError('Unable to retrieve GPS coordinates. You can select your city manually.');
      }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register({
        role: 'donor',
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
        age: Number(form.age),
        weightKg: Number(form.weightKg),
        bloodGroup: form.bloodGroup,
        city: form.city,
        area: form.area,
        address: form.address,
        state: form.state,
        lat: form.lat ? Number(form.lat) : undefined,
        lng: form.lng ? Number(form.lng) : undefined,
        lastDonationDate: form.lastDonationDate || null,
      });
      navigate('/donor/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson-light px-3 py-1 text-xs font-semibold text-crimson">
          <Droplet className="h-3.5 w-3.5" />
          Voluntary Blood Donor Onboarding
        </span>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-ink">
          Register as a Blood Donor
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Your contact details remain private and are only shared when you explicitly accept an
          emergency request with consent.
        </p>
      </div>

      <div className="mb-6">
        <MedicalDisclaimerBanner compact />
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Full Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Aarav Mehta"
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
              placeholder="you@example.com"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Create a strong password"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Phone Number *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+91-98111-00000"
              className="input-field"
            />
          </div>
        </div>

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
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
          <div>
            <label className="label-text">Age (18–65) *</label>
            <input
              type="number"
              min={18}
              max={65}
              required
              value={form.age}
              onChange={(e) => setForm({ ...form, age: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Weight (kg)</label>
            <input
              type="number"
              min={40}
              max={250}
              value={form.weightKg}
              onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Last Donation Date</label>
            <input
              type="date"
              value={form.lastDonationDate}
              onChange={(e) => setForm({ ...form, lastDonationDate: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-ink">Location for Nearby Matching</h2>
            <button
              type="button"
              onClick={handleUseBrowserLocation}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson hover:underline"
            >
              <MapPin className="h-3.5 w-3.5" />
              Use Current GPS
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">City *</label>
              <input
                type="text"
                list="city-suggestions"
                required
                value={form.city}
                onChange={(e) => handleCityChange(e.target.value)}
                className="input-field"
              />
              <datalist id="city-suggestions">
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-text">Area / Neighborhood</label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                placeholder="e.g., Sitabuldi, Dharampeth"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="e.g., Maharashtra"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Street Address (Private)</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Never displayed publicly"
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-crimson hover:underline">
              Sign in here
            </Link>
          </p>
          <button type="submit" disabled={submitting} className="btn-primary px-6">
            {submitting ? 'Creating Donor Account...' : 'Complete Donor Registration'}
          </button>
        </div>
      </form>
    </div>
  );
}
