import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Lock, Save } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BLOOD_GROUPS, CITIES } from '../utils/constants';
import { ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function UserProfilePage() {
  const { user, refreshSession } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    name: '',
    phone: '',
    age: '25',
    weightKg: '65',
    bloodGroup: 'O+',
    availabilityStatus: 'available',
    city: '',
    area: '',
    address: '',
    state: '',
    medicalNotes: '',
    allowPhone: true,
    allowEmail: true,
    allowInApp: true,
    emergencyContactName: '',
    emergencyContactPhone: '',
  });

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        if (user?.role === 'donor') {
          const { data } = await api.get('/donors/me/profile');
          const p = data.profile;
          setForm((prev) => ({
            ...prev,
            name: data.user.name,
            phone: data.user.phone,
            age: String(p.age || 25),
            weightKg: String(p.weightKg || 60),
            bloodGroup: p.bloodGroup || 'O+',
            availabilityStatus: p.availabilityStatus || 'available',
            city: p.location?.city || '',
            area: p.location?.area || '',
            address: p.location?.address || '',
            state: p.location?.state || '',
            medicalNotes: p.medicalNotes || '',
            allowPhone: p.contactPreferences?.allowPhone ?? true,
            allowEmail: p.contactPreferences?.allowEmail ?? true,
            allowInApp: p.contactPreferences?.allowInApp ?? true,
          }));
        } else if (user?.role === 'patient') {
          const { data } = await api.get('/patients/me/profile');
          const p = data.profile;
          setForm((prev) => ({
            ...prev,
            name: data.user.name,
            phone: data.user.phone,
            bloodGroup: p.bloodGroup || '',
            city: p.location?.city || '',
            area: p.location?.area || '',
            address: p.location?.address || '',
            state: p.location?.state || '',
            emergencyContactName: p.emergencyContactName || '',
            emergencyContactPhone: p.emergencyContactPhone || '',
          }));
        } else if (user) {
          setForm((prev) => ({ ...prev, name: user.name, phone: user.phone }));
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      if (user.role === 'donor') {
        await api.put('/donors/me/profile', {
          name: form.name,
          phone: form.phone,
          age: Number(form.age),
          weightKg: Number(form.weightKg),
          bloodGroup: form.bloodGroup,
          availabilityStatus: form.availabilityStatus,
          medicalNotes: form.medicalNotes,
          contactPreferences: {
            allowPhone: form.allowPhone,
            allowEmail: form.allowEmail,
            allowInApp: form.allowInApp,
          },
          location: {
            city: form.city,
            area: form.area,
            address: form.address,
            state: form.state,
          },
        });
      } else if (user.role === 'patient') {
        await api.put('/patients/me/profile', {
          name: form.name,
          phone: form.phone,
          bloodGroup: form.bloodGroup,
          emergencyContactName: form.emergencyContactName,
          emergencyContactPhone: form.emergencyContactPhone,
          location: {
            city: form.city,
            area: form.area,
            address: form.address,
            state: form.state,
          },
        });
      }
      await refreshSession();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      await api.put('/auth/password', pwForm);
      setPwForm({ currentPassword: '', newPassword: '' });
      setSuccess('Password changed successfully.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10">
        <LoadingState label="Loading profile..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-crimson">Account</span>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
          User Profile & Preferences
        </h1>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {success}
        </div>
      )}

      {user?.role === 'hospital' && (
        <div className="card flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 text-crimson" />
            <div>
              <h2 className="text-base font-bold text-ink">Hospital Institutional Profile</h2>
              <p className="mt-1 text-xs text-slate-600">
                Hospital details, emergency desk contacts, and facility address are managed on your
                dedicated Hospital Profile page.
              </p>
            </div>
          </div>
          <Link to="/hospital/profile" className="btn-primary text-xs">
            Open Hospital Profile
          </Link>
        </div>
      )}

      {(user?.role === 'donor' || user?.role === 'patient') && (
        <form onSubmit={handleSaveProfile} className="card space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Full Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Phone Number</label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          {user?.role === 'donor' && (
            <>
              <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
                <div>
                  <label className="label-text">Blood Group</label>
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
                  <label className="label-text">Age</label>
                  <input
                    type="number"
                    min={18}
                    max={65}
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
                  <label className="label-text">Availability</label>
                  <select
                    value={form.availabilityStatus}
                    onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}
                    className="input-field"
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="cooldown">Cooldown</option>
                  </select>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4">
                <p className="label-text">Contact Preferences</p>
                <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.allowInApp}
                      onChange={(e) => setForm({ ...form, allowInApp: e.target.checked })}
                    />
                    In-App Alerts
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.allowPhone}
                      onChange={(e) => setForm({ ...form, allowPhone: e.target.checked })}
                    />
                    Allow Phone Sharing (with Consent)
                  </label>
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.allowEmail}
                      onChange={(e) => setForm({ ...form, allowEmail: e.target.checked })}
                    />
                    Allow Email Notifications
                  </label>
                </div>
              </div>
            </>
          )}

          {user?.role === 'patient' && (
            <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div>
                <label className="label-text">Blood Group</label>
                <select
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  className="input-field"
                >
                  <option value="">Not specified</option>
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
          )}

          <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="label-text">City</label>
              <input
                type="text"
                list="prof-cities"
                required={user?.role === 'donor'}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-field"
              />
              <datalist id="prof-cities">
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-text">Area</label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Private Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </div>
        </form>
      )}

      {/* Password Security */}
      <form onSubmit={handlePasswordChange} className="card space-y-4">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-crimson" />
          <h2 className="text-base font-bold text-ink">Update Account Password</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text">Current Password</label>
            <input
              type="password"
              required
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="input-field"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-secondary">
            Change Password
          </button>
        </div>
      </form>
    </div>
  );
}
