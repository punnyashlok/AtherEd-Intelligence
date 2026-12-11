import React, { useState } from 'react';
import { Briefcase, Compass, RefreshCw, Shield } from 'lucide-react';
import type { User } from '../types/platform';
import type { TwinBundle } from './DashboardTwinView';
import { api } from '../services/api';

interface CareerEngineModuleProps {
  user: User;
  bundle: TwinBundle | null;
  onRefreshAll: () => Promise<void>;
  onBuildLearningPath: (targetCareer: string) => Promise<void>;
}

export const CareerEngineModule: React.FC<CareerEngineModuleProps> = ({
  user,
  bundle,
  onRefreshAll,
  onBuildLearningPath,
}) => {
  const [filter, setFilter] = useState<'ALL' | 'CORE' | 'HIDDEN_FIT'>('ALL');
  const [loading, setLoading] = useState(false);

  const profile = bundle?.profile;
  const recommendations = bundle?.careerRecommendations || [];

  if (!profile) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Select a student profile to inspect career matches.
      </div>
    );
  }

  const filtered = recommendations.filter((r) => filter === 'ALL' || r.category === filter);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      await api.post(`/careers/${profile.id}/generate`);
      await onRefreshAll();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Career Recommendation Engine</h1>
          <p className="text-sm text-slate-600">
            Digital Twin skill matching, Hidden-Fit discovery beyond generic roles, and Career Stress-Testing.
          </p>
        </div>
        {user.role !== 'PARENT' && (
          <button
            type="button"
            disabled={loading}
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            {loading ? 'Analyzing Twin...' : 'Recompute Career Matches'}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
          {(
            [
              { id: 'ALL', label: `All Matches (${recommendations.length})` },
              { id: 'CORE', label: 'Core Fit' },
              { id: 'HIDDEN_FIT', label: 'Hidden-Fit Careers' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                filter === f.id ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500">
          Inputs: {profile.skills.length} Twin skills · Interests: {profile.careerInterests.join(', ')}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">No career recommendations generated yet.</p>
          <button
            type="button"
            onClick={handleRefresh}
            className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
          >
            Generate Recommendations
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((rec) => (
            <div key={rec.id} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs">
                    {rec.category === 'HIDDEN_FIT' ? (
                      <Compass className="h-4 w-4 text-indigo-600" />
                    ) : (
                      <Briefcase className="h-4 w-4 text-slate-500" />
                    )}
                    <span className="font-semibold text-indigo-600">
                      {rec.category === 'HIDDEN_FIT' ? 'Hidden-Fit Discovery' : 'Core Alignment'}
                    </span>
                  </div>
                  <h2 className="mt-1 font-display text-xl font-bold text-slate-900">{rec.roleTitle}</h2>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">{rec.explanation}</p>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="font-mono text-3xl font-bold text-indigo-600 tabular-nums">{rec.matchPercentage}%</div>
                  <div className="text-xs text-slate-500">Twin Alignment</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60 text-xs">
                <div className="p-4">
                  <div className="font-semibold text-slate-900 mb-1.5">Required Competencies</div>
                  <div className="text-slate-600">{rec.requiredCompetencies.join(' · ')}</div>
                </div>
                <div className="p-4">
                  <div className="font-semibold text-amber-700 mb-1.5">Skill Gaps to Close</div>
                  <div className="text-amber-700">
                    {rec.missingSkills.length > 0 ? rec.missingSkills.join(' · ') : 'No critical gaps detected'}
                  </div>
                </div>
                <div className="p-4">
                  <div className="font-semibold text-slate-900 mb-1.5">Recommended Portfolio Projects</div>
                  <div className="text-slate-600">{rec.recommendedProjects.join('; ')}</div>
                </div>
              </div>

              {/* Career Stress-Test */}
              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <Shield className="h-4 w-4 text-indigo-600" />
                    Career Stress-Test · {rec.stressTest.resilienceLabel}
                  </div>
                  <span className="font-mono text-xs font-semibold text-indigo-600 tabular-nums">
                    Future Resilience: {rec.stressTest.resilienceScore}/100
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <div className="text-slate-500">AI Automation Exposure</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">{rec.stressTest.aiAutomationExposure}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Skill Obsolescence</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">{rec.stressTest.skillObsolescenceRisk}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Market Uncertainty</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">{rec.stressTest.marketUncertainty}</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Adaptability Need</div>
                    <div className="font-mono font-semibold text-slate-900 mt-0.5">{rec.stressTest.adaptabilityRequirement}</div>
                  </div>
                </div>

                <p className="text-xs text-slate-600">{rec.stressTest.explanation}</p>
                <div className="text-[11px] text-slate-500">{rec.stressTest.dataSourceNote}</div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="text-xs text-slate-500">
                  Roadmap Sequence: {rec.learningRoadmap.join(' → ')}
                </div>
                {user.role !== 'PARENT' && (
                  <button
                    type="button"
                    onClick={() => onBuildLearningPath(rec.roleTitle)}
                    className="rounded-lg bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    Build Learning Path for This Career →
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
