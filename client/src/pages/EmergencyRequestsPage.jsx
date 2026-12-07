import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, MapPin, PlusCircle, Siren } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import DonorMap from '../components/DonorMap';
import {
  BLOOD_GROUPS,
  COMPONENT_LABEL_MAP,
  STATUS_STYLES,
  URGENCY_STYLES,
  formatDate,
} from '../utils/constants';
import { EmptyState, ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function EmergencyRequestsPage() {
  const { user, socket } = useAuth();
  const [requests, setRequests] = useState([]);
  const [summary, setSummary] = useState({
    activeCount: 0,
    criticalCount: 0,
    respondedCount: 0,
    fulfilledCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [bloodGroup, setBloodGroup] = useState('');
  const [urgencyLevel, setUrgencyLevel] = useState('');
  const [status, setStatus] = useState('');
  const [city, setCity] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (bloodGroup) params.set('bloodGroup', bloodGroup);
      if (urgencyLevel) params.set('urgencyLevel', urgencyLevel);
      if (status) params.set('status', status);
      if (city.trim()) params.set('city', city.trim());

      const { data } = await api.get(`/requests?${params.toString()}`);
      setRequests(data.requests || []);
      setSummary(data.summary || summary);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloodGroup, urgencyLevel, status, city]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadRequests();
    socket.on('request:created', refresh);
    socket.on('request:updated', refresh);
    return () => {
      socket.off('request:created', refresh);
      socket.off('request:updated', refresh);
    };
  }, [socket, loadRequests]);

  const mapMarkers = useMemo(() => {
    return requests
      .filter((r) => ['Pending', 'Matching Donors', 'Donor Responded'].includes(r.status))
      .map((r) => {
        const [lng, lat] = r.location?.coordinates || [];
        return {
          lat,
          lng,
          type: 'request',
          popupHtml: `<strong>${r.bloodGroup} Needed (${r.urgencyLevel.toUpperCase()})</strong><br/>${r.hospitalName}, ${r.city}<br/>Status: ${r.status}`,
        };
      });
  }, [requests]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-crimson">
            <Siren className="h-3.5 w-3.5" />
            Emergency Command Feed
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Emergency Blood Requests
          </h1>
        </div>
        {user?.role !== 'donor' && (
          <Link to="/requests/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" />
            Create Blood Request
          </Link>
        )}
      </div>

      {/* Emergency Metrics */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Active Requests</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">{summary.activeCount}</p>
        </div>
        <div className="card border-red-200 bg-crimson-light/40">
          <p className="text-xs font-semibold uppercase text-crimson">Critical Priority</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-crimson">
            {summary.criticalCount}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Donors Responded</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-amber-clinical">
            {summary.respondedCount}
          </p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold uppercase text-slate-500">Fulfilled</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-emerald-clinical">
            {summary.fulfilledCount}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label-text">Blood Group</label>
          <select
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
            className="input-field"
          >
            <option value="">All Groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label-text">Urgency</label>
          <select
            value={urgencyLevel}
            onChange={(e) => setUrgencyLevel(e.target.value)}
            className="input-field"
          >
            <option value="">All Urgencies</option>
            <option value="critical">Critical</option>
            <option value="urgent">Urgent</option>
            <option value="standard">Standard</option>
          </select>
        </div>
        <div>
          <label className="label-text">Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field">
            <option value="">All Statuses</option>
            <option value="Pending">Pending</option>
            <option value="Matching Donors">Matching Donors</option>
            <option value="Donor Responded">Donor Responded</option>
            <option value="Fulfilled">Fulfilled</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        <div>
          <label className="label-text">City</label>
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Filter by city..."
            className="input-field"
          />
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="card p-4">
            <h2 className="mb-3 text-sm font-bold text-ink">Active Emergency Locations</h2>
            <DonorMap markers={mapMarkers} heightClass="h-[420px]" />
          </div>
        </div>

        <div className="lg:col-span-7">
          {loading ? (
            <LoadingState label="Loading emergency requests..." />
          ) : !requests.length ? (
            <EmptyState
              title="No blood requests match these filters"
              description="Adjust your filters or check back for new requests."
            />
          ) : (
            <div className="space-y-4">
              {requests.map((req) => {
                const urg = URGENCY_STYLES[req.urgencyLevel] || URGENCY_STYLES.standard;
                const acceptedCount =
                  req.responses?.filter((r) => r.status === 'accepted' || r.status === 'completed')
                    .length || 0;
                return (
                  <Link
                    key={req._id}
                    to={`/requests/${req._id}`}
                    className="card block transition hover:-translate-y-0.5 hover:shadow-elevated"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-crimson text-base font-extrabold text-white">
                          {req.bloodGroup}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-ink">{req.hospitalName}</h3>
                            {req.hospitalRef?.verificationStatus === 'verified' && (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-clinical border border-emerald-200">
                                Verified Hospital
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {req.patientName} • {COMPONENT_LABEL_MAP[req.componentType]} •{' '}
                            {req.unitsFulfilled}/{req.unitsRequired} unit(s)
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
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
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {req.city}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          Needed by {formatDate(req.requiredByDate)}
                        </span>
                      </div>
                      <span className="font-semibold text-crimson">
                        {acceptedCount} accepted • View →
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
