'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { LABELS, type Locale } from '@/lib/i18n';
import { translations } from '@/lib/translations';

type Theme = 'system' | 'light' | 'dark';
const Preferences = createContext<{
  locale: Locale;
  setLocale: (value: Locale) => void;
  theme: Theme;
  setTheme: (value: Theme) => void;
} | null>(null);

export function PreferencesProvider({
  language,
  mode,
  children,
}: {
  language: string;
  mode: string;
  children: ReactNode;
}) {
  const [locale, setLocale] = useState<Locale>(language === 'si' || language === 'ta' ? language : 'en');
  const [theme, setTheme] = useState<Theme>(mode === 'dark' || mode === 'light' ? mode : 'system');
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dataset.theme = theme;
    document.cookie = 'ct-lang=' + locale + '; Path=/; Max-Age=31536000; SameSite=Lax';
    document.cookie = 'ct-theme=' + theme + '; Path=/; Max-Age=31536000; SameSite=Lax';
  }, [locale, theme]);
  return (
    <Preferences.Provider value={{ locale, setLocale, theme, setTheme }}>
      {children}
    </Preferences.Provider>
  );
}

export function usePreferences() {
  const preferences = useContext(Preferences)!;
  const { locale } = preferences;
  function translate(text: string) {
    return locale === 'en' ? text : (translations[text]?.[locale === 'si' ? 0 : 1] ?? text);
  }
  return { ...preferences, translate };
}

export function T({ children }: { children: string }) {
  return usePreferences().translate(children);
}

export function PreferenceControls() {
  const { theme, setTheme, locale, setLocale, translate } = usePreferences();
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const next = theme === 'system' ? 'dark' : theme === 'dark' ? 'light' : 'system';
  return (
    <div className="flex items-center gap-1">
      <select
        value={locale}
        aria-label="Language"
        onChange={(e) => setLocale(e.target.value as Locale)}
        className="min-h-10 w-15 cursor-pointer rounded-xl bg-slate-50 px-1 text-xs font-bold"
      >
        {(['en', 'si', 'ta'] as const).map((code) => (
          <option key={code} value={code}>
            {code === 'en' ? 'EN' : LABELS[code].localeName}
          </option>
        ))}
      </select>
      <button
        type="button"
        title={translate(next)}
        aria-label={translate(next)}
        className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-brand-50"
        onClick={() => setTheme(next)}
      >
        <Icon size={18} />
      </button>
    </div>
  );
}
