// Light or dark: the page follows the Mac until you pick one with the switch, and keeps your pick.
// Loaded right after the stylesheets, before the page shows, so nothing flashes: it turns each
// "prefers-color-scheme: dark" rule on or off by rewriting its media query.
(() => {
  const KEY = "dabanks-theme", system = matchMedia("(prefers-color-scheme: dark)");
  const rules = [];
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) if (rule instanceof CSSMediaRule && /prefers-color-scheme:\s*dark/.test(rule.media.mediaText)) rules.push([rule, rule.media.mediaText]);
    } catch {}
  }
  const picked = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const dark = () => (picked() ? picked() === "dark" : system.matches);
  const apply = () => {
    const p = picked();
    for (const [rule, text] of rules) rule.media.mediaText = p === "dark" ? "all" : p === "light" ? "not all" : text;
    const on = dark();
    document.documentElement.style.colorScheme = on ? "dark" : "light";
    document.documentElement.dataset.theme = on ? "dark" : "light";
    for (const m of document.querySelectorAll('meta[name="theme-color"]')) {
      m.dataset.scheme ??= m.media.includes("dark") ? "dark" : "light";
      m.media = (m.dataset.scheme === "dark") === on ? "all" : "not all";
    }
    for (const b of document.querySelectorAll(".theme")) {
      b.setAttribute("aria-pressed", on);
      b.title = on ? "Switch to light" : "Switch to dark";
    }
  };
  // a pick that matches the Mac is no pick at all: the page goes back to following it
  const flip = () => {
    const next = dark() ? "light" : "dark";
    try { next === (system.matches ? "dark" : "light") ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, next); } catch {}
    apply();
  };
  system.addEventListener("change", apply);
  addEventListener("storage", (e) => e.key === KEY && apply());
  apply();
  document.addEventListener("DOMContentLoaded", () => {
    for (const b of document.querySelectorAll(".theme")) b.addEventListener("click", flip);
    apply();
  });
})();
