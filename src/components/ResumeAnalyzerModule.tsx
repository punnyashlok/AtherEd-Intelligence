import React, { useState } from 'react';
import { CheckCircle2, Clock, Download, FileUp, ShieldCheck } from 'lucide-react';
import type { SkillAssessment, User } from '../types/platform';
import type { TwinBundle } from './DashboardTwinView';
import { api } from '../services/api';

interface ResumeAnalyzerModuleProps {
  user: User;
  bundle: TwinBundle | null;
  onRefreshAll: () => Promise<void>;
}

export const ResumeAnalyzerModule: React.FC<ResumeAnalyzerModuleProps> = ({
  user,
  bundle,
  onRefreshAll,
}) => {
  const [tab, setTab] = useState<'analyze' | 'verifier' | 'timetravel'>('analyze');
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [targetJd, setTargetJd] = useState('Junior AI Reliability Engineer: Python, Pytest, SQL, FastAPI, Docker, Model Evaluation');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Verifier state
  const [selectedSkill, setSelectedSkill] = useState('Python');
  const [activeChallenge, setActiveChallenge] = useState<SkillAssessment | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [verifying, setVerifying] = useState(false);

  const profile = bundle?.profile;
  const latestAnalysis = bundle?.resumeAnalyses?.[0] || null;
  const assessments = bundle?.skillAssessments || [];

  if (!profile) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Select a student profile to run resume analysis and skill verification.
      </div>
    );
  }

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setAnalyzing(true);
    try {
      const fd = new FormData();
      fd.append('studentId', profile.id);
      if (pastedText.trim()) fd.append('pastedText', pastedText.trim());
      if (targetJd.trim()) fd.append('targetJobDescription', targetJd.trim());
      if (file) fd.append('file', file);

      await api.post('/resumes/analyze', fd);
      await onRefreshAll();
      setFile(null);
      setNotice('Resume analyzed. Extracted skills & updated Career Recommendations in your Digital Twin.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownloadImproved = () => {
    if (!latestAnalysis) return;
    const blob = new Blob([latestAnalysis.improvedResumeMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${profile.name.replace(/\s+/g, '_')}_Improved_Resume.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleStartChallenge = async (skillName: string) => {
    setError(null);
    setVerifying(true);
    try {
      const res = await api.post<{ assessment: SkillAssessment }>('/resumes/verify/challenge', {
        studentId: profile.id,
        skillName,
      });
      setActiveChallenge(res.assessment);
      setChallengeAnswer('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate verification challenge');
    } finally {
      setVerifying(false);
    }
  };

  const handleSubmitChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChallenge) return;
    setVerifying(true);
    setError(null);
    try {
      const res = await api.post<{ assessment: SkillAssessment }>('/resumes/verify/submit', {
        assessmentId: activeChallenge.id,
        answer: challengeAnswer,
      });
      setActiveChallenge(res.assessment);
      await onRefreshAll();
      setNotice(`Skill "${res.assessment.skillName}" verified at ${res.assessment.verifiedLevel}% and synced to Digital Twin.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Challenge submission failed');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">AI Resume Analyzer</h1>
          <p className="text-sm text-slate-600">
            PDF/DOCX parsing, JD gap matching, Resume-vs-Reality skill verification, and Resume Time-Travel.
          </p>
        </div>
        {latestAnalysis && (
          <button
            type="button"
            onClick={handleDownloadImproved}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-indigo-600" /> Download Improved Resume (.md)
          </button>
        )}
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

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        <button
          type="button"
          onClick={() => setTab('analyze')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
            tab === 'analyze' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Resume Extraction & Audit
        </button>
        <button
          type="button"
          onClick={() => setTab('verifier')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
            tab === 'verifier' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Resume-vs-Reality Verifier
        </button>
        <button
          type="button"
          onClick={() => setTab('timetravel')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
            tab === 'timetravel' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Resume Time-Travel
        </button>
      </div>

      {tab === 'analyze' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAnalyze} className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900">Upload or Paste Resume</h2>
            <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-xs text-slate-600 hover:border-indigo-400 hover:bg-indigo-50/40 cursor-pointer transition-colors">
              <FileUp className="h-4 w-4 text-indigo-600" />
              <span>{file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : 'Upload PDF, DOCX, TXT, or MD (max 5 MB)'}</span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Or Paste Resume Content</label>
              <textarea
                rows={5}
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste experience, skills, projects, and education..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Job Description (optional JD matching)</label>
              <textarea
                rows={3}
                value={targetJd}
                onChange={(e) => setTargetJd(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={analyzing || user.role === 'PARENT'}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50 transition-colors"
            >
              {analyzing ? 'Analyzing & Syncing Digital Twin...' : 'Analyze Resume & Sync Career Gaps'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            {!latestAnalysis ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
                No resume uploaded yet. Upload a PDF/DOCX or paste resume text to generate section scores and skill gaps.
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-xs font-medium text-indigo-600">
                        {latestAnalysis.fileName} · {latestAnalysis.modelLabel}
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-900 mt-0.5">
                        {latestAnalysis.extracted.name}
                      </h2>
                    </div>
                    <div className="flex gap-6 font-mono">
                      <div className="text-right">
                        <div className="text-[11px] font-sans text-slate-500">Resume Score</div>
                        <div className="text-xl font-bold text-slate-900 tabular-nums">{latestAnalysis.overallScore}/100</div>
                      </div>
                      {latestAnalysis.jdMatchScore !== undefined && (
                        <div className="text-right">
                          <div className="text-[11px] font-sans text-slate-500">JD Match</div>
                          <div className="text-xl font-bold text-indigo-600 tabular-nums">{latestAnalysis.jdMatchScore}%</div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70">
                    {latestAnalysis.sectionEvaluations.map((sec) => (
                      <div key={sec.section} className="p-3.5">
                        <div className="flex justify-between text-xs">
                          <span className="font-semibold text-slate-900">{sec.section}</span>
                          <span className="font-mono font-semibold text-indigo-600 tabular-nums">{sec.score}%</span>
                        </div>
                        <p className="mt-1.5 text-xs text-slate-600">{sec.feedback}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-800 mb-1">Extracted Technical Skills</div>
                      <div className="text-slate-600">{latestAnalysis.extracted.skills.join(' · ')}</div>
                    </div>
                    <div>
                      <div className="font-semibold text-amber-700 mb-1">Missing JD Keywords</div>
                      <div className="text-amber-700">{latestAnalysis.missingKeywords.join(' · ') || 'None'}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                  <h3 className="font-display text-base font-semibold text-slate-900 mb-2">
                    Weak Bullets & Stronger Rewrites
                  </h3>
                  <div className="divide-y divide-slate-100">
                    {latestAnalysis.weakBullets.map((b, i) => (
                      <div key={i} className="py-3.5 first:pt-1 last:pb-1 text-xs space-y-1.5">
                        <div className="text-rose-700 font-medium">Original: "{b.original}"</div>
                        <div className="text-slate-500">Issue: {b.issue}</div>
                        <div className="text-emerald-700 font-medium">Improved: "{b.improved}"</div>
                      </div>
                    ))}
                  </div>
                  {latestAnalysis.grammarSuggestions.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
                      <span className="text-slate-900 font-semibold">Grammar & Style Tips:</span>{' '}
                      {latestAnalysis.grammarSuggestions.join(' · ')}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'verifier' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              <h2 className="font-display text-base font-semibold text-slate-900">Self-Reported vs Verified Skills</h2>
            </div>
            <p className="text-xs text-slate-600">
              Select any claimed skill to generate a practical micro-challenge. Verified scores update your Digital Twin and Career Engine.
            </p>
            <div className="divide-y divide-slate-100">
              {profile.skills.map((sk) => (
                <div key={sk.name} className="flex items-center justify-between py-3 first:pt-1 last:pb-1 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">{sk.name}</div>
                    <div className="font-mono text-slate-500 mt-0.5">
                      Self {sk.selfReportedLevel}% ·{' '}
                      <span className={sk.verifiedLevel !== null ? 'text-indigo-600 font-semibold' : 'text-amber-600 font-semibold'}>
                        {sk.verifiedLevel !== null ? `Verified ${sk.verifiedLevel}%` : 'Unverified'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={verifying}
                    onClick={() => {
                      setSelectedSkill(sk.name);
                      handleStartChallenge(sk.name);
                    }}
                    className="rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer transition-colors"
                  >
                    Verify
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            {activeChallenge ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    Practical Challenge: {activeChallenge.skillName}
                  </h3>
                  <span className="font-mono text-xs font-semibold text-indigo-600">{activeChallenge.status}</span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-sm text-slate-800 leading-relaxed">
                  {activeChallenge.challengePrompt}
                </div>
                {activeChallenge.status === 'PENDING' ? (
                  <form onSubmit={handleSubmitChallenge} className="space-y-3">
                    <textarea
                      rows={5}
                      required
                      value={challengeAnswer}
                      onChange={(e) => setChallengeAnswer(e.target.value)}
                      placeholder={`Write your practical ${selectedSkill} code, query, or engineering explanation...`}
                      className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={verifying}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      {verifying ? 'Evaluating...' : 'Submit for Provisional Verification'}
                    </button>
                  </form>
                ) : (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs space-y-1.5">
                    <div className="flex items-center gap-2 font-semibold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Provisional Verified Level: {activeChallenge.verifiedLevel}%
                    </div>
                    <p className="text-slate-700">{activeChallenge.feedback}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
                Click "Verify" next to any skill on the left to test real mastery vs resume claims.
              </div>
            )}

            {assessments.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900 mb-1">Completed Verification History</h3>
                <div className="divide-y divide-slate-100">
                  {assessments
                    .filter((a) => a.status === 'COMPLETED')
                    .map((a) => (
                      <div key={a.id} className="py-3 first:pt-1 last:pb-1 text-xs">
                        <div className="flex justify-between font-semibold text-slate-900">
                          <span>{a.skillName}</span>
                          <span className="font-mono text-indigo-600">{a.verifiedLevel}% Verified</span>
                        </div>
                        <p className="mt-1 text-slate-600">{a.feedback}</p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'timetravel' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          {!latestAnalysis ? (
            <p className="text-sm text-slate-600">Upload or analyze a resume first to generate your Resume Time-Travel projection.</p>
          ) : (
            <>
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{latestAnalysis.projectedFutureResume.disclaimer}</span>
              </div>

              <div>
                <div className="text-xs text-indigo-600 font-semibold">{latestAnalysis.projectedFutureResume.targetTimeline}</div>
                <h2 className="mt-1 font-display text-xl font-bold text-slate-900">
                  {latestAnalysis.projectedFutureResume.projectedHeadline}
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/70 text-xs">
                <div className="p-4">
                  <div className="font-semibold text-slate-900 mb-2">Projected Target Skills</div>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    {latestAnalysis.projectedFutureResume.projectedSkills.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4">
                  <div className="font-semibold text-slate-900 mb-2">Projected Portfolio Projects</div>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    {latestAnalysis.projectedFutureResume.projectedProjects.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-4">
                  <div className="font-semibold text-slate-900 mb-2">Projected Milestones</div>
                  <ul className="space-y-1 text-slate-600 list-disc pl-4">
                    {latestAnalysis.projectedFutureResume.projectedAchievements.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
