import React, { useState } from 'react';
import { Download, Plus, Search, ShieldAlert, Trash2, Upload } from 'lucide-react';
import type { Course, InterventionType, StudentProfile, User } from '../types/platform';
import type { TwinBundle } from './DashboardTwinView';
import { api } from '../services/api';

interface SmartStudentManagementModuleProps {
  user: User;
  students: StudentProfile[];
  courses: Course[];
  activeStudentId: string;
  bundle: TwinBundle | null;
  onSelectStudent: (id: string) => void;
  onRefreshAll: () => Promise<void>;
}

export const SmartStudentManagementModule: React.FC<SmartStudentManagementModuleProps> = ({
  user,
  students,
  courses,
  activeStudentId,
  bundle,
  onSelectStudent,
  onRefreshAll,
}) => {
  const isStaff = user.role === 'ADMIN' || user.role === 'FACULTY';
  const [tab, setTab] = useState<'directory' | 'records' | 'radar'>(isStaff ? 'directory' : 'records');
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'MEDIUM' | 'LOW'>('ALL');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add student form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRoll, setNewRoll] = useState('');
  const [newCourseId, setNewCourseId] = useState(courses[0]?.id || 'crs-ai-ds');
  const [newSem, setNewSem] = useState(1);
  const [newCgpa, setNewCgpa] = useState(7.8);
  const [newAtt, setNewAtt] = useState(86);

  // Edit fee/profile form
  const [editFeeStatus, setEditFeeStatus] = useState<StudentProfile['feeStatus']>('PAID');
  const [editFeeBalance, setEditFeeBalance] = useState(0);

  // Marks entry
  const [subjCode, setSubjCode] = useState('CS304');
  const [subjName, setSubjName] = useState('Database & Distributed Data');
  const [marksVal, setMarksVal] = useState(78);

  // Attendance entry
  const [attSubj, setAttSubj] = useState('CS301');

  // Intervention form
  const [ivType, setIvType] = useState<InterventionType>('FACULTY_MENTORING');
  const [ivNotes, setIvNotes] = useState('');

  // CSV Import
  const [csvText, setCsvText] = useState('');
  const [showCsvModal, setShowCsvModal] = useState(false);

  const filteredStudents = students.filter((s) => {
    const q = search.toLowerCase();
    const matchText =
      !q || s.name.toLowerCase().includes(q) || s.rollNumber.toLowerCase().includes(q) || s.email.toLowerCase().includes(q);
    const matchRisk = riskFilter === 'ALL' || s.riskLevel === riskFilter;
    const matchDept = deptFilter === 'ALL' || s.department === deptFilter;
    return matchText && matchRisk && matchDept;
  });

  const activeProfile = bundle?.profile || students.find((s) => s.id === activeStudentId) || students[0];

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const res = await api.post<{ student: StudentProfile }>('/students', {
        name: newName,
        email: newEmail,
        rollNumber: newRoll,
        courseId: newCourseId,
        semester: newSem,
        cgpa: newCgpa,
        attendanceRate: newAtt,
      });
      setShowAddForm(false);
      setNewName('');
      setNewEmail('');
      setNewRoll('');
      onSelectStudent(res.student.id);
      await onRefreshAll();
      setFeedback(`Registered ${res.student.name} and initialized Digital Twin.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create student');
    }
  };

  const handleRecordAttendance = async (studentId: string, status: 'PRESENT' | 'ABSENT' | 'LATE') => {
    setError(null);
    try {
      await api.post(`/students/${studentId}/attendance`, { subjectCode: attSubj, status });
      await onRefreshAll();
      setFeedback(`Attendance marked ${status} for ${attSubj}; Digital Twin & Early Signal Radar updated.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Attendance update failed');
    }
  };

  const handleRecordMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    setError(null);
    try {
      await api.post(`/students/${activeProfile.id}/marks`, {
        subjectCode: subjCode,
        subjectName: subjName,
        marks: marksVal,
        maxMarks: 100,
      });
      await onRefreshAll();
      setFeedback(`Updated ${subjCode} marks to ${marksVal}/100 and recalculated Performance Prediction.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Marks update failed');
    }
  };

  const handleSaveIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProfile) return;
    setError(null);
    try {
      await api.post('/interventions', {
        studentId: activeProfile.id,
        type: ivType,
        triggerSignal: activeProfile.earlySignals[0]?.factor || 'Faculty monitoring review',
        notes: ivNotes,
      });
      setIvNotes('');
      await onRefreshAll();
      setFeedback(`Intervention (${ivType.replace(/_/g, ' ')}) recorded for ${activeProfile.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to log intervention');
    }
  };

  const handleOutcomeUpdate = async (ivId: string, outcome: 'IMPROVED' | 'NO_CHANGE') => {
    try {
      await api.patch(`/interventions/${ivId}`, { status: 'COMPLETED', outcome });
      await onRefreshAll();
      setFeedback(`Intervention marked COMPLETED (${outcome}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post<{ imported: number }>('/students/import/csv', { csvText });
      setShowCsvModal(false);
      setCsvText('');
      await onRefreshAll();
      setFeedback(`Imported ${res.imported} student record(s) from CSV.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Smart Student Management</h1>
          <p className="text-sm text-slate-600">
            Student profiles, attendance, subject marks, fee status, CSV operations, and mentoring interventions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isStaff && (
            <>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" /> Register Student
              </button>
              <button
                type="button"
                onClick={() => setShowCsvModal((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" /> Import CSV
              </button>
              <button
                type="button"
                onClick={() => api.downloadCsv('/students/export/csv', 'aethered_students.csv')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {showAddForm && isStaff && (
        <form onSubmit={handleCreateStudent} className="rounded-2xl border border-slate-200 bg-white p-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            placeholder="Student Full Name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="Student Email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            placeholder="Roll Number (optional)"
            value={newRoll}
            onChange={(e) => setNewRoll(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <select
            value={newCourseId}
            onChange={(e) => setNewCourseId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              max={8}
              value={newSem}
              onChange={(e) => setNewSem(Number(e.target.value))}
              placeholder="Sem"
              className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2 py-2 text-sm text-slate-900 font-mono focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              value={newCgpa}
              onChange={(e) => setNewCgpa(Number(e.target.value))}
              placeholder="CGPA"
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-2 text-sm text-slate-900 font-mono focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={100}
              value={newAtt}
              onChange={(e) => setNewAtt(Number(e.target.value))}
              placeholder="Att%"
              className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2 py-2 text-sm text-slate-900 font-mono focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer transition-colors"
            >
              Save Record
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {showCsvModal && isStaff && (
        <form onSubmit={handleImportCsv} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="text-xs font-medium text-slate-700">
            Paste CSV lines (`RollNumber,Name,Email,Department,CGPA,Attendance%`):
          </div>
          <textarea
            rows={4}
            required
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={'RollNumber,Name,Email,Department,CGPA,Attendance\nAE26-901,Riya Sen,riya@example.edu,Computer Science & AI,8.3,88'}
            className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
            >
              Import Rows
            </button>
            <button
              type="button"
              onClick={() => setShowCsvModal(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit">
        {isStaff && (
          <button
            type="button"
            onClick={() => setTab('directory')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              tab === 'directory' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student Directory ({students.length})
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab('records')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'records' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Attendance, Marks & Fees
        </button>
        <button
          type="button"
          onClick={() => setTab('radar')}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'radar' ? 'bg-white text-slate-900 font-semibold shadow-2xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Early Signal Radar & Interventions
        </button>
      </div>

      {tab === 'directory' && isStaff && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, roll number, or email..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Departments</option>
              <option value="Computer Science & AI">Computer Science & AI</option>
              <option value="Data & Quantitative Systems">Data & Quantitative Systems</option>
            </select>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as typeof riskFilter)}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Risk Levels</option>
              <option value="HIGH">High Risk</option>
              <option value="MEDIUM">Medium Risk</option>
              <option value="LOW">Low Risk</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2.5 pr-3 font-medium">Roll No</th>
                  <th className="py-2.5 pr-3 font-medium">Student</th>
                  <th className="py-2.5 pr-3 font-medium">Department</th>
                  <th className="py-2.5 pr-3 font-medium text-right">CGPA</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Attendance</th>
                  <th className="py-2.5 pr-3 font-medium">Risk</th>
                  <th className="py-2.5 pr-3 font-medium">Fees</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((s) => (
                  <tr
                    key={s.id}
                    className={`hover:bg-slate-50 transition-colors ${
                      s.id === activeProfile?.id ? 'bg-indigo-50/50' : ''
                    }`}
                  >
                    <td className="py-3 pr-3 font-mono font-medium text-indigo-600">{s.rollNumber}</td>
                    <td className="py-3 pr-3">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStudent(s.id);
                          setTab('records');
                        }}
                        className="font-semibold text-slate-900 hover:text-indigo-600 cursor-pointer text-left"
                      >
                        {s.name}
                      </button>
                      <div className="text-[11px] text-slate-500">
                        {s.email} {s.isDemo ? '· Demo Record' : ''}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-600">{s.department}</td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {s.cgpa.toFixed(2)}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono tabular-nums text-slate-900">{s.attendanceRate}%</td>
                    <td className="py-3 pr-3 font-mono font-semibold">
                      <span
                        className={
                          s.riskLevel === 'HIGH'
                            ? 'text-rose-600'
                            : s.riskLevel === 'MEDIUM'
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                        }
                      >
                        {s.riskLevel}
                      </span>
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-600">{s.feeStatus}</td>
                    <td className="py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStudent(s.id);
                          setTab('records');
                        }}
                        className="font-semibold text-indigo-600 hover:underline cursor-pointer"
                      >
                        Manage
                      </button>
                      {user.role === 'ADMIN' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await api.delete(`/students/${s.id}`);
                            await onRefreshAll();
                          }}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          aria-label="Delete student"
                        >
                          <Trash2 className="inline h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'records' && activeProfile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-6">
            {/* Attendance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Attendance Control · {activeProfile.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Current rate: {activeProfile.attendanceRate}% (updates Digital Twin automatically)
                  </p>
                </div>
              </div>

              {isStaff && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={attSubj}
                    onChange={(e) => setAttSubj(e.target.value)}
                    placeholder="Subject Code"
                    className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRecordAttendance(activeProfile.id, 'PRESENT')}
                    className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer transition-colors"
                  >
                    Mark Present
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRecordAttendance(activeProfile.id, 'LATE')}
                    className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 cursor-pointer transition-colors"
                  >
                    Mark Late
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRecordAttendance(activeProfile.id, 'ABSENT')}
                    className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer transition-colors"
                  >
                    Mark Absent
                  </button>
                </div>
              )}

              <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto text-xs">
                {(bundle?.academicRecords || []).length > 0 &&
                  (bundle as any).attendanceRecords?.slice(0, 6).map((a: any) => (
                    <div key={a.id} className="flex justify-between py-2.5 first:pt-1 last:pb-1">
                      <span className="font-mono text-slate-600">
                        {a.date} · {a.subjectCode}
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          a.status === 'PRESENT'
                            ? 'text-emerald-600'
                            : a.status === 'LATE'
                              ? 'text-amber-600'
                              : 'text-rose-600'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Fee & Profile Ledger */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900">Fee & Enrollment Status</h2>
                <span className="font-mono text-xs font-semibold text-indigo-600">
                  {activeProfile.feeStatus} · Balance ${activeProfile.feeBalance}
                </span>
              </div>
              {isStaff && (
                <div className="flex flex-wrap gap-2 pt-2">
                  <select
                    value={editFeeStatus}
                    onChange={(e) => setEditFeeStatus(e.target.value as StudentProfile['feeStatus'])}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  >
                    <option value="PAID">PAID</option>
                    <option value="PARTIAL">PARTIAL</option>
                    <option value="DUE">DUE</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={editFeeBalance}
                    onChange={(e) => setEditFeeBalance(Number(e.target.value))}
                    className="w-28 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 font-mono focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await api.patch(`/students/${activeProfile.id}`, {
                        feeStatus: editFeeStatus,
                        feeBalance: editFeeBalance,
                      });
                      await onRefreshAll();
                      setFeedback('Fee ledger updated.');
                    }}
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    Update Fee
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Marks & Assignments */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">Subject Marks & CGPA</h2>
              {isStaff && (
                <form onSubmit={handleRecordMarks} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={subjCode}
                    onChange={(e) => setSubjCode(e.target.value)}
                    placeholder="Code"
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="text"
                    value={subjName}
                    onChange={(e) => setSubjName(e.target.value)}
                    placeholder="Subject Name"
                    className="sm:col-span-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={marksVal}
                      onChange={(e) => setMarksVal(Number(e.target.value))}
                      className="w-16 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-100 text-xs">
                {(bundle?.academicRecords || []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between py-3 first:pt-1 last:pb-1">
                    <div>
                      <span className="font-mono font-semibold text-indigo-600">{r.subjectCode}</span>
                      <span className="ml-2 text-slate-800">{r.subjectName}</span>
                    </div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums">
                      {r.marks}/{r.maxMarks} ({r.grade})
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'radar' && activeProfile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-indigo-600" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Early Signal Radar · {activeProfile.name}
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                Risk Score {activeProfile.riskScore}/100
              </span>
            </div>

            {activeProfile.earlySignals.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No active risk alerts for this student.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {activeProfile.earlySignals.map((sig) => (
                  <div key={sig.id} className="py-3.5 first:pt-1 last:pb-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900">{sig.factor}</span>
                      <span className={sig.severity === 'HIGH' ? 'text-rose-600 font-mono font-semibold' : 'text-amber-600 font-mono font-semibold'}>
                        {sig.severity} RISK
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{sig.reason}</p>
                    <div className="mt-1.5 text-xs font-medium text-indigo-600">
                      Recommended Action: {sig.recommendedIntervention.replace(/_/g, ' ')}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {isStaff && (
              <form onSubmit={handleSaveIntervention} className="pt-4 border-t border-slate-100 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">Log Faculty Intervention</h3>
                <select
                  value={ivType}
                  onChange={(e) => setIvType(e.target.value as InterventionType)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                >
                  <option value="FACULTY_MENTORING">Faculty Mentoring</option>
                  <option value="REVISION_SCHEDULE">Revision Schedule</option>
                  <option value="PEER_LEARNING">Peer Learning Group</option>
                  <option value="ASSIGNMENT_RECOVERY">Assignment Recovery Plan</option>
                  <option value="COUNSELLING_REFERRAL">Counselling Referral</option>
                </select>
                <textarea
                  rows={2}
                  required
                  value={ivNotes}
                  onChange={(e) => setIvNotes(e.target.value)}
                  placeholder="Describe mentoring action plan and target review date..."
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer transition-colors"
                >
                  Record Intervention
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Intervention History & Outcome Tracking
            </h2>
            {(bundle?.interventions || []).length === 0 ? (
              <p className="text-xs text-slate-500">No interventions recorded yet for this student.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {bundle?.interventions.map((iv) => (
                  <div key={iv.id} className="py-4 first:pt-1 last:pb-1 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{iv.type.replace(/_/g, ' ')}</span>
                      <span className="font-mono font-medium text-indigo-600">
                        {iv.status} · {iv.outcome}
                      </span>
                    </div>
                    <div className="text-slate-500">
                      Trigger: {iv.triggerSignal} · Pre-Risk: {iv.preRiskScore}/100
                      {iv.postRiskScore !== undefined ? ` → Post-Risk: ${iv.postRiskScore}/100` : ''}
                    </div>
                    <p className="text-slate-700">{iv.notes}</p>
                    {isStaff && iv.outcome === 'PENDING' && (
                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleOutcomeUpdate(iv.id, 'IMPROVED')}
                          className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          Mark Outcome Improved
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOutcomeUpdate(iv.id, 'NO_CHANGE')}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Mark No Change
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
