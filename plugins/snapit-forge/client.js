/* SnapIt Forge client — gallery + control room for the star → fork → pending
 * → VPL8 pipeline. Loaded by DSH via window.__ModuleLoader__.load; only React
 * is required. All visuals are local DOM/CSS, no iframes and no external assets. */
window.__ModuleLoader__.load({
  id: 'snapit-forge',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { Fragment, useCallback, useEffect, useMemo, useRef, useState } = React
    const NS = 'snapit-forge'
    const API = '/snapit-forge/api'
    const POLL_MS = 5000
    let boundT = null

    function warn(...args) { try { console.warn('[snapit-forge]', ...args) } catch (error) { /* noop */ } }

    function installLocale(ctx) {
      try {
        if (ctx && ctx.locale && typeof ctx.locale.register === 'function') {
          const register = function () {
            const disposers = []
            try { disposers.push(ctx.locale.register(NS, 'es', { 'panel.label': 'Arsenal SnapIt' })) } catch (error) { warn('locale es', error) }
            try { disposers.push(ctx.locale.register(NS, 'en', { 'panel.label': 'SnapIt arsenal' })) } catch (error) { warn('locale en', error) }
            return function () { for (const dispose of disposers) { if (typeof dispose === 'function') try { dispose() } catch (error) { /* gone */ } } }
          }
          if (typeof ctx.effect === 'function') ctx.effect(register, 'snapit-forge: labels')
          else register()
        }
        if (ctx && ctx.locale && typeof ctx.locale.bind === 'function') {
          const bound = ctx.locale.bind(NS)
          boundT = typeof bound === 'function' ? bound : null
        }
      } catch (error) { warn('locale', error) }
    }

    const CSS = `/* ---------- Foundation ---------- */
.sf-root {
  --sf-bg: #050908; --sf-panel: #08100c; --sf-panel-2: #0b1510; --sf-ink: #eaf3eb; --sf-muted: #8ea498;
  --sf-faint: #657b6f; --sf-line: rgba(165, 211, 184, .13); --sf-line-2: rgba(178, 222, 197, .24);
  --sf-acid: #c1ff4d; --sf-ice: #57e9f2; --sf-rose: #ff7a6b; --sf-amber: #ffb86b;
  --sf-mono: 'Cascadia Mono', 'IBM Plex Mono', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  --sf-body: 'Inter', 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif;
  box-sizing: border-box; flex: 1 1 auto; min-height: 0; height: 100%; width: 100%; overflow-y: auto; overflow-x: hidden;
  background-color: var(--sf-bg);
  background-image: radial-gradient(900px 480px at 88% -8%, rgba(193, 255, 77, .065), transparent 65%), radial-gradient(760px 500px at -8% 28%, rgba(87, 233, 242, .035), transparent 68%), linear-gradient(rgba(166, 210, 185, .028) 1px, transparent 1px), linear-gradient(90deg, rgba(166, 210, 185, .028) 1px, transparent 1px);
  background-size: auto, auto, 68px 68px, 68px 68px;
  color: var(--sf-ink); font-family: var(--sf-body); font-size: 13.5px; line-height: 1.5; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; color-scheme: dark; isolation: isolate;
}
.sf-root *, .sf-root *::before, .sf-root *::after { box-sizing: border-box; }
.sf-root button, .sf-root input, .sf-root select { font: inherit; }
.sf-root button { -webkit-tap-highlight-color: transparent; }
.sf-root ::selection { background: var(--sf-acid); color: #071005; }
.sf-root :focus-visible { outline: 2px solid var(--sf-ice); outline-offset: 2px; }
.sf-root::-webkit-scrollbar, .sf-drawer-scroll::-webkit-scrollbar, .sf-modal-scroll::-webkit-scrollbar, .sf-filters::-webkit-scrollbar, .sf-pipe-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
.sf-root::-webkit-scrollbar-track, .sf-drawer-scroll::-webkit-scrollbar-track, .sf-modal-scroll::-webkit-scrollbar-track { background: transparent; }
.sf-root::-webkit-scrollbar-thumb, .sf-drawer-scroll::-webkit-scrollbar-thumb, .sf-modal-scroll::-webkit-scrollbar-thumb { background: rgba(164, 208, 183, .22); border-radius: 99px; }
.sf-page { position: relative; z-index: 1; width: 100%; max-width: 1560px; margin: 0 auto; padding: 0 34px; }
.sf-kicker { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; font-family: var(--sf-mono); font-size: 10px; font-weight: 600; line-height: 1.5; letter-spacing: .13em; text-transform: uppercase; color: #b8cbbd; }
.sf-kicker-slash { color: var(--sf-acid); font-weight: 700; }
/* ---------- Topbar ---------- */
.sf-top { position: sticky; top: 0; z-index: 30; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px 22px; padding: 16px 0 15px; border-bottom: 1px solid var(--sf-line); background: rgba(5, 9, 8, .9); backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px); }
.sf-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
.sf-mark { position: relative; flex: none; display: flex; align-items: center; justify-content: center; gap: 2px; width: 45px; height: 45px; background: var(--sf-acid); color: #071006; font-family: var(--sf-mono); font-size: 17px; font-weight: 800; line-height: 1; letter-spacing: -.08em; clip-path: polygon(0 0, 100% 0, 100% 72%, 72% 100%, 0 100%); box-shadow: 0 0 24px -6px rgba(193, 255, 77, .45); }
.sf-mark i { font-style: normal; font-weight: 500; color: #528018; }
.sf-brand-name { font-family: var(--sf-mono); font-size: 14px; font-weight: 600; line-height: 1.25; letter-spacing: .055em; color: #eef8ed; white-space: nowrap; }
.sf-brand-name b { color: var(--sf-acid); font-weight: 700; }
.sf-brand-sub { margin-top: 6px; font-family: var(--sf-mono); font-size: 8px; font-weight: 500; line-height: 1.4; letter-spacing: .12em; color: var(--sf-faint); white-space: nowrap; }
.sf-top-right { display: flex; align-items: center; flex-wrap: wrap; justify-content: flex-end; gap: 12px 15px; min-width: 0; }
.sf-telemetry { display: flex; align-items: stretch; flex-wrap: wrap; border: 1px solid var(--sf-line); background: rgba(8, 15, 11, .72); min-width: 0; }
.sf-titem { display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 6px 12px; border-right: 1px solid var(--sf-line); text-decoration: none; color: inherit; min-width: 0; }
.sf-tlabel { font-family: var(--sf-mono); font-size: 8px; font-weight: 500; line-height: 1.2; letter-spacing: .11em; color: var(--sf-faint); }
.sf-tvalue { font-family: var(--sf-mono); font-size: 10px; font-weight: 600; line-height: 1.3; letter-spacing: .025em; color: #d6e5da; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sf-telemetry a.sf-titem:hover .sf-tvalue { color: var(--sf-acid); }
.sf-signal { display: inline-flex; align-items: center; gap: 6px; padding: 0 11px; font-family: var(--sf-mono); font-size: 8px; font-weight: 700; line-height: 1.4; letter-spacing: .08em; color: var(--sf-acid); white-space: nowrap; }
.sf-signal > i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; box-shadow: 0 0 8px currentColor; flex: none; }
.sf-signal.is-scanning > i { animation: sf-pulse 1.3s ease-out infinite; }
.sf-signal.is-down { color: var(--sf-rose); }
.sf-plan-btn { flex: none; height: 36px; min-height: 36px; padding: 0 11px; font-size: 9px; }
/* ---------- Buttons ---------- */
.sf-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 36px; margin: 0; padding: 0 14px; border: 1px solid transparent; border-radius: 1px; background: transparent; color: var(--sf-ink); font-family: var(--sf-mono); font-size: 10.5px; font-weight: 700; line-height: 1.2; letter-spacing: .065em; text-transform: uppercase; text-decoration: none; white-space: nowrap; cursor: pointer; transition: background-color .16s ease, border-color .16s ease, color .16s ease, transform .16s ease, box-shadow .16s ease; }
.sf-btn:hover:not(:disabled) { transform: translateY(-1px); }
.sf-btn:active:not(:disabled) { transform: translateY(0); }
.sf-btn:disabled { opacity: .46; cursor: not-allowed; filter: saturate(.65); }
.sf-btn svg { flex: none; }
.sf-btn-primary { border-color: #d4ff83; background: linear-gradient(180deg, #d0ff6a 0%, #b8f541 100%); color: #081005; font-weight: 800; box-shadow: 0 10px 28px -18px rgba(193, 255, 77, .8), inset 0 1px 0 rgba(255, 255, 255, .3); }
.sf-btn-primary:hover:not(:disabled) { background: #d6ff82; border-color: #e6ffb0; box-shadow: 0 12px 32px -14px rgba(193, 255, 77, .55), inset 0 1px 0 rgba(255, 255, 255, .35); }
.sf-btn-ghost { border-color: var(--sf-line-2); background: rgba(11, 20, 15, .62); color: #d4e4d9; }
.sf-btn-ghost:hover:not(:disabled) { border-color: rgba(193, 255, 77, .48); background: rgba(193, 255, 77, .06); color: var(--sf-acid); }
.sf-btn-warn { border-color: rgba(255, 122, 107, .45); background: rgba(255, 122, 107, .08); color: #ffa397; }
.sf-btn-warn:hover:not(:disabled) { border-color: rgba(255, 122, 107, .75); background: rgba(255, 122, 107, .14); }
.sf-btn-lg { min-height: 50px; padding: 0 20px; font-size: 11.5px; letter-spacing: .07em; }
.sf-btn-sm { min-height: 37px; padding: 0 11px; font-size: 9.5px; letter-spacing: .055em; }
.sf-btn-act { min-height: 42px; padding: 0 13px; }
.sf-spinner { display: inline-block; flex: none; width: 12px; height: 12px; border: 2px solid rgba(7, 16, 8, .2); border-top-color: currentColor; border-radius: 50%; animation: sf-spin .75s linear infinite; }
.sf-inline-state { display: inline-flex; align-items: center; gap: 8px; font-family: var(--sf-mono); font-size: 9.5px; font-weight: 600; letter-spacing: .06em; line-height: 1.4; color: #9fb6a8; text-transform: uppercase; }
.sf-inline-state .sf-spinner { color: var(--sf-acid); border-color: rgba(193, 255, 77, .18); border-top-color: var(--sf-acid); }
/* ---------- Hero ---------- */
.sf-hero { display: grid; grid-template-columns: minmax(0, 1.18fr) minmax(300px, .82fr); align-items: center; gap: 40px; padding: 48px 0 40px; }
.sf-hero-copy { min-width: 0; }
.sf-hero .sf-kicker { margin-bottom: 21px; }
.sf-hero-title { margin: 0 0 22px; font-family: var(--sf-mono); font-size: clamp(40px, 4.5vw, 80px); font-weight: 700; line-height: .97; letter-spacing: -.055em; text-transform: uppercase; }
.sf-title-solid, .sf-title-outline { display: block; white-space: nowrap; }
.sf-title-solid { color: #f1f9ed; text-shadow: 0 0 50px rgba(236, 255, 225, .07); }
.sf-title-outline { color: transparent; -webkit-text-stroke: 1px rgba(193, 255, 77, .72); text-shadow: 0 0 32px rgba(193, 255, 77, .08); margin-top: .05em; }
.sf-lead { max-width: 650px; margin: 0 0 27px; font-size: 15px; line-height: 1.68; color: #a6b9ad; }
.sf-lead strong { display: inline-block; color: var(--sf-acid); font-family: var(--sf-mono); font-size: 11px; font-weight: 700; letter-spacing: .1em; padding: 2px 5px; background: rgba(193, 255, 77, .08); border: 1px solid rgba(193, 255, 77, .16); }
.sf-hero-controls { display: flex; align-items: stretch; flex-wrap: wrap; gap: 11px; }
.sf-auto { display: flex; align-items: center; gap: 16px; min-height: 50px; margin: 0; padding: 0 13px 0 15px; border: 1px solid var(--sf-line); border-radius: 1px; background: rgba(8, 15, 11, .7); color: #a6baad; cursor: pointer; text-align: left; transition: border-color .16s ease, background-color .16s ease; }
.sf-auto:hover:not(:disabled) { border-color: var(--sf-line-2); }
.sf-auto:disabled { opacity: .5; cursor: not-allowed; }
.sf-auto.is-on { border-color: rgba(193, 255, 77, .35); background: rgba(193, 255, 77, .055); }
.sf-auto-copy { display: flex; flex-direction: column; gap: 4px; }
.sf-auto-copy strong { font-family: var(--sf-mono); font-size: 9.5px; font-weight: 700; letter-spacing: .09em; color: #d4e4d8; }
.sf-auto-copy small { font-family: var(--sf-mono); font-size: 8px; font-weight: 500; letter-spacing: .1em; color: var(--sf-faint); }
.sf-auto.is-on .sf-auto-copy strong, .sf-auto.is-on .sf-auto-copy small { color: var(--sf-acid); }
.sf-switch { position: relative; flex: none; display: inline-flex; align-items: center; width: 35px; height: 19px; padding: 2px; border: 1px solid var(--sf-line-2); border-radius: 99px; background: #050a07; transition: background-color .18s ease, border-color .18s ease; }
.sf-switch i { display: block; width: 13px; height: 13px; border-radius: 50%; background: #708478; transition: transform .18s ease, background-color .18s ease; }
.sf-auto.is-on .sf-switch { border-color: var(--sf-acid); background: rgba(193, 255, 77, .15); }
.sf-auto.is-on .sf-switch i { transform: translateX(15px); background: var(--sf-acid); box-shadow: 0 0 12px rgba(193, 255, 77, .5); }
.sf-hero-hint { display: flex; align-items: flex-start; gap: 8px; margin: 18px 0 0; max-width: 560px; font-family: var(--sf-mono); font-size: 9.5px; line-height: 1.6; letter-spacing: .01em; color: #758d7f; }
.sf-hint-mark { color: var(--sf-acid); flex: none; font-size: 12px; line-height: 1.25; }
/* ---------- Radar ---------- */
.sf-radar { position: relative; width: 100%; max-width: 464px; min-height: 425px; justify-self: end; display: flex; flex-direction: column; justify-content: space-between; gap: 5px; padding: 15px 17px 13px; border: 1px solid rgba(166, 213, 185, .16); background-color: rgba(6, 13, 10, .72); background-image: radial-gradient(ellipse at 50% 50%, rgba(193, 255, 77, .07), transparent 58%), linear-gradient(150deg, rgba(255, 255, 255, .025), transparent 40%); box-shadow: 0 25px 60px -35px #000, inset 0 0 60px rgba(0, 0, 0, .25); overflow: hidden; }
.sf-radar::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, transparent 0 4px, rgba(255, 255, 255, .018) 4px 5px); pointer-events: none; }
.sf-radar-hud { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 12px; font-family: var(--sf-mono); font-size: 8.5px; line-height: 1.5; letter-spacing: .105em; color: #728a7b; text-transform: uppercase; }
.sf-hud-strong { color: #bdd1c0; font-weight: 600; }
.sf-radar-frame { position: relative; z-index: 1; flex: 1; display: grid; place-items: center; min-height: 0; padding: 4px 0; }
.sf-corner { position: absolute; width: 15px; height: 15px; pointer-events: none; opacity: .8; }
.sf-corner-tl { top: 3px; left: 3px; border-top: 1px solid var(--sf-acid); border-left: 1px solid var(--sf-acid); }
.sf-corner-tr { top: 3px; right: 3px; border-top: 1px solid var(--sf-acid); border-right: 1px solid var(--sf-acid); }
.sf-corner-bl { bottom: 3px; left: 3px; border-bottom: 1px solid var(--sf-acid); border-left: 1px solid var(--sf-acid); }
.sf-corner-br { bottom: 3px; right: 3px; border-bottom: 1px solid var(--sf-acid); border-right: 1px solid var(--sf-acid); }
.sf-scope { position: relative; display: grid; place-items: center; width: min(296px, 81%); aspect-ratio: 1 / 1; border-radius: 50%; border: 1px solid rgba(193, 255, 77, .26); background-color: #07110b; background-image: repeating-radial-gradient(circle at 50% 50%, transparent 0 36px, rgba(193, 255, 77, .105) 36px 37px), radial-gradient(circle at 50% 50%, rgba(193, 255, 77, .08), rgba(4, 10, 7, .15) 58%, rgba(2, 7, 5, .55)); box-shadow: 0 0 0 1px rgba(193, 255, 77, .04), 0 0 60px rgba(193, 255, 77, .07), inset 0 0 36px rgba(193, 255, 77, .04); overflow: hidden; }
.sf-scope::after { content: ''; position: absolute; inset: 8px; border: 1px dashed rgba(193, 255, 77, .13); border-radius: 50%; pointer-events: none; z-index: 2; }
.sf-sweep { position: absolute; z-index: 1; inset: 0; border-radius: 50%; background: conic-gradient(from 0deg at 50% 50%, transparent 0deg, transparent 300deg, rgba(87, 233, 242, .07) 318deg, rgba(193, 255, 77, .29) 359deg); animation: sf-sweep 8s linear infinite; pointer-events: none; }
.sf-axis { position: absolute; z-index: 2; opacity: .7; pointer-events: none; }
.sf-axis-x { top: 50%; left: 0; width: 100%; height: 1px; background: linear-gradient(90deg, transparent, rgba(193, 255, 77, .27) 20%, rgba(193, 255, 77, .27) 80%, transparent); }
.sf-axis-y { left: 50%; top: 0; height: 100%; width: 1px; background: linear-gradient(180deg, transparent, rgba(193, 255, 77, .27) 20%, rgba(193, 255, 77, .27) 80%, transparent); }
.sf-blip { position: absolute; z-index: 3; width: 6px; height: 6px; border-radius: 50%; transform: translate(-50%, -50%); box-shadow: 0 0 10px currentColor; animation: sf-blip 4.8s ease-in-out infinite; }
.sf-blip.is-solid { width: 8px; height: 8px; box-shadow: 0 0 0 3px rgba(193, 255, 77, .12), 0 0 12px currentColor; }
.sf-scope-core { position: relative; z-index: 4; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; width: 41%; aspect-ratio: 1; border: 1px solid rgba(193, 255, 77, .22); border-radius: 50%; background: rgba(5, 12, 8, .82); box-shadow: 0 0 30px rgba(0, 0, 0, .55), inset 0 0 22px rgba(193, 255, 77, .04); }
.sf-scope-count { font-family: var(--sf-mono); font-size: clamp(25px, 2.7vw, 39px); font-weight: 700; line-height: 1; letter-spacing: -.06em; color: var(--sf-acid); text-shadow: 0 0 24px rgba(193, 255, 77, .28); font-variant-numeric: tabular-nums; }
.sf-scope-core small { margin-top: 5px; font-family: var(--sf-mono); font-size: 7.5px; font-weight: 600; line-height: 1; letter-spacing: .16em; color: #8ca896; }
/* ---------- Pipeline ---------- */
.sf-pipe-scroll { margin: 0 0 42px; border-top: 1px solid var(--sf-line); border-bottom: 1px solid var(--sf-line); background: rgba(6, 12, 9, .54); overflow-x: auto; scrollbar-width: thin; }
.sf-pipe { display: grid; grid-template-columns: repeat(5, minmax(155px, 1fr)); min-width: 800px; }
.sf-pipe-node { position: relative; display: flex; align-items: center; gap: 10px; padding: 14px 15px 13px; border-right: 1px solid var(--sf-line); min-width: 0; }
.sf-pipe-node:last-child { border-right: 0; }
.sf-pipe-node.is-hot { background: linear-gradient(180deg, rgba(193, 255, 77, .045), transparent 75%); }
.sf-pipe-node.is-target.is-hot { background: linear-gradient(180deg, rgba(193, 255, 77, .12), rgba(193, 255, 77, .02)); box-shadow: inset 0 2px 0 var(--sf-acid); }
.sf-pipe-n { align-self: flex-start; margin-top: 2px; font-family: var(--sf-mono); font-size: 8px; font-weight: 600; line-height: 1.3; letter-spacing: .05em; color: var(--sf-faint); flex: none; }
.sf-pipe-copy { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.sf-pipe-copy strong { font-family: var(--sf-mono); font-size: 10px; font-weight: 700; line-height: 1.35; letter-spacing: .09em; color: #d6e5d9; }
.sf-pipe-copy small { font-family: var(--sf-body); font-size: 10px; line-height: 1.35; color: #768d7f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sf-pipe-count { flex: none; font-family: var(--sf-mono); font-size: 24px; font-weight: 600; line-height: 1; letter-spacing: -.05em; color: #61766a; font-variant-numeric: tabular-nums; }
.sf-pipe-node.is-hot .sf-pipe-count { color: var(--sf-acid); }
.sf-pipe-node.is-target .sf-pipe-copy strong { color: var(--sf-acid); }
/* ---------- Banners ---------- */
.sf-banners { display: flex; flex-direction: column; gap: 8px; }
.sf-banners:not(:empty) { margin-bottom: 18px; }
.sf-banner { display: flex; align-items: center; gap: 11px; padding: 10px 12px; border: 1px solid rgba(255, 122, 107, .28); border-left: 2px solid var(--sf-rose); background: rgba(255, 122, 107, .055); color: #f3c1b9; }
.sf-banner-mark { display: grid; place-items: center; flex: none; width: 21px; height: 21px; border: 1px solid rgba(255, 122, 107, .4); color: #ff9789; font-family: var(--sf-mono); font-size: 11px; font-weight: 700; }
.sf-banner-copy { flex: 1; min-width: 0; }
.sf-banner-copy strong { display: block; font-family: var(--sf-mono); font-size: 9px; font-weight: 700; line-height: 1.4; letter-spacing: .09em; color: #ffb3a8; }
.sf-banner-copy p { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; margin: 3px 0 0; font-size: 11.5px; line-height: 1.5; color: #d2a8a0; overflow-wrap: anywhere; }
.sf-banner-btn { flex: none; padding: 8px 10px; border: 1px solid rgba(255, 122, 107, .3); background: transparent; color: #f2bdb4; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 600; line-height: 1.2; letter-spacing: .05em; cursor: pointer; }
.sf-banner-btn:hover:not(:disabled) { border-color: rgba(255, 122, 107, .6); background: rgba(255, 122, 107, .1); }
.sf-banner-btn:disabled { opacity: .5; cursor: not-allowed; }
/* ---------- Gallery chrome ---------- */
.sf-gallery { min-width: 0; }
.sf-section-head { display: flex; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; gap: 18px 25px; }
.sf-section-head > div:first-child { min-width: 0; }
.sf-section-head .sf-kicker { margin-bottom: 9px; font-size: 9px; color: #869d8f; }
.sf-section-title { margin: 0; font-family: var(--sf-mono); font-size: 27px; font-weight: 600; line-height: 1.1; letter-spacing: -.035em; color: #eef7ee; }
.sf-section-title span { color: #708779; font-weight: 400; }
.sf-section-sub { margin: 9px 0 0; font-size: 12px; line-height: 1.55; color: #879c8f; max-width: 650px; }
.sf-search { display: flex; align-items: center; gap: 8px; flex: 0 1 330px; height: 40px; padding: 0 8px 0 12px; border: 1px solid var(--sf-line); background: rgba(8, 15, 11, .75); color: #829a8a; transition: border-color .16s ease, box-shadow .16s ease; }
.sf-search:focus-within { border-color: rgba(193, 255, 77, .42); box-shadow: 0 0 0 3px rgba(193, 255, 77, .055); color: var(--sf-acid); }
.sf-search input { flex: 1; min-width: 0; height: 100%; margin: 0; padding: 0; border: 0; outline: 0; background: transparent; color: #e2efe5; font-family: var(--sf-body); font-size: 12px; line-height: 1.4; }
.sf-search input::placeholder { color: #61776b; opacity: 1; }
.sf-search input::-webkit-search-cancel-button { display: none; }
.sf-search-clear { display: grid; place-items: center; flex: none; width: 24px; height: 24px; border: 0; background: transparent; color: #81998b; cursor: pointer; }
.sf-search-clear:hover { color: var(--sf-acid); }
.sf-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 20px; margin: 22px 0 20px; }
.sf-filters { display: flex; align-items: center; flex-wrap: wrap; gap: 3px; min-width: 0; }
.sf-filter { display: inline-flex; align-items: center; gap: 7px; padding: 8px 9px; margin: 0; border: 1px solid transparent; border-radius: 1px; background: transparent; color: #8da498; font-family: var(--sf-mono); font-size: 9.5px; font-weight: 600; line-height: 1.2; letter-spacing: .055em; white-space: nowrap; cursor: pointer; transition: color .15s ease, background-color .15s ease, border-color .15s ease; }
.sf-filter:hover { color: #e4f0e7; background: rgba(255, 255, 255, .035); }
.sf-filter.is-active { color: #e9f8e1; border-color: rgba(193, 255, 77, .25); background: rgba(193, 255, 77, .08); }
.sf-filter-count { display: inline-grid; place-items: center; min-width: 18px; height: 17px; padding: 0 4px; background: rgba(255, 255, 255, .055); color: #91a79a; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 500; line-height: 1; letter-spacing: 0; font-variant-numeric: tabular-nums; }
.sf-filter.is-active .sf-filter-count { background: rgba(193, 255, 77, .14); color: var(--sf-acid); }
.sf-sort { display: flex; align-items: center; gap: 8px; font-family: var(--sf-mono); font-size: 8px; font-weight: 500; letter-spacing: .1em; color: var(--sf-faint); white-space: nowrap; }
.sf-sort select { max-width: 190px; margin: 0; padding: 6px 7px; border: 1px solid var(--sf-line); border-radius: 1px; background-color: rgba(8, 15, 11, .75); color: #c9dace; font-family: var(--sf-mono); font-size: 9px; font-weight: 500; line-height: 1.4; letter-spacing: .025em; cursor: pointer; }
.sf-sort select:hover { border-color: var(--sf-line-2); }
/* ---------- Cards ---------- */
.sf-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 292px), 1fr)); gap: 20px; align-items: stretch; }
.sf-card { position: relative; display: flex; flex-direction: column; min-width: 0; border: 1px solid var(--sf-line); border-radius: 2px; background: linear-gradient(180deg, #0a130e 0%, #080e0b 100%); overflow: hidden; transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.sf-card:hover, .sf-card:focus-within { transform: translateY(-3px); border-color: var(--sf-line-2); box-shadow: 0 20px 44px -26px rgba(0, 0, 0, .9), 0 0 32px -22px var(--sf-a); }
.sf-card.is-pending { border-color: rgba(193, 255, 77, .25); }
.sf-card.is-pending:hover { border-color: rgba(193, 255, 77, .48); box-shadow: 0 20px 44px -26px #000, 0 0 30px -20px rgba(193, 255, 77, .3); }
.sf-card.is-attention { border-color: rgba(255, 122, 107, .27); }
.sf-card.is-attention:hover { border-color: rgba(255, 122, 107, .5); }
.sf-cover { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; flex: none; width: 100%; height: 186px; margin: 0; padding: 14px 15px 12px; border: 0; border-bottom: 1px solid var(--sf-line); border-radius: 0; overflow: hidden; background-color: #08140e; background-image: radial-gradient(105% 125% at 98% 0%, color-mix(in srgb, var(--sf-a) 28%, transparent) 0%, transparent 56%), linear-gradient(118deg, rgba(255, 255, 255, .055) 0%, transparent 43%), repeating-linear-gradient(90deg, rgba(255, 255, 255, .028) 0 1px, transparent 1px 8px); color: var(--sf-a); font-family: var(--sf-mono); text-align: left; cursor: pointer; transition: background-color .2s ease; }
.sf-cover::after { content: ''; position: absolute; z-index: 0; right: -54px; bottom: -79px; width: 190px; height: 190px; border: 1px solid var(--sf-a); border-radius: 50%; opacity: .16; box-shadow: 0 0 0 21px rgba(255, 255, 255, .04), 0 0 0 43px rgba(255, 255, 255, .022); pointer-events: none; transition: transform .35s ease, opacity .25s ease; }
.sf-card:hover .sf-cover::after { transform: scale(1.05); opacity: .22; }
.sf-cover:focus-visible { outline-offset: -4px; }
.sf-cover-top { position: relative; z-index: 2; display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; width: 100%; }
.sf-badge { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 5px 7px; border: 1px solid color-mix(in srgb, var(--sf-status) 36%, transparent); border-radius: 1px; background: rgba(4, 10, 7, .72); color: var(--sf-status); font-family: var(--sf-mono); font-size: 8.5px; font-weight: 700; line-height: 1.15; letter-spacing: .075em; white-space: nowrap; backdrop-filter: blur(5px); }
.sf-badge-dot { flex: none; width: 4px; height: 4px; border-radius: 50%; background: var(--sf-status); box-shadow: 0 0 7px var(--sf-status); }
.sf-index { flex: none; padding-top: 3px; font-family: var(--sf-mono); font-size: 9px; font-weight: 500; line-height: 1.4; letter-spacing: .055em; color: rgba(224, 240, 227, .42); }
.sf-cover-mid { position: relative; z-index: 2; display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; width: 100%; margin-top: auto; }
.sf-cover-class { display: flex; flex-direction: column; min-width: 0; padding-bottom: 3px; font-family: var(--sf-mono); font-size: 8px; font-weight: 600; line-height: 1.65; letter-spacing: .075em; color: rgba(222, 239, 226, .7); overflow-wrap: anywhere; transition: color .2s ease; }
.sf-cover-class i { font-style: normal; font-weight: 500; font-size: 7.5px; color: var(--sf-a); opacity: .8; }
.sf-card:hover .sf-cover-class { color: #edf8ef; }
.sf-cover-glyph { flex: none; font-family: var(--sf-mono); font-size: 75px; font-weight: 400; line-height: .72; color: var(--sf-a); text-shadow: 0 0 30px color-mix(in srgb, var(--sf-a) 32%, transparent); transform: translateY(4px); transition: transform .24s ease; user-select: none; }
.sf-card:hover .sf-cover-glyph { transform: translateY(0) scale(1.03); }
.sf-cover-foot { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; margin-top: 7px; font-family: var(--sf-mono); font-size: 7.5px; font-weight: 500; line-height: 1.5; letter-spacing: .1em; color: rgba(216, 236, 222, .42); white-space: nowrap; overflow: hidden; }
.sf-barcode { flex: none; width: 64px; height: 10px; background: repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px 3px, currentColor 3px 4px, transparent 4px 6px, currentColor 6px 8px, transparent 8px 10px); opacity: .65; }
.sf-card-body { display: flex; flex-direction: column; flex: 1; min-width: 0; padding: 16px 16px 14px; }
.sf-title-btn { display: block; width: 100%; margin: 0 0 8px; padding: 0; border: 0; border-radius: 0; background: transparent; color: inherit; text-align: left; cursor: pointer; }
.sf-owner { display: block; margin-bottom: 4px; font-family: var(--sf-mono); font-size: 9.5px; font-weight: 500; line-height: 1.4; letter-spacing: .025em; color: #789080; overflow-wrap: anywhere; }
.sf-name { display: block; font-family: var(--sf-mono); font-size: 21px; font-weight: 600; line-height: 1.25; letter-spacing: -.035em; color: #eff8ef; overflow-wrap: anywhere; transition: color .16s ease; }
.sf-title-btn:hover .sf-name { color: var(--sf-a); }
.sf-desc { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; min-height: 3em; margin: 0 0 13px; font-family: var(--sf-body); font-size: 12.5px; line-height: 1.55; color: #96ada0; overflow-wrap: anywhere; }
.sf-tags { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 12px; }
.sf-tag { max-width: 100%; padding: 3px 6px; border: 1px solid rgba(193, 255, 77, .1); border-radius: 1px; background: rgba(193, 255, 77, .035); color: #a9c498; font-family: var(--sf-mono); font-size: 8px; font-weight: 500; line-height: 1.4; letter-spacing: .015em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sf-tag-dim { border-color: var(--sf-line); background: rgba(255, 255, 255, .025); color: #7e9688; }
.sf-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 11px; margin-top: auto; font-family: var(--sf-body); font-size: 10.5px; line-height: 1.4; color: #7e9486; }
.sf-star { color: #ffd177; font-family: var(--sf-mono); font-size: 10px; }
.sf-card-error { display: flex; align-items: flex-start; gap: 7px; margin: 12px 0 0; padding: 8px 9px; border-left: 2px solid var(--sf-rose); background: rgba(255, 122, 107, .06); color: #e6aea5; font-size: 10.5px; line-height: 1.55; overflow: hidden; }
.sf-card-error b { flex: none; color: #ff9587; font-family: var(--sf-mono); font-size: 10px; }
.sf-card-error span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.sf-card-foot { display: flex; flex-direction: column; align-items: stretch; gap: 10px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--sf-line); }
.sf-foot-note { display: block; font-family: var(--sf-mono); font-size: 9px; font-weight: 500; line-height: 1.55; letter-spacing: .055em; color: #81988a; overflow-wrap: anywhere; }
.sf-card-foot .sf-btn-act, .sf-card-foot .sf-inline-state { width: 100%; }
.sf-card-foot .sf-inline-state { justify-content: center; min-height: 37px; }
/* ---------- Empty, load more, footer ---------- */
.sf-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 64px 24px; border: 1px dashed var(--sf-line-2); background: rgba(7, 14, 10, .5); text-align: center; }
.sf-empty-glyph { font-family: var(--sf-mono); font-size: 62px; font-weight: 400; line-height: 1; color: rgba(193, 255, 77, .45); margin-bottom: 16px; }
.sf-empty h3 { margin: 0 0 8px; font-family: var(--sf-mono); font-size: 17px; font-weight: 600; letter-spacing: -.015em; color: #e9f5ea; }
.sf-empty p { max-width: 440px; margin: 0 0 19px; font-size: 12.5px; line-height: 1.65; color: #8fa698; }
.sf-more-wrap { display: flex; justify-content: center; margin-top: 30px; }
.sf-more { display: inline-flex; align-items: center; gap: 9px; padding: 10px 17px; border: 1px solid var(--sf-line-2); border-radius: 1px; background: rgba(10, 19, 13, .65); color: #d5e5d9; font-family: var(--sf-mono); font-size: 9.5px; font-weight: 600; letter-spacing: .085em; cursor: pointer; transition: border-color .16s ease, color .16s ease, background-color .16s ease; }
.sf-more:hover { border-color: rgba(193, 255, 77, .45); background: rgba(193, 255, 77, .05); color: var(--sf-acid); }
.sf-more span { color: #7d9686; font-size: 8px; font-weight: 500; }
.sf-foot { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px 20px; margin-top: 42px; padding: 18px 0 28px; border-top: 1px solid var(--sf-line); font-family: var(--sf-mono); font-size: 8px; font-weight: 500; line-height: 1.6; letter-spacing: .08em; color: #6d8476; overflow-wrap: anywhere; }
.sf-foot-brand { white-space: nowrap; }
.sf-foot-brand b { color: #afc4b3; font-weight: 600; }
.sf-foot-path { overflow-wrap: anywhere; }
.sf-foot-sign { color: #80988a; }
/* ---------- Drawer ---------- */
.sf-overlay { position: fixed; inset: 0; z-index: 9999; display: flex; justify-content: flex-end; background: rgba(1, 4, 2, .76); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); animation: sf-fade .18s ease both; }
.sf-overlay-center { align-items: center; justify-content: center; padding: 24px; }
.sf-drawer { display: flex; flex-direction: column; width: min(640px, 100vw); height: 100%; max-height: 100%; overflow: hidden; border: 0; border-left: 1px solid rgba(185, 226, 200, .2); background: #080e0b; color: var(--sf-ink); box-shadow: -35px 0 80px rgba(0, 0, 0, .55); animation: sf-slide-in .28s cubic-bezier(.22, .8, .28, 1) both; }
.sf-drawer-cover { position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; flex: none; min-height: 190px; padding: 17px 23px 18px; border-bottom: 1px solid color-mix(in srgb, var(--sf-a) 20%, var(--sf-line)); overflow: hidden; background-color: #09140e; background-image: radial-gradient(105% 150% at 96% 10%, color-mix(in srgb, var(--sf-a) 26%, transparent), transparent 58%), linear-gradient(116deg, rgba(255, 255, 255, .055), transparent 48%), repeating-linear-gradient(90deg, rgba(255, 255, 255, .026) 0 1px, transparent 1px 9px); }
.sf-drawer-cover::after { content: ''; position: absolute; z-index: 0; right: -35px; top: -105px; width: 250px; height: 250px; border: 1px solid var(--sf-a); border-radius: 50%; opacity: .18; box-shadow: 0 0 0 25px rgba(255, 255, 255, .035), 0 0 0 52px rgba(255, 255, 255, .02); pointer-events: none; }
.sf-drawer-cover-top { position: relative; z-index: 3; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.sf-icon-btn { display: grid; place-items: center; flex: none; width: 34px; height: 34px; margin: 0; padding: 0; border: 1px solid rgba(210, 237, 218, .22); border-radius: 1px; background: rgba(4, 10, 7, .5); color: #d8e9dc; cursor: pointer; transition: border-color .16s ease, color .16s ease, background-color .16s ease; }
.sf-icon-btn:hover { border-color: var(--sf-acid); background: rgba(193, 255, 77, .1); color: var(--sf-acid); }
.sf-drawer-glyph { position: absolute; z-index: 1; right: 32px; top: 50%; transform: translateY(-48%); font-family: var(--sf-mono); font-size: 145px; font-weight: 400; line-height: 1; color: var(--sf-a); opacity: .88; text-shadow: 0 0 48px color-mix(in srgb, var(--sf-a) 34%, transparent); pointer-events: none; user-select: none; }
.sf-drawer-tag { position: relative; z-index: 3; display: block; max-width: 63%; margin-top: 58px; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 600; line-height: 1.6; letter-spacing: .085em; color: color-mix(in srgb, var(--sf-a) 55%, #eaf6ea); overflow-wrap: anywhere; }
.sf-drawer-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 23px 26px 26px; overscroll-behavior: contain; scrollbar-width: thin; }
.sf-drawer-title-wrap { min-width: 0; }
.sf-owner-lg { margin-bottom: 5px; font-size: 10.5px; color: #8aa193; }
.sf-drawer-title { margin: 0; font-family: var(--sf-mono); font-size: clamp(23px, 3vw, 29px); font-weight: 600; line-height: 1.2; letter-spacing: -.04em; color: #f0f9ee; overflow-wrap: anywhere; }
.sf-drawer-desc { margin: 13px 0 0; font-size: 13.5px; line-height: 1.68; color: #a7bbad; overflow-wrap: anywhere; white-space: pre-line; }
.sf-note { margin: 16px 0 0; padding: 11px 13px; border: 1px solid rgba(193, 255, 77, .13); border-left: 2px solid var(--sf-a); background: rgba(193, 255, 77, .035); font-family: var(--sf-body); }
.sf-note b { display: block; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 700; line-height: 1.5; letter-spacing: .085em; color: var(--sf-a); }
.sf-note p { margin: 5px 0 0; font-size: 12px; line-height: 1.62; color: #a8bbae; overflow-wrap: anywhere; }
.sf-note small { display: block; margin-top: 6px; font-size: 10.5px; line-height: 1.55; color: #7d9586; }
.sf-note .sf-inline-state { margin-top: 8px; font-size: 8.5px; }
.sf-note-error { border-color: rgba(255, 122, 107, .2); border-left-color: var(--sf-rose); background: rgba(255, 122, 107, .045); }
.sf-note-error b { color: #ff9c8f; }
.sf-note-error p { color: #e7b1a8; }
.sf-note-ok { border-color: rgba(193, 255, 77, .2); background: rgba(193, 255, 77, .045); }
.sf-unstarred { margin: 13px 0 0; padding: 8px 10px; border: 1px dashed var(--sf-line-2); font-family: var(--sf-mono); font-size: 9px; line-height: 1.6; color: #9bb0a2; }
.sf-sec-title { margin: 25px 0 12px; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 700; line-height: 1.5; letter-spacing: .13em; color: #81998b; }
.sf-chain { margin: 0; padding: 0; list-style: none; }
.sf-step { position: relative; display: flex; align-items: flex-start; gap: 11px; padding-bottom: 19px; }
.sf-step:last-child { padding-bottom: 0; }
.sf-step:not(:last-child)::before { content: ''; position: absolute; left: 12px; top: 25px; bottom: -1px; width: 1px; background: linear-gradient(180deg, var(--sf-line-2), var(--sf-line)); }
.sf-step-node { position: relative; z-index: 1; display: grid; place-items: center; flex: none; width: 25px; height: 25px; border: 1px solid var(--sf-line-2); border-radius: 50%; background: #09110d; color: #738c7d; font-family: var(--sf-mono); font-size: 7.5px; font-weight: 600; line-height: 1; letter-spacing: 0; }
.sf-step.is-done .sf-step-node { border-color: var(--sf-a); background: var(--sf-a); color: #081005; }
.sf-step.is-next .sf-step-node { border-color: var(--sf-a); color: var(--sf-a); box-shadow: 0 0 0 4px color-mix(in srgb, var(--sf-a) 11%, transparent); }
.sf-step-body { flex: 1; min-width: 0; padding-top: 1px; }
.sf-step-head { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 10px; }
.sf-step-head strong { font-family: var(--sf-mono); font-size: 10px; font-weight: 700; line-height: 1.5; letter-spacing: .045em; color: #d8e8dc; }
.sf-step:not(.is-done):not(.is-next) .sf-step-head strong { color: #7d9385; }
.sf-step-when { font-family: var(--sf-mono); font-size: 8.5px; font-weight: 500; line-height: 1.5; letter-spacing: .015em; color: #738a7c; white-space: nowrap; }
.sf-step-body p { margin: 4px 0 0; font-size: 11.5px; line-height: 1.6; color: #8fa597; overflow-wrap: anywhere; }
.sf-step-body > .sf-link, .sf-step-body > .sf-mono { margin-top: 4px; }
.sf-link { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; color: var(--sf-acid); font-family: var(--sf-mono); font-size: 10.5px; font-weight: 500; line-height: 1.55; text-decoration: none; overflow-wrap: anywhere; }
.sf-link:hover { text-decoration: underline; text-underline-offset: 2px; }
.sf-link svg { flex: none; }
.sf-dim { color: #7f9688; }
.sf-mono { font-family: var(--sf-mono); font-size: 10px; line-height: 1.55; overflow-wrap: anywhere; }
.sf-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; margin: 0; border: 1px solid var(--sf-line); background: var(--sf-line); }
.sf-fields > div { min-width: 0; padding: 9px 11px; background: #0a120e; }
.sf-fields dt { margin: 0 0 3px; font-family: var(--sf-mono); font-size: 7.5px; font-weight: 500; line-height: 1.4; letter-spacing: .1em; color: #708779; }
.sf-fields dd { margin: 0; font-family: var(--sf-body); font-size: 11.5px; line-height: 1.5; color: #bfd1c3; overflow-wrap: anywhere; }
.sf-fields .sf-field-wide { grid-column: 1 / -1; }
.sf-path { display: inline-block; max-width: 100%; padding: 2px 4px; border: 1px solid rgba(193, 255, 77, .12); background: rgba(193, 255, 77, .035); color: #badd9e; font-family: var(--sf-mono); font-size: 10px; line-height: 1.55; white-space: normal; word-break: break-all; }
.sf-drawer-safety { display: flex; align-items: flex-start; gap: 10px; margin-top: 16px; padding: 10px 11px; border: 1px solid var(--sf-line); background: rgba(255, 255, 255, .017); }
.sf-drawer-safety > span { flex: none; color: var(--sf-acid); font-size: 16px; line-height: 1.2; }
.sf-drawer-safety p { margin: 0; font-size: 10.5px; line-height: 1.6; color: #829a8b; }
.sf-drawer-foot { display: flex; align-items: center; justify-content: space-between; flex: none; flex-wrap: wrap; gap: 12px 16px; padding: 13px 23px; border-top: 1px solid var(--sf-line); background: #070d0a; }
.sf-drawer-foot-copy { flex: 1; min-width: 150px; }
.sf-drawer-foot-copy small { display: block; margin-bottom: 4px; font-family: var(--sf-mono); font-size: 7.5px; font-weight: 500; line-height: 1.4; letter-spacing: .1em; color: #738a7c; }
.sf-drawer-foot-copy span { display: block; font-family: var(--sf-mono); font-size: 9px; font-weight: 500; line-height: 1.55; letter-spacing: .03em; color: #a9bdaf; overflow-wrap: anywhere; }
.sf-drawer-foot .sf-btn-act { flex: none; min-height: 43px; }
.sf-drawer-foot .sf-inline-state { min-height: 43px; }
/* ---------- Plan modal ---------- */
.sf-modal { display: flex; flex-direction: column; width: min(880px, 100%); max-height: calc(100vh - 48px); max-height: calc(100dvh - 48px); overflow: hidden; border: 1px solid rgba(185, 226, 200, .22); border-radius: 2px; background-color: #080e0b; background-image: radial-gradient(600px 280px at 98% 0%, rgba(193, 255, 77, .08), transparent 65%); color: var(--sf-ink); box-shadow: 0 35px 90px -20px #000; animation: sf-pop .22s cubic-bezier(.22, .8, .28, 1) both; }
.sf-modal-head { display: flex; align-items: flex-start; justify-content: space-between; flex: none; gap: 16px; padding: 22px 28px 18px; border-bottom: 1px solid var(--sf-line); }
.sf-modal-head > div { min-width: 0; }
.sf-modal-head .sf-kicker { margin-bottom: 12px; font-size: 8.5px; color: #8da495; }
.sf-modal-title { margin: 0 0 9px; font-family: var(--sf-mono); font-size: clamp(23px, 3vw, 31px); font-weight: 600; line-height: 1.1; letter-spacing: -.04em; color: #f0f9ee; }
.sf-modal-sub { max-width: 620px; margin: 0; font-size: 12px; line-height: 1.6; color: #8fa698; }
.sf-modal-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 19px 28px 22px; overscroll-behavior: contain; scrollbar-width: thin; }
.sf-plan-route { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.sf-route-node { display: inline-flex; align-items: center; justify-content: center; min-height: 28px; padding: 0 9px; border: 1px solid var(--sf-line-2); border-radius: 1px; background: rgba(9, 18, 12, .7); color: #c6d8cb; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 600; line-height: 1; letter-spacing: .06em; }
.sf-route-node:last-child { border-color: var(--sf-acid); background: var(--sf-acid); color: #071005; font-weight: 700; }
.sf-route-arrow { color: #60786a; font-family: var(--sf-mono); font-size: 12px; line-height: 1; }
.sf-plan-steps { display: flex; flex-direction: column; margin-top: 19px; }
.sf-plan-step { display: flex; align-items: flex-start; gap: 16px; padding: 18px 0; border-top: 1px solid var(--sf-line); }
.sf-plan-num { display: grid; place-items: center; flex: none; width: 40px; height: 40px; border: 1px solid rgba(193, 255, 77, .25); border-radius: 1px; background: rgba(193, 255, 77, .04); color: var(--sf-acid); font-family: var(--sf-mono); font-size: 11px; font-weight: 600; line-height: 1; letter-spacing: .03em; }
.sf-plan-step-body { flex: 1; min-width: 0; }
.sf-plan-step-head { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 9px; margin-bottom: 7px; }
.sf-plan-tag { padding: 3px 5px; border-radius: 1px; background: var(--sf-acid); color: #071005; font-family: var(--sf-mono); font-size: 8px; font-weight: 700; line-height: 1.2; letter-spacing: .1em; }
.sf-plan-step-head h3 { margin: 0; font-family: var(--sf-mono); font-size: 14px; font-weight: 600; line-height: 1.35; letter-spacing: -.015em; color: #e8f5e9; }
.sf-plan-step-body > p { margin: 0 0 8px; font-size: 12.5px; line-height: 1.65; color: #a3b9ab; }
.sf-plan-step-body ul { margin: 0; padding-left: 17px; }
.sf-plan-step-body li { margin: 0 0 4px; font-size: 11.5px; line-height: 1.65; color: #91a898; overflow-wrap: anywhere; }
.sf-plan-step-body li:last-child { margin-bottom: 0; }
.sf-plan-step-body li::marker { color: #92b85c; }
.sf-plan-step-body code { padding: 1px 4px; border: 1px solid rgba(193, 255, 77, .11); border-radius: 1px; background: rgba(193, 255, 77, .045); color: #c4e89e; font-family: var(--sf-mono); font-size: 10px; overflow-wrap: anywhere; }
.sf-plan-auto { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 1px 0 16px; padding: 13px 14px; border: 1px dashed rgba(193, 255, 77, .25); background: rgba(193, 255, 77, .03); }
.sf-plan-auto > div { min-width: 0; }
.sf-plan-auto-label { display: block; margin-bottom: 4px; font-family: var(--sf-mono); font-size: 8.5px; font-weight: 700; line-height: 1.5; letter-spacing: .1em; color: var(--sf-acid); }
.sf-plan-auto strong { display: block; font-family: var(--sf-body); font-size: 11.5px; font-weight: 400; line-height: 1.6; color: #a8bdae; }
.sf-auto-pill { flex: none; padding: 6px 7px; border: 1px solid rgba(193, 255, 77, .32); border-radius: 1px; color: var(--sf-acid); font-family: var(--sf-mono); font-size: 8px; font-weight: 700; line-height: 1.3; letter-spacing: .08em; white-space: nowrap; }
.sf-nopes { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
.sf-nopes span { display: inline-flex; align-items: center; gap: 5px; padding: 5px 7px; border: 1px solid rgba(255, 122, 107, .21); background: rgba(255, 122, 107, .035); color: #d6a39b; font-family: var(--sf-mono); font-size: 8px; font-weight: 500; line-height: 1.4; letter-spacing: .035em; }
.sf-nopes i { font-style: normal; color: #ff9284; font-size: 12px; line-height: 1; }
.sf-plan-log { margin-top: 19px; border-top: 1px solid var(--sf-line); }
.sf-plan-log .sf-sec-title { margin: 14px 0 5px; }
.sf-log-row { display: grid; grid-template-columns: 112px 62px minmax(0, 1fr); align-items: baseline; gap: 8px; padding: 6px 0; border-bottom: 1px dashed var(--sf-line); font-family: var(--sf-mono); font-size: 9px; line-height: 1.5; }
.sf-log-time { color: #748b7d; white-space: nowrap; }
.sf-log-kind { color: #a9c0b2; font-size: 8px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; }
.sf-log-text { min-width: 0; color: #9caf9f; font-family: var(--sf-body); font-size: 11px; line-height: 1.5; overflow-wrap: anywhere; }
.sf-kind-scan { color: var(--sf-ice); } .sf-kind-fork { color: #b79cff; } .sf-kind-prepare { color: var(--sf-ice); } .sf-kind-commit { color: var(--sf-acid); } .sf-kind-pending { color: var(--sf-acid); } .sf-kind-install { color: #ffb86b; } .sf-kind-installed { color: var(--sf-acid); } .sf-kind-error { color: var(--sf-rose); } .sf-kind-settings { color: #b79cff; }
.sf-modal-foot { display: flex; align-items: center; justify-content: space-between; flex: none; gap: 16px; padding: 13px 28px; border-top: 1px solid var(--sf-line); background: #070d0a; }
.sf-modal-foot-note { max-width: 68%; font-family: var(--sf-mono); font-size: 8px; font-weight: 500; line-height: 1.6; letter-spacing: .055em; color: #7b9284; overflow-wrap: anywhere; }
.sf-modal-foot .sf-btn { flex: none; min-height: 39px; }
/* ---------- Boot states ---------- */
.sf-boot { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 520px; height: 100%; padding: 64px 24px; text-align: center; background-image: radial-gradient(620px 400px at 50% 42%, rgba(193, 255, 77, .07), transparent 70%); }
.sf-boot-mark { display: grid; place-items: center; width: 62px; height: 62px; background: var(--sf-acid); color: #071005; font-family: var(--sf-mono); font-size: 22px; font-weight: 800; line-height: 1; letter-spacing: -.08em; clip-path: polygon(0 0, 100% 0, 100% 74%, 74% 100%, 0 100%); box-shadow: 0 0 45px -10px rgba(193, 255, 77, .55); }
.sf-boot-kicker { margin-top: 23px; font-family: var(--sf-mono); font-size: 9px; font-weight: 600; line-height: 1.5; letter-spacing: .12em; color: var(--sf-acid); }
.sf-boot h1 { margin: 10px 0 10px; font-family: var(--sf-mono); font-size: clamp(22px, 3vw, 31px); font-weight: 600; line-height: 1.2; letter-spacing: -.03em; color: #eef8ec; }
.sf-boot p { max-width: 500px; margin: 0; font-size: 12.5px; line-height: 1.65; color: #91a898; overflow-wrap: anywhere; }
.sf-boot .sf-btn { margin-top: 20px; }
.sf-boot-bars { display: flex; align-items: center; gap: 4px; margin-top: 24px; }
.sf-boot-bars i { display: block; width: 26px; height: 2px; background: var(--sf-acid); opacity: .3; animation: sf-boot-bar 1.2s ease-in-out infinite; }
.sf-boot-bars i:nth-child(2) { animation-delay: .14s; } .sf-boot-bars i:nth-child(3) { animation-delay: .28s; }
/* ---------- Motion ---------- */
@keyframes sf-sweep { to { transform: rotate(360deg); } }
@keyframes sf-spin { to { transform: rotate(360deg); } }
@keyframes sf-pulse { 0% { box-shadow: 0 0 0 0 rgba(193, 255, 77, .45); } 75%, 100% { box-shadow: 0 0 0 5px rgba(193, 255, 77, 0); } }
@keyframes sf-blip { 0%, 100% { opacity: .4; transform: translate(-50%, -50%) scale(.85); } 50% { opacity: 1; transform: translate(-50%, -50%) scale(1.3); } }
@keyframes sf-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes sf-slide-in { from { transform: translateX(32px); opacity: .7; } to { transform: translateX(0); opacity: 1; } }
@keyframes sf-pop { from { transform: translateY(8px) scale(.985); opacity: .65; } to { transform: translateY(0) scale(1); opacity: 1; } }
@keyframes sf-boot-bar { 0%, 100% { opacity: .25; transform: scaleX(.7); } 50% { opacity: 1; transform: scaleX(1); } }
/* ---------- Responsive ---------- */
@media (max-width: 1100px) {
  .sf-hero { grid-template-columns: minmax(0, 1fr); gap: 30px; padding-top: 38px; }
  .sf-radar { justify-self: stretch; max-width: 485px; min-height: 382px; }
  .sf-scope { width: min(292px, 73%); }
}
@media (max-width: 880px) {
  .sf-page { padding: 0 22px; }
  .sf-top { align-items: flex-start; }
  .sf-top-right { flex: 1 1 100%; justify-content: space-between; }
  .sf-telemetry { flex: 1 1 0; overflow-x: auto; }
  .sf-telemetry .sf-titem { flex: 1 1 0; min-width: 90px; }
  .sf-section-head { align-items: stretch; }
  .sf-search { flex: 1 1 100%; max-width: none; }
}
@media (max-width: 680px) {
  .sf-page { padding: 0 16px; }
  .sf-top { padding: 12px 0; gap: 11px; }
  .sf-mark { width: 39px; height: 39px; font-size: 15px; }
  .sf-brand { gap: 9px; }
  .sf-brand-name { font-size: 13px; }
  .sf-brand-sub { font-size: 7.5px; letter-spacing: .08em; }
  .sf-top-right { gap: 8px; flex-wrap: nowrap; align-items: stretch; }
  .sf-telemetry { display: flex; flex: 1; overflow-x: auto; }
  .sf-titem { flex: 1 0 auto; padding: 5px 9px; }
  .sf-tlabel { font-size: 7.5px; }
  .sf-tvalue { font-size: 9px; }
  .sf-telemetry .sf-titem:nth-child(3) { display: none; }
  .sf-signal { padding: 0 8px; font-size: 7.5px; }
  .sf-plan-btn { height: 36px; min-height: 36px; padding: 0 9px; font-size: 8.5px; }
  .sf-hero { padding: 31px 0 27px; gap: 25px; }
  .sf-hero .sf-kicker { margin-bottom: 17px; font-size: 8.5px; letter-spacing: .09em; }
  .sf-hero-title { font-size: clamp(34px, 10.6vw, 58px); margin-bottom: 18px; }
  .sf-lead { font-size: 13.5px; line-height: 1.65; margin-bottom: 22px; }
  .sf-hero-controls { gap: 8px; }
  .sf-btn-lg { flex: 1 1 100%; min-height: 47px; }
  .sf-auto { flex: 1 1 100%; min-height: 47px; justify-content: space-between; }
  .sf-hero-hint { margin-top: 14px; font-size: 9px; }
  .sf-radar { min-height: 342px; padding: 12px 12px 11px; }
  .sf-radar-hud { font-size: 7px; letter-spacing: .075em; gap: 7px; }
  .sf-scope { width: min(255px, 79%); }
  .sf-pipe-scroll { margin-bottom: 32px; }
  .sf-pipe { grid-template-columns: repeat(5, minmax(143px, 1fr)); min-width: 750px; }
  .sf-pipe-node { padding: 12px 11px; gap: 7px; }
  .sf-pipe-copy strong { font-size: 9px; }
  .sf-pipe-copy small { font-size: 9px; }
  .sf-pipe-count { font-size: 21px; }
  .sf-section-title { font-size: 24px; }
  .sf-section-sub { font-size: 11.5px; }
  .sf-toolbar { margin: 18px 0 17px; align-items: stretch; }
  .sf-filters { flex-wrap: nowrap; width: 100%; overflow-x: auto; padding-bottom: 4px; scrollbar-width: thin; }
  .sf-filter { padding: 8px; }
  .sf-sort { width: 100%; justify-content: space-between; }
  .sf-sort select { flex: 1; max-width: none; }
  .sf-grid { gap: 16px; }
  .sf-banner { align-items: flex-start; flex-wrap: wrap; }
  .sf-banner-copy { flex-basis: calc(100% - 40px); }
  .sf-banner-btn { margin-left: 32px; }
  .sf-foot { margin-top: 32px; font-size: 7.5px; }
  .sf-overlay-center { padding: 10px; }
  .sf-modal { max-height: calc(100vh - 20px); max-height: calc(100dvh - 20px); }
  .sf-modal-head { padding: 17px 17px 15px; gap: 10px; }
  .sf-modal-head .sf-kicker { margin-bottom: 9px; font-size: 8px; }
  .sf-modal-sub { font-size: 11px; }
  .sf-modal-scroll { padding: 15px 17px 17px; }
  .sf-plan-step { gap: 11px; padding: 15px 0; }
  .sf-plan-num { width: 34px; height: 34px; font-size: 9.5px; }
  .sf-plan-step-head h3 { font-size: 13px; }
  .sf-plan-step-body > p { font-size: 12px; }
  .sf-plan-step-body li { font-size: 11px; }
  .sf-plan-auto { flex-direction: column; align-items: flex-start; gap: 10px; padding: 11px; }
  .sf-auto-pill { flex: none; }
  .sf-log-row { grid-template-columns: 84px 52px minmax(0, 1fr); gap: 6px; font-size: 8px; }
  .sf-log-kind { font-size: 7.5px; }
  .sf-log-text { font-size: 10px; }
  .sf-modal-foot { flex-direction: column; align-items: stretch; gap: 10px; padding: 11px 17px; }
  .sf-modal-foot-note { max-width: none; font-size: 7.5px; }
  .sf-modal-foot .sf-btn { width: 100%; }
  .sf-drawer-cover { min-height: 166px; padding: 14px 17px 15px; }
  .sf-drawer-glyph { right: 17px; font-size: 116px; }
  .sf-drawer-tag { margin-top: 47px; max-width: 62%; font-size: 7.5px; }
  .sf-drawer-scroll { padding: 19px 17px 21px; }
  .sf-drawer-desc { font-size: 12.5px; }
  .sf-drawer-foot { flex-direction: column; align-items: stretch; gap: 10px; padding: 11px 17px; }
  .sf-drawer-foot-copy { flex: none; min-width: 0; }
  .sf-drawer-foot .sf-btn-act, .sf-drawer-foot .sf-btn, .sf-drawer-foot .sf-inline-state { width: 100%; }
  .sf-fields > div { padding: 8px 9px; }
  .sf-fields dd { font-size: 10.5px; }
  .sf-step-when { font-size: 8px; }
  .sf-empty { padding: 45px 18px; }
  .sf-boot { padding: 44px 20px; }
}
@media (max-width: 380px) {
  .sf-brand-sub { display: none; }
  .sf-plan-btn { padding: 0 7px; }
  .sf-plan-btn svg { display: none; }
  .sf-section-title { font-size: 22px; }
  .sf-cover { height: 174px; }
  .sf-cover-glyph { font-size: 66px; }
  .sf-fields { grid-template-columns: minmax(0, 1fr); }
}
/* ---------- Gallery density and legibility ---------- */
.sf-root { container-type: inline-size; container-name: sf-shell; }
.sf-page { padding: 0 28px; }
.sf-top { gap: 10px 16px; padding: 10px 0; }
.sf-mark { width: 40px; height: 40px; font-size: 15px; }
.sf-brand-sub { margin-top: 3px; font-size: 10px; }
.sf-tlabel { color: #8ba495; font-size: 10px; }
.sf-tvalue { font-size: 11px; }
.sf-signal { font-size: 10px; }
.sf-titem { gap: 3px; padding: 5px 10px; }
.sf-plan-btn { height: 38px; min-height: 38px; font-size: 10px; }
.sf-hero { grid-template-columns: minmax(0, 1.28fr) minmax(0, .72fr); gap: 24px; padding: 22px 0 18px; }
.sf-hero .sf-kicker { margin-bottom: 10px; }
.sf-hero-title { margin-bottom: 12px; font-size: clamp(36px, 4.4cqw, 62px); line-height: .96; }
.sf-lead { max-width: 560px; margin-bottom: 14px; font-size: 13px; line-height: 1.55; }
.sf-hero-controls { gap: 8px; }
.sf-btn-lg { min-height: 44px; padding: 0 16px; font-size: 11px; }
.sf-auto { min-height: 44px; gap: 12px; padding: 0 11px 0 12px; }
.sf-auto-copy strong { font-size: 10px; }
.sf-auto-copy small { font-size: 9.5px; }
.sf-hero-hint { margin-top: 10px; font-size: 10px; line-height: 1.45; }
.sf-radar { max-width: 280px; min-height: 232px; padding: 10px 12px 9px; justify-self: end; }
.sf-scope { width: min(162px, 68%); }
.sf-radar-hud { font-size: 9.5px; }
.sf-scope-core small { font-size: 9px; }
.sf-pipe-scroll { margin-bottom: 20px; overflow-x: hidden; }
.sf-pipe { grid-template-columns: repeat(5, minmax(0, 1fr)); min-width: 0; }
.sf-pipe-node { gap: 8px; padding: 10px 10px 9px; }
.sf-pipe-n { font-size: 9.5px; letter-spacing: 0; }
.sf-pipe-copy { gap: 2px; }
.sf-pipe-copy strong { font-size: 11px; letter-spacing: .05em; }
.sf-pipe-copy small { font-size: 10.5px; }
.sf-pipe-count { font-size: 22px; }
.sf-section-head { align-items: center; gap: 12px 18px; }
.sf-section-head .sf-kicker { margin-bottom: 6px; font-size: 10px; }
.sf-section-title { font-size: 25px; }
.sf-section-sub { margin-top: 5px; font-size: 11.5px; }
.sf-search { flex: 0 1 290px; height: 38px; }
.sf-search input { font-size: 13px; }
.sf-toolbar { gap: 8px 12px; margin: 10px 0 12px; }
.sf-filter { gap: 5px; padding: 7px 4px; font-size: 10px; }
.sf-filter-count { min-width: 19px; height: 18px; font-size: 9.5px; }
.sf-sort { font-size: 9.5px; color: #82998b; }
.sf-sort select { padding: 6px 7px; font-size: 10px; color: #d0e0d3; }
.sf-grid { grid-template-columns: repeat(auto-fill, minmax(min(100%, 230px), 1fr)); gap: 16px; }
.sf-cover { height: 128px; padding: 11px 12px 10px; }
.sf-cover-glyph { font-size: 56px; }
.sf-cover-class { font-size: 10px; }
.sf-cover-class i { font-size: 9.5px; }
.sf-cover-foot { margin-top: 4px; font-size: 10px; }
.sf-badge { padding: 4px 6px; font-size: 10px; }
.sf-index { font-size: 10px; color: rgba(224, 240, 227, .58); }
.sf-barcode { width: 52px; height: 8px; }
.sf-card-body { padding: 12px 12px 11px; }
.sf-owner { margin-bottom: 3px; font-size: 10.5px; }
.sf-title-btn { margin-bottom: 6px; }
.sf-name { font-size: 19px; }
.sf-desc { -webkit-line-clamp: 2; min-height: 2.9em; margin-bottom: 9px; font-size: 12.5px; line-height: 1.45; }
.sf-tags { flex-wrap: nowrap; gap: 4px; height: 22px; margin-bottom: 8px; overflow: hidden; }
.sf-tag { flex: none; max-width: 110px; padding: 2px 5px; font-size: 10px; }
.sf-meta { gap: 4px 9px; font-size: 11px; }
.sf-star { font-size: 11px; }
.sf-card-foot { gap: 7px; margin-top: 10px; padding-top: 9px; }
.sf-foot-note { font-size: 10px; line-height: 1.4; }
.sf-btn-sm { min-height: 38px; font-size: 10.5px; }
.sf-more { min-height: 42px; font-size: 10.5px; }
.sf-more span { font-size: 10px; }
.sf-foot { margin-top: 26px; padding: 15px 0 22px; font-size: 10px; color: #84998c; }
.sf-icon-btn { width: 40px; height: 40px; }
.sf-note b, .sf-sec-title, .sf-plan-tag, .sf-plan-auto-label, .sf-route-node, .sf-auto-pill, .sf-nopes span, .sf-log-kind, .sf-drawer-tag, .sf-step-when, .sf-fields dt, .sf-drawer-foot-copy small, .sf-modal-head .sf-kicker, .sf-boot-kicker { font-size: 10px; }
.sf-note small, .sf-drawer-foot-copy span { font-size: 10.5px; }
.sf-note .sf-inline-state { font-size: 10px; }
.sf-fields dd { font-size: 12px; }
.sf-drawer-safety p { font-size: 11px; }
.sf-step-head strong { font-size: 11px; }
.sf-step-body p { font-size: 12px; }
.sf-log-row { font-size: 10px; }
.sf-log-text { font-size: 11.5px; }
.sf-modal-foot-note { font-size: 10px; }
.sf-plan-step-body > p { font-size: 13px; }
.sf-plan-step-body li { font-size: 12px; }
.sf-plan-step-body li.sf-plan-sub { list-style: none; margin-left: 12px; padding-left: 0; color: #a8bdae; }
.sf-plan-step-body li.sf-plan-sub::before { content: '↳'; margin-right: 7px; color: var(--sf-acid); }
/* Compact layout follows the Forge panel, not the browser viewport alone. */
@container sf-shell (max-width: 860px) {
  .sf-top { gap: 8px 12px; padding: 8px 0; }
  .sf-brand-sub { display: none; }
  .sf-top-right { flex: 0 1 auto; flex-wrap: nowrap; justify-content: flex-end; }
  .sf-telemetry { flex: 0 1 auto; overflow: visible; }
  .sf-telemetry .sf-titem { flex: 0 1 auto; min-width: 0; }
  .sf-hero { grid-template-columns: minmax(0, 1.35fr) minmax(0, .65fr); gap: 18px; padding: 16px 0 14px; }
  .sf-hero .sf-kicker { margin-bottom: 7px; }
  .sf-hero-title { margin-bottom: 9px; font-size: clamp(34px, 4.8cqw, 44px); }
  .sf-lead { margin-bottom: 11px; font-size: 12.5px; line-height: 1.5; }
  .sf-hero-hint { display: none; }
  .sf-btn-lg { min-height: 42px; padding: 0 14px; font-size: 10.5px; }
  .sf-auto { min-height: 42px; gap: 9px; padding: 0 10px; }
  .sf-radar { max-width: 236px; min-height: 212px; padding: 8px 10px 7px; justify-self: end; }
  .sf-scope { width: min(142px, 70%); }
  .sf-radar-hud { gap: 5px; font-size: 9.5px; letter-spacing: .055em; }
  .sf-scope-count { font-size: 32px; }
  .sf-scope-core small { font-size: 9.5px; }
  .sf-pipe-scroll { margin-bottom: 15px; }
  .sf-pipe-node { gap: 6px; padding: 8px 8px 7px; }
  .sf-pipe-copy strong { font-size: 10.5px; letter-spacing: .04em; }
  .sf-pipe-copy small { font-size: 10px; }
  .sf-pipe-count { font-size: 20px; }
  .sf-section-head { display: grid; grid-template-columns: minmax(0, 1fr) 260px; align-items: center; gap: 8px 16px; }
  .sf-section-head .sf-kicker { margin-bottom: 5px; }
  .sf-section-sub { display: none; }
  .sf-search { flex: none; width: 100%; max-width: none; height: 38px; }
  .sf-toolbar { margin-top: 8px; margin-bottom: 10px; }
  .sf-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container sf-shell (max-width: 620px) {
  .sf-page { padding: 0 14px; }
  .sf-top { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 8px; padding: 8px 0 7px; }
  .sf-brand { grid-column: 1; grid-row: 1; gap: 8px; }
  .sf-brand-sub { display: none; }
  .sf-brand-name { font-size: 13px; }
  .sf-mark { width: 34px; height: 34px; font-size: 14px; }
  .sf-top-right { display: contents; }
  .sf-telemetry { grid-column: 1 / -1; grid-row: 2; display: flex; flex-wrap: nowrap; width: 100%; min-width: 0; overflow-x: auto; }
  .sf-telemetry .sf-titem { flex: 1 1 0; min-width: 0; gap: 3px; padding: 4px 7px; }
  .sf-tlabel { display: block; font-size: 9.5px; letter-spacing: .06em; }
  .sf-tvalue { font-size: 10.5px; letter-spacing: 0; }
  .sf-telemetry .sf-titem:nth-child(3) { display: flex; }
  .sf-signal { flex: none; gap: 4px; padding: 0 7px; font-size: 9.5px; letter-spacing: .02em; }
  .sf-plan-btn { grid-column: 2; grid-row: 1; justify-self: end; height: 44px; min-height: 44px; padding: 0 10px; font-size: 10px; }
  .sf-hero { display: block; padding: 13px 0 11px; }
  .sf-hero .sf-kicker { margin-bottom: 6px; font-size: 9.5px; letter-spacing: .07em; }
  .sf-hero-title { margin-bottom: 8px; font-size: clamp(30px, 8.4cqw, 36px); }
  .sf-lead { margin-bottom: 10px; font-size: 12.5px; line-height: 1.5; }
  .sf-hero-controls { flex-wrap: nowrap; gap: 7px; align-items: stretch; }
  .sf-btn-lg { flex: 1 1 auto; min-height: 44px; padding: 0 11px; font-size: 10.5px; }
  .sf-auto { flex: 0 1 auto; min-width: 0; min-height: 44px; gap: 8px; padding: 0 8px 0 10px; justify-content: space-between; }
  .sf-auto-copy { gap: 2px; }
  .sf-auto-copy strong { font-size: 10px; letter-spacing: .06em; }
  .sf-radar { display: none; }
  .sf-pipe-scroll { margin-bottom: 12px; overflow-x: hidden; }
  .sf-pipe { grid-template-columns: repeat(5, minmax(0, 1fr)); min-width: 0; }
  .sf-pipe-node { flex-direction: column; align-items: center; justify-content: center; gap: 1px; padding: 7px 2px 6px; text-align: center; }
  .sf-pipe-n, .sf-pipe-copy small { display: none; }
  .sf-pipe-copy { flex: 0 0 auto; display: block; text-align: center; }
  .sf-pipe-copy strong { font-size: 10px; line-height: 1.3; letter-spacing: .015em; white-space: nowrap; }
  .sf-pipe-count { font-size: 19px; line-height: 1.15; }
  .sf-section-head { display: flex; flex-direction: column; align-items: stretch; gap: 8px; }
  .sf-section-head .sf-kicker { display: none; }
  .sf-section-title { font-size: 24px; }
  .sf-search { flex: none; width: 100%; max-width: none; height: 44px; }
  .sf-toolbar { margin: 8px 0 10px; gap: 8px; align-items: stretch; }
  .sf-filters { flex-wrap: wrap; width: auto; overflow: visible; gap: 3px; padding-bottom: 0; }
  .sf-filter { min-height: 44px; padding: 6px 8px; font-size: 10px; }
  .sf-sort { width: 100%; justify-content: space-between; font-size: 10px; }
  .sf-sort select { flex: 1; max-width: none; min-height: 44px; font-size: 11px; }
  .sf-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .sf-name { font-size: 20px; }
  .sf-btn-sm { min-height: 44px; font-size: 11px; }
  .sf-icon-btn { width: 44px; height: 44px; }
  .sf-overlay-center { padding: 8px; }
  .sf-modal { max-height: calc(100vh - 16px); max-height: calc(100dvh - 16px); }
  .sf-modal-foot .sf-btn { min-height: 44px; }
}
@media (prefers-reduced-motion: reduce) {
  .sf-root *, .sf-root *::before, .sf-root *::after { animation-duration: .001ms !important; animation-iteration-count: 1 !important; transition-duration: .001ms !important; scroll-behavior: auto !important; }
  .sf-sweep { background: conic-gradient(from 0deg at 50% 50%, transparent 0deg, rgba(193, 255, 77, .06) 350deg, rgba(193, 255, 77, .2) 359deg); }
}
`

    const STATUS = {
      discovered: { label: 'DESCUBIERTO', color: '#a8b9ae', icon: '◇' },
      preparing: { label: 'EN FORJA', color: '#57e9f2', icon: '◌' },
      pending: { label: 'PENDING', color: '#c1ff4d', icon: '◉' },
      installing: { label: 'DESPLEGANDO', color: '#57e9f2', icon: '⇅' },
      installed: { label: 'EN VPL8', color: '#c1ff4d', icon: '✓' },
      attention: { label: 'ATENCIÓN', color: '#ff7a6b', icon: '!' },
      ignored: { label: 'IGNORADO', color: '#84968c', icon: '—' },
    }
    const FILTERS = [
      { id: 'all', label: 'TODOS' },
      { id: 'discovered', label: 'DESCUBIERTOS' },
      { id: 'forge', label: 'EN FORJA' },
      { id: 'pending', label: 'PENDING' },
      { id: 'installed', label: 'EN VPL8' },
      { id: 'attention', label: 'ATENCIÓN' },
    ]
    const PALETTES = [
      { id: 'acid', accent: '#c1ff4d', name: 'Acid Terminal' },
      { id: 'ice', accent: '#57e9f2', name: 'Ice Protocol' },
      { id: 'ember', accent: '#ff9a5a', name: 'Ember Shell' },
      { id: 'ultra', accent: '#b79cff', name: 'Ultra Violet' },
      { id: 'pulse', accent: '#ff7aae', name: 'Pulse Wire' },
    ]
    const GLYPHS = ['λ', '⌁', '⟁', '◇', '⟠', '⌬', '✶', '↯']

    function hashStr(value) {
      let hash = 2166136261
      for (let i = 0; i < value.length; i += 1) { hash ^= value.charCodeAt(i); hash = Math.imul(hash, 16777619) }
      return hash >>> 0
    }
    function profileFor(entry) {
      const profile = entry.profile
      if (profile && profile.palette && profile.palette.accent) return profile
      const repo = entry.repo || {}
      const name = String(repo.name || entry.key || 'tool')
      const hash = hashStr(String(entry.key || repo.fullName || name))
      const words = name.replace(/[-_.]+/g, ' ').trim().split(/\s+/)
      const monogram = words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase()
      return {
        callsign: name, classification: repo.language || 'MULTI-STACK',
        glyph: GLYPHS[hash % GLYPHS.length], monogram,
        palette: PALETTES[(hash >>> 4) % PALETTES.length],
      }
    }

    function fmtNum(value) { return new Intl.NumberFormat('es-BO').format(Number(value) || 0) }
    function fmtStars(value) {
      const number = Number(value) || 0
      if (number >= 1000000) return (number / 1000000).toFixed(1).replace('.', ',') + 'M'
      if (number >= 1000) return (number / 1000).toFixed(1).replace('.', ',') + 'k'
      return String(number)
    }
    function fmtDate(iso) {
      const date = new Date(iso || '')
      if (!iso || Number.isNaN(date.getTime())) return '—'
      return new Intl.DateTimeFormat('es-BO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
    }
    function ago(iso, now) {
      const then = Date.parse(iso || '')
      if (Number.isNaN(then)) return 'sin registro'
      const seconds = Math.max(0, Math.floor(((now || Date.now()) - then) / 1000))
      if (seconds < 10) return 'recién'
      if (seconds < 60) return 'hace ' + seconds + ' s'
      if (seconds < 3600) return 'hace ' + Math.floor(seconds / 60) + ' min'
      if (seconds < 86400) return 'hace ' + Math.floor(seconds / 3600) + ' h'
      return 'hace ' + Math.floor(seconds / 86400) + ' d'
    }
    function shortSha(sha) { return sha ? String(sha).slice(0, 7) : '—' }

    // While an overlay is open, siblings along the portal path (including the
    // DSH sidebar) are inert; Tab stays inside, background scrolling is frozen
    // and closing returns the keyboard to the exact control that opened it.
    function useOverlayAccessibility(onClose, restoreFocusRef) {
      const overlayRef = useRef(null)
      useEffect(function () {
        const overlay = overlayRef.current
        if (!overlay) return undefined
        const root = overlay.closest('.sf-root')
        const returnTo = restoreFocusRef && restoreFocusRef.current
        const savedSiblings = []
        let branch = overlay
        while (branch && branch !== document.body && branch.parentElement) {
          const parent = branch.parentElement
          for (const sibling of Array.from(parent.children)) {
            if (sibling === branch) continue
            savedSiblings.push({ element: sibling, inert: sibling.inert, ariaHidden: sibling.getAttribute('aria-hidden') })
            sibling.inert = true
            sibling.setAttribute('aria-hidden', 'true')
          }
          branch = parent
        }
        const rootStyle = root ? { overflowY: root.style.overflowY, scrollTop: root.scrollTop } : null
        const bodyOverflow = document.body.style.overflow
        if (root) root.style.overflowY = 'hidden'
        document.body.style.overflow = 'hidden'
        function focusable() {
          const nodes = overlay.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
          return Array.from(nodes).filter(function (node) { return node.getClientRects().length > 0 })
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); return }
          if (event.key !== 'Tab') return
          const items = focusable()
          if (!items.length) { event.preventDefault(); return }
          const first = items[0]
          const last = items[items.length - 1]
          const active = document.activeElement
          if (event.shiftKey) {
            if (active === first || !overlay.contains(active)) { event.preventDefault(); last.focus() }
          } else if (active === last || !overlay.contains(active)) { event.preventDefault(); first.focus() }
        }
        function onFocusIn(event) {
          if (overlay.contains(event.target)) return
          const items = focusable()
          if (items.length) items[0].focus()
        }
        document.addEventListener('keydown', onKeyDown, true)
        document.addEventListener('focusin', onFocusIn, true)
        let frame = 0
        if (!overlay.contains(document.activeElement)) {
          frame = window.requestAnimationFrame(function () { const items = focusable(); if (items.length) items[0].focus() })
        }
        return function () {
          if (frame) window.cancelAnimationFrame(frame)
          document.removeEventListener('keydown', onKeyDown, true)
          document.removeEventListener('focusin', onFocusIn, true)
          for (const saved of savedSiblings) {
            saved.element.inert = saved.inert
            if (saved.ariaHidden === null) saved.element.removeAttribute('aria-hidden')
            else saved.element.setAttribute('aria-hidden', saved.ariaHidden)
          }
          if (root && rootStyle) { root.style.overflowY = rootStyle.overflowY; root.scrollTop = rootStyle.scrollTop }
          document.body.style.overflow = bodyOverflow
          if (returnTo && returnTo.isConnected && typeof returnTo.focus === 'function') {
            try { returnTo.focus({ preventScroll: true }) } catch (error) { /* trigger gone */ }
          }
        }
      }, [onClose, restoreFocusRef])
      return overlayRef
    }


    function Icon({ name, size }) {
      const s = size || 18
      const common = { width: s, height: s, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' }
      if (name === 'search') return h('svg', common, h('circle', { cx: 11, cy: 11, r: 6.5 }), h('path', { d: 'M20 20l-4.1-4.1' }))
      if (name === 'scan') return h('svg', common, h('circle', { cx: 12, cy: 12, r: 6.5 }), h('path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3' }), h('circle', { cx: 12, cy: 12, r: 1.7, fill: 'currentColor', stroke: 'none' }), h('path', { d: 'M12 12l4.6-4.6' }))
      if (name === 'arrow') return h('svg', common, h('path', { d: 'M4 12h15M13 6l6 6-6 6' }))
      if (name === 'external') return h('svg', common, h('path', { d: 'M14 4h6v6M20 4l-9 9M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5' }))
      if (name === 'close') return h('svg', common, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
      if (name === 'plan') return h('svg', common, h('path', { d: 'M4 7h9M18 7h2M4 17h2M11 17h9M4 12h3M12 12h8' }), h('circle', { cx: 15.5, cy: 7, r: 2.1 }), h('circle', { cx: 9, cy: 17, r: 2.1 }), h('circle', { cx: 9.5, cy: 12, r: 2.1 }))
      if (name === 'bolt') return h('svg', common, h('path', { d: 'M13 2L4.5 13h6L9.5 22 20 10h-6.5L13 2z' }))
      if (name === 'branch') return h('svg', common, h('circle', { cx: 6, cy: 5, r: 2 }), h('circle', { cx: 6, cy: 19, r: 2 }), h('circle', { cx: 18, cy: 8, r: 2 }), h('path', { d: 'M6 7v10M18 10c0 4-4 4-8 4h-2' }))
      if (name === 'check') return h('svg', common, h('path', { d: 'M4.5 12.5l5 5L20 6.5' }))
      if (name === 'copy') return h('svg', common, h('rect', { x: 8, y: 8, width: 11, height: 12, rx: 2 }), h('path', { d: 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2' }))
      return h('svg', common, h('circle', { cx: 12, cy: 12, r: 8 }))
    }

    function StatusBadge({ status }) {
      const meta = STATUS[status] || STATUS.discovered
      return h('span', { className: 'sf-badge', style: { '--sf-status': meta.color } }, h('span', { className: 'sf-badge-dot', 'aria-hidden': 'true' }), meta.label)
    }

    function Spinner() { return h('span', { className: 'sf-spinner', 'aria-hidden': 'true' }) }

    function actionFor(entry) {
      if (entry.status === 'discovered' || entry.status === 'ignored') return 'prepare'
      if (entry.status === 'pending') return 'install'
      if (entry.status === 'attention') return entry.commit ? 'install' : 'prepare'
      return null
    }

    function ActionButton({ entry, busyKey, disabled, onAction, targetLabel, compact }) {
      const action = actionFor(entry)
      const active = busyKey === (entry.key + ':' + action)
      const running = entry.status === 'preparing' || entry.status === 'installing'
      const baseClass = 'sf-btn ' + (compact ? 'sf-btn-sm sf-act' : 'sf-btn-act')
      const accessibleName = compact ? ' — ' + entry.key : undefined
      if (!action && entry.status === 'installed' && entry.commit) {
        return h('a', { className: baseClass + ' sf-btn-ghost', href: entry.commit.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'VER COMMIT de ' + entry.key }, 'VER COMMIT', h(Icon, { name: 'external', size: 13 }))
      }
      if (!action || running) return h('span', { className: 'sf-inline-state' }, h(Spinner), active || running ? (entry.status === 'installing' ? 'DESPLEGANDO' : 'TRABAJANDO') : 'EN CURSO')
      const isRetry = entry.status === 'attention'
      let label = action === 'prepare' ? (isRetry ? 'REINTENTAR FORJA' : 'FORJAR') : (isRetry ? 'REINTENTAR DEPLOY' : 'DESPLEGAR EN ' + (targetLabel || 'VPL8'))
      if (active) label = action === 'prepare' ? 'FORJANDO...' : 'DESPLEGANDO...'
      const tone = action === 'install' && !isRetry ? 'sf-btn-primary' : (isRetry ? 'sf-btn-warn' : 'sf-btn-ghost')
      return h('button', {
        type: 'button', className: baseClass + ' ' + tone, disabled: disabled || Boolean(busyKey) || active,
        'aria-busy': active ? 'true' : undefined,
        'aria-label': accessibleName ? label + accessibleName : undefined,
        onClick: function () { onAction(entry.key, action) },
      }, active ? h(Spinner) : null, label, action === 'install' && !active ? h(Icon, { name: 'arrow', size: 14 }) : null)
    }
    function Radar({ data }) {
      const entries = data.entries || []
      const count = data.scan && data.scan.count ? data.scan.count : entries.length
      const login = (data.source && data.source.login) || data.viewer || 'local'
      const spots = [[23, 27], [68, 20], [79, 61], [38, 76], [55, 46], [15, 59], [46, 18], [86, 38], [28, 47], [63, 82], [9, 39], [72, 73]]
      const blips = entries.slice(0, 12).map(function (entry, index) {
        const profile = profileFor(entry)
        const spot = spots[index % spots.length]
        return h('span', { key: entry.key, className: 'sf-blip' + (entry.status === 'installed' ? ' is-solid' : ''), style: { left: spot[0] + '%', top: spot[1] + '%', background: profile.palette.accent, animationDelay: (index * 0.37) + 's' }, title: entry.key, 'aria-hidden': 'true' })
      })
      return h('div', { className: 'sf-radar', role: 'img', 'aria-label': 'Radar de stars: ' + count + ' señales, origen ' + login },
        h('div', { className: 'sf-radar-hud sf-radar-hud-top' }, h('span', null, 'STARFIELD / UPLINK'), h('span', { className: 'sf-hud-strong' }, '@' + login)),
        h('div', { className: 'sf-radar-frame' },
          h('span', { className: 'sf-corner sf-corner-tl', 'aria-hidden': 'true' }), h('span', { className: 'sf-corner sf-corner-tr', 'aria-hidden': 'true' }),
          h('span', { className: 'sf-corner sf-corner-bl', 'aria-hidden': 'true' }), h('span', { className: 'sf-corner sf-corner-br', 'aria-hidden': 'true' }),
          h('div', { className: 'sf-scope' },
            h('div', { className: 'sf-sweep', 'aria-hidden': 'true' }),
            h('span', { className: 'sf-axis sf-axis-x', 'aria-hidden': 'true' }), h('span', { className: 'sf-axis sf-axis-y', 'aria-hidden': 'true' }),
            blips,
            h('div', { className: 'sf-scope-core' }, h('span', { className: 'sf-scope-count' }, fmtNum(count)), h('small', null, 'SEÑALES')),
          ),
        ),
        h('div', { className: 'sf-radar-hud sf-radar-hud-bottom' }, h('span', null, 'ORBIT / ' + fmtNum(entries.length) + ' INDEX'), h('span', { className: 'sf-hud-strong' }, 'VIGILANCIA 24/7')),
      )
    }

    function Pipeline({ data }) {
      const stats = data.stats || {}
      const nodes = [
        { id: 'scan', n: '01', label: 'RADAR', count: stats.total || 0, note: 'stars indexadas' },
        { id: 'fork', n: '02', label: 'FORK', count: stats.forks || 0, note: 'copia propia' },
        { id: 'commit', n: '03', label: 'COMMIT', count: stats.commits || 0, note: 'firma + push' },
        { id: 'pending', n: '04', label: 'PENDING', count: stats.pending || 0, note: 'esperan tu orden' },
        { id: 'vpl8', n: '05', label: data.target && data.target.label ? data.target.label : 'VPL8', count: stats.installed || 0, note: 'HEAD verificado' },
      ]
      return h('section', { className: 'sf-pipe-scroll', 'aria-label': 'Pipeline Forge' }, h('div', { className: 'sf-pipe' }, nodes.map(function (node) {
        return h('div', { key: node.id, className: 'sf-pipe-node' + (node.count > 0 ? ' is-hot' : '') + (node.id === 'vpl8' ? ' is-target' : '') },
          h('span', { className: 'sf-pipe-n' }, node.n),
          h('div', { className: 'sf-pipe-copy' }, h('strong', null, node.label), h('small', null, node.note)),
          h('span', { className: 'sf-pipe-count' }, fmtNum(node.count)),
        )
      })))
    }

    function Topbar({ data, onPlan }) {
      const scan = data.scan || {}
      const scanning = Boolean(data.live && data.live.scanning)
      const signal = scanning ? 'RASTREANDO' : scan.ok === true ? 'RADAR LIVE' : scan.ok === false ? 'UPLINK CAÍDO' : 'SIN ESCANEO'
      const login = (data.source && data.source.login) || data.viewer || ''
      const target = data.target && data.target.label ? data.target.label : 'VPL8'
      return h('header', { className: 'sf-top' },
        h('div', { className: 'sf-brand' },
          h('span', { className: 'sf-mark', 'aria-hidden': 'true' }, 'S', h('i', null, '/'), 'F'),
          h('div', null, h('div', { className: 'sf-brand-name' }, 'SNAPIT ', h('b', null, 'FORGE')), h('div', { className: 'sf-brand-sub' }, 'ARSENAL OPERATIONS // LOCAL UPLINK')),
        ),
        h('div', { className: 'sf-top-right' },
          h('div', { className: 'sf-telemetry' },
            login ? h('a', { className: 'sf-titem', href: 'https://github.com/' + login, target: '_blank', rel: 'noopener noreferrer' }, h('span', { className: 'sf-tlabel' }, 'FUENTE'), h('span', { className: 'sf-tvalue' }, '@' + login)) : h('span', { className: 'sf-titem' }, h('span', { className: 'sf-tlabel' }, 'FUENTE'), h('span', { className: 'sf-tvalue' }, '—')),
            h('span', { className: 'sf-titem' }, h('span', { className: 'sf-tlabel' }, 'DESTINO'), h('span', { className: 'sf-tvalue' }, target)),
            h('span', { className: 'sf-titem' }, h('span', { className: 'sf-tlabel' }, 'ÚLTIMO SCAN'), h('span', { className: 'sf-tvalue' }, ago(scan.lastScanAt, Date.now()))),
            h('span', { className: 'sf-signal' + (scanning ? ' is-scanning' : '') + (scan.ok === false ? ' is-down' : '') }, h('i', { 'aria-hidden': 'true' }), signal),
          ),
          h('button', { type: 'button', className: 'sf-btn sf-btn-ghost sf-plan-btn', onClick: function (event) { onPlan(event.currentTarget) }, 'aria-label': 'Abrir el plan de operación' }, h(Icon, { name: 'plan', size: 16 }), 'PLAN'),
        ),
      )
    }

    function Hero({ data, busyKey, onScan, onAuto }) {
      const scanning = Boolean(data.live && data.live.scanning)
      const auto = Boolean(data.settings && data.settings.autoPrepare)
      const scanBusy = busyKey === 'scan' || scanning
      const controlsLocked = Boolean(busyKey) || scanning
      return h('section', { className: 'sf-hero' },
        h('div', { className: 'sf-hero-copy' },
          h('div', { className: 'sf-kicker' }, h('span', { className: 'sf-kicker-slash' }, '//'), ' STAR → FORK → PENDING → VPL8'),
          h('h1', { className: 'sf-hero-title' }, h('span', { className: 'sf-title-solid' }, 'TU ARSENAL.'), h('span', { className: 'sf-title-outline' }, 'CON TU FIRMA.')),
          h('p', { className: 'sf-lead' }, 'El radar vigila tus stars de GitHub. Cada hallazgo se forja en tu fork, se firma con un commit y espera en ', h('strong', null, 'PENDING'), '. Tú das la orden final: VPL8 recibe el código.'),
          h('div', { className: 'sf-hero-controls' },
            h('button', { type: 'button', className: 'sf-btn sf-btn-primary sf-btn-lg', onClick: onScan, disabled: controlsLocked || scanBusy, 'aria-busy': scanBusy ? 'true' : undefined }, h(Icon, { name: 'scan', size: 18 }), scanBusy ? 'RASTREANDO...' : 'ESCANEAR RADAR'),
            h('button', { type: 'button', className: 'sf-auto' + (auto ? ' is-on' : ''), role: 'switch', 'aria-checked': auto, 'aria-label': 'AUTO-FORGE: preparar automáticamente solo las nuevas stars', disabled: controlsLocked, onClick: onAuto },
              h('span', { className: 'sf-auto-copy' }, h('strong', null, 'AUTO-FORGE'), h('small', null, auto ? 'ARMADO' : 'EN PAUSA')),
              h('span', { className: 'sf-switch', 'aria-hidden': 'true' }, h('i', null)),
            ),
          ),
          h('p', { className: 'sf-hero-hint' }, h('span', { className: 'sf-hint-mark', 'aria-hidden': 'true' }, auto ? '▰' : '▱'), auto ? 'Solo las stars nuevas de los próximos escaneos se forjan solas. El backlog actual espera tu clic.' : 'Todo paso de escritura necesita tu clic. Escanear solo lee tus stars.'),
        ),
        h(Radar, { data }),
      )
    }

    function noteFor(entry) {
      if (entry.status === 'discovered') return 'SOBRE EL RADAR · SIN TOCAR'
      if (entry.status === 'preparing') return 'GIT EN MARCHA'
      if (entry.status === 'installing') return 'SSH HACIA ' + ((entry.install && entry.install.label) || 'VPL8')
      if (entry.status === 'pending') return 'FORK + COMMIT LISTOS'
      if (entry.status === 'installed') return 'HEAD ' + shortSha((entry.install && entry.install.sha) || (entry.commit && entry.commit.sha)) + ' · EN VPL8'
      if (entry.status === 'attention') return 'REQUIERE REVISIÓN'
      if (entry.status === 'ignored') return 'FUERA DE COLA'
      return ''
    }

    function ToolCard({ entry, index, onOpen, onAction, busyKey, disabled, targetLabel }) {
      const repo = entry.repo || {}
      const profile = profileFor(entry)
      const accent = profile.palette.accent
      const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 3) : []
      const label = 'Abrir ficha de ' + (repo.name || entry.key)
      return h('article', { className: 'sf-card' + (entry.status === 'attention' ? ' is-attention' : '') + (entry.status === 'pending' ? ' is-pending' : ''), style: { '--sf-a': accent }, 'data-status': entry.status },
        h('button', { type: 'button', className: 'sf-cover', onClick: function (event) { onOpen(entry.key, event.currentTarget) }, 'aria-label': label },
          h('span', { className: 'sf-cover-top' }, h(StatusBadge, { status: entry.status }), h('span', { className: 'sf-index' }, '#' + String(index + 1).padStart(3, '0'))),
          h('span', { className: 'sf-cover-mid', 'aria-hidden': 'true' }, h('span', { className: 'sf-cover-class' }, String(profile.classification || 'STACK').toUpperCase(), h('i', null, ' / ' + String(profile.palette.name || '').toUpperCase())), h('span', { className: 'sf-cover-glyph' }, profile.glyph || '◇')),
          h('span', { className: 'sf-cover-foot', 'aria-hidden': 'true' }, h('span', { className: 'sf-barcode' }), h('span', null, 'S/F · ' + String(repo.language || 'MULTI-STACK').toUpperCase())),
        ),
        h('div', { className: 'sf-card-body' },
          h('button', { type: 'button', className: 'sf-title-btn', onClick: function (event) { onOpen(entry.key, event.currentTarget) }, tabIndex: -1 },
            h('span', { className: 'sf-owner' }, (repo.owner || entry.key.split('/')[0] || '') + ' /'),
            h('strong', { className: 'sf-name' }, repo.name || entry.key),
          ),
          h('p', { className: 'sf-desc' }, repo.description || 'Sin descripción upstream. Revisa su README antes de operar.'),
          h('div', { className: 'sf-tags' }, topics.length ? topics.map(function (topic) { return h('span', { className: 'sf-tag', key: topic }, '#' + topic) }) : h('span', { className: 'sf-tag sf-tag-dim' }, '#' + String(repo.language || 'repo').toLowerCase().replace(/[^a-z0-9]+/g, '-'))) ,
          h('div', { className: 'sf-meta' }, h('span', { title: 'Stars en GitHub' }, h('span', { className: 'sf-star', 'aria-hidden': 'true' }, '★'), ' ' + fmtStars(repo.stars)), h('span', null, repo.language || 'Stack libre'), repo.license ? h('span', null, repo.license) : null),
          entry.status === 'attention' && entry.lastError ? h('p', { className: 'sf-card-error', title: entry.lastError }, h('b', null, '!'), h('span', null, entry.lastError)) : null,
          h('div', { className: 'sf-card-foot' }, (entry.starred === false || entry.status !== 'discovered') ? h('span', { className: 'sf-foot-note', title: entry.starred === false ? 'Ya no está en tus stars; se conserva el trabajo' : noteFor(entry) }, (entry.starred === false ? 'UNSTARRED · ' : '') + noteFor(entry)) : null, h(ActionButton, { entry, busyKey, disabled, onAction, targetLabel, compact: true })),
        ),
      )
    }
    function ToolDrawer({ entry, onClose, onAction, busyKey, disabled, targetLabel, restoreFocusRef }) {
      const overlayRef = useOverlayAccessibility(onClose, restoreFocusRef)
      const repo = entry.repo || {}
      const profile = profileFor(entry)
      const accent = profile.palette.accent
      const label = targetLabel || (entry.install && entry.install.label) || 'VPL8'
      const steps = [
        { n: '01', title: 'STAR DETECTADA', done: true, when: fmtDate(entry.createdAt), text: 'Entró al radar de GitHub. Nada se escribe en el upstream.' },
        { n: '02', title: 'FORK PROPIO', done: Boolean(entry.fork), when: entry.fork ? 'en tu cuenta' : 'en espera', node: entry.fork ? h('a', { className: 'sf-link', href: entry.fork.url, target: '_blank', rel: 'noopener noreferrer' }, entry.fork.fullName, h(Icon, { name: 'external', size: 12 })) : 'Aún no existe un fork tuyo listo.' },
        { n: '03', title: 'OVERLAY + COMMIT', done: Boolean(entry.commit), when: entry.commit ? fmtDate(entry.commit.at) : 'en espera', node: entry.commit ? h('a', { className: 'sf-link', href: entry.commit.url, target: '_blank', rel: 'noopener noreferrer' }, shortSha(entry.commit.sha), h(Icon, { name: 'external', size: 12 })) : 'Identidad y ficha en .snapit/. Push sólo a tu fork.' },
        { n: '04', title: 'COLA PENDING', done: Boolean(entry.preparedAt), when: entry.preparedAt ? fmtDate(entry.preparedAt) : 'en espera', text: 'Revisión humana. PENDING todavía no es una instalación.' },
        { n: '05', title: 'DESPLEGADO EN ' + label, done: Boolean(entry.install), when: entry.install ? fmtDate(entry.install.at) : 'requiere tu orden', node: entry.install ? h('span', { className: 'sf-mono sf-dim' }, entry.install.path) : 'Clone del fork, HEAD detached y verificación.' },
      ]
      let nextAssigned = false
      return h('div', { ref: overlayRef, className: 'sf-overlay', onMouseDown: onClose },
        h('aside', { className: 'sf-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-drawer-title', onMouseDown: function (event) { event.stopPropagation() }, style: { '--sf-a': accent } },
          h('div', { className: 'sf-drawer-cover' },
            h('div', { className: 'sf-drawer-cover-top' }, h(StatusBadge, { status: entry.status }), h('button', { autoFocus: true, type: 'button', className: 'sf-icon-btn', onClick: onClose, 'aria-label': 'Cerrar ficha' }, h(Icon, { name: 'close', size: 18 }))),
            h('span', { className: 'sf-drawer-glyph', 'aria-hidden': 'true' }, profile.glyph || '◇'),
            h('span', { className: 'sf-drawer-tag' }, String(profile.palette.name || 'Arsenal').toUpperCase(), ' // ', String(profile.classification || 'STACK').toUpperCase()),
          ),
          h('div', { className: 'sf-drawer-scroll' },
            h('div', { className: 'sf-drawer-title-wrap' }, h('span', { className: 'sf-owner sf-owner-lg' }, (repo.owner || '') + ' /'), h('h2', { className: 'sf-drawer-title', id: 'sf-drawer-title' }, repo.name || entry.key)),
            h('p', { className: 'sf-drawer-desc' }, repo.description || 'Sin descripción upstream. Revisa su README antes de operar.'),
            entry.status === 'attention' && entry.lastError ? h('div', { className: 'sf-note sf-note-error' }, h('b', null, 'BLOQUEO EN LA CADENA'), h('p', null, entry.lastError), h('small', null, 'Puedes reintentar con el botón inferior. Los pasos ya completados no se revierten.')) : null,
            entry.status === 'pending' ? h('div', { className: 'sf-note' }, h('b', null, 'PENDING NO ES INSTALADO'), h('p', null, 'Tu fork ya tiene el commit. El siguiente clic clona ese commit exacto en ' + label + ' y verifica su HEAD. No ejecuta scripts, builds ni servicios del repo.')) : null,
            entry.status === 'installed' ? h('div', { className: 'sf-note sf-note-ok' }, h('b', null, 'CÓDIGO EN ' + label), h('p', null, 'Clone en HEAD detached y verificado. La puesta en marcha (dependencias, perfiles, servicio) se revisa aparte: Forge solo mueve y comprueba el código.')) : null,
            (entry.status === 'preparing' || entry.status === 'installing') ? h('div', { className: 'sf-note' }, h('b', null, 'OPERACIÓN EN CURSO'), h('p', null, entry.status === 'preparing' ? 'Creando fork, aplicando overlay, commit y push.' : 'Conectando con ' + label + ', clonando el fork y verificando el commit.'), h('span', { className: 'sf-inline-state' }, h(Spinner), 'No cierres la sesión de DSH.')) : null,
            entry.starred === false ? h('p', { className: 'sf-unstarred' }, 'Ya no está en tus stars. Se conserva el fork o la instalación para trazabilidad.' ) : null,
            h('h3', { className: 'sf-sec-title' }, 'CADENA DE CUSTODIA'),
            h('ol', { className: 'sf-chain' }, steps.map(function (step) {
              let cls = 'sf-step' + (step.done ? ' is-done' : '')
              if (!step.done && !nextAssigned && entry.status !== 'attention') { cls += ' is-next'; nextAssigned = true }
              return h('li', { key: step.n, className: cls },
                h('span', { className: 'sf-step-node', 'aria-hidden': 'true' }, step.done ? h(Icon, { name: 'check', size: 13 }) : step.n),
                h('div', { className: 'sf-step-body' }, h('div', { className: 'sf-step-head' }, h('strong', null, step.title), h('span', { className: 'sf-step-when' }, step.when)), step.text ? h('p', null, step.text) : null, step.node || null),
              )
            })),
            h('h3', { className: 'sf-sec-title' }, 'FICHA DE CAMPO'),
            h('dl', { className: 'sf-fields' },
              h('div', null, h('dt', null, 'STARS'), h('dd', null, fmtNum(repo.stars))),
              h('div', null, h('dt', null, 'LENGUAJE'), h('dd', null, repo.language || '—')),
              h('div', null, h('dt', null, 'LICENCIA'), h('dd', null, repo.license || 'No especificada')),
              h('div', null, h('dt', null, 'RAMA BASE'), h('dd', null, repo.defaultBranch || '—')),
              h('div', null, h('dt', null, 'TAMAÑO'), h('dd', null, repo.sizeKb ? (repo.sizeKb >= 1024 ? (repo.sizeKb / 1024).toFixed(1).replace('.', ',') + ' MB' : repo.sizeKb + ' KB') : '—')),
              h('div', null, h('dt', null, 'ACTUALIZADO'), h('dd', null, fmtDate(repo.pushedAt || repo.updatedAt))),
              h('div', { className: 'sf-field-wide' }, h('dt', null, 'UPSTREAM'), h('dd', null, h('a', { className: 'sf-link', href: repo.url, target: '_blank', rel: 'noopener noreferrer' }, repo.fullName || entry.key, h(Icon, { name: 'external', size: 12 })))),
              h('div', { className: 'sf-field-wide' }, h('dt', null, entry.install ? 'RUTA EN ' + String(label).toUpperCase() : 'FORK'), h('dd', null, entry.install ? h('code', { className: 'sf-path' }, entry.install.path) : entry.fork ? h('a', { className: 'sf-link', href: entry.fork.url, target: '_blank', rel: 'noopener noreferrer' }, entry.fork.fullName, h(Icon, { name: 'external', size: 12 })) : h('span', { className: 'sf-dim' }, 'todavía no creado'))),
            ),
            h('div', { className: 'sf-drawer-safety' }, h('span', { 'aria-hidden': 'true' }, '⛨'), h('p', null, 'Forge nunca hace force push, nunca escribe en upstream y nunca ejecuta scripts del repo. El fork es tu zona de trabajo.')),
          ),
          h('div', { className: 'sf-drawer-foot' },
            h('div', { className: 'sf-drawer-foot-copy' }, h('small', null, 'SIGUIENTE ACCIÓN'), h('span', null, noteFor(entry))),
            h(ActionButton, { entry, busyKey, disabled, onAction, targetLabel: label }),
          ),
        ),
      )
    }

    function PlanModal({ data, onClose, restoreFocusRef }) {
      const overlayRef = useOverlayAccessibility(onClose, restoreFocusRef)
      const target = data.target || {}
      const label = target.label || 'VPL8'
      const home = (data.live && data.live.home) || '~/.snapit/forge'
      const interval = (data.live && data.live.intervalSeconds) || 300
      const intervalLabel = interval >= 60 ? (interval % 60 === 0 ? (interval / 60) + ' min' : interval + ' s') : interval + ' s'
      const root = target.installRoot || '/opt/github-apps'
      const steps = [
        { n: '01', tag: 'SCAN', title: 'RADAR SIEMPRE VIVO', body: 'El escáner consulta tus stars autenticadas con gh al arrancar el plugin y cada ' + intervalLabel + '.', list: [
          { code: home, text: ' es la casa local de state.json e install-list.json.' },
          'Un fallo queda visible en el estado y no borra nada del arsenal.',
          'Solo lectura sobre GitHub: no toca stars ni repos upstream.',
        ] },
        { n: '02', tag: 'FORGE', title: 'FORK PRIMERO. SIEMPRE.', body: 'Tu clic en FORJAR —o AUTO-FORGE para una star nueva— ejecuta esta cadena:', list: [
          '1. Crea tu fork. Solo reutiliza uno existente si apunta al mismo upstream; si el nombre choca, se detiene.',
          '2. Clona tu fork en un workdir local.',
          { code: '.snapit/', text: ' recibe identidad visual, manifiesto y ficha operativa.' },
          '3. Commit + push únicamente a tu fork. Upstream queda intacto.',
        ] },
        { n: '03', tag: 'QUEUE', title: 'PENDING ESPERA TU ORDEN', body: 'Solo después de un push exitoso la herramienta pasa a PENDING: entra a la cola, a la galería y a install-list.json.', list: [
          'PENDING no está instalado. Está listo para que tú decidas.',
          'AUTO-FORGE nunca despliega: no existe deploy automático.',
        ] },
        { n: '04', tag: 'DEPLOY', title: 'VPL8 RECIBE EL CÓDIGO', body: 'El botón DESPLEGAR EN ' + label + ' abre una conexión SSH hacia ' + (target.sshHost || 'el host configurado') + '.', list: [
          { code: root + '/<owner>--<repo>', text: ' aísla el destino del clone por dueño y evita ocupar una app existente. Si ya existe, no se sobrescribe.' },
          'Checkout detached del commit exacto y verificación de que HEAD coincide.',
          'No ejecuta scripts del repo, builds, daemons ni configura servicios. Solo mueve y comprueba código.',
        ] },
        { n: '05', tag: 'GUARDRAILS', title: 'SI NO ENCAJA, SE DETIENE', body: 'Repos propios, forks privados no clonables, rutas ocupadas o un working tree sucio terminan en ATENCIÓN con el motivo visible.', list: [
          'Nunca hay force push.',
          'Nunca se sobrescribe un directorio ajeno.',
          'Reintentar es un clic; los pasos ya completados se conservan si ya estaban persistidos.',
        ] },
      ]
      const activity = (data.activity || []).slice(0, 5)
      return h('div', { ref: overlayRef, className: 'sf-overlay sf-overlay-center', onMouseDown: onClose },
        h('section', { className: 'sf-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sf-plan-title', onMouseDown: function (event) { event.stopPropagation() } },
          h('div', { className: 'sf-modal-head' },
            h('div', null, h('div', { className: 'sf-kicker' }, h('span', { className: 'sf-kicker-slash' }, '//'), ' PROTOCOLO / FORGE'), h('h2', { id: 'sf-plan-title', className: 'sf-modal-title' }, 'PLAN DE OPERACIÓN'), h('p', { className: 'sf-modal-sub' }, 'De una star a una herramienta lista para ' + label + '. Sin tocar upstream. Sin ejecutar nada a ciegas.')),
            h('button', { autoFocus: true, type: 'button', className: 'sf-icon-btn', onClick: onClose, 'aria-label': 'Cerrar plan' }, h(Icon, { name: 'close', size: 18 })),
          ),
          h('div', { className: 'sf-modal-scroll' },
            h('div', { className: 'sf-plan-route', 'aria-label': 'Ruta del pipeline' }, ['STAR', 'FORK', 'COMMIT', 'PENDING', label].map(function (node, index) { return h(Fragment, { key: node }, index > 0 ? h('span', { className: 'sf-route-arrow', 'aria-hidden': 'true' }, '→') : null, h('span', { className: 'sf-route-node' }, node)) })),
            h('div', { className: 'sf-plan-steps' }, steps.map(function (step) {
              return h('article', { key: step.n, className: 'sf-plan-step' },
                h('div', { className: 'sf-plan-num', 'aria-hidden': 'true' }, step.n),
                h('div', { className: 'sf-plan-step-body' }, h('div', { className: 'sf-plan-step-head' }, h('span', { className: 'sf-plan-tag' }, step.tag), h('h3', null, step.title)), h('p', null, step.body),
                  h('ul', null, step.list.map(function (item, itemIndex) { return h('li', { key: itemIndex, className: typeof item === 'object' ? 'sf-plan-sub' : undefined }, typeof item === 'string' ? item : h(Fragment, null, h('code', null, item.code), item.text)) })),
                ),
              )
            })),
            h('div', { className: 'sf-plan-auto' },
              h('div', null, h('span', { className: 'sf-plan-auto-label' }, 'AUTO-FORGE / CANDADO'), h('strong', null, 'Nace en OFF. Al activarlo, solo las stars nuevas de los próximos escaneos se forjan solas. El backlog actual sigue esperando tu clic y nada se despliega sin él.')),
              h('span', { className: 'sf-auto-pill' }, data.settings && data.settings.autoPrepare ? 'ARMADO' : 'EN PAUSA'),
            ),
            h('div', { className: 'sf-nopes' }, ['FORCE PUSH', 'SCRIPTS DEL REPO', 'DEPLOY AUTOMÁTICO'].map(function (name) { return h('span', { key: name }, h('i', { 'aria-hidden': 'true' }, '×'), name) })),
            activity.length ? h('div', { className: 'sf-plan-log' }, h('h3', { className: 'sf-sec-title' }, 'ÚLTIMA ACTIVIDAD'), activity.map(function (event) { return h('div', { key: event.id, className: 'sf-log-row' }, h('span', { className: 'sf-log-time' }, fmtDate(event.at)), h('span', { className: 'sf-log-kind sf-kind-' + event.kind }, event.kind), h('span', { className: 'sf-log-text' }, event.text)) })) : null,
          ),
          h('div', { className: 'sf-modal-foot' },
            h('span', { className: 'sf-modal-foot-note' }, 'DESTINO ACTIVO // ' + label + ' // ' + (target.sshHost || 'sin host configurado')),
            h('button', { type: 'button', className: 'sf-btn sf-btn-primary', onClick: onClose }, 'ENTENDIDO', h(Icon, { name: 'check', size: 15 })),
          ),
        ),
      )
    }
    async function apiRequest(path, options) {
      const response = await fetch(API + path, options)
      let payload = null
      try { payload = await response.json() } catch (error) { payload = null }
      if (!payload || typeof payload !== 'object') throw new Error('El núcleo Forge devolvió una respuesta inválida (' + response.status + ').')
      return { response, payload }
    }

    function Forge() {
      const [data, setData] = useState(null)
      const [connectionError, setConnectionError] = useState('')
      const [busyKey, setBusyKey] = useState(null)
      const [actionError, setActionError] = useState('')
      const [filter, setFilter] = useState('all')
      const [query, setQuery] = useState('')
      const [sort, setSort] = useState('recent')
      const [visible, setVisible] = useState(18)
      const [drawerKey, setDrawerKey] = useState(null)
      const [showPlan, setShowPlan] = useState(false)
      const alive = useRef(true)
      const busyRef = useRef(null)
      const drawerTrigger = useRef(null)
      const planTrigger = useRef(null)
      const closeDrawer = useCallback(function () { setDrawerKey(null) }, [])
      const closePlan = useCallback(function () { setShowPlan(false) }, [])

      const load = useCallback(async function () {
        try {
          const result = await apiRequest('/state')
          if (!alive.current) return
          if (!result.response.ok || result.payload.ok !== true || !result.payload.state) {
            const detail = result.payload.detail || result.payload.error || ('HTTP ' + result.response.status)
            throw new Error(String(detail))
          }
          setData(result.payload.state)
          setConnectionError('')
        } catch (error) {
          if (alive.current) setConnectionError(String((error && error.message) || error))
        }
      }, [])

      useEffect(function () {
        alive.current = true
        load()
        const timer = setInterval(function () { if (!busyRef.current) load() }, POLL_MS)
        return function () { alive.current = false; clearInterval(timer) }
      }, [load])

      useEffect(function () { setVisible(18) }, [filter, query, sort])

      const runAction = useCallback(async function (key, path, body) {
        if (busyRef.current) return
        busyRef.current = key
        setBusyKey(key)
        setActionError('')
        try {
          const result = await apiRequest(path, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-snapit-forge': '1' },
            body: JSON.stringify(body || {}),
          })
          if (result.payload.state) setData(result.payload.state)
          if (!result.response.ok || result.payload.ok !== true) {
            setActionError(String(result.payload.detail || result.payload.error || ('No se completó la operación (HTTP ' + result.response.status + ').')))
          }
        } catch (error) {
          setActionError(String((error && error.message) || 'No se pudo hablar con el núcleo Forge.'))
        } finally {
          busyRef.current = null
          setBusyKey(null)
        }
      }, [])

      // ActionButton emits a domain action (key, action). The API accepts one repo
      // endpoint with { repo, action }; keep that translation in one adapter.
      const runRepoAction = useCallback(function (key, action) {
        return runAction(key + ':' + action, '/repo', { repo: key, action: action })
      }, [runAction])

      const entries = (data && data.entries) || []
      const stats = (data && data.stats) || {}
      const targetLabel = (data && data.target && data.target.label) || 'VPL8'
      const scanning = Boolean(data && data.live && data.live.scanning)
      const working = (data && data.live && data.live.working) || []

      const counts = useMemo(function () {
        const map = { all: entries.length, discovered: 0, forge: 0, pending: 0, installed: 0, attention: 0 }
        for (const entry of entries) {
          if (entry.status === 'discovered') map.discovered += 1
          else if (entry.status === 'preparing' || entry.status === 'installing') map.forge += 1
          else if (entry.status === 'pending') map.pending += 1
          else if (entry.status === 'installed') map.installed += 1
          else if (entry.status === 'attention') map.attention += 1
        }
        return map
      }, [entries])

      const filtered = useMemo(function () {
        const needle = query.trim().toLowerCase()
        const list = entries.filter(function (entry) {
          if (filter === 'forge') { if (entry.status !== 'preparing' && entry.status !== 'installing') return false }
          else if (filter !== 'all' && entry.status !== filter) return false
          if (!needle) return true
          const repo = entry.repo || {}
          const haystack = [entry.key, repo.fullName, repo.description, repo.language, (repo.topics || []).join(' '), entry.fork && entry.fork.fullName, entry.commit && entry.commit.sha, entry.install && entry.install.path].filter(Boolean).join(' ').toLowerCase()
          return haystack.includes(needle)
        })
        const sorted = list.slice()
        if (sort === 'stars') sorted.sort(function (a, b) { return ((b.repo && b.repo.stars) || 0) - ((a.repo && a.repo.stars) || 0) })
        else if (sort === 'name') sorted.sort(function (a, b) { return String(a.repo.name || a.key).localeCompare(String(b.repo.name || b.key), 'es') })
        else sorted.sort(function (a, b) { return (Date.parse(b.createdAt || '') || 0) - (Date.parse(a.createdAt || '') || 0) })
        return sorted
      }, [entries, filter, query, sort])

      const indexByKey = useMemo(function () { const map = new Map(); entries.forEach(function (entry, index) { map.set(entry.key, index) }); return map }, [entries])
      const visibleEntries = filtered.slice(0, visible)
      const drawerEntry = drawerKey ? entries.find(function (entry) { return entry.key === drawerKey }) : null
      const actionsLocked = Boolean(busyKey) || scanning || working.length > 0

      if (!data) {
        return h('div', { className: 'sf-root' }, h('style', null, CSS),
          h('div', { className: 'sf-boot' },
            h('div', { className: 'sf-boot-mark', 'aria-hidden': 'true' }, 'S/F'),
            h('div', { className: 'sf-boot-kicker' }, connectionError ? '// ENLACE INTERRUMPIDO' : '// INICIALIZANDO NÚCLEO'),
            h('h1', null, connectionError ? 'SIN ENLACE CON FORGE' : 'ENCENDIENDO EL RADAR...'),
            h('p', null, connectionError || 'Levantando el arsenal y leyendo tu última señal.'),
            connectionError ? h('button', { type: 'button', className: 'sf-btn sf-btn-primary', onClick: function () { setConnectionError(''); load() } }, 'REINTENTAR CONEXIÓN') : h('div', { className: 'sf-boot-bars', 'aria-hidden': 'true' }, h('i', null), h('i', null), h('i', null)),
          ),
        )
      }

      const activeScanError = data.scan && data.scan.ok === false && data.scan.error
      const scanBusy = busyKey === 'scan' || scanning
      function retryFilters() { setFilter('all'); setQuery('') }
      let emptyCopy = { title: 'SIN SEÑALES EN ESTE FILTRO', text: 'Prueba otro filtro o limpia la búsqueda para volver a ver el arsenal completo.' }
      if (entries.length === 0) emptyCopy = data.scan && data.scan.ok === true ? { title: 'EL RADAR ESTÁ VACÍO', text: 'Dale star a un repositorio en GitHub. En el próximo escaneo aparecerá acá como DESCUBIERTO.' } : { title: 'ESPERANDO LA PRIMERA SEÑAL', text: 'Cuando GitHub responda, tus stars van a aparecer en la galería. Puedes lanzar un escaneo manual desde el radar.' }

      return h('div', { className: 'sf-root' }, h('style', null, CSS),
        h('div', { className: 'sf-page' },
          h(Topbar, { data, onPlan: function (trigger) { planTrigger.current = trigger; setShowPlan(true) } }),
          h(Hero, { data, busyKey, onScan: function () { runAction('scan', '/scan', {}) }, onAuto: function () { runAction('auto', '/settings', { autoPrepare: !Boolean(data.settings && data.settings.autoPrepare) }) } }),
          h('div', { className: 'sf-banners', 'aria-live': 'polite' },
            connectionError ? h('div', { key: 'connection', className: 'sf-banner' }, h('span', { className: 'sf-banner-mark', 'aria-hidden': 'true' }, '!'), h('div', { className: 'sf-banner-copy' }, h('strong', null, 'SIN ENLACE CON EL NÚCLEO LOCAL'), h('p', null, connectionError)), h('button', { type: 'button', className: 'sf-banner-btn', onClick: load }, 'REINTENTAR')) : null,
            activeScanError ? h('div', { key: 'scan', className: 'sf-banner sf-banner-error' }, h('span', { className: 'sf-banner-mark', 'aria-hidden': 'true' }, '!'), h('div', { className: 'sf-banner-copy' }, h('strong', null, 'RADAR SIN SEÑAL'), h('p', null, data.scan.error)), h('button', { type: 'button', className: 'sf-banner-btn', onClick: function () { runAction('scan', '/scan', {}) }, disabled: Boolean(busyKey) || scanning }, scanBusy ? 'RASTREANDO...' : 'REINTENTAR')) : null,
            actionError ? h('div', { key: 'action', className: 'sf-banner' }, h('span', { className: 'sf-banner-mark', 'aria-hidden': 'true' }, '!'), h('div', { className: 'sf-banner-copy' }, h('strong', null, 'LA ACCIÓN NO SE COMPLETÓ'), h('p', null, actionError)), h('button', { type: 'button', className: 'sf-banner-btn', onClick: function () { setActionError('') }, 'aria-label': 'Cerrar aviso' }, 'CERRAR')) : null,
          ),
          h(Pipeline, { data }),
          h('section', { className: 'sf-gallery', 'aria-labelledby': 'sf-gallery-title' },
            h('div', { className: 'sf-section-head' },
              h('div', null, h('div', { className: 'sf-kicker' }, h('span', { className: 'sf-kicker-slash' }, '//'), ' ÍNDICE DE HERRAMIENTAS'), h('h2', { className: 'sf-section-title', id: 'sf-gallery-title' }, 'GALERÍA', h('span', null, ' / ARSENAL')), h('p', { className: 'sf-section-sub' }, fmtNum(filtered.length) + ' de ' + fmtNum(entries.length) + ' herramientas visibles. Todo lo que entra acá ya pasó por tu radar.' )),
              h('div', { className: 'sf-search' }, h(Icon, { name: 'search', size: 17 }), h('input', { type: 'search', value: query, onChange: function (event) { setQuery(event.target.value) }, placeholder: 'Buscar repo, tema, lenguaje, sha...', 'aria-label': 'Buscar herramientas', spellCheck: false, autoComplete: 'off' }), query ? h('button', { type: 'button', className: 'sf-search-clear', onClick: function () { setQuery('') }, 'aria-label': 'Limpiar búsqueda' }, h(Icon, { name: 'close', size: 14 })) : null),
            ),
            h('div', { className: 'sf-toolbar' },
              h('div', { className: 'sf-filters', role: 'group', 'aria-label': 'Filtrar herramientas por estado' }, FILTERS.map(function (f) { return h('button', { key: f.id, type: 'button', className: 'sf-filter' + (filter === f.id ? ' is-active' : ''), onClick: function () { setFilter(f.id) }, 'aria-pressed': filter === f.id ? 'true' : 'false' }, f.label, h('span', { className: 'sf-filter-count' }, fmtNum(counts[f.id] || 0))) })),
              h('label', { className: 'sf-sort' }, h('span', null, 'ORDEN'), h('select', { value: sort, onChange: function (event) { setSort(event.target.value) }, 'aria-label': 'Ordenar herramientas' }, h('option', { value: 'recent' }, 'RECIÉN ENTRADAS'), h('option', { value: 'stars' }, 'MÁS STARS'), h('option', { value: 'name' }, 'A → Z'))),
            ),
            filtered.length ? h('div', { className: 'sf-grid' }, visibleEntries.map(function (entry) { return h(ToolCard, { key: entry.key, entry, index: indexByKey.get(entry.key) || 0, onOpen: function (key, trigger) { drawerTrigger.current = trigger; setDrawerKey(key) }, onAction: runRepoAction, busyKey, disabled: actionsLocked, targetLabel }) })) : h('div', { className: 'sf-empty' }, h('span', { className: 'sf-empty-glyph', 'aria-hidden': 'true' }, '∅'), h('h3', null, emptyCopy.title), h('p', null, emptyCopy.text), (filter !== 'all' || query) ? h('button', { type: 'button', className: 'sf-btn sf-btn-ghost', onClick: retryFilters }, 'LIMPIAR FILTROS') : null),
            filtered.length > visible ? h('div', { className: 'sf-more-wrap' }, h('button', { type: 'button', className: 'sf-more', onClick: function () { setVisible(function (value) { return value + 18 }) } }, 'CARGAR MÁS ', h('span', null, fmtNum(filtered.length - visible) + ' RESTANTES'))) : null,
          ),
          h('footer', { className: 'sf-foot' }, h('span', { className: 'sf-foot-brand' }, h('b', null, 'SNAPIT / FORGE'), ' · ARSENAL OPERATIONS'), h('span', { className: 'sf-foot-path' }, 'ESTADO LOCAL // ' + ((data.live && data.live.home) || '~/.snapit/forge')), h('span', { className: 'sf-foot-sign' }, 'HECHO PARA FIRMARLO TODO')),
        ),
        drawerEntry ? h(ToolDrawer, { key: drawerEntry.key, entry: drawerEntry, onClose: closeDrawer, onAction: runRepoAction, busyKey, disabled: actionsLocked, targetLabel, restoreFocusRef: drawerTrigger }) : null,
        showPlan ? h(PlanModal, { data, onClose: closePlan, restoreFocusRef: planTrigger }) : null,
      )
    }

    class PanelBoundary extends React.Component {
      constructor(props) { super(props); this.state = { crashed: false, message: '' } }
      static getDerivedStateFromError(error) { return { crashed: true, message: String((error && error.message) || error) } }
      render() {
        if (this.state.crashed) {
          return h('div', { className: 'sf-root' }, h('style', null, CSS),
            h('div', { className: 'sf-boot' }, h('div', { className: 'sf-boot-mark', 'aria-hidden': 'true' }, 'S/F'), h('div', { className: 'sf-boot-kicker' }, '// NÚCLEO INTERRUMPIDO'), h('h1', null, 'LA GALERÍA SE DETUVO'), h('p', null, this.state.message || 'Error inesperado en el panel.'), h('button', { type: 'button', className: 'sf-btn sf-btn-primary', onClick: function () { this.setState({ crashed: false, message: '' }) }.bind(this) }, 'REINTENTAR')),
          )
        }
        return this.props.children
      }
    }

    function MainPanel() { return h(PanelBoundary, null, h(Forge, null)) }

    function SidebarIcon(props) {
      const size = Math.max(14, Number(props && props.size) || 18)
      const active = Boolean(props && props.active)
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: active ? 1.9 : 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M12 2.6l8.2 4.7v9.4L12 21.4l-8.2-4.7V7.3L12 2.6z' }),
        h('path', { d: 'M12 7.4l4.3 2.5v4.2L12 16.6l-4.3-2.5v-4.2L12 7.4z' }),
        h('path', { d: 'M12 10.6v2.8M10.6 12h2.8' }),
      )
    }

    const plugin = {
      inject: ['slots', 'layout', 'locale'],
      apply(ctx) {
        installLocale(ctx)
        try {
          ctx.slots.inject('sidebar.panellist', function () {
            return ctx.slots.register(
              { name: 'sidebar.panellist', id: 'snapit-forge', order: 34, label: function () { return boundT ? boundT('panel.label') : 'Arsenal SnapIt' } },
              SidebarIcon,
            )
          })
        } catch (error) { warn('register sidebar', error) }
        try {
          ctx.slots.inject('main', function () {
            return ctx.slots.register({ name: 'main', key: 'snapit-forge' }, MainPanel)
          })
        } catch (error) { warn('register main', error) }
      },
    }

    return plugin
  },
})
