import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Phone,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import DonorMap from '../components/DonorMap';
import {
  COMPONENT_LABEL_MAP,
  STATUS_STYLES,
  URGENCY_STYLES,
  formatDate,
  formatDateTime,
} from '../utils/constants';
import { ErrorAlert, LoadingState, MedicalDisclaimerBanner } from '../components/StateFeedback';

export default function RequestDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [consentToShare, setConsentToShare] = useState(true);
  const [donorMessage, setDonorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadDetails = useCallback(async () => {
    try {
      const res = await api.get(`/requests/${id}`);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleDonorRespond = async (decision) => {
    setSubmitting(true);
    setError('');
    setActionMessage('');
    try {
      const res = await api.post(`/requests/${id}/respond`, {
        decision,
        message: donorMessage,
        consentToShareContact: decision === 'accepted' ? consentToShare : false,
      });
      setActionMessage(res.data.message);
      await loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status) => {
    setError('');
    try {
      await api.patch(`/requests/${id}/status`, { status });
      setActionMessage(`Request status updated to "${status}".`);
      await loadDetails();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCompleteDonation = async (donorId) => {
    setError('');
    try {
      await api.post(`/requests/${id}/complete`, {
        donorId,
        unitsDonated: 1,
      });
      setActionMessage('Donation recorded and donor cooldown updated.');
      await loadDetails();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteRequest = async () => {
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/requests/${id}`);
      navigate('/requests');
    } catch (err) {
      setError(err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const req = data?.request;
  const compatibility = data?.compatibility;
  const matchedDonors = data?.matchedDonors || [];

  const mapMarkers = useMemo(() => {
    const list = [];
    if (req?.location?.coordinates?.length === 2) {
      const [lng, lat] = req.location.coordinates;
      list.push({
        lat,
        lng,
        type: 'request',
        popupHtml: `<strong>${req.hospitalName}</strong><br/>${req.hospitalAddress}`,
      });
    }
    for (const d of matchedDonors) {
      const [lng, lat] = d.location?.coordinates || [];
      if (lat && lng) {
        list.push({
          lat,
          lng,
          type: 'donor',
          popupHtml: `<strong>${d.name} (${d.bloodGroup})</strong><br/>${d.distanceKm ?? '?'} km away`,
        });
      }
    }
    return list;
  }, [req, matchedDonors]);

  const myResponse = useMemo(() => {
    if (!user?._id || !Array.isArray(req?.responses)) return null;
    return (
      req.responses.find(
        (resp) => String(resp.donor?._id || resp.donor) === String(user._id)
      ) || null
    );
  }, [req?.responses, user?._id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <LoadingState label="Loading blood request details..." />
      </div>
    );
  }

  if (!req) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorAlert message={error || 'Request not found'} />
        <Link to="/requests" className="btn-secondary mt-4">
          Back to Emergency Requests
        </Link>
      </div>
    );
  }

  const urg = URGENCY_STYLES[req.urgencyLevel] || URGENCY_STYLES.standard;
  const isOwnerOrAdmin = req.viewerPermissions?.isRequester || req.viewerPermissions?.isAdmin;
  const isActive = ['Pending', 'Matching Donors', 'Donor Responded'].includes(req.status);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/requests"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-crimson"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Emergency Requests
      </Link>

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {actionMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {actionMessage}
        </div>
      )}

      {/* Header Summary */}
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-crimson text-xl font-extrabold text-white">
              {req.bloodGroup}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-ink">
                  {req.patientName}
                </h1>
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
              <p className="mt-1 text-sm text-slate-600">
                {req.hospitalName} • {req.hospitalAddress}, {req.city}
              </p>
              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                <span>
                  Component: <strong>{COMPONENT_LABEL_MAP[req.componentType]}</strong>
                </span>
                <span>
                  Units Fulfilled:{' '}
                  <strong>
                    {req.unitsFulfilled} / {req.unitsRequired}
                  </strong>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Required by: <strong>{formatDate(req.requiredByDate)}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-bold text-ink">Emergency Coordinator</p>
            <p className="mt-1 text-slate-700">{req.contactName}</p>
            <p className="mt-1 inline-flex items-center gap-1 font-semibold text-crimson">
              <Phone className="h-3.5 w-3.5" />
              {req.contactPhone}
            </p>
          </div>
        </div>

        {req.additionalInstructions && (
          <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-700">
            <strong>Instructions:</strong> {req.additionalInstructions}
          </div>
        )}

        {isOwnerOrAdmin && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap gap-2">
              {isActive && (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('Fulfilled')}
                    className="btn-primary py-2 text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Mark Request Fulfilled
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStatusChange('Cancelled')}
                    className="btn-danger-outline py-2 text-xs"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancel Request
                  </button>
                </>
              )}
            </div>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Request
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs">
                <span className="font-semibold text-red-800">Delete permanently?</span>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteRequest}
                  className="rounded-lg bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Donor Response Box */}
      {user?.role === 'donor' && isActive && (
        <div className="card border-red-200 bg-crimson-light/30">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">Respond as a Compatible Donor</h2>
            {myResponse && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                  myResponse.status === 'accepted' || myResponse.status === 'completed'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-300 bg-white text-slate-700'
                }`}
              >
                You responded: {myResponse.status}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Compatible donor groups for this request:{' '}
            <strong>{compatibility?.compatibleDonorGroups?.join(', ')}</strong>
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="label-text">Optional Message / ETA</label>
              <input
                type="text"
                value={donorMessage}
                onChange={(e) => setDonorMessage(e.target.value)}
                placeholder="e.g., Available today after 3 PM"
                className="input-field"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={consentToShare}
                  onChange={(e) => setConsentToShare(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-crimson focus:ring-crimson"
                />
                <span>
                  Share my phone & email with the requester upon acceptance
                </span>
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDonorRespond('accepted')}
              className="btn-primary py-2 text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Accept & Offer Donation
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleDonorRespond('declined')}
              className="btn-secondary py-2 text-xs"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Responses & Matched Donors */}
        <div className="space-y-6 lg:col-span-7">
          <div className="card">
            <h2 className="text-base font-bold text-ink">
              Donor Responses ({req.responses?.length || 0})
            </h2>
            {!req.responses?.length ? (
              <p className="mt-3 text-xs text-slate-500">
                No donor responses recorded yet. Compatible nearby donors are listed below.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {req.responses.map((resp) => (
                  <div
                    key={resp._id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-ink">
                          {resp.donor?.name || 'Donor'}
                        </span>
                        <span className="ml-2 text-slate-500">
                          {formatDateTime(resp.respondedAt)}
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                          resp.status === 'accepted' || resp.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {resp.status}
                      </span>
                    </div>

                    {resp.message && <p className="mt-1.5 text-slate-700">“{resp.message}”</p>}

                    {resp.donor?.phone ? (
                      <p className="mt-2 font-semibold text-emerald-clinical">
                        Consented Contact: {resp.donor.phone} • {resp.donor.email}
                      </p>
                    ) : (
                      <p className="mt-2 inline-flex items-center gap-1 text-slate-500">
                        <Lock className="h-3 w-3" />
                        Contact protected (shared only with requester upon donor consent)
                      </p>
                    )}

                    {isOwnerOrAdmin && resp.status === 'accepted' && isActive && (
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={() => handleCompleteDonation(resp.donor?._id || resp.donor)}
                          className="btn-primary py-1.5 text-xs"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Record Completed Donation (1 Unit)
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="text-base font-bold text-ink">
              Smart-Matched Nearby Donors ({matchedDonors.length})
            </h2>
            <p className="mt-1 text-xs text-slate-500">{compatibility?.clinicalNote}</p>

            {!matchedDonors.length ? (
              <p className="mt-3 text-xs text-slate-500">
                No available donors matched within 100 km right now.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {matchedDonors.slice(0, 8).map((d) => (
                  <div
                    key={d._id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-crimson font-bold text-white">
                        {d.bloodGroup}
                      </span>
                      <div>
                        <p className="font-semibold text-ink">{d.name}</p>
                        <p className="text-slate-500">
                          {d.location?.city} • {d.distanceKm !== null ? `${d.distanceKm} km` : 'Nearby'}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-slate-700 border border-slate-200">
                      {d.matchType}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Location Map */}
        <div className="space-y-4 lg:col-span-5">
          <div className="card p-4">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-ink">
              <MapPin className="h-4 w-4 text-crimson" />
              Hospital & Nearby Donor Map
            </h2>
            <DonorMap markers={mapMarkers} heightClass="h-80" />
          </div>
          <MedicalDisclaimerBanner compact />
        </div>
      </div>
    </div>
  );
}
