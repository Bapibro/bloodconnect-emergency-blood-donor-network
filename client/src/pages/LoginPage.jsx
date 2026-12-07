import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, LogIn } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorAlert } from '../components/StateFeedback';

const DEMO_ACCOUNTS = [
  { role: 'Donor (O-)', email: 'donor@bloodconnect.demo' },
  { role: 'Patient', email: 'patient@bloodconnect.demo' },
  { role: 'Hospital (Verified)', email: 'hospital@bloodconnect.demo' },
  { role: 'Administrator', email: 'admin@bloodconnect.demo' },
];

export default function LoginPage() {
  const { login, getDashboardPath } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [demoEnabled, setDemoEnabled] = useState(false);

  useEffect(() => {
    api
      .get('/health')
      .then(({ data }) => setDemoEnabled(Boolean(data?.demoSeedEnabled)))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await login(email, password);
      const target = location.state?.from || getDashboardPath(data.user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="card p-7 shadow-elevated">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-light text-crimson">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-ink">Sign In</h1>
            <p className="text-xs text-slate-500">Access your BloodConnect role workspace</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <ErrorAlert message={error} onDismiss={() => setError('')} />

          <div>
            <label className="label-text">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="input-field"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="label-text">Password</label>
              <Link to="/forgot-password" className="mb-1.5 text-xs font-semibold text-crimson hover:underline">
                Forgot password?
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            <LogIn className="h-4 w-4" />
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-slate-600">
          New to BloodConnect?{' '}
          <Link to="/register/donor" className="font-semibold text-crimson hover:underline">
            Register as Donor
          </Link>{' '}
          or{' '}
          <Link to="/register" className="font-semibold text-crimson hover:underline">
            Patient / Hospital
          </Link>
        </div>

        {demoEnabled && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Development Demo Mode Active (Password: Demo@12345)
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Demo@12345');
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-ink hover:border-crimson hover:text-crimson"
                >
                  {acc.role}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
