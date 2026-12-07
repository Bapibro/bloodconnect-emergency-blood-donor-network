import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  Droplet,
  HeartHandshake,
  Lock,
  MapPin,
  Search,
  ShieldCheck,
  Siren,
} from 'lucide-react';
import api from '../api/client';
import { BLOOD_GROUPS, COMPONENT_OPTIONS, URGENCY_STYLES } from '../utils/constants';
import { MedicalDisclaimerBanner } from '../components/StateFeedback';

export default function LandingPage() {
  const [liveSummary, setLiveSummary] = useState({
    activeCount: 0,
    criticalCount: 0,
    fulfilledCount: 0,
  });
  const [recentRequests, setRecentRequests] = useState([]);
  const [loadingLive, setLoadingLive] = useState(true);

  const [compatGroup, setCompatGroup] = useState('A+');
  const [compatComponent, setCompatComponent] = useState('rbc');
  const [compatData, setCompatData] = useState(null);

  useEffect(() => {
    api
      .get('/requests?activeOnly=true')
      .then(({ data }) => {
        setLiveSummary(data.summary || { activeCount: 0, criticalCount: 0, fulfilledCount: 0 });
        setRecentRequests((data.requests || []).slice(0, 3));
      })
      .catch(() => {})
      .finally(() => setLoadingLive(false));
  }, []);

  useEffect(() => {
    api
      .get(`/reference/compatibility?bloodGroup=${encodeURIComponent(compatGroup)}&componentType=${compatComponent}`)
      .then(({ data }) => setCompatData(data))
      .catch(() => {});
  }, [compatGroup, compatComponent]);

  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-crimson-light px-3.5 py-1.5 text-xs font-semibold text-crimson">
              <Siren className="h-3.5 w-3.5" />
              Emergency Blood Coordination Platform
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
              Every Drop Counts.{' '}
              <span className="text-crimson">Every Second Matters.</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              BloodConnect connects patients and verified hospitals with compatible, available blood
              donors nearby—using medically reviewed RBC and plasma compatibility rules, real-time
              alerts, and consent-based privacy protection.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/requests/new" className="btn-primary px-6 py-3 text-base">
                Create Emergency Request
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/donors" className="btn-secondary px-6 py-3 text-base">
                <Search className="h-4 w-4 text-crimson" />
                Find Compatible Donors
              </Link>
              <Link
                to="/register/donor"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-crimson hover:bg-crimson-light"
              >
                Register as a Donor →
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-100 pt-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Active Requests
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-ink">
                  {loadingLive ? '—' : liveSummary.activeCount}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Critical Priority
                </p>
                <p className="mt-1 font-display text-2xl font-bold text-crimson">
                  {loadingLive ? '—' : liveSummary.criticalCount}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Privacy Model
                </p>
                <p className="mt-1 font-display text-lg font-bold text-emerald-clinical">
                  Consent-First
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Compatibility Explorer Card */}
          <div className="lg:col-span-5">
            <div className="card border-slate-200 bg-slate-50/70 p-6 shadow-elevated">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-crimson">
                    Clinical Logic Tool
                  </span>
                  <h2 className="mt-1 text-lg font-bold text-ink">
                    Component Compatibility Checker
                  </h2>
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-light text-crimson">
                  <Droplet className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                Red blood cells and plasma have opposite ABO compatibility rules. Select a product
                and recipient blood group to verify compatible donors.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div>
                  <label className="label-text">Recipient Group</label>
                  <select
                    value={compatGroup}
                    onChange={(e) => setCompatGroup(e.target.value)}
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
                  <label className="label-text">Blood Component</label>
                  <select
                    value={compatComponent}
                    onChange={(e) => setCompatComponent(e.target.value)}
                    className="input-field"
                  >
                    {COMPONENT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {compatData && (
                <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Compatible Donor Groups ({compatData.componentLabel})
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {compatData.compatibleDonorGroups.map((g) => (
                      <span
                        key={g}
                        className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold ${
                          g === compatGroup
                            ? 'bg-crimson text-white'
                            : 'border border-slate-200 bg-slate-50 text-ink'
                        }`}
                      >
                        {g}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-600">
                    {compatData.clinicalNote}
                  </p>
                </div>
              )}

              <Link
                to={`/donors?bloodGroup=${encodeURIComponent(compatGroup)}&componentType=${compatComponent}`}
                className="btn-primary mt-4 w-full"
              >
                Search Matching {compatGroup} Donors
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Pillars */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-ink sm:text-3xl">
            Built for real medical emergencies—not generic templates
          </h2>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            Every workflow prioritizes speed, accuracy, and donor privacy from request creation to
            verified fulfillment.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          <div className="card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-light text-crimson">
              <Activity className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink">Smart Donor Matching</h3>
            <p className="mt-2 text-sm text-slate-600">
              Filters donors by component-specific blood compatibility, distance, availability, and
              56-day recovery intervals.
            </p>
          </div>

          <div className="card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-clinical">
              <Lock className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink">Consent-Based Privacy</h3>
            <p className="mt-2 text-sm text-slate-600">
              Donor phone numbers and emails are never exposed publicly and are shared only when a
              donor explicitly consents on a request.
            </p>
          </div>

          <div className="card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <MapPin className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink">Interactive Map Discovery</h3>
            <p className="mt-2 text-sm text-slate-600">
              Locate compatible donors by city, coordinates, and radius on an interactive
              OpenStreetMap view.
            </p>
          </div>

          <div className="card">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-bold text-ink">Verified Hospitals</h3>
            <p className="mt-2 text-sm text-slate-600">
              Dedicated hospital accounts with license verification, multi-unit tracking, and real-time
              donor response dashboards.
            </p>
          </div>
        </div>
      </section>

      {/* Live Active Requests Preview */}
      <section className="border-t border-slate-200/80 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-ink">Live Emergency Requests</h2>
              <p className="mt-1 text-sm text-slate-600">
                Current active blood requests recorded in the BloodConnect network.
              </p>
            </div>
            <Link to="/requests" className="btn-secondary">
              View All Requests
            </Link>
          </div>

          {recentRequests.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
              No active emergency blood requests at this moment.{' '}
              <Link to="/requests/new" className="font-semibold text-crimson hover:underline">
                Create a blood request
              </Link>{' '}
              if needed.
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {recentRequests.map((req) => {
                const urg = URGENCY_STYLES[req.urgencyLevel] || URGENCY_STYLES.standard;
                return (
                  <Link
                    key={req._id}
                    to={`/requests/${req._id}`}
                    className="card block transition hover:-translate-y-0.5 hover:shadow-elevated"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-crimson text-sm font-extrabold text-white">
                        {req.bloodGroup}
                      </span>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${urg.badge}`}>
                        {urg.label}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold text-ink">{req.hospitalName}</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {req.city} • {req.unitsRequired} unit(s) needed
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                      <span className="font-medium text-slate-600">Status: {req.status}</span>
                      <span className="font-semibold text-crimson">Inspect →</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Role CTAs */}
          <div className="mt-10 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 md:grid-cols-3">
            <div className="flex items-start gap-3">
              <HeartHandshake className="mt-1 h-5 w-5 shrink-0 text-crimson" />
              <div>
                <h4 className="text-sm font-bold text-ink">For Donors</h4>
                <p className="mt-1 text-xs text-slate-600">
                  Manage your availability, receive nearby alerts, and track your donation history.
                </p>
                <Link to="/register/donor" className="mt-2 inline-block text-xs font-semibold text-crimson hover:underline">
                  Register as Donor →
                </Link>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building2 className="mt-1 h-5 w-5 shrink-0 text-crimson" />
              <div>
                <h4 className="text-sm font-bold text-ink">For Hospitals & Patients</h4>
                <p className="mt-1 text-xs text-slate-600">
                  Broadcast compatible emergency requests and track verified donor responses live.
                </p>
                <Link to="/register" className="mt-2 inline-block text-xs font-semibold text-crimson hover:underline">
                  Create Requester Account →
                </Link>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-crimson" />
              <div>
                <h4 className="text-sm font-bold text-ink">Safety & Screening</h4>
                <p className="mt-1 text-xs text-slate-600">
                  Learn how clinical crossmatching and BloodConnect verification work together.
                </p>
                <Link to="/about" className="mt-2 inline-block text-xs font-semibold text-crimson hover:underline">
                  Read Clinical Guidelines →
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <MedicalDisclaimerBanner />
          </div>
        </div>
      </section>
    </div>
  );
}
