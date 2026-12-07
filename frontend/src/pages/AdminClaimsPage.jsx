import { useEffect, useState } from 'react';
import { PackageCheck, CheckCircle2, XCircle, KeyRound, Loader2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ROLES } from '../constants/domain';
import StatusBadge from '../components/StatusBadge';

export default function AdminClaimsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;

  const [claims, setClaims] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState('');
  const [notesById, setNotesById] = useState({});
  const [codeInputs, setCodeInputs] = useState({});
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const loadClaims = async () => {
    setLoading(true);
    try {
      const res = await api.get('/claims/admin/queue', {
        params: { status: statusFilter },
      });
      setClaims(res.data.claims || []);
    } catch {
      setClaims([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleReview = async (claimId, decision, defaultLocation) => {
    setActingId(claimId);
    setFeedback({ type: '', text: '' });
    try {
      const res = await api.patch(`/claims/${claimId}/review`, {
        decision,
        reviewNotes: notesById[claimId] || '',
        pickupLocation: defaultLocation,
      });
      setFeedback({
        type: 'success',
        text:
          decision === 'approved'
            ? `Claim approved! Handover Code ${res.data.claim.handoverCode} sent to claimant.`
            : 'Claim rejected and claimant notified.',
      });
      await loadClaims();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Could not update claim.',
      });
    } finally {
      setActingId('');
    }
  };

  const handleRecover = async (claimId) => {
    setActingId(claimId);
    setFeedback({ type: '', text: '' });
    try {
      await api.patch(`/claims/${claimId}/recover`, {
        handoverCode: codeInputs[claimId] || '',
      });
      setFeedback({
        type: 'success',
        text: 'Handover verified! Item marked as successfully recovered.',
      });
      await loadClaims();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Handover code verification failed.',
      });
    } finally {
      setActingId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Ownership Claims & Handover Desk</h1>
          <p className="text-sm text-slate-500">
            Verify ownership proofs, issue handover codes, and confirm physical item recovery.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
        >
          <option value="all">All Claims</option>
          <option value="pending">Pending Verification</option>
          <option value="approved">Approved (Awaiting Pickup)</option>
          <option value="recovered">Recovered</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {feedback.text && (
        <div
          className={`p-3.5 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="h-52 bg-slate-200 rounded-2xl animate-pulse" />
      ) : claims.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <PackageCheck className="w-9 h-9 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-600">No ownership claims found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((c) => (
            <div
              key={c._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="font-bold text-slate-900">{c.foundItem?.title}</h3>
                  <p className="text-xs text-slate-500">
                    Claimant: <strong>{c.claimant?.name}</strong> ({c.claimant?.campusId} ·{' '}
                    {c.claimant?.email})
                  </p>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="grid md:grid-cols-12 gap-4 items-start">
                <div className="md:col-span-3">
                  <img
                    src={c.foundItem?.imageUrl}
                    alt={c.foundItem?.title}
                    className="w-full h-32 object-cover rounded-xl border border-slate-200 bg-slate-100"
                  />
                  <div className="text-[11px] text-slate-500 mt-1.5">
                    Custody: {c.foundItem?.custodyLocation}
                  </div>
                </div>

                <div className="md:col-span-9 space-y-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="font-semibold text-slate-700 mb-1">
                      Claimant&apos;s Ownership Proof
                    </div>
                    <p className="text-slate-800">{c.ownershipProof}</p>
                    {c.identifyingDetails && (
                      <p className="text-slate-500 mt-1">Notes: {c.identifyingDetails}</p>
                    )}
                  </div>

                  {c.lostItem?.privateProofNotes && (
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                      <div className="font-semibold text-amber-900 mb-1">
                        Original Lost Report Private Proof
                      </div>
                      <p className="text-amber-950">{c.lostItem.privateProofNotes}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Admin Approval Controls */}
              {isAdmin && c.status === 'pending' && (
                <div className="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-100">
                  <input
                    type="text"
                    value={notesById[c._id] || ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [c._id]: e.target.value }))
                    }
                    placeholder="Verification notes or pickup instructions..."
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <div className="flex gap-2">
                    <button
                      disabled={actingId === c._id}
                      onClick={() => handleReview(c._id, 'rejected', c.foundItem?.custodyLocation)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Claim
                    </button>
                    <button
                      disabled={actingId === c._id}
                      onClick={() => handleReview(c._id, 'approved', c.foundItem?.custodyLocation)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold"
                    >
                      {actingId === c._id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      Approve & Issue Handover Code
                    </button>
                  </div>
                </div>
              )}

              {/* Handover Confirmation Controls (Admin or Staff/Security) */}
              {c.status === 'approved' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 bg-emerald-50/50 p-3.5 rounded-xl">
                  <div className="text-xs text-emerald-900">
                    <span className="font-semibold">Awaiting Physical Pickup</span> · Expected
                    Code: <code className="font-bold px-1.5 py-0.5 bg-white rounded border">{c.handoverCode}</code>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={codeInputs[c._id] || ''}
                      onChange={(e) =>
                        setCodeInputs((prev) => ({ ...prev, [c._id]: e.target.value }))
                      }
                      placeholder="Enter 6-char code"
                      className="w-40 rounded-xl border border-slate-300 px-3 py-1.5 text-xs uppercase tracking-wider bg-white outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      disabled={actingId === c._id}
                      onClick={() => handleRecover(c._id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Confirm Recovery
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
