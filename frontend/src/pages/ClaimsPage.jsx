import { useEffect, useState } from 'react';
import { ShieldCheck, KeyRound, MapPin, CheckCircle2 } from 'lucide-react';
import api from '../api/client';
import StatusBadge from '../components/StatusBadge';

export default function ClaimsPage() {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/claims/my')
      .then((res) => setClaims(res.data.claims || []))
      .catch(() => setClaims([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Ownership Claims</h1>
        <p className="text-sm text-slate-500 mt-1">
          Track claim verification, view your secure handover code once approved, and confirm
          item recovery.
        </p>
      </div>

      {loading ? (
        <div className="h-44 bg-slate-200 rounded-2xl animate-pulse" />
      ) : claims.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-medium text-slate-600">No ownership claims submitted yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((c) => (
            <div
              key={c._id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row gap-5"
            >
              <img
                src={c.foundItem?.imageUrl}
                alt={c.foundItem?.title}
                className="w-full md:w-40 h-32 object-cover rounded-xl border border-slate-200 bg-slate-100 shrink-0"
              />
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-base text-slate-900">{c.foundItem?.title}</h3>
                  <StatusBadge status={c.status} />
                </div>
                <p className="text-xs text-slate-600">
                  <strong>Submitted Proof:</strong> {c.ownershipProof}
                </p>
                {c.reviewNotes && (
                  <p className="text-xs text-slate-500">
                    <strong>Admin Notes:</strong> {c.reviewNotes}
                  </p>
                )}

                {c.status === 'approved' && c.handoverCode && (
                  <div className="mt-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                        <KeyRound className="w-4 h-4 text-emerald-600" />
                        Claim Verified! Present this code at pickup:
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-emerald-800">
                        <MapPin className="w-3.5 h-3.5" />
                        {c.pickupLocation}
                      </div>
                      {c.pickupInstructions && (
                        <div className="text-[11px] text-emerald-700">{c.pickupInstructions}</div>
                      )}
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-white border-2 border-emerald-300 text-center">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                        Handover Code
                      </div>
                      <div className="text-xl font-extrabold tracking-widest text-emerald-700">
                        {c.handoverCode}
                      </div>
                    </div>
                  </div>
                )}

                {c.status === 'recovered' && (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 bg-teal-50 px-3 py-1.5 rounded-lg border border-teal-200">
                    <CheckCircle2 className="w-4 h-4" />
                    Recovered on {new Date(c.recoveredAt).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
