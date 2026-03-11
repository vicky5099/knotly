import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type ThemeName = "twilight" | "onyx" | "vintage-ledger" | "bento-spacious" | "compact-pro";

export const THEMES: { value: ThemeName; label: string; icon: string; description: string }[] = [
  { value: "twilight", label: "Twilight", icon: "Moon", description: "Soft dark with depth" },
  { value: "onyx", label: "Onyx", icon: "Eclipse", description: "Pitch black, flat void" },
  { value: "vintage-ledger", label: "Vintage Ledger", icon: "BookOpen", description: "Sepia & serif paper" },
  { value: "bento-spacious", label: "Bento Spacious", icon: "LayoutGrid", description: "Roomy bento layers" },
  { value: "compact-pro", label: "Compact Pro", icon: "Minimize2", description: "Dense power-user view" },
];

interface ThemeContextType {
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextType>({ theme: "twilight", setTheme: () => {} });

export const useTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
  const [theme, setThemeState] = useState<ThemeName>(() => {
    return (localStorage.getItem("knotly-theme") as ThemeName) || "twilight";
  });

  const setTheme = (t: ThemeName) => {
    setThemeState(t);
    localStorage.setItem("knotly-theme", t);
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    // Remove old dark class approach
    document.documentElement.classList.remove("dark");
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
