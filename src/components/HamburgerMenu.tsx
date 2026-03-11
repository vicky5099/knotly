import { useState, useEffect, useRef, useCallback } from "react";
import { Menu, X, Search, Upload, FileJson, FileSpreadsheet, Palette, Moon, BookOpen, LayoutGrid, Minimize2, Eclipse, ChevronLeft, Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useTheme, THEMES, type ThemeName } from "@/components/ThemeProvider";

const THEME_ICONS: Record<ThemeName, React.ReactNode> = {
  twilight: <Moon className="h-4 w-4" />,
  onyx: <Eclipse className="h-4 w-4" />,
  "vintage-ledger": <BookOpen className="h-4 w-4" />,
  "bento-spacious": <LayoutGrid className="h-4 w-4" />,
  "compact-pro": <Minimize2 className="h-4 w-4" />,
};

interface HamburgerMenuProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onExportJSON?: () => void;
  onExportCSV?: () => void;
  onImport?: () => void;
}

const HamburgerMenu = ({
  searchQuery, onSearchChange,
  onExportJSON, onExportCSV, onImport,
}: HamburgerMenuProps) => {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const resetTimer = useCallback(() => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => { setOpen(false); setShowThemes(false); }, 6000);
  }, []);

  useEffect(() => {
    if (open) resetTimer();
    return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); };
  }, [open, resetTimer]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
        setShowThemes(false);
      }
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleInteraction = () => { if (open) resetTimer(); };

  const menuItemClass = cn(
    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg",
    "text-sm font-medium text-foreground",
    "transition-all duration-200",
    "hover:bg-accent hover:text-accent-foreground"
  );

  const currentThemeLabel = THEMES.find(t => t.value === theme)?.label ?? "Twilight";

  return (
    <div ref={menuRef} className="relative" onMouseMove={handleInteraction} onClick={handleInteraction}>
      <button
        onClick={() => { setOpen((prev) => !prev); setShowThemes(false); }}
        className={cn(
          "relative z-50 p-2 rounded-lg transition-all duration-300",
          "border border-border bg-card/80 backdrop-blur-md shadow-sm",
          "hover:bg-accent hover:shadow-md",
          "focus:outline-none focus:ring-2 focus:ring-ring"
        )}
        aria-label="Toggle menu"
      >
        <div className="relative w-5 h-5">
          <Menu className={cn("absolute inset-0 h-5 w-5 text-foreground transition-all duration-300", open ? "opacity-0 rotate-90 scale-75" : "opacity-100 rotate-0 scale-100")} />
          <X className={cn("absolute inset-0 h-5 w-5 text-foreground transition-all duration-300", open ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-75")} />
        </div>
      </button>

      <div
        className={cn(
          "absolute right-0 top-full mt-2 w-64 origin-top-right z-[100]",
          "rounded-xl border border-border p-3 space-y-2",
          "shadow-lg backdrop-blur-xl",
          "bg-card",
          "transition-all duration-300 ease-out",
          open
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-90 -translate-y-2 pointer-events-none"
        )}
      >
        {showThemes ? (
          /* ── Theme Picker Panel ── */
          <div className="space-y-1">
            <button onClick={() => { setShowThemes(false); resetTimer(); }} className={cn(menuItemClass, "text-muted-foreground")}>
              <ChevronLeft className="h-4 w-4" />
              <span className="text-xs">Back</span>
            </button>
            <div className="h-px bg-border" />
            <p className="px-3 pt-1 text-[10px] uppercase tracking-widest text-muted-foreground/60 font-semibold">Themes</p>
            {THEMES.map((t) => (
              <button
                key={t.value}
                onClick={() => { setTheme(t.value); resetTimer(); }}
                className={cn(menuItemClass, theme === t.value && "bg-accent text-accent-foreground")}
              >
                <span className="text-primary">{THEME_ICONS[t.value]}</span>
                <div className="flex-1 text-left">
                  <span className="block text-sm leading-tight">{t.label}</span>
                  <span className="block text-[10px] text-muted-foreground leading-tight">{t.description}</span>
                </div>
                {theme === t.value && <Check className="h-3.5 w-3.5 text-primary" />}
              </button>
            ))}
          </div>
        ) : (
          /* ── Main Menu ── */
          <>
            {/* Theme Selector */}
            <button onClick={() => { setShowThemes(true); resetTimer(); }} className={menuItemClass}>
              <Palette className="h-5 w-5 text-primary" />
              <span>Theme</span>
              <span className="ml-auto text-[10px] text-muted-foreground">{currentThemeLabel}</span>
            </button>

            <div className="h-px bg-border" />

            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search transactions..."
                value={searchQuery}
                onChange={(e) => { onSearchChange(e.target.value); resetTimer(); }}
                onFocus={resetTimer}
                className="pl-9 h-9 text-sm bg-background/50 border-border"
              />
            </div>

            <div className="h-px bg-border" />

            {/* Data Management */}
            <p className="px-3 pt-1 text-[10px] uppercase tracking-widest text-muted-foreground/60 font-semibold">Data</p>

            <button onClick={() => { onExportJSON?.(); resetTimer(); }} className={menuItemClass}>
              <FileJson className="h-4 w-4 text-primary" />
              <span>Export JSON</span>
            </button>

            <button onClick={() => { onExportCSV?.(); resetTimer(); }} className={menuItemClass}>
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              <span>Export CSV</span>
            </button>

            <button onClick={() => { onImport?.(); resetTimer(); }} className={menuItemClass}>
              <Upload className="h-4 w-4 text-primary" />
              <span>Import JSON</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default HamburgerMenu;
