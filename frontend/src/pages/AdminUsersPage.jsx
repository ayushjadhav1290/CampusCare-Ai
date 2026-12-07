import { useEffect, useState } from 'react';
import { Users, ShieldAlert, BarChart3 } from 'lucide-react';
import api from '../api/client';
import { ROLES, ROLE_LABELS } from '../constants/domain';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, lRes, aRes] = await Promise.all([
        api.get('/admin/users'),
        api.get('/admin/audit-logs'),
        api.get('/admin/analytics'),
      ]);
      setUsers(uRes.data.users || []);
      setLogs(lRes.data.logs || []);
      setAnalytics(aRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const changeRole = async (userId, role) => {
    const subRole =
      role === ROLES.ADMIN ? 'admin' : role === ROLES.STAFF_SECURITY ? 'security' : 'student';
    await api.patch(`/admin/users/${userId}/role`, { role, subRole });
    await loadAll();
  };

  const toggleStatus = async (userId, currentActive) => {
    await api.patch(`/admin/users/${userId}/status`, { isActive: !currentActive });
    await loadAll();
  };

  if (loading) {
    return <div className="h-64 bg-slate-200 rounded-2xl animate-pulse" />;
  }

  const maxCat = Math.max(1, ...(analytics?.categoryBreakdown?.map((c) => c.count) || [1]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Users, Analytics & Security Audit Logs
        </h1>
        <p className="text-sm text-slate-500">
          Manage role-based access control and inspect immutable system audit events.
        </p>
      </div>

      {/* Category Distribution */}
      {analytics?.categoryBreakdown?.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm mb-4">
            <BarChart3 className="w-4 h-4 text-brand-600" />
            Found Item Distribution by Category
          </div>
          <div className="space-y-2.5">
            {analytics.categoryBreakdown.map((c) => (
              <div key={c.category} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-4 sm:col-span-3 font-medium text-slate-700 truncate">
                  {c.category}
                </div>
                <div className="col-span-6 sm:col-span-8 bg-slate-100 h-3 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-brand-600 rounded-full"
                    style={{ width: `${Math.round((c.count / maxCat) * 100)}%` }}
                  />
                </div>
                <div className="col-span-2 sm:col-span-1 text-right font-bold text-slate-800">
                  {c.count}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* User Management */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2 font-semibold text-slate-900 text-sm">
          <Users className="w-4 h-4 text-brand-600" />
          Registered Campus Accounts ({users.length})
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
            <tr>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Campus ID & Dept</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{u.name}</div>
                  <div className="text-slate-500">{u.email}</div>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  <div>{u.campusId}</div>
                  <div className="text-slate-400">{u.department}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={u.role}
                    onChange={(e) => changeRole(u.id, e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white outline-none"
                  >
                    {Object.values(ROLES).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    onClick={() => toggleStatus(u.id, u.isActive)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                      u.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                    }`}
                  >
                    {u.isActive ? 'Active' : 'Deactivated'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Audit Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2 font-semibold text-slate-900 text-sm">
          <ShieldAlert className="w-4 h-4 text-brand-600" />
          Recent Security Audit Logs
        </div>
        <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto text-xs">
          {logs.map((log) => (
            <div key={log._id} className="px-5 py-3 flex items-center justify-between gap-4">
              <div>
                <span className="font-semibold text-slate-900">{log.action}</span>{' '}
                <span className="text-slate-500">
                  by {log.actor?.name || 'System'} ({log.targetType})
                </span>
              </div>
              <span className="text-slate-400 shrink-0">
                {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
