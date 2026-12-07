import { CheckCircle2, AlertTriangle, XCircle, Cpu, Eye, Sparkles } from 'lucide-react';

export default function AiValidationCard({ validation }) {
  if (!validation) return null;

  const accepted = validation.accepted;
  const qualityPct = Math.round((validation.qualityScore || 0) * 100);
  const consistencyPct = Math.round((validation.consistencyScore || 0) * 100);

  return (
    <div
      className={`rounded-xl border p-4 ${
        accepted
          ? 'bg-emerald-50/70 border-emerald-200'
          : 'bg-rose-50/80 border-rose-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {accepted ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
          )}
          <div>
            <h4 className="text-sm font-semibold text-slate-900">
              {accepted ? 'AI Validation Passed' : 'AI Validation Rejected Photograph'}
            </h4>
            <p className="text-xs text-slate-600">
              Engine mode: <span className="font-medium uppercase">{validation.mode || 'auto'}</span>{' '}
              (OpenCV + YOLO + CLIP)
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/80 border border-slate-200 text-xs font-medium text-slate-700">
          <Cpu className="w-3.5 h-3.5 text-brand-600" />
          {validation.width || '?'}x{validation.height || '?'}px
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-3">
        <div className="bg-white/90 rounded-lg p-2.5 border border-slate-200/70">
          <div className="text-[11px] text-slate-500 font-medium">Image Quality</div>
          <div className="text-base font-bold text-slate-900">{qualityPct}%</div>
        </div>
        <div className="bg-white/90 rounded-lg p-2.5 border border-slate-200/70">
          <div className="text-[11px] text-slate-500 font-medium">CLIP Consistency</div>
          <div className="text-base font-bold text-slate-900">{consistencyPct}%</div>
        </div>
        <div className="bg-white/90 rounded-lg p-2.5 border border-slate-200/70 col-span-2 sm:col-span-1">
          <div className="text-[11px] text-slate-500 font-medium">Sharpness (Laplacian)</div>
          <div className="text-base font-bold text-slate-900">
            {validation.blurScore ?? '—'}
          </div>
        </div>
      </div>

      {validation.detectedObjects?.length > 0 && (
        <div className="mt-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700 mb-1.5">
            <Eye className="w-3.5 h-3.5 text-brand-600" />
            YOLO Object Detections
          </div>
          <div className="flex flex-wrap gap-1.5">
            {validation.detectedObjects.map((det, idx) => (
              <span
                key={`${det.label}-${idx}`}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-white border border-slate-200 text-slate-700"
              >
                <Sparkles className="w-3 h-3 text-indigo-500" />
                {det.label} ({Math.round((det.confidence || 0) * 100)}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {validation.reasons?.length > 0 && (
        <ul className="mt-3 space-y-1">
          {validation.reasons.map((r, i) => (
            <li key={i} className="text-xs text-rose-700 flex items-start gap-1.5">
              <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{r}</span>
            </li>
          ))}
        </ul>
      )}

      {validation.warnings?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {validation.warnings.map((w, i) => (
            <li key={i} className="text-xs text-amber-700 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
