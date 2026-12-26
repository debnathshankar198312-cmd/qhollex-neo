import {
  Code2,
  Home,
  LayoutGrid,
  Moon,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { ThemeMode, ViewMode } from '../types';

interface AppRailProps {
  viewMode: ViewMode;
  theme: ThemeMode;
  userInitial: string;
  profileName: string;
  onSwitchMode: (mode: ViewMode) => void;
  onOpenMuse: () => void;
  onOpenStudio: () => void;
  onOpenSecurity: () => void;
  onOpenSettings: () => void;
  onToggleTheme: () => void;
}

export function AppRail({
  viewMode,
  theme,
  userInitial,
  profileName,
  onSwitchMode,
  onOpenMuse,
  onOpenStudio,
  onOpenSecurity,
  onOpenSettings,
  onToggleTheme,
}: AppRailProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="hidden sm:flex flex-col items-center justify-between w-12 shrink-0 py-2.5 bg-[#E4E1F2]/90 dark:bg-[#0B0B14]/92 backdrop-blur-md border-r border-[#DFDCEB] dark:border-[#1F1E36] z-20"
    >
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSwitchMode('chat')}
          className="w-8 h-8 rounded-lg overflow-hidden border border-[#8B5CF6]/40 bg-[#0B0D14] mb-1 cursor-pointer hover:border-[#A78BFA] hover:scale-105 transition-all shadow-sm shrink-0"
          title="Qholax Neo"
          aria-label="Qholax Neo home"
        >
          <img
            src="/assets/aistudio/image_863acf9_fa16ccdf.jpg"
            alt="Qholax Neo"
            className="w-full h-full object-cover"
          />
        </button>

        <button
          type="button"
          onClick={() => onSwitchMode('chat')}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            viewMode === 'chat'
              ? 'bg-[#D6D1EB] dark:bg-[#222138] text-[#171625] dark:text-[#F4F3FA]'
              : 'text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#DCD7EE] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#F1F0F8]'
          }`}
          title="Chat workspace"
          aria-label="Chat workspace"
        >
          <Home className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => onSwitchMode('code')}
          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            viewMode === 'code'
              ? 'bg-[#D6D1EB] dark:bg-[#222138] text-[#6D28D9] dark:text-[#A78BFA]'
              : 'text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#DCD7EE] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#F1F0F8]'
          }`}
          title="Code & Files workspace"
          aria-label="Code & Files workspace"
        >
          <Code2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenMuse}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#8B5CF6]/18 hover:text-[#7C3AED] dark:hover:text-[#C4B5FD] transition-colors cursor-pointer"
          title="Muse Agent (autonomous missions)"
          aria-label="Muse Agent"
        >
          <Sparkles className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#DCD7EE] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
          title="Developer Studio"
          aria-label="Developer Studio"
        >
          <LayoutGrid className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSecurity}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#DCD7EE] dark:hover:bg-[#19182D] hover:text-[#7C3AED] dark:hover:text-[#A78BFA] transition-colors cursor-pointer"
          title="API Keys & Security"
          aria-label="API Keys & Security"
        >
          <ShieldCheck className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#DCD7EE] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
          title="Settings"
          aria-label="Settings"
        >
          <SettingsIcon className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onToggleTheme}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6D6985] dark:text-[#8E8BA8] hover:bg-[#DCD7EE] dark:hover:bg-[#19182D] hover:text-[#171625] dark:hover:text-[#F1F0F8] transition-colors cursor-pointer"
          title="Toggle theme"
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-7 h-7 rounded-md bg-[#8B5CF6] text-white font-display font-bold text-xs flex items-center justify-center cursor-pointer hover:bg-[#7C3AED] transition-colors"
          title={profileName || 'Workspace User'}
          aria-label="Profile & Settings"
        >
          {userInitial}
        </button>
      </div>
    </nav>
  );
}
