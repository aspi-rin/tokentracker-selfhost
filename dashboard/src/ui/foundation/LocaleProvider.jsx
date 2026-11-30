import React, { createContext, useCallback, useLayoutEffect, useMemo, useState } from "react";
import { getCopyLocale, setCopyLocale } from "../../lib/copy";
import {
  getInitialLocalePreference,
  normalizeLocalePreference,
  persistLocalePreference,
  resolvePreferredLocale,
  SYSTEM_LOCALE,
} from "../../lib/locale";
import { isNativeEmbed, setNativeSetting } from "../../lib/native-bridge.js";

export const LocaleContext = createContext(null);

function getInitialResolvedLocale() {
  return resolvePreferredLocale(getInitialLocalePreference());
}

function applyDocumentLanguage(locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
}

export function LocaleProvider({ children, override }) {
  const [locale, setLocaleState] = useState(getInitialLocalePreference);
  const [preferredLocale, setPreferredLocale] = useState(getInitialResolvedLocale);
  const resolvedLocale = override ?? preferredLocale;
  const [appliedLocale, setAppliedLocale] = useState(getCopyLocale);

  useLayoutEffect(() => {
    setCopyLocale(resolvedLocale);
    setAppliedLocale(resolvedLocale);
    applyDocumentLanguage(resolvedLocale);
  }, [resolvedLocale]);

  useLayoutEffect(() => {
    if (!isNativeEmbed()) return;
    setNativeSetting("locale", locale);
  }, [locale]);

  const updatePreferredLocale = useCallback((next) => {
    const preferred = resolvePreferredLocale(next);
    setPreferredLocale(preferred);
    if (!override) {
      setCopyLocale(preferred);
      setAppliedLocale(preferred);
    }
  }, [override]);

  useLayoutEffect(() => {
    if (locale !== SYSTEM_LOCALE || typeof window === "undefined") return undefined;
    const handleChange = () => updatePreferredLocale(SYSTEM_LOCALE);
    window.addEventListener("languagechange", handleChange);
    return () => window.removeEventListener("languagechange", handleChange);
  }, [locale, updatePreferredLocale]);

  const setLocale = useCallback((value) => {
    const next = normalizeLocalePreference(value);
    updatePreferredLocale(next);
    setLocaleState(next);
    persistLocalePreference(next);
    if (isNativeEmbed()) {
      setNativeSetting("locale", next);
    }
  }, [updatePreferredLocale]);

  const contextValue = useMemo(
    () => ({ locale, setLocale, resolvedLocale }),
    [locale, resolvedLocale, setLocale],
  );

  if (appliedLocale !== resolvedLocale) return null;
  return <LocaleContext.Provider value={contextValue}>{children}</LocaleContext.Provider>;
}
