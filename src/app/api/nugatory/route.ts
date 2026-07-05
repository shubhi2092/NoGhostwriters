import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, isOfflineMode, mockNugatorySuggestions } from '../../utils/gemini';

export async function POST(req: NextRequest) {
  try {
    const { resumeData } = await req.json();

    if (!resumeData) {
      return NextResponse.json(
        { error: 'Resume Data is required.' },
        { status: 400 }
      );
    }

    if (isOfflineMode()) {
      return NextResponse.json({
        suggestions: mockNugatorySuggestions,
        isOffline: true
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({ suggestions: mockNugatorySuggestions, isOffline: true });
    }

    const prompt = `You are a critical editor reviewing a professional resume.
Your goal is to find 'nugatory' parts of the resume. Nugatory parts include:
1. Clichés or generic corporate jargon (e.g. "results-driven", "team player", "seasoned professional").
2. Redundant descriptions (e.g., repeating the same achievement in two different bullet points, or stating details that are already obvious from the job title).
3. Sentences that add no specific metrics or achievements and could be removed entirely to make the resume tighter.

Analyze this Resume Data:
${JSON.stringify(resumeData, null, 2)}

Provide a list of suggestions of text blocks that should be omitted or shortened.
Your output must be in strict JSON format:
{
  "suggestions": [
    {
      "id": "suggestion-unique-id",
      "section": "summary" or "experience" or "projects",
      "itemId": "the experience ID or project ID if applicable, otherwise omit",
      "bulletIndex": the 0-based index of the bullet point if applicable, otherwise omit,
      "originalText": "the exact text substring that should be omitted or shortened",
      "reason": "Clear explanation of why this text is nugatory and what the benefit of removing it is"
    }
  ]
}

Ensure your response is valid JSON. Do not include markdown code block ticks.`;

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
      suggestions: data.suggestions || [],
      isOffline: false
    });

  } catch (error: any) {
    console.error('Nugatory API Error:', error);
    return NextResponse.json({
      suggestions: mockNugatorySuggestions,
      error: error.message,
      isOffline: true
    });
  }
}
