"use client";

import { useCallback, useEffect, useState } from "react";

export function useSpatialChrome() {
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [focusNonce, setFocusNonce] = useState(0);
  const bumpFocus = useCallback(() => setFocusNonce((value) => value + 1), []);

  useEffect(() => {
    const readTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
    setTheme(readTheme());
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () =>
      setReducedMotion(media.matches || document.querySelector(".shell.reduce-motion") != null);
    syncMotion();
    media.addEventListener("change", syncMotion);
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      media.removeEventListener("change", syncMotion);
      observer.disconnect();
    };
  }, []);

  return {
    theme,
    reducedMotion,
    focusNonce,
    bumpFocus,
  };
}
