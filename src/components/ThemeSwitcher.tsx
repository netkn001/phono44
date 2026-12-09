import { useEffect, useId, useRef, useState } from 'react';
import { Check, Leaf, Monitor, Moon, Sun } from 'lucide-react';
import {
  THEME_OPTIONS,
  type ResolvedTheme,
  type ThemePreference,
} from '../lib/theme';

interface ThemeSwitcherProps {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemPrefersDark: boolean;
  onSelect: (next: ThemePreference) => void;
}

function ThemeIcon({
  id,
  className = 'h-4 w-4',
}: {
  id: ThemePreference;
  className?: string;
}) {
  switch (id) {
    case 'dark':
      return <Moon className={className} aria-hidden="true" />;
    case 'light':
      return <Sun className={className} aria-hidden="true" />;
    case 'verdant':
      return <Leaf className={className} aria-hidden="true" />;
    case 'system':
      return <Monitor className={className} aria-hidden="true" />;
  }
}

export function ThemeSwitcher({
  preference,
  resolvedTheme,
  systemPrefersDark,
  onSelect,
}: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const activeMeta =
    THEME_OPTIONS.find((item) => item.id === preference) ?? THEME_OPTIONS[0];

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const count = THEME_OPTIONS.length;
    const currentIdx = itemRefs.current.findIndex(
      (el) => el === document.activeElement,
    );
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % count;
      itemRefs.current[nextIdx]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIdx = currentIdx <= 0 ? count - 1 : currentIdx - 1;
      itemRefs.current[prevIdx]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      itemRefs.current[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      itemRefs.current[count - 1]?.focus();
    }
  };

  const triggerLabel =
    preference === 'system'
      ? `切换界面主题（当前：跟随系统 · ${systemPrefersDark ? '深色' : '浅色'}）`
      : `切换界面主题（当前：${activeMeta.label}）`;

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={triggerLabel}
        title={triggerLabel}
        className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
          open
            ? 'border-amber-400/70 bg-amber-400/15 text-amber-200'
            : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-slate-100'
        }`}
      >
        <ThemeIcon
          id={preference === 'system' ? resolvedTheme : preference}
          className="h-4 w-4 text-amber-300"
        />
        <span className="hidden sm:inline">{activeMeta.shortLabel}</span>
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="选择界面主题"
          onKeyDown={handleMenuKeyDown}
          className="theme-dialog absolute right-0 z-50 mt-2 w-72 max-w-[calc(100dvw-1.5rem)] rounded-2xl border border-slate-700/80 p-1.5 shadow-2xl"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            外观主题
          </div>
          <div className="space-y-1">
            {THEME_OPTIONS.map((option, idx) => {
              const checked = preference === option.id;
              const subtitle =
                option.id === 'system'
                  ? `当前系统：${systemPrefersDark ? '深色' : '浅色'}`
                  : option.description;

              return (
                <button
                  key={option.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={checked}
                  onClick={() => {
                    onSelect(option.id);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    checked
                      ? 'bg-amber-400/15 text-amber-200 ring-1 ring-amber-400/45'
                      : 'text-slate-200 hover:bg-slate-900'
                  }`}
                >
                  {/* 迷你色卡预览 */}
                  <span
                    aria-hidden="true"
                    className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/70"
                    style={{ background: option.previewBg }}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full shadow-xs"
                      style={{ backgroundColor: option.previewAccent }}
                    />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-xs font-semibold">
                      <ThemeIcon id={option.id} className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{option.label}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                      {subtitle}
                    </span>
                  </span>

                  {checked && (
                    <Check
                      className="h-4 w-4 shrink-0 text-amber-300"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
