import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, CheckCircle2, PlusCircle, Search, Trash2, XCircle } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { COMPONENT_LABEL_MAP, STATUS_STYLES, URGENCY_STYLES, formatDate } from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function PatientDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/patients/me/dashboard');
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

  const handleStatusChange = async (requestId, status) => {
    try {
      await api.patch(`/requests/${requestId}/status`, { status });
      setConfirmCancelId('');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteRequest = async (requestId) => {
    try {
      await api.delete(`/requests/${requestId}`);
      setConfirmDeleteId('');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <LoadingState label="Loading patient dashboard..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-crimson">
            Patient / Requester Workspace
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Hello, {user?.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/donors" className="btn-secondary">
            <Search className="h-4 w-4" />
            Search Donors
          </Link>
          <Link to="/requests/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            New Blood Request
          </Link>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="grid gap-4 sm:grid-cols-4">
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Total Requests</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {data?.stats?.totalRequests || 0}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Requests</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-crimson">
            {data?.stats?.activeCount || 0}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Donor Acceptances</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-amber-clinical">
            {data?.stats?.acceptedResponses || 0}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Fulfilled</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-emerald-clinical">
            {data?.stats?.fulfilledCount || 0}
          </p>
        </div>
      </div>

      <div>
        <h2 className="mb-4 text-lg font-bold text-ink">Your Blood Requests</h2>
        {!data?.requests?.length ? (
          <EmptyState
            icon={Activity}
            title="No blood requests created yet"
            description="Create an emergency blood request to automatically match and notify compatible donors nearby."
            action={
              <Link to="/requests/new" className="btn-primary">
                Create Emergency Request
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {data.requests.map((req) => {
              const urg = URGENCY_STYLES[req.urgencyLevel] || URGENCY_STYLES.standard;
              const acceptedCount =
                req.responses?.filter((r) => r.status === 'accepted' || r.status === 'completed')
                  .length || 0;
              const isActive = ['Pending', 'Matching Donors', 'Donor Responded'].includes(
                req.status
              );

              return (
                <div key={req._id} className="card">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-crimson text-base font-extrabold text-white">
                        {req.bloodGroup}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-ink">{req.patientName}</h3>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${urg.badge}`}>
                            {urg.label}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              STATUS_STYLES[req.status] || ''
                            }`}
                          >
                            {req.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {req.hospitalName}, {req.city} • {COMPONENT_LABEL_MAP[req.componentType]} •{' '}
                          {req.unitsFulfilled}/{req.unitsRequired} unit(s) • Required by{' '}
                          {formatDate(req.requiredByDate)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right text-xs">
                      <p className="font-semibold text-ink">
                        {acceptedCount} donor(s) responded
                      </p>
                      <p className="text-slate-500">{req.notifiedDonorCount || 0} notified</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <Link to={`/requests/${req._id}`} className="btn-primary py-2 text-xs">
                      Track Progress & Responses
                    </Link>
                    {isActive && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(req._id, 'Fulfilled')}
                          className="btn-secondary py-2 text-xs"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-clinical" />
                          Mark Fulfilled
                        </button>
                        {confirmCancelId === req._id ? (
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs">
                            <span className="font-semibold text-amber-900">Cancel request?</span>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(req._id, 'Cancelled')}
                              className="rounded bg-amber-600 px-2 py-0.5 font-semibold text-white hover:bg-amber-700"
                            >
                              Yes
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId('')}
                              className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700"
                            >
                              No
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteId('');
                              setConfirmCancelId(req._id);
                            }}
                            className="btn-danger-outline py-2 text-xs"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel Request
                          </button>
                        )}
                      </>
                    )}
                    {confirmDeleteId === req._id ? (
                      <span className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs">
                        <span className="font-semibold text-red-800">Delete permanently?</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteRequest(req._id)}
                          className="rounded bg-red-600 px-2 py-0.5 font-semibold text-white hover:bg-red-700"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId('')}
                          className="rounded border border-slate-300 bg-white px-2 py-0.5 font-semibold text-slate-700"
                        >
                          Cancel
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCancelId('');
                          setConfirmDeleteId(req._id);
                        }}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
