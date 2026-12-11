import { useEffect, useState } from 'react';
import {
  Check,
  Clipboard,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Mic,
  Pin,
  Plus,
  Search,
  Trash2,
  Volume2,
} from 'lucide-react';
import { ClipboardItem, CodeStack, VoiceNote, VoiceState } from '../types/nova';

interface CommandDeckProps {
  notes: VoiceNote[];
  clipboardItems: ClipboardItem[];
  voiceState: VoiceState;
  speechRecognitionSupported: boolean;
  speechSynthesisSupported: boolean;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onSpeakText: (text: string) => void;
  onAddClipboardItem: (text: string, label: string) => void;
  onTogglePinClipboard: (id: string) => void;
  onDeleteClipboardItem: (id: string) => void;
  onQuickCodePrompt: (prompt: string, stack: CodeStack) => void;
  onToggleListenForNote: () => void;
}

interface BatteryInfo {
  level: number;
  charging: boolean;
}

const SEARCH_ENGINES = [
  { id: 'google', label: 'Google', buildUrl: (q: string) => `https://www.google.com/search?q=${encodeURIComponent(q)}` },
  { id: 'youtube', label: 'YouTube', buildUrl: (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}` },
  { id: 'android', label: 'Android Docs', buildUrl: (q: string) => `https://developer.android.com/s/results?q=${encodeURIComponent(q)}` },
  { id: 'github', label: 'GitHub', buildUrl: (q: string) => `https://github.com/search?q=${encodeURIComponent(q)}` },
  { id: 'stackoverflow', label: 'Stack Overflow', buildUrl: (q: string) => `https://stackoverflow.com/search?q=${encodeURIComponent(q)}` },
  { id: 'mdn', label: 'MDN Docs', buildUrl: (q: string) => `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(q)}` },
];

const QUICK_SITES = [
  { label: 'YouTube', url: 'https://www.youtube.com', desc: 'Video & tutorials' },
  { label: 'Android Developers', url: 'https://developer.android.com', desc: 'Kotlin & Compose docs' },
  { label: 'GitHub', url: 'https://github.com', desc: 'Repositories & gists' },
  { label: 'MDN Web Docs', url: 'https://developer.mozilla.org', desc: 'Web API reference' },
  { label: 'Stack Overflow', url: 'https://stackoverflow.com', desc: 'Developer Q&A' },
  { label: 'Google', url: 'https://www.google.com', desc: 'Web search' },
];

const QUICK_CODE_PRESETS: Array<{ label: string; prompt: string; stack: CodeStack }> = [
  {
    label: 'Android RecyclerView Adapter',
    prompt: 'Create a complete Kotlin RecyclerView Adapter with ViewBinding and DiffUtil for a list of contacts.',
    stack: 'kotlin',
  },
  {
    label: 'Jetpack Compose Profile Card',
    prompt: 'Build a sleek dark-themed Jetpack Compose user profile screen with stats and edit button.',
    stack: 'compose',
  },
  {
    label: 'Glassmorphism Dashboard HTML',
    prompt: 'Build a responsive single-file HTML Tailwind CSS analytics dashboard card with interactive tabs.',
    stack: 'html',
  },
  {
    label: 'React Countdown Timer',
    prompt: 'Build an interactive React TypeScript Pomodoro focus timer component with start, pause, and reset.',
    stack: 'react',
  },
];

export function CommandDeck({
  notes,
  clipboardItems,
  voiceState,
  speechRecognitionSupported,
  speechSynthesisSupported,
  onAddNote,
  onDeleteNote,
  onSpeakText,
  onAddClipboardItem,
  onTogglePinClipboard,
  onDeleteClipboardItem,
  onQuickCodePrompt,
  onToggleListenForNote,
}: CommandDeckProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEngine, setSelectedEngine] = useState(SEARCH_ENGINES[0].id);

  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  const [clipInput, setClipInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [clipboardStatus, setClipboardStatus] = useState<string | null>(null);

  const [battery, setBattery] = useState<BatteryInfo | null>(null);
  const [viewportSize, setViewportSize] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 0,
    h: typeof window !== 'undefined' ? window.innerHeight : 0,
  });
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onResize = () => setViewportSize({ w: window.innerWidth, h: window.innerHeight });
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('resize', onResize);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    if (nav.getBattery) {
      nav.getBattery().then((bat) => {
        setBattery({ level: Math.round(bat.level * 100), charging: bat.charging });
      }).catch(() => {});
    }

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const activeEngine = SEARCH_ENGINES.find((e) => e.id === selectedEngine) || SEARCH_ENGINES[0];
  const searchUrl = searchQuery.trim()
    ? activeEngine.buildUrl(searchQuery.trim())
    : activeEngine.buildUrl('Android Jetpack Compose');

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    onAddNote(noteTitle.trim() || 'Voice Note', noteContent.trim());
    setNoteTitle('');
    setNoteContent('');
  };

  const handleExportNotes = () => {
    const text = notes
      .map(
        (n) =>
          `# ${n.title} (${new Date(n.createdAt).toLocaleString()})\n${n.content}\n`
      )
      .join('\n---\n\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nova-voice-notes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReadSystemClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        onAddClipboardItem(text.trim(), 'From Clipboard');
        setClipboardStatus('Imported from system clipboard.');
      } else {
        setClipboardStatus('System clipboard is empty.');
      }
    } catch {
      setClipboardStatus('Browser denied clipboard read permission. Paste manually below.');
    }
    setTimeout(() => setClipboardStatus(null), 3000);
  };

  const handleCopyClip = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const handleAddClipManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clipInput.trim()) return;
    onAddClipboardItem(clipInput.trim(), 'Saved Snippet');
    setClipInput('');
  };

  const navAny = navigator as Navigator & { deviceMemory?: number };

  return (
    <div className="space-y-6">
      {/* Row 1: Quick Search & Smart Browsing */}
      <section className="nova-glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Quick Action Command Deck
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Smart browsing · System diagnostics · Clipboard manager · Voice notes
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {SEARCH_ENGINES.map((engine) => (
              <button
                key={engine.id}
                type="button"
                onClick={() => setSelectedEngine(engine.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  selectedEngine === engine.id
                    ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {engine.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search ${activeEngine.label} (e.g. RecyclerView DiffUtil)...`}
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
              />
            </div>

            <a
              href={searchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 font-semibold text-xs hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <span>Search {activeEngine.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
          {QUICK_SITES.map((site) => (
            <a
              key={site.label}
              href={site.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-xl border border-white/10 bg-slate-900/60 hover:border-cyan-400/40 hover:bg-slate-800/70 p-3 transition-colors flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200 group-hover:text-cyan-200 truncate">
                  {site.label}
                </span>
                <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-300 shrink-0" />
              </div>
              <span className="text-[11px] text-slate-400 mt-1 truncate">{site.desc}</span>
            </a>
          ))}
        </div>
      </section>

      {/* Row 2: System Info + Quick Code Generator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* System Info */}
        <section className="lg:col-span-5 nova-glass rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Cpu className="w-4 h-4 text-cyan-300" />
              <h2 className="font-display text-lg font-semibold text-slate-100">
                System Diagnostics
              </h2>
            </div>

            <dl className="divide-y divide-white/8 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Network State</dt>
                <dd className="font-mono text-slate-200">
                  {isOnline ? 'Online' : 'Offline'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Logical CPU Cores</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {navigator.hardwareConcurrency || 'N/A'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Device Memory</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {navAny.deviceMemory ? `${navAny.deviceMemory} GB` : 'Restricted'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Viewport / Screen</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {viewportSize.w}×{viewportSize.h} · {window.screen.width}×{window.screen.height}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Battery</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {battery ? `${battery.level}% (${battery.charging ? 'Charging' : 'On battery'})` : 'Unavailable'}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-400">Speech Recognition / TTS</dt>
                <dd className="font-mono text-slate-200">
                  {speechRecognitionSupported ? 'Ready' : 'Unsupported'} / {speechSynthesisSupported ? 'Ready' : 'Unsupported'}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Quick Code Generator */}
        <section className="lg:col-span-7 nova-glass rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Code2 className="w-4 h-4 text-violet-300" />
              <h2 className="font-display text-lg font-semibold text-slate-100">
                One-Tap Code Generator
              </h2>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Launch NOVA directly into Code Studio with production Android or Web prompts.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {QUICK_CODE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onQuickCodePrompt(preset.prompt, preset.stack)}
                  className="text-left rounded-xl border border-white/10 bg-slate-900/65 hover:border-violet-400/50 hover:bg-slate-800/75 p-4 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-slate-100">
                      {preset.label}
                    </span>
                    <span className="text-[11px] font-mono text-violet-300 uppercase">
                      {preset.stack}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                    {preset.prompt}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Row 3: Clipboard Manager + Voice Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Clipboard Manager */}
        <section className="lg:col-span-6 nova-glass rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Clipboard className="w-4 h-4 text-cyan-300" />
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Clipboard Manager
              </h2>
            </div>

            <button
              type="button"
              onClick={handleReadSystemClipboard}
              className="px-3 py-1.5 rounded-lg border border-white/10 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-400/50 transition-colors whitespace-nowrap"
            >
              Read Clipboard
            </button>
          </div>

          {clipboardStatus && (
            <p className="text-xs text-cyan-300 mb-3">{clipboardStatus}</p>
          )}

          <form onSubmit={handleAddClipManual} className="flex gap-2 mb-4">
            <input
              type="text"
              value={clipInput}
              onChange={(e) => setClipInput(e.target.value)}
              placeholder="Save snippet, URL, or command..."
              className="flex-1 h-10 px-3.5 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
            <button
              type="submit"
              disabled={!clipInput.trim()}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-medium hover:bg-cyan-500/30 disabled:opacity-40 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>
          </form>

          <div className="flex-1 space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {clipboardItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No saved clipboard snippets yet.
              </p>
            ) : (
              clipboardItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/8 bg-slate-900/60 p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-mono text-slate-200 break-all line-clamp-2">
                      {item.text}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      {item.label} · {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTogglePinClipboard(item.id)}
                      aria-label="Pin snippet"
                      className={`p-1.5 rounded-lg transition-colors ${
                        item.pinned ? 'text-cyan-300 bg-cyan-500/15' : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyClip(item.id, item.text)}
                      aria-label="Copy snippet"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 transition-colors"
                    >
                      {copiedId === item.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteClipboardItem(item.id)}
                      aria-label="Delete snippet"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Voice Notes */}
        <section className="lg:col-span-6 nova-glass rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-violet-300" />
              <h2 className="font-display text-lg font-semibold text-slate-100">
                Voice Notes
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleListenForNote}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                  voiceState === 'listening'
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-white/10 text-slate-200 hover:border-cyan-400/50'
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Dictate Note</span>
              </button>

              {notes.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportNotes}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-slate-900 text-xs font-medium text-slate-300 hover:border-violet-400/50 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleSaveNote} className="space-y-2 mb-4">
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (optional)"
              className="w-full h-9 px-3.5 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Type a quick note or say 'Take a note: ...' in Voice Hub"
                className="flex-1 h-10 px-3.5 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
              />
              <button
                type="submit"
                disabled={!noteContent.trim()}
                className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-medium hover:bg-violet-500/30 disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </form>

          <div className="flex-1 space-y-2.5 max-h-56 overflow-y-auto pr-1">
            {notes.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                No voice notes saved yet.
              </p>
            ) : (
              notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl border border-white/8 bg-slate-900/60 p-3 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xs font-semibold text-slate-200 truncate">
                      {note.title}
                    </h3>
                    <p className="text-xs text-slate-300 mt-1 break-words">
                      {note.content}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                      {new Date(note.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSpeakText(`${note.title}. ${note.content}`)}
                      aria-label="Read note aloud"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-300 transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(note.id)}
                      aria-label="Delete note"
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-300 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
