import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, Loader2, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import api from '../api/client';
import { ITEM_CATEGORIES } from '../constants/domain';
import AiValidationCard from '../components/AiValidationCard';

export default function ReportFoundPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: ITEM_CATEGORIES[0],
    color: '',
    brand: '',
    distinctiveFeatures: '',
    foundLocation: '',
    custodyLocation: '',
    foundDate: new Date().toISOString().slice(0, 10),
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
    if (!file) {
      setError('Please upload a clear photograph of the found item.');
      return;
    }

    setSubmitting(true);
    setError('');
    setAiValidation(null);

    try {
      const fd = new FormData();
      fd.append('image', file);
      Object.entries(form).forEach(([k, v]) => {
        if (v) fd.append(k, v);
      });

      const res = await api.post('/items/found', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setAiValidation(res.data.aiValidation);
      setResult(res.data);
    } catch (err) {
      const data = err.response?.data;
      if (data?.aiValidation) {
        setAiValidation(data.aiValidation);
      }
      setError(
        data?.errors?.[0]?.message ||
          data?.message ||
          'Failed to submit found item.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Report Found Item</h1>
        <p className="text-sm text-slate-500 mt-1">
          Every photograph is inspected by our OpenCV + YOLO + CLIP engine before cloud storage
          and automatically compared against active lost-item reports.
        </p>
      </div>

      {result && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-bold text-emerald-900">
                Found Item Published & Indexed by AI
              </h3>
              <p className="text-sm text-emerald-800 mt-0.5">
                &ldquo;{result.item?.title}&rdquo; is now searchable in the campus catalog.{' '}
                {result.matchesQueuedCount > 0
                  ? `${result.matchesQueuedCount} potential lost-item match(es) were sent to the administrator for verification.`
                  : 'No immediate lost-item match crossed threshold; future lost reports will automatically scan against it.'}
              </p>
            </div>
          </div>
          <div className="flex gap-3 pl-9">
            <button
              onClick={() => navigate('/browse')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              View in Found Catalog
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
          {/* Image Upload */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Item Photograph <span className="text-rose-500">*</span>
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-brand-500 rounded-2xl p-6 cursor-pointer bg-slate-50/70 transition-colors">
              {preview ? (
                <div className="space-y-2 text-center">
                  <img
                    src={preview}
                    alt="Preview"
                    className="max-h-56 rounded-xl mx-auto object-contain border border-slate-200 bg-white"
                  />
                  <span className="text-xs text-brand-600 font-medium block">
                    Click to replace photograph
                  </span>
                </div>
              ) : (
                <div className="text-center space-y-2">
                  <UploadCloud className="w-10 h-10 text-slate-400 mx-auto" />
                  <div className="text-sm font-medium text-slate-700">
                    Click to upload JPEG, PNG, or WEBP (max 5MB)
                  </div>
                  <p className="text-xs text-slate-400">
                    Ensure good lighting and clear visibility of the object
                  </p>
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

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Item Title <span className="text-rose-500">*</span>
              </label>
              <input
                name="title"
                required
                minLength={3}
                value={form.title}
                onChange={handleChange}
                placeholder="e.g., Black Casio Scientific Calculator"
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
              placeholder="Describe the item appearance, condition, and visible markings so AI can validate photo consistency..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Primary Color <span className="text-rose-500">*</span>
              </label>
              <input
                name="color"
                required
                value={form.color}
                onChange={handleChange}
                placeholder="e.g., Black"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Brand</label>
              <input
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="e.g., Casio, Dell, Apple"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Date Found</label>
              <input
                type="date"
                name="foundDate"
                value={form.foundDate}
                onChange={handleChange}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Found Location <span className="text-rose-500">*</span>
              </label>
              <input
                name="foundLocation"
                required
                value={form.foundLocation}
                onChange={handleChange}
                placeholder="e.g., Lecture Hall B-204"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Current Custody / Drop-off Desk
              </label>
              <input
                name="custodyLocation"
                value={form.custodyLocation}
                onChange={handleChange}
                placeholder="e.g., Main Gate Security Desk"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Distinctive Characteristics
            </label>
            <input
              name="distinctiveFeatures"
              value={form.distinctiveFeatures}
              onChange={handleChange}
              placeholder="e.g., Blue sticker on back, slightly chipped corner"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold text-sm shadow-sm transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Validating with YOLO & CLIP + Uploading...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Validate Photo & Publish Found Item
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
}
