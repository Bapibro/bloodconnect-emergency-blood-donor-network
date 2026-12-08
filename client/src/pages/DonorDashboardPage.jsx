import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Droplet,
  History,
  MapPin,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { COMPONENT_LABEL_MAP, URGENCY_STYLES, formatDate } from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState, MedicalDisclaimerBanner } from '../components/StateFeedback';

export default function DonorDashboardPage() {
  const { user, refreshSession } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Modal state for responding to a request with privacy consent
  const [respondingReq, setRespondingReq] = useState(null);
  const [consentPhone, setConsentPhone] = useState(true);
  const [respMessage, setRespMessage] = useState('');
  const [submittingResp, setSubmittingResp] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get('/donors/me/dashboard');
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

  const handleAvailabilityChange = async (availabilityStatus) => {
    setUpdatingStatus(true);
    setError('');
    try {
      await api.patch('/donors/me/availability', { availabilityStatus });
      await loadDashboard();
      await refreshSession();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleRespond = async (requestId, decision, message = '', consent = false) => {
    setSubmittingResp(true);
    setError('');
    try {
      await api.post(`/requests/${requestId}/respond`, {
        decision,
        message,
        consentToShareContact: consent,
      });
      setRespondingReq(null);
      setRespMessage('');
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmittingResp(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <LoadingState label="Loading donor dashboard..." />
      </div>
    );
  }

  const profile = data?.profile;
  const readiness = data?.readiness;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-crimson">
            Donor Workspace
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Welcome back, {user?.name}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/donations" className="btn-secondary">
            <History className="h-4 w-4" />
            Donation History
          </Link>
          <Link to="/profile" className="btn-primary">
            Update Profile
          </Link>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {/* Top Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Blood Group</span>
            <Droplet className="h-4 w-4 text-crimson" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-crimson">
            {profile?.bloodGroup}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verification: <strong className="capitalize">{profile?.verificationStatus}</strong>
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Availability</span>
            <Activity className="h-4 w-4 text-emerald-clinical" />
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {['available', 'unavailable', 'cooldown'].map((st) => (
              <button
                key={st}
                type="button"
                disabled={updatingStatus}
                onClick={() => handleAvailabilityChange(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                  profile?.availabilityStatus === st
                    ? st === 'available'
                      ? 'bg-emerald-clinical text-white'
                      : 'bg-ink text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">{readiness?.statusLabel}</p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Total Donations</span>
            <Award className="h-4 w-4 text-amber-clinical" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {data?.stats?.totalDonations || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Last donation: {formatDate(profile?.lastDonationDate)}
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Profile Completion</span>
            <UserCheck className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {data?.profileCompletion || 0}%
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-crimson transition-all"
              style={{ width: `${data?.profileCompletion || 0}%` }}
            />
          </div>
        </div>
      </div>

      {!readiness?.isReady && readiness?.reasons?.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <strong>Preliminary Readiness Notice:</strong> {readiness.reasons.join(' • ')}
          {readiness.nextEligibleDate && (
            <span> (Next baseline interval date: {formatDate(readiness.nextEligibleDate)})</span>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Incoming Compatible Blood Requests */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-ink">
              Compatible Requests Nearby ({data?.incomingRequests?.length || 0})
            </h2>
            <Link to="/requests" className="text-xs font-semibold text-crimson hover:underline">
              Browse All →
            </Link>
          </div>

          {!data?.incomingRequests?.length ? (
            <EmptyState
              title="No matching incoming requests right now"
              description="You will be alerted in real time whenever a compatible emergency request matches your blood group."
            />
          ) : (
            <div className="space-y-4">
              {data.incomingRequests.map((req) => {
                const urg = URGENCY_STYLES[req.urgencyLevel] || URGENCY_STYLES.standard;
                return (
                  <div key={req._id} className="card">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-crimson text-sm font-extrabold text-white">
                          {req.bloodGroup}
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-ink">{req.hospitalName}</h3>
                          <p className="text-xs text-slate-500">
                            Patient: {req.patientName} • {COMPONENT_LABEL_MAP[req.componentType]} •{' '}
                            {req.unitsRequired} unit(s)
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {req.myResponse && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                              req.myResponse.status === 'accepted' ||
                              req.myResponse.status === 'completed'
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            You responded: {req.myResponse.status}
                          </span>
                        )}
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${urg.badge}`}>
                          {urg.label}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        {req.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        Required by {formatDate(req.requiredByDate)}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setRespondingReq(req);
                          setConsentPhone(true);
                          setRespMessage('');
                        }}
                        className="btn-primary py-2 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accept Request
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(req._id, 'declined', 'Unavailable right now', false)}
                        className="btn-secondary py-2 text-xs"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Decline
                      </button>
                      <Link
                        to={`/requests/${req._id}`}
                        className="ml-auto text-xs font-semibold text-crimson hover:underline"
                      >
                        View Details →
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Accepted Requests & Recent Donations */}
        <div className="space-y-6 lg:col-span-5">
          <div className="card">
            <h2 className="text-base font-bold text-ink">
              Your Accepted Commitments ({data?.acceptedRequests?.length || 0})
            </h2>
            {!data?.acceptedRequests?.length ? (
              <p className="mt-3 text-xs text-slate-500">
                You have no active accepted donation commitments.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {data.acceptedRequests.map((req) => (
                  <Link
                    key={req._id}
                    to={`/requests/${req._id}`}
                    className="block rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 transition hover:bg-emerald-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-ink">{req.hospitalName}</span>
                      <span className="rounded bg-white px-2 py-0.5 text-xs font-bold text-crimson border border-red-200">
                        {req.bloodGroup}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Contact: {req.contactName} ({req.contactPhone})
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-ink">Recent Donation Activity</h2>
              <Link to="/donations" className="text-xs font-semibold text-crimson hover:underline">
                Full Log →
              </Link>
            </div>
            {!data?.recentDonations?.length ? (
              <p className="mt-3 text-xs text-slate-500">
                No completed donations recorded yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.recentDonations.slice(0, 4).map((don) => (
                  <div
                    key={don._id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">{don.hospitalName}</p>
                      <p className="text-slate-500">
                        {don.city} • {formatDate(don.donationDate)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-clinical">
                      <ShieldCheck className="h-3 w-3" />
                      {don.unitsDonated} unit
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <MedicalDisclaimerBanner />

      {/* Consent Modal */}
      {respondingReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="card w-full max-w-md shadow-elevated">
            <h3 className="text-lg font-bold text-ink">Confirm Donation Acceptance</h3>
            <p className="mt-1 text-xs text-slate-600">
              Responding to <strong>{respondingReq.hospitalName}</strong> for{' '}
              <strong>{respondingReq.bloodGroup}</strong> ({respondingReq.patientName}).
            </p>

            <div className="mt-4 space-y-3">
              <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={consentPhone}
                  onChange={(e) => setConsentPhone(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-crimson focus:ring-crimson"
                />
                <span>
                  <strong>Consent to Share Contact Info:</strong> Allow the requester/hospital to
                  view my phone number and email so they can coordinate blood bank arrival.
                </span>
              </label>

              <div>
                <label className="label-text">Message to Requester (Optional)</label>
                <textarea
                  rows={3}
                  value={respMessage}
                  onChange={(e) => setRespMessage(e.target.value)}
                  placeholder="e.g., I can arrive within 45 minutes."
                  className="input-field"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRespondingReq(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingResp}
                onClick={() =>
                  handleRespond(respondingReq._id, 'accepted', respMessage, consentPhone)
                }
                className="btn-primary"
              >
                {submittingResp ? 'Submitting...' : 'Confirm & Notify Requester'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
