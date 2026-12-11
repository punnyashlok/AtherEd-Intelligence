import { GoogleGenAI, Type } from '@google/genai';
import mammoth from 'mammoth';
import type {
  CareerRecommendation,
  Course,
  InstitutionalDocument,
  InterviewCategory,
  InterviewQuestionTurn,
  LearningPath,
  ResumeAnalysis,
  StudentProfile,
} from '../src/types/platform.ts';

const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeJsonParse<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw.trim()) as T;
  } catch {
    return fallback;
  }
}

export async function extractDocumentText(
  buffer: Buffer,
  mimeType: string,
  fileName: string,
): Promise<{ text: string; pdfBase64?: string }> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.docx') || mimeType.includes('wordprocessingml')) {
    const res = await mammoth.extractRawText({ buffer });
    return { text: res.value.trim() };
  }
  if (lower.endsWith('.pdf') || mimeType === 'application/pdf') {
    const pdfBase64 = buffer.toString('base64');
    // Deterministic lightweight printable ASCII text extraction for offline fallback
    const latin = buffer.toString('latin1');
    const matches = latin.match(/\(([^()]{3,120})\)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/\\[nrt]/g, ' '))
      .filter((s) => /[a-zA-Z]{2,}/.test(s))
      .join(' ');
    return {
      text: cleaned.length > 40 ? cleaned : `Uploaded PDF document: ${fileName} (${Math.round(buffer.length / 1024)} KB)`,
      pdfBase64,
    };
  }
  return { text: buffer.toString('utf8').trim() };
}

// ============================================================================
// 1. ADMISSION ASSISTANT & PARENT EXPLAINER
// ============================================================================

export async function answerAdmissionQuestion(
  question: string,
  language: 'en' | 'hi',
  docs: InstitutionalDocument[],
  courses: Course[],
  aiConsent = true,
): Promise<{
  answer: string;
  verifiedSources: string[];
  unavailableNotice?: string;
  suggestHumanHandoff: boolean;
  aiGenerated: boolean;
  modelLabel: string;
}> {
  const qLower = question.toLowerCase();
  const tokens = qLower.split(/\s+/).filter((w) => w.length > 2);

  // Simple retrieval scoring over institutional docs + courses
  const scoredDocs = docs
    .map((d) => {
      const hay = `${d.title} ${d.category} ${d.content}`.toLowerCase();
      const score = tokens.reduce((acc, t) => acc + (hay.includes(t) ? 1 : 0), 0);
      return { doc: d, score };
    })
    .sort((a, b) => b.score - a.score);

  const matchedDocs = scoredDocs.filter((x) => x.score > 0).slice(0, 3).map((x) => x.doc);
  const contextDocs = matchedDocs.length > 0 ? matchedDocs : docs.slice(0, 2);

  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const prompt = `You are the AetherEd Institutional Admission Assistant.
Respond in ${language === 'hi' ? 'Hindi (Devanagari script, clear and respectful)' : 'English'}.
STRICT GROUNDING RULES:
- Use ONLY the provided Verified Institutional Documents and Course Catalog below.
- Clearly distinguish verified institutional facts from information that is not available in the documents.
- If the user asks something outside these documents (like undocumented placement guarantees, unreleased scholarship changes, or personal fee waivers), state clearly in unavailableNotice that official verification is not in the uploaded documents and recommend human counselor handoff.

Verified Institutional Documents:
${docs.map((d) => `[${d.title} | ${d.category}]: ${d.content}`).join('\n')}

Verified Course Catalog:
${courses
  .map(
    (c) =>
      `${c.code} - ${c.title}: Tuition $${c.tuitionPerSemester}/sem, Hostel $${c.hostelFeePerSemester}/sem, Eligibility: ${c.eligibility}, Scholarship: ${c.scholarshipAvailable}, Deadline: ${c.admissionDeadline}`,
  )
  .join('\n')}

User Question: ${question}`;

      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              verifiedSources: { type: Type.ARRAY, items: { type: Type.STRING } },
              unavailableNotice: { type: Type.STRING },
              suggestHumanHandoff: { type: Type.BOOLEAN },
            },
            required: ['answer', 'verifiedSources', 'suggestHumanHandoff'],
          },
        },
      });
      const parsed = safeJsonParse<{
        answer: string;
        verifiedSources: string[];
        unavailableNotice?: string;
        suggestHumanHandoff: boolean;
      }>(res.text, {
        answer: '',
        verifiedSources: [],
        suggestHumanHandoff: false,
      });
      if (parsed.answer) {
        return {
          ...parsed,
          aiGenerated: true,
          modelLabel: `Gemini (${MODEL_NAME})`,
        };
      }
    } catch (err) {
      console.error('Gemini admission error, falling back:', err);
    }
  }

  // Deterministic Retrieval Fallback
  const courseSnippets = courses
    .filter((c) => tokens.some((t) => `${c.title} ${c.code} ${c.eligibility} ${c.scholarshipAvailable}`.toLowerCase().includes(t)))
    .slice(0, 2);

  if (matchedDocs.length === 0 && courseSnippets.length === 0) {
    return {
      answer:
        language === 'hi'
          ? 'आपके प्रश्न की सटीक जानकारी अपलोड किए गए आधिकारिक दस्तावेज़ों में नहीं मिली। कृपया सटीक विवरण के लिए हमारे एडमिशन काउंसलर से जुड़ें।'
          : 'The specific details requested are not explicitly verified in the currently uploaded institutional documents. Please request a human counselor handoff for official confirmation.',
      verifiedSources: [],
      unavailableNotice: 'No direct match found in uploaded institutional PDFs/FAQs.',
      suggestHumanHandoff: true,
      aiGenerated: false,
      modelLabel: 'Deterministic Document Retrieval Fallback',
    };
  }

  const lines: string[] = [];
  for (const d of contextDocs) {
    lines.push(`${d.title}: ${d.content}`);
  }
  for (const c of courseSnippets) {
    lines.push(`${c.title} (${c.code}): Tuition $${c.tuitionPerSemester}/semester · Eligibility: ${c.eligibility} · Deadline: ${c.admissionDeadline}.`);
  }

  return {
    answer:
      language === 'hi'
        ? `सत्यापित संस्थान दस्तावेज़ों के आधार पर:\n${lines.join('\n\n')}`
        : `Based on verified institutional documents:\n${lines.join('\n\n')}`,
    verifiedSources: [...contextDocs.map((d) => d.title), ...courseSnippets.map((c) => c.code)],
    suggestHumanHandoff: qLower.includes('waiver') || qLower.includes('counsel') || qLower.includes('human'),
    aiGenerated: false,
    modelLabel: 'Deterministic Document Retrieval Fallback',
  };
}

export async function generateParentExplainer(
  course: Course,
  studentBudget: number,
  language: 'en' | 'hi',
  aiConsent = true,
): Promise<{
  summary: string;
  investmentBreakdown: string;
  careerOutlook: string;
  developmentSupport: string;
  risksToWatch: string;
  aiGenerated: boolean;
  modelLabel: string;
}> {
  const totalSemFee = course.tuitionPerSemester + (course.hostelAvailable ? course.hostelFeePerSemester : 0);
  const totalProgramTuition = course.tuitionPerSemester * course.durationSemesters;

  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a warm, jargon-free Parent-Mode explanation in ${language === 'hi' ? 'Hindi' : 'English'} for ${course.title}.
Tuition/sem: $${course.tuitionPerSemester}, Hostel/sem: $${course.hostelFeePerSemester}, Duration: ${course.durationSemesters} semesters, Family Budget Ceiling/sem: $${studentBudget}.
Scholarship: ${course.scholarshipAvailable}. Career pathways: ${course.careerPathways.join(', ')}. Challenges: ${course.academicChallenges.join('; ')}.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              investmentBreakdown: { type: Type.STRING },
              careerOutlook: { type: Type.STRING },
              developmentSupport: { type: Type.STRING },
              risksToWatch: { type: Type.STRING },
            },
            required: ['summary', 'investmentBreakdown', 'careerOutlook', 'developmentSupport', 'risksToWatch'],
          },
        },
      });
      const parsed = safeJsonParse<{
        summary: string;
        investmentBreakdown: string;
        careerOutlook: string;
        developmentSupport: string;
        risksToWatch: string;
      }>(res.text, {
        summary: '',
        investmentBreakdown: '',
        careerOutlook: '',
        developmentSupport: '',
        risksToWatch: '',
      });
      if (parsed.summary) {
        return { ...parsed, aiGenerated: true, modelLabel: `Gemini (${MODEL_NAME})` };
      }
    } catch (err) {
      console.error('Gemini parent explainer error:', err);
    }
  }

  return {
    summary:
      language === 'hi'
        ? `${course.title} एक ${course.durationSemesters}-सेमेस्टर कार्यक्रम है जो व्यावहारिक कौशल और स्पष्ट करियर मार्ग प्रदान करता है।`
        : `${course.title} is a ${course.durationSemesters}-semester degree combining structured academic foundations with continuous skill verification and faculty mentorship.`,
    investmentBreakdown: `Tuition is $${course.tuitionPerSemester}/semester ($${totalProgramTuition.toLocaleString()} total tuition across ${course.durationSemesters} semesters). Optional residence & dining is $${course.hostelFeePerSemester}/semester (combined $${totalSemFee}/semester vs your $${studentBudget} budget target). ${course.scholarshipAvailable}.`,
    careerOutlook: `Graduates typically build readiness toward ${course.careerPathways.join(', ')} through verified lab projects and interview preparation.`,
    developmentSupport: `Every student has a live Digital Twin monitored by assigned faculty mentors with Early Signal alerts if attendance or coursework dips.`,
    risksToWatch: `Key academic transition areas: ${course.academicChallenges.join('; ')}. Early study routines mitigate these smoothly.`,
    aiGenerated: false,
    modelLabel: 'Deterministic Financial & Outcome Calculator',
  };
}

// ============================================================================
// 2. RESUME ANALYZER, VERIFIER & TIME-TRAVEL
// ============================================================================

const KNOWN_SKILLS = [
  'Python',
  'TypeScript',
  'JavaScript',
  'React',
  'SQL',
  'PostgreSQL',
  'PyTorch',
  'TensorFlow',
  'Docker',
  'FastAPI',
  'Node.js',
  'Express',
  'Git',
  'Linux',
  'Cloud IAM',
  'Kubernetes',
  'Data Structures',
  'Algorithms',
  'Machine Learning',
  'System Design',
  'Econometrics',
  'Risk Modeling',
  'Cryptography',
  'Pytest',
  'CI/CD',
];

export async function analyzeResumeDocument(params: {
  rawText: string;
  pdfBase64?: string;
  mimeType?: string;
  fileName: string;
  targetJobDescription?: string;
  student: StudentProfile;
  aiConsent: boolean;
}): Promise<Omit<ResumeAnalysis, 'id' | 'studentId' | 'uploadedAt'>> {
  const { rawText, pdfBase64, mimeType, fileName, targetJobDescription, student, aiConsent } = params;
  const ai = aiConsent ? getGeminiClient() : null;

  if (ai) {
    try {
      const promptText = `Analyze this student resume for ${student.name} (Course: ${student.courseName}, Goal: ${student.careerGoals}).
${targetJobDescription ? `Target Job Description:\n${targetJobDescription}\n` : ''}
Extract structured sections, evaluate each section (0-100), identify weak bullets with improved rewrites, grammar tips, JD match score & missing keywords, an improved Markdown resume, and a clearly labeled "projectedFutureResume" (Resume Time-Travel showing future goal milestones after completing a 6-week roadmap—explicitly mark disclaimer that these are projected future goals, not current qualifications).`;

      const contents =
        pdfBase64 && mimeType === 'application/pdf'
          ? {
              parts: [
                { inlineData: { mimeType: 'application/pdf', data: pdfBase64 } },
                { text: promptText },
              ],
            }
          : `${promptText}\n\nResume Content:\n${rawText.slice(0, 14000)}`;

      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              extractedTextSummary: { type: Type.STRING },
              extracted: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  contact: { type: Type.STRING },
                  education: { type: Type.ARRAY, items: { type: Type.STRING } },
                  skills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  experience: { type: Type.ARRAY, items: { type: Type.STRING } },
                  projects: { type: Type.ARRAY, items: { type: Type.STRING } },
                  certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
                  achievements: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['name', 'contact', 'education', 'skills', 'experience', 'projects', 'certifications', 'achievements'],
              },
              overallScore: { type: Type.INTEGER },
              sectionEvaluations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    section: { type: Type.STRING },
                    score: { type: Type.INTEGER },
                    feedback: { type: Type.STRING },
                  },
                  required: ['section', 'score', 'feedback'],
                },
              },
              weakBullets: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    improved: { type: Type.STRING },
                  },
                  required: ['original', 'issue', 'improved'],
                },
              },
              grammarSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              strongerRewrites: { type: Type.ARRAY, items: { type: Type.STRING } },
              jdMatchScore: { type: Type.INTEGER },
              missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvedResumeMarkdown: { type: Type.STRING },
              projectedFutureResume: {
                type: Type.OBJECT,
                properties: {
                  targetTimeline: { type: Type.STRING },
                  disclaimer: { type: Type.STRING },
                  projectedHeadline: { type: Type.STRING },
                  projectedSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                  projectedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
                  projectedAchievements: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['targetTimeline', 'disclaimer', 'projectedHeadline', 'projectedSkills', 'projectedProjects', 'projectedAchievements'],
              },
            },
            required: [
              'extracted',
              'overallScore',
              'sectionEvaluations',
              'weakBullets',
              'grammarSuggestions',
              'strongerRewrites',
              'missingKeywords',
              'improvedResumeMarkdown',
              'projectedFutureResume',
            ],
          },
        },
      });

      const parsed = safeJsonParse<Record<string, any> | null>(res.text, null);
      if (parsed && parsed.extracted) {
        return {
          fileName,
          rawText: parsed.extractedTextSummary || rawText,
          extracted: parsed.extracted,
          overallScore: Math.max(20, Math.min(98, Number(parsed.overallScore) || 74)),
          sectionEvaluations: parsed.sectionEvaluations || [],
          weakBullets: parsed.weakBullets || [],
          grammarSuggestions: parsed.grammarSuggestions || [],
          strongerRewrites: parsed.strongerRewrites || [],
          targetJobDescription,
          jdMatchScore: targetJobDescription ? Math.max(15, Math.min(99, Number(parsed.jdMatchScore) || 70)) : undefined,
          missingKeywords: parsed.missingKeywords || [],
          improvedResumeMarkdown: parsed.improvedResumeMarkdown || rawText,
          projectedFutureResume: {
            ...parsed.projectedFutureResume,
            disclaimer:
              'PROJECTED FUTURE GOAL — Not an existing qualification; represents target milestones after completing your learning roadmap.',
          },
          aiGenerated: true,
          modelLabel: `Gemini (${MODEL_NAME})`,
        };
      }
    } catch (err) {
      console.error('Gemini resume analysis error, falling back:', err);
    }
  }

  // Deterministic Keyword & Structural Fallback
  const lower = rawText.toLowerCase();
  const detectedSkills = KNOWN_SKILLS.filter((s) => lower.includes(s.toLowerCase()));
  const finalSkills = detectedSkills.length > 0 ? detectedSkills : student.skills.map((s) => s.name);
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const projectLines = lines.filter((l) => /project|built|developed|app|pipeline|system/i.test(l)).slice(0, 4);
  const weakLines = lines.filter((l) => /worked on|helped with|responsible for|did|made/i.test(l)).slice(0, 3);

  const jdTokens = targetJobDescription
    ? KNOWN_SKILLS.filter((s) => targetJobDescription.toLowerCase().includes(s.toLowerCase()))
    : ['Pytest', 'Docker', 'CI/CD', 'System Design'];
  const missingKeywords = jdTokens.filter((k) => !finalSkills.some((f) => f.toLowerCase() === k.toLowerCase()));
  const jdMatchScore = targetJobDescription
    ? Math.max(35, Math.min(95, Math.round(((jdTokens.length - missingKeywords.length) / Math.max(1, jdTokens.length)) * 100)))
    : undefined;

  const overallScore = Math.min(88, Math.max(48, 46 + finalSkills.length * 4 + (projectLines.length > 0 ? 12 : 0)));

  return {
    fileName,
    rawText,
    extracted: {
      name: lines[0]?.slice(0, 60) || student.name,
      contact: student.email,
      education: [`${student.courseName} — Semester ${student.semester} (CGPA ${student.cgpa})`],
      skills: finalSkills,
      experience: lines.filter((l) => /intern|assistant|engineer|analyst/i.test(l)).slice(0, 3),
      projects: projectLines.length > 0 ? projectLines : ['Academic Capstone Project (details pending quantification)'],
      certifications: lines.filter((l) => /certif|aws|google|azure/i.test(l)).slice(0, 3),
      achievements: lines.filter((l) => /award|hackathon|rank|top|merit/i.test(l)).slice(0, 3),
    },
    overallScore,
    sectionEvaluations: [
      {
        section: 'Technical Skills',
        score: Math.min(90, 50 + finalSkills.length * 5),
        feedback: `Detected ${finalSkills.length} technical skills. Verify self-reported skills using the practical challenge below.`,
      },
      {
        section: 'Projects & Impact',
        score: projectLines.length >= 2 ? 72 : 55,
        feedback: 'Add latency, accuracy, or user-impact numbers to every project bullet.',
      },
      {
        section: 'Clarity & Action Verbs',
        score: weakLines.length === 0 ? 78 : 62,
        feedback: weakLines.length > 0 ? 'Replace passive phrases ("Worked on", "Responsible for") with active engineering verbs.' : 'Concise phrasing detected.',
      },
    ],
    weakBullets:
      weakLines.length > 0
        ? weakLines.map((w) => ({
            original: w,
            issue: 'Uses passive phrasing without measurable outcome or technical scale.',
            improved: `Engineered & validated ${w.replace(/^(worked on|helped with|responsible for)\s*/i, '')} with automated testing and reproducible metrics.`,
          }))
        : [
            {
              original: projectLines[0] || 'Completed coursework project in software systems.',
              issue: 'Lacks quantifiable performance or reliability metric.',
              improved: 'Architected modular system pipeline achieving 99% validation pass rate across automated test cases.',
            },
          ],
    grammarSuggestions: [
      'Lead every experience bullet with a past-tense action verb (Engineered, Designed, Automated, Evaluated).',
      'Quantify scope using dataset size, latency ms, or test coverage percentage.',
    ],
    strongerRewrites: [
      `Applied ${finalSkills.slice(0, 3).join(', ')} to deliver validated coursework systems targeting ${student.careerGoals}.`,
    ],
    targetJobDescription,
    jdMatchScore,
    missingKeywords: missingKeywords.length > 0 ? missingKeywords : ['CI/CD', 'Automated Testing'],
    improvedResumeMarkdown: `# ${student.name}\n${student.email} | ${student.courseName}\n\n## Core Technical Skills\n${finalSkills.join(' · ')}\n\n## Selected Projects\n${(projectLines.length ? projectLines : ['Academic Capstone System']).map((p) => `- ${p} (quantify outcome & test coverage)`).join('\n')}`,
    projectedFutureResume: {
      targetTimeline: 'After 6-Week Personalized Learning Path',
      disclaimer:
        'PROJECTED FUTURE GOAL — Not an existing qualification; represents target milestones upon completing your learning roadmap.',
      projectedHeadline: `${student.careerGoals} | ${[...finalSkills.slice(0, 3), ...missingKeywords.slice(0, 2)].join(' · ')}`,
      projectedSkills: Array.from(new Set([...finalSkills, ...missingKeywords])).slice(0, 8),
      projectedProjects: [
        `End-to-End ${student.careerGoals} Capstone featuring ${missingKeywords[0] || 'Automated Evaluation'} and CI regression checks`,
        'Production-Ready Benchmark Pipeline with documented architecture trade-offs',
      ],
      projectedAchievements: ['Practically Verified Core Technical Skills (>= 80%)', 'Completed Mock Technical & STAR Interview Track'],
    },
    aiGenerated: false,
    modelLabel: 'Deterministic Keyword & Structure Fallback Engine',
  };
}

export async function generateSkillChallenge(
  skillName: string,
  student: StudentProfile,
  aiConsent: boolean,
): Promise<{ challengePrompt: string; expectedRubric: string; aiGenerated: boolean }> {
  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a concise 5-minute practical verification challenge (coding snippet or architectural/analytical question) to test whether ${student.name} genuinely knows "${skillName}" beyond listing it on a resume.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              challengePrompt: { type: Type.STRING },
              expectedRubric: { type: Type.STRING },
            },
            required: ['challengePrompt', 'expectedRubric'],
          },
        },
      });
      const parsed = safeJsonParse<{ challengePrompt: string; expectedRubric: string }>(res.text, {
        challengePrompt: '',
        expectedRubric: '',
      });
      if (parsed.challengePrompt) {
        return { ...parsed, aiGenerated: true };
      }
    } catch (err) {
      console.error('Gemini skill challenge error:', err);
    }
  }

  return {
    challengePrompt: `Practical Verification for ${skillName}: Explain (with a short concrete code/query snippet or step-by-step architecture) how you handle edge cases, validation, and performance bottlenecks when using ${skillName} in a real project.`,
    expectedRubric: `Demonstrates concrete ${skillName} syntax/concepts, explicit edge-case handling, and clear reasoning rather than vague buzzwords.`,
    aiGenerated: false,
  };
}

export async function evaluateSkillChallenge(
  skillName: string,
  challengePrompt: string,
  expectedRubric: string,
  studentAnswer: string,
  aiConsent: boolean,
): Promise<{ evaluatedScore: number; verifiedLevel: number; feedback: string; aiGenerated: boolean }> {
  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Evaluate this student's practical answer for skill "${skillName}".
Challenge: ${challengePrompt}
Rubric: ${expectedRubric}
Student Answer: ${studentAnswer}
Assign an honest score 0-100 (provisional verified level) and specific technical feedback.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              evaluatedScore: { type: Type.INTEGER },
              feedback: { type: Type.STRING },
            },
            required: ['evaluatedScore', 'feedback'],
          },
        },
      });
      const parsed = safeJsonParse<{ evaluatedScore: number; feedback: string }>(res.text, {
        evaluatedScore: 0,
        feedback: '',
      });
      if (parsed.feedback) {
        const score = Math.max(15, Math.min(96, parsed.evaluatedScore));
        return { evaluatedScore: score, verifiedLevel: score, feedback: parsed.feedback, aiGenerated: true };
      }
    } catch (err) {
      console.error('Gemini skill evaluation error:', err);
    }
  }

  // Deterministic rubric heuristic
  const words = studentAnswer.trim().split(/\s+/).length;
  const hasCodeOrTechnical = /def |function |select |const |if |return |index|error|edge|test|schema|o\(/i.test(studentAnswer);
  const score = Math.min(88, Math.max(28, 30 + Math.min(35, words * 0.9) + (hasCodeOrTechnical ? 22 : 0)));
  return {
    evaluatedScore: Math.round(score),
    verifiedLevel: Math.round(score),
    feedback: hasCodeOrTechnical
      ? `Deterministic Fallback Evaluation: Concrete technical constructs detected (${words} words). Provisional verified level set to ${Math.round(score)}%.`
      : `Deterministic Fallback Evaluation: Answer is brief or lacks concrete ${skillName} syntax/edge-case specifics (${words} words).`,
    aiGenerated: false,
  };
}

// ============================================================================
// 3. CAREER RECOMMENDATION ENGINE + HIDDEN-FIT + STRESS-TEST
// ============================================================================

export async function generateCareerRecommendationsForStudent(
  student: StudentProfile,
  aiConsent: boolean,
): Promise<Omit<CareerRecommendation, 'id' | 'studentId' | 'updatedAt'>[]> {
  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const prompt = `Using this Student Digital Twin, generate 4 ranked career recommendations:
- 2 CORE matches aligned with their trajectory
- 2 HIDDEN_FIT matches (non-obvious, interdisciplinary careers combining their unique interests & skills—DO NOT limit to generic Software Developer / Data Scientist / Web Developer).
For each, include a transparent Career Stress-Test evaluating AI automation exposure, skill obsolescence risk, market uncertainty, adaptability requirement, and a resilienceScore (0-100). Never invent live salary numbers or live job market statistics.

Digital Twin:
Name: ${student.name}, Course: ${student.courseName}, CGPA: ${student.cgpa}, Attendance: ${student.attendanceRate}%
Interests: ${student.careerInterests.join(', ')}
Goal: ${student.careerGoals}
Skills: ${student.skills.map((s) => `${s.name} (self ${s.selfReportedLevel}%, verified ${s.verifiedLevel ?? 'unverified'})`).join('; ')}`;

      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                roleTitle: { type: Type.STRING },
                category: { type: Type.STRING },
                matchPercentage: { type: Type.INTEGER },
                explanation: { type: Type.STRING },
                requiredCompetencies: { type: Type.ARRAY, items: { type: Type.STRING } },
                missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
                recommendedProjects: { type: Type.ARRAY, items: { type: Type.STRING } },
                learningRoadmap: { type: Type.ARRAY, items: { type: Type.STRING } },
                stressTest: {
                  type: Type.OBJECT,
                  properties: {
                    aiAutomationExposure: { type: Type.STRING },
                    skillObsolescenceRisk: { type: Type.STRING },
                    marketUncertainty: { type: Type.STRING },
                    adaptabilityRequirement: { type: Type.STRING },
                    resilienceScore: { type: Type.INTEGER },
                    resilienceLabel: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                  },
                  required: [
                    'aiAutomationExposure',
                    'skillObsolescenceRisk',
                    'marketUncertainty',
                    'adaptabilityRequirement',
                    'resilienceScore',
                    'resilienceLabel',
                    'explanation',
                  ],
                },
              },
              required: [
                'roleTitle',
                'category',
                'matchPercentage',
                'explanation',
                'requiredCompetencies',
                'missingSkills',
                'recommendedProjects',
                'learningRoadmap',
                'stressTest',
              ],
            },
          },
        },
      });
      const parsed = safeJsonParse<any[]>(res.text, []);
      if (parsed.length >= 2) {
        return parsed.map((c) => ({
          roleTitle: c.roleTitle,
          category: c.category === 'HIDDEN_FIT' ? 'HIDDEN_FIT' : 'CORE',
          matchPercentage: Math.max(45, Math.min(97, Number(c.matchPercentage) || 75)),
          explanation: c.explanation,
          requiredCompetencies: c.requiredCompetencies || [],
          missingSkills: c.missingSkills || [],
          recommendedProjects: c.recommendedProjects || [],
          learningRoadmap: c.learningRoadmap || [],
          stressTest: {
            aiAutomationExposure: (['LOW', 'MODERATE', 'HIGH'].includes(c.stressTest?.aiAutomationExposure)
              ? c.stressTest.aiAutomationExposure
              : 'MODERATE') as 'LOW' | 'MODERATE' | 'HIGH',
            skillObsolescenceRisk: (['LOW', 'MODERATE', 'HIGH'].includes(c.stressTest?.skillObsolescenceRisk)
              ? c.stressTest.skillObsolescenceRisk
              : 'MODERATE') as 'LOW' | 'MODERATE' | 'HIGH',
            marketUncertainty: (['LOW', 'MODERATE', 'HIGH'].includes(c.stressTest?.marketUncertainty)
              ? c.stressTest.marketUncertainty
              : 'MODERATE') as 'LOW' | 'MODERATE' | 'HIGH',
            adaptabilityRequirement: (['MODERATE', 'HIGH', 'VERY_HIGH'].includes(c.stressTest?.adaptabilityRequirement)
              ? c.stressTest.adaptabilityRequirement
              : 'HIGH') as 'MODERATE' | 'HIGH' | 'VERY_HIGH',
            resilienceScore: Math.max(40, Math.min(96, Number(c.stressTest?.resilienceScore) || 80)),
            resilienceLabel: c.stressTest?.resilienceLabel || 'Resilient Trajectory',
            explanation: c.stressTest?.explanation || '',
            dataSourceNote: 'Qualitative AI resilience rubric grounded in curriculum taxonomy (no live job-market API connected).',
          },
          aiGenerated: true,
        }));
      }
    } catch (err) {
      console.error('Gemini career recommendation error:', err);
    }
  }

  // Deterministic Skill & Interest Graph Fallback
  const skillNames = new Set(student.skills.map((s) => s.name.toLowerCase()));
  const avgSkill = Math.round(
    student.skills.reduce((a, s) => a + (s.verifiedLevel ?? s.selfReportedLevel * 0.8), 0) / Math.max(1, student.skills.length),
  );

  return [
    {
      roleTitle: student.careerGoals || 'Applied Systems & Reliability Specialist',
      category: 'CORE',
      matchPercentage: Math.min(93, Math.max(62, Math.round(avgSkill * 0.7 + student.cgpa * 2.5))),
      explanation: `Matches your academic focus in ${student.courseName} and verified competency baseline (${avgSkill}% average).`,
      requiredCompetencies: ['Python', 'SQL', 'Automated Testing', 'System Architecture'],
      missingSkills: ['Automated Regression Suites', 'Production Observability'].filter((m) => !skillNames.has(m.toLowerCase())),
      recommendedProjects: ['Fault-Tolerant Evaluation Pipeline with Automated Unit & Integration Gates'],
      learningRoadmap: ['Core Reliability Engineering', 'Observability & Metrics', 'Capstone Verification'],
      stressTest: {
        aiAutomationExposure: 'LOW',
        skillObsolescenceRisk: 'LOW',
        marketUncertainty: 'MODERATE',
        adaptabilityRequirement: 'HIGH',
        resilienceScore: 84,
        resilienceLabel: 'High Future Resilience',
        explanation: 'Verification, reliability engineering, and architectural judgment remain human-critical even with code-assist tools.',
        dataSourceNote: 'Sample institutional taxonomy rubric (deterministic fallback engine).',
      },
      aiGenerated: false,
    },
    {
      roleTitle: `${student.careerInterests[0] || 'Civic'} Decision Intelligence Analyst`,
      category: 'HIDDEN_FIT',
      matchPercentage: Math.min(90, Math.max(58, Math.round(avgSkill * 0.65 + 22))),
      explanation: `Hidden-Fit opportunity pairing ${student.careerInterests.join(' + ') || 'analytical problem-solving'} with structured data engineering.`,
      requiredCompetencies: ['SQL Analytics', 'Causal Reasoning', 'Domain Storytelling', 'Data Quality'],
      missingSkills: ['Causal Impact Analysis', 'Stakeholder Decision Briefs'],
      recommendedProjects: ['Interactive Counterfactual Policy & Outcome Simulator'],
      learningRoadmap: ['Statistical Causal Inference', 'Domain KPI Modeling', 'Executive Visualization'],
      stressTest: {
        aiAutomationExposure: 'LOW',
        skillObsolescenceRisk: 'LOW',
        marketUncertainty: 'LOW',
        adaptabilityRequirement: 'HIGH',
        resilienceScore: 87,
        resilienceLabel: 'High Future Resilience',
        explanation: 'Cross-disciplinary domain translation and ethical decision framing are durable against commodity automation.',
        dataSourceNote: 'Sample institutional taxonomy rubric (deterministic fallback engine).',
      },
      aiGenerated: false,
    },
    {
      roleTitle: 'AI Governance & Model Audit Technologist',
      category: 'HIDDEN_FIT',
      matchPercentage: Math.min(88, Math.max(55, Math.round(avgSkill * 0.6 + student.cgpa * 2.2))),
      explanation: 'Interdisciplinary bridge between technical implementation, fairness auditing, and regulatory compliance.',
      requiredCompetencies: ['Bias & Parity Metrics', 'Python Auditing', 'Documentation Rigor', 'Risk Frameworks'],
      missingSkills: ['Model Fairness Auditing', 'Red-Team Evaluation Design'],
      recommendedProjects: ['Automated Cohort Parity & Drift Auditing Toolkit'],
      learningRoadmap: ['Fairness & Explainability Metrics', 'Adversarial Testing Protocols'],
      stressTest: {
        aiAutomationExposure: 'LOW',
        skillObsolescenceRisk: 'LOW',
        marketUncertainty: 'LOW',
        adaptabilityRequirement: 'VERY_HIGH',
        resilienceScore: 89,
        resilienceLabel: 'Very High Future Resilience',
        explanation: 'Regulatory demand for transparent auditing of automated systems creates sustained need for bilingual technical auditors.',
        dataSourceNote: 'Sample institutional taxonomy rubric (deterministic fallback engine).',
      },
      aiGenerated: false,
    },
  ];
}

// ============================================================================
// 4. PERSONALIZED LEARNING PATH GENERATOR & SELF-HEALING
// ============================================================================

export async function generateLearningRoadmap(params: {
  student: StudentProfile;
  targetCareer: string;
  missingSkills: string[];
  weeklyHours: number;
  pace: 'INTENSIVE' | 'BALANCED' | 'FLEXIBLE';
  aiConsent: boolean;
}): Promise<Omit<LearningPath, 'id' | 'studentId' | 'updatedAt'>> {
  const { student, targetCareer, missingSkills, weeklyHours, pace, aiConsent } = params;
  const focusSkills = missingSkills.length > 0 ? missingSkills : ['Python Testing', 'System Design', 'SQL Optimization'];

  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const prompt = `Generate a 2-week adaptive learning roadmap for ${student.name} targeting "${targetCareer}".
Current CGPA: ${student.cgpa}, Attendance: ${student.attendanceRate}%, Weekly Study Budget: ${weeklyHours} hours, Pace: ${pace}.
Priority Missing Skills: ${focusSkills.join(', ')}.
Each week must include 3 concrete daily-block activities with subtopics, a resourceTitle, resourceType (ARTICLE|VIDEO|LAB|PROJECT|QUIZ), estimatedHours summing near ${weeklyHours}, and a 3-option multiple-choice quizQuestion on the first activity of each week.`;

      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              milestones: { type: Type.ARRAY, items: { type: Type.STRING } },
              weeks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weekNumber: { type: Type.INTEGER },
                    focusTopic: { type: Type.STRING },
                    milestone: { type: Type.STRING },
                    practicalProject: { type: Type.STRING },
                    activities: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          day: { type: Type.STRING },
                          title: { type: Type.STRING },
                          topic: { type: Type.STRING },
                          subtopics: { type: Type.ARRAY, items: { type: Type.STRING } },
                          resourceTitle: { type: Type.STRING },
                          resourceType: { type: Type.STRING },
                          estimatedHours: { type: Type.NUMBER },
                          quizPrompt: { type: Type.STRING },
                          quizOptions: { type: Type.ARRAY, items: { type: Type.STRING } },
                          quizCorrectIndex: { type: Type.INTEGER },
                        },
                        required: ['day', 'title', 'topic', 'subtopics', 'resourceTitle', 'resourceType', 'estimatedHours'],
                      },
                    },
                  },
                  required: ['weekNumber', 'focusTopic', 'milestone', 'practicalProject', 'activities'],
                },
              },
            },
            required: ['milestones', 'weeks'],
          },
        },
      });
      const parsed = safeJsonParse<any>(res.text, null);
      if (parsed?.weeks?.length) {
        return {
          targetCareer,
          weeklyHours,
          pace,
          streakDays: 1,
          completionRate: 0,
          milestones: parsed.milestones || [],
          weeks: parsed.weeks.map((w: any, wi: number) => ({
            weekNumber: w.weekNumber || wi + 1,
            focusTopic: w.focusTopic,
            milestone: w.milestone,
            practicalProject: w.practicalProject,
            activities: (w.activities || []).map((a: any, aiIdx: number) => ({
              id: `act-${Date.now()}-${wi}-${aiIdx}`,
              day: a.day,
              title: a.title,
              topic: a.topic,
              subtopics: a.subtopics || [],
              resourceTitle: a.resourceTitle,
              resourceType: (['ARTICLE', 'VIDEO', 'LAB', 'PROJECT', 'QUIZ'].includes(a.resourceType)
                ? a.resourceType
                : 'LAB') as 'ARTICLE' | 'VIDEO' | 'LAB' | 'PROJECT' | 'QUIZ',
              estimatedHours: Number(a.estimatedHours) || 2,
              completed: false,
              quizQuestion:
                a.quizPrompt && Array.isArray(a.quizOptions) && a.quizOptions.length >= 2
                  ? {
                      prompt: a.quizPrompt,
                      options: a.quizOptions.slice(0, 3),
                      correctIndex: Math.max(0, Math.min(2, Number(a.quizCorrectIndex) || 0)),
                    }
                  : undefined,
            })),
          })),
          aiGenerated: true,
        };
      }
    } catch (err) {
      console.error('Gemini learning path error:', err);
    }
  }

  const perActHrs = Number(Math.max(1.5, weeklyHours / 3).toFixed(1));
  const skill1 = focusSkills[0] || 'Core Foundations';
  const skill2 = focusSkills[1] || 'Applied Architecture';

  return {
    targetCareer,
    weeklyHours,
    pace,
    streakDays: 1,
    completionRate: 0,
    milestones: [`Verify ${skill1} competency >= 75%`, `Ship ${targetCareer} practical capstone`],
    weeks: [
      {
        weekNumber: 1,
        focusTopic: `${skill1} Mastery & Error-Proof Practice`,
        milestone: `Pass hands-on drills for ${skill1}`,
        practicalProject: `Mini-Lab: Build and test a reproducible ${skill1} module`,
        activities: [
          {
            id: `act-${Date.now()}-1`,
            day: 'Day 1–2',
            title: `${skill1} Mental Models & Boundary Cases`,
            topic: skill1,
            subtopics: ['Core patterns', 'Boundary conditions', 'Common pitfalls'],
            resourceTitle: `${skill1} Deep-Dive Study Guide`,
            resourceType: 'ARTICLE',
            estimatedHours: perActHrs,
            completed: false,
            quizQuestion: {
              prompt: `What is the primary benefit of testing boundary inputs early in ${skill1}?`,
              options: [
                'It eliminates the need for documentation',
                'It catches edge-case failures before integration',
                'It increases runtime memory usage',
              ],
              correctIndex: 1,
            },
          },
          {
            id: `act-${Date.now()}-2`,
            day: 'Day 3–4',
            title: `Guided Implementation Lab in ${skill1}`,
            topic: skill1,
            subtopics: ['Step-by-step build', 'Unit assertions', 'Refactoring'],
            resourceTitle: `${skill1} Interactive Lab Workbook`,
            resourceType: 'LAB',
            estimatedHours: perActHrs,
            completed: false,
          },
          {
            id: `act-${Date.now()}-3`,
            day: 'Day 5–6',
            title: `Mini-Project Verification`,
            topic: skill1,
            subtopics: ['Benchmarking', 'Code review checklist'],
            resourceTitle: `${skill1} Practical Milestone`,
            resourceType: 'PROJECT',
            estimatedHours: perActHrs,
            completed: false,
          },
        ],
      },
      {
        weekNumber: 2,
        focusTopic: `${skill2} Integration for ${targetCareer}`,
        milestone: `Integrate ${skill1} and ${skill2} in portfolio deliverable`,
        practicalProject: `End-to-end ${targetCareer} Portfolio Deliverable`,
        activities: [
          {
            id: `act-${Date.now()}-4`,
            day: 'Day 1–2',
            title: `${skill2} Architecture Patterns`,
            topic: skill2,
            subtopics: ['Trade-offs', 'Scalability', 'Reliability'],
            resourceTitle: `${skill2} Patterns Briefing`,
            resourceType: 'VIDEO',
            estimatedHours: perActHrs,
            completed: false,
            quizQuestion: {
              prompt: `Which habit best prepares your ${skill2} project for technical interviews?`,
              options: [
                'Hiding design trade-offs',
                'Documenting constraints, metrics, and failure modes',
                'Skipping tests to save lines of code',
              ],
              correctIndex: 1,
            },
          },
          {
            id: `act-${Date.now()}-5`,
            day: 'Day 3–6',
            title: `Capstone Integration & Mock Defense`,
            topic: skill2,
            subtopics: ['End-to-end build', 'STAR narrative summary'],
            resourceTitle: `${targetCareer} Capstone Specification`,
            resourceType: 'PROJECT',
            estimatedHours: Number((perActHrs * 1.5).toFixed(1)),
            completed: false,
          },
        ],
      },
    ],
    aiGenerated: false,
  };
}

// ============================================================================
// 5. AI INTERVIEW ASSISTANT & PRESSURE REPLAY
// ============================================================================

const FILLER_WORDS = ['um', 'uh', 'like', 'basically', 'actually', 'literally', 'sort of', 'kind of', 'you know'];

export function computePressureReplay(answer: string, starExpected: boolean) {
  const cleaned = answer.trim();
  const words = cleaned.toLowerCase().match(/\b[a-z']+\b/g) || [];
  const wordCount = words.length;

  const fillerCounts: string[] = [];
  for (const f of FILLER_WORDS) {
    const regex = new RegExp(`\\b${f.replace(/\s+/g, '\\s+')}\\b`, 'gi');
    const m = cleaned.match(regex);
    if (m && m.length > 0) fillerCounts.push(`${f} (×${m.length})`);
  }

  // Detect repeated non-trivial words (>= 5 chars appearing >= 4 times)
  const freq = new Map<string, number>();
  for (const w of words) {
    if (w.length >= 5) freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const repetitionDetected = Array.from(freq.entries())
    .filter(([, count]) => count >= 4)
    .map(([w, count]) => `"${w}" repeated ${count}×`);

  const lengthAssessment: 'CONCISE' | 'BALANCED' | 'EXCESSIVE' | 'TOO_BRIEF' =
    wordCount < 18 ? 'TOO_BRIEF' : wordCount <= 55 ? 'CONCISE' : wordCount <= 160 ? 'BALANCED' : 'EXCESSIVE';

  const hasStarCues =
    /situation|context|task|goal|action|i built|i implemented|result|impact|improved|reduced/i.test(cleaned);

  let structureNotes = '';
  if (starExpected && !hasStarCues) {
    structureNotes = 'STAR structure gap: explicitly separate Situation/Task, your specific Action, and measurable Result.';
  } else if (lengthAssessment === 'TOO_BRIEF') {
    structureNotes = 'Too brief to demonstrate depth; add concrete mechanism and outcome.';
  } else if (lengthAssessment === 'EXCESSIVE') {
    structureNotes = 'Answer is long; tighten opening summary and trim redundant clauses.';
  } else {
    structureNotes = 'Good pacing and length; lead with your core thesis in the first sentence.';
  }

  return {
    repetitionDetected,
    fillerPhrases: fillerCounts,
    wordCount,
    lengthAssessment,
    structureNotes,
    disclaimer:
      'Text-based structural & linguistic analysis only; does not claim to measure physiological stress or live vocal hesitation.',
  };
}

export async function generateInterviewQuestions(
  category: InterviewCategory,
  targetRole: string,
  student: StudentProfile,
  aiConsent: boolean,
): Promise<{ turns: InterviewQuestionTurn[]; aiGenerated: boolean }> {
  const ai = aiConsent ? getGeminiClient() : null;
  const starExpected = category === 'BEHAVIOURAL' || category === 'HR';

  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate 3 progressive ${category} interview questions for a student applying to "${targetRole}".
Student context: Course ${student.courseName}, Skills: ${student.skills.map((s) => s.name).join(', ')}, Weakest verified skills: ${
          student.skills
            .filter((s) => (s.verifiedLevel ?? 100) < 65)
            .map((s) => s.name)
            .join(', ') || 'None flagged'
        }.
Include the primary competency tested and a concise modelAnswer for each question.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                competency: { type: Type.STRING },
                starExpected: { type: Type.BOOLEAN },
                modelAnswer: { type: Type.STRING },
              },
              required: ['question', 'competency', 'starExpected', 'modelAnswer'],
            },
          },
        },
      });
      const parsed = safeJsonParse<any[]>(res.text, []);
      if (parsed.length >= 2) {
        return {
          turns: parsed.slice(0, 3).map((q, idx) => ({
            id: `turn-${Date.now()}-${idx}`,
            question: q.question,
            competency: q.competency,
            starExpected: Boolean(q.starExpected || starExpected),
            modelAnswer: q.modelAnswer,
          })),
          aiGenerated: true,
        };
      }
    } catch (err) {
      console.error('Gemini interview generation error:', err);
    }
  }

  const weakSkill = student.skills.find((s) => (s.verifiedLevel ?? 100) < 65)?.name || student.skills[0]?.name || 'Python';

  if (starExpected) {
    return {
      turns: [
        {
          id: `turn-${Date.now()}-0`,
          question: 'Tell me about a time a technical project or deadline went off-track. How did you recover using the STAR framework?',
          competency: 'Ownership & Recovery',
          starExpected: true,
          modelAnswer:
            'Situation: Our milestone API failed integration tests 48h before demo. Task: Isolate root cause and stabilize release. Action: Added reproducible test fixtures, split schema validation, and paired with teammate on load checks. Result: Delivered on time with zero schema errors.',
        },
        {
          id: `turn-${Date.now()}-1`,
          question: 'Describe a disagreement on technical approach within a team and how you resolved it objectively.',
          competency: 'Collaboration & Communication',
          starExpected: true,
          modelAnswer:
            'Outlined shared evaluation criteria (latency, maintainability), prototyped both options in 2 hours, and aligned the team around benchmark data.',
        },
      ],
      aiGenerated: false,
    };
  }

  return {
    turns: [
      {
        id: `turn-${Date.now()}-0`,
        question: `For ${targetRole}, how do you design input validation and edge-case handling in ${weakSkill} before processing data?`,
        competency: weakSkill,
        starExpected: false,
        modelAnswer: `Validate schema bounds and empty/null states explicitly at system boundaries, raise typed errors instead of silent defaults, and cover boundary cases with automated unit tests in ${weakSkill}.`,
      },
      {
        id: `turn-${Date.now()}-1`,
        question: `Walk through how you would diagnose a sudden accuracy or latency degradation in a production ${targetRole} system.`,
        competency: 'System Diagnostics',
        starExpected: false,
        modelAnswer:
          'Check telemetry logs and recent deploys, compare input distribution against baseline (data drift), inspect slow SQL/API spans, and roll back or apply targeted guardrails.',
      },
      {
        id: `turn-${Date.now()}-2`,
        question: 'Explain a trade-off you made in a recent project between simplicity, performance, and maintainability.',
        competency: 'Architecture Judgment',
        starExpected: false,
        modelAnswer:
          'Chose indexed relational queries and modular validation over premature microservice splitting, reducing operational complexity while meeting sub-100ms targets.',
      },
    ],
    aiGenerated: false,
  };
}

export async function evaluateInterviewTurnAnswer(params: {
  question: string;
  competency: string;
  starExpected: boolean;
  answer: string;
  modelAnswer: string;
  targetRole: string;
  aiConsent: boolean;
}) {
  const { question, competency, starExpected, answer, modelAnswer, targetRole, aiConsent } = params;
  const pressureReplay = computePressureReplay(answer, starExpected);

  const ai = aiConsent ? getGeminiClient() : null;
  if (ai) {
    try {
      const res = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Evaluate this mock interview response for "${targetRole}" (Competency: ${competency}, STAR expected: ${starExpected}).
Question: ${question}
Reference Model Answer: ${modelAnswer}
Candidate Written Answer: ${answer}
Score 0-100 on relevance, technicalAccuracy, clarity, and structureScore, plus concise actionable feedback.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              relevance: { type: Type.INTEGER },
              technicalAccuracy: { type: Type.INTEGER },
              clarity: { type: Type.INTEGER },
              structureScore: { type: Type.INTEGER },
              feedback: { type: Type.STRING },
            },
            required: ['relevance', 'technicalAccuracy', 'clarity', 'structureScore', 'feedback'],
          },
        },
      });
      const parsed = safeJsonParse<any>(res.text, null);
      if (parsed?.feedback) {
        const relevance = Math.max(15, Math.min(98, Number(parsed.relevance) || 70));
        const technicalAccuracy = Math.max(15, Math.min(98, Number(parsed.technicalAccuracy) || 68));
        const clarity = Math.max(15, Math.min(98, Number(parsed.clarity) || 72));
        const structureScore = Math.max(15, Math.min(98, Number(parsed.structureScore) || 70));
        const overallTurnScore = Math.round((relevance + technicalAccuracy + clarity + structureScore) / 4);
        return {
          relevance,
          technicalAccuracy,
          clarity,
          structureScore,
          overallTurnScore,
          feedback: parsed.feedback,
          pressureReplay,
          aiGenerated: true,
        };
      }
    } catch (err) {
      console.error('Gemini interview evaluation error:', err);
    }
  }

  // Deterministic Scoring Fallback
  const wordBonus = Math.min(28, pressureReplay.wordCount * 0.55);
  const fillerPenalty = pressureReplay.fillerPhrases.length * 6;
  const techSignal = /validate|test|schema|index|metric|latency|edge|error|situation|task|action|result|trade-off|sql|python/i.test(
    answer,
  )
    ? 22
    : 6;

  const relevance = Math.round(Math.max(30, Math.min(92, 48 + wordBonus + (techSignal > 10 ? 12 : 0))));
  const technicalAccuracy = Math.round(Math.max(25, Math.min(90, 42 + techSignal + wordBonus * 0.6)));
  const clarity = Math.round(Math.max(30, Math.min(92, 68 + (wordBonus > 14 ? 10 : 0) - fillerPenalty)));
  const structureScore = Math.round(
    Math.max(28, Math.min(92, 54 + (starExpected && !pressureReplay.structureNotes.includes('gap') ? 22 : 12) - fillerPenalty)),
  );
  const overallTurnScore = Math.round((relevance + technicalAccuracy + clarity + structureScore) / 4);

  return {
    relevance,
    technicalAccuracy,
    clarity,
    structureScore,
    overallTurnScore,
    feedback: `Deterministic Rubric Evaluation: Scored ${overallTurnScore}% on ${competency}. ${
      overallTurnScore < 65
        ? `Strengthen concrete technical specifics and ${starExpected ? 'STAR structure' : 'edge-case defense'} — recommended for Learning Loop follow-up.`
        : 'Solid baseline answer; refine quantitative outcomes for executive polish.'
    }`,
    pressureReplay,
    aiGenerated: false,
  };
}
