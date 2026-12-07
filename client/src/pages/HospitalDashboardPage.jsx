import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, PlusCircle, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import api from '../api/client';
import { COMPONENT_LABEL_MAP, STATUS_STYLES, URGENCY_STYLES, formatDate } from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function HospitalDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/hospitals/me/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleStatusUpdate = async (id, status) => {
    try {
      await api.patch(`/requests/${id}/status`, { status });
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <LoadingState label="Loading hospital console..." />
      </div>
    );
  }

  const hospital = data?.hospital;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-crimson">
              Hospital Blood Bank Console
            </span>
            {hospital?.verificationStatus === 'verified' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-clinical border border-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Facility
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                <ShieldAlert className="h-3.5 w-3.5" />
                Verification: {hospital?.verificationStatus}
              </span>
            )}
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            {hospital?.hospitalName}
          </h1>
          <p className="text-xs text-slate-500">
            Reg. No: {hospital?.registrationNumber} • {hospital?.location?.city}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link to="/hospital/profile" className="btn-secondary">
            <Building2 className="h-4 w-4" />
            Hospital Profile
          </Link>
          <Link to="/donors" className="btn-secondary">
            <Search className="h-4 w-4" />
            Find Donors
          </Link>
          <Link to="/requests/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Create Request
          </Link>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {hospital?.verificationStatus === 'pending' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          Your hospital registration is awaiting administrator verification. You can prepare
          requests and manage your profile; verified status adds the institutional badge to all
          alerts.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Requests</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {data?.stats?.activeCount || 0}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Critical Priority</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-crimson">
            {data?.stats?.criticalCount || 0}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Donor Acceptances</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-amber-clinical">
            {data?.stats?.totalAcceptedResponses || 0}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Fulfilled Cases</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-emerald-clinical">
            {data?.stats?.fulfilledCount || 0}
          </p>
        </div>
      </div>

      <div className="card overflow-hidden p-0">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-bold text-ink">Hospital Request Monitor & History</h2>
        </div>

        {!data?.requests?.length ? (
          <div className="p-6">
            <EmptyState
              title="No hospital blood requests yet"
              description="Create an institutional blood request for an incoming patient or emergency ward."
              action={
                <Link to="/requests/new" className="btn-primary">
                  Create Blood Request
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Patient / Case</th>
                  <th className="px-6 py-3">Blood & Component</th>
                  <th className="px-6 py-3">Urgency</th>
                  <th className="px-6 py-3">Units</th>
                  <th className="px-6 py-3">Responses</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.requests.map((req) => {
                  const urg = URGENCY_STYLES[req.urgencyLevel] || URGENCY_STYLES.standard;
                  const accepted =
                    req.responses?.filter((r) => r.status === 'accepted' || r.status === 'completed')
                      .length || 0;
                  const active = ['Pending', 'Matching Donors', 'Donor Responded'].includes(
                    req.status
                  );
                  return (
                    <tr key={req._id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-ink">{req.patientName}</p>
                        <p className="text-xs text-slate-500">By {formatDate(req.requiredByDate)}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded bg-crimson-light px-2 py-0.5 text-xs font-bold text-crimson">
                          {req.bloodGroup}
                        </span>
                        <p className="mt-1 text-xs text-slate-500">
                          {COMPONENT_LABEL_MAP[req.componentType]}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${urg.badge}`}>
                          {urg.label}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs font-medium text-ink">
                        {req.unitsFulfilled}/{req.unitsRequired}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {accepted} accepted ({req.notifiedDonorCount || 0} alerted)
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            STATUS_STYLES[req.status] || ''
                          }`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            to={`/requests/${req._id}`}
                            className="text-xs font-semibold text-crimson hover:underline"
                          >
                            Details
                          </Link>
                          {active && (
                            <button
                              type="button"
                              onClick={() => handleStatusUpdate(req._id, 'Fulfilled')}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              Fulfill
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
