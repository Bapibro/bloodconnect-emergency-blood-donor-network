import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Droplet,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, unreadCount, logout, getDashboardPath } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-crimson-light text-crimson' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-crimson text-white shadow-sm">
            <Droplet className="h-5 w-5 fill-current" />
          </div>
          <div>
            <span className="font-display text-lg font-extrabold tracking-tight text-ink">
              Blood<span className="text-crimson">Connect</span>
            </span>
            <p className="hidden text-[10px] font-medium uppercase tracking-wider text-slate-400 sm:block">
              Emergency Donor Network
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          <NavLink to="/donors" className={navLinkClass}>
            Find Donors
          </NavLink>
          <NavLink to="/hospitals" className={navLinkClass}>
            Hospitals
          </NavLink>
          <NavLink to="/requests" className={navLinkClass}>
            Emergency Requests
          </NavLink>
          <NavLink to="/how-it-works" className={navLinkClass}>
            How It Works
          </NavLink>
          <NavLink to="/ai-assistant" className={navLinkClass}>
            AI Assistant
          </NavLink>
          <NavLink to="/about" className={navLinkClass}>
            About
          </NavLink>
          <NavLink to="/support" className={navLinkClass}>
            Support
          </NavLink>
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {user ? (
            <>
              {(user.role === 'patient' || user.role === 'hospital' || user.role === 'admin') && (
                <Link to="/requests/new" className="btn-primary py-2">
                  <PlusCircle className="h-4 w-4" />
                  Request Blood
                </Link>
              )}

              <Link
                to="/notifications"
                className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-ink"
                title="Notification Center"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-crimson px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <Link to={getDashboardPath()} className="btn-secondary py-2">
                {user.role === 'admin' ? (
                  <ShieldCheck className="h-4 w-4 text-crimson" />
                ) : (
                  <LayoutDashboard className="h-4 w-4 text-crimson" />
                )}
                Dashboard
              </Link>

              <Link
                to={user.role === 'hospital' ? '/hospital/profile' : '/profile'}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-ink hover:bg-slate-100"
                title="Profile"
              >
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-slate-500" />
                  {user.name.split(' ')[0]}
                  <span className="rounded bg-white px-1.5 py-0.5 text-[10px] uppercase text-crimson border border-slate-200">
                    {user.role}
                  </span>
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="rounded-xl p-2 text-slate-500 transition hover:bg-red-50 hover:text-crimson"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-secondary py-2">
                Sign In
              </Link>
              <Link to="/register/donor" className="btn-primary py-2">
                Become a Donor
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-xl border border-slate-200 p-2 text-slate-700 lg:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/donors" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Find Blood Donors
            </NavLink>
            <NavLink to="/hospitals" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Hospital Directory
            </NavLink>
            <NavLink to="/requests" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Emergency Requests
            </NavLink>
            <NavLink to="/how-it-works" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              How It Works
            </NavLink>
            <NavLink to="/ai-assistant" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              AI Assistant
            </NavLink>
            <NavLink to="/about" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              About BloodConnect
            </NavLink>
            <NavLink to="/support" className={navLinkClass} onClick={() => setMobileOpen(false)}>
              Contact & Support
            </NavLink>
          </div>
          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {user ? (
              <>
                <Link
                  to={getDashboardPath()}
                  className="btn-primary w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  Dashboard ({user.role})
                </Link>
                <div className="grid grid-cols-3 gap-2">
                  <Link
                    to="/notifications"
                    className="btn-secondary px-2 text-xs"
                    onClick={() => setMobileOpen(false)}
                  >
                    Alerts ({unreadCount})
                  </Link>
                  <Link
                    to={user.role === 'hospital' ? '/hospital/profile' : '/profile'}
                    className="btn-secondary px-2 text-xs"
                    onClick={() => setMobileOpen(false)}
                  >
                    Profile
                  </Link>
                  <button type="button" onClick={handleLogout} className="btn-danger-outline px-2 text-xs">
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link
                  to="/register/donor"
                  className="btn-primary w-full"
                  onClick={() => setMobileOpen(false)}
                >
                  Register as Donor
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/register"
                    className="btn-secondary"
                    onClick={() => setMobileOpen(false)}
                  >
                    Sign Up
                  </Link>
                  <Link to="/login" className="btn-secondary" onClick={() => setMobileOpen(false)}>
                    Sign In
                  </Link>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
