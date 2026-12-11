export type UserRole = 'ADMIN' | 'FACULTY' | 'STUDENT' | 'PARENT';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  department?: string;
  linkedStudentIds?: string[];
  aiConsent: boolean;
  avatarUrl?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface StudentSkill {
  name: string;
  selfReportedLevel: number; // 0-100
  verifiedLevel: number | null; // null if not yet practically verified
  source: 'RESUME' | 'COURSEWORK' | 'ASSESSMENT' | 'INTERVIEW' | 'LEARNING_PATH';
  lastUpdated: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  rollNumber: string;
  name: string;
  email: string;
  department: string;
  courseId: string;
  courseName: string;
  semester: number;
  cgpa: number;
  attendanceRate: number;
  studyHoursPerWeek: number;
  assignmentCompletionRate: number;
  learningPace: 'INTENSIVE' | 'BALANCED' | 'FLEXIBLE';
  careerInterests: string[];
  careerGoals: string;
  skills: StudentSkill[];
  softSkills: {
    communication: number;
    problemSolving: number;
    teamwork: number;
    adaptability: number;
  };
  confidenceIndex: number;
  careerReadiness: number;
  learningConsistency: number;
  interviewReadiness: number;
  riskLevel: RiskLevel;
  riskScore: number; // 0-100 (higher = higher risk)
  earlySignals: EarlySignal[];
  assignedFacultyId: string;
  parentId?: string;
  feeStatus: 'PAID' | 'PARTIAL' | 'DUE';
  feeBalance: number;
  demographicGroup?: string; // Used ONLY in aggregate Fairness Guard, never for individual penalty
  isDemo: boolean;
  updatedAt: string;
}

export interface EarlySignal {
  id: string;
  type: 'ATTENDANCE_DROP' | 'MARKS_DECLINE' | 'MISSED_ASSIGNMENTS' | 'LOW_ENGAGEMENT' | 'UNFINISHED_LEARNING';
  severity: RiskLevel;
  factor: string;
  reason: string;
  recommendedIntervention: InterventionType;
  detectedAt: string;
}

export interface AcademicRecord {
  id: string;
  studentId: string;
  semester: number;
  subjectCode: string;
  subjectName: string;
  marks: number;
  maxMarks: number;
  credits: number;
  grade: string;
  assessmentScore: number;
  updatedBy: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  subjectCode: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  recordedBy: string;
  isDemo?: boolean;
}

export interface Assignment {
  id: string;
  studentId: string;
  title: string;
  subjectCode: string;
  dueDate: string;
  status: 'SUBMITTED' | 'PENDING' | 'MISSED';
  score?: number;
  isDemo?: boolean;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  department: string;
  durationSemesters: number;
  tuitionPerSemester: number;
  scholarshipAvailable: string;
  eligibility: string;
  hostelAvailable: boolean;
  hostelFeePerSemester: number;
  admissionDeadline: string;
  outcomes: string[];
  skillsDeveloped: string[];
  careerPathways: string[];
  academicChallenges: string[];
  isDemo?: boolean;
}

export interface AdmissionLead {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredCourseId: string;
  interests: string[];
  learningPreference: string;
  budgetLimit: number;
  academicScore: number;
  language: 'en' | 'hi';
  notes: string;
  status: 'NEW' | 'COUNSELING' | 'HANDOFF_REQUESTED' | 'ADMITTED';
  handoffRequested: boolean;
  createdAt: string;
  isDemo?: boolean;
}

export interface InstitutionalDocument {
  id: string;
  title: string;
  category: 'POLICY' | 'SCHOLARSHIP' | 'HOSTEL' | 'CURRICULUM' | 'FAQ';
  content: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  verified: boolean;
  isDemo?: boolean;
}

export interface ResumeExtractedData {
  name: string;
  contact: string;
  education: string[];
  skills: string[];
  experience: string[];
  projects: string[];
  certifications: string[];
  achievements: string[];
}

export interface ResumeSectionEvaluation {
  section: string;
  score: number;
  feedback: string;
}

export interface ResumeAnalysis {
  id: string;
  studentId: string;
  fileName: string;
  uploadedAt: string;
  rawText: string;
  extracted: ResumeExtractedData;
  overallScore: number;
  sectionEvaluations: ResumeSectionEvaluation[];
  weakBullets: { original: string; issue: string; improved: string }[];
  grammarSuggestions: string[];
  strongerRewrites: string[];
  targetJobDescription?: string;
  jdMatchScore?: number;
  missingKeywords: string[];
  improvedResumeMarkdown: string;
  projectedFutureResume: {
    targetTimeline: string;
    disclaimer: string;
    projectedHeadline: string;
    projectedSkills: string[];
    projectedProjects: string[];
    projectedAchievements: string[];
  };
  aiGenerated: boolean;
  modelLabel: string;
  isDemo?: boolean;
}

export interface SkillAssessment {
  id: string;
  studentId: string;
  skillName: string;
  challengePrompt: string;
  expectedRubric: string;
  studentAnswer?: string;
  evaluatedScore?: number;
  verifiedLevel?: number;
  feedback?: string;
  status: 'PENDING' | 'COMPLETED';
  createdAt: string;
  completedAt?: string;
  aiGenerated: boolean;
}

export interface CareerStressTest {
  aiAutomationExposure: 'LOW' | 'MODERATE' | 'HIGH';
  skillObsolescenceRisk: 'LOW' | 'MODERATE' | 'HIGH';
  marketUncertainty: 'LOW' | 'MODERATE' | 'HIGH';
  adaptabilityRequirement: 'MODERATE' | 'HIGH' | 'VERY_HIGH';
  resilienceScore: number;
  resilienceLabel: string;
  explanation: string;
  dataSourceNote: string;
}

export interface CareerRecommendation {
  id: string;
  studentId: string;
  roleTitle: string;
  category: 'CORE' | 'HIDDEN_FIT';
  matchPercentage: number;
  explanation: string;
  requiredCompetencies: string[];
  missingSkills: string[];
  recommendedProjects: string[];
  learningRoadmap: string[];
  stressTest: CareerStressTest;
  updatedAt: string;
  aiGenerated: boolean;
  isDemo?: boolean;
}

export interface LearningActivity {
  id: string;
  day: string;
  title: string;
  topic: string;
  subtopics: string[];
  resourceTitle: string;
  resourceType: 'ARTICLE' | 'VIDEO' | 'LAB' | 'PROJECT' | 'QUIZ';
  estimatedHours: number;
  completed: boolean;
  quizQuestion?: {
    prompt: string;
    options: string[];
    correctIndex: number;
  };
  quizScore?: number;
  rescheduled?: boolean;
}

export interface LearningWeek {
  weekNumber: number;
  focusTopic: string;
  milestone: string;
  practicalProject: string;
  activities: LearningActivity[];
}

export interface LearningPath {
  id: string;
  studentId: string;
  targetCareer: string;
  weeklyHours: number;
  pace: 'INTENSIVE' | 'BALANCED' | 'FLEXIBLE';
  milestones: string[];
  weeks: LearningWeek[];
  streakDays: number;
  completionRate: number;
  selfHealedAt?: string;
  selfHealReason?: string;
  updatedAt: string;
  aiGenerated: boolean;
  isDemo?: boolean;
}

export type InterviewCategory = 'TECHNICAL' | 'HR' | 'BEHAVIOURAL' | 'RESUME_BASED' | 'ROLE_SPECIFIC';

export interface InterviewQuestionTurn {
  id: string;
  question: string;
  competency: string;
  starExpected: boolean;
  studentAnswer?: string;
  modelAnswer?: string;
  evaluation?: {
    relevance: number;
    technicalAccuracy: number;
    clarity: number;
    structureScore: number;
    overallTurnScore: number;
    feedback: string;
    pressureReplay: {
      repetitionDetected: string[];
      fillerPhrases: string[];
      wordCount: number;
      lengthAssessment: 'CONCISE' | 'BALANCED' | 'EXCESSIVE' | 'TOO_BRIEF';
      structureNotes: string;
      disclaimer: string;
    };
  };
}

export interface InterviewSession {
  id: string;
  studentId: string;
  category: InterviewCategory;
  targetRole: string;
  turns: InterviewQuestionTurn[];
  currentTurnIndex: number;
  overallScore: number;
  weakCompetencies: string[];
  triggeredLearningTopics: string[];
  status: 'IN_PROGRESS' | 'COMPLETED';
  createdAt: string;
  completedAt?: string;
  aiGenerated: boolean;
  isDemo?: boolean;
}

export interface PredictionResult {
  id: string;
  studentId: string;
  predictedCgpa: number;
  predictedPercentage: number;
  passProbability: number;
  riskLevel: RiskLevel;
  trend: 'IMPROVING' | 'STABLE' | 'DECLINING';
  contributingFactors: { factor: string; impact: string; direction: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' }[];
  featureImportance: { feature: string; weight: number; studentValue: number }[];
  modelType: string;
  disclaimer: string;
  explanation: string;
  updatedAt: string;
}

export type InterventionType =
  | 'REVISION_SCHEDULE'
  | 'FACULTY_MENTORING'
  | 'PEER_LEARNING'
  | 'ASSIGNMENT_RECOVERY'
  | 'COUNSELLING_REFERRAL';

export interface Intervention {
  id: string;
  studentId: string;
  studentName: string;
  facultyId: string;
  facultyName: string;
  type: InterventionType;
  triggerSignal: string;
  notes: string;
  status: 'ACTIVE' | 'COMPLETED';
  outcome: 'IMPROVED' | 'NO_CHANGE' | 'PENDING';
  preRiskScore: number;
  postRiskScore?: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  studentId?: string;
  title: string;
  message: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  read: boolean;
  module: string;
  createdAt: string;
}

export interface DigitalTwinEvent {
  id: string;
  studentId: string;
  sourceModule:
    | 'ADMISSION'
    | 'STUDENT_MANAGEMENT'
    | 'PERFORMANCE_PREDICTION'
    | 'RESUME_ANALYZER'
    | 'CAREER_ENGINE'
    | 'LEARNING_PATH'
    | 'INTERVIEW_ASSISTANT'
    | 'SYSTEM';
  eventType: string;
  summary: string;
  delta?: string;
  timestamp: string;
}

export interface PlatformDatabase {
  users: (User & { passwordHash: string })[];
  student_profiles: StudentProfile[];
  academic_records: AcademicRecord[];
  attendance_records: AttendanceRecord[];
  assignments: Assignment[];
  courses: Course[];
  admissions: AdmissionLead[];
  institutional_documents: InstitutionalDocument[];
  resume_analyses: ResumeAnalysis[];
  skill_assessments: SkillAssessment[];
  career_recommendations: CareerRecommendation[];
  learning_paths: LearningPath[];
  interview_sessions: InterviewSession[];
  prediction_results: PredictionResult[];
  interventions: Intervention[];
  notifications: NotificationItem[];
  digital_twin_events: DigitalTwinEvent[];
  password_resets: { email: string; code: string; expiresAt: number }[];
}
