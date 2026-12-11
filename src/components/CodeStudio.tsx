import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Mic,
  Monitor,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { CodeArtifact, CodeStack, VoiceState } from '../types/nova';

interface CodeStudioProps {
  artifacts: CodeArtifact[];
  activeArtifactId: string | null;
  voiceState: VoiceState;
  isGenerating: boolean;
  onSelectArtifact: (id: string) => void;
  onUpdateArtifactCode: (id: string, newCode: string) => void;
  onCreateBlankOrTemplate: (stack: CodeStack) => void;
  onGenerateCodePrompt: (prompt: string, stack: CodeStack) => void;
  onToggleListen: () => void;
}

const STACK_OPTIONS: Array<{ id: CodeStack; label: string; ext: string }> = [
  { id: 'html', label: 'HTML / Web', ext: 'html' },
  { id: 'react', label: 'React TSX', ext: 'tsx' },
  { id: 'kotlin', label: 'Kotlin', ext: 'kt' },
  { id: 'xml', label: 'Android XML', ext: 'xml' },
  { id: 'compose', label: 'Jetpack Compose', ext: 'kt' },
];

const DEFAULT_TEMPLATES: Record<CodeStack, { filename: string; code: string }> = {
  html: {
    filename: 'index.html',
    code: `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
  <div class="max-w-md w-full rounded-2xl border border-cyan-400/20 bg-slate-900/80 p-6 shadow-2xl">
    <p class="text-xs font-medium text-cyan-300 tracking-wide">NOVA Live Sandbox</p>
    <h1 class="mt-2 text-2xl font-bold tracking-tight">Cybernetic UI Ready</h1>
    <p class="mt-2 text-sm text-slate-400 leading-relaxed">
      Ask NOVA by voice or text to generate custom HTML, Tailwind, React, or Android layouts.
    </p>
    <button onclick="this.textContent='Action Confirmed'" class="mt-5 w-full py-2.5 px-4 rounded-xl bg-cyan-400 text-slate-950 font-semibold text-sm hover:bg-cyan-300 transition">
      Test Interaction
    </button>
  </div>
</body>
</html>`,
  },
  react: {
    filename: 'FeatureCard.tsx',
    code: `import React, { useState } from 'react';

export default function FeatureCard() {
  const [active, setActive] = useState(false);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-sm w-full rounded-2xl border border-violet-400/25 bg-slate-900 p-6">
        <h2 className="text-xl font-semibold text-white">NOVA React Component</h2>
        <p className="mt-2 text-sm text-slate-400">
          State toggled: {active ? 'Active' : 'Standby'}
        </p>
        <button
          onClick={() => setActive(!active)}
          className="mt-4 px-4 py-2 rounded-lg bg-violet-500 text-white text-sm font-medium hover:bg-violet-400"
        >
          Toggle State
        </button>
      </div>
    </div>
  );
}`,
  },
  kotlin: {
    filename: 'MainActivity.kt',
    code: `package com.nova.assistant

import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.button.MaterialButton

class MainActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        val actionButton = findViewById<MaterialButton>(R.id.btnExecute)
        actionButton.setOnClickListener {
            Toast.makeText(this, "NOVA Android Action Ready", Toast.LENGTH_SHORT).show()
        }
    }
}`,
  },
  xml: {
    filename: 'activity_main.xml',
    code: `<?xml version="1.0" encoding="utf-8"?>
<androidx.constraintlayout.widget.ConstraintLayout
    xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#060913"
    android:padding="24dp">

    <TextView
        android:id="@+id/titleText"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:text="NOVA Android Workspace"
        android:textColor="#F1F5F9"
        android:textSize="22sp"
        android:textStyle="bold"
        app:layout_constraintTop_toTopOf="parent"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintEnd_toEndOf="parent" />

    <com.google.android.material.button.MaterialButton
        android:id="@+id/btnExecute"
        android:layout_width="0dp"
        android:layout_height="52dp"
        android:layout_marginTop="20dp"
        android:text="Run Action"
        app:backgroundTint="#22D3EE"
        android:textColor="#060913"
        app:layout_constraintTop_toBottomOf="@id/titleText"
        app:layout_constraintStart_toStartOf="parent"
        app:layout_constraintEnd_toEndOf="parent" />

</androidx.constraintlayout.widget.ConstraintLayout>`,
  },
  compose: {
    filename: 'NovaScreen.kt',
    code: `package com.nova.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Composable
fun NovaScreen() {
    var status by remember { mutableStateOf("Ready") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF060913))
            .padding(24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text(
            text = "NOVA Jetpack Compose",
            style = MaterialTheme.typography.headlineSmall,
            color = Color(0xFFF1F5F9)
        )
        Text(
            text = "Current state: $status",
            color = Color(0xFF22D3EE)
        )
        Button(
            onClick = { status = "Command Executed" },
            shape = RoundedCornerShape(12.dp)
        ) {
            Text("Execute")
        }
    }
}`,
  },
};

function buildLiveHtmlSrcDoc(stack: CodeStack, code: string): string {
  if (stack === 'html') {
    if (code.toLowerCase().includes('<html') || code.toLowerCase().includes('<!doctype')) {
      return code;
    }
    return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 p-4">
${code}
</body>
</html>`;
  }

  if (stack === 'react') {
    // Clean React JSX/TSX preview using standalone React + Babel UMD inside sandboxed iframe
    const sanitized = code
      .replace(/^import\s+.*?from\s+['"].*?['"];?\s*$/gm, '')
      .replace(/export\s+default\s+function\s+([A-Za-z0-9_]+)/, 'function App')
      .replace(/export\s+default\s+/, 'const App = ');

    return `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
</head>
<body class="bg-slate-950 text-slate-100">
  <div id="root"></div>
  <script type="text/babel" data-presets="react,typescript">
    const { useState, useEffect, useMemo, useRef, useCallback } = React;
    ${sanitized}
    const rootEl = document.getElementById('root');
    if (typeof App !== 'undefined') {
      ReactDOM.createRoot(rootEl).render(<App />);
    } else {
      rootEl.innerHTML = '<div style="padding:24px;color:#94a3b8;font-family:sans-serif">Export a default React component to preview it live.</div>';
    }
  </script>
</body>
</html>`;
  }

  return '';
}

export function CodeStudio({
  artifacts,
  activeArtifactId,
  voiceState,
  isGenerating,
  onSelectArtifact,
  onUpdateArtifactCode,
  onCreateBlankOrTemplate,
  onGenerateCodePrompt,
  onToggleListen,
}: CodeStudioProps) {
  const [selectedStack, setSelectedStack] = useState<CodeStack>('html');
  const [templateDrafts, setTemplateDrafts] = useState<Record<CodeStack, string>>({
    html: DEFAULT_TEMPLATES.html.code,
    react: DEFAULT_TEMPLATES.react.code,
    kotlin: DEFAULT_TEMPLATES.kotlin.code,
    xml: DEFAULT_TEMPLATES.xml.code,
    compose: DEFAULT_TEMPLATES.compose.code,
  });
  const [promptInput, setPromptInput] = useState('');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [copied, setCopied] = useState(false);

  const activeArtifact = useMemo(
    () => artifacts.find((a) => a.id === activeArtifactId) || null,
    [artifacts, activeArtifactId]
  );

  useEffect(() => {
    if (activeArtifact) {
      setSelectedStack(activeArtifact.stack);
    }
  }, [activeArtifact?.id, activeArtifact?.stack]);

  const currentCode = activeArtifact
    ? activeArtifact.code
    : templateDrafts[selectedStack];

  const currentFilename = activeArtifact
    ? activeArtifact.filename
    : DEFAULT_TEMPLATES[selectedStack].filename;

  const currentStack = activeArtifact ? activeArtifact.stack : selectedStack;
  const supportsWebPreview = currentStack === 'html' || currentStack === 'react';

  const liveSrcDoc = useMemo(
    () => (supportsWebPreview ? buildLiveHtmlSrcDoc(currentStack, currentCode) : ''),
    [supportsWebPreview, currentStack, currentCode]
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownload = () => {
    const blob = new Blob([currentCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = currentFilename;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || isGenerating) return;
    onGenerateCodePrompt(promptInput.trim(), selectedStack);
    setPromptInput('');
  };

  return (
    <div className="space-y-4">
      {/* Studio Controls & AI Generator Bar */}
      <div className="nova-glass rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Code & Preview Studio
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Android (Kotlin · XML · Jetpack Compose) and Web (HTML · React TSX)
            </p>
          </div>

          {/* Stack Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-950/70 border border-white/10">
            {STACK_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedStack(opt.id);
                  if (!activeArtifact || activeArtifact.stack !== opt.id) {
                    onCreateBlankOrTemplate(opt.id);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  currentStack === opt.id
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Direct Voice/Text Code Prompt */}
        <form onSubmit={handleGenerate} className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleListen}
            aria-label="Speak code request"
            className={`flex items-center justify-center w-10 h-10 rounded-xl border shrink-0 transition-colors ${
              voiceState === 'listening'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/50'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder={`Describe ${STACK_OPTIONS.find((s) => s.id === selectedStack)?.label} code to generate...`}
            className="flex-1 h-10 px-4 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
          />

          <button
            type="submit"
            disabled={!promptInput.trim() || isGenerating}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 font-semibold text-xs hover:opacity-95 disabled:opacity-40 transition-opacity whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isGenerating ? 'Generating...' : 'Generate'}</span>
          </button>
        </form>

        {/* Artifact History Tabs */}
        {artifacts.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[11px] text-slate-400 whitespace-nowrap shrink-0">
              Workspace files:
            </span>
            {artifacts.map((art) => (
              <button
                key={art.id}
                type="button"
                onClick={() => onSelectArtifact(art.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 ${
                  activeArtifact?.id === art.id
                    ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                    : 'bg-slate-900/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>{art.filename}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Split-Screen Editor + Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        {/* Left: Code Editor */}
        <div className="nova-glass rounded-2xl flex flex-col overflow-hidden min-h-[480px]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3 bg-slate-950/60">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-mono truncate">
              <span>{currentFilename}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className="text-slate-400 tabular-nums">
                {currentCode.split('\n').length} lines
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-400/50 transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/10 bg-slate-900 text-xs font-medium text-slate-200 hover:border-violet-400/50 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          <textarea
            value={currentCode}
            onChange={(e) => {
              if (activeArtifact) {
                onUpdateArtifactCode(activeArtifact.id, e.target.value);
              } else {
                setTemplateDrafts((prev) => ({
                  ...prev,
                  [selectedStack]: e.target.value,
                }));
              }
            }}
            spellCheck={false}
            aria-label="Code editor"
            className="code-editor flex-1 w-full p-4 bg-[#070b17] text-slate-200 text-xs sm:text-[13px] leading-relaxed resize-none focus:outline-none min-h-[430px]"
          />
        </div>

        {/* Right: Live Preview or Android Inspection */}
        <div className="nova-glass rounded-2xl flex flex-col overflow-hidden min-h-[480px]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3 bg-slate-950/60">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <Eye className="w-3.5 h-3.5 text-cyan-300" />
              <span>
                {supportsWebPreview ? 'Live HTML Preview' : 'Android Target Inspector'}
              </span>
            </div>

            {supportsWebPreview && (
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-white/10">
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  aria-label="Desktop preview width"
                  className={`p-1.5 rounded-md transition-colors ${
                    previewViewport === 'desktop'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  aria-label="Mobile preview width"
                  className={`p-1.5 rounded-md transition-colors ${
                    previewViewport === 'mobile'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 bg-[#050811] flex items-center justify-center p-4 overflow-auto">
            {supportsWebPreview ? (
              <iframe
                title="NOVA Live Preview"
                sandbox="allow-scripts"
                srcDoc={liveSrcDoc}
                className={`bg-white rounded-xl border border-white/10 transition-all duration-200 ${
                  previewViewport === 'mobile'
                    ? 'w-[375px] h-[520px]'
                    : 'w-full h-full min-h-[420px]'
                }`}
              />
            ) : (
              <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900/75 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-slate-100">
                    {currentStack === 'compose'
                      ? 'Jetpack Compose Module'
                      : currentStack === 'xml'
                      ? 'Android View XML Layout'
                      : 'Kotlin Android Class'}
                  </h3>
                  <span className="text-xs font-mono text-violet-300">
                    {currentFilename}
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Native Android code runs inside Android Studio or Gradle builds. Use one-click Copy or Export to drop this file straight into your project source tree.
                </p>

                <div className="space-y-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Detected Package / Root</span>
                    <span className="font-mono text-cyan-300">
                      {currentCode.match(/package\s+([\w.]+)/)?.[1] ||
                        (currentStack === 'xml' ? 'res/layout' : 'com.nova.app')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Lines of Code</span>
                    <span className="font-mono tabular-nums">
                      {currentCode.split('\n').length}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="w-full py-2.5 px-4 rounded-xl bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-medium hover:bg-violet-500/30 transition-colors"
                >
                  {copied ? 'Copied to Clipboard' : 'Copy for Android Studio'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
