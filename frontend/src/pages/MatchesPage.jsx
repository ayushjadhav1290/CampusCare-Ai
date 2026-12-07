import { useEffect, useState } from 'react';
import { Sparkles, ShieldCheck, Clock, MapPin, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';
import ClaimModal from '../components/ClaimModal';

export default function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [pendingAdminCount, setPendingAdminCount] = useState(0);
  const [lostItems, setLostItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimContext, setClaimContext] = useState(null);
  const [banner, setBanner] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [mRes, lRes] = await Promise.all([
        api.get('/matches/my'),
        api.get('/items/lost', { params: { scope: 'mine' } }),
      ]);
      setMatches(mRes.data.matches || []);
      setPendingAdminCount(mRes.data.pendingAdminCount || 0);
      setLostItems(lRes.data.items || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Potential Matches & Lost Reports</h1>
        <p className="text-sm text-slate-500 mt-1">
          View administrator-verified AI matches for your lost belongings and track report progress.
        </p>
      </div>

      {banner && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {pendingAdminCount > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-600 shrink-0" />
          <div className="text-sm text-amber-900">
            <strong>{pendingAdminCount}</strong> high-scoring AI candidate match(es) for your lost
            items are currently under administrator verification. You will be notified as soon as
            they are approved.
          </div>
        </div>
      )}

      {/* Approved Matches */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Admin-Approved AI Matches ({matches.length})
        </h2>

        {loading ? (
          <div className="h-40 bg-slate-200 rounded-2xl animate-pulse" />
        ) : matches.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
            <Sparkles className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">
              No admin-approved matches yet.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              When an administrator verifies an AI match for one of your lost reports, it will
              appear here with full claim actions.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {matches.map((m) => {
              const scorePct = Math.round((m.scores?.overallScore || 0) * 100);
              return (
                <div
                  key={m._id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid md:grid-cols-12 gap-5 items-center"
                >
                  <div className="md:col-span-3">
                    <img
                      src={m.foundItem?.imageUrl}
                      alt={m.foundItem?.title}
                      className="w-full h-40 object-cover rounded-xl border border-slate-200 bg-slate-100"
                    />
                  </div>
                  <div className="md:col-span-6 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        <Sparkles className="w-3.5 h-3.5" />
                        {scorePct}% AI Match
                      </span>
                      <StatusBadge status={m.status} />
                    </div>
                    <h3 className="font-bold text-lg text-slate-900">{m.foundItem?.title}</h3>
                    <p className="text-xs text-slate-500">
                      Matched to your lost report:{' '}
                      <span className="font-semibold text-slate-700">{m.lostItem?.title}</span>
                    </p>
                    <p className="text-xs text-slate-600">{m.foundItem?.description}</p>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      Found at {m.foundItem?.foundLocation} · Held at{' '}
                      {m.foundItem?.custodyLocation}
                    </div>
                    {m.explanation?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {m.explanation.map((exp, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px]"
                          >
                            {exp}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="md:col-span-3 flex flex-col items-end justify-center gap-2">
                    {m.status === 'approved' ? (
                      <button
                        onClick={() =>
                          setClaimContext({
                            foundItem: m.foundItem,
                            lostItemId: m.lostItem?._id,
                            matchCandidateId: m._id,
                          })
                        }
                        className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Submit Ownership Claim
                      </button>
                    ) : (
                      <span className="text-xs font-medium text-slate-500">
                        Claim status tracked under My Claims
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* My Lost Reports List */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          My Lost Item Reports ({lostItems.length})
        </h2>
        {lostItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
            You have not submitted any lost item reports.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {lostItems.map((item) => (
              <div
                key={item._id}
                className="bg-white rounded-2xl border border-slate-200 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                    <h4 className="font-semibold text-sm text-slate-900 truncate">{item.title}</h4>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                  <div className="text-xs text-slate-400">
                    {item.category} · {item.color} · Last seen: {item.lastSeenLocation}
                  </div>
                </div>
                <StatusBadge status={item.status} className="shrink-0" />
              </div>
            ))}
          </div>
        )}
      </div>

      {claimContext && (
        <ClaimModal
          foundItem={claimContext.foundItem}
          lostItemId={claimContext.lostItemId}
          matchCandidateId={claimContext.matchCandidateId}
          onClose={() => setClaimContext(null)}
          onSuccess={() => {
            setClaimContext(null);
            setBanner('Ownership claim submitted! Check My Claims for verification updates.');
            loadData();
          }}
        />
      )}
    </div>
  );
}
