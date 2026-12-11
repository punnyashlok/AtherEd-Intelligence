import React, { useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, ShieldCheck, Sliders } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { User } from '../types/platform';
import type { TwinBundle } from './DashboardTwinView';
import { api } from '../services/api';

interface PerformancePredictionModuleProps {
  user: User;
  bundle: TwinBundle | null;
  onRefreshAll: () => Promise<void>;
}

interface FairnessReport {
  sampleSize: number;
  confusionMatrix: { tp: number; fp: number; tn: number; fn: number };
  metrics: { accuracy: number | null; precision: number | null; recall: number | null; f1: number | null };
  note: string;
  predictionDistribution: { category: string; count: number }[];
  missingDataWarnings: string[];
  groupFairness: {
    group: string;
    sampleSize: number;
    sufficientSample: boolean;
    meanAbsoluteError: number;
    highRiskRate: number;
    parityStatus: string;
  }[];
  policyStatement: string;
}

export const PerformancePredictionModule: React.FC<PerformancePredictionModuleProps> = ({
  user,
  bundle,
  onRefreshAll,
}) => {
  const [tab, setTab] = useState<'prediction' | 'whatif' | 'fairness'>('prediction');
  const [fairness, setFairness] = useState<FairnessReport | null>(null);
  const [recalcLoading, setRecalcLoading] = useState(false);

  const profile = bundle?.profile;
  const prediction = bundle?.prediction;

  // Counterfactual What-If Coach sliders
  const [simAtt, setSimAtt] = useState(profile?.attendanceRate ?? 80);
  const [simHours, setSimHours] = useState(profile?.studyHoursPerWeek ?? 12);
  const [simAssign, setSimAssign] = useState(profile?.assignmentCompletionRate ?? 80);
  const [simPractice, setSimPractice] = useState(3); // sessions per week

  useEffect(() => {
    if (profile) {
      setSimAtt(profile.attendanceRate);
      setSimHours(profile.studyHoursPerWeek);
      setSimAssign(profile.assignmentCompletionRate);
    }
  }, [profile?.id]);

  useEffect(() => {
    if (user.role === 'ADMIN' && tab === 'fairness') {
      api.get<FairnessReport>('/analytics/fairness').then(setFairness).catch(() => {});
    }
  }, [user.role, tab]);

  if (!profile || !prediction) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Select a student profile to inspect academic performance predictions.
      </div>
    );
  }

  // Transparent deterministic What-If calculation matching server weights
  const simCgpa = Number(
    Math.max(
      4.2,
      Math.min(
        9.9,
        profile.cgpa * 0.62 +
          (simAtt / 100) * 1.7 +
          (simAssign / 100) * 1.25 +
          Math.min(24, simHours) * 0.04 +
          simPractice * 0.05,
      ),
    ).toFixed(2),
  );
  const simRiskScore = Math.max(
    6,
    Math.min(
      96,
      Math.round((10 - simCgpa) * 9 + (100 - simAtt) * 0.62 + (100 - simAssign) * 0.42 - simHours * 0.35),
    ),
  );
  const simPassProb = Math.max(35, Math.min(99, Math.round(100 - simRiskScore * 0.72)));
  const simRiskLevel = simRiskScore >= 60 ? 'HIGH' : simRiskScore >= 36 ? 'MEDIUM' : 'LOW';
  const cgpaDelta = Number((simCgpa - prediction.predictedCgpa).toFixed(2));

  const featureData = prediction.featureImportance.map((f) => ({
    feature: f.feature,
    WeightPct: Math.round(f.weight * 100),
    Value: f.studentValue,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Student Performance Prediction</h1>
          <p className="text-sm text-slate-600">
            Explainable baseline scoring, Counterfactual What-If Coach, and Admin Bias & Fairness Guard.
          </p>
        </div>
        <button
          type="button"
          disabled={recalcLoading}
          onClick={async () => {
            setRecalcLoading(true);
            await api.post(`/predictions/${profile.id}/recalculate`);
            await onRefreshAll();
            setRecalcLoading(false);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer whitespace-nowrap transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${recalcLoading ? 'animate-spin' : ''}`} /> Recalculate Baseline
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('prediction')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
            tab === 'prediction' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Explainable Prediction
        </button>
        <button
          type="button"
          onClick={() => setTab('whatif')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
            tab === 'whatif' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Counterfactual What-If Coach
        </button>
        {user.role === 'ADMIN' && (
          <button
            type="button"
            onClick={() => setTab('fairness')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              tab === 'fairness' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bias & Fairness Guard
          </button>
        )}
      </div>

      {tab === 'prediction' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-xs text-slate-700 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-slate-900">{prediction.modelType}:</span> {prediction.disclaimer}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Predicted Term CGPA</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-indigo-600 tabular-nums">
                {prediction.predictedCgpa}
              </div>
              <div className="mt-1 text-xs text-slate-500">Current: {profile.cgpa.toFixed(2)}</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Pass Likelihood</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {prediction.passProbability}%
              </div>
              <div className="mt-1 text-xs text-slate-500">Trend: {prediction.trend}</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Risk Category</div>
              <div
                className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
                  prediction.riskLevel === 'HIGH'
                    ? 'text-rose-600'
                    : prediction.riskLevel === 'MEDIUM'
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                }`}
              >
                {prediction.riskLevel}
              </div>
              <div className="mt-1 text-xs text-slate-500">Score: {profile.riskScore}/100</div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-slate-500">Projected Score</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {prediction.predictedPercentage}%
              </div>
              <div className="mt-1 text-xs text-slate-500">Weighted Baseline</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-1">Feature Importance Weights</h2>
              <p className="text-xs text-slate-500 mb-4">{prediction.explanation}</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={featureData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis type="number" domain={[0, 100]} tick={{ fill: '#475569', fontSize: 11 }} />
                    <YAxis dataKey="feature" type="category" width={140} tick={{ fill: '#334155', fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: 10, fontSize: 12 }}
                    />
                    <Bar dataKey="WeightPct" name="Model Weight %" fill="#4F46E5" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="Value" name="Student Metric" fill="#CBD5E1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-2">Contributing Factors</h2>
              <div className="divide-y divide-slate-100">
                {prediction.contributingFactors.map((f, i) => (
                  <div key={i} className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{f.factor}</div>
                      <div className="text-xs text-slate-600 mt-0.5">{f.impact}</div>
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold shrink-0 ${
                        f.direction === 'POSITIVE' ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      {f.direction}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'whatif' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-base font-semibold text-slate-900">Scenario Simulation Controls</h2>
            </div>
            <p className="text-xs text-slate-600">
              Adjust study habits below to explore how estimated indicators respond. This is an interactive scenario simulation, not a guaranteed outcome.
            </p>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Attendance Percentage</span>
                <span className="font-mono font-semibold text-indigo-600 tabular-nums">{simAtt}%</span>
              </div>
              <input
                type="range"
                min={40}
                max={100}
                value={simAtt}
                onChange={(e) => setSimAtt(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Weekly Study Hours</span>
                <span className="font-mono font-semibold text-indigo-600 tabular-nums">{simHours} hrs/week</span>
              </div>
              <input
                type="range"
                min={2}
                max={35}
                value={simHours}
                onChange={(e) => setSimHours(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Assignment Completion</span>
                <span className="font-mono font-semibold text-indigo-600 tabular-nums">{simAssign}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={100}
                value={simAssign}
                onChange={(e) => setSimAssign(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span className="text-slate-700 font-medium">Weekly Practice / Quiz Frequency</span>
                <span className="font-mono font-semibold text-indigo-600 tabular-nums">{simPractice} sessions/wk</span>
              </div>
              <input
                type="range"
                min={0}
                max={7}
                value={simPractice}
                onChange={(e) => setSimPractice(Number(e.target.value))}
                className="w-full accent-indigo-600"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setSimAtt(profile.attendanceRate);
                setSimHours(profile.studyHoursPerWeek);
                setSimAssign(profile.assignmentCompletionRate);
                setSimPractice(3);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer"
            >
              Reset to Current Digital Twin
            </button>
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="text-xs text-indigo-600 font-semibold">Scenario Simulation Output (Not a Guarantee)</div>
            <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="p-4">
                <div className="text-xs text-slate-500">Simulated Term CGPA</div>
                <div className="mt-1 font-mono text-3xl font-bold text-slate-900 tabular-nums">{simCgpa}</div>
                <div className={`mt-1 font-mono text-xs font-semibold ${cgpaDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {cgpaDelta >= 0 ? `+${cgpaDelta}` : cgpaDelta} vs baseline
                </div>
              </div>
              <div className="p-4">
                <div className="text-xs text-slate-500">Simulated Pass Likelihood</div>
                <div className="mt-1 font-mono text-3xl font-bold text-indigo-600 tabular-nums">{simPassProb}%</div>
                <div className="mt-1 font-mono text-xs font-medium text-slate-600">Risk: {simRiskLevel}</div>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-xs text-slate-700 leading-relaxed">
              {simAtt < 75
                ? 'Scenario Flag: Attendance below 75% sharply depresses projected outcomes. Raising attendance to >= 82% yields the largest single gain.'
                : simAssign < 80
                  ? 'Scenario Insight: Lifting assignment completion above 85% adds steady coursework resilience.'
                  : 'Scenario Insight: Current simulated cadence sustains Low-Risk academic trajectory.'}
            </div>
          </div>
        </div>
      )}

      {tab === 'fairness' && user.role === 'ADMIN' && fairness && (
        <div className="space-y-6">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 text-xs text-slate-700 flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              {fairness.policyStatement} {fairness.note}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Live Model Evaluation (n = {fairness.sampleSize})
              </h2>
              <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 rounded-xl border border-slate-200 font-mono text-xs">
                <div className="p-3.5">
                  <div className="text-slate-500 font-sans">True Positive (At-Risk Caught)</div>
                  <div className="text-lg text-emerald-600 font-bold mt-1">{fairness.confusionMatrix.tp}</div>
                </div>
                <div className="p-3.5">
                  <div className="text-slate-500 font-sans">False Positive</div>
                  <div className="text-lg text-amber-600 font-bold mt-1">{fairness.confusionMatrix.fp}</div>
                </div>
                <div className="p-3.5">
                  <div className="text-slate-500 font-sans">False Negative</div>
                  <div className="text-lg text-rose-600 font-bold mt-1">{fairness.confusionMatrix.fn}</div>
                </div>
                <div className="p-3.5">
                  <div className="text-slate-500 font-sans">True Negative (Nominal)</div>
                  <div className="text-lg text-indigo-600 font-bold mt-1">{fairness.confusionMatrix.tn}</div>
                </div>
              </div>
              <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60 text-center font-mono text-xs">
                <div className="p-3">
                  <div className="text-slate-500 font-sans">Accuracy</div>
                  <div className="text-slate-900 font-bold text-sm mt-0.5">{fairness.metrics.accuracy ?? 'N/A'}</div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500 font-sans">Precision</div>
                  <div className="text-slate-900 font-bold text-sm mt-0.5">{fairness.metrics.precision ?? 'N/A'}</div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500 font-sans">F1 Score</div>
                  <div className="text-indigo-600 font-bold text-sm mt-0.5">{fairness.metrics.f1 ?? 'N/A'}</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Cohort Error Parity & Missing Data Audit
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">Cohort</th>
                      <th className="py-2 pr-3 font-medium text-right">Size</th>
                      <th className="py-2 pr-3 font-medium text-right">Mean Abs CGPA Error</th>
                      <th className="py-2 pr-3 font-medium text-right">High-Risk %</th>
                      <th className="py-2 font-medium text-right">Parity Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fairness.groupFairness.map((g) => (
                      <tr key={g.group}>
                        <td className="py-3 pr-3 text-slate-900 font-medium">{g.group}</td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-700">{g.sampleSize}</td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-700">{g.meanAbsoluteError}</td>
                        <td className="py-3 pr-3 text-right font-mono text-slate-700">{g.highRiskRate}%</td>
                        <td className="py-3 text-right font-mono font-semibold text-indigo-600">{g.parityStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-slate-100">
                <div className="text-xs font-semibold text-amber-700">Missing Data Warnings</div>
                {fairness.missingDataWarnings.map((w, i) => (
                  <div key={i} className="text-xs text-slate-600">
                    · {w}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
