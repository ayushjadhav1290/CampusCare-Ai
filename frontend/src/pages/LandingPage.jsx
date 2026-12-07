import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BrainCircuit,
  Camera,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Lock,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ foundCount: 0, lostCount: 0, recoveredCount: 0, aiStatus: 'checking' });

  useEffect(() => {
    api
      .get('/dashboard/public-stats')
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      {/* Header */}
      <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <BrainCircuit className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight">Campus Care AI</span>
            <span className="block text-[11px] text-slate-400">
              AI-Powered Lost & Found Ecosystem
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold transition-colors"
            >
              Open Dashboard
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold transition-colors"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-indigo-300 text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              YOLO · CLIP · Sentence Transformers · Scikit-learn
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Reuniting Campuses With{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300">
                Multimodal AI Verification
              </span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              Campus Care AI replaces fragmented lost-and-found noticeboards with computer vision
              validation, semantic + visual similarity ranking, and administrator-verified recovery
              handovers for students, faculty, and security staff.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={user ? '/report-found' : '/login'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-sm shadow-lg shadow-indigo-600/30 transition-all"
              >
                <Camera className="w-4 h-4" />
                Report Found Item
              </Link>
              <Link
                to={user ? '/report-lost' : '/register'}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 font-semibold text-sm transition-all"
              >
                Report Lost Item
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-800 max-w-lg">
              <div>
                <div className="text-2xl font-bold text-white">{stats.foundCount}</div>
                <div className="text-xs text-slate-400">Found Items Logged</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-white">{stats.lostCount}</div>
                <div className="text-xs text-slate-400">Lost Reports</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-emerald-400">{stats.recoveredCount}</div>
                <div className="text-xs text-slate-400">Items Recovered</div>
              </div>
            </div>
          </div>

          {/* Pipeline Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-6 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  End-to-End AI Pipeline
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  AI Engine: {stats.aiStatus === 'ok' ? `Online (${stats.aiMode})` : 'Ready'}
                </span>
              </div>

              <div className="space-y-4">
                <div className="flex gap-3.5 p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="w-9 h-9 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center shrink-0">
                    <Cpu className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">1. OpenCV + YOLO + CLIP Gate</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Verifies sharpness, lighting, object presence, and image-to-description
                      consistency before cloud storage.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3.5 p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="w-9 h-9 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">2. Multimodal Similarity Ranking</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Fuses 512-d CLIP visual embeddings, 384-d Sentence-Transformer vectors, and
                      campus attribute heuristics via Scikit-learn.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3.5 p-3.5 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">3. Admin-Verified Recovery Handover</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Administrators review high-scoring matches, verify private ownership proofs,
                      and issue secure 6-character pickup codes.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  JWT + bcrypt + Helmet + Rate Limiting
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  3-Role RBAC
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
