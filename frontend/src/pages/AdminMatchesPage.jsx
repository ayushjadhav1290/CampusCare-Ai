import { useEffect, useState } from 'react';
import { BrainCircuit, CheckCircle2, XCircle, Sparkles, MapPin, Loader2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../constants/domain';
import StatusBadge from '../components/StatusBadge';

export default function AdminMatchesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;

  const [matches, setMatches] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending_admin');
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState('');
  const [notesById, setNotesById] = useState({});

  const loadQueue = async () => {
    setLoading(true);
    try {
      const res = await api.get('/matches/admin/queue', {
        params: { status: statusFilter },
      });
      setMatches(res.data.matches || []);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleDecision = async (matchId, decision) => {
    setActingId(matchId);
    try {
      await api.patch(`/matches/${matchId}/review`, {
        decision,
        reviewNotes: notesById[matchId] || '',
      });
      await loadQueue();
    } finally {
      setActingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Match Review Queue</h1>
          <p className="text-sm text-slate-500">
            Verify high-scoring CLIP + Sentence-Transformer candidates before notifying the owner.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
        >
          <option value="pending_admin">Pending Admin Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="all">All Matches</option>
        </select>
      </div>

      {loading ? (
        <div className="h-56 bg-slate-200 rounded-2xl animate-pulse" />
      ) : matches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <BrainCircuit className="w-9 h-9 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-600">
            No AI match candidates in this queue.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((m) => {
            const overall = Math.round((m.scores?.overallScore || 0) * 100);
            const visual =
              m.scores?.visualScore !== null && m.scores?.visualScore !== undefined
                ? `${Math.round(m.scores.visualScore * 100)}%`
                : 'N/A (No lost photo)';
            const text = `${Math.round((m.scores?.textScore || 0) * 100)}%`;
            const meta = `${Math.round((m.scores?.metadataScore || 0) * 100)}%`;

            return (
              <div
                key={m._id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                      <Sparkles className="w-3.5 h-3.5" />
                      {overall}% Overall Match
                    </span>
                    <span className="text-xs text-slate-500">
                      Visual (CLIP): <strong>{visual}</strong> · Semantic Text:{' '}
                      <strong>{text}</strong> · Metadata: <strong>{meta}</strong>
                    </span>
                  </div>
                  <StatusBadge status={m.status} />
                </div>

                {/* Side by Side Comparison */}
                <div className="grid md:grid-cols-2 gap-4">
                  {/* Lost Report */}
                  <div className="rounded-xl bg-amber-50/50 border border-amber-200/80 p-4 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                      Lost Item Report (Owner: {m.lostItem?.reportedBy?.name})
                    </div>
                    <div className="flex gap-3">
                      {m.lostItem?.exampleImageUrl && (
                        <img
                          src={m.lostItem.exampleImageUrl}
                          alt="Lost reference"
                          className="w-20 h-20 rounded-lg object-cover border border-amber-200 bg-white shrink-0"
                        />
                      )}
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{m.lostItem?.title}</h4>
                        <p className="text-xs text-slate-600 mt-1">{m.lostItem?.description}</p>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 space-y-0.5 pt-1">
                      <div>
                        <strong>Category / Color / Brand:</strong> {m.lostItem?.category} ·{' '}
                        {m.lostItem?.color} · {m.lostItem?.brand}
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        Last seen: {m.lostItem?.lastSeenLocation}
                      </div>
                      {m.lostItem?.privateProofNotes && (
                        <div className="mt-1 p-2 rounded-lg bg-white border border-amber-200 text-[11px] text-slate-700">
                          <strong>Owner Private Proof Note:</strong> {m.lostItem.privateProofNotes}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Found Item */}
                  <div className="rounded-xl bg-emerald-50/40 border border-emerald-200/80 p-4 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                      Found Item (Reported by: {m.foundItem?.reportedBy?.name})
                    </div>
                    <div className="flex gap-3">
                      <img
                        src={m.foundItem?.imageUrl}
                        alt={m.foundItem?.title}
                        className="w-24 h-24 rounded-lg object-cover border border-emerald-200 bg-white shrink-0"
                      />
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">{m.foundItem?.title}</h4>
                        <p className="text-xs text-slate-600 mt-1">{m.foundItem?.description}</p>
                      </div>
                    </div>
                    <div className="text-xs text-slate-600 space-y-0.5 pt-1">
                      <div>
                        <strong>Category / Color / Brand:</strong> {m.foundItem?.category} ·{' '}
                        {m.foundItem?.color} · {m.foundItem?.brand}
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        Found at: {m.foundItem?.foundLocation} (Custody:{' '}
                        {m.foundItem?.custodyLocation})
                      </div>
                      {m.foundItem?.distinctiveFeatures && (
                        <div>
                          <strong>Features:</strong> {m.foundItem.distinctiveFeatures}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Explanations */}
                {m.explanation?.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {m.explanation.map((exp, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs"
                      >
                        {exp}
                      </span>
                    ))}
                  </div>
                )}

                {isAdmin && m.status === 'pending_admin' && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      value={notesById[m._id] || ''}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [m._id]: e.target.value }))
                      }
                      placeholder="Optional admin verification notes..."
                      className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={actingId === m._id}
                        onClick={() => handleDecision(m._id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold disabled:opacity-60"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                      <button
                        disabled={actingId === m._id}
                        onClick={() => handleDecision(m._id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold disabled:opacity-60"
                      >
                        {actingId === m._id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-4 h-4" />
                        )}
                        Approve & Notify Owner
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
