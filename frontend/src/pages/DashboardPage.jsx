import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  AlertCircle,
  Search,
  Sparkles,
  ShieldCheck,
  PackageCheck,
  BrainCircuit,
  ArrowRight,
  Clock,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../constants/domain';
import StatusBadge from '../components/StatusBadge';

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [recentFound, setRecentFound] = useState([]);
  const [adminAnalytics, setAdminAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const isStaffOrAdmin =
    user?.role === ROLES.ADMIN || user?.role === ROLES.STAFF_SECURITY;

  useEffect(() => {
    const load = async () => {
      try {
        const requests = [api.get('/dashboard/summary')];
        if (isStaffOrAdmin) requests.push(api.get('/admin/analytics'));
        const [sumRes, adminRes] = await Promise.all(requests);
        setSummary(sumRes.data.summary);
        setRecentFound(sumRes.data.recentFound || []);
        if (adminRes) setAdminAnalytics(adminRes.data);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isStaffOrAdmin]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 bg-slate-200 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-slate-200 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
            {ROLE_LABELS[user?.role]} · {user?.campusId}
          </span>
          <h1 className="text-2xl font-bold mt-2">Welcome back, {user?.name}</h1>
          <p className="text-sm text-slate-300 mt-1">
            {isStaffOrAdmin
              ? 'Monitor campus lost-and-found operations, verify AI matches, and coordinate item handovers.'
              : 'Report lost or found belongings, browse campus inventory, and track AI-verified matches.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/report-found"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Report Found
          </Link>
          <Link
            to="/report-lost"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-sm font-semibold border border-white/15 transition-colors"
          >
            <AlertCircle className="w-4 h-4" />
            Report Lost
          </Link>
        </div>
      </div>

      {/* Staff / Admin Command Metrics */}
      {isStaffOrAdmin && adminAnalytics && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Operations & AI Queue Overview
            </h2>
            <span className="text-xs text-slate-500">
              AI Microservice:{' '}
              <strong className="text-emerald-600">
                {adminAnalytics.aiHealth?.status === 'ok'
                  ? `Online (${adminAnalytics.aiHealth?.mode})`
                  : 'Offline'}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              to="/admin/matches"
              className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-brand-300 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                Pending AI Matches
                <BrainCircuit className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {adminAnalytics.metrics.pendingMatches}
              </div>
              <div className="text-xs text-brand-600 mt-1 inline-flex items-center gap-1">
                Review queue <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            <Link
              to="/admin/claims"
              className="bg-white rounded-2xl border border-slate-200 p-4 hover:border-brand-300 transition-colors"
            >
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                Pending Claims
                <ShieldCheck className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {adminAnalytics.metrics.pendingClaims}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {adminAnalytics.metrics.approvedClaims} ready for pickup
              </div>
            </Link>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                Items Recovered
                <PackageCheck className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-bold text-emerald-600 mt-2">
                {adminAnalytics.metrics.recoveredFound}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {adminAnalytics.metrics.recoveryRate}% campus recovery rate
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
                Active Catalog
                <Search className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-2">
                {adminAnalytics.metrics.totalFound}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                {adminAnalytics.metrics.totalLost} lost reports filed
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Personal Metrics */}
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500 mb-3">
          Your Activity
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            to="/matches"
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              Verified AI Matches
              <Sparkles className="w-4 h-4 text-brand-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {summary?.myApprovedMatchesCount ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {summary?.myPendingAdminMatchesCount ?? 0} awaiting admin review
            </div>
          </Link>

          <Link
            to="/matches"
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              My Lost Reports
              <AlertCircle className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {summary?.myLostCount ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-1">Tracked by AI matcher</div>
          </Link>

          <Link
            to="/claims"
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              My Ownership Claims
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {summary?.myClaimsCount ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-1">View status & handover code</div>
          </Link>

          <Link
            to="/browse"
            className="bg-white rounded-2xl border border-slate-200 p-4 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              Campus Found Items
              <Search className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">
              {summary?.campusAvailableFoundCount ?? 0}
            </div>
            <div className="text-xs text-brand-600 mt-1">Browse catalog</div>
          </Link>
        </div>
      </div>

      {/* Recently Found Items */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-semibold text-slate-900">Recently Logged Found Items</h3>
            <p className="text-xs text-slate-500">
              AI-validated items currently held across campus desks
            </p>
          </div>
          <Link
            to="/browse"
            className="text-xs font-semibold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
          >
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentFound.length === 0 ? (
          <p className="text-sm text-slate-500 py-6 text-center">No found items logged yet.</p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentFound.map((item) => (
              <Link
                key={item._id}
                to="/browse"
                className="group rounded-xl border border-slate-200 overflow-hidden hover:border-brand-300 transition-colors bg-slate-50/40"
              >
                <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-brand-600 truncate">
                      {item.category}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h4 className="font-semibold text-sm text-slate-900 mt-1 truncate">
                    {item.title}
                  </h4>
                  <div className="flex items-center gap-1 text-xs text-slate-500 mt-1 truncate">
                    <Clock className="w-3 h-3 shrink-0" />
                    {item.foundLocation}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
