import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  FileSearch,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  MessageSquareCode,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type { Course, NotificationItem, StudentProfile, User } from './types/platform';
import { api, setMemoryAuthToken } from './services/api';
import { LandingPage } from './components/LandingPage';
import { DashboardTwinView, type ModuleKey, type TwinBundle } from './components/DashboardTwinView';
import { AdmissionAssistantModule } from './components/AdmissionAssistantModule';
import { SmartStudentManagementModule } from './components/SmartStudentManagementModule';
import { PerformancePredictionModule } from './components/PerformancePredictionModule';
import { ResumeAnalyzerModule } from './components/ResumeAnalyzerModule';
import { CareerEngineModule } from './components/CareerEngineModule';
import { LearningPathModule } from './components/LearningPathModule';
import { InterviewAssistantModule } from './components/InterviewAssistantModule';
import { InstitutionAnalyticsView, ProfileAndPrivacyView } from './components/AnalyticsAndProfileView';

interface NavItem {
  key: ModuleKey;
  label: string;
  group: 'Overview' | 'Academic & Advising' | 'Career & Growth' | 'System';
  icon: React.ComponentType<{ className?: string }>;
  roles: User['role'][];
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', group: 'Overview', icon: LayoutDashboard, roles: ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT'] },
  { key: 'digital-twin', label: 'Student Digital Twin', group: 'Overview', icon: Cpu, roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'admissions', label: 'Admission Assistant', group: 'Academic & Advising', icon: Compass, roles: ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT'] },
  { key: 'students', label: 'Student Management', group: 'Academic & Advising', icon: Users, roles: ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT'] },
  { key: 'prediction', label: 'Performance Forecast', group: 'Academic & Advising', icon: LineChart, roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'resume', label: 'Resume Analyzer', group: 'Career & Growth', icon: FileSearch, roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'careers', label: 'Career Explorer', group: 'Career & Growth', icon: Briefcase, roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'learning', label: 'Learning Path', group: 'Career & Growth', icon: BookOpen, roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'interview', label: 'Interview Prep', group: 'Career & Growth', icon: MessageSquareCode, roles: ['ADMIN', 'FACULTY', 'STUDENT'] },
  { key: 'analytics', label: 'Institution Analytics', group: 'System', icon: BarChart3, roles: ['ADMIN', 'FACULTY'] },
  { key: 'profile', label: 'Account & Privacy', group: 'System', icon: Settings, roles: ['ADMIN', 'FACULTY', 'STUDENT', 'PARENT'] },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [publicAdmissions, setPublicAdmissions] = useState(false);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [activeStudentId, setActiveStudentId] = useState<string>('');
  const [bundle, setBundle] = useState<TwinBundle | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  useEffect(() => {
    api
      .get<{ courses: Course[] }>('/public/courses')
      .then((res) => setCourses(res.courses))
      .catch(() => {});
  }, []);

  const loadTwinForStudent = useCallback(async (studentId: string) => {
    if (!studentId) return;
    const twin = await api.get<TwinBundle>(`/students/${studentId}/twin`);
    setBundle(twin);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    setLoadingWorkspace(true);
    try {
      const [stuRes, notifRes] = await Promise.all([
        api.get<{ students: StudentProfile[]; courses: Course[] }>('/students'),
        api.get<{ notifications: NotificationItem[] }>('/notifications'),
      ]);
      setStudents(stuRes.students);
      if (stuRes.courses?.length) setCourses(stuRes.courses);
      setNotifications(notifRes.notifications);

      const targetId =
        activeStudentId && stuRes.students.some((s) => s.id === activeStudentId)
          ? activeStudentId
          : stuRes.students[0]?.id || '';
      setActiveStudentId(targetId);
      if (targetId) {
        await loadTwinForStudent(targetId);
      } else {
        setBundle(null);
      }
    } finally {
      setLoadingWorkspace(false);
    }
  }, [user, activeStudentId, loadTwinForStudent]);

  useEffect(() => {
    if (user) {
      refreshAll().catch(() => {});
    }
  }, [user?.id]);

  const handleSelectStudent = async (id: string) => {
    setActiveStudentId(id);
    await loadTwinForStudent(id);
  };

  const handleLogout = () => {
    setMemoryAuthToken(null);
    setUser(null);
    setStudents([]);
    setBundle(null);
    setActiveStudentId('');
    setActiveModule('dashboard');
    setPublicAdmissions(false);
  };

  const handleBuildLearningPathFromCareer = async (targetCareer: string) => {
    if (!activeStudentId) return;
    await api.post(`/learning-paths/${activeStudentId}/generate`, { targetCareer });
    await refreshAll();
    setActiveModule('learning');
  };

  if (!user && publicAdmissions) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-slate-900 p-6 sm:p-10">
        <div className="mx-auto max-w-6xl">
          <AdmissionAssistantModule
            user={null}
            courses={courses}
            onBackToLanding={() => setPublicAdmissions(false)}
          />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LandingPage
        courses={courses}
        onAuthenticated={(u) => {
          setUser(u);
          setPublicAdmissions(false);
          setActiveModule('dashboard');
        }}
        onOpenPublicAdmissions={() => setPublicAdmissions(true)}
      />
    );
  }

  const allowedNav = NAV_ITEMS.filter((n) => n.roles.includes(user.role));
  const groups = ['Overview', 'Academic & Advising', 'Career & Growth', 'System'] as const;
  const unreadCount = notifications.filter((n) => !n.read).length;
  const currentNavLabel = allowedNav.find((n) => n.key === activeModule)?.label || 'Workspace';

  const searchMatches =
    searchQuery.trim().length > 1
      ? [
          ...allowedNav
            .filter((n) => n.label.toLowerCase().includes(searchQuery.toLowerCase()))
            .map((n) => ({ type: 'module' as const, id: n.key, label: n.label })),
          ...(user.role === 'ADMIN' || user.role === 'FACULTY'
            ? students
                .filter(
                  (s) =>
                    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    s.rollNumber.toLowerCase().includes(searchQuery.toLowerCase()),
                )
                .slice(0, 4)
                .map((s) => ({ type: 'student' as const, id: s.id, label: `${s.name} (${s.rollNumber})` }))
            : []),
        ]
      : [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Clean Light Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col border-r border-slate-200/80 bg-white transition-all duration-200 shrink-0 ${
          sidebarCollapsed ? 'w-[70px]' : 'w-64'
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100 h-16">
          {!sidebarCollapsed && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shrink-0">
                <GraduationCap className="h-4 w-4" />
              </div>
              <span className="font-display text-sm font-bold text-slate-900 truncate">AetherEd</span>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {groups.map((grp) => {
            const items = allowedNav.filter((n) => n.group === grp);
            if (items.length === 0) return null;
            return (
              <div key={grp}>
                {!sidebarCollapsed && (
                  <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-400">{grp}</div>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeModule === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setActiveModule(item.key)}
                        title={item.label}
                        className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-indigo-50 text-indigo-700 font-semibold'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="w-68 bg-white border-r border-slate-200 flex flex-col">
            <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
              <span className="font-display text-sm font-bold text-slate-900">AetherEd</span>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium ${
                      active ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-600'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-rose-600"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-900/30 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Light Top Bar */}
        <header className="sticky top-0 z-20 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden lg:block text-sm font-medium text-slate-500 whitespace-nowrap">
              Workspace <span className="mx-1.5 text-slate-300">/</span>{' '}
              <span className="text-slate-900 font-semibold">{currentNavLabel}</span>
            </div>

            <div className="relative w-48 sm:w-68">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Quick jump..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
              {searchMatches.length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg z-30 py-1">
                  {searchMatches.map((m) => (
                    <button
                      key={`${m.type}-${m.id}`}
                      type="button"
                      onClick={() => {
                        if (m.type === 'module') {
                          setActiveModule(m.id as ModuleKey);
                        } else {
                          handleSelectStudent(m.id);
                          setActiveModule('digital-twin');
                        }
                        setSearchQuery('');
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50 flex justify-between cursor-pointer"
                    >
                      <span className="font-medium">{m.label}</span>
                      <span className="text-[11px] text-indigo-600">{m.type}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {(user.role === 'ADMIN' || user.role === 'FACULTY') && students.length > 0 && (
              <select
                value={activeStudentId}
                onChange={(e) => handleSelectStudent(e.target.value)}
                aria-label="Active Student Twin"
                className="hidden sm:block max-w-[210px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-400 focus:bg-white focus:outline-none"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.rollNumber})
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 rounded-full bg-indigo-600 px-1.5 text-[10px] font-mono font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl z-40 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span>Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="text-xs text-slate-500 py-2">No alerts at this time.</div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          onClick={async () => {
                            if (!n.read) {
                              await api.patch(`/notifications/${n.id}/read`);
                              setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                            }
                          }}
                          className={`py-2.5 text-xs cursor-pointer ${n.read ? 'opacity-60' : ''}`}
                        >
                          <div className="font-semibold text-slate-900">{n.title}</div>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveModule('profile')}
              className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-left hover:border-indigo-300 cursor-pointer transition-colors"
            >
              <div className="hidden sm:block text-right">
                <div className="text-xs font-semibold text-slate-900 leading-none">{user.name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 leading-none capitalize">{user.role.toLowerCase()}</div>
              </div>
              <div className="h-7 w-7 rounded-full overflow-hidden bg-slate-100 shrink-0">
                <img
                  src={user.avatarUrl || '/src/assets/images/avatar_student_lead_1796974162485.jpg'}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full mx-auto">
          {loadingWorkspace && !bundle && activeModule !== 'admissions' && activeModule !== 'analytics' ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Loading Student Digital Twin...
            </div>
          ) : (
            <>
              {activeModule === 'dashboard' && (
                <DashboardTwinView
                  mode="dashboard"
                  user={user}
                  bundle={bundle}
                  onNavigate={setActiveModule}
                />
              )}
              {activeModule === 'digital-twin' && (
                <DashboardTwinView
                  mode="digital-twin"
                  user={user}
                  bundle={bundle}
                  onNavigate={setActiveModule}
                />
              )}
              {activeModule === 'admissions' && (
                <AdmissionAssistantModule user={user} courses={courses} />
              )}
              {activeModule === 'students' && (
                <SmartStudentManagementModule
                  user={user}
                  students={students}
                  courses={courses}
                  activeStudentId={activeStudentId}
                  bundle={bundle}
                  onSelectStudent={handleSelectStudent}
                  onRefreshAll={refreshAll}
                />
              )}
              {activeModule === 'prediction' && (
                <PerformancePredictionModule
                  user={user}
                  bundle={bundle}
                  onRefreshAll={refreshAll}
                />
              )}
              {activeModule === 'resume' && (
                <ResumeAnalyzerModule
                  user={user}
                  bundle={bundle}
                  onRefreshAll={refreshAll}
                />
              )}
              {activeModule === 'careers' && (
                <CareerEngineModule
                  user={user}
                  bundle={bundle}
                  onRefreshAll={refreshAll}
                  onBuildLearningPath={handleBuildLearningPathFromCareer}
                />
              )}
              {activeModule === 'learning' && (
                <LearningPathModule
                  user={user}
                  bundle={bundle}
                  onRefreshAll={refreshAll}
                />
              )}
              {activeModule === 'interview' && (
                <InterviewAssistantModule
                  user={user}
                  bundle={bundle}
                  onRefreshAll={refreshAll}
                />
              )}
              {activeModule === 'analytics' && (user.role === 'ADMIN' || user.role === 'FACULTY') && (
                <InstitutionAnalyticsView
                  user={user}
                  courses={courses}
                  onRefreshAll={refreshAll}
                  onUserUpdated={setUser}
                  onAccountDeleted={handleLogout}
                />
              )}
              {activeModule === 'profile' && (
                <ProfileAndPrivacyView
                  user={user}
                  onUserUpdated={setUser}
                  onAccountDeleted={handleLogout}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
