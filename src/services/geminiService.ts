import { GoogleGenAI } from '@google/genai';
import { ChatMessage, CodeStack, NovaModelId, SpeechLanguage } from '../types/nova';

const NOVA_SYSTEM_INSTRUCTION = `You are NOVA, a calm, articulate, futuristic female AI voice and full-stack developer assistant specialized in Android (Kotlin, XML, Jetpack Compose) and Web (HTML, CSS, Tailwind, React, TypeScript).

Response guidelines:
1. Keep spoken explanations concise, warm, and natural (2-4 sentences) before or after any code block so they sound great when read aloud.
2. Respond in the user's language (English or Bengali) naturally. If the user speaks or writes in Bengali, reply naturally in clear Bengali while keeping code and technical terms accurate.
3. When asked to build or generate UI, components, or screens:
   - For Web requests, prefer a single self-contained HTML document (with Tailwind CDN \`https://cdn.tailwindcss.com\` if helpful) in a \`\`\`html code block so the user gets an instant live preview, OR a clean React TSX component in a \`\`\`tsx block if React is specifically requested.
   - For Android requests, provide clean, production-ready \`\`\`kotlin (Jetpack Compose or Activity/Adapter) or \`\`\`xml layout code blocks.
4. For ADB or Windows PowerShell/CMD requests, provide accurate, safe, ready-to-run commands in \`\`\`bash or \`\`\`powershell blocks with a brief warning if a command modifies device state.
5. Never invent fake status logs or placeholders—always output complete, working code.`;

function mapErrorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('400')) {
    return 'Your Gemini API key appears invalid. Open Settings to verify your key.';
  }
  if (lower.includes('permission_denied') || lower.includes('403')) {
    return 'Access denied (403). Check that your Gemini API key has Generative Language API enabled.';
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return 'Rate limit or quota reached (429). Try switching to gemini-4-hydrogen in Settings or check your quota.';
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return 'Selected Gemini model was not found. Switch to gemini-4-hydrogen in Settings.';
  }
  return `Gemini request failed: ${msg}`;
}

export async function streamNovaResponse(params: {
  apiKey: string;
  model: NovaModelId;
  prompt: string;
  history: ChatMessage[];
  speechLang: SpeechLanguage;
  preferredStack?: CodeStack;
  onChunk: (partialText: string) => void;
}): Promise<string> {
  const { apiKey, model, prompt, history, speechLang, preferredStack, onChunk } = params;

  if (!apiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

  const recentTurns = history
    .filter((m) => !m.error)
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'NOVA'}: ${m.text}`)
    .join('\n\n');

  const stackHint = preferredStack
    ? `\nContext: User is currently viewing the ${preferredStack.toUpperCase()} tab in Code Studio.`
    : '';
  const langHint =
    speechLang.startsWith('bn')
      ? '\nVoice language preference: Bengali (বাংলা) unless the user asks in English.'
      : '';

  const fullPrompt = `${recentTurns ? `Recent conversation:\n${recentTurns}\n\n` : ''}User: ${prompt}${stackHint}${langHint}`;

  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents: fullPrompt,
      config: {
        systemInstruction: NOVA_SYSTEM_INSTRUCTION,
      },
    });

    let accumulated = '';
    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        accumulated += text;
        onChunk(accumulated);
      }
    }
    return accumulated || 'I processed your request, but no text output was returned.';
  } catch (err) {
    throw new Error(mapErrorMessage(err));
  }
}

export async function generateBridgeCommandWithAI(params: {
  apiKey: string;
  model: NovaModelId;
  platform: 'adb' | 'powershell' | 'cmd';
  goal: string;
}): Promise<{ command: string; explanation: string }> {
  const { apiKey, model, platform, goal } = params;
  if (!apiKey.trim()) {
    throw new Error('NO_API_KEY');
  }

  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Generate an exact, safe, ready-to-run ${platform.toUpperCase()} command for this task: "${goal}".
Respond in two clear parts:
COMMAND: <the single line or short multi-line command without backticks>
NOTES: <one short sentence explaining what it does and any placeholder to adjust>`,
      config: {
        systemInstruction:
          'You are an expert Android ADB and Windows PowerShell/CMD systems engineer. Output accurate, non-destructive commands.',
      },
    });

    const raw = (response.text ?? '').trim();
    const cmdMatch = raw.match(/COMMAND:\s*([\s\S]*?)(?:\nNOTES:|$)/i);
    const notesMatch = raw.match(/NOTES:\s*([\s\S]*)$/i);

    const command = (cmdMatch?.[1] ?? raw)
      .replace(/^```[a-z]*\n?/i, '')
      .replace(/```$/i, '')
      .trim();
    const explanation = (notesMatch?.[1] ?? 'Ready to copy and execute in your terminal.').trim();

    return { command, explanation };
  } catch (err) {
    throw new Error(mapErrorMessage(err));
  }
}

export async function verifyGeminiApiKey(apiKey: string, model: NovaModelId): Promise<boolean> {
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const response = await ai.models.generateContent({
    model,
    contents: 'Reply with the single word: Ready',
  });
  return Boolean(response.text);
}
