import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert, ShieldCheck, UserX } from 'lucide-react';
import api from '../api/client';
import { ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set('role', roleFilter);
      if (search.trim()) params.set('search', search.trim());
      if (onlyFlagged) params.set('flagged', 'true');

      const [userRes, hospRes] = await Promise.all([
        api.get(`/admin/users?${params.toString()}`),
        api.get('/admin/hospitals'),
      ]);
      setUsers(userRes.data.users || []);
      setHospitals(hospRes.data.hospitals || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search, onlyFlagged]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleSuspend = async (userId, isSuspended) => {
    try {
      await api.patch(`/admin/users/${userId}`, { isSuspended });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const clearReports = async (userId) => {
    try {
      await api.patch(`/admin/users/${userId}`, { clearReports: true, isSuspended: false });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateDonorVerification = async (donorProfileId, verificationStatus) => {
    try {
      await api.patch(`/admin/donors/${donorProfileId}/verify`, { verificationStatus });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateHospitalVerification = async (hospitalId, verificationStatus) => {
    try {
      await api.patch(`/admin/hospitals/${hospitalId}/verify`, { verificationStatus });
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-crimson"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Admin Analytics
          </Link>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">
            User & Hospital Management
          </h1>
        </div>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {/* Filters */}
      <div className="card grid gap-4 sm:grid-cols-4">
        <div>
          <label className="label-text">Filter by Role</label>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input-field"
          >
            <option value="">All Roles</option>
            <option value="donor">Donors</option>
            <option value="patient">Patients</option>
            <option value="hospital">Hospitals</option>
            <option value="admin">Administrators</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label-text">Search Name or Email</label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search accounts..."
            className="input-field"
          />
        </div>
        <div className="flex items-end pb-2">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={onlyFlagged}
              onChange={(e) => setOnlyFlagged(e.target.checked)}
            />
            Show Flagged / Suspended Only
          </label>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading platform users..." />
      ) : (
        <>
          <div className="card overflow-hidden p-0">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-bold text-ink">Users & Donors ({users.length})</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">User</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3">Verification / Flags</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <p className="font-semibold text-ink">{u.name}</p>
                        <p className="text-xs text-slate-500">
                          {u.email} • {u.phone}
                        </p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold uppercase text-slate-700">
                          {u.role}
                        </span>
                        {u.donorProfile && (
                          <span className="ml-1.5 rounded bg-crimson-light px-2 py-0.5 text-xs font-bold text-crimson">
                            {u.donorProfile.bloodGroup}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {u.donorProfile && (
                          <span className="mr-2 capitalize text-slate-700">
                            Donor: <strong>{u.donorProfile.verificationStatus}</strong>
                          </span>
                        )}
                        {u.reportedCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                            <ShieldAlert className="h-3 w-3" />
                            {u.reportedCount} report(s)
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {u.isSuspended ? (
                          <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-semibold text-red-800">
                            Suspended
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-clinical">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5 text-xs">
                          {u.donorProfile && u.donorProfile.verificationStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDonorVerification(u.donorProfile._id, 'verified')
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700"
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Verify Donor
                            </button>
                          )}
                          {u.reportedCount > 0 && (
                            <button
                              type="button"
                              onClick={() => clearReports(u._id)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700"
                            >
                              Clear Reports
                            </button>
                          )}
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => toggleSuspend(u._id, !u.isSuspended)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold ${
                                u.isSuspended
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border border-red-200 bg-red-50 text-red-700'
                              }`}
                            >
                              <UserX className="h-3 w-3" />
                              {u.isSuspended ? 'Restore' : 'Suspend'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Hospital Accounts Section */}
          <div className="card overflow-hidden p-0">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-bold text-ink">
                Hospital Verification Directory ({hospitals.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Hospital Name</th>
                    <th className="px-6 py-3">Registration #</th>
                    <th className="px-6 py-3">City</th>
                    <th className="px-6 py-3">Verification</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hospitals.map((h) => (
                    <tr key={h._id}>
                      <td className="px-6 py-4 font-semibold text-ink">{h.hospitalName}</td>
                      <td className="px-6 py-4 text-xs text-slate-600">{h.registrationNumber}</td>
                      <td className="px-6 py-4 text-xs text-slate-600">{h.location?.city}</td>
                      <td className="px-6 py-4 text-xs capitalize">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            h.verificationStatus === 'verified'
                              ? 'bg-emerald-50 text-emerald-clinical'
                              : h.verificationStatus === 'rejected'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {h.verificationStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right text-xs">
                        <div className="inline-flex gap-2">
                          {h.verificationStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => updateHospitalVerification(h._id, 'verified')}
                              className="rounded-lg bg-emerald-clinical px-2.5 py-1 font-semibold text-white"
                            >
                              Verify
                            </button>
                          )}
                          {h.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => updateHospitalVerification(h._id, 'rejected')}
                              className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
