import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, ExternalLink, Flag, Lock, MapPin, Phone, Search, ShieldCheck, X } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import DonorMap from '../components/DonorMap';
import {
  BLOOD_GROUPS,
  CITIES,
  COMPONENT_OPTIONS,
  formatDate,
} from '../utils/constants';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  MedicalDisclaimerBanner,
} from '../components/StateFeedback';

export default function FindDonorsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [bloodGroup, setBloodGroup] = useState(searchParams.get('bloodGroup') || 'A+');
  const [componentType, setComponentType] = useState(searchParams.get('componentType') || 'rbc');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [maxDistanceKm, setMaxDistanceKm] = useState('100');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [coords, setCoords] = useState({ lat: '', lng: '' });

  const [data, setData] = useState(null);
  const [nagpurBanks, setNagpurBanks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reportNotice, setReportNotice] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const [reportReason, setReportReason] = useState('');
  const [reportError, setReportError] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/reference/nagpur-blood-banks')
      .then((res) => setNagpurBanks(res.data?.bloodBanks || []))
      .catch(() => {});
  }, []);

  const runSearch = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (bloodGroup) params.set('bloodGroup', bloodGroup);
      if (componentType) params.set('componentType', componentType);
      if (city.trim()) params.set('city', city.trim());
      if (maxDistanceKm) params.set('maxDistanceKm', maxDistanceKm);
      params.set('onlyAvailable', String(onlyAvailable));
      if (coords.lat && coords.lng) {
        params.set('lat', coords.lat);
        params.set('lng', coords.lng);
      }

      const res = await api.get(`/donors/search?${params.toString()}`);
      setData(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [bloodGroup, componentType, city, maxDistanceKm, onlyAvailable, coords]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const handleUseMyGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
        });
      },
      () => setError('Could not read GPS location. Try selecting a city instead.')
    );
  };

  const openReportModal = (donor) => {
    setReportTarget(donor);
    setReportReason('');
    setReportError('');
  };

  const submitDonorReport = async (e) => {
    e.preventDefault();
    if (!reportTarget) return;
    if (reportReason.trim().length < 5) {
      setReportError('Please provide at least 5 characters describing the concern.');
      return;
    }
    setReportSubmitting(true);
    setReportError('');
    try {
      await api.post(`/donors/report/${reportTarget.userId}`, { reason: reportReason.trim() });
      setReportNotice(`Safety report submitted for ${reportTarget.name}. Administrators will review it.`);
      setReportTarget(null);
      setReportReason('');
    } catch (err) {
      setReportError(err.message);
    } finally {
      setReportSubmitting(false);
    }
  };

  const mapMarkers = useMemo(() => {
    const list = [];
    if (data?.origin) {
      list.push({
        lat: data.origin.lat,
        lng: data.origin.lng,
        type: 'origin',
        popupHtml: `<strong>Search Center</strong><br/>${data.origin.label || city || 'Selected Area'}`,
      });
    }
    for (const d of data?.donors || []) {
      const [lng, lat] = d.location?.coordinates || [];
      if (lat && lng) {
        list.push({
          lat,
          lng,
          type: 'donor',
          popupHtml: `<strong>${d.name} (${d.bloodGroup})</strong><br/>${d.location?.area || ''} ${d.location?.city || ''}<br/>Match: ${d.matchType}`,
        });
      }
    }
    if (!city || city.toLowerCase().includes('nagpur')) {
      for (const b of nagpurBanks) {
        list.push({
          lat: b.lat,
          lng: b.lng,
          type: 'facility',
          popupHtml: `<strong>${b.name}</strong><br/>${b.type}<br/>Tel: ${b.phone}`,
        });
      }
    }
    return list;
  }, [data, city, nagpurBanks]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-crimson">
            Smart Donor Matching
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Find Compatible Blood Donors
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Search verified and self-reported donors by blood component compatibility, distance, and
            availability.
          </p>
        </div>
        <Link to="/requests/new" className="btn-primary">
          Broadcast Emergency Request
        </Link>
      </div>

      {/* Filters Card */}
      <div className="card">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label-text">Required Blood Group</label>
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
            <label className="label-text">Blood Component</label>
            <select
              value={componentType}
              onChange={(e) => setComponentType(e.target.value)}
              className="input-field"
            >
              {COMPONENT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label-text">City / Location</label>
            <input
              type="text"
              list="search-cities"
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setCoords({ lat: '', lng: '' });
              }}
              placeholder="e.g., Nagpur, Pune, Mumbai"
              className="input-field"
            />
            <datalist id="search-cities">
              {CITIES.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="label-text">Max Radius (km)</label>
            <select
              value={maxDistanceKm}
              onChange={(e) => setMaxDistanceKm(e.target.value)}
              className="input-field"
            >
              <option value="25">Within 25 km</option>
              <option value="50">Within 50 km</option>
              <option value="100">Within 100 km</option>
              <option value="500">Within 500 km</option>
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <button type="button" onClick={runSearch} className="btn-primary w-full">
              <Search className="h-4 w-4" />
              Search Donors
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 font-medium text-slate-700">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="rounded border-slate-300 text-crimson focus:ring-crimson"
              />
              Show only available & preliminary-ready donors (56-day interval check)
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: 'Nagpur', value: 'Nagpur' },
                { label: 'All Cities', value: '' },
                { label: 'Pune', value: 'Pune' },
                { label: 'Mumbai', value: 'Mumbai' },
              ].map((pill) => {
                const active = city.trim().toLowerCase() === pill.value.toLowerCase();
                return (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => {
                      setCity(pill.value);
                      setCoords({ lat: '', lng: '' });
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-crimson text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={handleUseMyGps}
            className="inline-flex items-center gap-1.5 font-semibold text-crimson hover:underline"
          >
            <MapPin className="h-3.5 w-3.5" />
            Use My GPS Coordinates
          </button>
        </div>
      </div>

      {data?.compatibility && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-crimson">
                {data.compatibility.componentLabel} Compatibility Rule
              </p>
              <p className="mt-1 text-xs text-slate-600">{data.compatibility.clinicalNote}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {data.compatibility.compatibleDonorGroups.map((g) => (
                <span
                  key={g}
                  className="rounded-lg border border-red-200 bg-crimson-light px-2.5 py-1 text-xs font-bold text-crimson"
                >
                  {g}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <ErrorAlert message={error} onDismiss={() => setError('')} />
      {reportNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {reportNotice}
        </div>
      )}

      {/* Interactive Map + Donor Cards */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="card p-4">
            <h2 className="mb-3 text-sm font-bold text-ink">
              Donor Discovery Map ({data?.donors?.length || 0} shown)
            </h2>
            <DonorMap
              center={
                data?.origin ? [data.origin.lat, data.origin.lng] : [21.1458, 79.0882]
              }
              markers={mapMarkers}
              heightClass="h-[420px]"
            />
            <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-clinical" /> Donors
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Verified Nagpur Blood Banks
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-ink" /> Search Center
              </span>
            </div>
            <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
              <Lock className="h-3.5 w-3.5 text-emerald-clinical" />
              Approximate area markers only. Personal phone numbers are never shown publicly.
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          {loading ? (
            <LoadingState label="Matching compatible donors..." />
          ) : !data?.donors?.length ? (
            <EmptyState
              title="No matching donors found for these filters"
              description="Try expanding your distance radius, clearing the city filter, or creating an emergency request to notify donors as they become available."
              action={
                <Link to="/requests/new" className="btn-primary">
                  Create Emergency Request
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              {data.donors.map((donor) => (
                <div key={donor._id} className="card">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-crimson text-base font-extrabold text-white">
                        {donor.bloodGroup}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-ink">{donor.name}</h3>
                          {donor.verificationStatus === 'verified' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-clinical border border-emerald-200">
                              <ShieldCheck className="h-3 w-3" />
                              Verified
                            </span>
                          )}
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            {donor.matchType}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {donor.location?.area ? `${donor.location.area}, ` : ''}
                          {donor.location?.city}
                          {donor.distanceKm !== null ? ` • ~${donor.distanceKm} km away` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${
                          donor.availabilityStatus === 'available'
                            ? 'bg-emerald-50 text-emerald-clinical border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {donor.availabilityStatus}
                      </span>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Match Score: {donor.matchScore}%
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <div className="flex flex-wrap items-center gap-4">
                      <span>
                        Last donation:{' '}
                        <strong>
                          {donor.lastDonationDate ? formatDate(donor.lastDonationDate) : 'Not provided'}
                        </strong>
                      </span>
                      <span>
                        Recorded donations: <strong>{donor.totalDonations || 0}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {user && (
                        <button
                          type="button"
                          onClick={() => openReportModal(donor)}
                          className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600"
                          title="Report suspicious account"
                        >
                          <Flag className="h-3.5 w-3.5" />
                          Report
                        </button>
                      )}
                      <Link
                        to={`/requests/new?bloodGroup=${encodeURIComponent(bloodGroup || donor.bloodGroup)}&city=${encodeURIComponent(donor.location?.city || city)}`}
                        className="font-semibold text-crimson hover:underline"
                      >
                        Request via Alert →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {nagpurBanks.length > 0 && (
        <div className="card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                Official Reference Directory
              </span>
              <h2 className="mt-0.5 flex items-center gap-2 text-lg font-bold text-ink">
                <Building2 className="h-5 w-5 text-blue-600" />
                Verified Government Blood Banks in Nagpur, Maharashtra
              </h2>
            </div>
            <a
              href="https://eraktkosh.in"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-crimson hover:underline"
            >
              Check Live Stock on eRaktKosh <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Verified institutional contacts below are public directory references (separate from
            user-registered network donors). Contact the blood bank directly to verify live unit
            availability.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {nagpurBanks.map((bank) => (
              <div
                key={bank.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
              >
                <span className="inline-block rounded bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
                  {bank.sourceLabel}
                </span>
                <h3 className="mt-2 font-bold text-ink">{bank.name}</h3>
                <p className="mt-1 text-slate-600">{bank.address}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2">
                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                    <Phone className="h-3.5 w-3.5 text-crimson" />
                    {bank.phone}
                  </span>
                  <a
                    href={bank.website}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Official Site →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {reportTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-donor-title"
        >
          <form
            onSubmit={submitDonorReport}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="report-donor-title" className="text-base font-bold text-ink">
                  Report Suspicious Account
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Reporting <strong>{reportTarget.name}</strong> ({reportTarget.bloodGroup}) for
                  safety review.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close report modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {reportError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {reportError}
              </div>
            )}

            <div className="mt-4">
              <label htmlFor="report-reason" className="label-text">
                Reason for Report (min 5 characters)
              </label>
              <textarea
                id="report-reason"
                rows={4}
                required
                minLength={5}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe fake profile details, unreachable number, solicitation, etc."
                className="input-field"
              />
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="btn-secondary py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" disabled={reportSubmitting} className="btn-primary py-2 text-xs">
                <Flag className="h-3.5 w-3.5" />
                {reportSubmitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}

      <MedicalDisclaimerBanner />
    </div>
  );
}
