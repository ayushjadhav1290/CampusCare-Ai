import { useState } from 'react';
import { X, ShieldCheck, Loader2 } from 'lucide-react';
import api from '../api/client';

export default function ClaimModal({
  foundItem,
  lostItemId = '',
  matchCandidateId = '',
  onClose,
  onSuccess,
}) {
  const [ownershipProof, setOwnershipProof] = useState('');
  const [identifyingDetails, setIdentifyingDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!foundItem) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/claims', {
        foundItemId: foundItem._id,
        lostItemId: lostItemId || undefined,
        matchCandidateId: matchCandidateId || undefined,
        ownershipProof,
        identifyingDetails,
      });
      onSuccess?.(res.data.claim);
    } catch (err) {
      setError(
        err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Failed to submit ownership claim.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-brand-600" />
            <h3 className="font-semibold text-slate-900">Submit Ownership Claim</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <img
              src={foundItem.imageUrl}
              alt={foundItem.title}
              className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white"
            />
            <div className="min-w-0">
              <div className="font-semibold text-sm text-slate-900 truncate">
                {foundItem.title}
              </div>
              <div className="text-xs text-slate-500">
                {foundItem.category} · {foundItem.color}
              </div>
              <div className="text-xs text-slate-500 truncate">
                Found at: {foundItem.foundLocation}
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Proof of Ownership <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              minLength={10}
              value={ownershipProof}
              onChange={(e) => setOwnershipProof(e.target.value)}
              placeholder="Describe hidden details, contents inside, serial number, wallpaper, stickers, or purchase proof only the owner would know..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Additional Identifying Notes (Optional)
            </label>
            <input
              type="text"
              value={identifyingDetails}
              onChange={(e) => setIdentifyingDetails(e.target.value)}
              placeholder="e.g., Approximate time lost, preferred pickup availability"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit Claim for Verification
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
