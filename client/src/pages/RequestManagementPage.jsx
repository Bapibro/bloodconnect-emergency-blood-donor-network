import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import api from '../api/client';
import {
  COMPONENT_LABEL_MAP,
  STATUS_STYLES,
  URGENCY_STYLES,
  formatDate,
} from '../utils/constants';
import { ErrorAlert, LoadingState } from '../components/StateFeedback';

export default function RequestManagementPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const { data } = await api.get(`/admin/requests${params}`);
      setRequests(data.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleModerateStatus = async (id, status) => {
    try {
      await api.patch(`/admin/requests/${id}`, { status });
      await loadRequests();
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
            Emergency Request Management
          </h1>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field w-52"
        >
          <option value="">All Request Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Matching Donors">Matching Donors</option>
          <option value="Donor Responded">Donor Responded</option>
          <option value="Fulfilled">Fulfilled</option>
          <option value="Cancelled">Cancelled</option>
          <option value="Expired">Expired</option>
        </select>
      </div>

      <ErrorAlert message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingState label="Loading blood requests..." />
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Patient & Requester</th>
                  <th className="px-6 py-3">Blood & Component</th>
                  <th className="px-6 py-3">Hospital & City</th>
                  <th className="px-6 py-3">Urgency</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Moderate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => {
                  const urg = URGENCY_STYLES[r.urgencyLevel] || URGENCY_STYLES.standard;
                  return (
                    <tr key={r._id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <Link
                          to={`/requests/${r._id}`}
                          className="font-semibold text-ink hover:text-crimson"
                        >
                          {r.patientName}
                        </Link>
                        <p className="text-xs text-slate-500">
                          By {r.requester?.name || 'User'} ({r.requesterRole}) •{' '}
                          {formatDate(r.createdAt)}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <span className="rounded bg-crimson-light px-2 py-0.5 font-bold text-crimson">
                          {r.bloodGroup}
                        </span>
                        <p className="mt-1 text-slate-500">
                          {COMPONENT_LABEL_MAP[r.componentType]} ({r.unitsFulfilled}/{r.unitsRequired})
                        </p>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        <p className="font-medium text-ink">{r.hospitalName}</p>
                        <p className="text-slate-500">{r.city}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${urg.badge}`}
                        >
                          {urg.label}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            STATUS_STYLES[r.status] || ''
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <select
                          value={r.status}
                          onChange={(e) => handleModerateStatus(r._id, e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-ink"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Matching Donors">Matching Donors</option>
                          <option value="Donor Responded">Donor Responded</option>
                          <option value="Fulfilled">Fulfilled</option>
                          <option value="Cancelled">Cancelled</option>
                          <option value="Expired">Expired</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
