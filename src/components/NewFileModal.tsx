import { useState } from 'react';
import { FilePlus2, X } from 'lucide-react';

interface NewFileModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (filename: string) => void;
}

export function NewFileModal({ open, onClose, onCreate }: NewFileModalProps) {
  const [name, setName] = useState('');

  if (!open) return null;

  const submit = () => {
    const clean = name.trim();
    if (!clean) return;
    onCreate(clean);
    setName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05060F]/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white dark:bg-[#0E0E1A]/95 border border-[#DFDCEB] dark:border-[#2B2848] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#DFDCEB] dark:border-[#1F1E36] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-[#7C3AED] dark:text-[#A78BFA]" />
            <h2 className="font-display font-semibold text-sm text-[#171625] dark:text-[#F1F0F8]">
              Create file
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#6D6985] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-medium text-[#3C3854] dark:text-[#C9C6E0] mb-1.5">
              File name
            </label>
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
                if (e.key === 'Escape') onClose();
              }}
              placeholder="index.html, script.js, notes.md..."
              className="w-full px-3 py-2 rounded-md bg-[#F5F4FB] dark:bg-[#121124] border border-[#DFDCEB] dark:border-[#2B2848] font-mono focus:outline-none focus:border-[#8B5CF6]"
            />
            <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
              <span className="text-[10.5px] text-[#6D6985]">Quick .md:</span>
              {['NOTES.md', 'SPEC.md', 'SKILL.md', 'CHECKLIST.md'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setName(preset)}
                  className="px-2 py-0.5 rounded bg-[#EAE8F5] dark:bg-[#19182E] hover:bg-[#8B5CF6]/20 hover:text-[#6D28D9] dark:hover:text-[#C4B5FD] font-mono text-[10.5px] text-[#55526B] dark:text-[#9D9AB5] transition-colors cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-[#55526B] dark:text-[#9D9AB5] hover:bg-[#EAE8F5] dark:hover:bg-[#1D1B33] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={!name.trim()}
              className="px-3.5 py-1.5 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] disabled:opacity-40 text-white font-medium cursor-pointer"
            >
              Create
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
