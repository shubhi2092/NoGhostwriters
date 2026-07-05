import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, isOfflineMode, mockResearchResponse } from '../../utils/gemini';

export async function POST(req: NextRequest) {
  try {
    const { companyName, roleName, linkedInPostText, youtubeUrl } = await req.json();

    if (!companyName || !roleName) {
      return NextResponse.json(
        { error: 'Company Name and Role Name are required.' },
        { status: 400 }
      );
    }

    if (isOfflineMode()) {
      return NextResponse.json({
        ...mockResearchResponse,
        isOffline: true
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({ ...mockResearchResponse, isOffline: true });
    }

    const prompt = `You are a corporate culture researcher. Analyze this role context:
Target Company: ${companyName}
Target Role: ${roleName}
Hiring Manager LinkedIn Post Text / Info: ${linkedInPostText || 'None provided'}
YouTube Channel / Keynote context: ${youtubeUrl || 'None provided'}

Extract exactly 5 core culture keywords or 'hidden expectations' (e.g. "Data Storytelling", "High Autonomy", "Cross-team Collaboration", "Speed over Perfection", "Structured Presentation") that are highly valued by this company or hiring manager. 
Provide a clear paragraphs of target alignment advice advising a candidate on how to map their resume achievements to these specific expectations rather than standard technical buzzwords.

You must respond in strict JSON format matching this schema:
{
  "cultureKeywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "targetAlignmentAdvice": "Detailed paragraph explaining the USP mapping..."
}

Ensure your response is valid JSON. Do not include markdown code block syntax.`;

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
      cultureKeywords: data.cultureKeywords || [],
      targetAlignmentAdvice: data.targetAlignmentAdvice || '',
      isOffline: false
    });

  } catch (error: any) {
    console.error('Research API Error:', error);
    // Graceful fallback to mock response on API failure
    return NextResponse.json({
      ...mockResearchResponse,
      error: error.message || 'API error, loaded mock data instead.',
      isOffline: true
    });
  }
}
