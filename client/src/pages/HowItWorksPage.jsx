import { Link } from 'react-router-dom';
import { BellRing, CheckCircle, ClipboardList, SearchCheck, UserPlus } from 'lucide-react';

const STEPS = [
  {
    icon: UserPlus,
    title: '1. Role-Specific Onboarding',
    desc: 'Donors register with blood group, age, location, and self-reported availability. Patients and hospitals register with verified contact details and hospital credentials.',
  },
  {
    icon: ClipboardList,
    title: '2. Emergency Request Creation',
    desc: 'A patient or verified hospital submits an emergency request specifying patient name, blood group, blood component (RBC, Plasma, Whole Blood, Platelets), units, urgency, and location.',
  },
  {
    icon: SearchCheck,
    title: '3. Smart Compatibility & Radius Matching',
    desc: 'BloodConnect immediately computes compatible donor blood groups for the requested component, evaluates baseline 56-day cooldown readiness, and ranks nearby available donors.',
  },
  {
    icon: BellRing,
    title: '4. Instant Donor Alerts & Consented Response',
    desc: 'Matching donors receive in-app (and real-time Socket.IO) notifications. When a donor accepts, they choose whether to consent to share their phone number with the requester.',
  },
  {
    icon: CheckCircle,
    title: '5. Blood Bank Screening & Fulfillment',
    desc: 'Donor and hospital coordinate at the licensed blood bank for clinical screening and crossmatching. Once units are donated, the request is marked Fulfilled and the donor enters cooldown.',
  },
];

export default function HowItWorksPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <span className="text-xs font-bold uppercase tracking-wider text-crimson">Workflow</span>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-ink sm:text-4xl">
        How BloodConnect Coordinates Emergencies
      </h1>
      <p className="mt-3 max-w-2xl text-base text-slate-600">
        From urgent request broadcast to verified donation tracking, every stage has clear status
        transitions and safeguards.
      </p>

      <div className="mt-10 space-y-5">
        {STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <div key={step.title} className="card flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-crimson-light text-crimson">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-ink">{step.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-10 card bg-slate-50">
        <h3 className="text-base font-bold text-ink">Request Lifecycle Statuses</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {[
            ['Pending', 'Request logged; awaiting compatible donor match.'],
            ['Matching Donors', 'Compatible nearby donors identified and notified.'],
            ['Donor Responded', 'One or more compatible donors accepted the request.'],
            ['Fulfilled', 'Required units received and donation recorded.'],
            ['Cancelled', 'Requester or hospital closed the request as no longer needed.'],
            ['Expired', 'Required date elapsed without fulfillment.'],
          ].map(([label, desc]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-white p-3.5">
              <span className="text-xs font-bold text-crimson">{label}</span>
              <p className="mt-1 text-xs text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/register/donor" className="btn-primary">
          Register as Donor
        </Link>
        <Link to="/requests/new" className="btn-secondary">
          Create Blood Request
        </Link>
      </div>
    </div>
  );
}
