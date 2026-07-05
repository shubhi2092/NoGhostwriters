import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, isOfflineMode, generateDynamicHeuristicAnalysis } from '../../utils/gemini';

export async function POST(req: NextRequest) {
  let requestData: any = {};
  try {
    requestData = await req.json();
    const { resumeData, jobContext, companyName, roleName } = requestData;

    if (!resumeData || !jobContext || !companyName || !roleName) {
      return NextResponse.json(
        { error: 'resumeData, jobContext, companyName, and roleName are required.' },
        { status: 400 }
      );
    }

    if (isOfflineMode()) {
      const fallbackAnalysis = generateDynamicHeuristicAnalysis(resumeData, jobContext, companyName, roleName);
      return NextResponse.json({
        ...fallbackAnalysis,
        isOffline: true
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const fallbackAnalysis = generateDynamicHeuristicAnalysis(resumeData, jobContext, companyName, roleName);
      return NextResponse.json({ ...fallbackAnalysis, isOffline: true });
    }

    const prompt = `You are an expert ATS (Applicant Tracking System) scanner and executive recruiter.
Analyze the following resume data and target job details.

Target Company: ${companyName}
Target Role: ${roleName}
Job Context / Requirements:
${jobContext}

Resume Data:
${JSON.stringify(resumeData, null, 2)}

Provide a comprehensive, structured evaluation of the resume against this job description.
Return a valid JSON object matching the following schema. Make sure all values are filled and there are no placeholders or blank arrays:
{
  "scorecard": {
    "overallMatch": 85, 
    "technicalScore": 80, 
    "projectsScore": 75, 
    "leadershipScore": 90, 
    "atsCompatibilityScore": 85, 
    "missingSkills": ["Tableau", "A/B Testing"] 
  },
  "gapAnalysis": [
    {
      "requirement": "SQL",
      "presence": "yes", 
      "evidence": "Mentioned in Deloitte experience and Customer Churn project",
      "confidence": 95 
    }
  ],
  "keywordHeatmap": [
    {
      "keyword": "SQL",
      "status": "present" 
    }
  ],
  "bulletImprovements": [
    {
      "original": "Built dashboards.",
      "improved": "Developed interactive Tableau dashboards tracking 20+ KPIs, reducing manual weekly reporting turnaround by 25%.",
      "explanation": "Quantified the impact and highlighted tool names."
    }
  ],
  "recruiterMode": {
    "rejectionReasons": [
      "Missing cloud technologies (e.g. AWS or Azure)",
      "Generic summary lacks impact"
    ]
  },
  "interviewPrep": [
    {
      "question": "Can you explain why you chose XGBoost over Random Forest in your customer churn project?",
      "context": "Based on Customer Churn project",
      "suggestedApproach": "Detail performance comparisons and SMOTE balancing metrics."
    }
  ],
  "evidenceChecker": [
    {
      "claim": "Improved data accuracy by 30%",
      "question": "How did you measure the 30% baseline?",
      "guidance": "Explain the previous manual error rate versus automated validation."
    }
  ],
  "eyeTracking": [
    {
      "section": "Summary",
      "duration": 4, 
      "recommendation": "Rewrite the opening sentence to list years of experience and key stack."
    }
  ],
  "starStories": [
    {
      "bullet": "Built scalable ELT pipelines on Azure Databricks",
      "situation": "Deloitte team needed to process 10M+ daily records under strict SLAs",
      "task": "Automate data validation pipelines",
      "action": "Built Databricks pipelines with automatic validation routines",
      "result": "Saved manual reconciliation time and reduced errors by 30%"
    }
  ],
  "skillGraph": [
    {
      "skill": "Python",
      "parent": null, 
      "status": "present" 
    }
  ],
  "probabilityOfInterview": [
    {
      "company": "Google",
      "probability": 65, 
      "reasons": ["❌ Missing BigQuery", "❌ Missing SQL optimization"]
    }
  ]
}

Ensure your response is valid JSON. Do not include markdown code block syntax (like \`\`\`json). Return only raw JSON.`;

    const response = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    const data = JSON.parse(text.trim());
    return NextResponse.json({
      ...data,
      isOffline: false
    });

  } catch (error: any) {
    console.error('Analyze API Error:', error);
    // Graceful fallback to heuristic analysis on failure
    const fallbackAnalysis = generateDynamicHeuristicAnalysis(
      requestData.resumeData || {},
      requestData.jobContext || '',
      requestData.companyName || 'Target Company',
      requestData.roleName || 'Target Role'
    );
    return NextResponse.json({
      ...fallbackAnalysis,
      error: error.message,
      isOffline: true
    });
  }
}
