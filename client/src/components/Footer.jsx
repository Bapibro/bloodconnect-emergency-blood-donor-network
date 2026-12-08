import { Link } from 'react-router-dom';
import { Droplet, ShieldAlert } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-crimson text-white">
                <Droplet className="h-4 w-4 fill-current" />
              </div>
              <span className="font-display text-base font-bold text-ink">
                Blood<span className="text-crimson">Connect</span>
              </span>
            </Link>
            <p className="mt-3 max-w-md text-sm text-slate-600">
              Every Drop Counts. Every Second Matters. A centralized emergency coordination network
              connecting willing donors, patients, and verified hospitals.
            </p>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>
                <strong>Medical Notice:</strong> BloodConnect coordinates donor discovery only. It
                does not certify medical eligibility or replace clinical screening, TTI testing, or
                blood bank crossmatching.
              </p>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/donors" className="hover:text-crimson">
                  Find Blood Donors
                </Link>
              </li>
              <li>
                <Link to="/hospitals" className="hover:text-crimson">
                  Hospital Directory
                </Link>
              </li>
              <li>
                <Link to="/requests" className="hover:text-crimson">
                  Emergency Requests
                </Link>
              </li>
              <li>
                <Link to="/requests/new" className="hover:text-crimson">
                  Create Blood Request
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-crimson">
                  How It Works
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Accounts & Help</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              <li>
                <Link to="/register/donor" className="hover:text-crimson">
                  Donor Registration
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-crimson">
                  Patient & Hospital Sign Up
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-crimson">
                  About BloodConnect
                </Link>
              </li>
              <li>
                <Link to="/support" className="hover:text-crimson">
                  Contact & Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} BloodConnect — Emergency Blood Donor Network.</p>
          <p>Privacy-first donor matching • Role-based access control</p>
        </div>
      </div>
    </footer>
  );
}
