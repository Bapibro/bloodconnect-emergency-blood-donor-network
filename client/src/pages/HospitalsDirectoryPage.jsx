import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ExternalLink, MapPin, Phone, Search, ShieldCheck } from 'lucide-react';
import api from '../api/client';
import DonorMap from '../components/DonorMap';
import { CITIES } from '../utils/constants';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  MedicalDisclaimerBanner,
} from '../components/StateFeedback';

export default function HospitalsDirectoryPage() {
  const [hospitals, setHospitals] = useState([]);
  const [nagpurBanks, setNagpurBanks] = useState([]);
  const [city, setCity] = useState('');
  const [onlyWithBloodBank, setOnlyWithBloodBank] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (city.trim()) params.set('city', city.trim());
      const [hospRes, bankRes] = await Promise.all([
        api.get(`/hospitals?${params.toString()}`),
        api.get('/reference/nagpur-blood-banks'),
      ]);
      setHospitals(hospRes.data?.hospitals || []);
      setNagpurBanks(bankRes.data?.bloodBanks || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [city]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const filteredHospitals = useMemo(() => {
    if (!onlyWithBloodBank) return hospitals;
    return hospitals.filter((h) => h.hasBloodBank);
  }, [hospitals, onlyWithBloodBank]);

  const mapMarkers = useMemo(() => {
    const markers = [];
    for (const h of filteredHospitals) {
      const rawCoords = Array.isArray(h.location?.coordinates)
        ? h.location.coordinates
        : h.location?.coordinates?.coordinates;
      const [lng, lat] = Array.isArray(rawCoords) ? rawCoords : [];
      if (lat && lng) {
        markers.push({
          lat,
          lng,
          type: 'request',
          popupHtml: `<strong>${h.hospitalName}</strong><br/>${h.location?.city || ''}<br/>Verified Network Hospital`,
        });
      }
    }
    for (const bank of nagpurBanks) {
      if (bank.lat && bank.lng) {
        markers.push({
          lat: bank.lat,
          lng: bank.lng,
          type: 'donor',
          popupHtml: `<strong>${bank.name}</strong><br/>${bank.sourceLabel}<br/>${bank.phone}`,
        });
      }
    }
    return markers;
  }, [filteredHospitals, nagpurBanks]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-crimson">
            <Building2 className="h-3.5 w-3.5" />
            Verified Hospitals & Blood Banks
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            Hospital & Blood Bank Directory
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse verified partner hospitals on BloodConnect alongside official Nagpur government
            blood bank reference centers.
          </p>
        </div>

        <Link to="/register" className="btn-primary">
          Register Your Hospital
        </Link>
      </div>

      {/* Filters */}
      <div className="card flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="w-64">
            <label className="label-text">Filter Verified Hospitals by City</label>
            <input
              type="text"
              list="hospital-cities"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g., Nagpur, Pune, Mumbai"
              className="input-field"
            />
            <datalist id="hospital-cities">
              {CITIES.map((c) => (
                <option key={c.name} value={c.name} />
              ))}
            </datalist>
          </div>

          <button type="button" onClick={loadDirectory} className="btn-primary">
            <Search className="h-4 w-4" />
            Filter Directory
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex items-center gap-2 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyWithBloodBank}
              onChange={(e) => setOnlyWithBloodBank(e.target.checked)}
              className="rounded border-slate-300 text-crimson focus:ring-crimson"
            />
            In-house Blood Bank Only
          </label>
          <div className="flex flex-wrap gap-1.5">
            {['Nagpur', ''].map((pillCity) => {
              const label = pillCity || 'All Cities';
              const active = city.trim().toLowerCase() === pillCity.toLowerCase();
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => setCity(pillCity)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-crimson text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="card p-4">
            <h2 className="mb-3 text-sm font-bold text-ink">
              Hospital & Blood Bank Map ({mapMarkers.length} pinned)
            </h2>
            <DonorMap markers={mapMarkers} heightClass="h-[420px]" />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <div className="card">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-ink">
                Verified Network Hospitals ({filteredHospitals.length})
              </h2>
            </div>

            {loading ? (
              <div className="py-6">
                <LoadingState label="Loading verified hospitals..." />
              </div>
            ) : filteredHospitals.length === 0 ? (
              <div className="pt-4">
                <EmptyState
                  title="No verified partner hospitals match this filter"
                  description="New hospital registrations appear here once verified by a BloodConnect administrator. Official Nagpur blood banks are listed below."
                />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredHospitals.map((hosp) => (
                  <div
                    key={hosp._id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-ink">{hosp.hospitalName}</h3>
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-clinical">
                            <ShieldCheck className="h-3 w-3" />
                            Verified
                          </span>
                          {hosp.hasBloodBank && (
                            <span className="rounded-full bg-crimson-light px-2 py-0.5 text-[11px] font-semibold text-crimson">
                              Blood Bank Available
                            </span>
                          )}
                        </div>
                        <p className="mt-1 inline-flex items-center gap-1 text-slate-600">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {hosp.location?.address ? `${hosp.location.address}, ` : ''}
                          {hosp.location?.city}
                        </p>
                      </div>
                      <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600 ring-1 ring-slate-200">
                        {hosp.hospitalType?.replace('_', ' ') || 'Hospital'}
                      </span>
                    </div>

                    {hosp.emergencyDeskPhone && (
                      <div className="mt-2 flex items-center gap-1.5 font-semibold text-ink">
                        <Phone className="h-3.5 w-3.5 text-crimson" />
                        Emergency Desk: {hosp.emergencyDeskPhone}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {nagpurBanks.length > 0 && (
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                    Official Reference Directory
                  </span>
                  <h2 className="mt-0.5 flex items-center gap-2 text-lg font-bold text-ink">
                    <Building2 className="h-5 w-5 text-crimson" />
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

              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {nagpurBanks.map((bank) => (
                  <div
                    key={bank.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs"
                  >
                    <span className="inline-block rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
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
        </div>
      </div>

      <MedicalDisclaimerBanner />
    </div>
  );
}
