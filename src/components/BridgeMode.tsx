import { useMemo, useState } from 'react';
import { Check, Copy, Laptop, Smartphone, Sparkles, Terminal } from 'lucide-react';
import { BridgeCommand } from '../types/nova';

interface BridgeModeProps {
  hasApiKey: boolean;
  onGenerateAiCommand: (
    platform: 'adb' | 'powershell' | 'cmd',
    goal: string
  ) => Promise<{ command: string; explanation: string }>;
  onSaveToClipboard: (text: string, label: string) => void;
  onOpenSettings: () => void;
}

const BRIDGE_LIBRARY: BridgeCommand[] = [
  // ADB Android Commands
  {
    id: 'adb-devices',
    title: 'List Connected Devices',
    description: 'Verify USB or wireless ADB device serials and authorization status.',
    platform: 'adb',
    category: 'Connection',
    template: 'adb devices -l',
  },
  {
    id: 'adb-wireless',
    title: 'Connect Wireless Debugging',
    description: 'Pair and connect to Android device over Wi-Fi without USB cable.',
    platform: 'adb',
    category: 'Connection',
    template: 'adb tcpip 5555 && adb connect {{deviceIp}}:5555',
  },
  {
    id: 'adb-install',
    title: 'Install Debug APK (Replace)',
    description: 'Install or update an APK package on the connected Android phone.',
    platform: 'adb',
    category: 'App Control',
    template: 'adb install -r "{{apkPath}}"',
  },
  {
    id: 'adb-clear-data',
    title: 'Clear App Cache & Storage',
    description: 'Reset app preferences and local storage for clean testing.',
    platform: 'adb',
    category: 'App Control',
    template: 'adb shell pm clear {{packageId}}',
  },
  {
    id: 'adb-launch',
    title: 'Launch App Main Activity',
    description: 'Start the target application directly from terminal.',
    platform: 'adb',
    category: 'App Control',
    template: 'adb shell monkey -p {{packageId}} -c android.intent.category.LAUNCHER 1',
  },
  {
    id: 'adb-logcat',
    title: 'Filter Logcat Errors',
    description: 'Stream live Android runtime errors and exceptions.',
    platform: 'adb',
    category: 'Diagnostics',
    template: 'adb logcat *:E',
  },
  {
    id: 'adb-screenshot',
    title: 'Capture Phone Screenshot to PC',
    description: 'Take a screenshot on Android and pull it to the current folder.',
    platform: 'adb',
    category: 'Media & Files',
    template: 'adb exec-out screencap -p > android_screen.png',
  },
  {
    id: 'adb-battery',
    title: 'Inspect Battery & Power Stats',
    description: 'Print current battery level, temperature, and charging status.',
    platform: 'adb',
    category: 'Diagnostics',
    template: 'adb shell dumpsys battery',
  },

  // PowerShell PC Commands
  {
    id: 'ps-port-find',
    title: 'Find Process Using Port',
    description: 'Identify which Windows process is listening on a specific TCP port.',
    platform: 'powershell',
    category: 'Network',
    template: 'Get-NetTCPConnection -LocalPort {{port}} | Select-Object LocalPort, State, OwningProcess',
  },
  {
    id: 'ps-port-kill',
    title: 'Stop Process on Port',
    description: 'Terminate the process occupying the specified local port.',
    platform: 'powershell',
    category: 'Network',
    template: 'Get-NetTCPConnection -LocalPort {{port}} | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }',
  },
  {
    id: 'ps-sysinfo',
    title: 'Hardware & OS Summary',
    description: 'Display Windows OS version, CPU, and available physical memory.',
    platform: 'powershell',
    category: 'System',
    template: 'Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, FreePhysicalMemory, TotalVisibleMemorySize',
  },
  {
    id: 'ps-dns',
    title: 'Flush DNS Resolver Cache',
    description: 'Clear Windows DNS cache when switching local environments or hosts.',
    platform: 'powershell',
    category: 'Network',
    template: 'Clear-DnsClientCache',
  },
  {
    id: 'ps-top-ram',
    title: 'Top 10 Memory Processes',
    description: 'List the 10 processes consuming the most RAM on your PC.',
    platform: 'powershell',
    category: 'System',
    template: 'Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 10 Name, Id, @{Name="MB";Expression={[math]::Round($_.WorkingSet64/1MB,1)}}',
  },

  // CMD PC Commands
  {
    id: 'cmd-port',
    title: 'Check Port Connections (Netstat)',
    description: 'Inspect active listening PID for a local port in classic CMD.',
    platform: 'cmd',
    category: 'Network',
    template: 'netstat -ano | findstr :{{port}}',
  },
  {
    id: 'cmd-kill-pid',
    title: 'Kill Process by Port PID',
    description: 'Replace <PID> from netstat output to force-close a hung task.',
    platform: 'cmd',
    category: 'System',
    template: 'taskkill /PID <PID> /F',
  },
  {
    id: 'cmd-ip',
    title: 'Full IP & Wi-Fi Configuration',
    description: 'Show local IPv4 address for wireless ADB or mobile preview testing.',
    platform: 'cmd',
    category: 'Network',
    template: 'ipconfig /all',
  },
  {
    id: 'cmd-flushdns',
    title: 'Flush DNS & Renew IP',
    description: 'Reset Windows DNS cache cleanly in Command Prompt.',
    platform: 'cmd',
    category: 'Network',
    template: 'ipconfig /flushdns',
  },
];

export function BridgeMode({
  hasApiKey,
  onGenerateAiCommand,
  onSaveToClipboard,
  onOpenSettings,
}: BridgeModeProps) {
  const [platform, setPlatform] = useState<'adb' | 'powershell' | 'cmd'>('adb');
  const [packageId, setPackageId] = useState('com.example.app');
  const [apkPath, setApkPath] = useState('app-debug.apk');
  const [deviceIp, setDeviceIp] = useState('192.168.1.42');
  const [port, setPort] = useState('3000');

  const [aiGoal, setAiGoal] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<{ command: string; explanation: string } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const interpolate = (template: string) =>
    template
      .replace(/\{\{packageId\}\}/g, packageId || 'com.example.app')
      .replace(/\{\{apkPath\}\}/g, apkPath || 'app-debug.apk')
      .replace(/\{\{deviceIp\}\}/g, deviceIp || '192.168.1.42')
      .replace(/\{\{port\}\}/g, port || '3000');

  const filteredCommands = useMemo(
    () => BRIDGE_LIBRARY.filter((cmd) => cmd.platform === platform),
    [platform]
  );

  const handleCopy = async (id: string, cmdText: string, label: string) => {
    try {
      await navigator.clipboard.writeText(cmdText);
      onSaveToClipboard(cmdText, label);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const handleAiGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiGoal.trim() || aiLoading) return;
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await onGenerateAiCommand(platform, aiGoal.trim());
      setAiResult(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'NO_API_KEY') {
        setAiError('Add your Gemini API key in Settings to generate custom bridge commands.');
      } else {
        setAiError(msg);
      }
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Target Variables */}
      <section className="nova-glass rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-xl font-semibold text-slate-100">
              Bridge Mode
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Ready-to-run ADB commands for Android and PowerShell/CMD commands for Windows PC
            </p>
          </div>

          {/* Platform Tabs */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-950/75 border border-white/10">
            <button
              type="button"
              onClick={() => setPlatform('adb')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                platform === 'adb'
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>ADB (Android)</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatform('powershell')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                platform === 'powershell'
                  ? 'bg-violet-500/20 text-violet-200 border border-violet-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Laptop className="w-3.5 h-3.5" />
              <span>PowerShell</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatform('cmd')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                platform === 'cmd'
                  ? 'bg-violet-500/20 text-violet-200 border border-violet-400/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>CMD</span>
            </button>
          </div>
        </div>

        {/* Dynamic Parameter Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Android Package ID
            </label>
            <input
              type="text"
              value={packageId}
              onChange={(e) => setPackageId(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-950/80 border border-white/10 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              APK File Path
            </label>
            <input
              type="text"
              value={apkPath}
              onChange={(e) => setApkPath(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-950/80 border border-white/10 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Device IP (Wireless ADB)
            </label>
            <input
              type="text"
              value={deviceIp}
              onChange={(e) => setDeviceIp(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-950/80 border border-white/10 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-400 mb-1">
              Local Port
            </label>
            <input
              type="text"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-slate-950/80 border border-white/10 font-mono text-xs text-slate-100 focus:outline-none focus:border-cyan-400/60"
            />
          </div>
        </div>

        {/* AI Custom Command Generator */}
        <form onSubmit={handleAiGenerate} className="pt-3 border-t border-white/8 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={aiGoal}
              onChange={(e) => setAiGoal(e.target.value)}
              placeholder={`Describe a custom ${platform.toUpperCase()} command to generate (e.g. "Record Android screen for 30s" or "Archive logs older than 7 days")...`}
              className="flex-1 h-10 px-4 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
            />
            <button
              type="submit"
              disabled={!aiGoal.trim() || aiLoading}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-500 text-slate-950 font-semibold text-xs hover:opacity-95 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{aiLoading ? 'Building...' : 'Generate Command'}</span>
            </button>
          </div>

          {aiError && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
              <span>{aiError}</span>
              {!hasApiKey && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="underline font-medium hover:text-white"
                >
                  Open Settings
                </button>
              )}
            </div>
          )}

          {aiResult && (
            <div className="rounded-xl border border-violet-400/35 bg-slate-950/80 p-4 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-violet-200">
                  Generated {platform.toUpperCase()} Command
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('ai-generated', aiResult.command, 'AI Bridge Command')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-violet-500/20 border border-violet-400/40 text-xs font-medium text-violet-200 hover:bg-violet-500/30"
                >
                  {copiedId === 'ai-generated' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedId === 'ai-generated' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3 rounded-lg bg-slate-900/90 border border-white/10 font-mono text-xs text-cyan-200 overflow-x-auto">
                {aiResult.command}
              </pre>
              <p className="text-xs text-slate-400">{aiResult.explanation}</p>
            </div>
          )}
        </form>
      </section>

      {/* Command Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCommands.map((cmd) => {
          const finalCmd = interpolate(cmd.template);
          const isCopied = copiedId === cmd.id;
          return (
            <div
              key={cmd.id}
              className="nova-glass rounded-2xl p-5 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-slate-100">
                    {cmd.title}
                  </h2>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {cmd.category}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{cmd.description}</p>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-950/90 border border-white/10 p-3">
                <code className="font-mono text-xs text-cyan-200 overflow-x-auto whitespace-nowrap">
                  {finalCmd}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy(cmd.id, finalCmd, cmd.title)}
                  aria-label={`Copy ${cmd.title}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/10 bg-slate-900 text-xs font-medium text-slate-200 hover:border-cyan-400/50 transition-colors shrink-0"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{isCopied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
