import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Compass,
  FileSearch,
  GraduationCap,
  LineChart,
  MessageSquareCode,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Course, User, UserRole } from '../types/platform';
import { api } from '../services/api';

interface LandingPageProps {
  courses: Course[];
  onAuthenticated: (user: User) => void;
  onOpenPublicAdmissions: () => void;
}

const MODULES = [
  {
    index: '01',
    title: 'AI Admission Assistant',
    detail: 'Bilingual English & Hindi counseling grounded in verified institutional policies, Fit-Over-Marks matching, and Parent Mode.',
    icon: Compass,
  },
  {
    index: '02',
    title: 'Smart Student Management',
    detail: 'Enrollment, attendance, marks, fee tracking, CSV import/export, and an Early Signal Radar for timely mentoring.',
    icon: Users,
  },
  {
    index: '03',
    title: 'Performance Prediction',
    detail: 'Transparent baseline academic forecasting with an interactive What-If Coach and Admin Fairness Guard.',
    icon: LineChart,
  },
  {
    index: '04',
    title: 'AI Resume Analyzer',
    detail: 'PDF & DOCX parsing, bullet rewrites, JD keyword matching, practical skill verification, and future resume projections.',
    icon: FileSearch,
  },
  {
    index: '05',
    title: 'Career Recommendation Engine',
    detail: 'Skill-gap matching, Hidden-Fit interdisciplinary career discovery, and future-resilience Stress-Testing.',
    icon: Briefcase,
  },
  {
    index: '06',
    title: 'Personalized Learning Path',
    detail: 'Weekly roadmaps with interactive quizzes and a Self-Healing scheduler that adapts when life gets busy.',
    icon: BookOpen,
  },
  {
    index: '07',
    title: 'AI Interview Assistant',
    detail: 'STAR & technical mock coaching, Pressure Replay linguistic feedback, and an automatic Interview-to-Learning Loop.',
    icon: MessageSquareCode,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  courses,
  onAuthenticated,
  onOpenPublicAdmissions,
}) => {
  const [authTab, setAuthTab] = useState<'signin' | 'register' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [regRole, setRegRole] = useState<'STUDENT' | 'PARENT'>('STUDENT');
  const [courseId, setCourseId] = useState(courses[0]?.id || 'crs-ai-ds');
  const [linkedRoll, setLinkedRoll] = useState('AE24-AI-001');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetPreviewCode, setResetPreviewCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email, password);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async (role: UserRole) => {
    setError(null);
    setLoading(true);
    try {
      const res = await api.demoLogin(role);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.register({
        name,
        email,
        password,
        role: regRole,
        courseId,
        linkedStudentRoll: regRole === 'PARENT' ? linkedRoll : undefined,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (!resetPreviewCode) {
        const res = await api.post<{ message: string; previewResetCode?: string }>('/auth/forgot-password', { email });
        setNotice(res.message);
        if (res.previewResetCode) setResetPreviewCode(res.previewResetCode);
      } else {
        const res = await api.post<{ message: string }>('/auth/reset-password', {
          email,
          code: resetCode,
          newPassword,
        });
        setNotice(res.message);
        setResetPreviewCode(null);
        setAuthTab('signin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setLoading(false);
    }
  };

  const scrollToAccess = () => {
    document.getElementById('access-portal')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-slate-900">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <a href="#top" className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display">
            AetherEd Intelligence
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#digital-twin" className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0">
              Digital Twin
            </a>
            <a href="#modules" className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0">
              Modules
            </a>
            <button
              type="button"
              onClick={onOpenPublicAdmissions}
              className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admission Desk
            </button>
            <a href="#access-portal" className="hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0">
              Sign In
            </a>
          </nav>

          <button
            type="button"
            onClick={scrollToAccess}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Workspace
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="mx-auto max-w-6xl px-6 pt-14 pb-20">
        <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="text-xs font-semibold tracking-wide text-indigo-600 mb-3">
              Student Intelligence · Academic Advising · Career Readiness
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-950 leading-[1.12] [text-wrap:balance]">
              Guiding Every Student From Admission to Career Readiness
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600">
              AetherEd brings together academic progress, early mentoring alerts, skill verification, personalized study plans, and interview practice inside one shared Student Digital Twin.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={scrollToAccess}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap cursor-pointer shadow-sm"
              >
                Try Demo Workspace <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onOpenPublicAdmissions}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                Explore Admission Assistant
              </button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-6">
              <div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">7</div>
                <div className="text-xs text-slate-500 mt-1">Connected Modules</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-indigo-600 tabular-nums">4 Roles</div>
                <div className="text-xs text-slate-500 mt-1">Student · Faculty · Admin · Parent</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">5 Loops</div>
                <div className="text-xs text-slate-500 mt-1">Live Twin Updates</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
              <img
                src="/src/assets/images/campus_innovation_hub_1796974164866.jpg"
                alt="Modern university campus innovation atrium"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <p className="text-xs font-medium text-indigo-200">How the Digital Twin Works</p>
                <p className="mt-1 text-sm leading-snug text-slate-100">
                  Verify a skill on your resume, get matched to resilient careers, follow an adaptive study plan, and practice interviews in one seamless loop.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Digital Twin Explanation — Clean Split without nested box clutter */}
      <section id="digital-twin" className="border-y border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-6xl px-6 grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 h-64 lg:h-72">
            <img
              src="/src/assets/images/hero_digital_twin_1796974163218.jpg"
              alt="Connected Student Digital Twin knowledge map"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 space-y-5">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              One Continuous Student Digital Twin
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Academic records, attendance patterns, practical skill checks, learning streaks, and mock interview feedback live in a single shared learner profile. Every update propagates automatically across advising, career planning, and study schedules.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Practical Skill Verification</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Short hands-on challenges separate self-reported resume claims from demonstrated competency.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Transparent Decision Support</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Predictions explain exact contributing factors, allow What-If simulations, and monitor cohort fairness.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Seven Modules — Airy Editorial List instead of heavy boxes */}
      <section id="modules" className="mx-auto max-w-6xl px-6 py-16">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Seven Integrated Modules
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Designed for students, faculty mentors, parents, and institutional administrators.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenPublicAdmissions}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Try Admission Simulator →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8 border-t border-slate-200 pt-8">
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div key={mod.index} className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium text-indigo-600">{mod.index}</span>
                    <h3 className="font-display text-base font-semibold text-slate-900">{mod.title}</h3>
                  </div>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{mod.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sign In & Demo Portal */}
      <section id="access-portal" className="border-t border-slate-200/80 bg-white py-16">
        <div className="mx-auto max-w-6xl px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left: Clean Role Demo Switcher */}
          <div className="lg:col-span-6 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">
                Sign In With Any Demo Role
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Select a role below for one-click access to pre-populated academic histories, or create your own Student or Parent account.
              </p>
            </div>

            <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-[#FAFBFD] overflow-hidden">
              {[
                {
                  role: 'STUDENT' as UserRole,
                  title: 'Student Workspace · Aarav Sharma',
                  account: 'student1@aethered.edu',
                  scope: 'Digital Twin, Resume Verifier, Careers, Learning Path & Mock Interviews',
                },
                {
                  role: 'FACULTY' as UserRole,
                  title: 'Faculty Mentor · Prof. Clara Lin',
                  account: 'faculty1@aethered.edu',
                  scope: 'Assigned students, attendance & marks entry, Early Signal Radar & interventions',
                },
                {
                  role: 'ADMIN' as UserRole,
                  title: 'Institution Admin · Dr. Elena Vance',
                  account: 'admin@aethered.edu',
                  scope: 'All 10 students, Analytics, Fairness Guard, Admission Docs & Demo Reset',
                },
                {
                  role: 'PARENT' as UserRole,
                  title: 'Parent Portal · Rajesh Sharma',
                  account: 'parent1@aethered.edu',
                  scope: 'Linked student progress, attendance updates & parent-friendly summaries',
                },
              ].map((d) => (
                <button
                  key={d.role}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoSignIn(d.role)}
                  className="w-full text-left px-5 py-4 hover:bg-indigo-50/60 transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-display text-sm font-semibold text-slate-900">{d.title}</div>
                    <div className="mt-0.5 text-xs text-slate-500">{d.scope}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">{d.account}</div>
                  </div>
                  <span className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-indigo-600 whitespace-nowrap shrink-0 shadow-2xs">
                    Sign In →
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
              <span>
                Manual demo password: <span className="font-mono font-medium text-slate-700">DemoUser!2026</span>. All seeded student records are labeled as Demo Data.
              </span>
            </div>
          </div>

          {/* Right: Account Form */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 mb-6">
              {(
                [
                  { id: 'signin', label: 'Sign In' },
                  { id: 'register', label: 'Create Account' },
                  { id: 'forgot', label: 'Reset Password' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setAuthTab(t.id);
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    authTab === t.id ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {error}
              </div>
            )}
            {notice && (
              <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-800">
                {notice}
                {resetPreviewCode && (
                  <div className="mt-1 font-mono text-sm font-semibold text-indigo-950">
                    Verification Code: {resetPreviewCode}
                  </div>
                )}
              </div>
            )}

            {authTab === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student1@aethered.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Signing In...' : 'Sign In'}
                </button>
              </form>
            )}

            {authTab === 'register' && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Maya Krishnan"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Account Type</label>
                    <select
                      value={regRole}
                      onChange={(e) => setRegRole(e.target.value as 'STUDENT' | 'PARENT')}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      <option value="STUDENT">Student</option>
                      <option value="PARENT">Parent / Guardian</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="maya@example.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                {regRole === 'STUDENT' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Enrolled Program</label>
                    <select
                      value={courseId}
                      onChange={(e) => setCourseId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">Link Student Roll Number</label>
                    <input
                      type="text"
                      value={linkedRoll}
                      onChange={(e) => setLinkedRoll(e.target.value)}
                      placeholder="AE24-AI-001"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Password (min 6 characters)</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loading ? 'Creating Account...' : 'Create Account & Provision Twin'}
                </button>
              </form>
            )}

            {authTab === 'forgot' && (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Account Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student1@aethered.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                {resetPreviewCode && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">6-Digit Verification Code</label>
                      <input
                        type="text"
                        required
                        value={resetCode}
                        onChange={(e) => setResetCode(e.target.value)}
                        placeholder="Enter 6-digit code"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">New Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </>
                )}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {resetPreviewCode ? 'Confirm Password Reset' : 'Generate Reset Verification Code'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#FAFBFD] py-8 px-6">
        <div className="mx-auto max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-indigo-600" />
            <span>AetherEd Intelligence · Unified Education & Career Ecosystem</span>
          </div>
          <div>AI guidance is provided as transparent decision support alongside faculty advising.</div>
        </div>
      </footer>
    </div>
  );
};
