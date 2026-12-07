import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, Loader2, Sparkles, CheckCircle2, Lock, ArrowRight } from 'lucide-react';
import api from '../api/client';
import { ITEM_CATEGORIES } from '../constants/domain';
import AiValidationCard from '../components/AiValidationCard';

export default function ReportLostPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: ITEM_CATEGORIES[0],
    color: '',
    brand: '',
    distinctiveFeatures: '',
    privateProofNotes: '',
    lastSeenLocation: '',
    lostDate: new Date().toISOString().slice(0, 10),
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [aiValidation, setAiValidation] = useState(null);
  const [result, setResult] = useState(null);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFileChange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
    setAiValidation(null);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setAiValidation(null);

    try {
      const fd = new FormData();
      if (file) fd.append('image', file);
      Object.entries(form).forEach(([k, v]) => {
        if (v) fd.append(k, v);
      });

      const res = await api.post('/items/lost', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.aiValidation) setAiValidation(res.data.aiValidation);
      setResult(res.data);
    } catch (err) {
      const data = err.response?.data;
      if (data?.aiValidation) setAiValidation(data.aiValidation);
      setError(
        data?.errors?.[0]?.message || data?.message || 'Failed to submit lost item report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Report Lost Item</h1>
        <p className="text-sm text-slate-500 mt-1">
          Submit your item details and optional reference photo. Our AI matching engine immediately
          scans existing found items and routes high-scoring matches for admin review.
        </p>
      </div>

      {result && (
        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-indigo-950">Lost Item Report Registered</h3>
              <p className="text-sm text-indigo-900 mt-0.5">
                {result.matchesQueuedCount > 0
                  ? `Great news! Our AI matching engine discovered ${result.matchesQueuedCount} potential match(es) in found inventory and sent them to an administrator for verification. You will be notified upon approval.`
                  : 'No existing found items matched yet. Our system will automatically re-scan whenever new found items are reported.'}
              </p>
            </div>
          </div>
          <div className="pl-9">
            <button
              onClick={() => navigate('/matches')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
            >
              Track Reports & Matches
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {aiValidation && <AiValidationCard validation={aiValidation} />}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {!result && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 shadow-sm"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Item Name <span className="text-rose-500">*</span>
              </label>
              <input
                name="title"
                required
                minLength={3}
                value={form.title}
                onChange={handleChange}
                placeholder="e.g., Navy Blue Dell Laptop Backpack"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Category <span className="text-rose-500">*</span>
              </label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Detailed Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              name="description"
              required
              minLength={10}
              rows={3}
              value={form.description}
              onChange={handleChange}
              placeholder="Describe size, material, condition, contents, and any helpful context..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Color <span className="text-rose-500">*</span>
              </label>
              <input
                name="color"
                required
                value={form.color}
                onChange={handleChange}
                placeholder="e.g., Navy Blue"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Brand</label>
              <input
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="e.g., Dell"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Approximate Lost Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                name="lostDate"
                required
                value={form.lostDate}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Last-Seen Location <span className="text-rose-500">*</span>
              </label>
              <input
                name="lastSeenLocation"
                required
                value={form.lastSeenLocation}
                onChange={handleChange}
                placeholder="e.g., Central Library 2nd Floor"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Distinctive Characteristics
              </label>
              <input
                name="distinctiveFeatures"
                value={form.distinctiveFeatures}
                onChange={handleChange}
                placeholder="e.g., Yellow reflector loop, keychain"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <label className="flex items-center gap-1.5 text-sm font-medium text-slate-800 mb-1">
              <Lock className="w-4 h-4 text-brand-600" />
              Private Ownership Verification Notes (Hidden from Public)
            </label>
            <input
              name="privateProofNotes"
              value={form.privateProofNotes}
              onChange={handleChange}
              placeholder="Secret details only you & Admin see (e.g., serial number, lock-screen photo, inside contents)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>

          {/* Optional Example Photo */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Example Photograph (Optional — boosts CLIP visual matching)
            </label>
            <label className="flex items-center justify-center border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl p-4 cursor-pointer bg-slate-50/70 transition-colors">
              {preview ? (
                <div className="flex items-center gap-4">
                  <img
                    src={preview}
                    alt="Example preview"
                    className="h-20 w-20 rounded-xl object-cover border border-slate-200 bg-white"
                  />
                  <span className="text-xs font-medium text-brand-600">
                    Example image attached (click to change)
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-3 text-slate-500 text-xs">
                  <UploadCloud className="w-6 h-6 text-slate-400" />
                  <span>Upload a reference photo if available (JPEG, PNG, WEBP)</span>
                </div>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Running AI Matching Engine...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Submit Lost Report & Search Matches
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
