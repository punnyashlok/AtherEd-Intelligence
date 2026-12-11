import React, { useState } from 'react';
import { Mic, MicOff, Play, Send } from 'lucide-react';
import type { InterviewCategory, InterviewSession, User } from '../types/platform';
import type { TwinBundle } from './DashboardTwinView';
import { api } from '../services/api';

interface InterviewAssistantModuleProps {
  user: User;
  bundle: TwinBundle | null;
  onRefreshAll: () => Promise<void>;
}

export const InterviewAssistantModule: React.FC<InterviewAssistantModuleProps> = ({
  user,
  bundle,
  onRefreshAll,
}) => {
  const profile = bundle?.profile;
  const sessions = bundle?.interviewSessions || [];

  const [category, setCategory] = useState<InterviewCategory>('TECHNICAL');
  const [targetRole, setTargetRole] = useState(profile?.careerGoals || 'AI Reliability Engineer');
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(sessions[0] || null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [loopAlert, setLoopAlert] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!profile) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Select a student profile to run mock interviews.
      </div>
    );
  }

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  const handleVoiceDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (evt: any) => {
      const transcript = evt.results?.[0]?.[0]?.transcript || '';
      setAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleStartSession = async () => {
    setError(null);
    setLoopAlert(null);
    setLoading(true);
    try {
      const res = await api.post<{ session: InterviewSession }>(`/interviews/${profile.id}/start`, {
        category,
        targetRole,
      });
      setActiveSession(res.session);
      setAnswer('');
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start interview');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !answer.trim()) return;
    setLoading(true);
    setError(null);
    setLoopAlert(null);
    try {
      const res = await api.post<{
        session: InterviewSession;
        injectedLearningTopic: string | null;
      }>(`/interviews/${activeSession.id}/answer`, {
        turnIndex: activeSession.currentTurnIndex,
        answer,
      });
      setActiveSession(res.session);
      setAnswer('');
      if (res.injectedLearningTopic) {
        setLoopAlert(
          `Interview-to-Learning Loop Triggered: Weak competency detected. "${res.injectedLearningTopic}" has been added directly to your Learning Path & Digital Twin.`,
        );
      }
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation failed');
    } finally {
      setLoading(false);
    }
  };

  const currentTurn = activeSession?.turns[activeSession.currentTurnIndex];
  const latestEvaluatedTurn = activeSession?.turns
    .slice()
    .reverse()
    .find((t) => Boolean(t.evaluation));

  return (
    <div className="space-y-6">
      <div className="pb-5 border-b border-slate-200/80">
        <h1 className="font-display text-2xl font-bold text-slate-900">AI Interview Preparation Assistant</h1>
        <p className="text-sm text-slate-600">
          One-question-at-a-time mock coaching, STAR behavioral support, Pressure Replay diagnostics, and the Interview-to-Learning Loop.
        </p>
      </div>

      {loopAlert && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          {loopAlert}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Session Starter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-end gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Interview Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as InterviewCategory)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          >
            <option value="TECHNICAL">TECHNICAL</option>
            <option value="BEHAVIOURAL">BEHAVIOURAL (STAR)</option>
            <option value="HR">HR</option>
            <option value="RESUME_BASED">RESUME BASED</option>
            <option value="ROLE_SPECIFIC">ROLE SPECIFIC</option>
          </select>
        </div>
        <div className="flex-1">
          <label className="block text-xs font-medium text-slate-700 mb-1">Target Role</label>
          <input
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="button"
          disabled={loading || user.role === 'PARENT'}
          onClick={handleStartSession}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50 whitespace-nowrap transition-colors"
        >
          <Play className="h-3.5 w-3.5" /> Start New Mock Interview
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Active Turn */}
        <div className="lg:col-span-7 space-y-6">
          {!activeSession ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              Select a category and click "Start New Mock Interview" to begin.
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between text-xs pb-3 border-b border-slate-100">
                <span className="text-indigo-600 font-semibold">
                  {activeSession.category} · Question {activeSession.currentTurnIndex + 1} of {activeSession.turns.length}
                </span>
                <span className="font-mono font-medium text-slate-600 tabular-nums">
                  Session Avg: {activeSession.overallScore}% · {activeSession.status}
                </span>
              </div>

              {currentTurn && (
                <>
                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                    <div className="text-xs text-slate-500 mb-1">
                      Competency: <span className="font-medium text-slate-700">{currentTurn.competency}</span>
                      {currentTurn.starExpected ? ' · Use STAR Framework (Situation, Task, Action, Result)' : ''}
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900 leading-snug">
                      {currentTurn.question}
                    </h2>
                  </div>

                  {!currentTurn.evaluation ? (
                    <form onSubmit={handleSubmitAnswer} className="space-y-3">
                      <textarea
                        rows={5}
                        required
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        placeholder={
                          currentTurn.starExpected
                            ? 'Structure with Situation, Task, Action, and measurable Result...'
                            : 'Write your structured technical explanation...'
                        }
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {speechSupported ? (
                          <button
                            type="button"
                            onClick={handleVoiceDictation}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 cursor-pointer"
                          >
                            {listening ? <MicOff className="h-3.5 w-3.5 text-rose-600" /> : <Mic className="h-3.5 w-3.5 text-indigo-600" />}
                            {listening ? 'Listening...' : 'Voice Answer Mode'}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">Written mode active</span>
                        )}
                        <button
                          type="submit"
                          disabled={loading || user.role === 'PARENT'}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" /> {loading ? 'Evaluating...' : 'Submit Answer'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="space-y-3 text-xs">
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                        <div className="font-semibold text-slate-700 mb-1">Your Answer</div>
                        <p className="text-slate-700">{currentTurn.studentAnswer}</p>
                      </div>
                      {currentTurn.modelAnswer && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                          <div className="font-semibold text-emerald-800 mb-1">Reference Model Answer</div>
                          <p className="text-slate-700 leading-relaxed">{currentTurn.modelAnswer}</p>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Pressure Replay & Evaluation Breakdown */}
          {latestEvaluatedTurn?.evaluation && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Evaluation & Interview Pressure Replay
                </h3>
                <span className="font-mono text-sm font-bold text-indigo-600 tabular-nums">
                  Turn Score: {latestEvaluatedTurn.evaluation.overallTurnScore}%
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-slate-200 rounded-xl border border-slate-200 bg-slate-50/60 text-xs font-mono">
                <div className="p-3">
                  <div className="text-slate-500 font-sans">Relevance</div>
                  <div className="text-slate-900 font-bold text-sm mt-0.5">{latestEvaluatedTurn.evaluation.relevance}%</div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500 font-sans">Tech Accuracy</div>
                  <div className="text-slate-900 font-bold text-sm mt-0.5">{latestEvaluatedTurn.evaluation.technicalAccuracy}%</div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500 font-sans">Clarity</div>
                  <div className="text-slate-900 font-bold text-sm mt-0.5">{latestEvaluatedTurn.evaluation.clarity}%</div>
                </div>
                <div className="p-3">
                  <div className="text-slate-500 font-sans">Structure</div>
                  <div className="text-slate-900 font-bold text-sm mt-0.5">{latestEvaluatedTurn.evaluation.structureScore}%</div>
                </div>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">{latestEvaluatedTurn.evaluation.feedback}</p>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-4 text-xs space-y-1.5">
                <div className="font-semibold text-indigo-600">Pressure Replay Diagnostics</div>
                <div className="text-slate-700">
                  Word Count: <span className="font-mono font-semibold">{latestEvaluatedTurn.evaluation.pressureReplay.wordCount}</span> · Length:{' '}
                  <span className="font-mono font-semibold">{latestEvaluatedTurn.evaluation.pressureReplay.lengthAssessment}</span>
                </div>
                <div className="text-slate-700">
                  Filler Phrases:{' '}
                  {latestEvaluatedTurn.evaluation.pressureReplay.fillerPhrases.join(', ') || 'None detected'} · Repetition:{' '}
                  {latestEvaluatedTurn.evaluation.pressureReplay.repetitionDetected.join(', ') || 'None detected'}
                </div>
                <div className="text-slate-600">{latestEvaluatedTurn.evaluation.pressureReplay.structureNotes}</div>
                <div className="text-[11px] text-slate-500">{latestEvaluatedTurn.evaluation.pressureReplay.disclaimer}</div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Session History */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-3 h-fit">
          <h3 className="font-display text-base font-semibold text-slate-900 pb-2 border-b border-slate-100">
            Saved Interview History
          </h3>
          {sessions.length === 0 ? (
            <p className="text-xs text-slate-500">No interview sessions recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSession(s)}
                  className={`w-full text-left py-3.5 px-2.5 rounded-xl text-xs transition-colors cursor-pointer ${
                    activeSession?.id === s.id
                      ? 'bg-indigo-50/80'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>
                      {s.category} · {s.targetRole}
                    </span>
                    <span className="font-mono text-indigo-600 tabular-nums">{s.overallScore}%</span>
                  </div>
                  <div className="mt-1 text-slate-500">
                    {s.status} · {new Date(s.createdAt).toLocaleDateString()}
                  </div>
                  {s.triggeredLearningTopics.length > 0 && (
                    <div className="mt-1 font-medium text-amber-700">
                      Learning Loop Added: {s.triggeredLearningTopics.join(', ')}
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
