import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, Building2, CheckCircle2, ShieldCheck, Users } from 'lucide-react';
import api from '../api/client';
import { formatDateTime } from '../utils/constants';
import { ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [pendingHospitals, setPendingHospitals] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [anaRes, hospRes, logRes] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/hospitals?status=pending'),
        api.get('/admin/logs'),
      ]);
      setAnalytics(anaRes.data);
      setPendingHospitals(hospRes.data.hospitals || []);
      setLogs(logRes.data.logs || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyHospital = async (hospitalId, verificationStatus) => {
    try {
      await api.patch(`/admin/hospitals/${hospitalId}/verify`, { verificationStatus });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <LoadingState label="Loading platform analytics..." />
      </div>
    );
  }

  const totals = analytics?.totals || {};

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-crimson">
            <ShieldCheck className="h-3.5 w-3.5" />
            Administrator Control Center
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Platform Analytics & Governance
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/support" className="btn-secondary">
            Support Inbox
          </Link>
          <Link to="/admin/users" className="btn-secondary">
            <Users className="h-4 w-4" />
            User Management
          </Link>
          <Link to="/admin/requests" className="btn-primary">
            <Activity className="h-4 w-4" />
            Request Management
          </Link>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Registered Donors</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {totals.totalDonors || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totals.availableDonors || 0} available • {totals.verifiedDonors || 0} verified
          </p>
        </div>

        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Registered Hospitals</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {totals.totalHospitals || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totals.verifiedHospitals || 0} verified • {totals.pendingHospitals || 0} pending
          </p>
        </div>

        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Blood Requests</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-crimson">
            {totals.activeRequests || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totals.criticalRequests || 0} critical priority
          </p>
        </div>

        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Fulfilled Requests</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-emerald-clinical">
            {totals.fulfilledRequests || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {totals.flaggedAccounts || 0} flagged/suspended user(s)
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="text-base font-bold text-ink">Donor Blood Group Distribution</h2>
          <p className="mt-1 text-xs text-slate-500">Registered donors by ABO & Rh group</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.bloodGroupDistribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="bloodGroup" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="donors" name="Registered Donors" fill="#D62839" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="text-base font-bold text-ink">Monthly Donation & Request Activity</h2>
          <p className="mt-1 text-xs text-slate-500">6-month trend of recorded units vs. requests</p>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics?.monthlyActivity || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="donations"
                  name="Units Donated"
                  stroke="#16A36A"
                  strokeWidth={2.5}
                />
                <Line
                  type="monotone"
                  dataKey="requests"
                  name="Requests Created"
                  stroke="#D62839"
                  strokeWidth={2.5}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Pending Hospital Verifications & Audit Logs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Building2 className="h-4 w-4 text-crimson" />
              Pending Hospital Verifications ({pendingHospitals.length})
            </h2>
            <Link to="/admin/users" className="text-xs font-semibold text-crimson hover:underline">
              All Hospitals →
            </Link>
          </div>

          {!pendingHospitals.length ? (
            <p className="mt-4 text-xs text-slate-500">No pending hospital approvals.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {pendingHospitals.map((h) => (
                <div
                  key={h._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-ink">{h.hospitalName}</p>
                    <p className="text-slate-500">
                      Reg: {h.registrationNumber} • {h.location?.city}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleVerifyHospital(h._id, 'verified')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-clinical px-3 py-1.5 font-semibold text-white hover:opacity-90"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Verify
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyHospital(h._id, 'rejected')}
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="text-base font-bold text-ink">Recent Administrator Activity Logs</h2>
          {!logs.length ? (
            <p className="mt-4 text-xs text-slate-500">No audit log events recorded yet.</p>
          ) : (
            <div className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {logs.slice(0, 12).map((log) => (
                <div
                  key={log._id}
                  className="rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-crimson">{log.action}</span>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700">{log.details}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Actor: {log.actor?.name || 'System'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
