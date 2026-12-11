import React, { useEffect, useState } from 'react';
import { FileUp, Languages, Send, Trash2, UserCheck } from 'lucide-react';
import type { AdmissionLead, Course, InstitutionalDocument, User } from '../types/platform';
import { api } from '../services/api';

interface AdmissionAssistantModuleProps {
  user: User | null;
  courses: Course[];
  onBackToLanding?: () => void;
}

export const AdmissionAssistantModule: React.FC<AdmissionAssistantModuleProps> = ({
  user,
  courses,
  onBackToLanding,
}) => {
  const [tab, setTab] = useState<'assistant' | 'simulator' | 'fit' | 'parent' | 'docs'>('assistant');
  const [language, setLanguage] = useState<'en' | 'hi'>('en');
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<
    { role: 'user' | 'assistant'; text: string; sources?: string[]; unavailable?: string; modelLabel?: string; handoff?: boolean }[]
  >([
    {
      role: 'assistant',
      text: 'Ask about program eligibility, tuition, merit scholarships, campus hostels, or admission deadlines. Answers strictly cite verified institutional documents.',
      sources: ['2026–2027 Admission Policy'],
    },
  ]);
  const [chatLoading, setChatLoading] = useState(false);

  const [compareA, setCompareA] = useState(courses[0]?.id || 'crs-ai-ds');
  const [compareB, setCompareB] = useState(courses[1]?.id || 'crs-cse');

  const [interestsInput, setInterestsInput] = useState('Machine Learning, Climate Tech, Python');
  const [learningPref, setLearningPref] = useState('Hands-on Labs & Projects');
  const [budgetLimit, setBudgetLimit] = useState(4300);
  const [academicScore, setAcademicScore] = useState(82);
  const [careerGoal, setCareerGoal] = useState('AI Reliability Engineer');
  const [fitMatches, setFitMatches] = useState<
    { course: Course; fitScore: number; reasons: string[]; projectedTotalCost: number }[]
  >([]);

  const [parentCourseId, setParentCourseId] = useState(courses[0]?.id || 'crs-ai-ds');
  const [parentBudget, setParentBudget] = useState(4500);
  const [parentExplanation, setParentExplanation] = useState<{
    course: Course;
    explanation: {
      summary: string;
      investmentBreakdown: string;
      careerOutlook: string;
      developmentSupport: string;
      risksToWatch: string;
      modelLabel: string;
    };
  } | null>(null);

  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadNotes, setLeadNotes] = useState('');
  const [leadStatus, setLeadStatus] = useState<string | null>(null);

  const [docs, setDocs] = useState<InstitutionalDocument[]>([]);
  const [leads, setLeads] = useState<AdmissionLead[]>([]);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<InstitutionalDocument['category']>('FAQ');
  const [docContent, setDocContent] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docNotice, setDocNotice] = useState<string | null>(null);

  const isStaff = user?.role === 'ADMIN' || user?.role === 'FACULTY';

  const loadDocsAndLeads = async () => {
    try {
      const dRes = await api.get<{ documents: InstitutionalDocument[] }>('/admissions/docs');
      setDocs(dRes.documents);
      if (isStaff) {
        const lRes = await api.get<{ leads: AdmissionLead[] }>('/admissions/leads');
        setLeads(lRes.leads);
      }
    } catch {
      // public view
    }
  };

  useEffect(() => {
    loadDocsAndLeads();
  }, [user?.id]);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    const q = question.trim();
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setQuestion('');
    setChatLoading(true);
    try {
      const res = await api.post<{
        answer: string;
        verifiedSources: string[];
        unavailableNotice?: string;
        suggestHumanHandoff: boolean;
        modelLabel: string;
      }>('/admissions/chat', { question: q, language });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          sources: res.verifiedSources,
          unavailable: res.unavailableNotice,
          handoff: res.suggestHumanHandoff,
          modelLabel: res.modelLabel,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: err instanceof Error ? err.message : 'Unable to fetch reply.' },
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleRunFitMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.post<{ matches: typeof fitMatches }>('/admissions/fit-match', {
      interests: interestsInput.split(',').map((s) => s.trim()).filter(Boolean),
      learningPreference: learningPref,
      budgetLimit,
      academicScore,
      careerGoal,
    });
    setFitMatches(res.matches);
  };

  const handleParentExplain = async () => {
    const res = await api.post<typeof parentExplanation>('/admissions/parent-explainer', {
      courseId: parentCourseId,
      budgetLimit: parentBudget,
      language,
    });
    setParentExplanation(res);
  };

  const handleSubmitLead = async (e: React.FormEvent, handoffRequested = false) => {
    e.preventDefault();
    setLeadStatus(null);
    try {
      await api.post('/admissions/leads', {
        name: leadName,
        email: leadEmail,
        phone: leadPhone,
        preferredCourseId: compareA,
        interests: interestsInput.split(',').map((s) => s.trim()),
        learningPreference: learningPref,
        budgetLimit,
        academicScore,
        language,
        notes: leadNotes,
        handoffRequested,
      });
      setLeadStatus(
        handoffRequested
          ? 'Human counselor handoff requested and logged with your preferences.'
          : 'Admission inquiry saved. An advisor will follow up shortly.',
      );
      setLeadName('');
      setLeadEmail('');
      setLeadPhone('');
      setLeadNotes('');
      if (isStaff) loadDocsAndLeads();
    } catch (err) {
      setLeadStatus(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setDocNotice(null);
    const fd = new FormData();
    fd.append('title', docTitle);
    fd.append('category', docCategory);
    fd.append('content', docContent);
    if (docFile) fd.append('file', docFile);
    try {
      await api.post('/admissions/docs', fd);
      setDocTitle('');
      setDocContent('');
      setDocFile(null);
      setDocNotice('Institutional document verified and indexed for admission Q&A.');
      loadDocsAndLeads();
    } catch (err) {
      setDocNotice(err instanceof Error ? err.message : 'Upload failed');
    }
  };

  const courseA = courses.find((c) => c.id === compareA) || courses[0];
  const courseB = courses.find((c) => c.id === compareB) || courses[1] || courses[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">AI Admission Assistant</h1>
          <p className="text-sm text-slate-600">
            Document-grounded Q&A (English & Hindi), Admit-to-Outcome Simulator, Fit-Over-Marks matching, and Parent Mode.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLanguage((l) => (l === 'en' ? 'hi' : 'en'))}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 cursor-pointer whitespace-nowrap"
          >
            <Languages className="h-3.5 w-3.5 text-indigo-600" />
            {language === 'en' ? 'English · Switch to हिन्दी' : 'हिन्दी · Switch to English'}
          </button>
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
            >
              Back to Sign In
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        {(
          [
            { id: 'assistant', label: 'Admission Chat & Handoff' },
            { id: 'simulator', label: 'Course Simulator' },
            { id: 'fit', label: 'Fit-Over-Marks Matcher' },
            { id: 'parent', label: 'Parent Explainer' },
            { id: 'docs', label: isStaff ? 'Docs & Leads' : 'Knowledge Base' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === t.id ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'assistant' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 flex flex-col h-[520px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="text-sm font-semibold text-slate-900">Verified Admission Counselor</div>
              <div className="flex gap-2">
                {['Scholarship eligibility?', 'Hostel fees?', 'Deadlines?'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuestion(q)}
                    className="hidden sm:inline-block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 py-4 pr-1">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                      m.role === 'user'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-50 border border-slate-200/80 text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-200 text-xs font-medium text-indigo-600">
                        Verified Sources: {m.sources.join(' · ')}
                      </div>
                    )}
                    {m.unavailable && (
                      <div className="mt-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs text-amber-800">
                        Unverified / Not in Docs: {m.unavailable}
                      </div>
                    )}
                    {m.modelLabel && <div className="mt-1 text-[11px] text-slate-400">{m.modelLabel}</div>}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAsk} className="pt-3 border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={language === 'hi' ? 'फीस, छात्रवृत्ति या हॉस्टल के बारे में पूछें...' : 'Ask about courses, fees, scholarships, or eligibility...'}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={chatLoading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> {chatLoading ? 'Thinking...' : 'Ask'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900">Admission Inquiry & Human Handoff</h2>
            <p className="mt-1 text-xs text-slate-500">
              Save your preferences or connect directly with an institutional admission advisor.
            </p>
            {leadStatus && (
              <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
                {leadStatus}
              </div>
            )}
            <form onSubmit={(e) => handleSubmitLead(e, false)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={leadName}
                onChange={(e) => setLeadName(e.target.value)}
                placeholder="Applicant Full Name"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="email"
                required
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                placeholder="Email Address"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <input
                type="text"
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                placeholder="Phone Number"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <textarea
                rows={3}
                value={leadNotes}
                onChange={(e) => setLeadNotes(e.target.value)}
                placeholder="Questions for counselor (scholarship, hostel, transfer credits)..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
                >
                  Save Inquiry
                </button>
                <button
                  type="button"
                  onClick={(e) => handleSubmitLead(e, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer whitespace-nowrap"
                >
                  <UserCheck className="h-3.5 w-3.5" /> Request Counselor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tab === 'simulator' && courseA && courseB && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Compare Program A</label>
              <select
                value={compareA}
                onChange={(e) => setCompareA(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <label className="block text-xs font-medium text-slate-500 mb-1.5">Compare Program B</label>
              <select
                value={compareB}
                onChange={(e) => setCompareB(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[courseA, courseB].map((c) => {
              const estTotal = (c.tuitionPerSemester + c.hostelFeePerSemester) * c.durationSemesters;
              return (
                <div key={c.id} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <div className="font-mono text-xs font-medium text-indigo-600">{c.code} · {c.durationSemesters} Semesters</div>
                      <h3 className="font-display text-lg font-bold text-slate-900 mt-0.5">{c.title}</h3>
                    </div>
                    <div className="text-right font-mono text-base font-bold text-slate-900 tabular-nums shrink-0">
                      ${estTotal.toLocaleString()}
                      <div className="text-[11px] font-normal text-slate-500">Est. Total Cost</div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold text-slate-900">Academic Journey:</span> {c.outcomes.join(' → ')}
                  </div>
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold text-slate-900">Skills Developed:</span> {c.skillsDeveloped.join(' · ')}
                  </div>
                  <div className="text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold text-slate-900">Career Pathways:</span> {c.careerPathways.join(' · ')}
                  </div>
                  <div className="text-xs text-amber-800 bg-amber-50 rounded-lg px-3.5 py-2.5">
                    <span className="font-semibold">Key Challenges:</span> {c.academicChallenges.join('; ')}
                  </div>
                  <div className="text-xs text-slate-500 pt-1">
                    Eligibility: {c.eligibility} · Deadline: {c.admissionDeadline}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'fit' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleRunFitMatch} className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900">Fit-Over-Marks Preferences</h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Academic Interests</label>
              <input
                type="text"
                value={interestsInput}
                onChange={(e) => setInterestsInput(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Learning Style</label>
              <select
                value={learningPref}
                onChange={(e) => setLearningPref(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option>Hands-on Labs & Projects</option>
                <option>Structured Theoretical Seminars</option>
                <option>Quantitative Case Studies</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Semester Budget ($)</label>
                <input
                  type="number"
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Academic Score %</label>
                <input
                  type="number"
                  min={40}
                  max={100}
                  value={academicScore}
                  onChange={(e) => setAcademicScore(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Career Goal</label>
              <input
                type="text"
                value={careerGoal}
                onChange={(e) => setCareerGoal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Rank Program Matches
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {fitMatches.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Enter your interests, budget, and preferred learning style to discover best-fit degree options.
              </div>
            ) : (
              fitMatches.map((m) => (
                <div key={m.course.id} className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-display text-base font-bold text-slate-900">{m.course.title}</h3>
                    <span className="font-mono text-lg font-bold text-indigo-600 tabular-nums shrink-0">{m.fitScore}% Fit</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    ${m.course.tuitionPerSemester}/sem tuition · Est. program total ${m.projectedTotalCost.toLocaleString()}
                  </div>
                  <ul className="mt-3 space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {m.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'parent' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4 pb-5 border-b border-slate-100">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">Select Program</label>
              <select
                value={parentCourseId}
                onChange={(e) => setParentCourseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Semester Budget Target ($)</label>
              <input
                type="number"
                value={parentBudget}
                onChange={(e) => setParentBudget(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono"
              />
            </div>
            <button
              type="button"
              onClick={handleParentExplain}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
            >
              Generate Parent Summary
            </button>
          </div>

          {parentExplanation && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="text-xs font-semibold text-indigo-600">Program Overview</div>
                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{parentExplanation.explanation.summary}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-indigo-600">Educational Investment & Expenses</div>
                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{parentExplanation.explanation.investmentBreakdown}</p>
              </div>
              <div>
                <div className="text-xs font-semibold text-emerald-700">Career Opportunities & Mentoring</div>
                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                  {parentExplanation.explanation.careerOutlook} {parentExplanation.explanation.developmentSupport}
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-amber-700">Academic Transitions to Watch</div>
                <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{parentExplanation.explanation.risksToWatch}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'docs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-3">Verified Institutional Documents</h2>
            <div className="divide-y divide-slate-100">
              {docs.map((d) => (
                <div key={d.id} className="py-4 first:pt-1 last:pb-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-indigo-600">{d.category} · {d.fileName}</div>
                      <h3 className="text-sm font-semibold text-slate-900 mt-0.5">{d.title}</h3>
                    </div>
                    {user?.role === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.delete(`/admissions/docs/${d.id}`);
                          loadDocsAndLeads();
                        }}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Delete document"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed">{d.content}</p>
                </div>
              ))}
            </div>
          </div>

          {isStaff && (
            <div className="lg:col-span-5 space-y-6">
              <form onSubmit={handleUploadDoc} className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h3 className="font-display text-base font-semibold text-slate-900">Upload Institutional PDF / FAQ</h3>
                {docNotice && <div className="text-xs text-indigo-700">{docNotice}</div>}
                <input
                  type="text"
                  required
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document Title"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <select
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value as InstitutionalDocument['category'])}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="POLICY">POLICY</option>
                  <option value="SCHOLARSHIP">SCHOLARSHIP</option>
                  <option value="HOSTEL">HOSTEL</option>
                  <option value="CURRICULUM">CURRICULUM</option>
                  <option value="FAQ">FAQ</option>
                </select>
                <label className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 cursor-pointer">
                  <FileUp className="h-4 w-4 text-indigo-600" />
                  <span>{docFile ? docFile.name : 'Attach PDF, DOCX, or TXT (optional)'}</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    className="hidden"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  />
                </label>
                <textarea
                  rows={3}
                  value={docContent}
                  onChange={(e) => setDocContent(e.target.value)}
                  placeholder="Or paste verified institutional FAQ text..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Verify & Add to Knowledge Base
                </button>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                <h3 className="font-display text-base font-semibold text-slate-900">Prospective Admission Leads</h3>
                <div className="divide-y divide-slate-100">
                  {leads.map((l) => (
                    <div key={l.id} className="py-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-900">{l.name}</span>
                        <span className="font-mono text-indigo-600">{l.status}</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">{l.email} · {l.language.toUpperCase()}</div>
                      <p className="text-slate-600 mt-1">{l.notes}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
