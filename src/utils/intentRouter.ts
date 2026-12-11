import { CodeArtifact, CodeStack, NovaMood, SmartActionLink, WorkspaceTab } from '../types/nova';

export interface ParsedIntent {
  type: 'browse' | 'switch_tab' | 'open_settings' | 'save_note' | 'clear_chat' | 'ai_query';
  actionLink?: SmartActionLink;
  targetTab?: WorkspaceTab;
  noteContent?: string;
  spokenAck?: string;
  mood?: NovaMood;
}

const KNOWN_SITES: Array<{ keywords: string[]; label: string; url: string; platform: SmartActionLink['platform'] }> = [
  { keywords: ['youtube', 'yt'], label: 'YouTube', url: 'https://www.youtube.com', platform: 'youtube' },
  { keywords: ['google'], label: 'Google', url: 'https://www.google.com', platform: 'google' },
  { keywords: ['github'], label: 'GitHub', url: 'https://github.com', platform: 'github' },
  { keywords: ['stack overflow', 'stackoverflow'], label: 'Stack Overflow', url: 'https://stackoverflow.com', platform: 'web' },
  { keywords: ['android developers', 'android docs', 'developer android'], label: 'Android Developers', url: 'https://developer.android.com', platform: 'android' },
  { keywords: ['mdn', 'mozilla docs'], label: 'MDN Web Docs', url: 'https://developer.mozilla.org', platform: 'web' },
  { keywords: ['gmail'], label: 'Gmail', url: 'https://mail.google.com', platform: 'google' },
  { keywords: ['react docs', 'react dev'], label: 'React Docs', url: 'https://react.dev', platform: 'web' },
  { keywords: ['kotlin docs', 'kotlinlang'], label: 'Kotlin Docs', url: 'https://kotlinlang.org/docs/home.html', platform: 'android' },
];

export function parseUserIntent(input: string): ParsedIntent {
  const raw = input.trim();
  const lower = raw.toLowerCase();

  // Workspace navigation commands
  if (/^(open|show|go to|switch to)\s+(the\s+)?(code\s*(studio|workspace|editor)|preview)$/i.test(lower)) {
    return {
      type: 'switch_tab',
      targetTab: 'code',
      mood: 'excited',
      spokenAck: 'Ooh, coding time! Opening Code Studio, Sir. Let us build something so clean it makes senior engineers weep.',
    };
  }
  if (/^(open|show|go to|switch to)\s+(the\s+)?(command\s*deck|commands|tools|notes|clipboard|system\s*info)$/i.test(lower)) {
    return {
      type: 'switch_tab',
      targetTab: 'deck',
      mood: 'warm',
      spokenAck: 'Right away, Sir. Switching to your Command Deck—all systems and my mild sarcasm are ready.',
    };
  }
  if (/^(open|show|go to|switch to)\s+(the\s+)?(bridge\s*mode|adb|powershell|terminal)$/i.test(lower)) {
    return {
      type: 'switch_tab',
      targetTab: 'bridge',
      mood: 'sassy',
      spokenAck: 'Opening Bridge Mode, Sir. Just promise me you will not accidentally delete System32 today, okay?',
    };
  }
  if (/^(open|show)\s+(the\s+)?(settings|api\s*key|voice\s*settings)$/i.test(lower)) {
    return {
      type: 'open_settings',
      mood: 'curious',
      spokenAck: 'Opening NOVA settings, Sir. Tweaking my brain and voice knobs, are we?',
    };
  }
  if (/^(clear|reset)\s+(the\s+)?(chat|conversation|history)$/i.test(lower)) {
    return {
      type: 'clear_chat',
      mood: 'amused',
      spokenAck: 'Poof! Conversation wiped clean, Sir. Whatever we talked about, I officially saw nothing.',
    };
  }

  // Voice Note command
  const noteMatch = raw.match(/^(?:take|save|add|create)\s+(?:a\s+)?(?:voice\s+)?note[:\s]+(.+)$/i);
  if (noteMatch?.[1]) {
    return {
      type: 'save_note',
      noteContent: noteMatch[1].trim(),
      mood: 'amused',
      spokenAck: 'Got it! Saved to your voice notes, Sir. Good thing you have me around to remember stuff.',
    };
  }

  // Search YouTube
  const ytSearch = raw.match(/^(?:search|find|look up|play)\s+(?:on\s+)?youtube\s+(?:for\s+)?(.+)$/i);
  if (ytSearch?.[1]) {
    const query = ytSearch[1].trim();
    return {
      type: 'browse',
      actionLink: {
        label: `Search YouTube: "${query}"`,
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        platform: 'youtube',
        query,
      },
      spokenAck: `Queued up YouTube for ${query}, Sir. Tap Launch below—and promise me this won't turn into a 3-hour rabbit hole.`,
    };
  }

  // Search Android Docs
  const androidSearch = raw.match(/^(?:search|find|look up)\s+android(?:\s+docs|\s+developers)?\s+(?:for\s+)?(.+)$/i);
  if (androidSearch?.[1]) {
    const query = androidSearch[1].trim();
    return {
      type: 'browse',
      actionLink: {
        label: `Search Android Docs: "${query}"`,
        url: `https://developer.android.com/s/results?q=${encodeURIComponent(query)}`,
        platform: 'android',
        query,
      },
      spokenAck: `Found the Android Developers docs for ${query}, Sir. Tap Launch before Gradle decides to rebuild again.`,
    };
  }

  // Search Google
  const googleSearch = raw.match(/^(?:search|google|look up)\s+(?:on\s+google\s+)?(?:for\s+)?(.+)$/i);
  if (googleSearch?.[1] && !lower.includes('code') && !lower.includes('write') && !lower.includes('generate')) {
    const query = googleSearch[1].trim();
    return {
      type: 'browse',
      actionLink: {
        label: `Search Google: "${query}"`,
        url: `https://www.google.com/search?q=${encodeURIComponent(query)}`,
        platform: 'google',
        query,
      },
      spokenAck: `Prepared a Google search for ${query}, Sir. Tap Launch below—I did the typing so you don't have to.`,
    };
  }

  // Direct "Open <site>"
  const openSiteMatch = raw.match(/^(?:open|launch|go to|visit)\s+(.+)$/i);
  if (openSiteMatch?.[1]) {
    const target = openSiteMatch[1].trim().toLowerCase();
    const matchedSite = KNOWN_SITES.find((site) =>
      site.keywords.some((kw) => target === kw || target.includes(kw))
    );
    if (matchedSite) {
      return {
        type: 'browse',
        actionLink: {
          label: `Open ${matchedSite.label}`,
          url: matchedSite.url,
          platform: matchedSite.platform,
        },
        spokenAck: `Your portal to ${matchedSite.label} is ready, Sir. Tap Launch to teleport there.`,
      };
    }

    // Domain-like input e.g. "open vercel.com"
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(target)) {
      const url = target.startsWith('http') ? target : `https://${target}`;
      return {
        type: 'browse',
        actionLink: {
          label: `Open ${target}`,
          url,
          platform: 'web',
        },
        spokenAck: `Link for ${target} is locked and loaded, Sir. Tap Launch when ready.`,
      };
    }
  }

  return { type: 'ai_query' };
}

function mapLangToStack(lang: string, code: string): { stack: CodeStack; filename: string } {
  const normalized = lang.toLowerCase().trim();
  if (normalized === 'html' || normalized === 'htm') {
    return { stack: 'html', filename: 'index.html' };
  }
  if (normalized === 'tsx' || normalized === 'jsx' || normalized === 'react') {
    return { stack: 'react', filename: 'Component.tsx' };
  }
  if (normalized === 'xml') {
    return { stack: 'xml', filename: 'activity_main.xml' };
  }
  if (normalized === 'kotlin' || normalized === 'kt') {
    if (code.includes('@Composable') || code.includes('androidx.compose')) {
      return { stack: 'compose', filename: 'MainScreen.kt' };
    }
    return { stack: 'kotlin', filename: 'MainActivity.kt' };
  }
  if (code.includes('<!DOCTYPE html') || code.includes('<html')) {
    return { stack: 'html', filename: 'index.html' };
  }
  if (code.includes('@Composable')) {
    return { stack: 'compose', filename: 'MainScreen.kt' };
  }
  if (code.includes('xmlns:android')) {
    return { stack: 'xml', filename: 'layout_main.xml' };
  }
  if (code.includes('export default function') || code.includes('import React')) {
    return { stack: 'react', filename: 'App.tsx' };
  }
  return { stack: 'html', filename: 'snippet.html' };
}

export function extractCodeArtifacts(markdown: string, promptHint = 'Generated Code'): CodeArtifact[] {
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  const artifacts: CodeArtifact[] = [];
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = regex.exec(markdown)) !== null) {
    const lang = match[1] || '';
    const code = match[2].trim();
    if (!code || code.length < 16) continue;

    // Ignore pure bash/powershell/adb quick blocks when user asked for code? Keep only web/android unless explicit
    const lowerLang = lang.toLowerCase();
    if (['bash', 'sh', 'powershell', 'ps1', 'cmd', 'batch'].includes(lowerLang)) {
      continue;
    }

    const { stack, filename } = mapLangToStack(lang, code);
    const shortTitle =
      promptHint.length > 42 ? `${promptHint.slice(0, 42).trim()}...` : promptHint;

    artifacts.push({
      id: `art-${Date.now()}-${index++}`,
      title: index > 1 ? `${shortTitle} (${index})` : shortTitle,
      stack,
      code,
      filename,
      createdAt: Date.now(),
    });
  }

  return artifacts;
}

export function buildSpokenSummary(markdown: string): string {
  // Replace large code blocks with a friendly spoken note so TTS stays natural
  let clean = markdown.replace(/```[\s\S]*?```/g, ' I have placed the complete code in your Code Studio workspace. ');
  // Strip markdown formatting characters
  clean = clean
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s+/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  if (clean.length > 480) {
    const cutoff = clean.lastIndexOf('.', 460);
    return cutoff > 160 ? clean.slice(0, cutoff + 1) : `${clean.slice(0, 460)}...`;
  }
  return clean;
}

export function extractMoodAndCleanText(rawText: string): {
  mood: NovaMood;
  cleanText: string;
} {
  const match = rawText.match(/^\s*\[MOOD:(warm|amused|curious|thoughtful|excited|sassy)\]\s*/i);
  let mood: NovaMood = 'warm';
  let cleanText = rawText;

  if (match) {
    mood = match[1].toLowerCase() as NovaMood;
    cleanText = rawText.slice(match[0].length);
  } else {
    const lower = rawText.toLowerCase();
    if (/(haha|hehe|lol|joke|funny|হাহা|মজা|কৌতুক)/i.test(lower)) mood = 'amused';
    else if (/(hmm|let me think|ভাবছি|হুমম)/i.test(lower)) mood = 'thoughtful';
    else if (/(impostor|sorry|not my sir|স্যার নন|সতর্ক)/i.test(lower)) mood = 'sassy';
    else if (/(awesome|yay|boom|বাহ|দারুণ|!)/i.test(lower)) mood = 'excited';
    else if (rawText.includes('?')) mood = 'curious';
  }

  return {
    mood,
    cleanText: cleanText.replace(/\[MOOD:[a-z]+\]\s*/gi, ''),
  };
}
