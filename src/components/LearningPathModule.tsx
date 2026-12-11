import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Flame, RefreshCw, Wrench } from 'lucide-react';
import type { User } from '../types/platform';
import type { TwinBundle } from './DashboardTwinView';
import { api } from '../services/api';

interface LearningPathModuleProps {
  user: User;
  bundle: TwinBundle | null;
  onRefreshAll: () => Promise<void>;
}

export const LearningPathModule: React.FC<LearningPathModuleProps> = ({
  user,
  bundle,
  onRefreshAll,
}) => {
  const profile = bundle?.profile;
  const lp = bundle?.learningPath;

  const [targetCareer, setTargetCareer] = useState(
    lp?.targetCareer || bundle?.careerRecommendations?.[0]?.roleTitle || profile?.careerGoals || 'AI Reliability Engineer',
  );
  const [weeklyHours, setWeeklyHours] = useState(lp?.weeklyHours || profile?.studyHoursPerWeek || 10);
  const [pace, setPace] = useState<'INTENSIVE' | 'BALANCED' | 'FLEXIBLE'>(lp?.pace || profile?.learningPace || 'BALANCED');
  const [healHours, setHealHours] = useState(Math.max(5, (lp?.weeklyHours || 10) - 3));
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  if (!profile) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Select a student profile to manage personalized learning paths.
      </div>
    );
  }

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setNotice(null);
    try {
      await api.post(`/learning-paths/${profile.id}/generate`, {
        targetCareer,
        weeklyHours,
        pace,
      });
      await onRefreshAll();
      setNotice(`Generated adaptive roadmap for "${targetCareer}" (${weeklyHours}h/week).`);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActivity = async (activityId: string, quizSelectedIndex?: number) => {
    setNotice(null);
    const res = await api.post<{ learningPath: typeof lp }>(`/learning-paths/${profile.id}/toggle-activity`, {
      activityId,
      quizSelectedIndex,
    });
    await onRefreshAll();
    if (res.learningPath) {
      setNotice(
        `Digital Twin synced: Roadmap ${res.learningPath.completionRate}% complete · Skill proficiency & Career Match recalculated.`,
      );
    }
  };

  const handleSelfHeal = async () => {
    setLoading(true);
    setNotice(null);
    try {
      await api.post(`/learning-paths/${profile.id}/self-heal`, {
        availableHoursPerWeek: healHours,
      });
      await onRefreshAll();
      setNotice(`Self-Healing engine reordered unfinished modules to fit ${healHours}h/week and injected targeted revision.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Personalized Learning Path Generator</h1>
          <p className="text-sm text-slate-600">
            Adaptive weekly plans, interactive skill quizzes, streak tracking, and Self-Healing schedule recovery.
          </p>
        </div>
        {lp && (
          <div className="flex items-center gap-4 font-mono text-xs shrink-0">
            <div className="flex items-center gap-1.5 font-semibold text-amber-600">
              <Flame className="h-4 w-4" />
              <span>{lp.streakDays}d Streak</span>
            </div>
            <div className="font-semibold text-indigo-600 tabular-nums">{lp.completionRate}% Complete</div>
          </div>
        )}
      </div>

      {notice && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800">
          {notice}
        </div>
      )}

      {/* Generator & Self-Healing Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleGenerate} className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900">Configure Target Roadmap</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Career</label>
              <input
                type="text"
                value={targetCareer}
                onChange={(e) => setTargetCareer(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Study Hours / Week</label>
              <input
                type="number"
                min={3}
                max={35}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Learning Pace</label>
              <select
                value={pace}
                onChange={(e) => setPace(e.target.value as typeof pace)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                <option value="INTENSIVE">INTENSIVE</option>
                <option value="BALANCED">BALANCED</option>
                <option value="FLEXIBLE">FLEXIBLE</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading || user.role === 'PARENT'}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {lp ? 'Regenerate Adaptive Path' : 'Generate Adaptive Path'}
          </button>
        </form>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Wrench className="h-4 w-4 text-indigo-600" />
            <h2 className="font-display text-base font-semibold text-slate-900">Self-Healing Schedule Engine</h2>
          </div>
          <p className="text-xs text-slate-600">
            Falling behind? Automatically detect incomplete activities, adjust for reduced weekly capacity, prioritize weak skills, and inject a revision sprint.
          </p>
          <div className="flex items-center gap-3 pt-1">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">New Available Hrs/Week</label>
              <input
                type="number"
                min={4}
                max={30}
                value={healHours}
                onChange={(e) => setHealHours(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={!lp || loading || user.role === 'PARENT'}
              onClick={handleSelfHeal}
              className="mt-5 rounded-lg bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
            >
              Self-Heal Path
            </button>
          </div>
          {lp?.selfHealReason && (
            <div className="text-xs text-amber-700 pt-1">
              Last Self-Heal ({new Date(lp.selfHealedAt || lp.updatedAt).toLocaleDateString()}): {lp.selfHealReason}
            </div>
          )}
        </div>
      </div>

      {/* Weekly Modules */}
      {!lp ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          No active learning roadmap yet. Generate one above based on your Digital Twin gaps.
        </div>
      ) : (
        <div className="space-y-6">
          {lp.milestones.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold text-indigo-600">Target Milestones:</span>
              {lp.milestones.map((m, i) => (
                <span key={i} className="text-slate-700 font-medium">
                  {i + 1}. {m}
                </span>
              ))}
            </div>
          )}

          {lp.weeks.map((week) => (
            <div key={week.weekNumber} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="font-mono text-xs font-semibold text-indigo-600">Week {week.weekNumber}</div>
                  <h3 className="font-display text-lg font-bold text-slate-900">{week.focusTopic}</h3>
                </div>
                <div className="text-xs text-slate-600">
                  Practical Project: <span className="text-slate-900 font-semibold">{week.practicalProject}</span>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {week.activities.map((act) => (
                  <div key={act.id} className="py-4 first:pt-1 last:pb-1 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={user.role === 'PARENT'}
                          onClick={() => handleToggleActivity(act.id)}
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border cursor-pointer transition-colors ${
                            act.completed
                              ? 'border-emerald-600 bg-emerald-50 text-emerald-600'
                              : 'border-slate-300 bg-white text-transparent hover:border-indigo-500'
                          }`}
                          aria-label={`Mark ${act.title} complete`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-indigo-600">{act.day}</span>
                            <span>·</span>
                            <span>{act.resourceType}</span>
                            <span>·</span>
                            <span className="font-mono">{act.estimatedHours}h</span>
                            {act.rescheduled && <span className="text-amber-600 font-medium">· Priority Rescheduled</span>}
                          </div>
                          <div className={`text-sm font-semibold mt-0.5 ${act.completed ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                            {act.title}
                          </div>
                          <div className="mt-1 text-xs text-slate-500 flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                            <span>{act.resourceTitle}</span>
                            <span>·</span>
                            <span>{act.subtopics.join(', ')}</span>
                          </div>
                        </div>
                      </div>

                      {act.quizScore !== undefined && (
                        <span className="font-mono text-xs font-semibold text-emerald-600 shrink-0">
                          Quiz Score: {act.quizScore}%
                        </span>
                      )}
                    </div>

                    {act.quizQuestion && !act.completed && user.role !== 'PARENT' && (
                      <div className="ml-8 rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-2.5 text-xs">
                        <div className="font-semibold text-slate-900">Quick Mastery Check: {act.quizQuestion.prompt}</div>
                        <div className="space-y-1.5">
                          {act.quizQuestion.options.map((opt, idx) => (
                            <label key={idx} className="flex items-center gap-2 text-slate-700 cursor-pointer">
                              <input
                                type="radio"
                                name={`quiz-${act.id}`}
                                checked={quizAnswers[act.id] === idx}
                                onChange={() => setQuizAnswers((prev) => ({ ...prev, [act.id]: idx }))}
                                className="accent-indigo-600"
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                        <button
                          type="button"
                          disabled={quizAnswers[act.id] === undefined}
                          onClick={() => handleToggleActivity(act.id, quizAnswers[act.id])}
                          className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
                        >
                          Submit Quiz & Complete Module
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
