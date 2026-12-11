import { Code2, Command, Mic, Settings, Terminal } from 'lucide-react';
import { WorkspaceTab } from '../types/nova';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenSettings: () => void;
  hasApiKey: boolean;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string; icon: typeof Mic }> = [
  { id: 'voice', label: 'Voice Hub', icon: Mic },
  { id: 'code', label: 'Code Studio', icon: Code2 },
  { id: 'deck', label: 'Command Deck', icon: Command },
  { id: 'bridge', label: 'Bridge Mode', icon: Terminal },
];

export function TopBar({ activeTab, onSelectTab, onOpenSettings, hasApiKey }: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060913]/85 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('voice')}
            className="font-display text-xl font-bold tracking-[0.18em] text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-sky-200 to-violet-400 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md px-1"
          >
            NOVA
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav aria-label="Primary workspace navigation" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-md px-1 ${
                    isActive
                      ? 'text-cyan-300'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-1 -bottom-[1px] h-0.5 rounded-full bg-gradient-to-r from-cyan-400 to-violet-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action button */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                hasApiKey
                  ? 'bg-slate-900/90 border-white/15 text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200'
                  : 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{hasApiKey ? 'Settings' : 'Connect API Key'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Compact mobile bottom navigation bar (< 10% viewport height) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-white/10 bg-[#060913]/95 backdrop-blur-xl px-2 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 min-w-[64px] h-11 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive ? 'text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
