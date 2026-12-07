import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldAlert, Stethoscope } from 'lucide-react';
import { MedicalDisclaimerBanner } from '../components/StateFeedback';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <span className="text-xs font-bold uppercase tracking-wider text-crimson">
        About BloodConnect
      </span>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-ink sm:text-4xl">
        Closing the critical gap between blood emergencies and compatible donors.
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        During trauma care, major surgery, and acute hematological emergencies, locating compatible
        voluntary donors quickly can be chaotic and fragmented. BloodConnect provides a structured,
        privacy-respecting emergency coordination network uniting donors, patients, hospitals, and
        platform administrators.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="card">
          <div className="flex items-center gap-2.5 text-crimson">
            <Stethoscope className="h-5 w-5" />
            <h2 className="text-lg font-bold text-ink">Component-Aware Compatibility</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Unlike simplistic tools that apply one lookup table to every request, BloodConnect
            separates blood component compatibility rules:
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-clinical" />
              <span>
                <strong>Red Blood Cells (RBC):</strong> O- is universal RBC donor; AB+ is universal
                RBC recipient.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-clinical" />
              <span>
                <strong>Plasma (FFP):</strong> Inverted ABO rules—AB is the universal plasma donor
                and O is the universal plasma recipient.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-clinical" />
              <span>
                <strong>Whole Blood:</strong> Matched ABO-identically to avoid donor plasma antibody
                reactions.
              </span>
            </li>
          </ul>
        </div>

        <div className="card">
          <div className="flex items-center gap-2.5 text-crimson">
            <Lock className="h-5 w-5" />
            <h2 className="text-lg font-bold text-ink">Privacy & Consent Architecture</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Medical coordination requires personal trust. BloodConnect enforces strict data
            minimization:
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-clinical" />
              <span>Donor phone numbers and emails are hidden from public donor searches.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-clinical" />
              <span>
                Contact details are revealed only when a donor accepts a request and explicitly checks
                consent to share contact information.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-clinical" />
              <span>
                Hospital accounts undergo administrator verification against their registration
                number.
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-8 card border-amber-200 bg-amber-50/50">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <h3 className="text-base font-bold text-ink">Medical & Regulatory Boundaries</h3>
            <p className="mt-2 text-sm text-slate-700">
              Registering as a donor on BloodConnect reflects voluntary willingness and self-reported
              baseline indicators (such as age 18–65, weight ≥ 50 kg, and a 56-day interval since the
              last recorded donation). It <strong>never</strong> certifies medical eligibility. Every
              donation must undergo formal hemoglobin checks, medical history screening, infectious
              disease testing, and laboratory crossmatching by a licensed blood bank.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <MedicalDisclaimerBanner />
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/how-it-works" className="btn-primary">
          Explore How It Works
        </Link>
        <Link to="/support" className="btn-secondary">
          Contact Support Team
        </Link>
      </div>
    </div>
  );
}
