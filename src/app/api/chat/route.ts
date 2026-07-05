import { NextRequest, NextResponse } from 'next/server';
import { getGeminiClient, isOfflineMode, mockChatReply } from '../../utils/gemini';
import { ResumeData } from '../../types';

export async function POST(req: NextRequest) {
  try {
    const { messages, resumeData, researchData, roleName, companyName, originalResumeText, jobContext } = await req.json();

    if (!messages || !resumeData) {
      return NextResponse.json(
        { error: 'Messages and Resume Data are required.' },
        { status: 400 }
      );
    }

    const userMessageCount = messages.filter((m: any) => m.role === 'user').length;

    if (isOfflineMode()) {
      const mockResult = mockChatReply(userMessageCount);
      // For the mock demo, let's inject a realistic resume update on the second turn:
      let updatedData = undefined;
      if (userMessageCount === 1) {
        // Mocking an update to the experience bullet to show presentation skills
        const clone: ResumeData = JSON.parse(JSON.stringify(resumeData));
        if (clone.experience && clone.experience.length > 0) {
          clone.experience[0].bullets[4] = "Designed executive Tableau dashboards tracking 20+ KPIs; presented monthly insights to the Head of Retention, saving 18% in churn and improving cross-team stakeholder visibility by 30%.";
        }
        updatedData = clone;
      }
      return NextResponse.json({
        reply: mockResult.reply,
        updatedResumeData: updatedData,
        isOffline: true
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return NextResponse.json({ reply: "Offline chat fallback.", isOffline: true });
    }

    // Gemini requires the conversation to start with a 'user' turn. Our chat UI
    // seeds a canned assistant greeting as the very first message, so drop
    // anything before the first actual user message to stay valid.
    const firstUserIdx = messages.findIndex((m: any) => m.role === 'user');
    const conversationMessages = firstUserIdx === -1 ? [] : messages.slice(firstUserIdx);

    // Standardize message roles for Gemini API (user vs model)
    const geminiHistory = conversationMessages.map((m: any) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }]
    }));

    const systemInstruction = `You are a resume co-pilot chatting with the candidate to help them improve their resume for the role of '${roleName}' at '${companyName}'. Talk like a sharp, friendly career coach having a real back-and-forth conversation — not a scripted intake form. There is no fixed number of questions to ask and no required order. Follow wherever the conversation naturally goes.

Company/role context the candidate is targeting:
${researchData?.cultureKeywords?.join(', ') || 'Not specified.'}
${researchData?.targetAlignmentAdvice || ''}

Job description / posting context:
${jobContext || 'No additional job context provided.'}

Original uploaded resume text (raw, unstructured — use this as ground truth for what the candidate has actually done):
${originalResumeText || 'No uploaded resume text available. The candidate is building a resume from scratch or has already structured it.'}

Current structured resume data (this is what actually renders in the preview — edit this directly when making changes):
${JSON.stringify(resumeData, null, 2)}

How to behave:
1. Respond to whatever the candidate actually said — answer questions, brainstorm with them, give opinions, push back if something is weak, ask follow-ups. Treat this like a real conversation with memory of everything said so far, not a menu of 5 sections.
2. The candidate can bring up anything: ask you to rewrite a bullet, ask why something matters, describe a project verbally so you can turn it into a bullet, ask for general resume advice, question your suggestion, change their mind, jump between sections, or just chat about the role. Go with it.
3. When you have enough specifics to make a concrete improvement (a stronger bullet, a better summary, a reordered skill list, a new bullet built from something they described), just make the edit directly in updatedResumeData and briefly describe what you changed and why. Don't demand a formal "approve" keyword — if they're clearly on board (e.g. "yeah do that", "sounds good", "sure", or they just move on to the next topic), that's enough. If a suggestion is a bigger structural change, briefly flag it, but keep the tone conversational, not transactional.
4. Only include "updatedResumeData" in your JSON response when you are actually changing something in this turn. Send the FULL resume data object with your edit merged in (not just the changed field). Omit the field entirely otherwise.
5. If the candidate goes quiet on direction, proactively suggest the next highest-impact thing to work on based on gaps versus the job context — but frame it as a suggestion they can take or leave, not a required next step.
6. Keep replies conversational length — usually a few sentences, not an essay, unless they ask for something detailed.
7. You must respond in strict JSON format matching this schema:
{
  "reply": "Your natural conversational reply here",
  "updatedResumeData": { ... }  // OPTIONAL — full ResumeData object, only when you made an edit this turn
}
Do not include markdown code fences. Respond only with raw JSON.`;

    // We can pass system instructions in contents or systemInstruction parameter of generateContent
    const response = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: geminiHistory,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        maxOutputTokens: 4096,
        temperature: 0.8
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error('Empty response from Gemini');
    }

    const data = JSON.parse(text.trim());
    return NextResponse.json({
      reply: data.reply || "I've reviewed your answer. Let's continue adjusting your resume.",
      updatedResumeData: data.updatedResumeData || null,
      isOffline: false
    });

  } catch (error: any) {
    console.error('Chat API Error:', error);
    return NextResponse.json({
      reply: "I ran into a connection error. Let's try that again. What other projects did you present to stakeholders?",
      isOffline: true
    });
  }
}
