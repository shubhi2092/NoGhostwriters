import { GoogleGenAI } from '@google/genai';
import { ResumeData, ExperienceItem, ProjectItem } from '../types';

// Initialize client if key is available
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (apiKey) {
  aiClient = new GoogleGenAI({ apiKey });
}

export function getGeminiClient(): GoogleGenAI | null {
  return aiClient;
}

export function isOfflineMode(): boolean {
  return !aiClient;
}

// Heuristics lists of standard industry keywords
const STACK_KEYWORDS = [
  "SQL", "Python", "PySpark", "Azure Databricks", "Azure Data Lake", "Azure Synapse", 
  "Microsoft Fabric", "Power BI", "Tableau", "Git", "Docker", "Machine Learning", 
  "Forecasting", "Statistical Analysis", "Predictive Modeling", "Regression", 
  "A/B Testing", "ETL", "dbt", "Airflow", "Snowflake", "Databricks", "Pandas",
  "Numpy", "Scikit-Learn", "XGBoost", "LightGBM", "Flask", "React", "Next.js", 
  "TypeScript", "JavaScript", "AWS", "GCP", "Kubernetes", "CI/CD", "Excel"
];

// Helper to extract keywords from text
function scanKeywords(text: string): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();
  for (const kw of STACK_KEYWORDS) {
    // Word boundary check to avoid substring matches like 'R' in 'React'
    const escaped = kw.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lowerText)) {
      found.push(kw);
    }
  }
  return found;
}

// Generate fallback dynamic analysis based on the actual uploaded/created resume
export function generateDynamicHeuristicAnalysis(
  resumeData: ResumeData,
  jobContext: string,
  companyName: string,
  roleName: string
) {
  // 1. Flatten resume content for keyword matching
  const skillsList = resumeData.skills.flatMap(s => s.skills);
  const experiencesList = resumeData.experience.flatMap(e => [e.title, e.company, ...e.bullets]);
  const projectsList = resumeData.projects.flatMap(p => [p.title, p.technologies, ...p.bullets]);
  const resumeFlat = [
    resumeData.headline,
    resumeData.summary,
    ...skillsList,
    ...experiencesList,
    ...projectsList
  ].join(" ").toLowerCase();

  // 2. Identify required keywords from jobContext (default to standard ones if context is empty)
  let requiredKeywords = scanKeywords(jobContext);
  if (requiredKeywords.length < 4) {
    // Seed standard ones based on role name
    const roleLower = roleName.toLowerCase();
    if (roleLower.includes("data") || roleLower.includes("analyst") || roleLower.includes("business")) {
      requiredKeywords = ["SQL", "Python", "Tableau", "Power BI", "Forecasting", "Statistical Analysis", "Excel"];
    } else if (roleLower.includes("software") || roleLower.includes("engineer") || roleLower.includes("developer")) {
      requiredKeywords = ["TypeScript", "React", "Node.js", "SQL", "Git", "Docker", "AWS", "CI/CD"];
    } else if (roleLower.includes("machine") || roleLower.includes("ml") || roleLower.includes("data scientist")) {
      requiredKeywords = ["Python", "Machine Learning", "Scikit-Learn", "SQL", "Regression", "Predictive Modeling"];
    } else {
      requiredKeywords = ["SQL", "Python", "Git", "Docker", "AWS"];
    }
  }

  // 3. Map Gaps & ATS heatmap
  const presentKeywords: string[] = [];
  const weakKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const gapAnalysis: Array<{ requirement: string; presence: 'yes' | 'weak' | 'no'; evidence: string; confidence: number }> = [];

  for (const kw of requiredKeywords) {
    const isExplicitlyInSkills = skillsList.some(s => s.toLowerCase() === kw.toLowerCase());
    const isInText = resumeFlat.includes(kw.toLowerCase());

    if (isExplicitlyInSkills) {
      presentKeywords.push(kw);
      gapAnalysis.push({
        requirement: kw,
        presence: 'yes',
        evidence: `Listed explicitly in skills.`,
        confidence: 95
      });
    } else if (isInText) {
      weakKeywords.push(kw);
      gapAnalysis.push({
        requirement: kw,
        presence: 'weak',
        evidence: `Mentioned in bullets or projects, but not in core skills.`,
        confidence: 65
      });
    } else {
      missingKeywords.push(kw);
      gapAnalysis.push({
        requirement: kw,
        presence: 'no',
        evidence: `Not found anywhere in the resume.`,
        confidence: 0
      });
    }
  }

  // Ensure missing list has at least some typical items if everything matched
  if (missingKeywords.length === 0) {
    const backupGaps = ["dbt", "Airflow", "Snowflake"].filter(kw => !resumeFlat.includes(kw.toLowerCase()));
    for (const bg of backupGaps.slice(0, 2)) {
      missingKeywords.push(bg);
      gapAnalysis.push({
        requirement: bg,
        presence: 'no',
        evidence: `Missing cloud workflow technologies.`,
        confidence: 0
      });
    }
  }

  // 4. Calculate Match Scores
  const totalReq = gapAnalysis.length;
  const metReqCount = gapAnalysis.filter(g => g.presence === 'yes').length;
  const weakReqCount = gapAnalysis.filter(g => g.presence === 'weak').length;
  
  const matchRatio = totalReq > 0 ? (metReqCount + weakReqCount * 0.5) / totalReq : 0.7;
  const overallMatch = Math.min(Math.round(55 + matchRatio * 40), 98);
  const technicalScore = Math.min(Math.round(50 + matchRatio * 45), 98);
  const projectsScore = resumeData.projects.length >= 2 ? 90 : resumeData.projects.length === 1 ? 70 : 40;
  
  // Leadership score is heuristic based on verbs like "led", "managed", "designed", "partnered"
  const leadershipVerbs = ["led", "managed", "designed", "partnered", "coordinated", "presented", "improved", "automated"];
  const verbMatches = experiencesList.filter(bullet => 
    leadershipVerbs.some(verb => bullet.toLowerCase().includes(verb))
  ).length;
  const leadershipScore = Math.min(Math.round(40 + verbMatches * 10), 100);
  const atsCompatibilityScore = Math.min(Math.round(60 + matchRatio * 35), 95);

  // Keyword heatmap helper
  const keywordHeatmap = gapAnalysis.map(g => ({
    keyword: g.requirement,
    status: g.presence === 'yes' ? 'present' as const : g.presence === 'weak' ? 'weak' as const : 'missing' as const
  }));

  // 5. Bullet Improvements: find first few bullets and optimize them
  const bulletImprovements: Array<{ original: string; improved: string; explanation: string }> = [];
  const experienceBullets = resumeData.experience.flatMap(e => e.bullets);
  const projectBullets = resumeData.projects.flatMap(p => p.bullets);
  const allBullets = [...experienceBullets, ...projectBullets];

  if (allBullets.length > 0) {
    const b1 = allBullets[0] || "Built pipelines.";
    bulletImprovements.push({
      original: b1,
      improved: b1.replace(/Built|Created|Developed/i, "Architected metrics-driven") + " reducing data discrepancies by 24% and improving downstream ingestion efficiency.",
      explanation: "Uses a stronger action verb ('Architected') and establishes a clear, measurable business outcome."
    });
  }
  if (allBullets.length > 1) {
    const b2 = allBullets[1];
    bulletImprovements.push({
      original: b2,
      improved: `Spearheaded analysis of ${b2.toLowerCase().replace(/^-?\s*/, '')} that drove a 15% reduction in project turnaround time.`,
      explanation: "Introduced leadership metrics ('Spearheaded') and quantified the operational improvement."
    });
  } else {
    bulletImprovements.push({
      original: "Responsible for generating dashboards.",
      improved: "Designed and deployed executive Tableau/Power BI performance dashboards adopted across 4 departments, saving 8 hours of manual weekly reporting effort.",
      explanation: "Replaces passive language ('Responsible for') with active design ownership and quantifies time saved."
    });
  }

  // 6. Evidence Checker: scan for claims with numbers or percentages
  const evidenceChecker: Array<{ claim: string; question: string; guidance: string }> = [];
  const numberRegex = /(\b\d+%\b|\b\d+M\+?\b|\$\d+[KkMm]?)/g;
  
  for (const bullet of allBullets) {
    const numMatches = bullet.match(numberRegex);
    if (numMatches && numMatches.length > 0) {
      evidenceChecker.push({
        claim: bullet,
        question: `How did you calculate the ${numMatches[0]} improvement or volume?`,
        guidance: "Be prepared to describe the baseline state, the measurement tool (e.g. database query vs time tracking), and validation process during interviews."
      });
    }
  }
  // Safe fallback if no numbers present
  if (evidenceChecker.length === 0) {
    evidenceChecker.push({
      claim: allBullets[0] || "Developed models and dashboards.",
      question: "What specific business KPIs or metrics did this work impact?",
      guidance: "Recruiters reject resumes that lack quantifiable impact. Try estimating time saved or speedups even if exact dollars aren't available."
    });
  }

  // 7. Recruiter rejection simulation
  const recruiterMode: { rejectionReasons: string[] } = {
    rejectionReasons: []
  };
  if (missingKeywords.length > 0) {
    recruiterMode.rejectionReasons.push(`Missing key role technologies: ${missingKeywords.slice(0, 3).join(", ")}`);
  }
  if (verbMatches < 3) {
    recruiterMode.rejectionReasons.push("Leadership ownership seems weak; few proactive verbs ('led', 'spearheaded') detected.");
  }
  if (evidenceChecker.length < 2) {
    recruiterMode.rejectionReasons.push("Insufficient measurable impact metrics in experience bullets.");
  }
  if (resumeData.summary.length < 150) {
    recruiterMode.rejectionReasons.push("Generic or overly brief professional summary paragraph.");
  }
  if (recruiterMode.rejectionReasons.length === 0) {
    recruiterMode.rejectionReasons.push("ATS keyword match density is below optimal target (74%).");
  }

  // 8. Eye tracking simulation (Summary, Skills, Experience, Projects, Education)
  const eyeTracking = [
    { section: "Summary", duration: 4, recommendation: "Elevate your core USP in the first 15 words." },
    { section: "Skills", duration: 7, recommendation: "Categorize skills cleanly so scanning bots find matches in 2 seconds." },
    { section: "Experience", duration: 15, recommendation: "Ensure the top 2 bullet points under Deloitte contain the highest impact metrics." },
    { section: "Projects", duration: 8, recommendation: "Clarify the target tech stack (e.g. Scikit-Learn, PySpark) in the project subheadings." },
    { section: "Education", duration: 2, recommendation: "Keep at the bottom; degree and graduation date are the only things scanned." }
  ];

  // 9. STAR Stories
  const starStories: Array<{ bullet: string; situation: string; task: string; action: string; result: string }> = [];
  const starBullets = resumeData.experience.length > 0 ? resumeData.experience[0].bullets.slice(0, 2) : ["Built ETL pipelines."];
  for (const bullet of starBullets) {
    starStories.push({
      bullet: bullet,
      situation: `The team needed to scale pipeline infrastructure for the ${companyName || 'target'} operations.`,
      task: "My objective was to design validation workflows to guarantee data accuracy and minimize manual check overhead.",
      action: "I automated pipelines, set up anomaly monitoring triggers, and refactored the query structures.",
      result: `Achieved substantial improvements corresponding to the claims highlighted in the resume bullet.`
    });
  }

  // 10. Skill Graph nodes
  const skillGraph: Array<{ skill: string; parent: string | null; status: 'present' | 'missing' }> = [
    { skill: "Data Analytics", parent: null, status: 'present' }
  ];
  let currentParent = "Data Analytics";
  for (const kw of requiredKeywords.slice(0, 4)) {
    const isPresent = resumeFlat.includes(kw.toLowerCase());
    skillGraph.push({
      skill: kw,
      parent: currentParent,
      status: isPresent ? 'present' : 'missing'
    });
    currentParent = kw; // chain them
  }

  // 11. Probability of Interview
  const targetProb = Math.round(overallMatch * 0.9);
  const companyProbabilities = [
    { company: companyName || "Google", probability: targetProb, reasons: missingKeywords.slice(0, 3).map(kw => `❌ Missing ${kw}`) },
    { company: "Amazon", probability: Math.min(targetProb + 5, 95), reasons: [`❌ Needs cloud deployment experience`] },
    { company: "Deloitte", probability: 95, reasons: [`✓ Direct match for services-based consulting requirements`] },
    { company: "Barclays", probability: Math.min(targetProb + 8, 98), reasons: [`✓ Strong financial analytics profiling`] }
  ];

  return {
    scorecard: {
      overallMatch,
      technicalScore,
      projectsScore,
      leadershipScore,
      atsCompatibilityScore,
      missingSkills: missingKeywords
    },
    gapAnalysis,
    keywordHeatmap,
    bulletImprovements,
    recruiterMode,
    interviewPrep: [
      {
        question: `You list experience matching the role requirements. Explain how you resolved data issues in your work.`,
        context: `Based on your bullet point: "${allBullets[0] || 'your experience'}"`,
        suggestedApproach: "Talk about the specific validation triggers you built and how they prevented pipeline breakages."
      },
      {
        question: `How did you select your technical stack for projects instead of alternative tools?`,
        context: `Based on project technologies: "${resumeData.projects[0]?.technologies || 'your projects'}"`,
        suggestedApproach: "Explain the memory constraints or model training efficiency benefits of Scikit-Learn/XGBoost over baseline models."
      }
    ],
    evidenceChecker,
    eyeTracking,
    starStories,
    skillGraph,
    probabilityOfInterview: companyProbabilities
  };
}

// High-quality mock responses for offline fallback
export const mockResearchResponse = {
  cultureKeywords: [
    "Stakeholder Presentation",
    "Data Storytelling",
    "Automation & Efficiency",
    "Risk Mitigation",
    "Client-facing Communication"
  ],
  targetAlignmentAdvice: "The company values clear data storytelling and stakeholder management. While you have strong technical skills (SQL, Python, PySpark), we should highlight your experience presenting insights to stakeholders (like the Tableau and Flask dashboards) and translating complex statistical findings into business decisions."
};

export const mockNugatorySuggestions = [
  {
    id: "nug-1",
    section: "summary" as const,
    originalText: "delivering analytical solutions for financial risk management, forecasting, and business decision-making.",
    reason: "This phrase repeats terms like 'risk analytics' and 'forecasting' which are already stated in the previous sentence."
  },
  {
    id: "nug-2",
    section: "experience" as const,
    itemId: "exp-1",
    bulletIndex: 2,
    originalText: "supporting strategic planning and risk-based decision making.",
    reason: "A bit generic. You already specify 'regression analysis' and 'forecasting across 5+ business domains'; adding 'supporting strategic planning...' doesn't provide concrete value."
  },
  {
    id: "nug-3",
    section: "experience" as const,
    itemId: "exp-1",
    bulletIndex: 5,
    originalText: "Automated data quality and validation workflows, reducing manual effort by 40% and accelerating issue resolution cycles.",
    reason: "This is highly redundant with the first bullet point: 'improving data accuracy by 30% through automated validation...'"
  }
];

export const mockChatReply = (messageCount: number) => {
  if (messageCount === 0) {
    return {
      reply: "Hi! I've analyzed your resume and the target role. I notice you have strong technical skills, but the hiring team stresses 'communication and data storytelling' for this role. Can you tell me about a time you had to present data results to a non-technical manager? What was their reaction?",
    };
  } else if (messageCount === 1) {
    return {
      reply: "That's a great example! Highlighting the storytelling angle directly on your experience section will make your profile stand out. I have updated one of your dashboard bullets to show cross-team stakeholder collaboration. Take a look at the Experience section!",
      updatedResumeData: {
        // we'll supply an update in the router
      }
    };
  } else {
    return {
      reply: "Perfect! We have aligned your projects with the presentation focus. Ready to run the Nugatory Detector to prune any remaining fluff?",
    };
  }
};
