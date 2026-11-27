const { Plugin, Style, Theme } = require("@opencode/plugin/gui");

const frostedTheme = {
  $schema: "https://opencode.ai/desktop-theme.json",
  name: "macOS Frosted Glass",
  id: "frosted-glass",
  light: {
    palette: {
      neutral: "#f6f7fb",
      ink: "#181b28",
      primary: "#7c3aed",
      accent: "#d946ef",
      success: "#16a34a",
      warning: "#d97706",
      error: "#e11d48",
      info: "#0284c7",
      interactive: "#6366f1",
      diffAdd: "#16a34a",
      diffDelete: "#e11d48"
    }
  },
  dark: {
    palette: {
      neutral: "#0b0f1e",
      ink: "#f8fafc",
      primary: "#e879f9",
      accent: "#f0abfc",
      success: "#4ade80",
      warning: "#fbbf24",
      error: "#fb7185",
      info: "#38bdf8",
      interactive: "#c084fc",
      diffAdd: "#4ade80",
      diffDelete: "#fb7185"
    },
    overrides: {
      "syntax-keyword": "#f0abfc",
      "syntax-string": "#86efac",
      "syntax-primitive": "#7dd3fc",
      "syntax-property": "#fda4af",
      "syntax-constant": "#c4b5fd",
      "syntax-comment": "#94a3b8"
    }
  }
};

const frostedCss = `
/* ==========================================================================
   macOS Frosted Glass v5 — High-Contrast Luminous Crystal Aurora (Whole Window)
   Dramatic multi-zone color transition + crisp translucent frosted cards
   ========================================================================== */

/* 1. Unified Whole-Window Backdrop Layer on #root */
:root[data-color-scheme="dark"] body {
  background: #070a16 !important;
}

:root[data-color-scheme="dark"] #root {
  position: relative;
  isolation: isolate;
  background: #070a16 !important;
}

:root[data-color-scheme="dark"] #root > * {
  position: relative;
  z-index: 1;
}

/* Layer A: High-dynamic-range 4-zone Aurora over a deep midnight center channel
   Tighter ellipses prevent center overlap mud, creating bold hue & brightness contrast! */
:root[data-color-scheme="dark"] #root::before {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse 46% 48% at 11% 13%, rgba(255, 56, 156, 0.72) 0%, rgba(192, 38, 211, 0.34) 44%, transparent 74%),
    radial-gradient(ellipse 50% 52% at 89% 16%, rgba(99, 102, 241, 0.76) 0%, rgba(37, 99, 235, 0.34) 46%, transparent 76%),
    radial-gradient(ellipse 48% 50% at 81% 90%, rgba(0, 229, 255, 0.68) 0%, rgba(20, 184, 166, 0.32) 45%, transparent 75%),
    radial-gradient(ellipse 45% 46% at 21% 88%, rgba(255, 138, 43, 0.66) 0%, rgba(244, 63, 94, 0.28) 44%, transparent 74%),
    linear-gradient(135deg, #160a2c 0%, #070b18 48%, #051924 100%);
  filter: saturate(1.22);
  opacity: 1;
}

/* When user selects a custom wallpaper in Settings > Wallpapers (/wallpaper) */
:root[data-color-scheme="dark"][data-unified-wallpaper="true"] #root::before {
  background-color: #070a16;
  background-image: var(--unified-wp-image, none);
  background-size: var(--unified-wp-fit, cover);
  background-position: center;
  background-repeat: no-repeat;
  filter: var(--unified-wp-filter, none);
  opacity: 1;
}

/* Layer B: Ultra-light crystal veil (16% instead of 66%!) so colors stay bright & translucent */
:root[data-color-scheme="dark"] #root::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background: rgba(8, 10, 20, 0.16);
}

:root[data-color-scheme="dark"][data-unified-wallpaper="true"] #root::after {
  background: var(--unified-wp-tint, rgba(10, 12, 24, 0.42));
}

/* Suppress opencode-backdrop's right-panel-only duplicate layer */
:root[data-color-scheme="dark"] :is(
  [data-slot="home-panel"],
  [data-slot="session-chat-panel"] > .bg-v2-background-bg-base,
  [data-component="new-session"]
)::before,
:root[data-color-scheme="dark"] :is(
  [data-slot="home-panel"],
  [data-slot="session-chat-panel"] > .bg-v2-background-bg-base,
  [data-component="new-session"]
)::after {
  display: none !important;
}

/* 2. Seamless Edge-to-Edge Split (Left Sidebar + Right Main Stage on ONE Canvas) */
:root[data-color-scheme="dark"] #root .bg-v2-background-bg-deep:not([data-slot="vertical-tabs-peek-surface"]) {
  background: transparent !important;
}

:root[data-color-scheme="dark"] div:has(> [data-pane-row]) {
  padding: 0 !important;
  gap: 0 !important;
}

:root[data-color-scheme="dark"] :is(
  [data-slot="session-chat-panel"] > .bg-v2-background-bg-base,
  [data-slot="home-panel"],
  [data-component="new-session"]
) {
  margin: 0 !important;
  background: transparent !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
}

/* Right Side Panel (#review-panel: Context / Diff / Files / Browser / Studio) & Bottom Panel — Unified Crisp Wallpaper Canvas! */
:root[data-color-scheme="dark"] #review-panel {
  background: rgba(8, 10, 20, 0.16) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  border-inline-start: 1px solid rgba(255, 255, 255, 0.15) !important;
}

:root[data-color-scheme="dark"] #bottom-panel {
  background: rgba(8, 10, 20, 0.24) !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  border-radius: 0 !important;
  box-shadow: none !important;
  border-top: 1px solid rgba(255, 255, 255, 0.15) !important;
}

/* Strip ALL hidden opaque backgrounds inside #review-panel (especially [data-component="tabs"] var(--background-stronger)!) */
:root[data-color-scheme="dark"] :is(
  #review-panel [data-component="tabs"],
  #bottom-panel [data-component="tabs"],
  #review-panel [data-slot="tabs-list"] > .sticky,
  #bottom-panel [data-slot="tabs-list"] > .sticky,
  #review-panel .bg-v2-background-bg-base,
  #review-panel .bg-background-base,
  #bottom-panel .bg-v2-background-bg-base,
  [data-slot="session-review-content"],
  [data-slot="session-review-content"] > div,
  [data-slot="session-side-pane"],
  [data-component="session-review-v2"],
  [data-slot="session-review-v2-sidebar"]
) {
  background: transparent !important;
  background-color: transparent !important;
  background-image: none !important;
}

:root[data-color-scheme="dark"] body :is(#review-panel, #bottom-panel) [data-component="tabs"] .session-review-v2-tabs-bar,
:root[data-color-scheme="dark"] .session-review-v2-tabs-bar,
:root[data-color-scheme="dark"] .session-review-v2-tabs-bar::before,
:root[data-color-scheme="dark"] .session-review-v2-tabs-bar::after {
  background: rgba(10, 12, 24, 0.22) !important;
  background-color: rgba(10, 12, 24, 0.22) !important;
  background-image: none !important;
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
}

:root[data-color-scheme="dark"] .session-review-v2-tabs-bar {
  border-bottom: 1px solid rgba(255, 255, 255, 0.13) !important;
}

/* Frosted glass styling for built-in Context Panel stats & Raw Message rows */
:root[data-color-scheme="dark"] [data-slot="session-usage-content"] > .grid {
  background: rgba(10, 13, 26, 0.44);
  backdrop-filter: blur(20px) saturate(155%);
  -webkit-backdrop-filter: blur(20px) saturate(155%);
  border: 1px solid rgba(255, 255, 255, 0.13);
  border-radius: 14px;
  padding: 16px 18px;
}

:root[data-color-scheme="dark"] #review-panel [data-component="sticky-accordion-header"] {
  background: transparent !important;
  background-color: transparent !important;
}

:root[data-color-scheme="dark"] #review-panel [data-component="accordion"] [data-slot="accordion-item"] [data-slot="accordion-header"] [data-slot="accordion-trigger"] {
  background-color: rgba(10, 13, 26, 0.44) !important;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border-color: rgba(255, 255, 255, 0.11) !important;
}

:root[data-color-scheme="dark"] #review-panel [data-component="accordion"] [data-slot="accordion-item"][data-expanded] [data-slot="accordion-content"] {
  background-color: rgba(8, 10, 20, 0.56) !important;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border-color: rgba(255, 255, 255, 0.11) !important;
}

/* Left Sidebar: Light smoked crystal glass (32% tint) so rose & sunset amber glow richly through */
:root[data-color-scheme="dark"] [data-slot="vertical-tabs-sidebar"] {
  background: transparent !important;
  border-inline-end: 1px solid rgba(255, 255, 255, 0.15) !important;
}

:root[data-color-scheme="dark"] [data-slot="vertical-tabs-sidebar"] [data-slot="vertical-tabs-mount"] {
  background: rgba(8, 10, 20, 0.32) !important;
  backdrop-filter: blur(14px) saturate(140%);
  -webkit-backdrop-filter: blur(14px) saturate(140%);
  padding-inline-end: 10px !important;
}

:root[data-color-scheme="dark"] [data-slot="vertical-tabs-peek-surface"] {
  background: rgba(14, 16, 30, 0.78) !important;
  backdrop-filter: blur(28px) saturate(165%);
  -webkit-backdrop-filter: blur(28px) saturate(165%);
}

/* 3. Sidebar Rows: Translucent Glass Pills + Non-Shifting Green Dot */
:root[data-color-scheme="dark"] :is([data-titlebar-tab], [data-titlebar-tab-action]) {
  --tab-base: transparent !important;
  border-radius: 9px !important;
}

:root[data-color-scheme="dark"] :is([data-titlebar-tab], [data-titlebar-tab-action]):hover {
  background: rgba(255, 255, 255, 0.09) !important;
}

:root[data-color-scheme="dark"] [data-slot="vertical-tabs-sidebar"] [data-titlebar-tab][data-active="true"],
:root[data-color-scheme="dark"] [data-slot="vertical-tabs-sidebar"] [data-titlebar-tab]:has([aria-current="page"]) {
  background: rgba(255, 255, 255, 0.14) !important;
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.24),
    0 4px 14px rgba(0, 0, 0, 0.22) !important;
  color: #ffffff !important;
}

:root[data-color-scheme="dark"] [data-slot="vertical-tabs-sidebar"] [data-titlebar-tab][data-active="true"]:not(:hover):not([data-status="busy"])::after {
  content: "";
  position: absolute;
  inset-inline-end: 9px;
  top: 50%;
  transform: translateY(-50%);
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #4ade80;
  box-shadow: 0 0 8px rgba(74, 222, 128, 0.85);
  pointer-events: none;
}

/* 4. Session Top Header Bar — Crystal Translucent Strip */
:root[data-color-scheme="dark"] [data-slot="session-chat-panel"] [data-session-title] > .bg-v2-background-bg-base {
  background-color: rgba(10, 12, 24, 0.22) !important;
  backdrop-filter: blur(18px) saturate(150%);
  -webkit-backdrop-filter: blur(18px) saturate(150%);
  border-bottom: 1px solid rgba(255, 255, 255, 0.13);
}

[data-slot="session-chat-panel"] .session-header-fade {
  display: none !important;
}

:root[data-color-scheme="dark"] [data-slot="session-location-trigger"] {
  background: rgba(240, 171, 252, 0.16) !important;
  box-shadow: inset 0 0 0 0.5px rgba(240, 171, 252, 0.34) !important;
  border-radius: 6px !important;
}

/* 5. Luminous Orchid-Pink Headings & Tinted Lavender Inline Code Pills */
:root[data-color-scheme="dark"] [data-slot="session-timeline-scroll"] [data-component="markdown"] :is(h1, h2, h3, h4) {
  color: #f5d0fe !important;
  font-weight: 650 !important;
  letter-spacing: -0.01em;
  text-shadow: 0 1px 12px rgba(240, 171, 252, 0.22);
}

:root[data-color-scheme="dark"] [data-slot="session-timeline-scroll"] [data-component="markdown"] :is(strong, b) {
  color: #ffffff !important;
  font-weight: 620 !important;
}

:root[data-color-scheme="dark"] [data-component="markdown"] :not(pre) > code:not(a > code) {
  opacity: 1 !important;
  color: #f5d0fe !important;
  background: rgba(240, 171, 252, 0.16) !important;
  border: 0.5px solid rgba(240, 171, 252, 0.34) !important;
  border-radius: 6px !important;
  padding: 1.5px 6px !important;
}

/* 6. Translucent Frosted Code Blocks */
:root[data-color-scheme="dark"] [data-component="markdown"] [data-component="markdown-code"] .highlights {
  border-radius: 13px !important;
  background: rgba(8, 10, 20, 0.52) !important;
  backdrop-filter: blur(22px) saturate(165%);
  -webkit-backdrop-filter: blur(22px) saturate(165%);
  border: 1px solid rgba(255, 255, 255, 0.16) !important;
  box-shadow:
    0 14px 32px -10px rgba(0, 0, 0, 0.42),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.10);
}

/* 7. High-Clarity Frosted User Message Bubble */
:root[data-color-scheme="dark"] [data-component="user-message"] [data-slot="user-message-text"] {
  border-radius: 14px;
  border-start-end-radius: calc(14px - 7px * var(--user-run-top, 0));
  border-end-end-radius: calc(14px - 7px * var(--user-run-bottom, 0));
  padding: 10px 15px;
  background: rgba(255, 255, 255, 0.15) !important;
  backdrop-filter: blur(24px) saturate(170%);
  -webkit-backdrop-filter: blur(24px) saturate(170%);
  box-shadow:
    0 10px 26px -6px rgba(0, 0, 0, 0.28),
    inset 0 0 0 1px rgba(255, 255, 255, 0.22) !important;
  color: #ffffff !important;
}

/* 8. Native Layout Preserved for Timeline Status ("工作中") */
:root[data-color-scheme="dark"] [data-component="collapsed-tool-group"] > [data-component="collapsible"].tool-collapsible > [data-slot="collapsible-trigger"][aria-expanded="true"] {
  background-color: rgba(12, 15, 28, 0.54) !important;
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
}

/* 9. Crystal Translucent Floating Composer + Tinted Pills + Glowing Pink Button */
:root[data-color-scheme="dark"] [data-component="session-composer-dock"] {
  background: transparent !important;
}

:root[data-color-scheme="dark"] :is(
  [data-component="session-composer-dock"] [data-component="composer"],
  [data-component="new-session"] [data-component="composer"],
  [data-component="composer"][data-dock-border-underlay="true"]
) {
  border-radius: 16px !important;
  background: rgba(14, 17, 32, 0.50) !important;
  backdrop-filter: blur(28px) saturate(180%);
  -webkit-backdrop-filter: blur(28px) saturate(180%);
  box-shadow:
    0 18px 40px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.24),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.18) !important;
  transition: box-shadow 0.2s ease, background-color 0.2s ease;
}

:root[data-color-scheme="dark"] :is(
  [data-component="session-composer-dock"] [data-component="composer"],
  [data-component="new-session"] [data-component="composer"]
):focus-within {
  box-shadow:
    0 22px 48px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(240, 171, 252, 0.55),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.22) !important;
}

[data-moving][data-dock-border-underlay] :is(
  [data-component="composer"],
  [data-component="dock-prompt"],
  [data-component="session-websearch-dock"]
) {
  box-shadow: none !important;
  background: transparent !important;
}

:root[data-color-scheme="dark"] [data-slot="composer-controls"] > div {
  gap: 6px !important;
}

:root[data-color-scheme="dark"] [data-slot="composer-controls"] button {
  background: rgba(240, 171, 252, 0.16) !important;
  border: 0.5px solid rgba(255, 255, 255, 0.20) !important;
  border-radius: 7px !important;
  color: #f5d0fe !important;
  padding-inline: 9px !important;
  height: 25px !important;
}

:root[data-color-scheme="dark"] [data-slot="composer-controls"] button:hover {
  background: rgba(240, 171, 252, 0.26) !important;
}

:root[data-color-scheme="dark"] [data-action="composer-submit"] {
  border-radius: 999px !important;
  background: linear-gradient(135deg, #fae8ff 0%, #e879f9 100%) !important;
  color: #160d29 !important;
  box-shadow: 0 4px 16px rgba(232, 121, 249, 0.45) !important;
  border: none !important;
}

:root[data-color-scheme="dark"] [data-action="composer-submit"] svg {
  color: #160d29 !important;
}

:root[data-color-scheme="dark"] [data-action="composer-submit"]:disabled {
  opacity: 0.55 !important;
  box-shadow: none !important;
}

[data-composer-pill] {
  border-radius: 999px !important;
  background: rgba(14, 17, 32, 0.54) !important;
  backdrop-filter: blur(20px) saturate(165%);
  -webkit-backdrop-filter: blur(20px) saturate(165%);
  border: 0.5px solid rgba(255, 255, 255, 0.20) !important;
}

/* 10. Responsive Full-Screen Golden-Ratio Width + Frosted AI Reply Cards + CJK Typography */
:root {
  --container-session: clamp(820px, 68vw, 1180px) !important;
}

:root[data-timeline-width="focused"] {
  --container-session: clamp(700px, 54vw, 900px) !important;
}

:root[data-timeline-width="wide"] {
  --container-session: clamp(980px, 80vw, 1440px) !important;
}

/* Delicate frosted crystal card for AI responses so full-screen feels structured, never empty */
:root[data-color-scheme="dark"] [data-slot="session-timeline-scroll"] [data-component="text-part"]:not([data-component="context-tool-group-list"] *) > [data-slot="text-part-body"] {
  background: rgba(11, 14, 26, 0.34);
  backdrop-filter: blur(18px) saturate(145%);
  -webkit-backdrop-filter: blur(18px) saturate(145%);
  border: 1px solid rgba(255, 255, 255, 0.11);
  box-shadow:
    0 12px 32px -12px rgba(0, 0, 0, 0.32),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.09);
  border-radius: 16px;
  padding: 18px 22px;
}

[data-slot="session-timeline-scroll"] [data-component="markdown"],
[data-component="user-message"] [data-slot="user-message-text"] {
  font-size: 14.5px;
  line-height: 1.74;
  letter-spacing: 0.01em;
}

@media (min-width: 1440px) {
  [data-slot="session-timeline-scroll"] [data-component="markdown"],
  [data-component="user-message"] [data-slot="user-message-text"] {
    font-size: 15px;
  }
}

[data-slot="session-timeline-scroll"] [data-component="markdown"] :is(p, ul, ol) {
  line-height: 1.74;
}
`;

function syncUnifiedWallpaper() {
  if (typeof document === "undefined") return;
  const styleEl = document.querySelector('style[data-wallpaper-style="image"]');
  const text = styleEl ? styleEl.textContent || "" : "";
  const root = document.documentElement;

  // Match url("data:image/jpeg;base64,...") safely even when ";" appears inside base64 data URIs!
  const imgMatch = text.match(/--wallpaper-image:\s*(url\("(?:\\.|[^"\\])*"\)|url\([^)]*\)|none)\s*;/);
  const fitMatch = text.match(/--wallpaper-fit:\s*([^;\n]+);/);
  const tintMatch = text.match(/--wallpaper-tint:\s*([^;\n]+);/);
  const filterMatch = text.match(/--wallpaper-filter:\s*([^;\n]+);/);

  const img = imgMatch ? imgMatch[1].trim() : "";
  if (img && img !== "none") {
    root.dataset.unifiedWallpaper = "true";
    root.style.setProperty("--unified-wp-image", img);
    root.style.setProperty("--unified-wp-fit", fitMatch ? fitMatch[1].trim() : "cover");

    // opencode-backdrop defaults tint to 80% which makes wallpapers look almost solid black;
    // scale the percentage by 0.52 so default 80% becomes a crystal-translucent 42% glaze!
    let tintValue = tintMatch ? tintMatch[1].trim() : "rgba(10, 12, 24, 0.42)";
    const pctMatch = tintValue.match(/(\d+(?:\.\d+)?)%/);
    if (pctMatch) {
      const rawPct = parseFloat(pctMatch[1]);
      const lighterPct = Math.round(rawPct * 0.52);
      tintValue = `rgba(8, 10, 20, ${(lighterPct / 100).toFixed(2)})`;
    }
    root.style.setProperty("--unified-wp-tint", tintValue);

    // Keep saturation crisp instead of opencode-backdrop's muted contrast(85%) saturate(90%)
    let filterValue = filterMatch ? filterMatch[1].trim() : "saturate(115%)";
    filterValue = filterValue.replace(/contrast\(\d+%\)/g, "contrast(102%)").replace(/saturate\(\d+%\)/g, "saturate(118%)");
    root.style.setProperty("--unified-wp-filter", filterValue);
  } else {
    delete root.dataset.unifiedWallpaper;
    root.style.removeProperty("--unified-wp-image");
    root.style.removeProperty("--unified-wp-fit");
    root.style.removeProperty("--unified-wp-tint");
    root.style.removeProperty("--unified-wp-filter");
  }
}

module.exports = Plugin.define({
  setup(ctx) {
    ctx.add(Theme, frostedTheme);
    ctx.add(Style, frostedCss);

    if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
      syncUnifiedWallpaper();
      const observer = new MutationObserver(() => syncUnifiedWallpaper());
      observer.observe(document.head, {
        childList: true,
        subtree: true,
        characterData: true
      });

      return () => {
        observer.disconnect();
        delete document.documentElement.dataset.unifiedWallpaper;
        document.documentElement.style.removeProperty("--unified-wp-image");
        document.documentElement.style.removeProperty("--unified-wp-fit");
        document.documentElement.style.removeProperty("--unified-wp-tint");
        document.documentElement.style.removeProperty("--unified-wp-filter");
      };
    }
  }
});
