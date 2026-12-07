import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS, CITIES } from '../utils/constants';
import { ErrorAlert } from '../components/StateFeedback';

export default function UserRegistrationPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState('patient');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    bloodGroup: '',
    city: 'New Delhi',
    area: '',
    address: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    hospitalName: '',
    registrationNumber: '',
    hospitalType: 'private',
    emergencyDeskPhone: '',
    hasBloodBank: true,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        role,
        name: form.name,
        email: form.email,
        password: form.password,
        phone: form.phone,
        city: form.city,
        area: form.area,
        address: form.address,
      };
      if (role === 'patient') {
        if (form.bloodGroup) payload.bloodGroup = form.bloodGroup;
        payload.emergencyContactName = form.emergencyContactName;
        payload.emergencyContactPhone = form.emergencyContactPhone;
      } else {
        payload.hospitalName = form.hospitalName;
        payload.registrationNumber = form.registrationNumber;
        payload.hospitalType = form.hospitalType;
        payload.emergencyDeskPhone = form.emergencyDeskPhone || form.phone;
        payload.hasBloodBank = form.hasBloodBank;
      }

      await register(payload);
      navigate(role === 'hospital' ? '/hospital/dashboard' : '/patient/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-extrabold text-ink">Create Account</h1>
          <p className="mt-1 text-sm text-slate-600">
            Register as a Patient / Requester or a Hospital Blood Bank.
          </p>
        </div>
        <Link to="/register/donor" className="text-sm font-semibold text-crimson hover:underline">
          Want to donate blood instead? Register as Donor →
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setRole('patient')}
          className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
            role === 'patient'
              ? 'border-crimson bg-crimson-light/60 text-ink shadow-sm'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <UserCheck className={`h-5 w-5 ${role === 'patient' ? 'text-crimson' : 'text-slate-400'}`} />
          <div>
            <p className="text-sm font-bold">Patient / Requester</p>
            <p className="text-xs text-slate-500">Request blood & track donor responses</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setRole('hospital')}
          className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
            role === 'hospital'
              ? 'border-crimson bg-crimson-light/60 text-ink shadow-sm'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Building2 className={`h-5 w-5 ${role === 'hospital' ? 'text-crimson' : 'text-slate-400'}`} />
          <div>
            <p className="text-sm font-bold">Hospital / Blood Bank</p>
            <p className="text-xs text-slate-500">Manage institutional requests & units</p>
          </div>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-5">
        <ErrorAlert message={error} onDismiss={() => setError('')} />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">
              {role === 'hospital' ? 'Coordinator Name *' : 'Full Name *'}
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={role === 'hospital' ? 'Dr. S. Kapoor' : 'Rohan Verma'}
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
          <div>
            <label className="label-text">Password (min 8 chars) *</label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Primary Phone *</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        {role === 'patient' ? (
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="label-text">Blood Group (Optional)</label>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="input-field"
              >
                <option value="">Select if known</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Emergency Contact Name</label>
              <input
                type="text"
                value={form.emergencyContactName}
                onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Emergency Contact Phone</label>
              <input
                type="tel"
                value={form.emergencyContactPhone}
                onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
        ) : (
          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Official Hospital Name *</label>
              <input
                type="text"
                required
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">License / Registration Number *</label>
              <input
                type="text"
                required
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="e.g., DL-MED-2026-1024"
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
              <label className="label-text">24/7 Emergency Desk Phone</label>
              <input
                type="tel"
                value={form.emergencyDeskPhone}
                onChange={(e) => setForm({ ...form, emergencyDeskPhone: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
        )}

        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
          <div>
            <label className="label-text">City *</label>
            <input
              type="text"
              list="reg-city-list"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="input-field"
            />
            <datalist id="reg-city-list">
              {CITIES.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </div>
          <div>
            <label className="label-text">
              {role === 'hospital' ? 'Hospital Street Address *' : 'Address / Area'}
            </label>
            <input
              type="text"
              required={role === 'hospital'}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="input-field"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-crimson hover:underline">
              Sign in
            </Link>
          </p>
          <button type="submit" disabled={submitting} className="btn-primary px-6">
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </div>
      </form>
    </div>
  );
}
