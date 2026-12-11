import crypto from 'crypto';
import express from 'express';
import multer from 'multer';
import path from 'path';
import type {
  AdmissionLead,
  Assignment,
  InstitutionalDocument,
  InterviewCategory,
  InterventionType,
  PlatformDatabase,
  StudentProfile,
  UserRole,
} from '../src/types/platform.ts';
import {
  analyzeResumeDocument,
  answerAdmissionQuestion,
  evaluateInterviewTurnAnswer,
  evaluateSkillChallenge,
  extractDocumentText,
  generateCareerRecommendationsForStudent,
  generateInterviewQuestions,
  generateLearningRoadmap,
  generateParentExplainer,
  generateSkillChallenge,
} from './ai.ts';
import {
  type AuthenticatedRequest,
  canUserAccessStudent,
  hashPassword,
  requireAuth,
  requireRole,
  sanitizeUser,
  signAuthToken,
  verifyPassword,
} from './auth.ts';
import { getDb, resetDemoDatabase, saveDb } from './db.ts';
import {
  computeFairnessAndModelEvaluation,
  computeInstitutionAnalytics,
  recomputeStudentTwin,
} from './intelligence.ts';
import { DEMO_PASSWORD } from './seedData.ts';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file format. Upload PDF, DOCX, TXT, or MD files only.'));
      return;
    }
    cb(null, true);
  },
});

function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getStudentForRequest(db: PlatformDatabase, req: AuthenticatedRequest, studentIdParam?: string): StudentProfile | null {
  const user = req.user;
  if (!user) return null;
  if (studentIdParam) {
    if (!canUserAccessStudent(user, studentIdParam)) return null;
    return db.student_profiles.find((s) => s.id === studentIdParam) || null;
  }
  if (user.role === 'STUDENT') {
    return db.student_profiles.find((s) => s.userId === user.id) || null;
  }
  if (user.role === 'PARENT') {
    const linked = user.linkedStudentIds?.[0];
    return db.student_profiles.find((s) => s.id === linked || s.parentId === user.id) || null;
  }
  return db.student_profiles[0] || null;
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    const db = getDb();
    res.json({
      status: 'ok',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      studentsCount: db.student_profiles.length,
      coursesCount: db.courses.length,
    });
  });

  // ==========================================================================
  // AUTHENTICATION & ACCOUNT MANAGEMENT
  // ==========================================================================

  router.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  router.post('/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = signAuthToken(user.id, user.role);
    res.json({ token, user: sanitizeUser(user) });
  });

  router.post('/auth/demo-login', (req, res) => {
    const { role, email } = req.body as { role?: UserRole; email?: string };
    const db = getDb();
    let user = email
      ? db.users.find((u) => u.isDemo && u.email.toLowerCase() === email.toLowerCase())
      : undefined;
    if (!user && role) {
      user = db.users.find((u) => u.isDemo && u.role === role);
    }
    if (!user) {
      res.status(404).json({ error: 'Demo account not found. Ask an Admin to initialize demo data.' });
      return;
    }
    const token = signAuthToken(user.id, user.role);
    res.json({ token, user: sanitizeUser(user), demoPasswordHint: DEMO_PASSWORD });
  });

  router.post('/auth/register', (req, res) => {
    const { name, email, password, role, department, courseId, linkedStudentRoll } = req.body as {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      department?: string;
      courseId?: string;
      linkedStudentRoll?: string;
    };

    if (!name || !email || !password || name.trim().length < 2 || !email.includes('@') || password.length < 6) {
      res.status(400).json({ error: 'Provide a valid name, email, and password (minimum 6 characters).' });
      return;
    }

    // Public self-registration only permits STUDENT or PARENT roles (prevents Admin/Faculty privilege escalation)
    const assignedRole: UserRole = role === 'PARENT' ? 'PARENT' : 'STUDENT';
    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const userId = `usr-${Date.now()}`;
    let linkedStudentIds: string[] = [];

    if (assignedRole === 'PARENT' && linkedStudentRoll) {
      const targetStu = db.student_profiles.find(
        (s) => s.rollNumber.toLowerCase() === linkedStudentRoll.trim().toLowerCase(),
      );
      if (targetStu) {
        linkedStudentIds = [targetStu.id];
        targetStu.parentId = userId;
      }
    }

    const newUser = {
      id: userId,
      email: normalizedEmail,
      name: name.trim().slice(0, 80),
      role: assignedRole,
      department: department || 'Computer Science & AI',
      linkedStudentIds,
      aiConsent: true,
      createdAt: now,
      isDemo: false,
      passwordHash: hashPassword(password),
    };
    db.users.push(newUser);

    if (assignedRole === 'STUDENT') {
      const chosenCourse = db.courses.find((c) => c.id === courseId) || db.courses[0];
      const studentId = `stu-${Date.now()}`;
      const newProfile: StudentProfile = {
        id: studentId,
        userId,
        rollNumber: `AE26-${Math.floor(1000 + Math.random() * 9000)}`,
        name: newUser.name,
        email: newUser.email,
        department: chosenCourse?.department || 'Computer Science & AI',
        courseId: chosenCourse?.id || 'crs-ai-ds',
        courseName: chosenCourse?.title || 'B.Tech in Artificial Intelligence & Data Science',
        semester: 1,
        cgpa: 7.5,
        attendanceRate: 85,
        studyHoursPerWeek: 12,
        assignmentCompletionRate: 85,
        learningPace: 'BALANCED',
        careerInterests: ['Applied AI', 'Software Architecture'],
        careerGoals: 'AI Systems Engineer',
        skills: [
          { name: 'Python', selfReportedLevel: 65, verifiedLevel: null, source: 'COURSEWORK', lastUpdated: now },
          { name: 'SQL', selfReportedLevel: 60, verifiedLevel: null, source: 'COURSEWORK', lastUpdated: now },
        ],
        softSkills: { communication: 72, problemSolving: 74, teamwork: 75, adaptability: 78 },
        confidenceIndex: 70,
        careerReadiness: 68,
        learningConsistency: 82,
        interviewReadiness: 65,
        riskLevel: 'LOW',
        riskScore: 26,
        earlySignals: [],
        assignedFacultyId: 'usr-fac-1',
        feeStatus: 'PAID',
        feeBalance: 0,
        demographicGroup: 'Cohort A',
        isDemo: false,
        updatedAt: now,
      };
      db.student_profiles.push(newProfile);
      recomputeStudentTwin(db, studentId, 'SYSTEM', 'STUDENT_REGISTERED', 'New student Digital Twin profile provisioned.');
    }

    saveDb(db);
    const token = signAuthToken(newUser.id, newUser.role);
    res.status(201).json({ token, user: sanitizeUser(newUser) });
  });

  router.post('/auth/forgot-password', (req, res) => {
    const { email } = req.body as { email?: string };
    if (!email || typeof email !== 'string') {
      res.status(400).json({ error: 'Email is required.' });
      return;
    }
    const db = getDb();
    const user = db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) {
      // Avoid account enumeration while keeping UX helpful
      res.json({ message: 'If an account matches this email, a reset verification code has been generated.' });
      return;
    }
    const code = String(crypto.randomInt(100000, 999999));
    db.password_resets = db.password_resets.filter((r) => r.email !== user.email);
    db.password_resets.push({
      email: user.email,
      code,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    saveDb(db);
    res.json({
      message: 'Verification code generated (no outbound SMTP configured; displayed here for preview testing).',
      previewResetCode: code,
    });
  });

  router.post('/auth/reset-password', (req, res) => {
    const { email, code, newPassword } = req.body as { email?: string; code?: string; newPassword?: string };
    if (!email || !code || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Email, 6-digit code, and new password (min 6 chars) are required.' });
      return;
    }
    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const record = db.password_resets.find(
      (r) => r.email.toLowerCase() === normalizedEmail && r.code === code.trim() && r.expiresAt > Date.now(),
    );
    if (!record) {
      res.status(400).json({ error: 'Invalid or expired reset verification code.' });
      return;
    }
    const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (!user) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    db.password_resets = db.password_resets.filter((r) => r.email.toLowerCase() !== normalizedEmail);
    saveDb(db);
    res.json({ message: 'Password updated successfully. You may now sign in.' });
  });

  router.patch('/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const { name, aiConsent, department } = req.body as {
      name?: string;
      aiConsent?: boolean;
      department?: string;
    };
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (typeof name === 'string' && name.trim().length >= 2) {
      user.name = name.trim().slice(0, 80);
      const stu = db.student_profiles.find((s) => s.userId === user.id);
      if (stu) stu.name = user.name;
    }
    if (typeof aiConsent === 'boolean') {
      user.aiConsent = aiConsent;
    }
    if (typeof department === 'string' && department.trim()) {
      user.department = department.trim().slice(0, 80);
    }
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  router.get('/auth/export-my-data', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const student = getStudentForRequest(db, req);
    const payload = {
      exportedAt: new Date().toISOString(),
      user,
      studentProfile: student,
      academicRecords: student ? db.academic_records.filter((r) => r.studentId === student.id) : [],
      resumeAnalyses: student ? db.resume_analyses.filter((r) => r.studentId === student.id) : [],
      careerRecommendations: student ? db.career_recommendations.filter((c) => c.studentId === student.id) : [],
      learningPaths: student ? db.learning_paths.filter((l) => l.studentId === student.id) : [],
      interviewSessions: student ? db.interview_sessions.filter((i) => i.studentId === student.id) : [],
      digitalTwinEvents: student ? db.digital_twin_events.filter((e) => e.studentId === student.id) : [],
    };
    res.setHeader('Content-Disposition', 'attachment; filename="aethered-my-data-export.json"');
    res.json(payload);
  });

  router.delete('/auth/delete-account', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.user!.id);
    if (!user) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    if (user.isDemo) {
      res.status(400).json({ error: 'Demo accounts cannot be deleted. Register a personal account to test deletion, or use Admin Demo Reset.' });
      return;
    }
    const stu = db.student_profiles.find((s) => s.userId === user.id);
    if (stu) {
      db.student_profiles = db.student_profiles.filter((s) => s.id !== stu.id);
      db.academic_records = db.academic_records.filter((r) => r.studentId !== stu.id);
      db.attendance_records = db.attendance_records.filter((a) => a.studentId !== stu.id);
      db.assignments = db.assignments.filter((a) => a.studentId !== stu.id);
      db.resume_analyses = db.resume_analyses.filter((r) => r.studentId !== stu.id);
      db.skill_assessments = db.skill_assessments.filter((k) => k.studentId !== stu.id);
      db.career_recommendations = db.career_recommendations.filter((c) => c.studentId !== stu.id);
      db.learning_paths = db.learning_paths.filter((l) => l.studentId !== stu.id);
      db.interview_sessions = db.interview_sessions.filter((i) => i.studentId !== stu.id);
      db.prediction_results = db.prediction_results.filter((p) => p.studentId !== stu.id);
      db.digital_twin_events = db.digital_twin_events.filter((e) => e.studentId !== stu.id);
    }
    db.users = db.users.filter((u) => u.id !== user.id);
    saveDb(db);
    res.json({ message: 'Account and associated personal records permanently deleted.' });
  });

  // ==========================================================================
  // MODULE 1: AI ADMISSION ASSISTANT (PUBLIC + ADMIN DOC MANAGEMENT)
  // ==========================================================================

  router.get('/public/courses', (_req, res) => {
    const db = getDb();
    res.json({ courses: db.courses });
  });

  router.get('/admissions/docs', (_req, res) => {
    const db = getDb();
    res.json({ documents: db.institutional_documents });
  });

  router.post('/admissions/docs', requireAuth, requireRole('ADMIN', 'FACULTY'), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      const { title, category, content } = req.body as {
        title?: string;
        category?: InstitutionalDocument['category'];
        content?: string;
      };
      let extractedText = content?.trim() || '';
      let fileName = 'manual_faq_entry.txt';
      if (req.file) {
        fileName = req.file.originalname;
        const parsed = await extractDocumentText(req.file.buffer, req.file.mimetype, req.file.originalname);
        extractedText = extractedText ? `${extractedText}\n\n${parsed.text}` : parsed.text;
      }
      if (!title || !extractedText) {
        res.status(400).json({ error: 'Document title and content (or uploaded file) are required.' });
        return;
      }
      const db = getDb();
      const doc: InstitutionalDocument = {
        id: `doc-${Date.now()}`,
        title: title.trim().slice(0, 120),
        category: category || 'FAQ',
        content: extractedText.slice(0, 15000),
        fileName,
        uploadedBy: req.user!.name,
        uploadedAt: new Date().toISOString(),
        verified: true,
        isDemo: false,
      };
      db.institutional_documents.unshift(doc);
      saveDb(db);
      res.status(201).json({ document: doc });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to process document.' });
    }
  });

  router.delete('/admissions/docs/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const db = getDb();
    db.institutional_documents = db.institutional_documents.filter((d) => d.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  router.post('/admissions/chat', async (req, res) => {
    const { question, language } = req.body as { question?: string; language?: 'en' | 'hi' };
    if (!question || typeof question !== 'string' || question.trim().length < 2) {
      res.status(400).json({ error: 'Please enter an admission question.' });
      return;
    }
    const db = getDb();
    const reply = await answerAdmissionQuestion(
      question.trim(),
      language === 'hi' ? 'hi' : 'en',
      db.institutional_documents,
      db.courses,
      true,
    );
    res.json(reply);
  });

  router.post('/admissions/fit-match', (req, res) => {
    const { interests, learningPreference, budgetLimit, academicScore, careerGoal } = req.body as {
      interests?: string[];
      learningPreference?: string;
      budgetLimit?: number;
      academicScore?: number;
      careerGoal?: string;
    };
    const db = getDb();
    const interestList = (interests || []).map((i) => i.toLowerCase());
    const budget = Number(budgetLimit) || 5000;
    const score = Number(academicScore) || 75;
    const goal = (careerGoal || '').toLowerCase();

    const ranked = db.courses
      .map((c) => {
        const text = `${c.title} ${c.department} ${c.skillsDeveloped.join(' ')} ${c.careerPathways.join(' ')}`.toLowerCase();
        const interestHits = interestList.filter((i) => text.includes(i)).length;
        const goalHit = goal && text.includes(goal.split(' ')[0]) ? 18 : 0;
        const budgetFit = c.tuitionPerSemester <= budget ? 22 : Math.max(0, 22 - Math.round((c.tuitionPerSemester - budget) / 150));
        const academicFit = score >= 70 ? 20 : 14;
        const prefBonus = learningPreference?.toLowerCase().includes('lab') && c.academicChallenges.some((a) => /lab|project/i.test(a)) ? 12 : 8;
        const fitScore = Math.min(97, Math.max(48, 30 + interestHits * 14 + goalHit + budgetFit + academicFit + prefBonus));

        const reasons: string[] = [];
        if (interestHits > 0) reasons.push(`Matches ${interestHits} of your core topic interests`);
        if (c.tuitionPerSemester <= budget) reasons.push(`Tuition ($${c.tuitionPerSemester}/sem) fits within your $${budget} budget`);
        else reasons.push(`Tuition exceeds budget by $${c.tuitionPerSemester - budget}/sem; check scholarship options (${c.scholarshipAvailable})`);
        if (goalHit > 0) reasons.push(`Direct pathway alignment with "${careerGoal}"`);
        if (reasons.length === 0) reasons.push(`Strong foundational curriculum (${c.skillsDeveloped.slice(0, 3).join(', ')})`);

        return {
          course: c,
          fitScore,
          reasons,
          projectedTotalCost: (c.tuitionPerSemester + c.hostelFeePerSemester) * c.durationSemesters,
        };
      })
      .sort((a, b) => b.fitScore - a.fitScore);

    res.json({ matches: ranked });
  });

  router.post('/admissions/parent-explainer', async (req, res) => {
    const { courseId, budgetLimit, language } = req.body as { courseId?: string; budgetLimit?: number; language?: 'en' | 'hi' };
    const db = getDb();
    const course = db.courses.find((c) => c.id === courseId) || db.courses[0];
    if (!course) {
      res.status(404).json({ error: 'Course not found.' });
      return;
    }
    const explanation = await generateParentExplainer(course, Number(budgetLimit) || 4500, language === 'hi' ? 'hi' : 'en', true);
    res.json({ course, explanation });
  });

  router.post('/admissions/leads', (req, res) => {
    const { name, email, phone, preferredCourseId, interests, learningPreference, budgetLimit, academicScore, language, notes, handoffRequested } =
      req.body as Partial<AdmissionLead>;
    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid name and email are required.' });
      return;
    }
    const db = getDb();
    const lead: AdmissionLead = {
      id: `adm-${Date.now()}`,
      name: name.trim().slice(0, 80),
      email: email.trim().toLowerCase(),
      phone: (phone || 'Not provided').trim().slice(0, 30),
      preferredCourseId: preferredCourseId || db.courses[0]?.id || 'crs-ai-ds',
      interests: Array.isArray(interests) ? interests : [],
      learningPreference: learningPreference || 'Balanced',
      budgetLimit: Number(budgetLimit) || 4500,
      academicScore: Number(academicScore) || 75,
      language: language === 'hi' ? 'hi' : 'en',
      notes: (notes || '').slice(0, 500),
      status: handoffRequested ? 'HANDOFF_REQUESTED' : 'NEW',
      handoffRequested: Boolean(handoffRequested),
      createdAt: new Date().toISOString(),
      isDemo: false,
    };
    db.admissions.unshift(lead);
    saveDb(db);
    res.status(201).json({ lead });
  });

  router.get('/admissions/leads', requireAuth, requireRole('ADMIN', 'FACULTY'), (_req, res) => {
    const db = getDb();
    res.json({ leads: db.admissions });
  });

  router.patch('/admissions/leads/:id', requireAuth, requireRole('ADMIN', 'FACULTY'), (req, res) => {
    const { status } = req.body as { status?: AdmissionLead['status'] };
    const db = getDb();
    const lead = db.admissions.find((l) => l.id === req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Lead not found.' });
      return;
    }
    if (status) lead.status = status;
    saveDb(db);
    res.json({ lead });
  });

  // ==========================================================================
  // MODULE 2 & CENTRAL HUB: STUDENTS, DIGITAL TWIN, EARLY SIGNAL RADAR
  // ==========================================================================

  router.get('/students', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.user!;
    let list = db.student_profiles;
    if (user.role === 'FACULTY') {
      list = list.filter((s) => s.assignedFacultyId === user.id || s.department === user.department);
    } else if (user.role === 'STUDENT') {
      list = list.filter((s) => s.userId === user.id);
    } else if (user.role === 'PARENT') {
      list = list.filter((s) => user.linkedStudentIds?.includes(s.id) || s.parentId === user.id);
    }
    res.json({ students: list, courses: db.courses });
  });

  router.get('/students/:id/twin', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.id);
    if (!canUserAccessStudent(req.user!, studentId)) {
      res.status(403).json({ error: 'You are not authorized to access this student Digital Twin.' });
      return;
    }
    const profile = db.student_profiles.find((s) => s.id === studentId);
    if (!profile) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }

    const isParent = req.user!.role === 'PARENT';
    const academicRecords = db.academic_records.filter((r) => r.studentId === studentId);
    const attendanceRecords = db.attendance_records.filter((a) => a.studentId === studentId);
    const assignments = db.assignments.filter((a) => a.studentId === studentId);
    const prediction = db.prediction_results.find((p) => p.studentId === studentId) || null;
    const interventions = db.interventions.filter((i) => i.studentId === studentId);
    const events = db.digital_twin_events.filter((e) => e.studentId === studentId).slice(0, 40);

    // Parents receive restricted student summary + academic/attendance/interventions (no private resume drafts or interview transcripts)
    res.json({
      profile,
      academicRecords,
      attendanceRecords,
      assignments,
      prediction,
      interventions,
      events,
      resumeAnalyses: isParent ? [] : db.resume_analyses.filter((r) => r.studentId === studentId),
      skillAssessments: isParent ? [] : db.skill_assessments.filter((k) => k.studentId === studentId),
      careerRecommendations: isParent ? [] : db.career_recommendations.filter((c) => c.studentId === studentId),
      learningPath: isParent ? null : db.learning_paths.find((l) => l.studentId === studentId) || null,
      interviewSessions: isParent ? [] : db.interview_sessions.filter((i) => i.studentId === studentId),
    });
  });

  router.post('/students', requireAuth, requireRole('ADMIN', 'FACULTY'), (req: AuthenticatedRequest, res) => {
    const { name, email, rollNumber, courseId, semester, cgpa, attendanceRate, studyHoursPerWeek, careerGoals, feeStatus, feeBalance } =
      req.body as Partial<StudentProfile>;
    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Student name and valid email are required.' });
      return;
    }
    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      res.status(409).json({ error: 'A user with this email already exists.' });
      return;
    }
    const course = db.courses.find((c) => c.id === courseId) || db.courses[0];
    const now = new Date().toISOString();
    const userId = `usr-stu-${Date.now()}`;
    const studentId = `stu-${Date.now()}`;

    db.users.push({
      id: userId,
      email: normalizedEmail,
      name: name.trim(),
      role: 'STUDENT',
      department: course?.department || 'Computer Science & AI',
      aiConsent: true,
      createdAt: now,
      isDemo: false,
      passwordHash: hashPassword(DEMO_PASSWORD),
    });

    const newStu: StudentProfile = {
      id: studentId,
      userId,
      rollNumber: (rollNumber || `AE26-${Math.floor(100 + Math.random() * 900)}`).trim(),
      name: name.trim(),
      email: normalizedEmail,
      department: course?.department || 'Computer Science & AI',
      courseId: course?.id || 'crs-ai-ds',
      courseName: course?.title || 'B.Tech in Artificial Intelligence & Data Science',
      semester: Number(semester) || 1,
      cgpa: Math.max(0, Math.min(10, Number(cgpa) || 7.5)),
      attendanceRate: Math.max(0, Math.min(100, Number(attendanceRate) || 85)),
      studyHoursPerWeek: Math.max(1, Math.min(60, Number(studyHoursPerWeek) || 12)),
      assignmentCompletionRate: 85,
      learningPace: 'BALANCED',
      careerInterests: ['Applied Computing'],
      careerGoals: careerGoals || 'Systems & Data Specialist',
      skills: [{ name: 'Python', selfReportedLevel: 65, verifiedLevel: null, source: 'COURSEWORK', lastUpdated: now }],
      softSkills: { communication: 74, problemSolving: 75, teamwork: 76, adaptability: 76 },
      confidenceIndex: 72,
      careerReadiness: 70,
      learningConsistency: 82,
      interviewReadiness: 68,
      riskLevel: 'LOW',
      riskScore: 24,
      earlySignals: [],
      assignedFacultyId: req.user!.role === 'FACULTY' ? req.user!.id : 'usr-fac-1',
      feeStatus: feeStatus || 'PAID',
      feeBalance: Number(feeBalance) || 0,
      demographicGroup: 'Cohort A',
      isDemo: false,
      updatedAt: now,
    };
    db.student_profiles.unshift(newStu);
    recomputeStudentTwin(db, studentId, 'STUDENT_MANAGEMENT', 'STUDENT_ENROLLED', `Student record created by ${req.user!.name}.`);
    saveDb(db);
    res.status(201).json({ student: newStu });
  });

  router.patch('/students/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.id);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized to modify this student profile.' });
      return;
    }
    const stu = db.student_profiles.find((s) => s.id === studentId);
    if (!stu) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    const body = req.body as Partial<StudentProfile>;
    if (typeof body.careerGoals === 'string' && body.careerGoals.trim()) stu.careerGoals = body.careerGoals.trim().slice(0, 120);
    if (Array.isArray(body.careerInterests)) stu.careerInterests = body.careerInterests.slice(0, 8);
    if (typeof body.studyHoursPerWeek === 'number') stu.studyHoursPerWeek = Math.max(1, Math.min(70, body.studyHoursPerWeek));
    if (body.learningPace && ['INTENSIVE', 'BALANCED', 'FLEXIBLE'].includes(body.learningPace)) stu.learningPace = body.learningPace;

    // Academic/Fee/Faculty fields strictly restricted to ADMIN or FACULTY
    if (req.user!.role === 'ADMIN' || req.user!.role === 'FACULTY') {
      if (typeof body.name === 'string' && body.name.trim()) stu.name = body.name.trim().slice(0, 80);
      if (typeof body.semester === 'number') stu.semester = Math.max(1, Math.min(10, body.semester));
      if (typeof body.cgpa === 'number') stu.cgpa = Math.max(0, Math.min(10, body.cgpa));
      if (typeof body.attendanceRate === 'number') stu.attendanceRate = Math.max(0, Math.min(100, body.attendanceRate));
      if (typeof body.assignmentCompletionRate === 'number')
        stu.assignmentCompletionRate = Math.max(0, Math.min(100, body.assignmentCompletionRate));
      if (body.feeStatus && ['PAID', 'PARTIAL', 'DUE'].includes(body.feeStatus)) stu.feeStatus = body.feeStatus;
      if (typeof body.feeBalance === 'number') stu.feeBalance = Math.max(0, body.feeBalance);
      if (typeof body.assignedFacultyId === 'string') stu.assignedFacultyId = body.assignedFacultyId;
    }

    recomputeStudentTwin(db, studentId, 'STUDENT_MANAGEMENT', 'PROFILE_UPDATED', `Profile updated by ${req.user!.name}.`);
    saveDb(db);
    res.json({ student: stu });
  });

  router.delete('/students/:id', requireAuth, requireRole('ADMIN'), (req, res) => {
    const db = getDb();
    const id = req.params.id;
    db.student_profiles = db.student_profiles.filter((s) => s.id !== id);
    db.academic_records = db.academic_records.filter((r) => r.studentId !== id);
    db.attendance_records = db.attendance_records.filter((a) => a.studentId !== id);
    db.assignments = db.assignments.filter((a) => a.studentId !== id);
    db.prediction_results = db.prediction_results.filter((p) => p.studentId !== id);
    db.interventions = db.interventions.filter((i) => i.studentId !== id);
    saveDb(db);
    res.json({ ok: true });
  });

  // WORKFLOW B: Attendance Update -> Digital Twin -> Early Signal Radar -> Intervention Recommender
  router.post('/students/:id/attendance', requireAuth, requireRole('ADMIN', 'FACULTY'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.id);
    if (!canUserAccessStudent(req.user!, studentId)) {
      res.status(403).json({ error: 'Not authorized for this student.' });
      return;
    }
    const { date, subjectCode, status } = req.body as { date?: string; subjectCode?: string; status?: 'PRESENT' | 'ABSENT' | 'LATE' };
    if (!status || !['PRESENT', 'ABSENT', 'LATE'].includes(status)) {
      res.status(400).json({ error: 'Valid attendance status (PRESENT, ABSENT, LATE) is required.' });
      return;
    }
    db.attendance_records.unshift({
      id: `att-${Date.now()}`,
      studentId,
      date: date || new Date().toISOString().slice(0, 10),
      subjectCode: subjectCode || 'CS301',
      status,
      recordedBy: req.user!.id,
      isDemo: false,
    });
    recomputeStudentTwin(
      db,
      studentId,
      'STUDENT_MANAGEMENT',
      'ATTENDANCE_RECORDED',
      `Attendance marked ${status} (${subjectCode || 'CS301'}). Early Signal Radar re-evaluated.`,
      `Status: ${status}`,
    );
    saveDb(db);
    const updated = db.student_profiles.find((s) => s.id === studentId);
    res.json({ student: updated });
  });

  // WORKFLOW D: Marks Update -> Performance Prediction -> What-If Baseline -> Digital Twin
  router.post('/students/:id/marks', requireAuth, requireRole('ADMIN', 'FACULTY'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.id);
    if (!canUserAccessStudent(req.user!, studentId)) {
      res.status(403).json({ error: 'Not authorized for this student.' });
      return;
    }
    const { subjectCode, subjectName, marks, maxMarks, credits, semester } = req.body as {
      subjectCode?: string;
      subjectName?: string;
      marks?: number;
      maxMarks?: number;
      credits?: number;
      semester?: number;
    };
    const stu = db.student_profiles.find((s) => s.id === studentId);
    if (!stu) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const m = Math.max(0, Math.min(Number(maxMarks) || 100, Number(marks) || 0));
    const mx = Math.max(10, Number(maxMarks) || 100);
    const pct = (m / mx) * 100;
    const grade = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : pct >= 50 ? 'C' : 'D';
    const code = (subjectCode || 'CS399').trim().toUpperCase();

    const existing = db.academic_records.find((r) => r.studentId === studentId && r.subjectCode === code);
    if (existing) {
      existing.marks = m;
      existing.maxMarks = mx;
      existing.grade = grade;
      existing.assessmentScore = Math.round(pct);
      existing.updatedBy = req.user!.id;
      existing.updatedAt = new Date().toISOString();
    } else {
      db.academic_records.push({
        id: `acad-${Date.now()}`,
        studentId,
        semester: Number(semester) || stu.semester,
        subjectCode: code,
        subjectName: (subjectName || 'Core Engineering Module').trim(),
        marks: m,
        maxMarks: mx,
        credits: Number(credits) || 4,
        grade,
        assessmentScore: Math.round(pct),
        updatedBy: req.user!.id,
        updatedAt: new Date().toISOString(),
        isDemo: false,
      });
    }

    recomputeStudentTwin(
      db,
      studentId,
      'PERFORMANCE_PREDICTION',
      'MARKS_UPDATED',
      `Recorded ${code}: ${m}/${mx} (${grade}). CGPA & Performance Prediction recalculated.`,
      `${code}: ${Math.round(pct)}%`,
    );
    saveDb(db);
    res.json({ student: stu, prediction: db.prediction_results.find((p) => p.studentId === studentId) });
  });

  router.post('/students/:id/assignments', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.id);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const { assignmentId, title, subjectCode, status, score } = req.body as {
      assignmentId?: string;
      title?: string;
      subjectCode?: string;
      status?: Assignment['status'];
      score?: number;
    };
    if (assignmentId) {
      const asg = db.assignments.find((a) => a.id === assignmentId && a.studentId === studentId);
      if (asg && status) {
        asg.status = status;
        if (typeof score === 'number') asg.score = score;
      }
    } else if (title && status) {
      db.assignments.unshift({
        id: `asg-${Date.now()}`,
        studentId,
        title: title.trim(),
        subjectCode: subjectCode || 'CS301',
        dueDate: new Date().toISOString().slice(0, 10),
        status,
        score,
        isDemo: false,
      });
    }
    recomputeStudentTwin(db, studentId, 'STUDENT_MANAGEMENT', 'ASSIGNMENT_UPDATED', 'Assignment record updated in Digital Twin.');
    saveDb(db);
    res.json({ assignments: db.assignments.filter((a) => a.studentId === studentId) });
  });

  router.get('/students/export/csv', requireAuth, requireRole('ADMIN', 'FACULTY'), (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const students =
      user.role === 'ADMIN'
        ? db.student_profiles
        : db.student_profiles.filter((s) => s.assignedFacultyId === user.id || s.department === user.department);
    const headers = ['RollNumber', 'Name', 'Email', 'Department', 'Course', 'Semester', 'CGPA', 'Attendance%', 'RiskLevel', 'FeeStatus'];
    const rows = students.map((s) =>
      [s.rollNumber, s.name, s.email, s.department, s.courseName, s.semester, s.cgpa, s.attendanceRate, s.riskLevel, s.feeStatus]
        .map(sanitizeCsvCell)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="students_export.csv"');
    res.send(csv);
  });

  router.post('/students/import/csv', requireAuth, requireRole('ADMIN', 'FACULTY'), (req: AuthenticatedRequest, res) => {
    const { csvText } = req.body as { csvText?: string };
    if (!csvText || typeof csvText !== 'string') {
      res.status(400).json({ error: 'CSV content is required.' });
      return;
    }
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      res.status(400).json({ error: 'CSV must include header row and at least one data row.' });
      return;
    }
    const db = getDb();
    const now = new Date().toISOString();
    let imported = 0;
    for (const line of lines.slice(1, 51)) {
      const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      const [roll, name, email, dept, cgpaStr, attStr] = cols;
      if (!name || !email || !email.includes('@')) continue;
      if (db.student_profiles.some((s) => s.email.toLowerCase() === email.toLowerCase())) continue;
      const userId = `usr-csv-${Date.now()}-${imported}`;
      const studentId = `stu-csv-${Date.now()}-${imported}`;
      db.users.push({
        id: userId,
        email: email.toLowerCase(),
        name,
        role: 'STUDENT',
        department: dept || 'Computer Science & AI',
        aiConsent: true,
        createdAt: now,
        isDemo: false,
        passwordHash: hashPassword(DEMO_PASSWORD),
      });
      db.student_profiles.push({
        id: studentId,
        userId,
        rollNumber: roll || `AE26-CSV-${imported + 1}`,
        name,
        email: email.toLowerCase(),
        department: dept || 'Computer Science & AI',
        courseId: db.courses[0]?.id || 'crs-ai-ds',
        courseName: db.courses[0]?.title || 'B.Tech in Artificial Intelligence & Data Science',
        semester: 1,
        cgpa: Math.max(0, Math.min(10, parseFloat(cgpaStr) || 7.2)),
        attendanceRate: Math.max(0, Math.min(100, parseInt(attStr, 10) || 80)),
        studyHoursPerWeek: 12,
        assignmentCompletionRate: 80,
        learningPace: 'BALANCED',
        careerInterests: ['Data Engineering'],
        careerGoals: 'Data Systems Engineer',
        skills: [{ name: 'Python', selfReportedLevel: 60, verifiedLevel: null, source: 'COURSEWORK', lastUpdated: now }],
        softSkills: { communication: 70, problemSolving: 72, teamwork: 74, adaptability: 75 },
        confidenceIndex: 70,
        careerReadiness: 68,
        learningConsistency: 78,
        interviewReadiness: 65,
        riskLevel: 'LOW',
        riskScore: 30,
        earlySignals: [],
        assignedFacultyId: req.user!.role === 'FACULTY' ? req.user!.id : 'usr-fac-1',
        feeStatus: 'PAID',
        feeBalance: 0,
        demographicGroup: 'Cohort B',
        isDemo: false,
        updatedAt: now,
      });
      recomputeStudentTwin(db, studentId, 'STUDENT_MANAGEMENT', 'CSV_IMPORTED', 'Student onboarded via bulk CSV import.');
      imported += 1;
    }
    saveDb(db);
    res.json({ imported });
  });

  // ==========================================================================
  // INTERVENTIONS & NOTIFICATIONS
  // ==========================================================================

  router.post('/interventions', requireAuth, requireRole('ADMIN', 'FACULTY'), (req: AuthenticatedRequest, res) => {
    const { studentId, type, triggerSignal, notes } = req.body as {
      studentId?: string;
      type?: InterventionType;
      triggerSignal?: string;
      notes?: string;
    };
    if (!studentId || !type || !notes) {
      res.status(400).json({ error: 'studentId, intervention type, and notes are required.' });
      return;
    }
    const db = getDb();
    const stu = db.student_profiles.find((s) => s.id === studentId);
    if (!stu) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const now = new Date().toISOString();
    const iv = {
      id: `iv-${Date.now()}`,
      studentId,
      studentName: stu.name,
      facultyId: req.user!.id,
      facultyName: req.user!.name,
      type,
      triggerSignal: triggerSignal || stu.earlySignals[0]?.factor || 'Manual faculty review',
      notes: notes.trim().slice(0, 600),
      status: 'ACTIVE' as const,
      outcome: 'PENDING' as const,
      preRiskScore: stu.riskScore,
      createdAt: now,
      updatedAt: now,
      isDemo: false,
    };
    db.interventions.unshift(iv);
    recomputeStudentTwin(db, studentId, 'STUDENT_MANAGEMENT', 'INTERVENTION_STARTED', `${type.replace('_', ' ')} initiated by ${req.user!.name}.`);
    saveDb(db);
    res.status(201).json({ intervention: iv });
  });

  router.patch('/interventions/:id', requireAuth, requireRole('ADMIN', 'FACULTY'), (req, res) => {
    const { status, outcome, notes } = req.body as {
      status?: 'ACTIVE' | 'COMPLETED';
      outcome?: 'IMPROVED' | 'NO_CHANGE' | 'PENDING';
      notes?: string;
    };
    const db = getDb();
    const iv = db.interventions.find((i) => i.id === req.params.id);
    if (!iv) {
      res.status(404).json({ error: 'Intervention not found.' });
      return;
    }
    const stu = db.student_profiles.find((s) => s.id === iv.studentId);
    if (status) iv.status = status;
    if (outcome) iv.outcome = outcome;
    if (notes) iv.notes = notes.trim().slice(0, 600);
    if (stu) iv.postRiskScore = outcome === 'IMPROVED' ? Math.max(10, stu.riskScore - 12) : stu.riskScore;
    iv.updatedAt = new Date().toISOString();
    if (stu && outcome === 'IMPROVED') {
      recomputeStudentTwin(db, stu.id, 'STUDENT_MANAGEMENT', 'INTERVENTION_COMPLETED', `Intervention ${iv.type} recorded outcome: IMPROVED.`);
    }
    saveDb(db);
    res.json({ intervention: iv });
  });

  router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const user = req.user!;
    const list = db.notifications.filter((n) => user.role === 'ADMIN' || n.userId === user.id || !n.userId).slice(0, 25);
    res.json({ notifications: list });
  });

  router.patch('/notifications/:id/read', requireAuth, (req, res) => {
    const db = getDb();
    const n = db.notifications.find((x) => x.id === req.params.id);
    if (n) {
      n.read = true;
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // ==========================================================================
  // MODULE 3 & 17: PERFORMANCE PREDICTION, ANALYTICS & BIAS/FAIRNESS GUARD
  // ==========================================================================

  router.post('/predictions/:studentId/recalculate', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.studentId);
    if (!canUserAccessStudent(req.user!, studentId)) {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    recomputeStudentTwin(db, studentId, 'PERFORMANCE_PREDICTION', 'PREDICTION_RECALCULATED', 'Academic baseline prediction recalculated.');
    saveDb(db);
    res.json({ prediction: db.prediction_results.find((p) => p.studentId === studentId) });
  });

  router.get('/analytics/institution', requireAuth, requireRole('ADMIN', 'FACULTY'), (req, res) => {
    const db = getDb();
    const department = typeof req.query.department === 'string' ? req.query.department : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const semester = typeof req.query.semester === 'string' ? parseInt(req.query.semester, 10) : undefined;
    res.json(computeInstitutionAnalytics(db, { department, courseId, semester }));
  });

  router.get('/analytics/fairness', requireAuth, requireRole('ADMIN'), (_req, res) => {
    const db = getDb();
    res.json(computeFairnessAndModelEvaluation(db));
  });

  // ==========================================================================
  // MODULE 4: AI RESUME ANALYZER, VERIFIER & TIME-TRAVEL (WORKFLOW A)
  // ==========================================================================

  router.post('/resumes/analyze', requireAuth, upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      const { studentId: bodyStudentId, pastedText, targetJobDescription } = req.body as {
        studentId?: string;
        pastedText?: string;
        targetJobDescription?: string;
      };
      const db = getDb();
      const student = getStudentForRequest(db, req, bodyStudentId);
      if (!student || req.user!.role === 'PARENT') {
        res.status(403).json({ error: 'Not authorized to analyze resume for this profile.' });
        return;
      }

      let rawText = (pastedText || '').trim();
      let pdfBase64: string | undefined;
      let mimeType: string | undefined;
      let fileName = 'pasted_resume.txt';

      if (req.file) {
        fileName = req.file.originalname;
        mimeType = req.file.mimetype;
        const extracted = await extractDocumentText(req.file.buffer, req.file.mimetype, req.file.originalname);
        rawText = rawText ? `${rawText}\n\n${extracted.text}` : extracted.text;
        pdfBase64 = extracted.pdfBase64;
      }

      if (!rawText && !pdfBase64) {
        res.status(400).json({ error: 'Upload a PDF/DOCX/TXT resume or paste resume text.' });
        return;
      }

      const analysisData = await analyzeResumeDocument({
        rawText,
        pdfBase64,
        mimeType,
        fileName,
        targetJobDescription,
        student,
        aiConsent: req.user!.aiConsent,
      });

      const now = new Date().toISOString();
      const analysis = {
        id: `res-${Date.now()}`,
        studentId: student.id,
        uploadedAt: now,
        ...analysisData,
        isDemo: false,
      };
      db.resume_analyses.unshift(analysis);

      // WORKFLOW A: Sync extracted skills into Digital Twin
      for (const skillName of analysis.extracted.skills.slice(0, 10)) {
        const existingSkill = student.skills.find((s) => s.name.toLowerCase() === skillName.toLowerCase());
        if (!existingSkill) {
          student.skills.push({
            name: skillName,
            selfReportedLevel: 72,
            verifiedLevel: null,
            source: 'RESUME',
            lastUpdated: now,
          });
        }
      }

      // WORKFLOW A continued: Automatically refresh Career Recommendations & Learning Path gaps
      const recs = await generateCareerRecommendationsForStudent(student, req.user!.aiConsent);
      db.career_recommendations = db.career_recommendations.filter((c) => c.studentId !== student.id);
      for (const r of recs) {
        db.career_recommendations.push({
          id: `car-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          studentId: student.id,
          updatedAt: now,
          ...r,
        });
      }

      const missingFromTop = Array.from(new Set([...(analysis.missingKeywords || []), ...(recs[0]?.missingSkills || [])])).slice(0, 4);
      if (missingFromTop.length > 0 && !db.learning_paths.some((lp) => lp.studentId === student.id)) {
        const lpData = await generateLearningRoadmap({
          student,
          targetCareer: recs[0]?.roleTitle || student.careerGoals,
          missingSkills: missingFromTop,
          weeklyHours: Math.max(6, Math.min(25, student.studyHoursPerWeek)),
          pace: student.learningPace,
          aiConsent: req.user!.aiConsent,
        });
        db.learning_paths.push({
          id: `lp-${Date.now()}`,
          studentId: student.id,
          updatedAt: now,
          ...lpData,
        });
      }

      recomputeStudentTwin(
        db,
        student.id,
        'RESUME_ANALYZER',
        'RESUME_CAREER_SYNC',
        `Resume "${fileName}" analyzed (${analysis.overallScore}/100). Extracted ${analysis.extracted.skills.length} skills & refreshed career gaps.`,
        `Resume Score: ${analysis.overallScore}%`,
      );
      saveDb(db);
      res.status(201).json({ analysis, student });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Resume analysis failed.' });
    }
  });

  router.post('/resumes/verify/challenge', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { studentId, skillName } = req.body as { studentId?: string; skillName?: string };
    if (!skillName) {
      res.status(400).json({ error: 'Skill name is required.' });
      return;
    }
    const db = getDb();
    const student = getStudentForRequest(db, req, studentId);
    if (!student || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const challenge = await generateSkillChallenge(skillName.trim(), student, req.user!.aiConsent);
    const assessment = {
      id: `ska-${Date.now()}`,
      studentId: student.id,
      skillName: skillName.trim(),
      challengePrompt: challenge.challengePrompt,
      expectedRubric: challenge.expectedRubric,
      status: 'PENDING' as const,
      createdAt: new Date().toISOString(),
      aiGenerated: challenge.aiGenerated,
    };
    db.skill_assessments.unshift(assessment);
    saveDb(db);
    res.status(201).json({ assessment });
  });

  router.post('/resumes/verify/submit', requireAuth, async (req: AuthenticatedRequest, res) => {
    const { assessmentId, answer } = req.body as { assessmentId?: string; answer?: string };
    if (!assessmentId || !answer || answer.trim().length < 8) {
      res.status(400).json({ error: 'Provide a substantive practical answer.' });
      return;
    }
    const db = getDb();
    const assessment = db.skill_assessments.find((a) => a.id === assessmentId);
    if (!assessment) {
      res.status(404).json({ error: 'Skill challenge not found.' });
      return;
    }
    if (!canUserAccessStudent(req.user!, assessment.studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const evalRes = await evaluateSkillChallenge(
      assessment.skillName,
      assessment.challengePrompt,
      assessment.expectedRubric,
      answer.trim(),
      req.user!.aiConsent,
    );
    const now = new Date().toISOString();
    assessment.studentAnswer = answer.trim();
    assessment.evaluatedScore = evalRes.evaluatedScore;
    assessment.verifiedLevel = evalRes.verifiedLevel;
    assessment.feedback = evalRes.feedback;
    assessment.status = 'COMPLETED';
    assessment.completedAt = now;

    const student = db.student_profiles.find((s) => s.id === assessment.studentId);
    if (student) {
      const sk = student.skills.find((x) => x.name.toLowerCase() === assessment.skillName.toLowerCase());
      if (sk) {
        sk.verifiedLevel = evalRes.verifiedLevel;
        sk.source = 'ASSESSMENT';
        sk.lastUpdated = now;
      } else {
        student.skills.push({
          name: assessment.skillName,
          selfReportedLevel: evalRes.verifiedLevel,
          verifiedLevel: evalRes.verifiedLevel,
          source: 'ASSESSMENT',
          lastUpdated: now,
        });
      }
      recomputeStudentTwin(
        db,
        student.id,
        'RESUME_ANALYZER',
        'SKILL_VERIFIED',
        `Resume-vs-Reality verification for ${assessment.skillName}: provisional verified level ${evalRes.verifiedLevel}%.`,
        `${assessment.skillName}: ${evalRes.verifiedLevel}% verified`,
      );
    }
    saveDb(db);
    res.json({ assessment, student });
  });

  // ==========================================================================
  // MODULE 5: CAREER RECOMMENDATION ENGINE + HIDDEN-FIT + STRESS-TEST
  // ==========================================================================

  router.post('/careers/:studentId/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.studentId);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const student = db.student_profiles.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const recs = await generateCareerRecommendationsForStudent(student, req.user!.aiConsent);
    const now = new Date().toISOString();
    db.career_recommendations = db.career_recommendations.filter((c) => c.studentId !== studentId);
    const created = recs.map((r, idx) => ({
      id: `car-${Date.now()}-${idx}`,
      studentId,
      updatedAt: now,
      ...r,
    }));
    db.career_recommendations.push(...created);
    recomputeStudentTwin(
      db,
      studentId,
      'CAREER_ENGINE',
      'CAREER_RECOMMENDATIONS_REFRESHED',
      `Generated ${created.length} ranked career & Hidden-Fit pathways with Stress-Test resilience scores.`,
      `Top Match: ${created[0]?.matchPercentage ?? 75}%`,
    );
    saveDb(db);
    res.json({ recommendations: created, student });
  });

  // ==========================================================================
  // MODULE 6: PERSONALIZED LEARNING PATH & SELF-HEALING (WORKFLOW E)
  // ==========================================================================

  router.post('/learning-paths/:studentId/generate', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.studentId);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const student = db.student_profiles.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const { targetCareer, weeklyHours, pace } = req.body as {
      targetCareer?: string;
      weeklyHours?: number;
      pace?: 'INTENSIVE' | 'BALANCED' | 'FLEXIBLE';
    };
    const topCareer = db.career_recommendations.find((c) => c.studentId === studentId);
    const weakSkills = student.skills
      .filter((s) => (s.verifiedLevel ?? s.selfReportedLevel) < 70)
      .map((s) => s.name);
    const missingSkills = Array.from(new Set([...weakSkills, ...(topCareer?.missingSkills || [])])).slice(0, 4);

    const roadmap = await generateLearningRoadmap({
      student,
      targetCareer: targetCareer || topCareer?.roleTitle || student.careerGoals,
      missingSkills,
      weeklyHours: Math.max(3, Math.min(40, Number(weeklyHours) || student.studyHoursPerWeek || 10)),
      pace: pace || student.learningPace,
      aiConsent: req.user!.aiConsent,
    });
    const lp = {
      id: `lp-${Date.now()}`,
      studentId,
      updatedAt: new Date().toISOString(),
      ...roadmap,
    };
    db.learning_paths = db.learning_paths.filter((p) => p.studentId !== studentId);
    db.learning_paths.push(lp);

    recomputeStudentTwin(
      db,
      studentId,
      'LEARNING_PATH',
      'LEARNING_PATH_CREATED',
      `Adaptive learning path generated for ${lp.targetCareer} (${lp.weeklyHours}h/wk).`,
    );
    saveDb(db);
    res.status(201).json({ learningPath: lp, student });
  });

  // WORKFLOW E: Learning completion -> Skill proficiency update -> Career match recalculation -> Digital Twin
  router.post('/learning-paths/:studentId/toggle-activity', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.studentId);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const { activityId, quizSelectedIndex } = req.body as { activityId?: string; quizSelectedIndex?: number };
    const lp = db.learning_paths.find((p) => p.studentId === studentId);
    const student = db.student_profiles.find((s) => s.id === studentId);
    if (!lp || !student) {
      res.status(404).json({ error: 'Learning path or student not found.' });
      return;
    }

    let updatedTopic = '';
    let becameCompleted = false;
    for (const w of lp.weeks) {
      for (const act of w.activities) {
        if (act.id === activityId) {
          act.completed = typeof quizSelectedIndex === 'number' ? true : !act.completed;
          becameCompleted = act.completed;
          updatedTopic = act.topic;
          if (typeof quizSelectedIndex === 'number' && act.quizQuestion) {
            act.quizScore = quizSelectedIndex === act.quizQuestion.correctIndex ? 100 : 40;
          }
        }
      }
    }

    const allActs = lp.weeks.flatMap((w) => w.activities);
    const doneCount = allActs.filter((a) => a.completed).length;
    lp.completionRate = allActs.length > 0 ? Math.round((doneCount / allActs.length) * 100) : 0;
    if (becameCompleted) lp.streakDays += 1;
    lp.updatedAt = new Date().toISOString();

    // Update skill proficiency in Digital Twin and boost matching career percentages
    if (becameCompleted && updatedTopic) {
      const now = new Date().toISOString();
      const matchingSkill = student.skills.find(
        (s) => s.name.toLowerCase().includes(updatedTopic.toLowerCase()) || updatedTopic.toLowerCase().includes(s.name.toLowerCase()),
      );
      if (matchingSkill) {
        const current = matchingSkill.verifiedLevel ?? matchingSkill.selfReportedLevel;
        matchingSkill.verifiedLevel = Math.min(96, current + 8);
        matchingSkill.source = 'LEARNING_PATH';
        matchingSkill.lastUpdated = now;
      } else {
        student.skills.push({
          name: updatedTopic,
          selfReportedLevel: 72,
          verifiedLevel: 72,
          source: 'LEARNING_PATH',
          lastUpdated: now,
        });
      }
      for (const rec of db.career_recommendations.filter((c) => c.studentId === studentId)) {
        rec.matchPercentage = Math.min(98, rec.matchPercentage + 3);
        rec.missingSkills = rec.missingSkills.filter((m) => !m.toLowerCase().includes(updatedTopic.toLowerCase()));
        rec.updatedAt = now;
      }
    }

    recomputeStudentTwin(
      db,
      studentId,
      'LEARNING_PATH',
      'LEARNING_PROGRESS_UPDATED',
      `Completed learning module (${updatedTopic || 'activity'}). Progress ${lp.completionRate}% · Career readiness updated.`,
      `Completion: ${lp.completionRate}%`,
    );
    saveDb(db);
    res.json({ learningPath: lp, student, careerRecommendations: db.career_recommendations.filter((c) => c.studentId === studentId) });
  });

  // SELF-HEALING LEARNING PATH
  router.post('/learning-paths/:studentId/self-heal', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.studentId);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const { availableHoursPerWeek } = req.body as { availableHoursPerWeek?: number };
    const lp = db.learning_paths.find((p) => p.studentId === studentId);
    const student = db.student_profiles.find((s) => s.id === studentId);
    if (!lp || !student) {
      res.status(404).json({ error: 'Learning path not found.' });
      return;
    }

    const targetHrs = Math.max(4, Math.min(30, Number(availableHoursPerWeek) || Math.max(5, student.studyHoursPerWeek - 2)));
    const incomplete = lp.weeks.flatMap((w) => w.activities.filter((a) => !a.completed));
    const completed = lp.weeks.flatMap((w) => w.activities.filter((a) => a.completed));

    // Identify weakest verified skill for targeted revision
    const weakest = [...student.skills].sort(
      (a, b) => (a.verifiedLevel ?? a.selfReportedLevel) - (b.verifiedLevel ?? b.selfReportedLevel),
    )[0];

    const now = new Date().toISOString();
    const revisionActivity = {
      id: `act-heal-${Date.now()}`,
      day: 'Day 1 (Priority Catch-Up)',
      title: `Focused Revision: ${weakest?.name || 'Core Concepts'} Recovery Sprint`,
      topic: weakest?.name || 'Core Revision',
      subtopics: ['Review missed quizzes', '15-min spaced repetition drill'],
      resourceTitle: 'Compact Recovery & Revision Sheet',
      resourceType: 'QUIZ' as const,
      estimatedHours: 1.5,
      completed: false,
      rescheduled: true,
    };

    const reordered = [
      revisionActivity,
      ...incomplete.map((a, idx) => ({
        ...a,
        day: `Day ${idx + 2}`,
        estimatedHours: Number(Math.max(1, Math.min(a.estimatedHours, targetHrs / Math.max(2, incomplete.length))).toFixed(1)),
        rescheduled: true,
      })),
    ];

    const splitIdx = Math.ceil(reordered.length / 2);
    lp.weeklyHours = targetHrs;
    lp.pace = targetHrs < 8 ? 'FLEXIBLE' : 'BALANCED';
    lp.selfHealedAt = now;
    lp.selfHealReason = `Rescheduled ${incomplete.length} unfinished activities to fit ${targetHrs}h/week with targeted ${weakest?.name || 'core'} revision.`;
    lp.weeks = [
      {
        weekNumber: 1,
        focusTopic: `Self-Healed Catch-Up & ${weakest?.name || 'Priority'} Recovery`,
        milestone: 'Recover unfinished backlog without burnout',
        practicalProject: lp.weeks[0]?.practicalProject || 'Compact Verification Lab',
        activities: [...completed, ...reordered.slice(0, splitIdx)],
      },
      ...(reordered.slice(splitIdx).length > 0
        ? [
            {
              weekNumber: 2,
              focusTopic: 'Rebalanced Applied Integration',
              milestone: 'Complete rescheduled capstone modules',
              practicalProject: lp.weeks[1]?.practicalProject || 'Portfolio Integration Deliverable',
              activities: reordered.slice(splitIdx),
            },
          ]
        : []),
    ];
    const allActs = lp.weeks.flatMap((w) => w.activities);
    lp.completionRate = allActs.length ? Math.round((allActs.filter((a) => a.completed).length / allActs.length) * 100) : 0;
    lp.updatedAt = now;

    recomputeStudentTwin(db, studentId, 'LEARNING_PATH', 'LEARNING_PATH_SELF_HEALED', lp.selfHealReason, `Adjusted to ${targetHrs}h/wk`);
    saveDb(db);
    res.json({ learningPath: lp, student });
  });

  // ==========================================================================
  // MODULE 7: AI INTERVIEW ASSISTANT + PRESSURE REPLAY + WORKFLOW C
  // ==========================================================================

  router.post('/interviews/:studentId/start', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const studentId = String(req.params.studentId);
    if (!canUserAccessStudent(req.user!, studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const student = db.student_profiles.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }
    const { category, targetRole } = req.body as { category?: InterviewCategory; targetRole?: string };
    const cat: InterviewCategory =
      category && ['TECHNICAL', 'HR', 'BEHAVIOURAL', 'RESUME_BASED', 'ROLE_SPECIFIC'].includes(category)
        ? category
        : 'TECHNICAL';
    const role = (targetRole || student.careerGoals || 'Applied Systems Engineer').trim();

    const gen = await generateInterviewQuestions(cat, role, student, req.user!.aiConsent);
    const session = {
      id: `int-${Date.now()}`,
      studentId,
      category: cat,
      targetRole: role,
      turns: gen.turns,
      currentTurnIndex: 0,
      overallScore: 0,
      weakCompetencies: [],
      triggeredLearningTopics: [],
      status: 'IN_PROGRESS' as const,
      createdAt: new Date().toISOString(),
      aiGenerated: gen.aiGenerated,
      isDemo: false,
    };
    db.interview_sessions.unshift(session);
    saveDb(db);
    res.status(201).json({ session });
  });

  // WORKFLOW C: Interview evaluation -> Competency gap detection -> Learning topic injection -> Digital Twin update
  router.post('/interviews/:sessionId/answer', requireAuth, async (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const session = db.interview_sessions.find((s) => s.id === req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: 'Interview session not found.' });
      return;
    }
    if (!canUserAccessStudent(req.user!, session.studentId) || req.user!.role === 'PARENT') {
      res.status(403).json({ error: 'Not authorized.' });
      return;
    }
    const { turnIndex, answer } = req.body as { turnIndex?: number; answer?: string };
    const idx = typeof turnIndex === 'number' ? turnIndex : session.currentTurnIndex;
    const turn = session.turns[idx];
    if (!turn || !answer || answer.trim().length < 5) {
      res.status(400).json({ error: 'Valid answer is required.' });
      return;
    }

    const evalRes = await evaluateInterviewTurnAnswer({
      question: turn.question,
      competency: turn.competency,
      starExpected: turn.starExpected,
      answer: answer.trim(),
      modelAnswer: turn.modelAnswer || '',
      targetRole: session.targetRole,
      aiConsent: req.user!.aiConsent,
    });

    turn.studentAnswer = answer.trim();
    turn.evaluation = {
      relevance: evalRes.relevance,
      technicalAccuracy: evalRes.technicalAccuracy,
      clarity: evalRes.clarity,
      structureScore: evalRes.structureScore,
      overallTurnScore: evalRes.overallTurnScore,
      feedback: evalRes.feedback,
      pressureReplay: evalRes.pressureReplay,
    };

    const answeredTurns = session.turns.filter((t) => t.evaluation);
    session.overallScore = Math.round(
      answeredTurns.reduce((a, t) => a + (t.evaluation?.overallTurnScore || 0), 0) / Math.max(1, answeredTurns.length),
    );
    session.currentTurnIndex = Math.min(session.turns.length - 1, idx + 1);
    const allDone = answeredTurns.length === session.turns.length;
    if (allDone) {
      session.status = 'COMPLETED';
      session.completedAt = new Date().toISOString();
    }

    const student = db.student_profiles.find((s) => s.id === session.studentId);
    let injectedLearningTopic: string | null = null;

    // WORKFLOW C: Interview-to-Learning Loop if turn score < 68
    if (evalRes.overallTurnScore < 68 && student) {
      if (!session.weakCompetencies.includes(turn.competency)) {
        session.weakCompetencies.push(turn.competency);
      }
      const topicTitle = `Interview Recovery Drill: ${turn.competency}`;
      if (!session.triggeredLearningTopics.includes(topicTitle)) {
        session.triggeredLearningTopics.push(topicTitle);
      }
      injectedLearningTopic = topicTitle;

      const lp = db.learning_paths.find((p) => p.studentId === student.id);
      if (lp && lp.weeks[0]) {
        const exists = lp.weeks[0].activities.some((a) => a.title === topicTitle);
        if (!exists) {
          lp.weeks[0].activities.unshift({
            id: `act-int-${Date.now()}`,
            day: 'Priority Recovery',
            title: topicTitle,
            topic: turn.competency,
            subtopics: ['Review model answer structure', 'Practice concise edge-case explanation'],
            resourceTitle: `${turn.competency} Interview Follow-Up Quiz`,
            resourceType: 'QUIZ',
            estimatedHours: 1.5,
            completed: false,
            rescheduled: true,
            quizQuestion: {
              prompt: `To improve your "${turn.competency}" score from ${evalRes.overallTurnScore}%, what should your answer prioritize?`,
              options: [
                'Longer unstructured storytelling',
                'Clear framing, concrete technical mechanisms, and measurable outcomes',
                'Skipping edge cases',
              ],
              correctIndex: 1,
            },
          });
          const allActs = lp.weeks.flatMap((w) => w.activities);
          lp.completionRate = Math.round((allActs.filter((a) => a.completed).length / allActs.length) * 100);
          lp.updatedAt = new Date().toISOString();
        }
      }
    }

    if (student) {
      recomputeStudentTwin(
        db,
        student.id,
        'INTERVIEW_ASSISTANT',
        injectedLearningTopic ? 'INTERVIEW_TO_LEARNING_LOOP' : 'INTERVIEW_TURN_EVALUATED',
        injectedLearningTopic
          ? `Interview scored ${evalRes.overallTurnScore}% on ${turn.competency}; injected "${injectedLearningTopic}" into Learning Path.`
          : `Interview response evaluated (${evalRes.overallTurnScore}% on ${turn.competency}).`,
        `Interview Avg: ${session.overallScore}%`,
      );
    }

    saveDb(db);
    res.json({ session, turn, injectedLearningTopic, student });
  });

  // ==========================================================================
  // ADMIN DEMO RESET
  // ==========================================================================

  router.post('/admin/demo-reset', requireAuth, requireRole('ADMIN'), (_req, res) => {
    const fresh = resetDemoDatabase();
    res.json({
      message: 'Demo environment initialized with 1 Admin, 2 Faculty, 2 Parents, 10 Students, and full cross-module histories.',
      studentsCount: fresh.student_profiles.length,
    });
  });

  return router;
}
