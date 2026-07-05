# No Ghostwriter

**No Ghostwriter** is an AI-assisted resume builder and refinement tool. It helps you create a brand-new resume from scratch or improve an existing one, tailor it against a specific job description, and export a clean, ATS-friendly, one-page PDF — all from a single web app.

Built with **Next.js**, **TypeScript**, **Tailwind CSS**, and the **Gemini API**.

---

## ✨ Features

### Two ways to start
- **Build from scratch** — Fill in a guided form (contact info, summary, skills, experience, projects, education, certifications) and generate a fresh resume.
- **Refine an existing resume** — Upload a `.pdf` or `.docx` file, or paste raw text. The app parses it into structured sections so it can be edited, reformatted, and improved without losing your original content.

### AI-powered resume assistant
- **Job-targeted analysis** — Paste a job description (or a URL / LinkedIn post) and get a fit analysis: keyword gaps, ATS match points, and suggested improvements tailored to the target company and role.
- **Company & role research** — Automatically researches the target company/role context (culture, priorities, hiring signals) to inform how the resume should be positioned.
- **Conversational editing** — A chat interface lets you ask for specific edits (e.g. "make this bullet more quantified") and the assistant proposes direct updates to your resume data.
- **Nugatory content detection** — Flags clichés, filler phrases, and redundant statements (without silently rewriting them) so you stay in control of the final wording.
- **Offline / heuristic fallback mode** — If no Gemini API key is configured, the app automatically falls back to deterministic, rule-based heuristics so the core flows still work for local development and demos.

### Formatting & templates
- Three built-in resume templates:
  - **Classic ATS** — traditional layout with strong section clarity.
  - **Modern ATS** — clean, minimal formatting with sharper visual hierarchy.
  - **Compact ATS** — condensed layout for tighter, high-density resumes.
- Adjustable font, heading style, section order, spacing, and color accents.
- Live, WYSIWYG preview that matches the exported PDF.

### Export
- One-click **PDF export** (via `html2canvas-pro` + `jsPDF`) that mirrors the on-screen preview, with tight, print-appropriate margins and automatic pagination for longer resumes.
- LinkedIn and GitHub contact links are rendered as short, clickable labels ("LinkedIn" / "GitHub") both on screen **and** in the exported PDF — no raw URLs cluttering the header.

### Version history & workflow
- Automatically keeps track of resume versions as you iterate.
- Simple screen-to-screen navigation (Home → Build/Refine → Setup → Dashboard), with proper browser/mobile back-button support that always returns you to the home screen instead of exiting the app.

---

## 🧱 Tech Stack

| Layer            | Technology |
|-------------------|------------|
| Framework          | [Next.js](https://nextjs.org/) 16 (App Router) |
| Language           | TypeScript |
| Styling            | Tailwind CSS 4 |
| AI                 | Google Gemini API (`@google/genai`) |
| PDF export         | `jspdf` + `html2canvas-pro` |
| Document parsing   | `mammoth` (DOCX), `pdfjs-dist` (PDF) |
| Icons              | `lucide-react` |

---

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── analyze/        # Resume-vs-job-description fit analysis
│   │   ├── chat/           # Conversational resume editing assistant
│   │   ├── job-context/    # Scrapes/cleans job posting text from a URL
│   │   ├── nugatory/       # Detects clichés / redundant content
│   │   └── research/       # Company & role research
│   ├── utils/
│   │   ├── gemini.ts           # Gemini client, offline fallbacks, heuristics
│   │   └── resumeTextParser.ts # Parses uploaded/pasted resume text into structured data
│   ├── mockData.ts         # Sample resume data used for demos/offline mode
│   ├── types.ts             # Shared TypeScript types (ResumeData, ResumeFormat, etc.)
│   ├── page.tsx             # Main application UI and workflow logic
│   ├── layout.tsx           # Root layout
│   ├── globals.css          # Global styles
│   └── resume.css           # Resume preview/print styling
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18.18+ (Next.js 16 requirement)
- npm

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root:

```bash
GEMINI_API_KEY=your_gemini_api_key_here
```

> **Note:** If `GEMINI_API_KEY` is not set, the app automatically runs in **offline mode**, using built-in heuristics and mock data instead of live AI calls. This is useful for local development without an API key, but responses will be generic rather than genuinely tailored.

### 3. Run the development server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Other scripts
```bash
npm run build   # Production build
npm run start   # Run the production build
npm run lint    # Lint the codebase
```

---

## 🖊️ How It Works

1. **Choose a starting point** — Build a resume from scratch, or upload/paste an existing one.
2. **Set up your target (optional)** — Provide a company name, role, and job description/URL so the AI can tailor its analysis and suggestions.
3. **Review the dashboard** — See fit analysis, company/role research, and content-quality suggestions (nugatory phrases, gaps, etc.).
4. **Refine with chat** — Ask the assistant to adjust specific sections; edits apply directly to the structured resume data.
5. **Pick a template and format** — Switch between Classic, Modern, and Compact layouts, and tweak fonts/spacing.
6. **Export** — Download a polished, one-page PDF with working LinkedIn/GitHub links.

---

## 📌 Notes

- Resume parsing supports `.pdf` and `.docx` uploads as well as pasted plain text.
- All resume data lives in client-side React state within a single session — versions are kept as you go, but nothing is persisted to a database in this version of the app.
- PDF export renders the on-screen preview to an image internally (for pixel-perfect fidelity to the live template), then overlays real clickable link regions for the LinkedIn/GitHub entries so they remain functional in the final PDF.
