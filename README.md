# AetherEd Intelligence — AI-Powered Education & Career Intelligence Platform

A full-stack unified education, academic risk prediction, and career development ecosystem powered by a central **Student Digital Twin** architecture.

---

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts.
- **Backend**: Node.js + Express (`server.ts`) mounting Vite middleware in development and serving static production assets (`dist/`) when built.
- **Persistence**: File-backed persistent datastore (`.data/platform-db.json`) with atomic writes across all 17+ domain entities (`users`, `student_profiles`, `academic_records`, `attendance_records`, `assignments`, `courses`, `admissions`, `institutional_documents`, `resume_analyses`, `skill_assessments`, `career_recommendations`, `learning_paths`, `interview_sessions`, `prediction_results`, `interventions`, `notifications`, `digital_twin_events`).
- **Authentication & RBAC**: Server-side `scrypt` password hashing, HMAC-SHA256 signed `Authorization: Bearer` tokens held in client memory, and strict backend RBAC middleware (`ADMIN`, `FACULTY`, `STUDENT`, `PARENT`).
- **AI Engine**: Server-side `@google/genai` (`gemini-4-hydrogen`) structured JSON outputs with user AI-consent gating and a clearly labeled Deterministic Fallback Engine whenever `GEMINI_API_KEY` is unconfigured or AI consent is disabled.

---

## Seven Interconnected Modules & Student Digital Twin

1. **AI Admission Assistant**: Document-grounded Q&A (English & Hindi), Admit-to-Outcome Simulator, Fit-Over-Marks Matcher, Parent-Mode Explainer, institutional PDF/DOCX/FAQ upload, and Lead Capture with Human Handoff.
2. **Smart Student Management**: Student registration, enrollment, attendance, subject marks, fees, CSV import/export, **Early Signal Radar**, and **Intervention Recommender** with outcome tracking.
3. **Student Performance Prediction**: Transparent baseline weighted model, feature importance chart, **Counterfactual What-If Coach** scenario sliders, live model confusion matrix & F1 metrics, and Admin **Bias & Fairness Guard**.
4. **AI Resume Analyzer**: PDF/DOCX/text parsing, section evaluation, bullet rewrites, JD keyword gap analysis, downloadable improved Markdown resume, **Resume-vs-Reality Verifier** practical challenges, and **Resume Time-Travel** projections.
5. **Career Recommendation Engine**: Core + **Hidden-Fit** non-obvious career matches, skill gap detection, and **Career Stress-Test** future resilience indicators.
6. **Personalized Learning Path Generator**: Adaptive weekly/daily plans, inline mastery quizzes, streak tracking, and **Self-Healing Learning Path** rescheduling.
7. **AI Interview Preparation Assistant**: Technical, HR, Behavioural (STAR), Resume-based, and Role-specific mock sessions, optional Web Speech voice dictation, **Interview Pressure Replay**, and the **Interview-to-Learning Loop**.

### Cross-Module Intelligence Workflows
- **Workflow A**: Resume Upload → Skill Extraction → Digital Twin Update → Career Match Refresh → Skill Gap Detection.
- **Workflow B**: Attendance Update → Digital Twin Update → Early Signal Radar → Intervention Recommendation.
- **Workflow C**: Interview Struggle (`< 68%`) → Competency Gap Detection → Learning Drill Injection → Updated Learning Path.
- **Workflow D**: Marks Update → CGPA & Baseline Prediction Recalculation → Counterfactual What-If Update.
- **Workflow E**: Learning Module Completion → Verified Proficiency Boost → Career Match Boost → Digital Twin Update.

---

## Environment Variables

Configure via `.env` or your hosting secrets panel (see `.env.example`):

- `GEMINI_API_KEY` — Server-side Google Gemini API key (optional; deterministic fallback operates automatically if omitted).
- `APP_URL` — Public service URL.
- `PORT` — Server port (defaults to `3000`).

---

## Demo Credentials

One-click role buttons are provided on the login portal, or sign in manually using password `DemoUser!2026`:

| Role | Email | Scope |
| :--- | :--- | :--- |
| **Admin** | `admin@aethered.edu` | All 10 demo students, Institution Analytics, Fairness Guard, Demo Reset |
| **Faculty** | `faculty1@aethered.edu` | Assigned students, Attendance, Marks, Early Signal Radar, Interventions |
| **Student** | `student1@aethered.edu` | Personal Digital Twin, Resume Verifier, Careers, Learning Path, Interviews |
| **Parent** | `parent1@aethered.edu` | Restricted linked student academic & intervention summary |

---

## Local Setup & Production Deployment

```bash
# Install dependencies
npm install

# Run full-stack development server (port 3000)
npm run dev

# Type-check and build production bundle
npm run lint
npm run build

# Start production server
NODE_ENV=production npm start
```
