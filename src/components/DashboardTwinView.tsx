import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Compass,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  AcademicRecord,
  CareerRecommendation,
  DigitalTwinEvent,
  InterviewSession,
  Intervention,
  LearningPath,
  PredictionResult,
  ResumeAnalysis,
  SkillAssessment,
  StudentProfile,
  User,
} from '../types/platform';

export type ModuleKey =
  | 'dashboard'
  | 'digital-twin'
  | 'admissions'
  | 'students'
  | 'prediction'
  | 'resume'
  | 'careers'
  | 'learning'
  | 'interview'
  | 'analytics'
  | 'profile';

export interface TwinBundle {
  profile: StudentProfile;
  academicRecords: AcademicRecord[];
  prediction: PredictionResult | null;
  interventions: Intervention[];
  events: DigitalTwinEvent[];
  resumeAnalyses: ResumeAnalysis[];
  skillAssessments: SkillAssessment[];
  careerRecommendations: CareerRecommendation[];
  learningPath: LearningPath | null;
  interviewSessions: InterviewSession[];
}

interface DashboardTwinViewProps {
  mode: 'dashboard' | 'digital-twin';
  user: User;
  bundle: TwinBundle | null;
  onNavigate: (module: ModuleKey) => void;
}

export const DashboardTwinView: React.FC<DashboardTwinViewProps> = ({
  mode,
  user,
  bundle,
  onNavigate,
}) => {
  const [twinTab, setTwinTab] = useState<'overview' | 'skills' | 'timeline'>('overview');

  if (!bundle) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-sm text-slate-600">No student profile is currently selected or linked to this account.</p>
        {user.role !== 'PARENT' && (
          <button
            type="button"
            onClick={() => onNavigate('students')}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Open Student Directory
          </button>
        )}
      </div>
    );
  }

  const { profile, academicRecords, prediction, interventions, events, learningPath, careerRecommendations } = bundle;
  const isParent = user.role === 'PARENT';

  const radarData = [
    { metric: 'Academic', score: Math.round(profile.cgpa * 10) },
    { metric: 'Attendance', score: profile.attendanceRate },
    { metric: 'Consistency', score: profile.learningConsistency },
    { metric: 'Career Fit', score: profile.careerReadiness },
    { metric: 'Interview', score: profile.interviewReadiness },
    { metric: 'Confidence', score: profile.confidenceIndex },
  ];

  const skillComparisonData = profile.skills.map((s) => ({
    name: s.name,
    SelfReported: s.selfReportedLevel,
    Verified: s.verifiedLevel ?? 0,
  }));

  const recommendedActions: { title: string; reason: string; target: ModuleKey; actionLabel: string }[] = [];
  if (profile.skills.some((s) => s.verifiedLevel === null)) {
    recommendedActions.push({
      title: 'Verify Self-Reported Resume Skills',
      reason: 'Complete a 5-minute practical challenge in Resume Analyzer to turn claimed skills into verified levels.',
      target: 'resume',
      actionLabel: 'Verify Skills',
    });
  }
  if (profile.earlySignals.length > 0) {
    recommendedActions.push({
      title: 'Inspect Early Signal Radar & What-If Recovery',
      reason: profile.earlySignals[0].reason,
      target: 'prediction',
      actionLabel: 'Simulate Recovery',
    });
  }
  if (learningPath && learningPath.completionRate < 100) {
    recommendedActions.push({
      title: `Continue ${learningPath.targetCareer} Roadmap`,
      reason: `${learningPath.completionRate}% complete · ${learningPath.streakDays}-day active streak.`,
      target: 'learning',
      actionLabel: 'Open Roadmap',
    });
  }
  if (!isParent) {
    recommendedActions.push({
      title: 'Run Mock Interview & Pressure Replay',
      reason: `Interview readiness is ${profile.interviewReadiness}%. Practice weak topics to trigger targeted drills.`,
      target: 'interview',
      actionLabel: 'Start Interview',
    });
  }

  if (mode === 'dashboard') {
    return (
      <div className="space-y-8">
        {/* Welcome Header — Clean editorial typography without heavy background slabs */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200/80">
          <div>
            <p className="text-xs font-medium text-indigo-600">
              {user.role === 'PARENT'
                ? `Parent Summary · Linked Student ${profile.rollNumber}`
                : `${profile.courseName} · Semester ${profile.semester} · ${profile.rollNumber}`}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {isParent
                ? `Viewing simplified academic progress, attendance, and mentoring support for ${profile.name}.`
                : `Active Digital Twin for ${profile.name} — Goal: ${profile.careerGoals}.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isParent && (
              <button
                type="button"
                onClick={() => onNavigate('digital-twin')}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
              >
                View Full Digital Twin
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(isParent ? 'admissions' : 'prediction')}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isParent ? 'Parent Course Guide' : 'Open What-If Coach'}
            </button>
          </div>
        </div>

        {/* Clean Horizontal KPI Strip (single unified surface divided by vertical hairlines — no 4 floating boxes!) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Academic CGPA</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {profile.cgpa.toFixed(2)} <span className="text-xs font-normal text-slate-400">/ 10</span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              Projected: <span className="font-mono font-medium text-indigo-600">{prediction?.predictedCgpa ?? profile.cgpa}</span>
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Attendance Rate</div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {profile.attendanceRate}%
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {profile.attendanceRate >= 75 ? 'Nominal (above 75% min)' : 'Below 75% threshold'}
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">
              {isParent ? 'Learning Consistency' : 'Career & Interview'}
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-600 tabular-nums">
              {isParent ? `${profile.learningConsistency}%` : `${profile.careerReadiness}% / ${profile.interviewReadiness}%`}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {learningPath ? `Roadmap ${learningPath.completionRate}% done` : `${profile.assignmentCompletionRate}% assignments`}
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Academic Risk Status</div>
            <div className="mt-1.5 flex items-center gap-2">
              {profile.riskLevel === 'HIGH' ? (
                <ShieldAlert className="h-5 w-5 text-rose-600" />
              ) : profile.riskLevel === 'MEDIUM' ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              )}
              <span
                className={`font-mono text-xl font-bold tabular-nums ${
                  profile.riskLevel === 'HIGH'
                    ? 'text-rose-600'
                    : profile.riskLevel === 'MEDIUM'
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {profile.riskLevel}
              </span>
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {profile.earlySignals.length} active signal{profile.earlySignals.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        {/* Guided Workflow Strip for easy user navigation */}
        {!isParent && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-500 mr-1">Guided Flow:</span>
            {(
              [
                { label: '1. Verify Resume Skills', key: 'resume' },
                { label: '2. Explore Career Matches', key: 'careers' },
                { label: '3. Follow Learning Plan', key: 'learning' },
                { label: '4. Practice Mock Interview', key: 'interview' },
              ] as const
            ).map((step, i) => (
              <React.Fragment key={step.key}>
                <button
                  type="button"
                  onClick={() => onNavigate(step.key)}
                  className="rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors cursor-pointer"
                >
                  {step.label}
                </button>
                {i < 3 && <span className="text-slate-300">→</span>}
              </React.Fragment>
            ))}
          </div>
        )}

        {/* Main 2-column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left 7 cols */}
          <div className="lg:col-span-7 space-y-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">Digital Twin Holistic Profile</h2>
                  <p className="text-xs text-slate-500">Six-axis competency & engagement telemetry</p>
                </div>
                <span className="font-mono text-xs font-medium text-indigo-600 tabular-nums">
                  Confidence {profile.confidenceIndex}%
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#E2E8F0" />
                    <PolarAngleAxis dataKey="metric" tick={{ fill: '#475569', fontSize: 12 }} />
                    <Radar
                      name={profile.name}
                      dataKey="score"
                      stroke="#4F46E5"
                      fill="#6366F1"
                      fillOpacity={0.18}
                    />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 10, fontSize: 12, color: '#0F172A' }}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-2">Recommended Next Actions</h2>
              <div className="divide-y divide-slate-100">
                {recommendedActions.slice(0, 3).map((act, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 first:pt-2 last:pb-1">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{act.title}</div>
                      <p className="mt-0.5 text-xs text-slate-600">{act.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(act.target)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {act.actionLabel} <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right 5 cols */}
          <div className="lg:col-span-5 space-y-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                {isParent ? 'Faculty Mentoring & Support Updates' : 'Early Signal Radar'}
              </h2>
              {profile.earlySignals.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  All indicators are healthy. No declining attendance, marks, or engagement alerts detected.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {profile.earlySignals.map((sig) => (
                    <div key={sig.id} className="py-3 first:pt-1 last:pb-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-900">{sig.factor}</span>
                        <span
                          className={`font-mono font-semibold ${
                            sig.severity === 'HIGH' ? 'text-rose-600' : sig.severity === 'MEDIUM' ? 'text-amber-600' : 'text-indigo-600'
                          }`}
                        >
                          {sig.severity}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{sig.reason}</p>
                      <div className="mt-1 text-xs font-medium text-indigo-600">
                        Suggested: {sig.recommendedIntervention.replace(/_/g, ' ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {interventions.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700 mb-2">Recent Interventions</div>
                  {interventions.slice(0, 2).map((iv) => (
                    <div key={iv.id} className="text-xs text-slate-600 mb-2">
                      <span className="text-slate-900 font-medium">{iv.type.replace(/_/g, ' ')}</span> · {iv.outcome} · {iv.notes}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-base font-semibold text-slate-900">Recent Digital Twin Updates</h2>
                <Clock className="h-4 w-4 text-slate-400" />
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                {events.slice(0, 6).map((evt) => (
                  <div key={evt.id} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="text-indigo-600 font-medium">{evt.sourceModule.replace(/_/g, ' ')}</span>
                      <span className="font-mono">{new Date(evt.timestamp).toLocaleDateString()}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-800">{evt.summary}</p>
                    {evt.delta && <div className="mt-0.5 font-mono text-[11px] text-slate-500">{evt.delta}</div>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // FULL DIGITAL TWIN CENTRAL PAGE
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Student Digital Twin · {profile.name}
          </h1>
          <p className="text-sm text-slate-600">
            {profile.rollNumber} · {profile.courseName} · Semester {profile.semester} · {profile.isDemo ? 'Demo Record' : 'Live Record'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'overview', label: 'Twin Overview' },
              { id: 'skills', label: 'Competency Matrix' },
              { id: 'timeline', label: 'Update Timeline' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTwinTab(t.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                twinTab === t.id ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {twinTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">Intelligence Trajectory</h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#E2E8F0" />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: '#475569', fontSize: 12 }} />
                  <Radar dataKey="score" stroke="#4F46E5" fill="#6366F1" fillOpacity={0.2} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 10 }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-500">Career Goal</div>
                <div className="mt-0.5 font-semibold text-slate-900">{profile.careerGoals}</div>
              </div>
              <div>
                <div className="text-slate-500">Learning Pace</div>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {profile.learningPace} · {profile.studyHoursPerWeek}h/wk
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-slate-900">Subject-Wise Academic Telemetry</h2>
                <span className="font-mono text-xs font-semibold text-indigo-600 tabular-nums">CGPA {profile.cgpa.toFixed(2)}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Code</th>
                      <th className="py-2 pr-3 font-medium">Subject</th>
                      <th className="py-2 pr-3 font-medium text-right">Marks</th>
                      <th className="py-2 pr-3 font-medium text-right">Assessment</th>
                      <th className="py-2 font-medium text-right">Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {academicRecords.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 pr-3 font-mono font-medium text-indigo-600">{r.subjectCode}</td>
                        <td className="py-3 pr-3 text-slate-800">{r.subjectName}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-900">
                          {r.marks}/{r.maxMarks}
                        </td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-600">
                          {r.assessmentScore}%
                        </td>
                        <td className="py-3 text-right font-mono font-semibold text-slate-900">{r.grade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-base font-semibold text-slate-900">Top Career Alignment</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('careers')}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
                >
                  Open Career Explorer →
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {careerRecommendations.slice(0, 2).map((c) => (
                  <div key={c.id} className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-xs font-medium text-indigo-600">
                        {c.category === 'HIDDEN_FIT' ? 'Hidden-Fit Discovery' : 'Core Alignment'}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">{c.roleTitle}</div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{c.explanation}</p>
                    </div>
                    <span className="font-mono text-base font-bold text-slate-900 tabular-nums shrink-0">{c.matchPercentage}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {twinTab === 'skills' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
              Self-Reported vs Practically Verified Skills
            </h2>
            <p className="text-xs text-slate-500 mb-4">
              Verified levels update via Resume Verifier challenges, coursework, and completed learning paths.
            </p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fill: '#475569', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#475569', fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 10 }} />
                  <Bar dataKey="SelfReported" name="Self-Reported %" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Verified" name="Verified %" fill="#4F46E5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <h2 className="font-display text-base font-semibold text-slate-900">Competency Ledger</h2>
            <div className="divide-y divide-slate-100">
              {profile.skills.map((sk) => (
                <div key={sk.name} className="py-3 first:pt-0 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{sk.name}</span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      Self {sk.selfReportedLevel}% ·{' '}
                      <span className={sk.verifiedLevel !== null ? 'text-indigo-600 font-semibold' : 'text-amber-600'}>
                        {sk.verifiedLevel !== null ? `Verified ${sk.verifiedLevel}%` : 'Unverified'}
                      </span>
                    </span>
                  </div>
                  <div className="mt-0.5 text-slate-400">
                    Source: {sk.source} · {new Date(sk.lastUpdated).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100">
              <div className="text-xs font-semibold text-slate-700 mb-2">Soft Skill Indicators</div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                {Object.entries(profile.softSkills).map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1">
                    <span className="capitalize text-slate-600">{k}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">{v}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {twinTab === 'timeline' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">Digital Twin Provenance Log</h2>
              <p className="text-xs text-slate-500">Source module and timestamp of every update across all 7 modules</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-600">
              <TrendingUp className="h-4 w-4" />
              <span className="font-mono tabular-nums">{events.length} Events</span>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {events.map((evt) => (
              <div key={evt.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    <Compass className="h-3.5 w-3.5 text-indigo-600" />
                    <span className="font-semibold text-indigo-600">{evt.sourceModule.replace(/_/g, ' ')}</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500">{evt.eventType}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-800">{evt.summary}</p>
                </div>
                <div className="text-right shrink-0">
                  {evt.delta && <div className="font-mono text-xs font-medium text-indigo-600">{evt.delta}</div>}
                  <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                    {new Date(evt.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
