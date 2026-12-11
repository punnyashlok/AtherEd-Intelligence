import type {
  AcademicRecord,
  AdmissionLead,
  Assignment,
  AttendanceRecord,
  CareerRecommendation,
  Course,
  DigitalTwinEvent,
  InstitutionalDocument,
  InterviewSession,
  Intervention,
  LearningPath,
  NotificationItem,
  PlatformDatabase,
  PredictionResult,
  ResumeAnalysis,
  SkillAssessment,
  StudentProfile,
  User,
} from '../src/types/platform.ts';
import { hashPassword } from './auth.ts';

export const DEMO_PASSWORD = 'DemoUser!2026';

export function buildSeedDatabase(): PlatformDatabase {
  const now = new Date('2026-12-10T10:00:00.000Z').toISOString();
  const passwordHash = hashPassword(DEMO_PASSWORD);

  const users: (User & { passwordHash: string })[] = [
    {
      id: 'usr-admin-1',
      email: 'admin@aethered.edu',
      name: 'Dr. Elena Vance',
      role: 'ADMIN',
      department: 'Institutional Intelligence',
      aiConsent: true,
      avatarUrl: '/src/assets/images/avatar_faculty_mentor_1796974163528.jpg',
      createdAt: now,
      isDemo: true,
      passwordHash,
    },
    {
      id: 'usr-fac-1',
      email: 'faculty1@aethered.edu',
      name: 'Prof. Clara Lin',
      role: 'FACULTY',
      department: 'Computer Science & AI',
      aiConsent: true,
      avatarUrl: '/src/assets/images/avatar_faculty_mentor_1796974163528.jpg',
      createdAt: now,
      isDemo: true,
      passwordHash,
    },
    {
      id: 'usr-fac-2',
      email: 'faculty2@aethered.edu',
      name: 'Prof. Marcus Reid',
      role: 'FACULTY',
      department: 'Data & Quantitative Systems',
      aiConsent: true,
      createdAt: now,
      isDemo: true,
      passwordHash,
    },
    {
      id: 'usr-par-1',
      email: 'parent1@aethered.edu',
      name: 'Rajesh Sharma',
      role: 'PARENT',
      linkedStudentIds: ['stu-1'],
      aiConsent: true,
      createdAt: now,
      isDemo: true,
      passwordHash,
    },
    {
      id: 'usr-par-2',
      email: 'parent2@aethered.edu',
      name: 'Meera Patel',
      role: 'PARENT',
      linkedStudentIds: ['stu-3'],
      aiConsent: true,
      createdAt: now,
      isDemo: true,
      passwordHash,
    },
  ];

  const courses: Course[] = [
    {
      id: 'crs-ai-ds',
      code: 'BT-AIDS',
      title: 'B.Tech in Artificial Intelligence & Data Science',
      department: 'Computer Science & AI',
      durationSemesters: 8,
      tuitionPerSemester: 4200,
      scholarshipAvailable: 'Up to 50% Merit Tuition Waiver for >= 88% entrance/board aggregate',
      eligibility: '10+2 with Mathematics & Physics (minimum 70% aggregate)',
      hostelAvailable: true,
      hostelFeePerSemester: 1150,
      admissionDeadline: '2027-05-15',
      outcomes: ['Applied ML Engineering', 'Data Infrastructure Architecture', 'Explainable AI Systems'],
      skillsDeveloped: ['Python', 'PyTorch', 'SQL', 'Statistical Modeling', 'MLOps', 'Data Visualization'],
      careerPathways: ['AI Reliability Engineer', 'Applied ML Researcher', 'Data Platform Architect', 'Climate Informatics Specialist'],
      academicChallenges: ['Multivariable Calculus & Linear Algebra intensity in Semesters 1–3', 'Heavy lab & capstone project workload'],
      isDemo: true,
    },
    {
      id: 'crs-cse',
      code: 'BT-CSE',
      title: 'B.Tech in Computer Science & Engineering',
      department: 'Computer Science & AI',
      durationSemesters: 8,
      tuitionPerSemester: 4000,
      scholarshipAvailable: 'Up to 40% STEM Excellence Scholarship & Need-Based Grants',
      eligibility: '10+2 with Mathematics & Science (minimum 65% aggregate)',
      hostelAvailable: true,
      hostelFeePerSemester: 1150,
      admissionDeadline: '2027-05-20',
      outcomes: ['Distributed Systems Design', 'Full-Stack Cloud Engineering', 'Algorithmic Problem Solving'],
      skillsDeveloped: ['TypeScript', 'Python', 'Algorithms', 'Operating Systems', 'Cloud Architecture', 'PostgreSQL'],
      careerPathways: ['Systems Infrastructure Engineer', 'Developer Productivity Lead', 'Security Software Architect', 'Product Engineer'],
      academicChallenges: ['Data Structures & Algorithms pace in Semester 3', 'Operating Systems & Concurrency lab deadlines'],
      isDemo: true,
    },
    {
      id: 'crs-fintech',
      code: 'BS-QFIN',
      title: 'B.Sc in Computational Finance & FinTech',
      department: 'Data & Quantitative Systems',
      durationSemesters: 6,
      tuitionPerSemester: 3600,
      scholarshipAvailable: '30% Dean Quantitative Merit Award',
      eligibility: '10+2 with Mathematics or Economics (minimum 65% aggregate)',
      hostelAvailable: true,
      hostelFeePerSemester: 1100,
      admissionDeadline: '2027-06-01',
      outcomes: ['Algorithmic Risk Modeling', 'Financial Data Engineering', 'Regulatory Compliance Tech'],
      skillsDeveloped: ['Python', 'SQL', 'Econometrics', 'Risk Modeling', 'Financial APIs', 'Time-Series Analysis'],
      careerPathways: ['Quantitative Risk Analyst', 'RegTech Compliance Architect', 'Payments Infrastructure Lead', 'ESG Data Strategist'],
      academicChallenges: ['Stochastic modeling & statistical inference rigor', 'Strict regulatory audit documentation projects'],
      isDemo: true,
    },
    {
      id: 'crs-cyber',
      code: 'MS-CYB',
      title: 'M.S. in Cloud Systems & Cybersecurity',
      department: 'Data & Quantitative Systems',
      durationSemesters: 4,
      tuitionPerSemester: 4800,
      scholarshipAvailable: 'Graduate Teaching Assistantship (25%–50% tuition stipend)',
      eligibility: 'Bachelor degree in CS/IT/Engineering with >= 6.5 CGPA',
      hostelAvailable: true,
      hostelFeePerSemester: 1250,
      admissionDeadline: '2027-04-30',
      outcomes: ['Zero-Trust Cloud Architecture', 'Threat Intelligence', 'Incident Forensics'],
      skillsDeveloped: ['Linux Kernel', 'Network Security', 'Cloud IAM', 'Python', 'Threat Modeling', 'Cryptography'],
      careerPathways: ['Cloud Security Architect', 'Privacy Engineering Lead', 'Detection & Response Analyst', 'AI Governance Auditor'],
      academicChallenges: ['Live red-team/blue-team lab simulations', 'Cryptographic proof assignments'],
      isDemo: true,
    },
  ];

  const institutional_documents: InstitutionalDocument[] = [
    {
      id: 'doc-adm-1',
      title: '2026–2027 Undergraduate & Postgraduate Admission Policy',
      category: 'POLICY',
      fileName: 'admission_policy_2026_27.pdf',
      uploadedBy: 'Dr. Elena Vance',
      uploadedAt: '2026-10-12T09:00:00.000Z',
      verified: true,
      content:
        'AetherEd Institute admits students on holistic merit combining academic scores (60%) and structured fit assessment (40%). Application fee is $45 (waived for need-based applicants). Early Decision deadline is March 15, 2027; Regular Decision closes May 15–June 1, 2027 depending on program. English and Hindi bilingual counseling is available Monday–Saturday 9:00–18:00.',
      isDemo: true,
    },
    {
      id: 'doc-sch-1',
      title: 'Merit, Need-Based & Women-in-STEM Scholarships 2026',
      category: 'SCHOLARSHIP',
      fileName: 'scholarships_handbook_2026.pdf',
      uploadedBy: 'Dr. Elena Vance',
      uploadedAt: '2026-10-18T11:30:00.000Z',
      verified: true,
      content:
        'Merit Tuition Waivers: 50% waiver for >= 90% aggregate, 25% waiver for >= 82% aggregate. Need-Based Grants cover up to 60% tuition for families with annual household income under $18,000 equivalent. Continuation requires maintaining >= 7.5 CGPA and >= 80% attendance each semester.',
      isDemo: true,
    },
    {
      id: 'doc-hos-1',
      title: 'Campus Residences, Hostel Fees & Wellness Facilities',
      category: 'HOSTEL',
      fileName: 'hostel_campus_guide.pdf',
      uploadedBy: 'Dr. Elena Vance',
      uploadedAt: '2026-11-02T14:15:00.000Z',
      verified: true,
      content:
        'On-campus residences offer twin-sharing ($1,100–$1,250/semester) and single-studio ($1,650/semester) rooms inclusive of high-speed fiber Wi-Fi, 24/7 library access, and balanced dining plans. Curfew-free graduate blocks and dedicated quiet study floors are available. Medical clinic and psychological counseling are free for all enrolled students.',
      isDemo: true,
    },
    {
      id: 'doc-faq-1',
      title: 'Academic Attendance & Early Intervention Guidelines',
      category: 'FAQ',
      fileName: 'academic_attendance_faq.pdf',
      uploadedBy: 'Prof. Clara Lin',
      uploadedAt: '2026-11-20T08:45:00.000Z',
      verified: true,
      content:
        'Minimum required attendance for end-semester examinations is 75%. Students falling below 75% receive automated Early Signal Radar mentoring notifications and can recover eligibility through documented lab make-up sessions and faculty mentoring plans.',
      isDemo: true,
    },
  ];

  const studentSeeds: Array<{
    id: string;
    userId: string;
    email: string;
    name: string;
    roll: string;
    dept: string;
    courseId: string;
    courseName: string;
    sem: number;
    cgpa: number;
    att: number;
    studyHrs: number;
    assignRate: number;
    pace: 'INTENSIVE' | 'BALANCED' | 'FLEXIBLE';
    interests: string[];
    goals: string;
    skills: { name: string; self: number; verified: number | null; source: StudentProfile['skills'][0]['source'] }[];
    facultyId: string;
    parentId?: string;
    feeStatus: StudentProfile['feeStatus'];
    feeBalance: number;
    cohort: string;
  }> = [
    {
      id: 'stu-1',
      userId: 'usr-stu-1',
      email: 'student1@aethered.edu',
      name: 'Aarav Sharma',
      roll: 'AE24-AI-001',
      dept: 'Computer Science & AI',
      courseId: 'crs-ai-ds',
      courseName: 'B.Tech in Artificial Intelligence & Data Science',
      sem: 5,
      cgpa: 8.1,
      att: 84,
      studyHrs: 16,
      assignRate: 88,
      pace: 'BALANCED',
      interests: ['Machine Learning', 'Climate Tech', 'Backend Systems'],
      goals: 'AI Reliability & Applied ML Engineer',
      skills: [
        { name: 'Python', self: 80, verified: 56, source: 'RESUME' },
        { name: 'SQL', self: 75, verified: 72, source: 'ASSESSMENT' },
        { name: 'TypeScript', self: 70, verified: null, source: 'RESUME' },
        { name: 'Data Structures', self: 78, verified: 74, source: 'COURSEWORK' },
        { name: 'Docker', self: 55, verified: null, source: 'RESUME' },
      ],
      facultyId: 'usr-fac-1',
      parentId: 'usr-par-1',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort A',
    },
    {
      id: 'stu-2',
      userId: 'usr-stu-2',
      email: 'student2@aethered.edu',
      name: 'Neha Kulkarni',
      roll: 'AE24-AI-014',
      dept: 'Computer Science & AI',
      courseId: 'crs-ai-ds',
      courseName: 'B.Tech in Artificial Intelligence & Data Science',
      sem: 5,
      cgpa: 9.2,
      att: 95,
      studyHrs: 22,
      assignRate: 98,
      pace: 'INTENSIVE',
      interests: ['NLP', 'Healthcare AI', 'Research'],
      goals: 'Applied NLP Research Scientist',
      skills: [
        { name: 'Python', self: 92, verified: 90, source: 'ASSESSMENT' },
        { name: 'PyTorch', self: 86, verified: 84, source: 'COURSEWORK' },
        { name: 'SQL', self: 84, verified: 82, source: 'ASSESSMENT' },
        { name: 'Statistics', self: 89, verified: 88, source: 'COURSEWORK' },
      ],
      facultyId: 'usr-fac-1',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort B',
    },
    {
      id: 'stu-3',
      userId: 'usr-stu-3',
      email: 'student3@aethered.edu',
      name: 'Kabir Patel',
      roll: 'AE24-CS-022',
      dept: 'Computer Science & AI',
      courseId: 'crs-cse',
      courseName: 'B.Tech in Computer Science & Engineering',
      sem: 5,
      cgpa: 5.8,
      att: 62,
      studyHrs: 7,
      assignRate: 52,
      pace: 'FLEXIBLE',
      interests: ['Gaming Engines', 'DevOps', 'UI Design'],
      goals: 'Cloud Platform & Infrastructure Engineer',
      skills: [
        { name: 'Python', self: 65, verified: 41, source: 'INTERVIEW' },
        { name: 'JavaScript', self: 70, verified: 61, source: 'COURSEWORK' },
        { name: 'Linux', self: 58, verified: null, source: 'RESUME' },
        { name: 'System Design', self: 42, verified: 38, source: 'INTERVIEW' },
      ],
      facultyId: 'usr-fac-1',
      parentId: 'usr-par-2',
      feeStatus: 'PARTIAL',
      feeBalance: 1400,
      cohort: 'Cohort A',
    },
    {
      id: 'stu-4',
      userId: 'usr-stu-4',
      email: 'student4@aethered.edu',
      name: 'Sophia Chen',
      roll: 'AE24-CS-031',
      dept: 'Computer Science & AI',
      courseId: 'crs-cse',
      courseName: 'B.Tech in Computer Science & Engineering',
      sem: 3,
      cgpa: 8.6,
      att: 91,
      studyHrs: 18,
      assignRate: 92,
      pace: 'BALANCED',
      interests: ['Accessibility Tech', 'Distributed Systems', 'Open Source'],
      goals: 'Developer Tools & Accessibility Architect',
      skills: [
        { name: 'TypeScript', self: 88, verified: 86, source: 'ASSESSMENT' },
        { name: 'React', self: 85, verified: 83, source: 'COURSEWORK' },
        { name: 'Go', self: 72, verified: null, source: 'RESUME' },
        { name: 'PostgreSQL', self: 76, verified: 74, source: 'COURSEWORK' },
      ],
      facultyId: 'usr-fac-1',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort B',
    },
    {
      id: 'stu-5',
      userId: 'usr-stu-5',
      email: 'student5@aethered.edu',
      name: 'Rohan Mehta',
      roll: 'AE24-QF-007',
      dept: 'Data & Quantitative Systems',
      courseId: 'crs-fintech',
      courseName: 'B.Sc in Computational Finance & FinTech',
      sem: 4,
      cgpa: 7.1,
      att: 71,
      studyHrs: 11,
      assignRate: 72,
      pace: 'BALANCED',
      interests: ['Quantitative Finance', 'ESG Analytics', 'Payments'],
      goals: 'Quantitative Risk & ESG Analyst',
      skills: [
        { name: 'Python', self: 72, verified: 64, source: 'COURSEWORK' },
        { name: 'SQL', self: 78, verified: 75, source: 'ASSESSMENT' },
        { name: 'Econometrics', self: 68, verified: null, source: 'COURSEWORK' },
        { name: 'Financial Modeling', self: 74, verified: null, source: 'RESUME' },
      ],
      facultyId: 'usr-fac-2',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort C',
    },
    {
      id: 'stu-6',
      userId: 'usr-stu-6',
      email: 'student6@aethered.edu',
      name: 'Ananya Verma',
      roll: 'AE24-AI-019',
      dept: 'Computer Science & AI',
      courseId: 'crs-ai-ds',
      courseName: 'B.Tech in Artificial Intelligence & Data Science',
      sem: 7,
      cgpa: 8.9,
      att: 92,
      studyHrs: 20,
      assignRate: 94,
      pace: 'INTENSIVE',
      interests: ['Bioinformatics', 'Computer Vision', 'Ethics'],
      goals: 'Biomedical Vision & Diagnostics Engineer',
      skills: [
        { name: 'Python', self: 90, verified: 87, source: 'ASSESSMENT' },
        { name: 'Computer Vision', self: 84, verified: 81, source: 'COURSEWORK' },
        { name: 'SQL', self: 76, verified: 72, source: 'COURSEWORK' },
        { name: 'MLOps', self: 70, verified: null, source: 'RESUME' },
      ],
      facultyId: 'usr-fac-1',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort A',
    },
    {
      id: 'stu-7',
      userId: 'usr-stu-7',
      email: 'student7@aethered.edu',
      name: 'Daniel Okafor',
      roll: 'AE25-CY-004',
      dept: 'Data & Quantitative Systems',
      courseId: 'crs-cyber',
      courseName: 'M.S. in Cloud Systems & Cybersecurity',
      sem: 2,
      cgpa: 8.4,
      att: 89,
      studyHrs: 19,
      assignRate: 90,
      pace: 'INTENSIVE',
      interests: ['Zero-Trust Security', 'AI Governance', 'Cloud IAM'],
      goals: 'Cloud Security & AI Governance Architect',
      skills: [
        { name: 'Network Security', self: 88, verified: 85, source: 'ASSESSMENT' },
        { name: 'Python', self: 78, verified: 74, source: 'COURSEWORK' },
        { name: 'Cloud IAM', self: 86, verified: 83, source: 'COURSEWORK' },
        { name: 'Cryptography', self: 75, verified: null, source: 'RESUME' },
      ],
      facultyId: 'usr-fac-2',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort C',
    },
    {
      id: 'stu-8',
      userId: 'usr-stu-8',
      email: 'student8@aethered.edu',
      name: 'Priya Nair',
      roll: 'AE24-CS-045',
      dept: 'Computer Science & AI',
      courseId: 'crs-cse',
      courseName: 'B.Tech in Computer Science & Engineering',
      sem: 5,
      cgpa: 6.4,
      att: 68,
      studyHrs: 9,
      assignRate: 60,
      pace: 'FLEXIBLE',
      interests: ['EdTech', 'Product Analytics', 'Frontend'],
      goals: 'Product Analytics & Growth Engineer',
      skills: [
        { name: 'JavaScript', self: 74, verified: 68, source: 'COURSEWORK' },
        { name: 'SQL', self: 62, verified: 52, source: 'ASSESSMENT' },
        { name: 'React', self: 72, verified: null, source: 'RESUME' },
        { name: 'Python', self: 54, verified: null, source: 'COURSEWORK' },
      ],
      facultyId: 'usr-fac-1',
      feeStatus: 'DUE',
      feeBalance: 4000,
      cohort: 'Cohort B',
    },
    {
      id: 'stu-9',
      userId: 'usr-stu-9',
      email: 'student9@aethered.edu',
      name: 'Liam Carter',
      roll: 'AE24-QF-012',
      dept: 'Data & Quantitative Systems',
      courseId: 'crs-fintech',
      courseName: 'B.Sc in Computational Finance & FinTech',
      sem: 4,
      cgpa: 7.9,
      att: 83,
      studyHrs: 15,
      assignRate: 85,
      pace: 'BALANCED',
      interests: ['RegTech', 'Distributed Ledgers', 'Data Privacy'],
      goals: 'RegTech Compliance Systems Architect',
      skills: [
        { name: 'SQL', self: 82, verified: 80, source: 'ASSESSMENT' },
        { name: 'Python', self: 76, verified: 72, source: 'COURSEWORK' },
        { name: 'Risk Modeling', self: 79, verified: 76, source: 'COURSEWORK' },
        { name: 'TypeScript', self: 65, verified: null, source: 'RESUME' },
      ],
      facultyId: 'usr-fac-2',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort C',
    },
    {
      id: 'stu-10',
      userId: 'usr-stu-10',
      email: 'student10@aethered.edu',
      name: 'Zoya Siddiqui',
      roll: 'AE25-CY-011',
      dept: 'Data & Quantitative Systems',
      courseId: 'crs-cyber',
      courseName: 'M.S. in Cloud Systems & Cybersecurity',
      sem: 2,
      cgpa: 9.0,
      att: 94,
      studyHrs: 21,
      assignRate: 96,
      pace: 'INTENSIVE',
      interests: ['Privacy Engineering', 'Formal Verification', 'Threat Intel'],
      goals: 'Principal Privacy & Security Systems Engineer',
      skills: [
        { name: 'Cryptography', self: 88, verified: 86, source: 'ASSESSMENT' },
        { name: 'Python', self: 85, verified: 82, source: 'COURSEWORK' },
        { name: 'Linux Kernel', self: 80, verified: 78, source: 'COURSEWORK' },
        { name: 'Threat Modeling', self: 90, verified: 88, source: 'ASSESSMENT' },
      ],
      facultyId: 'usr-fac-2',
      feeStatus: 'PAID',
      feeBalance: 0,
      cohort: 'Cohort A',
    },
  ];

  const student_profiles: StudentProfile[] = [];
  const academic_records: AcademicRecord[] = [];
  const attendance_records: AttendanceRecord[] = [];
  const assignments: Assignment[] = [];
  const prediction_results: PredictionResult[] = [];
  const digital_twin_events: DigitalTwinEvent[] = [];

  for (const s of studentSeeds) {
    users.push({
      id: s.userId,
      email: s.email,
      name: s.name,
      role: 'STUDENT',
      department: s.dept,
      aiConsent: true,
      avatarUrl: '/src/assets/images/avatar_student_lead_1796974162485.jpg',
      createdAt: now,
      isDemo: true,
      passwordHash,
    });

    const riskScore = Math.max(
      8,
      Math.min(
        95,
        Math.round((10 - s.cgpa) * 9 + (100 - s.att) * 0.65 + (100 - s.assignRate) * 0.45 - s.studyHrs * 0.4),
      ),
    );
    const riskLevel = riskScore >= 60 ? 'HIGH' : riskScore >= 36 ? 'MEDIUM' : 'LOW';
    const earlySignals: StudentProfile['earlySignals'] = [];

    if (s.att < 75) {
      earlySignals.push({
        id: `sig-${s.id}-att`,
        type: 'ATTENDANCE_DROP',
        severity: s.att < 65 ? 'HIGH' : 'MEDIUM',
        factor: `Attendance at ${s.att}%`,
        reason: `Attendance fell below the 75% institutional threshold (${s.att}%).`,
        recommendedIntervention: 'FACULTY_MENTORING',
        detectedAt: now,
      });
    }
    if (s.cgpa < 6.5) {
      earlySignals.push({
        id: `sig-${s.id}-cgpa`,
        type: 'MARKS_DECLINE',
        severity: 'HIGH',
        factor: `CGPA at ${s.cgpa.toFixed(1)}`,
        reason: `Current CGPA (${s.cgpa.toFixed(1)}) indicates elevated failure risk in core technical modules.`,
        recommendedIntervention: 'REVISION_SCHEDULE',
        detectedAt: now,
      });
    }
    if (s.assignRate < 70) {
      earlySignals.push({
        id: `sig-${s.id}-asg`,
        type: 'MISSED_ASSIGNMENTS',
        severity: s.assignRate < 58 ? 'HIGH' : 'MEDIUM',
        factor: `Assignment completion ${s.assignRate}%`,
        reason: `Repeated missed or late lab deliverables (${100 - s.assignRate}% incomplete).`,
        recommendedIntervention: 'ASSIGNMENT_RECOVERY',
        detectedAt: now,
      });
    }

    const learningConsistency = Math.min(98, Math.round(s.att * 0.45 + s.assignRate * 0.45 + Math.min(20, s.studyHrs) * 0.6));
    const verifiedCount = s.skills.filter((sk) => sk.verified !== null).length;
    const avgSkill = Math.round(s.skills.reduce((acc, sk) => acc + (sk.verified ?? sk.self), 0) / s.skills.length);
    const careerReadiness = Math.min(96, Math.round(avgSkill * 0.55 + s.cgpa * 3.8 + verifiedCount * 3));
    const interviewReadiness = Math.min(95, Math.round(avgSkill * 0.45 + learningConsistency * 0.35 + (s.cgpa * 2)));

    student_profiles.push({
      id: s.id,
      userId: s.userId,
      rollNumber: s.roll,
      name: s.name,
      email: s.email,
      department: s.dept,
      courseId: s.courseId,
      courseName: s.courseName,
      semester: s.sem,
      cgpa: s.cgpa,
      attendanceRate: s.att,
      studyHoursPerWeek: s.studyHrs,
      assignmentCompletionRate: s.assignRate,
      learningPace: s.pace,
      careerInterests: s.interests,
      careerGoals: s.goals,
      skills: s.skills.map((sk) => ({
        name: sk.name,
        selfReportedLevel: sk.self,
        verifiedLevel: sk.verified,
        source: sk.source,
        lastUpdated: now,
      })),
      softSkills: {
        communication: Math.min(94, Math.round(58 + s.cgpa * 3.5)),
        problemSolving: Math.min(95, Math.round(54 + s.cgpa * 4)),
        teamwork: Math.min(92, Math.round(62 + s.assignRate * 0.25)),
        adaptability: Math.min(93, Math.round(60 + s.studyHrs * 1.2)),
      },
      confidenceIndex: Math.min(95, Math.round((careerReadiness + interviewReadiness) / 2)),
      careerReadiness,
      learningConsistency,
      interviewReadiness,
      riskLevel,
      riskScore,
      earlySignals,
      assignedFacultyId: s.facultyId,
      parentId: s.parentId,
      feeStatus: s.feeStatus,
      feeBalance: s.feeBalance,
      demographicGroup: s.cohort,
      isDemo: true,
      updatedAt: now,
    });

    const baseMarks = Math.round(s.cgpa * 9.5);
    const subjects = [
      { code: 'CS301', name: 'Algorithms & Complexity', delta: 2 },
      { code: 'CS304', name: 'Database & Distributed Data', delta: -3 },
      { code: 'AI308', name: 'Statistical Machine Learning', delta: 1 },
      { code: 'SE310', name: 'Software Architecture Lab', delta: 4 },
    ];
    for (const subj of subjects) {
      const marks = Math.max(35, Math.min(98, baseMarks + subj.delta));
      const grade = marks >= 90 ? 'A+' : marks >= 80 ? 'A' : marks >= 70 ? 'B+' : marks >= 60 ? 'B' : marks >= 50 ? 'C' : 'D';
      academic_records.push({
        id: `acad-${s.id}-${subj.code}`,
        studentId: s.id,
        semester: s.sem,
        subjectCode: subj.code,
        subjectName: subj.name,
        marks,
        maxMarks: 100,
        credits: 4,
        grade,
        assessmentScore: Math.max(35, Math.min(98, marks - 2)),
        updatedBy: s.facultyId,
        updatedAt: now,
        isDemo: true,
      });
    }

    const dates = ['2026-12-01', '2026-12-03', '2026-12-05', '2026-12-07', '2026-12-09'];
    dates.forEach((d, idx) => {
      const absentThreshold = Math.round(((100 - s.att) / 100) * 5);
      attendance_records.push({
        id: `att-${s.id}-${idx}`,
        studentId: s.id,
        date: d,
        subjectCode: subjects[idx % subjects.length].code,
        status: idx < absentThreshold ? 'ABSENT' : 'PRESENT',
        recordedBy: s.facultyId,
        isDemo: true,
      });
    });

    assignments.push(
      {
        id: `asg-${s.id}-1`,
        studentId: s.id,
        title: 'Regression & Cross-Validation Lab',
        subjectCode: 'AI308',
        dueDate: '2026-12-02',
        status: s.assignRate >= 70 ? 'SUBMITTED' : 'MISSED',
        score: s.assignRate >= 70 ? Math.min(96, baseMarks + 3) : undefined,
        isDemo: true,
      },
      {
        id: `asg-${s.id}-2`,
        studentId: s.id,
        title: 'Query Optimization & Indexing Benchmark',
        subjectCode: 'CS304',
        dueDate: '2026-12-14',
        status: s.assignRate >= 85 ? 'SUBMITTED' : 'PENDING',
        score: s.assignRate >= 85 ? Math.min(95, baseMarks) : undefined,
        isDemo: true,
      },
    );

    const predictedCgpa = Number(
      Math.max(4.5, Math.min(9.9, s.cgpa * 0.65 + (s.att / 100) * 1.6 + (s.assignRate / 100) * 1.2 + Math.min(20, s.studyHrs) * 0.04)).toFixed(2),
    );
    const passProbability = Math.max(42, Math.min(99, Math.round(100 - riskScore * 0.72)));

    prediction_results.push({
      id: `pred-${s.id}`,
      studentId: s.id,
      predictedCgpa,
      predictedPercentage: Math.round(predictedCgpa * 9.5),
      passProbability,
      riskLevel,
      trend: s.att >= 82 && s.assignRate >= 85 ? 'IMPROVING' : s.att < 72 ? 'DECLINING' : 'STABLE',
      contributingFactors: [
        {
          factor: `Attendance Pattern (${s.att}%)`,
          impact: s.att >= 80 ? '+0.35 CGPA stability' : '-0.45 CGPA risk pressure',
          direction: s.att >= 80 ? 'POSITIVE' : 'NEGATIVE',
        },
        {
          factor: `Assignment Consistency (${s.assignRate}%)`,
          impact: s.assignRate >= 80 ? '+0.28 coursework score' : '-0.38 incomplete lab impact',
          direction: s.assignRate >= 80 ? 'POSITIVE' : 'NEGATIVE',
        },
        {
          factor: `Weekly Study Cadence (${s.studyHrs} hrs/wk)`,
          impact: s.studyHrs >= 14 ? 'Meets target depth' : 'Below 14 hrs/wk benchmark',
          direction: s.studyHrs >= 14 ? 'POSITIVE' : 'NEGATIVE',
        },
      ],
      featureImportance: [
        { feature: 'Prior Academic CGPA', weight: 0.42, studentValue: Math.round(s.cgpa * 10) },
        { feature: 'Attendance Rate', weight: 0.24, studentValue: s.att },
        { feature: 'Assignment Completion', weight: 0.20, studentValue: s.assignRate },
        { feature: 'Weekly Study Hours', weight: 0.14, studentValue: Math.min(100, s.studyHrs * 4) },
      ],
      modelType: 'Transparent Weighted Academic Scoring Model (Baseline v1)',
      disclaimer:
        'Scenario & baseline indicator generated from transparent academic weights for decision support—not a statistically trained ML guarantee.',
      explanation: `Weighted combination of prior CGPA (${s.cgpa}), attendance (${s.att}%), assignments (${s.assignRate}%), and weekly study cadence (${s.studyHrs}h).`,
      updatedAt: now,
    });

    digital_twin_events.push({
      id: `evt-${s.id}-init`,
      studentId: s.id,
      sourceModule: 'SYSTEM',
      eventType: 'TWIN_BASELINE_SYNC',
      summary: `Digital Twin initialized for Semester ${s.sem} (${s.courseName}).`,
      delta: `CGPA ${s.cgpa} · Attendance ${s.att}% · Risk ${riskLevel}`,
      timestamp: now,
    });
  }

  // Add realistic cross-module demo artifacts for student 1 (Aarav Sharma) and student 3 (Kabir Patel)
  const resume_analyses: ResumeAnalysis[] = [
    {
      id: 'res-stu-1',
      studentId: 'stu-1',
      fileName: 'Aarav_Sharma_Resume_2026.pdf',
      uploadedAt: '2026-12-08T14:20:00.000Z',
      rawText:
        'Aarav Sharma\nB.Tech AI & Data Science (CGPA 8.1)\nSkills: Python, SQL, TypeScript, Data Structures, Docker\nProjects: Built a student attendance tracker using React and Flask. Worked on Kaggle Titanic dataset.',
      extracted: {
        name: 'Aarav Sharma',
        contact: 'student1@aethered.edu | AE24-AI-001',
        education: ['B.Tech in Artificial Intelligence & Data Science — Semester 5 (CGPA 8.1/10)'],
        skills: ['Python', 'SQL', 'TypeScript', 'Data Structures', 'Docker'],
        experience: ['Undergraduate AI Lab Assistant — Data Preprocessing & Evaluation Pipelines'],
        projects: ['Campus Attendance Analytics App (React, Flask)', 'Tabular Survival Prediction Baseline (scikit-learn)'],
        certifications: ['Google Data Analytics Foundations'],
        achievements: ['Top 15% Departmental Hackathon 2025'],
      },
      overallScore: 72,
      sectionEvaluations: [
        { section: 'Technical Skills', score: 76, feedback: 'Strong breadth across Python and SQL; needs verified depth in Python async & testing.' },
        { section: 'Project Impact', score: 66, feedback: 'Projects describe tools used but lack measurable accuracy, latency, or user metrics.' },
        { section: 'Formatting & Clarity', score: 78, feedback: 'Clean chronological layout; tighten passive phrasing in experience bullets.' },
      ],
      weakBullets: [
        {
          original: 'Worked on Kaggle Titanic dataset.',
          issue: 'Passive verb and lacks quantitative model metrics or engineering rigor.',
          improved: 'Engineered gradient-boosted classification pipeline achieving 84.2% cross-validated accuracy with automated feature drift checks.',
        },
        {
          original: 'Built a student attendance tracker using React and Flask.',
          issue: 'No scale, performance, or adoption outcome stated.',
          improved: 'Architected full-stack attendance dashboard in React and Flask supporting 120+ student records with sub-80ms SQL query filtering.',
        },
      ],
      grammarSuggestions: [
        'Replace "Worked on" with action verbs such as "Engineered", "Benchmarked", or "Automated".',
        'Standardize tense to past tense for completed academic projects.',
      ],
      strongerRewrites: [
        'Designed reproducible Python data validation scripts reducing missing-value pipeline errors by 35% in lab benchmarks.',
      ],
      targetJobDescription: 'Junior AI Reliability & ML Platform Engineer (Python, SQL, FastAPI, Docker, Evaluation Pipelines)',
      jdMatchScore: 68,
      missingKeywords: ['FastAPI', 'Unit Testing (pytest)', 'Model Monitoring', 'CI/CD'],
      improvedResumeMarkdown:
        '# Aarav Sharma\n**Target Role:** AI Reliability & Applied ML Engineer\n\n## Projects\n- **Campus Attendance & Early-Signal Dashboard**: Architected full-stack analytics workflow in React, Python, and SQL with sub-80ms query filtering.\n- **Validated Classification Pipeline**: Built automated cross-validation and feature hygiene checks achieving 84.2% CV score.',
      projectedFutureResume: {
        targetTimeline: 'After 6-Week Python & Reliability Roadmap',
        disclaimer: 'PROJECTED FUTURE GOAL — Not an existing qualification; represents target milestones upon completing your learning path.',
        projectedHeadline: 'AI Reliability & Applied ML Engineer | Python · SQL · FastAPI · Evaluation Systems',
        projectedSkills: ['Python (Verified Advanced)', 'Pytest & Type-Safe Pipelines', 'FastAPI', 'Docker & CI/CD', 'SQL Query Tuning'],
        projectedProjects: [
          'Production-Grade LLM & ML Evaluation Harness with pytest regression suites and Dockerized CI',
          'Real-Time Telemetry Anomaly Detector using streaming SQL windows and explainable feature attributions',
        ],
        projectedAchievements: ['Verified Advanced Python & Testing Badge', '90%+ Mock Technical Interview Readiness'],
      },
      aiGenerated: false,
      modelLabel: 'Demo Seeded Baseline Analysis',
      isDemo: true,
    },
  ];

  const skill_assessments: SkillAssessment[] = [
    {
      id: 'ska-stu-1-py',
      studentId: 'stu-1',
      skillName: 'Python',
      challengePrompt:
        'Write a concise Python function `normalize_scores(records)` that filters out negative scores, prevents ZeroDivisionError when the valid list is empty, and returns min-max normalized scores rounded to 2 decimals.',
      expectedRubric: 'Handles empty list safely, filters invalid values, handles max == min edge case, clean Pythonic syntax.',
      studentAnswer: 'def normalize_scores(records):\n  valid = [r for r in records if r >= 0]\n  return [r / max(valid) for r in valid]',
      evaluatedScore: 56,
      verifiedLevel: 56,
      feedback:
        'Partial pass: Correctly filters negative values, but misses empty-list guard (ValueError on max([])) and uses max scaling instead of min-max normalization.',
      status: 'COMPLETED',
      createdAt: '2026-12-08T15:00:00.000Z',
      completedAt: '2026-12-08T15:10:00.000Z',
      aiGenerated: false,
    },
  ];

  const career_recommendations: CareerRecommendation[] = [
    {
      id: 'car-stu-1-1',
      studentId: 'stu-1',
      roleTitle: 'AI Reliability & Evaluation Engineer',
      category: 'CORE',
      matchPercentage: 84,
      explanation:
        'Aligns strongly with your Python/SQL foundation, Data Structures coursework (74 verified), and goal of building trustworthy ML systems.',
      requiredCompetencies: ['Python Testing (pytest)', 'SQL Optimization', 'Evaluation Metrics', 'Docker'],
      missingSkills: ['Pytest & Automated Regression Suites', 'FastAPI Deployment'],
      recommendedProjects: ['Build an automated model regression & fairness evaluation harness in Python + SQL'],
      learningRoadmap: ['Python Edge-Case Mastery & Pytest', 'FastAPI Service Hardening', 'Model Drift & Evaluation Metrics'],
      stressTest: {
        aiAutomationExposure: 'LOW',
        skillObsolescenceRisk: 'LOW',
        marketUncertainty: 'LOW',
        adaptabilityRequirement: 'HIGH',
        resilienceScore: 86,
        resilienceLabel: 'High Future Resilience',
        explanation: 'As organizations adopt more AI systems, human engineers who verify reliability, guardrails, and evaluation pipelines become more critical.',
        dataSourceNote: 'Sample qualitative framework maintained within AetherEd curriculum taxonomy (not live labor-market feed).',
      },
      updatedAt: now,
      aiGenerated: false,
      isDemo: true,
    },
    {
      id: 'car-stu-1-2',
      studentId: 'stu-1',
      roleTitle: 'Climate & Energy Informatics Specialist',
      category: 'HIDDEN_FIT',
      matchPercentage: 79,
      explanation:
        'Hidden-Fit discovery: Combines your explicit Climate Tech interest with SQL + Python tabular modeling strengths—less crowded than generic SWE.',
      requiredCompetencies: ['Time-Series Python', 'Geospatial/Sensor SQL', 'Data Quality Pipelines', 'Domain Modeling'],
      missingSkills: ['Time-Series Forecasting', 'Sensor Anomaly Detection'],
      recommendedProjects: ['Grid Demand & Renewable Forecasting Dashboard using public energy time-series datasets'],
      learningRoadmap: ['Time-Series Feature Engineering', 'Pandas Performance & Vectorization', 'Interactive Climate Telemetry UI'],
      stressTest: {
        aiAutomationExposure: 'LOW',
        skillObsolescenceRisk: 'LOW',
        marketUncertainty: 'MODERATE',
        adaptabilityRequirement: 'HIGH',
        resilienceScore: 84,
        resilienceLabel: 'High Future Resilience',
        explanation: 'Physical grid telemetry and climate compliance require domain-grounded engineering that resists generic code automation.',
        dataSourceNote: 'Sample qualitative framework maintained within AetherEd curriculum taxonomy (not live labor-market feed).',
      },
      updatedAt: now,
      aiGenerated: false,
      isDemo: true,
    },
    {
      id: 'car-stu-1-3',
      studentId: 'stu-1',
      roleTitle: 'Full-Stack Data Product Engineer',
      category: 'CORE',
      matchPercentage: 76,
      explanation: 'Bridges your TypeScript frontend exposure with SQL and Python analytical workflows.',
      requiredCompetencies: ['TypeScript', 'React', 'PostgreSQL', 'API Design'],
      missingSkills: ['Production TypeScript State Patterns', 'Query Indexing'],
      recommendedProjects: ['End-to-end analytical workspace with server-side aggregation APIs'],
      learningRoadmap: ['TypeScript Strict Typing', 'PostgreSQL Indexing & Explain Plans'],
      stressTest: {
        aiAutomationExposure: 'MODERATE',
        skillObsolescenceRisk: 'MODERATE',
        marketUncertainty: 'MODERATE',
        adaptabilityRequirement: 'HIGH',
        resilienceScore: 74,
        resilienceLabel: 'Moderate-High Resilience',
        explanation: 'Boilerplate UI coding is increasingly assisted, placing higher value on system architecture and data correctness.',
        dataSourceNote: 'Sample qualitative framework maintained within AetherEd curriculum taxonomy (not live labor-market feed).',
      },
      updatedAt: now,
      aiGenerated: false,
      isDemo: true,
    },
  ];

  const learning_paths: LearningPath[] = [
    {
      id: 'lp-stu-1',
      studentId: 'stu-1',
      targetCareer: 'AI Reliability & Evaluation Engineer',
      weeklyHours: 10,
      pace: 'BALANCED',
      streakDays: 6,
      completionRate: 33,
      updatedAt: now,
      aiGenerated: false,
      isDemo: true,
      milestones: ['Pass Verified Python Edge-Case Assessment (>= 80%)', 'Ship Containerized Evaluation API'],
      weeks: [
        {
          weekNumber: 1,
          focusTopic: 'Python Reliability & Defensive Data Pipelines',
          milestone: 'Eliminate edge-case runtime errors and reach 80%+ Python verification',
          practicalProject: 'Build a fault-tolerant telemetry normalizer with 15 pytest unit tests',
          activities: [
            {
              id: 'act-1-1',
              day: 'Day 1–2',
              title: 'Defensive Python & Edge-Case Guards',
              topic: 'Python',
              subtopics: ['Empty sequence handling', 'ZeroDivision guards', 'Type hints'],
              resourceTitle: 'Python Defensive Patterns & Typing Guide',
              resourceType: 'ARTICLE',
              estimatedHours: 2.5,
              completed: true,
              quizQuestion: {
                prompt: 'Which guard prevents ValueError when computing min-max normalization on an empty list?',
                options: [
                  'Wrap in try/except Exception: pass',
                  'Return [] immediately if not valid_values before calling min/max',
                  'Multiply max by 1.0',
                ],
                correctIndex: 1,
              },
              quizScore: 100,
            },
            {
              id: 'act-1-2',
              day: 'Day 3–4',
              title: 'Automated Testing with Pytest & Fixtures',
              topic: 'Python Testing',
              subtopics: ['Parametrized tests', 'Boundary assertions', 'Mocking I/O'],
              resourceTitle: 'Pytest Parametrized Testing Lab',
              resourceType: 'LAB',
              estimatedHours: 3.5,
              completed: false,
              quizQuestion: {
                prompt: 'Why use @pytest.mark.parametrize for data pipeline tests?',
                options: [
                  'It skips failing assertions automatically',
                  'It runs one test function across multiple boundary inputs cleanly',
                  'It compiles Python into C',
                ],
                correctIndex: 1,
              },
            },
            {
              id: 'act-1-3',
              day: 'Day 5–6',
              title: 'SQL Window Functions & Query Plans',
              topic: 'SQL',
              subtopics: ['OVER (PARTITION BY)', 'EXPLAIN ANALYZE', 'Composite indexes'],
              resourceTitle: 'SQL Performance Diagnostics Workshop',
              resourceType: 'PROJECT',
              estimatedHours: 4,
              completed: false,
            },
          ],
        },
        {
          weekNumber: 2,
          focusTopic: 'Evaluation Harnesses & Containerized APIs',
          milestone: 'Deploy reproducible model evaluation endpoint with Docker',
          practicalProject: 'FastAPI Evaluation Microservice with Structured JSON Metrics',
          activities: [
            {
              id: 'act-1-4',
              day: 'Day 1–3',
              title: 'FastAPI Validation with Pydantic Schemas',
              topic: 'Backend APIs',
              subtopics: ['Request schemas', 'Error codes', 'OpenAPI contracts'],
              resourceTitle: 'FastAPI Structured Contracts Guide',
              resourceType: 'LAB',
              estimatedHours: 4,
              completed: false,
            },
            {
              id: 'act-1-5',
              day: 'Day 4–6',
              title: 'Dockerizing Python Services & Health Checks',
              topic: 'Docker',
              subtopics: ['Multi-stage builds', 'Non-root user', 'Container healthchecks'],
              resourceTitle: 'Production Container Checklist',
              resourceType: 'PROJECT',
              estimatedHours: 4.5,
              completed: false,
            },
          ],
        },
      ],
    },
  ];

  const interview_sessions: InterviewSession[] = [
    {
      id: 'int-stu-1',
      studentId: 'stu-1',
      category: 'TECHNICAL',
      targetRole: 'AI Reliability & Evaluation Engineer',
      status: 'COMPLETED',
      currentTurnIndex: 1,
      overallScore: 71,
      weakCompetencies: ['Python Edge-Case Handling'],
      triggeredLearningTopics: ['Python Defensive Patterns & Typing Guide'],
      createdAt: '2026-12-07T16:00:00.000Z',
      completedAt: '2026-12-07T16:18:00.000Z',
      aiGenerated: false,
      isDemo: true,
      turns: [
        {
          id: 'turn-1',
          question: 'How would you design a data validation gate before feeding student telemetry into an academic risk model?',
          competency: 'Data Quality & Reliability',
          starExpected: false,
          studentAnswer:
            'I would check that attendance is between 0 and 100, handle missing fields using explicit defaults or flags, and log schema mismatches before scoring.',
          modelAnswer:
            'Define strict schema bounds (0–100% attendance, valid CGPA range), flag missingness explicitly instead of silent zero-imputation, run unit tests on boundary inputs, and emit audit logs.',
          evaluation: {
            relevance: 82,
            technicalAccuracy: 74,
            clarity: 78,
            structureScore: 70,
            overallTurnScore: 76,
            feedback: 'Solid intuition on bounds and missingness; strengthen by mentioning explicit schema contracts and avoiding silent zero-imputation.',
            pressureReplay: {
              repetitionDetected: [],
              fillerPhrases: [],
              wordCount: 27,
              lengthAssessment: 'CONCISE',
              structureNotes: 'Direct answer; adding numbered steps (Schema -> Imputation Flag -> Unit Test) increases executive clarity.',
              disclaimer: 'Text-based structural & linguistic analysis only; does not measure physiological stress or voice hesitation.',
            },
          },
        },
        {
          id: 'turn-2',
          question: 'Explain a Python bug caused by mutable default arguments or unhandled empty collections and how you prevent it.',
          competency: 'Python Edge-Case Handling',
          starExpected: false,
          studentAnswer:
            'Um, basically if you pass an empty list to max() in Python it crashes, so you should use try except or check if len is zero.',
          modelAnswer:
            'Empty sequences raise ValueError in min()/max(), and mutable defaults like def f(items=[]) share state across calls. Guard explicitly with `if not items:` and default to `None` before initializing `[]`.',
          evaluation: {
            relevance: 72,
            technicalAccuracy: 62,
            clarity: 68,
            structureScore: 60,
            overallTurnScore: 66,
            feedback: 'Identified the empty list ValueError, but missed mutable default argument sharing and relied on informal filler.',
            pressureReplay: {
              repetitionDetected: [],
              fillerPhrases: ['um', 'basically'],
              wordCount: 25,
              lengthAssessment: 'CONCISE',
              structureNotes: 'Contains conversational fillers ("um", "basically"); replace with direct technical definitions.',
              disclaimer: 'Text-based structural & linguistic analysis only; does not measure physiological stress or voice hesitation.',
            },
          },
        },
      ],
    },
  ];

  const interventions: Intervention[] = [
    {
      id: 'iv-1',
      studentId: 'stu-3',
      studentName: 'Kabir Patel',
      facultyId: 'usr-fac-1',
      facultyName: 'Prof. Clara Lin',
      type: 'FACULTY_MENTORING',
      triggerSignal: 'Attendance dropped to 62% with 48% missed assignments',
      notes: 'Scheduled twice-weekly 30-min check-ins and lab recovery plan for CS304.',
      status: 'ACTIVE',
      outcome: 'PENDING',
      preRiskScore: 74,
      createdAt: '2026-12-06T10:00:00.000Z',
      updatedAt: '2026-12-06T10:00:00.000Z',
      isDemo: true,
    },
    {
      id: 'iv-2',
      studentId: 'stu-5',
      studentName: 'Rohan Mehta',
      facultyId: 'usr-fac-2',
      facultyName: 'Prof. Marcus Reid',
      type: 'REVISION_SCHEDULE',
      triggerSignal: 'Mid-semester econometrics quiz variance and 71% attendance',
      notes: 'Assigned structured 3-week quantitative revision blocks; attendance rose from 66% to 71%.',
      status: 'COMPLETED',
      outcome: 'IMPROVED',
      preRiskScore: 54,
      postRiskScore: 39,
      createdAt: '2026-11-18T09:30:00.000Z',
      updatedAt: '2026-12-04T11:00:00.000Z',
      isDemo: true,
    },
  ];

  const admissions: AdmissionLead[] = [
    {
      id: 'adm-1',
      name: 'Ishaan Gupta',
      email: 'ishaan.g@example.com',
      phone: '+91-98102-44110',
      preferredCourseId: 'crs-ai-ds',
      interests: ['Machine Learning', 'Robotics'],
      learningPreference: 'Hands-on Labs & Projects',
      budgetLimit: 4500,
      academicScore: 89,
      language: 'en',
      notes: 'Interested in 50% merit scholarship eligibility.',
      status: 'COUNSELING',
      handoffRequested: false,
      createdAt: '2026-12-05T10:20:00.000Z',
      isDemo: true,
    },
    {
      id: 'adm-2',
      name: 'Aditi Rao',
      email: 'aditi.rao@example.com',
      phone: '+91-98201-77234',
      preferredCourseId: 'crs-fintech',
      interests: ['Economics', 'Python Analytics'],
      learningPreference: 'Structured Case Studies',
      budgetLimit: 3800,
      academicScore: 84,
      language: 'hi',
      notes: 'Requested parent-friendly financial breakdown.',
      status: 'HANDOFF_REQUESTED',
      handoffRequested: true,
      createdAt: '2026-12-08T13:45:00.000Z',
      isDemo: true,
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-1',
      userId: 'usr-stu-1',
      studentId: 'stu-1',
      title: 'Resume-vs-Reality Verification Gap',
      message: 'Python self-reported at 80%, verified at 56%. Week 1 defensive Python drills added to your Learning Path.',
      severity: 'WARNING',
      read: false,
      module: 'RESUME_ANALYZER',
      createdAt: '2026-12-08T15:12:00.000Z',
    },
    {
      id: 'notif-2',
      userId: 'usr-fac-1',
      studentId: 'stu-3',
      title: 'Early Signal Radar: High Risk Alert',
      message: 'Kabir Patel (AE24-CS-022) attendance is 62% with pending assignment recovery.',
      severity: 'CRITICAL',
      read: false,
      module: 'STUDENT_MANAGEMENT',
      createdAt: '2026-12-09T08:30:00.000Z',
    },
    {
      id: 'notif-3',
      userId: 'usr-admin-1',
      title: 'Fairness Guard Quarterly Check',
      message: 'All 3 student cohorts pass parity bounds; 2 pending fee balances flagged.',
      severity: 'INFO',
      read: false,
      module: 'PERFORMANCE_PREDICTION',
      createdAt: '2026-12-09T09:00:00.000Z',
    },
  ];

  digital_twin_events.push(
    {
      id: 'evt-stu-1-res',
      studentId: 'stu-1',
      sourceModule: 'RESUME_ANALYZER',
      eventType: 'SKILL_VERIFICATION',
      summary: 'Resume-vs-Reality assessment verified Python at 56% vs 80% claimed.',
      delta: 'Python Verified: 56% · Gap flagged',
      timestamp: '2026-12-08T15:10:00.000Z',
    },
    {
      id: 'evt-stu-1-car',
      studentId: 'stu-1',
      sourceModule: 'CAREER_ENGINE',
      eventType: 'CAREER_MATCH_UPDATE',
      summary: 'Top career matches computed: AI Reliability Engineer (84%) & Climate Informatics (79% Hidden-Fit).',
      delta: 'Career Readiness: 78%',
      timestamp: '2026-12-08T15:15:00.000Z',
    },
    {
      id: 'evt-stu-1-int',
      studentId: 'stu-1',
      sourceModule: 'INTERVIEW_ASSISTANT',
      eventType: 'INTERVIEW_TO_LEARNING_LOOP',
      summary: 'Mock technical interview flagged Python edge-case handling; added Defensive Python module to Learning Path.',
      delta: 'Interview Readiness: 71%',
      timestamp: '2026-12-07T16:18:00.000Z',
    },
  );

  return {
    users,
    student_profiles,
    academic_records,
    attendance_records,
    assignments,
    courses,
    admissions,
    institutional_documents,
    resume_analyses,
    skill_assessments,
    career_recommendations,
    learning_paths,
    interview_sessions,
    prediction_results,
    interventions,
    notifications,
    digital_twin_events,
    password_resets: [],
  };
}
