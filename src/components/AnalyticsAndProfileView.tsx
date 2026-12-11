import React, { useEffect, useState } from 'react';
import { Download, RotateCcw, Shield, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Course, User } from '../types/platform';
import { api } from '../services/api';

interface AnalyticsProps {
  user: User;
  courses: Course[];
  onRefreshAll: () => Promise<void>;
  onUserUpdated: (user: User) => void;
  onAccountDeleted: () => void;
}

interface InstitutionAnalyticsData {
  totalStudents: number;
  avgCgpa: number;
  avgAttendance: number;
  atRiskCount: number;
  highRiskCount: number;
  totalInterventions: number;
  interventionEffectiveness: number;
  avgLearningCompletion: number;
  courseCounts: { course: string; title: string; enrolled: number; leads: number }[];
  performanceBySemester: { semester: string; avgCgpa: number; avgAttendance: number; students: number }[];
  skillDistribution: { skill: string; students: number; avgProficiency: number }[];
  careerPreferences: { goal: string; count: number }[];
  interviewBands: { band: string; count: number }[];
  riskDistribution: { level: string; count: number }[];
}

export const InstitutionAnalyticsView: React.FC<AnalyticsProps> = ({
  user,
  courses,
  onRefreshAll,
}) => {
  const [department, setDepartment] = useState('ALL');
  const [courseId, setCourseId] = useState('ALL');
  const [semester, setSemester] = useState(0);
  const [data, setData] = useState<InstitutionAnalyticsData | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadAnalytics = async () => {
    const params = new URLSearchParams();
    if (department !== 'ALL') params.set('department', department);
    if (courseId !== 'ALL') params.set('courseId', courseId);
    if (semester > 0) params.set('semester', String(semester));
    const res = await api.get<InstitutionAnalyticsData>(`/analytics/institution?${params.toString()}`);
    setData(res);
  };

  useEffect(() => {
    loadAnalytics().catch(() => {});
  }, [department, courseId, semester]);

  const handleDemoReset = async () => {
    const res = await api.post<{ message: string }>('/admin/demo-reset');
    setResetNotice(res.message);
    setConfirmReset(false);
    await onRefreshAll();
    await loadAnalytics();
  };

  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Loading institutional analytics from stored database records...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Institutional Intelligence & Analytics</h1>
          <p className="text-sm text-slate-600">
            Live telemetry derived strictly from persisted student, intervention, resume, and interview records.
          </p>
        </div>

        {user.role === 'ADMIN' && (
          <div className="flex items-center gap-2 shrink-0">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer whitespace-nowrap transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5 text-indigo-600" /> Re-Initialize Demo Data
              </button>
            ) : (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs">
                <span className="text-amber-800 font-medium">Restore 10 demo students & histories?</span>
                <button
                  type="button"
                  onClick={handleDemoReset}
                  className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {resetNotice && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800">
          {resetNotice}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Departments</option>
          <option value="Computer Science & AI">Computer Science & AI</option>
          <option value="Data & Quantitative Systems">Data & Quantitative Systems</option>
        </select>
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value="ALL">All Programs</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.title}
            </option>
          ))}
        </select>
        <select
          value={semester}
          onChange={(e) => setSemester(Number(e.target.value))}
          className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
        >
          <option value={0}>All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>
      </div>

      {/* Unified KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Total Students</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{data.totalStudents}</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Mean CGPA</div>
          <div className="mt-1 font-mono text-2xl font-bold text-indigo-600 tabular-nums">{data.avgCgpa}</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Avg Attendance</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{data.avgAttendance}%</div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">At-Risk / High</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">
            {data.atRiskCount} / {data.highRiskCount}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Intervention Efficacy</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-600 tabular-nums">
            {data.interventionEffectiveness}%
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Semester Performance & Attendance Trends
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.performanceBySemester}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="semester" tick={{ fill: '#475569', fontSize: 11 }} />
                <YAxis tick={{ fill: '#475569', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="avgAttendance" name="Avg Attendance %" fill="#4F46E5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
            Resume & Verified Skill Distribution
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.skillDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="skill" tick={{ fill: '#475569', fontSize: 11 }} />
                <YAxis tick={{ fill: '#475569', fontSize: 11 }} />
                <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="avgProficiency" name="Avg Proficiency %" fill="#0D9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
            Popular Courses & Admission Leads
          </h3>
          <div className="divide-y divide-slate-100">
            {data.courseCounts.map((c) => (
              <div key={c.course} className="flex justify-between py-2.5 first:pt-1 last:pb-1">
                <span className="text-slate-800 font-medium">{c.course}</span>
                <span className="font-mono font-semibold text-indigo-600">
                  {c.enrolled} enrolled · {c.leads} leads
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
            Interview Readiness Distribution
          </h3>
          <div className="divide-y divide-slate-100">
            {data.interviewBands.map((b) => (
              <div key={b.band} className="flex justify-between py-2.5 first:pt-1 last:pb-1">
                <span className="text-slate-700">{b.band}</span>
                <span className="font-mono font-semibold text-slate-900">{b.count} students</span>
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-slate-100 text-slate-600">
            Mean Learning Path Completion:{' '}
            <span className="font-mono font-semibold text-indigo-600">{data.avgLearningCompletion}%</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 pb-2 border-b border-slate-100">
            Career Preferences
          </h3>
          <div className="divide-y divide-slate-100">
            {data.careerPreferences.slice(0, 5).map((cp) => (
              <div key={cp.goal} className="flex justify-between py-2.5 first:pt-1 last:pb-1">
                <span className="text-slate-700 truncate pr-2">{cp.goal}</span>
                <span className="font-mono font-semibold text-indigo-600 shrink-0">{cp.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const ProfileAndPrivacyView: React.FC<{
  user: User;
  onUserUpdated: (user: User) => void;
  onAccountDeleted: () => void;
}> = ({ user, onUserUpdated, onAccountDeleted }) => {
  const [name, setName] = useState(user.name);
  const [department, setDepartment] = useState(user.department || 'Computer Science & AI');
  const [aiConsent, setAiConsent] = useState(user.aiConsent);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setError(null);
    try {
      const res = await api.patch<{ user: User }>('/auth/profile', { name, department, aiConsent });
      onUserUpdated(res.user);
      setNotice('Profile and AI processing consent preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleExport = async () => {
    const data = await api.get<Record<string, unknown>>('/auth/export-my-data');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aethered_export_${user.email}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async () => {
    setError(null);
    try {
      await api.delete('/auth/delete-account');
      onAccountDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="pb-5 border-b border-slate-200/80">
        <h1 className="font-display text-2xl font-bold text-slate-900">Account, Privacy & AI Consent</h1>
        <p className="text-sm text-slate-600">
          Manage your profile, control Gemini AI processing consent, export personal records, or delete your account.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveProfile} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Role & Email</label>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 font-mono">
              {user.role} · {user.email}
            </div>
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Department</label>
          <input
            type="text"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 cursor-pointer">
          <input
            type="checkbox"
            checked={aiConsent}
            onChange={(e) => setAiConsent(e.target.checked)}
            className="mt-1 accent-indigo-600"
          />
          <div className="text-xs">
            <div className="font-semibold text-slate-900">Allow Server-Side Gemini AI Processing</div>
            <p className="mt-0.5 text-slate-600">
              When unchecked, all modules automatically switch to our transparent Deterministic Fallback Engine without sending prompts to external AI models.
            </p>
          </div>
        </label>

        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer transition-colors"
        >
          Save Preferences
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 text-xs">
          <Shield className="h-5 w-5 text-indigo-600 shrink-0" />
          <div>
            <div className="font-semibold text-slate-900">Data Portability & Account Deletion</div>
            <p className="text-slate-600 mt-0.5">
              Download your complete Digital Twin JSON archive or permanently remove personal records.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600" /> Export My Data
          </button>
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Account
            </button>
          ) : (
            <button
              type="button"
              onClick={handleDelete}
              className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              Confirm Permanent Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
