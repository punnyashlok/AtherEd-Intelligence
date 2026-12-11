import type {
  DigitalTwinEvent,
  EarlySignal,
  PlatformDatabase,
  PredictionResult,
  RiskLevel,
} from '../src/types/platform.ts';

export function recomputeStudentTwin(
  db: PlatformDatabase,
  studentId: string,
  sourceModule: DigitalTwinEvent['sourceModule'],
  eventType: string,
  summary: string,
  delta?: string,
): void {
  const student = db.student_profiles.find((s) => s.id === studentId);
  if (!student) return;

  const now = new Date().toISOString();

  // 1. Recompute CGPA from academic records if any exist
  const acad = db.academic_records.filter((r) => r.studentId === studentId);
  if (acad.length > 0) {
    const totalWeighted = acad.reduce((acc, r) => acc + (r.marks / r.maxMarks) * 10 * r.credits, 0);
    const totalCredits = acad.reduce((acc, r) => acc + r.credits, 0);
    if (totalCredits > 0) {
      student.cgpa = Number((totalWeighted / totalCredits).toFixed(2));
    }
  }

  // 2. Recompute attendance rate from attendance records if any exist
  const attRecs = db.attendance_records.filter((a) => a.studentId === studentId);
  if (attRecs.length > 0) {
    const presentScore = attRecs.reduce((acc, a) => {
      if (a.status === 'PRESENT') return acc + 1;
      if (a.status === 'LATE') return acc + 0.75;
      return acc;
    }, 0);
    student.attendanceRate = Math.round((presentScore / attRecs.length) * 100);
  }

  // 3. Recompute assignment completion rate
  const studentAssignments = db.assignments.filter((a) => a.studentId === studentId);
  if (studentAssignments.length > 0) {
    const submitted = studentAssignments.filter((a) => a.status === 'SUBMITTED').length;
    student.assignmentCompletionRate = Math.round((submitted / studentAssignments.length) * 100);
  }

  // 4. Recompute learning consistency from learning path + attendance + assignments
  const lp = db.learning_paths.find((p) => p.studentId === studentId);
  const lpCompletion = lp ? lp.completionRate : 50;
  student.learningConsistency = Math.min(
    99,
    Math.round(student.attendanceRate * 0.4 + student.assignmentCompletionRate * 0.35 + lpCompletion * 0.25),
  );

  // 5. Recompute skill averages & Career Readiness
  const skillScores = student.skills.map((sk) => sk.verifiedLevel ?? Math.round(sk.selfReportedLevel * 0.8));
  const avgSkill = skillScores.length > 0 ? skillScores.reduce((a, b) => a + b, 0) / skillScores.length : 55;
  const verifiedBonus = student.skills.filter((sk) => sk.verifiedLevel !== null).length * 2.5;
  const topCareer = db.career_recommendations
    .filter((c) => c.studentId === studentId)
    .sort((a, b) => b.matchPercentage - a.matchPercentage)[0];
  const careerFactor = topCareer ? topCareer.matchPercentage * 0.35 : avgSkill * 0.35;

  student.careerReadiness = Math.min(98, Math.round(avgSkill * 0.4 + student.cgpa * 3 + careerFactor * 0.6 + verifiedBonus));

  // 6. Recompute Interview Readiness from sessions
  const sessions = db.interview_sessions.filter((i) => i.studentId === studentId && i.overallScore > 0);
  if (sessions.length > 0) {
    const latest = sessions[sessions.length - 1];
    student.interviewReadiness = Math.round(latest.overallScore * 0.65 + avgSkill * 0.35);
  }

  student.confidenceIndex = Math.min(
    98,
    Math.round((student.careerReadiness + student.interviewReadiness + student.learningConsistency) / 3),
  );

  // 7. Early Signal Radar
  const signals: EarlySignal[] = [];
  if (student.attendanceRate < 75) {
    signals.push({
      id: `sig-${studentId}-att`,
      type: 'ATTENDANCE_DROP',
      severity: student.attendanceRate < 65 ? 'HIGH' : 'MEDIUM',
      factor: `Attendance ${student.attendanceRate}%`,
      reason: `Attendance dropped below the 75% threshold (${student.attendanceRate}%).`,
      recommendedIntervention: 'FACULTY_MENTORING',
      detectedAt: now,
    });
  }
  if (student.cgpa < 6.5) {
    signals.push({
      id: `sig-${studentId}-cgpa`,
      type: 'MARKS_DECLINE',
      severity: 'HIGH',
      factor: `CGPA ${student.cgpa.toFixed(2)}`,
      reason: `Academic average (${student.cgpa.toFixed(2)}) indicates heightened risk of course failure.`,
      recommendedIntervention: 'REVISION_SCHEDULE',
      detectedAt: now,
    });
  }
  const missedCount = studentAssignments.filter((a) => a.status === 'MISSED').length;
  if (missedCount >= 1 || student.assignmentCompletionRate < 70) {
    signals.push({
      id: `sig-${studentId}-asg`,
      type: 'MISSED_ASSIGNMENTS',
      severity: student.assignmentCompletionRate < 55 ? 'HIGH' : 'MEDIUM',
      factor: `Assignment Completion ${student.assignmentCompletionRate}%`,
      reason: `${missedCount} missed assignment(s); coursework completion below 70%.`,
      recommendedIntervention: 'ASSIGNMENT_RECOVERY',
      detectedAt: now,
    });
  }
  if (student.learningConsistency < 55) {
    signals.push({
      id: `sig-${studentId}-eng`,
      type: 'LOW_ENGAGEMENT',
      severity: 'MEDIUM',
      factor: `Learning Consistency ${student.learningConsistency}%`,
      reason: 'Study cadence and learning roadmap engagement have slowed.',
      recommendedIntervention: 'PEER_LEARNING',
      detectedAt: now,
    });
  }
  if (lp && lp.completionRate < 25 && lp.weeks.length > 0) {
    signals.push({
      id: `sig-${studentId}-lp`,
      type: 'UNFINISHED_LEARNING',
      severity: 'LOW',
      factor: `Roadmap Completion ${lp.completionRate}%`,
      reason: 'Active career roadmap has unfinished scheduled modules; Self-Healing reschedule recommended.',
      recommendedIntervention: 'REVISION_SCHEDULE',
      detectedAt: now,
    });
  }
  student.earlySignals = signals;

  // 8. Risk & Transparent Baseline Prediction
  const riskScore = Math.max(
    6,
    Math.min(
      96,
      Math.round(
        (10 - student.cgpa) * 9 +
          (100 - student.attendanceRate) * 0.62 +
          (100 - student.assignmentCompletionRate) * 0.42 -
          student.studyHoursPerWeek * 0.35,
      ),
    ),
  );
  const riskLevel: RiskLevel = riskScore >= 60 ? 'HIGH' : riskScore >= 36 ? 'MEDIUM' : 'LOW';
  student.riskScore = riskScore;
  student.riskLevel = riskLevel;
  student.updatedAt = now;

  const predictedCgpa = Number(
    Math.max(
      4.2,
      Math.min(
        9.9,
        student.cgpa * 0.62 +
          (student.attendanceRate / 100) * 1.7 +
          (student.assignmentCompletionRate / 100) * 1.25 +
          Math.min(24, student.studyHoursPerWeek) * 0.04,
      ),
    ).toFixed(2),
  );
  const passProbability = Math.max(35, Math.min(99, Math.round(100 - riskScore * 0.72)));

  const pred: PredictionResult = {
    id: `pred-${studentId}`,
    studentId,
    predictedCgpa,
    predictedPercentage: Math.round(predictedCgpa * 9.5),
    passProbability,
    riskLevel,
    trend:
      student.attendanceRate >= 82 && student.assignmentCompletionRate >= 82
        ? 'IMPROVING'
        : student.attendanceRate < 72 || student.cgpa < 6.4
          ? 'DECLINING'
          : 'STABLE',
    contributingFactors: [
      {
        factor: `Attendance Rate (${student.attendanceRate}%)`,
        impact: student.attendanceRate >= 80 ? 'Supports strong exam continuity' : 'Reduces projected term score',
        direction: student.attendanceRate >= 80 ? 'POSITIVE' : 'NEGATIVE',
      },
      {
        factor: `Assignment Completion (${student.assignmentCompletionRate}%)`,
        impact: student.assignmentCompletionRate >= 80 ? 'Reinforces continuous assessment' : 'Missed coursework penalty',
        direction: student.assignmentCompletionRate >= 80 ? 'POSITIVE' : 'NEGATIVE',
      },
      {
        factor: `Weekly Study Hours (${student.studyHoursPerWeek}h)`,
        impact: student.studyHoursPerWeek >= 14 ? 'Meets recommended mastery cadence' : 'Below 14h target cadence',
        direction: student.studyHoursPerWeek >= 14 ? 'POSITIVE' : 'NEGATIVE',
      },
    ],
    featureImportance: [
      { feature: 'Prior Academic CGPA', weight: 0.42, studentValue: Math.round(student.cgpa * 10) },
      { feature: 'Attendance Rate', weight: 0.24, studentValue: student.attendanceRate },
      { feature: 'Assignment Completion', weight: 0.2, studentValue: student.assignmentCompletionRate },
      { feature: 'Weekly Study Hours', weight: 0.14, studentValue: Math.min(100, student.studyHoursPerWeek * 4) },
    ],
    modelType: 'Transparent Weighted Academic Scoring Model (Baseline v1)',
    disclaimer:
      'Decision-support indicator computed from transparent academic weights. Not a calibrated clinical or trained ML guarantee.',
    explanation: `Baseline model combines CGPA (${student.cgpa}), attendance (${student.attendanceRate}%), assignments (${student.assignmentCompletionRate}%), and weekly study (${student.studyHoursPerWeek}h).`,
    updatedAt: now,
  };

  const predIdx = db.prediction_results.findIndex((p) => p.studentId === studentId);
  if (predIdx >= 0) {
    db.prediction_results[predIdx] = pred;
  } else {
    db.prediction_results.push(pred);
  }

  // 9. Append Digital Twin Event
  db.digital_twin_events.unshift({
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    studentId,
    sourceModule,
    eventType,
    summary,
    delta,
    timestamp: now,
  });

  // Keep event log bounded reasonably
  if (db.digital_twin_events.length > 500) {
    db.digital_twin_events = db.digital_twin_events.slice(0, 500);
  }

  // 10. Emit notification if high risk triggered
  if (riskLevel === 'HIGH' && (sourceModule === 'STUDENT_MANAGEMENT' || sourceModule === 'PERFORMANCE_PREDICTION')) {
    db.notifications.unshift({
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: student.assignedFacultyId,
      studentId,
      title: `Early Signal Radar: ${student.name}`,
      message: `${summary} Risk level is now HIGH (${riskScore}/100).`,
      severity: 'CRITICAL',
      read: false,
      module: sourceModule,
      createdAt: now,
    });
  }
}

export interface AnalyticsFilters {
  department?: string;
  courseId?: string;
  semester?: number;
}

export function computeInstitutionAnalytics(db: PlatformDatabase, filters: AnalyticsFilters = {}) {
  const students = db.student_profiles.filter((s) => {
    if (filters.department && filters.department !== 'ALL' && s.department !== filters.department) return false;
    if (filters.courseId && filters.courseId !== 'ALL' && s.courseId !== filters.courseId) return false;
    if (filters.semester && filters.semester > 0 && s.semester !== filters.semester) return false;
    return true;
  });

  const totalStudents = students.length;
  const avgCgpa = totalStudents ? Number((students.reduce((a, s) => a + s.cgpa, 0) / totalStudents).toFixed(2)) : 0;
  const avgAttendance = totalStudents
    ? Math.round(students.reduce((a, s) => a + s.attendanceRate, 0) / totalStudents)
    : 0;
  const atRiskStudents = students.filter((s) => s.riskLevel === 'HIGH' || s.riskLevel === 'MEDIUM');
  const highRiskCount = students.filter((s) => s.riskLevel === 'HIGH').length;

  const studentIds = new Set(students.map((s) => s.id));
  const interventions = db.interventions.filter((i) => studentIds.has(i.studentId));
  const completedInterventions = interventions.filter((i) => i.outcome !== 'PENDING');
  const improvedInterventions = interventions.filter((i) => i.outcome === 'IMPROVED');
  const interventionEffectiveness =
    completedInterventions.length > 0
      ? Math.round((improvedInterventions.length / completedInterventions.length) * 100)
      : 0;

  // Popular courses from actual student enrollments
  const courseCounts = db.courses.map((c) => ({
    course: c.code,
    title: c.title,
    enrolled: students.filter((s) => s.courseId === c.id).length,
    leads: db.admissions.filter((a) => a.preferredCourseId === c.id).length,
  }));

  // Semester performance trends from actual students
  const semMap = new Map<number, { count: number; cgpaSum: number; attSum: number }>();
  for (const s of students) {
    const cur = semMap.get(s.semester) ?? { count: 0, cgpaSum: 0, attSum: 0 };
    cur.count += 1;
    cur.cgpaSum += s.cgpa;
    cur.attSum += s.attendanceRate;
    semMap.set(s.semester, cur);
  }
  const performanceBySemester = Array.from(semMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([semester, v]) => ({
      semester: `Sem ${semester}`,
      avgCgpa: Number((v.cgpaSum / v.count).toFixed(2)),
      avgAttendance: Math.round(v.attSum / v.count),
      students: v.count,
    }));

  // Resume skill distribution
  const skillMap = new Map<string, { count: number; totalLevel: number }>();
  for (const s of students) {
    for (const sk of s.skills) {
      const cur = skillMap.get(sk.name) ?? { count: 0, totalLevel: 0 };
      cur.count += 1;
      cur.totalLevel += sk.verifiedLevel ?? sk.selfReportedLevel;
      skillMap.set(sk.name, cur);
    }
  }
  const skillDistribution = Array.from(skillMap.entries())
    .map(([skill, v]) => ({
      skill,
      students: v.count,
      avgProficiency: Math.round(v.totalLevel / v.count),
    }))
    .sort((a, b) => b.students - a.students)
    .slice(0, 8);

  // Career preferences
  const careerMap = new Map<string, number>();
  for (const s of students) {
    careerMap.set(s.careerGoals, (careerMap.get(s.careerGoals) ?? 0) + 1);
  }
  const careerPreferences = Array.from(careerMap.entries()).map(([goal, count]) => ({ goal, count }));

  // Learning completion & interview readiness
  const paths = db.learning_paths.filter((p) => studentIds.has(p.studentId));
  const avgLearningCompletion =
    paths.length > 0 ? Math.round(paths.reduce((a, p) => a + p.completionRate, 0) / paths.length) : 0;

  const interviewBands = [
    { band: '0-59%', count: students.filter((s) => s.interviewReadiness < 60).length },
    { band: '60-79%', count: students.filter((s) => s.interviewReadiness >= 60 && s.interviewReadiness < 80).length },
    { band: '80-100%', count: students.filter((s) => s.interviewReadiness >= 80).length },
  ];

  return {
    totalStudents,
    avgCgpa,
    avgAttendance,
    atRiskCount: atRiskStudents.length,
    highRiskCount,
    totalInterventions: interventions.length,
    interventionEffectiveness,
    avgLearningCompletion,
    courseCounts,
    performanceBySemester,
    skillDistribution,
    careerPreferences,
    interviewBands,
    riskDistribution: [
      { level: 'LOW', count: students.filter((s) => s.riskLevel === 'LOW').length },
      { level: 'MEDIUM', count: students.filter((s) => s.riskLevel === 'MEDIUM').length },
      { level: 'HIGH', count: highRiskCount },
    ],
  };
}

export function computeFairnessAndModelEvaluation(db: PlatformDatabase) {
  const students = db.student_profiles;
  const predictions = db.prediction_results;

  // Confusion matrix derived strictly from comparing baseline model risk prediction vs actual CGPA < 6.5 threshold across stored students
  let tp = 0; // predicted risk HIGH/MEDIUM & actual CGPA < 7.0
  let fp = 0; // predicted risk HIGH/MEDIUM & actual CGPA >= 7.0
  let tn = 0; // predicted risk LOW & actual CGPA >= 7.0
  let fn = 0; // predicted risk LOW & actual CGPA < 7.0

  const missingDataWarnings: string[] = [];

  for (const s of students) {
    const pred = predictions.find((p) => p.studentId === s.id);
    const predictedAtRisk = pred ? pred.riskLevel !== 'LOW' : s.riskLevel !== 'LOW';
    const actualNeedsSupport = s.cgpa < 7.0 || s.attendanceRate < 75;

    if (predictedAtRisk && actualNeedsSupport) tp += 1;
    else if (predictedAtRisk && !actualNeedsSupport) fp += 1;
    else if (!predictedAtRisk && !actualNeedsSupport) tn += 1;
    else fn += 1;

    const unverifiedSkills = s.skills.filter((sk) => sk.verifiedLevel === null).length;
    if (unverifiedSkills === s.skills.length && s.skills.length > 0) {
      missingDataWarnings.push(`${s.name} (${s.rollNumber}) has no practically verified skills yet.`);
    }
    if (!db.resume_analyses.some((r) => r.studentId === s.id)) {
      // keep concise summary rather than noisy list
    }
  }

  const total = tp + fp + tn + fn;
  const accuracy = total > 0 ? Number(((tp + tn) / total).toFixed(3)) : null;
  const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(3)) : null;
  const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(3)) : null;
  const f1 =
    precision !== null && recall !== null && precision + recall > 0
      ? Number(((2 * precision * recall) / (precision + recall)).toFixed(3))
      : null;

  const resumeMissingCount = students.filter((s) => !db.resume_analyses.some((r) => r.studentId === s.id)).length;
  if (resumeMissingCount > 0) {
    missingDataWarnings.unshift(`${resumeMissingCount} of ${students.length} students have not uploaded a resume for skill extraction.`);
  }

  // Group error parity (never penalize sensitive groups; evaluate only cohorts with n >= 3)
  const groupMap = new Map<string, { count: number; absErrors: number[]; highRiskCount: number }>();
  for (const s of students) {
    const group = s.demographicGroup || 'Unassigned';
    const pred = predictions.find((p) => p.studentId === s.id);
    const err = pred ? Math.abs(pred.predictedCgpa - s.cgpa) : 0;
    const cur = groupMap.get(group) ?? { count: 0, absErrors: [], highRiskCount: 0 };
    cur.count += 1;
    cur.absErrors.push(err);
    if ((pred?.riskLevel ?? s.riskLevel) === 'HIGH') cur.highRiskCount += 1;
    groupMap.set(group, cur);
  }

  const groupFairness = Array.from(groupMap.entries()).map(([group, data]) => ({
    group,
    sampleSize: data.count,
    sufficientSample: data.count >= 3,
    meanAbsoluteError: Number((data.absErrors.reduce((a, b) => a + b, 0) / Math.max(1, data.count)).toFixed(3)),
    highRiskRate: Math.round((data.highRiskCount / Math.max(1, data.count)) * 100),
    parityStatus:
      data.count < 3
        ? 'INSUFFICIENT_SAMPLE'
        : data.absErrors.reduce((a, b) => a + b, 0) / data.count > 0.85
          ? 'REVIEW_RECOMMENDED'
          : 'WITHIN_PARITY_BOUNDS',
  }));

  return {
    sampleSize: total,
    confusionMatrix: { tp, fp, tn, fn },
    metrics: { accuracy, precision, recall, f1 },
    note: 'Evaluation metrics are calculated live from currently stored student baseline records (transparent rule weights vs CGPA < 7.0 / Attendance < 75% support flag), not a held-out historical ML test set.',
    predictionDistribution: [
      { category: 'LOW_RISK', count: students.filter((s) => s.riskLevel === 'LOW').length },
      { category: 'MEDIUM_RISK', count: students.filter((s) => s.riskLevel === 'MEDIUM').length },
      { category: 'HIGH_RISK', count: students.filter((s) => s.riskLevel === 'HIGH').length },
    ],
    missingDataWarnings: missingDataWarnings.slice(0, 6),
    groupFairness,
    policyStatement:
      'Demographic cohort labels are excluded from all individual student risk and prediction formulas and used solely to audit aggregate group parity.',
  };
}
