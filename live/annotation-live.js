/* 판서 Live 엔진 — tools/build_live.py 가 install/annotation-bookmark.js 에서 자동 생성. 직접 고치지 말 것. */
(() => {
'use strict';
// 판서 Live: 실시간 수업 화면(iframe) 안에서도 실행한다.
if (window.__YJA_LIVE_V1) { window.__YJA_LIVE_V1.toggle(); return; }
if (!window.isSecureContext || !crypto.subtle) { alert('판서 엔진은 HTTPS 교재에서 실행할 수 있습니다.'); return; }
let busy = false, failed = false, style = null;
const diagnostic = false;
const messages = {on:'판서 켜짐',off:'판서 꺼짐',unsupported:'지원하지 않는 교재 구조 (main 및 고유한 section[id] 필요)',conflict:'기존 판서 엔진 또는 설정이 있습니다. 기존 엔진을 사용하거나 새로고침하세요.',busy:'출력 창을 닫고 다시 시도하세요.',failed:'판서 초기화 실패. 새로고침 후 다시 시도하세요.'};
let noticeTimer, notice;
function report(state, detail='') {
  const text = (messages[state] || state) + (detail ? ' · '+detail : '');
  console.info('YJA:', text);
  if (diagnostic) {
    const out = document.getElementById('diagnostic-result');
    if (out) out.textContent = text;
    return;
  }
  if (state === 'on' || state === 'off') return;
  if (!notice || !notice.isConnected) {
    notice = document.createElement('div'); notice.setAttribute('role','status'); notice.dataset.yjaShortcutNotice = '';
    notice.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);max-width:85vw;background:#202b3c;color:white;padding:12px 16px;border-radius:8px;font:14px/1.5 system-ui;z-index:2147483647;pointer-events:none';
    document.body.append(notice);
  }
  notice.textContent=text;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.remove(),6000);
}
/* v37: private bridge. Never change original lesson markup. */
let bookmarkBridge;
(() => {
  if (bookmarkBridge) return;
  let config = null, active = false, ready = false, restoreInk = true;
  const button = (name) => [...document.querySelectorAll('.yja-ui button')].find(b => b.getAttribute('aria-label') === name);
  const ui = () => document.querySelector('.yja-ui');
  const digest = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), n => n.toString(16).padStart(2,'0')).join('');
  async function prepare() {
    if (ready) return 'ready';
    if (config || document.querySelector('[data-yja-config],[data-yja-content],.yja-ui,#yja-server-config') || document.documentElement.hasAttribute('data-yja-config-error')) return 'conflict';
    const hosts = document.querySelectorAll('main');
    if (hosts.length !== 1) return 'unsupported';
    const host = hosts[0], sections = [...host.querySelectorAll('section[id]')];
    const counts = new Map(); document.querySelectorAll('[id]').forEach(e => counts.set(e.id, (counts.get(e.id)||0)+1));
    if (!sections.length || sections.some(e => !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(e.id) || e.id.startsWith('__yja_') || counts.get(e.id)!==1 || sections.some(a=>a!==e&&a.contains(e)))) return 'unsupported';
    // URL, not tab or fragment, identifies each lesson. Normalize directory/index alias.
    const path = location.pathname.replace(/\/index\.html$/, '/');
    const chapter = await digest(location.origin + path + location.search);
    // Text/markup edits get a new revision; URL fragments do not. Dynamic markup may also change this revision.
    const revision = await digest(host.innerHTML);
    config = document.createElement('script'); config.type = 'application/json'; config.dataset.yjaConfig = '';
    config.textContent = JSON.stringify({host:'main',anchors:'section[id]',course:'shortcut-v1',chapter,revision,pageInk:true,external:true});
    document.head.append(config); return 'prepared';
  }
  function complete() {
    if (!config?.yjaExternalActive || document.querySelectorAll('.yja-ui').length !== 1 || !button('펜') || !button('숨김')) return 'failed';
    ready = active = true; button('펜').click(); return 'on';
  }
  function toggle() {
    if (!ready || !ui()) return 'failed';
    if (document.querySelector('.yja-output-dialog,.yja-print-root,.yja-text-dialog')) return 'busy';
    const eye = button('숨김'); if (!eye) return 'failed';
    if (active) {
      const board = button('판서노트'); if (board?.getAttribute('aria-pressed')==='true') board.click();
      const diag = button('입력 진단'); if (diag?.getAttribute('aria-expanded')==='true') diag.click();
      const more = button('더보기'); if (more?.getAttribute('aria-expanded')==='true') more.click();
      restoreInk = eye.getAttribute('aria-pressed')!=='true';
      if (restoreInk) eye.click(); // select/read mode and hide layer, without deleting strokes
      ui().style.setProperty('display','none','important');
      if (ui().contains(document.activeElement)) document.activeElement.blur();
      active=false; return 'off';
    }
    ui().style.removeProperty('display');
    if (restoreInk && eye.getAttribute('aria-pressed')==='true') eye.click();
    button('펜').click(); active=true; return 'on';
  }
  function cleanup() {
    if (config && !config.yjaExternalActive && !ui()) {config.remove(); config=null; if(document.documentElement.dataset.yjaConfigError==='true') delete document.documentElement.dataset.yjaConfigError; return true;}
    return false;
  }
  bookmarkBridge = {prepare, complete, toggle, cleanup, state:()=>ready?'ready':config?'pending':'new'};
})();

const css = "/* Scoped component: never restyle the course itself. */\n.yja-host{position:relative;isolation:isolate}\n.yja-ink-days{position:fixed;left:50%;top:12vh;transform:translateX(-50%);z-index:2147483600;width:min(440px,92vw);max-height:72vh;overflow:auto;box-sizing:border-box;background:#fff;color:#222;border:1px solid #c9bfae;border-radius:10px;box-shadow:0 10px 34px #0004;padding:14px 16px;font:14px/1.5 system-ui,sans-serif}\n.yja-ink-days h3{margin:0 0 4px;font-size:16px}.yja-ink-days p{margin:0 0 10px;color:#666;font-size:12.5px}\n.yja-ink-days ul{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:6px}\n.yja-ink-days li button{all:unset;box-sizing:border-box;display:flex;justify-content:space-between;gap:10px;width:100%;cursor:pointer;padding:8px 10px;border:1px solid #ddd5c7;border-radius:7px;background:#fff}\n.yja-ink-days li button:hover,.yja-ink-days li button:focus-visible{background:#fff1e3;outline:2px solid #c2620e}\n.yja-ink-days small{color:#777}.yja-ink-days .yja-ink-close{all:unset;cursor:pointer;float:right;padding:2px 8px;border:1px solid #ccc;border-radius:6px}\n.yja-gap{display:block!important;position:relative!important;box-sizing:border-box!important;padding:0!important;margin-left:0!important;margin-right:0!important;max-width:none!important;width:auto!important;float:none!important;border:1.5px dashed #c9bfae!important;border-radius:6px!important;background:#ffffff!important;overflow:visible!important}\n.yja-gap[data-open=false]{border:0!important;background:none!important}\n.yja-gap[hidden],.yja-gap.yja-gap-measure{display:none!important}\n.yja-gap-bar{position:absolute;right:6px;top:6px;display:flex;gap:4px;z-index:2;margin:0;padding:0}\n.yja-gap[data-open=false] .yja-gap-bar{top:-14px}\n.yja-gap[data-open=false] .yja-gap-bar button:not([data-act=toggle]){display:none}\n.yja-gap-bar button{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;cursor:pointer;min-height:26px;padding:3px 9px;border:1px solid #d6cdbd;border-radius:6px;background:#fff;color:#5b4a33;font:12px/1.2 system-ui,sans-serif;white-space:nowrap}\n.yja-gap-bar button:hover,.yja-gap-bar button:focus-visible{background:#fff1e3;outline:2px solid #c2620e;outline-offset:1px}\n.yja-gap-bar button[data-armed=true]{background:#c2620e;color:#fff;border-color:#c2620e}\n.yja-gap-guide{position:fixed;height:0;border-top:3px dashed #c2620e;z-index:2147482995;pointer-events:none}\n.yja-gap-guide[hidden]{display:none}\n.yja-layer{position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none;overflow:hidden;display:block}\n.yja-host.yja-drawing .yja-layer{pointer-events:auto;touch-action:none;cursor:crosshair}\n.yja-layer[hidden]{display:none!important}\n.yja-ui{font:15px/1.45 system-ui,sans-serif;color:#eaf0f8;box-sizing:border-box;position:fixed;z-index:2147483000;right:12px;top:50%;transform:translateY(-50%);max-height:calc(100dvh - 24px);overflow:auto;background:#182535;border:1px solid #526479;border-radius:14px;padding:8px;box-shadow:0 6px 24px #0004;width:76px;display:grid;gap:6px;scrollbar-width:thin;user-select:none}\n.yja-ui *{box-sizing:border-box}.yja-ui[data-dock=left]{right:auto;left:12px}.yja-ui[data-dock=bottom]{top:auto;bottom:12px;left:50%;right:auto;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 24px);display:flex;align-items:center;flex-wrap:wrap;justify-content:center;max-height:36vh}.yja-ui button{font:inherit;color:inherit;background:#26374a;border:1px solid #526479;border-radius:8px;min-height:44px;min-width:44px;padding:4px;cursor:pointer;display:grid;place-items:center;gap:0}.yja-ui button:hover{background:#394d63}.yja-ui button:focus-visible,.yja-ui select:focus-visible,.yja-ui input:focus-visible{outline:3px solid #fbbf24;outline-offset:2px}.yja-ui button[aria-pressed=true]{background:#dbeafe;color:#17385d;border:2px solid #60a5fa}.yja-ui button:disabled{opacity:.4;cursor:default}.yja-ui button svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.yja-ui button small{font-size:11px;white-space:nowrap}.yja-ui .yja-group{display:grid;gap:5px}.yja-ui[data-dock=bottom] .yja-group{display:flex;flex-wrap:wrap}.yja-ui .yja-sep{border-top:1px solid #526479;padding-top:6px}.yja-ui[data-dock=bottom] .yja-sep{border:0;border-left:1px solid #526479;padding:0 0 0 6px}.yja-ui .yja-swatches{display:grid;grid-template-columns:repeat(2,1fr);gap:4px}.yja-ui .yja-swatches button{min-width:0;width:27px;min-height:32px}.yja-ui .yja-swatches i{width:17px;height:17px;border:1px solid #fff9;border-radius:50%}.yja-ui .yja-more{display:grid;gap:6px}.yja-ui .yja-more[hidden],.yja-ui [hidden]{display:none!important}.yja-ui[data-collapsed=true] .yja-group,.yja-ui[data-collapsed=true] .yja-more{display:none}.yja-ui .yja-status{font-size:11px;line-height:1.4;color:#cbd5e1;overflow-wrap:anywhere}.yja-ui input[type=range]{width:100%;accent-color:#60a5fa}.yja-ui select{max-width:100%;background:#26374a;color:#fff;border:1px solid #789;border-radius:5px;padding:6px;font:inherit;font-size:12px}.yja-ui label{font-size:11px}.yja-ui .yja-status[data-warn=true]{color:#fde68a}.yja-host.yja-drawing{user-select:none}.yja-ui .yja-toggle{background:#284e75}.yja-ui[data-dock=bottom] .yja-more{display:flex;flex-wrap:wrap;align-items:center;max-width:240px}.yja-ui[data-dock=bottom] .yja-more input[type=range]{width:85px}\n@media(max-width:650px){.yja-ui:not([data-dock=bottom]){width:66px;padding:5px;right:4px}.yja-ui[data-dock=left]{left:4px;right:auto}}\n@media print{.yja-ui{display:none!important}.yja-layer{display:none!important}}\n\n/* v02: mouse navigation with pen-only overlay, and compact input diagnostics. */\n.yja-host.yja-drawing.yja-pen-only{user-select:auto}\n.yja-host.yja-drawing.yja-pen-only .yja-layer{pointer-events:none;touch-action:auto}\n.yja-ui button small{white-space:normal;text-align:center;line-height:1.2}\n.yja-ui .yja-swatches{grid-template-columns:repeat(2,minmax(0,1fr))}\n.yja-ui .yja-swatches button{width:100%;min-height:36px}\n.yja-diagnostic{position:fixed;z-index:2147483001;left:12px;bottom:12px;max-width:calc(100vw - 24px);width:280px;max-height:60dvh;overflow:auto;padding:14px;background:#182535;color:#eaf0f8;border:1px solid #526479;border-radius:12px;font:13px/1.5 system-ui,sans-serif;box-shadow:0 6px 24px #0004;box-sizing:border-box}\n.yja-diagnostic[hidden]{display:none!important}.yja-diag-title{display:flex;align-items:center;justify-content:space-between;font-weight:700;gap:8px}.yja-diagnostic button{min-height:40px;color:inherit;background:#26374a;border:1px solid #526479;border-radius:6px;padding:5px 10px;cursor:pointer;font:inherit}.yja-diagnostic pre.yja-diag-readout{white-space:pre-wrap;font:12px/1.5 monospace;background:#101b2a;color:#eaf0f8;padding:10px;margin:8px 0}.yja-diagnostic input[type=range]{display:block;width:100%;accent-color:#60a5fa}.yja-diagnostic label{display:flex;gap:6px;align-items:center}.yja-diagnostic>button{margin-top:8px}.yja-diagnostic :focus-visible{outline:3px solid #fbbf24;outline-offset:2px}\n@media(max-width:860px){.yja-diagnostic{bottom:100px;max-height:48dvh}}\n@media print{.yja-diagnostic{display:none!important}}\n\n/* Pen-only keeps mouse click/selection and wheel; touch gestures require reading mode. */\n.yja-host.yja-drawing.yja-pen-only{touch-action:none}\n\n/* v03 — drag handle, quick sizes and engine-owned board. */\n.yja-ui .yja-grip{cursor:grab;touch-action:none;font-size:12px;min-height:44px;background:#34475c}.yja-ui .yja-grip:active{cursor:grabbing}\n.yja-ui[data-dock=float]{right:auto;bottom:auto;transform:none;max-width:calc(100vw - 8px);width:82px}\n.yja-ui .yja-widths{display:flex;flex-wrap:wrap;gap:3px}.yja-ui .yja-widths button{min-width:44px;min-height:44px;flex:1}\n.yja-ui .yja-erasers{display:flex;gap:3px;margin-top:3px;grid-column:1/-1}.yja-ui .yja-erasers button{flex:1 1 0;min-width:0;min-height:36px;display:flex;align-items:center;justify-content:center;padding:0}.yja-ui .yja-erasers i{display:block;flex:none;border-radius:50%;border:2px solid currentColor;box-sizing:border-box}\n.yja-eraser-ring{position:fixed;z-index:2147483646;pointer-events:none;border-radius:50%;border:1.5px solid rgba(40,40,40,.85);box-shadow:0 0 0 1.5px rgba(255,255,255,.9),inset 0 0 0 1px rgba(255,255,255,.6);background:rgba(255,255,255,.12);box-sizing:border-box}.yja-eraser-ring[hidden]{display:none}\n.yja-ui .yja-swatches button{min-height:44px;min-width:44px}.yja-ui .yja-swatches{grid-template-columns:1fr 1fr}.yja-ui:not([data-dock=bottom]){width:112px}\n.yja-ui[data-dock=bottom] .yja-widths{display:flex;flex-wrap:nowrap}.yja-ui[data-dock=bottom] .yja-swatches{display:flex;flex-wrap:wrap;max-width:150px}\n.yja-ui[data-collapsed=true] .yja-grip{display:none}.yja-ui[data-collapsed=true] .yja-status{display:none}\n.yja-board[hidden]{display:none!important}.yja-board{box-sizing:border-box;background:#fff;color:#15171c;border:1px solid #d8d9d6;border-radius:10px;padding:20px;margin:16px 0;scroll-margin-top:12px}.yja-board-title{color:#4635b1;font:700 22px/1.5 system-ui,sans-serif;margin:0 0 8px}.yja-board-help{font:14px/1.5 system-ui,sans-serif;margin:0 0 10px}.yja-board-grid{height:560px;background-image:linear-gradient(#dce2e7 1px,transparent 1px),linear-gradient(90deg,#dce2e7 1px,transparent 1px);background-size:24px 24px;border:1px solid #dce2e7}\n@media print{.yja-board{display:none!important}}\n/* (변경) 16-inch FHD: two-column main controls, compact but 44px targets. */\n.yja-ui:not([data-dock=bottom]) .yja-group{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}\n.yja-ui:not([data-dock=bottom]) .yja-group button{min-width:44px}\n.yja-ui:not([data-dock=bottom]) .yja-group .yja-swatches,.yja-ui:not([data-dock=bottom]) .yja-group .yja-widths{grid-column:1/-1}\n.yja-ui:not([data-dock=bottom]) .yja-more{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}\n.yja-ui:not([data-dock=bottom]) .yja-more>label,.yja-ui:not([data-dock=bottom]) .yja-more>input,.yja-ui:not([data-dock=bottom]) .yja-more>select{grid-column:1/-1}\n.yja-ui:not([data-dock=bottom])[data-collapsed=true] .yja-group,.yja-ui:not([data-dock=bottom])[data-collapsed=true] .yja-more{display:none}\n\n/* v04: pen-first settings, help and keyboard navigation. */\n.yja-ui .yja-setting{display:flex;align-items:center;gap:3px;min-height:44px;cursor:pointer}\n.yja-ui .yja-setting input{width:19px;height:19px;flex:none;accent-color:#60a5fa}\n.yja-ui .yja-help{font-size:11px;line-height:1.5;color:#dbe5f2;grid-column:1/-1}\n.yja-ui[data-dock=bottom] .yja-help{flex-basis:100%}\n\n/* v07 — quick preset cards */\n.yja-ui .yja-preset svg{width:36px;height:18px;background:#fff;border-radius:3px;stroke-width:2}.yja-ui .yja-preset small{font-size:10px}.yja-ui .yja-preset-status{grid-column:1/-1;font-size:10px;color:#cbd5e1;overflow-wrap:anywhere}.yja-ui .yja-preset-status[data-warn=true]{color:#fde68a}.yja-ui[data-dock=bottom] .yja-preset-status{flex-basis:100%}.yja-ui[data-dock=bottom] .yja-presets{max-width:220px}.yja-ui .yja-preset{min-height:44px}\n/* v08 — page management outside ink surface */\n.yja-board-nav{position:relative;z-index:6;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px;background:#eef0f9;border:1px solid #c8c4df;border-radius:10px;margin:16px 0 0;scroll-margin-top:12px;font:14px/1.4 system-ui,sans-serif;color:#26233e;user-select:auto;touch-action:auto}\n.yja-board-nav[hidden]{display:none!important}.yja-board-count{color:#4635b1;white-space:nowrap}.yja-board-nav button,.yja-board-nav select,.yja-board-nav input{font:inherit;box-sizing:border-box;min-height:44px;border:1px solid #a9a5bf;border-radius:7px;padding:6px 10px;background:#fff;color:#26233e;max-width:100%}.yja-board-nav button{cursor:pointer;min-width:44px}.yja-board-nav button:hover:not(:disabled){background:#e2dff7}.yja-board-nav button:disabled{opacity:.45;cursor:default}.yja-board-nav :focus-visible{outline:3px solid #4635b1;outline-offset:2px}.yja-board-nav select,.yja-board-nav input{width:170px}.yja-board-nav button[aria-label='새 판서노트']{background:#4635b1;color:#fff}.yja-board-nav button[aria-label='판서노트 삭제']{color:#a52232}.yja-board-nav+.yja-board{margin-top:8px}\n@media print{.yja-board-nav{display:none!important}}\n\n/* v10 — isolated output preview and print-only snapshot pages. */\n.yja-output-dialog{box-sizing:border-box;width:min(920px,94vw);max-height:90dvh;border:1px solid #c8c4df;border-radius:14px;padding:20px;background:#f1f2ee;color:#15171c;font:15px/1.5 system-ui,sans-serif;overflow:auto;z-index:2147483002}\n.yja-output-dialog::backdrop{background:#18253599}.yja-output-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px;color:#4635b1;font-size:20px}.yja-output-settings{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.yja-output-settings label{display:grid;gap:4px;font-size:13px;color:#334155}.yja-output-dialog button,.yja-output-dialog select,.yja-output-card a{font:inherit;min-height:44px;box-sizing:border-box;padding:8px 12px;border:1px solid #aaa8bf;border-radius:8px;background:white;color:#26233e;cursor:pointer;max-width:100%}.yja-output-settings button{background:#4635b1;color:white}.yja-output-dialog button:disabled{opacity:.45;cursor:default}.yja-output-message{padding:10px;background:white;border-left:3px solid #4635b1}.yja-output-message[data-warn=true]{border-color:#a16b00;color:#794c00}.yja-output-previews{display:grid;gap:12px}.yja-output-card{padding:12px;border:1px solid #ddd;border-radius:8px;background:white}.yja-output-card h3{margin:0 0 8px}.yja-output-card img{display:block;max-width:100%;height:auto;margin:0 auto 10px;border:1px solid #ddd}.yja-output-card a{display:inline-block;text-decoration:none;color:#4635b1}.yja-print-root{display:none}\n@media print{body:has(>.yja-print-root:not(:empty))>*:not(.yja-print-root){display:none!important}body:has(>.yja-print-root:not(:empty)){margin:0!important;padding:0!important;background:white!important}.yja-print-root:not(:empty){display:block!important;color:#15171c;font:12px/1.3 system-ui,sans-serif;print-color-adjust:exact;-webkit-print-color-adjust:exact}.yja-print-sheet{display:block;break-after:page;break-inside:avoid;margin:0;padding:0}.yja-print-sheet:last-child{break-after:auto}.yja-print-sheet h2{margin:0 0 3mm;font:700 12pt/1.25 system-ui,sans-serif;overflow-wrap:anywhere}.yja-print-sheet img{display:block;margin:0 auto;max-width:none!important;border:0}}\n\n/* v12: recovery UI independent of folded toolbar; larger touch targets and clear status. */\n.yja-ui .yja-recovery{display:grid;gap:4px;padding:4px;border:1px solid #d9a441;border-radius:8px;background:#352a18;color:#fff1c8}.yja-recovery-text{font-size:12px;line-height:1.4;overflow-wrap:anywhere}.yja-ui .yja-recovery button{min-height:44px;width:100%}.yja-ui[data-dock=bottom] .yja-recovery{display:flex;align-items:center;flex-wrap:wrap;max-width:100%}.yja-ui[data-dock=bottom] .yja-recovery button{width:auto}.yja-ui[data-dock=bottom] .yja-recovery-text{max-width:160px}.yja-ui[data-dock=bottom][data-collapsed=true]{max-height:50dvh}.yja-ui .yja-widths button:focus-visible{outline-offset:-3px}\n\n/* v13 — compact grouped toolbar; scoped to engine only. */\n.yja-ui{padding:8px;gap:6px;border-radius:12px;overscroll-behavior:contain;scrollbar-gutter:stable}\n.yja-ui:not([data-dock=bottom]){width:168px}\n.yja-ui .yja-topbar{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;position:sticky;top:0;background:#182535;z-index:2;padding-bottom:5px;border-bottom:1px solid #526479}\n.yja-ui .yja-topbar button{min-width:44px;min-height:44px}\n.yja-ui .yja-topbar button[aria-label=\"간소화\"]{grid-column:1/-1;display:flex;justify-content:center;gap:6px;min-height:44px}\n.yja-ui .yja-mode-readout{grid-column:1/-1;font-size:12px;text-align:center;font-weight:650;padding:5px 2px;border:1px solid #526479;border-radius:6px;color:#eaf0f8;background:#26374a;overflow-wrap:anywhere}\n.yja-ui .yja-mode-readout[data-active=true]{background:#e8e3fb;color:#38258e;border-color:#b6a8ea}\n.yja-ui:not([data-dock=bottom]) .yja-style-group .yja-swatches{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}\n.yja-ui:not([data-dock=bottom]) .yja-style-group .yja-swatches button{min-width:0;width:100%;min-height:44px}\n.yja-ui:not([data-dock=bottom]) .yja-widths{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}\n.yja-ui:not([data-dock=bottom]) .yja-widths button{min-width:0;min-height:44px}\n.yja-ui[data-compact=true] .yja-style-group{display:none}\n.yja-ui[data-collapsed=true] .yja-topbar button[aria-label=\"간소화\"],.yja-ui[data-collapsed=true] .yja-mode-readout{display:none}\n.yja-ui[data-collapsed=true] .yja-topbar{grid-template-columns:1fr;border:0;padding:0}\n.yja-ui[data-collapsed=true]:not([data-dock=bottom]){width:86px}\n.yja-ui[data-dock=bottom]{max-height:44dvh;overflow:auto;justify-content:start;align-content:start;gap:8px}\n.yja-ui[data-dock=bottom] .yja-topbar{flex-basis:100%;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;top:0}\n.yja-ui[data-dock=bottom] .yja-topbar button[aria-label=\"간소화\"]{flex:none}\n.yja-ui[data-dock=bottom] .yja-mode-readout{flex:1;min-width:90px}\n.yja-ui[data-dock=bottom][data-collapsed=true] .yja-topbar{flex-basis:auto}\n.yja-ui[data-dock=bottom][data-collapsed=true]{max-height:50dvh}\n.yja-ui[data-dock=bottom] .yja-group{max-width:100%}\n.yja-ui[data-dock=bottom] .yja-swatches button{width:44px}\n.yja-ui[data-dock=bottom] .yja-more{max-width:100%;flex-basis:100%}\n@media(max-width:650px){.yja-ui:not([data-dock=bottom]){width:168px}.yja-ui[data-collapsed=true]:not([data-dock=bottom]){width:86px}}\n\n.yja-ui:not([data-dock=bottom]) .yja-history-group,.yja-ui:not([data-dock=bottom]) .yja-action-group{grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}\n.yja-ui:not([data-dock=bottom]) .yja-history-group button,.yja-ui:not([data-dock=bottom]) .yja-action-group button{min-width:0}\n\n/* v17: loading contract and scoped resistance to generic host theme rules. */\n.yja-ui{--yja-css-contract:1;letter-spacing:normal;text-transform:none;text-align:start}\n.yja-ui button,.yja-diagnostic button,.yja-board-nav button,.yja-output-dialog button{margin:0;letter-spacing:normal;text-transform:none;max-width:100%;float:none}\n.yja-ui button svg{max-width:none;max-height:none;margin:0;vertical-align:middle;flex:none}\n.yja-host > .yja-layer{max-width:none;max-height:none;margin:0;padding:0;border:0;aspect-ratio:auto;float:none}\n/* v19: server controls outside the annotated document, available in authenticated frame only. */\n.yja-sync-panel{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:10px 16px;background:#eDEAFA;color:#15171c;border-bottom:1px solid #c8c2e5;font:14px/1.4 system-ui,sans-serif}\n.yja-sync-panel button{font:inherit;color:#fff;background:#4635B1;border:1px solid #4635B1;border-radius:5px;min-height:44px;padding:6px 12px;cursor:pointer}\n.yja-sync-panel button:disabled{opacity:.55;cursor:default}.yja-sync-panel button:focus-visible{outline:3px solid #b17b00;outline-offset:2px}\n@media print{.yja-sync-panel{display:none}}\n\n/* v21: opt-in document layer; always transparent to controls, input captured separately. */\nbody > .yja-page-layer{position:absolute;inset:auto;left:0;top:0;z-index:2147482990;pointer-events:none!important;overflow:hidden;max-width:none;max-height:none;margin:0;padding:0;border:0;aspect-ratio:auto;float:none}\nbody.yja-page-drawing:not(.yja-page-pen-only){user-select:none}body.yja-page-drawing{touch-action:none}\n.yja-ui .yja-scope-group button{grid-column:1/-1;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px}\n\n/* v22: quick shape controls remain available in compact mode. */\n.yja-ui .yja-shape-group{border-top:1px solid #526479;padding-top:5px}\n.yja-ui .yja-shape-group button[aria-label=\"자동 도형\"][aria-pressed=true]{background:#e8e3fb;color:#38258e;border-color:#a99ae5}\n";
function loadCore() {
/* v16 — optional declarative adapter. Load before annotation.js. No network or eval. */
(() => {
    'use strict';
    function configure() {
        const configs = document.querySelectorAll('script[type="application/json"][data-yja-config]');
        if (!configs.length) return; // explicit data attributes remain supported
        try {
            if (configs.length !== 1 || document.querySelector('[data-yja-content]'))
                throw Error('choose exactly one configuration method');
            const c = JSON.parse(configs[0].textContent);
            const validId = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
            if (!c || ![c.course, c.chapter, c.revision].every(validId) ||
                typeof c.host !== 'string' || !c.host || typeof c.anchors !== 'string' || !c.anchors)
                throw Error('course/chapter/revision and selectors required');
            const hosts = document.querySelectorAll(c.host);
            if (hosts.length !== 1 || !hosts[0].matches('main,article,div')) throw Error('exactly one content container required');
            const host = hosts[0], sections = [...host.querySelectorAll(c.anchors)];
            if (document.querySelector('[data-yja-anchor]')) throw Error('pre-existing anchor attributes');
            const ids = new Set(), idCounts = new Map();
            document.querySelectorAll('[id]').forEach(e=>idCounts.set(e.id,(idCounts.get(e.id)||0)+1));
            if (!sections.length || sections.some(e => {
                if (!validId(e.id) || (e.id.startsWith('__yja_board__')||e.id==='__yja_page__') || ids.has(e.id) || idCounts.get(e.id)!==1 || sections.some(other=>other!==e&&e.contains(other))) return true;
                ids.add(e.id); return false;
            })) throw Error('anchors require unique stable IDs and cannot nest');
            // v31: external integration never annotates the original host DOM.
            // The engine consumes this validated reference on the integration script only.
            if(c.external===true){
                if(c.pageInk!==true)throw Error('external mode requires pageInk=true');
                configs[0].yjaExternalConfig=Object.freeze({host,sections:Object.freeze(sections),course:c.course,chapter:c.chapter,revision:c.revision});
                return;
            }
            // Validate everything before changing the host DOM.
            host.setAttribute('data-yja-content','');
            Object.assign(host.dataset,{yjaCourse:c.course,yjaChapter:c.chapter,yjaRevision:c.revision});
            if(c.pageInk===true)host.dataset.yjaPageInk='true';
            sections.forEach(e=>{e.dataset.yjaAnchor=e.id;});
        } catch (err) { document.documentElement.dataset.yjaConfigError='true'; console.warn('YJA config: '+err.message); }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',configure,{once:true});
    else configure();
})();
/* YJ Annotation Engine v31 — no dependencies, no network requests. */
(() => {
    'use strict';
    const NS = 'http://www.w3.org/2000/svg', SCHEMA = 1, LIMIT = 4000, POINT_LIMIT = 10000, TOTAL_POINTS = 150000;
    const icons = { select: 'M5 3l14 10-7 1-3 7z', pen: 'M4 20l4-1L20 7l-4-4L4 15z M13 6l4 4', highlight: 'M4 16l4 4 12-12-4-4z M3 21h10', eraser: 'M3 13l10-10 8 8-10 10H7z M8 8l8 8', line: 'M4 20L20 4', arrow: 'M4 20L20 4 M10 4h10v10', rect: 'M4 5h16v14H4z', circle: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18', undo: 'M8 4L3 9l5 5 M3 9h10a7 7 0 0 1 0 14', redo: 'M16 4l5 5-5 5 M21 9H11a7 7 0 0 0 0 14', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6', save: 'M4 3h13l3 3v15H4z M8 3v7h8V3 M8 21v-7h8v7', more: 'M5 12h1m5 0h1m5 0h1', close: 'M5 5l14 14 M19 5L5 19', menu: 'M4 6h16 M4 12h16 M4 18h16', trash: 'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7', export: 'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5', import: 'M12 15V3 M7 8l5-5 5 5 M4 16v5h16v-5' };
    const colors = ['#25262b', '#c93649', '#2364b5', '#23734e', '#d69e16', '#7849b0', '#ffffff', '#d76b27',
        '#8a5a2b', '#0f8a8a', '#6b7280', '#b0287a',   // v49: 기본 4색 추가(갈색·청록·회색·자홍)
        '#f29fb5', '#8fc1ec', '#92d3b0', '#c7a8ec',   // v48: 파스텔(분홍·하늘·민트·라벤더)
        '#ffff33', '#39ff14', '#ff3cac', '#00e5ff'];  // v49: 형광(노랑·초록·분홍·하늘)
    const colorTone=c=>{const i=colors.indexOf(c);return i>=16?'neon':i>=12?'pastel':'base';};
    const validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
    const validOpacity=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0.1&&v<=1;
    const defaultOpacity=t=>t==='highlight'?0.3:1;
    // (추가) 4개 슬롯의 설정은 판서 데이터와 분리한다.
    const slotTypes=['pen','pen','pen','highlight'];
    function defaultPresets(){return {schema:1,slots:[{color:colors[0],width:2},{color:colors[1],width:3},{color:colors[2],width:4},{color:colors[4],width:8}],pen:1,highlight:3,shape:{color:colors[1],width:3}};}
    function validatePresets(v){
        const style=x=>{if(!x||!validColor(x.color)||(x.opacity!==undefined&&!validOpacity(x.opacity))||!Number.isInteger(x.width)||x.width<1||x.width>20)throw Error('프리셋 색/굵기 오류');return {color:x.color.toLowerCase(),width:x.width,...(x.opacity===undefined?{}:{opacity:x.opacity})};};
        if(!v||v.schema!==1||!Array.isArray(v.slots)||v.slots.length!==4||!Number.isInteger(v.pen)||v.pen<0||v.pen>2||v.highlight!==3)throw Error('프리셋 구조 오류');
        return {schema:1,slots:v.slots.map(style),pen:v.pen,highlight:3,shape:style(v.shape)};
    }
    // v08: stable page IDs, independent of names and order.
    const BOARD_FIRST='__yja_board__', BOARD_LIMIT=20;
    const isBoardId=id=>typeof id==='string'&&(id===BOARD_FIRST||/^__yja_board__:[a-zA-Z0-9-]{1,80}$/.test(id));
    const defaultBoards=()=>[{id:BOARD_FIRST,name:'판서노트 1'}];
    // v60: 부분판서 — 교재 사이에 끼우는 빈칸. 판서노트처럼 엔진이 관리하는 예약 앵커.
    const GAP_LIMIT=30, GAP_DEFAULT=260;
    // v61: 나스 저장 설정(강사 화면에만 나스가 넣어 줌)
    function readInkConfig(){try{const e=document.getElementById('yj-ink-config');if(!e)return null;const c=JSON.parse(e.textContent);return c&&typeof c.ajax==='string'&&/^https?:\/\//.test(c.ajax)&&new URL(c.ajax).origin===location.origin&&typeof c.nonce==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(c.course||'')?c:null;}catch{return null;}}
    const isGapId=id=>typeof id==='string'&&/^__yja_gap__:[a-zA-Z0-9-]{1,80}$/.test(id);
    function validateBoards(value,active){
        const list=value===undefined?defaultBoards():value;
        if(!Array.isArray(list)||!list.length||list.length>BOARD_LIMIT)throw Error('판서노트 목록 오류');
        const seen=new Set();const boards=list.map(b=>{if(!b||!isBoardId(b.id)||seen.has(b.id)||typeof b.name!=='string'||!b.name.trim()||b.name.length>60||/[\x00-\x1f\x7f]/.test(b.name))throw Error('판서노트 ID/이름 오류');seen.add(b.id);return {id:b.id,name:b.name.replace(/^\uBC31\uC9C0 (\d+)$/,'판서노트 $1')};});
        if(active!==undefined&&!seen.has(active))throw Error('활성 판서노트 오류');
        return {boards,activeBoard:active??boards[0].id};
    }
    const drawTools = ['pen', 'highlight', 'line', 'arrow', 'rect', 'circle', 'text', 'image', 'arrow2', 'diamond', 'elbow', 'wire', 'sym'];
    // v66: 펜 모양 도형(펜 설정의 색·굵기를 씀), 선처럼 끄는 것, 상자처럼 끄는 것, 꺾어 잇는 것
    const SHAPE_TOOLS=['line','arrow','rect','circle','arrow2','diamond','elbow','wire','sym'],LINE_LIKE=['line','arrow','arrow2','elbow','wire'],BOX_LIKE=['rect','circle','diamond'],WIRES=['elbow','wire'];
    // v50: 붙여넣은 그림은 data URL(png·jpeg·webp)로 판서 안에 저장한다.
    const IMAGE_SRC_MAX = 1500000, validImageSrc = v => typeof v === 'string' && v.length <= IMAGE_SRC_MAX && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(v);
    const validText=t=>typeof t==='string'&&t.trim().length>0&&t.length<=500&&t.split('\n').length<=8&&!/[\x00-\x09\x0b-\x1f\x7f]/.test(t);
    const svg = (tag, attrs = {}) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs))
        e.setAttribute(k, String(v)); return e; };
    const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls)
        e.className = cls; if (txt)
        e.textContent = txt; return e; };
    // Shared input policy and geometry: also exercised by the Node tests.
    const clamp = x => Math.max(0, Math.min(1, x));
    // v14: bound retained history by unique point objects, not merely snapshot count.
    // Immutable strokes shared by multiple snapshots are charged only once.
    function makeHistory(maxSteps=40,maxPoints=300000){
        const undo=[],redo=[],refs=new Map();let points=0,evicted=0;
        function add(entry){for(const s of entry.strokes){const n=refs.get(s)||0;if(!n)points+=s.points.length;refs.set(s,n+1);}}
        function drop(entry){for(const s of entry.strokes){const n=refs.get(s);if(n===1){refs.delete(s);points-=s.points.length;}else refs.set(s,n-1);}return entry;}
        function clearRedo(){while(redo.length)drop(redo.pop());}
        function trim(){while(undo.length+redo.length>maxSteps||points>maxPoints){const stack=undo.length?undo:redo;drop(stack.shift());evicted++;}}
        function record(...entries){clearRedo();for(const e of entries){undo.push(e);add(e);}trim();}
        function step(forward,current){const from=forward?redo:undo,to=forward?undo:redo;if(!from.length)return null;const next=drop(from.pop());to.push(current);add(current);trim();return next;}
        function clear(){while(undo.length)drop(undo.pop());clearRedo();}
        return {undo,redo,record,step,clear,stats:()=>({points,objects:refs.size,evicted,undo:undo.length,redo:redo.length})};
    }

    function canDraw(type, button, mode, barrelErase=false) {
        // v54: 와콤 펜 옆 버튼 — Windows Ink는 오른쪽(2), 우분투 기본 설정은 가운데(1)로 들어온다.
        //      Windows Ink를 끈 와콤은 마우스로 들어오므로 '펜+마우스'일 때 마우스 오른쪽 끌기도 지우개로 받는다.
        return (type === 'pen' && (button === 0 || button === 5 || (barrelErase && (button === 2 || button === 1)))) ||
            (type === 'mouse' && mode === 'both' && (button === 0 || (barrelErase && button === 2)));
    }
    function samplePressure(type, value, enabled, mock = null, previous = null, ending = false) {
        if (!enabled) return 1;
        if (type === 'mouse') return mock === null ? 1 : clamp(mock);
        if (type !== 'pen') return 1;
        if (ending && value === 0 && previous !== null) return previous;
        return Number.isFinite(value) ? clamp(value) : 1;
    }
    const penWidth = (width, p) => width * (.25 + .75 * clamp(p));
    function segmentDistance(x, y, a, b) {
        const dx=b[0]-a[0], dy=b[1]-a[1], den=dx*dx+dy*dy;
        const t=den ? clamp(((x-a[0])*dx+(y-a[1])*dy)/den) : 0;
        return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);
    }
    function arrowHead(a,b,w) {
        const t=Math.atan2(b[1]-a[1],b[0]-a[0]), l=10+w*2;
        return [[b[0]-l*Math.cos(t-.5),b[1]-l*Math.sin(t-.5)],b,
            [b[0]-l*Math.cos(t+.5),b[1]-l*Math.sin(t+.5)]];
    }
    // v27: use the same tapered trapezoids and round caps as inkPath.
    // An eraser travels a continuous segment, not a finite set of sampled dots.
    function segmentGap(a,b,c,d) {
        if(segmentsCross(a,b,c,d))return 0;
        return Math.min(segmentDistance(a[0],a[1],c,d),segmentDistance(b[0],b[1],c,d),
            segmentDistance(c[0],c[1],a,b),segmentDistance(d[0],d[1],a,b));
    }
    function sweptHit(tool,pts,width,from,to,tolerance=7){
        if(!pts.length)return false;
        const path=outline(tool,pts,width),pen=tool==='pen';
        if((tool==='text'||tool==='image'||tool==='sym')&&(inPolygon(from,path)||inPolygon(to,path)))return true;
        const radius=p=>pen?penWidth(width,Number.isFinite(p[2])?p[2]:1)/2:(tool==='highlight'?width+10:width)/2;
        const q={l:Math.min(from[0],to[0]),r:Math.max(from[0],to[0]),t:Math.min(from[1],to[1]),b:Math.max(from[1],to[1])};
        const overlaps=(a,b,pad)=>Math.min(a[0],b[0])-pad<=q.r&&Math.max(a[0],b[0])+pad>=q.l&&Math.min(a[1],b[1])-pad<=q.b&&Math.max(a[1],b[1])+pad>=q.t;
        for(let i=0;i<path.length;i++){
            const b=path[i],rb=radius(b),a=path[i-1]||b,ra=radius(a);
            if(!overlaps(a,b,Math.max(ra,rb)+tolerance))continue;
            if(segmentDistance(b[0],b[1],from,to)<=rb+tolerance)return true;
            if(!i)continue;
            if(segmentDistance(a[0],a[1],from,to)<=ra+tolerance)return true;
            if(!pen||ra===rb){if(segmentGap(from,to,a,b)<=ra+tolerance)return true;continue;}
            const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(!len)continue;
            const nx=-dy/len,ny=dx/len;
            const poly=[[a[0]-nx*ra,a[1]-ny*ra],[b[0]-nx*rb,b[1]-ny*rb],
                [b[0]+nx*rb,b[1]+ny*rb],[a[0]+nx*ra,a[1]+ny*ra]];
            if(inPolygon(from,poly)||inPolygon(to,poly))return true;
            for(let j=0;j<4;j++)if(segmentGap(from,to,poly[j],poly[(j+1)%4])<=tolerance)return true;
        }return false;
    }
    function strokeHit(tool,pts,width,x,y,tolerance=7){return sweptHit(tool,pts,width,[x,y],[x,y],tolerance);}
    // Preserve the final dispatched coordinate when a browser's coalesced list omits it.
    // Ignore malformed or unrelated samples; use the parent event as a safe fallback.
    function inputSamples(e){
        let samples=[];try{samples=Array.from(e.getCoalescedEvents?.()||[]);}catch{}
        samples=samples.filter(q=>q.pointerId===e.pointerId&&q.pointerType===e.pointerType&&Number.isFinite(q.clientX)&&Number.isFinite(q.clientY));
        const last=samples.at(-1);
        if(Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&(!last||last.clientX!==e.clientX||last.clientY!==e.clientY||last.pressure!==e.pressure))samples.push(e);
        return samples;
    }
    // (추가) 국소 평활화: 첫점/끝점과 실제 필압 보존.
    function smoothPoints(pts) {
        return pts.map((p,i)=>i===0||i===pts.length-1?p:[
            (pts[i-1][0]+2*p[0]+pts[i+1][0])/4,
            (pts[i-1][1]+2*p[1]+pts[i+1][1])/4,p[2]]);
    }
    // Single SVG path for a variable-width stroke; no DOM node per sample.
    function inkPath(pts,w) {
        let d=''; const f=n=>Number(n.toFixed(2));
        const circle=(p,r)=>`M${f(p[0]+r)} ${f(p[1])}a${f(r)} ${f(r)} 0 1 1 ${f(-2*r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(2*r)} 0Z`;
        pts.forEach((p,i)=>{
            const r=penWidth(w,p[2])/2; d+=circle(p,r);
            if(!i) return;
            const a=pts[i-1], ar=penWidth(w,a[2])/2, dx=p[0]-a[0],dy=p[1]-a[1],len=Math.hypot(dx,dy);
            if(!len) return;
            const nx=-dy/len,ny=dx/len;
            const q=[[a[0]-nx*ar,a[1]-ny*ar],[p[0]-nx*r,p[1]-ny*r],[p[0]+nx*r,p[1]+ny*r],[a[0]+nx*ar,a[1]+ny*ar]];
            d+='M'+q.map(v=>v.map(f).join(' ')).join('L')+'Z';
        }); return d;
    }
    // (추가) 불변 원본에서 매번 계산: 이동/크기 변경은 절 경계에서 제한.
    function pointBounds(points) {
        let l=1,t=1,r=0,b=0; for(const p of points){l=Math.min(l,p[0]);t=Math.min(t,p[1]);r=Math.max(r,p[0]);b=Math.max(b,p[1]);}
        return {l,t,r,b};
    }
    function translatePoints(points,dx,dy) {
        const b=pointBounds(points); dx=Math.max(-b.l,Math.min(1-b.r,dx));dy=Math.max(-b.t,Math.min(1-b.b,dy));
        return points.map(p=>[clamp(p[0]+dx),clamp(p[1]+dy),p[2]]);
    }
    function scalePoints(points,pivot,k) {
        let max=8; for(const p of points)for(let i=0;i<2;i++){
            const d=p[i]-pivot[i];if(d>0)max=Math.min(max,(1-pivot[i])/d);else if(d<0)max=Math.min(max,-pivot[i]/d);
        }
        k=Math.min(max,Math.max(.15,k));
        return points.map(p=>[clamp(pivot[0]+(p[0]-pivot[0])*k),clamp(pivot[1]+(p[1]-pivot[1])*k),p[2]]);
    }
    // v67: RTL 회로 부품 — KiCad·Logisim 분류(게이트·선택기·연산·기억·포트·FSM). 기호 좌표 10 = 격자 한 칸이고 핀은 모두 격자 위에 있다.
    //      판서 항목은 tool:'sym', kind, 두 점(회전을 반영한 상자), rot(0~3, 시계 방향 90° 단위), flip(좌우 반전). 상자에 맞춰 그리고 선 굵기는 그대로.
    const SYM_CATS=[['gate','게이트'],['plex','선택기'],['arith','연산'],['mem','기억'],['io','포트'],['fsm','FSM']];
    const SYMBOLS={};
    function defSym(kind,cat,short,name,o){SYMBOLS[kind]={cat,short,name,...o};}
    // 상자형 부품: 왼쪽·오른쪽·위·아래 핀 이름 목록으로 만든다. CLK는 삼각 표시, 제목은 몸체 위쪽 가운데.
    // v69: 줄 수를 늘릴 수 있는 핀은 [이름, 묶음, 낱개 머리글자] — 묶음 a(주소)·d(데이터). 1줄이면 이름 그대로(버스처럼 한 줄),
    //      n줄이면 A0…A(n−1)처럼 낱개 핀으로 그리고 상자가 그만큼 길어진다. 핀마다 id(원래 이름:비트)가 있어 줄 수가 바뀌어도 배선이 같은 핀을 따라간다.
    function blockSym(o){
        const keys=new Set();for(const a of [o.l,o.r,o.t,o.b])for(const e of a||[])if(Array.isArray(e))keys.add(e[1]);
        const geo=n=>{
            const ex=a=>(a||[]).flatMap(e=>{if(!Array.isArray(e))return [[e,e+':0']];const [lab,g,pre]=e,k=n?.[g]||1;return k===1?[[lab,lab+':0']]:[...Array(k)].map((_,i)=>[pre+i,lab+':'+i]);});
            const l=ex(o.l),r=ex(o.r),t=ex(o.t),b=ex(o.b),len=a=>Math.max(0,...a.map(q=>q[0].length));
            let bw=Math.max(60,20*(Math.max(t.length,b.length)+1),Math.ceil(((len(l)+len(r))*5.6+16)/20)*20,Math.ceil((o.title.length*7+12)/20)*20);
            const bh=20*(Math.max(l.length,r.length)+1),x0=l.length?10:0,y0=t.length?10:0,W=x0+bw+(r.length?10:0),H=y0+bh+(b.length?10:0);
            let d=`M${x0} ${y0}H${x0+bw}V${y0+bh}H${x0}Z`;const pins=[],txt=[];
            l.forEach(([nm,id],i)=>{const y=y0+20*(i+1);d+=`M0 ${y}H${x0}`;pins.push([0,y,'l',id]);if(nm==='CLK')d+=`M${x0} ${y-6}L${x0+8} ${y}L${x0} ${y+6}`;else txt.push([nm,x0+3,y+3.5,'start',9]);});
            r.forEach(([nm,id],i)=>{const y=y0+20*(i+1);d+=`M${x0+bw} ${y}H${W}`;pins.push([W,y,'r',id]);txt.push([nm,x0+bw-3,y+3.5,'end',9]);});
            t.forEach(([nm,id],i)=>{const x=x0+20*(i+1);d+=`M${x} 0V${y0}`;pins.push([x,0,'t',id]);txt.push([nm,x,y0+11,'middle',9]);});
            b.forEach(([nm,id],i)=>{const x=x0+20*(i+1);d+=`M${x} ${y0+bh}V${H}`;pins.push([x,H,'b',id]);if(nm==='CLK')d+=`M${x-6} ${y0+bh}L${x} ${y0+bh-8}L${x+6} ${y0+bh}`;else txt.push([nm,x,y0+bh-3,'middle',9]);});
            txt.push([o.title,x0+bw/2,y0+13,'middle',11]);
            return {W,H,d,pins,txt};
        };
        const S=geo(null);if(keys.size){S.groups=Object.fromEntries([...keys].map(k=>[k,16]));S.make=geo;}return S;
    }
    // 선택기(MUX·DEMUX): N입력(N출력) 사다리꼴. 선택선은 1줄(버스처럼) 또는 낱개 s줄(S0…, 최대 log2 N). 낱개면 몸체가 그만큼 넓어진다.
    function plexSym(N,demux){
        const geo=n=>{
            const s=n?.s||1,bw=s>1?20*s:20,Hb=20*(N+1),H=Hb+10,W=bw+20,xr=10+bw,mid=Hb/2,io=[...Array(N)].map((_,i)=>20*(i+1)),pins=[];let d,txt;
            if(!demux){d=io.map(y=>`M0 ${y}H10`).join('')+`M10 0L${xr} 10V${Hb-10}L10 ${Hb}ZM${xr} ${mid}H${W}`;io.forEach((y,i)=>pins.push([0,y,'l','I:'+i]));pins.push([W,mid,'r','Y:0']);txt=io.map((y,i)=>[String(i),13,y+3.5,'start',9]);}
            else{d=`M0 ${mid}H10M10 10L${xr} 0V${Hb}L10 ${Hb-10}Z`+io.map(y=>`M${xr} ${y}H${W}`).join('');pins.push([0,mid,'l','I:0']);io.forEach((y,i)=>pins.push([W,y,'r','Y:'+i]));txt=io.map((y,i)=>[String(i),xr-3,y+3.5,'end',9]);}
            for(let j=0;j<s;j++){const x=20+20*j,ye=demux?Hb-10+(x-10)/bw*10:Hb-(x-10)/bw*10;d+=`M${x} ${ye}V${H}`;pins.push([x,H,'b','S:'+j]);if(s>1)txt.push(['S'+j,x,ye-3,'middle',8]);}
            return {W,H,d,pins,txt};
        };
        const S=geo(null),smax=Math.log2(N);if(smax>1){S.groups={s:smax};S.make=geo;}return S;
    }
    {
        const G2=[[0,10,'l'],[0,30,'l'],[70,20,'r']],G1=[[0,20,'l'],[70,20,'r']],G3=[[0,10,'l'],[0,30,'l'],[0,50,'l'],[90,30,'r']];
        const AND2='M0 10H10M0 30H10M10 0H35A20 20 0 0 1 35 40H10Z',OR2='M0 10H11M0 30H11M7 0Q30 0 55 20Q30 40 7 40Q17 20 7 0Z',XOR2='M0 10H7M0 30H7M3 0Q13 20 3 40M10 0Q33 0 58 20Q33 40 10 40Q20 20 10 0Z';
        const AND3='M0 10H10M0 30H10M0 50H10M10 0H40A30 30 0 0 1 40 60H10Z',OR3='M0 10H10M0 30H13M0 50H10M7 0Q40 0 70 30Q40 60 7 60Q19 30 7 0Z';
        defSym('and','gate','AND','AND',{W:70,H:40,d:AND2+'M55 20H70',pins:G2});
        defSym('or','gate','OR','OR',{W:70,H:40,d:OR2+'M55 20H70',pins:G2});
        defSym('not','gate','NOT','NOT',{W:70,H:40,d:'M0 20H10M10 4L48 20L10 36ZM56 20H70',bub:[[52,20]],pins:G1});
        defSym('nand','gate','NAND','NAND',{W:70,H:40,d:AND2+'M63 20H70',bub:[[59,20]],pins:G2});
        defSym('nor','gate','NOR','NOR',{W:70,H:40,d:OR2+'M63 20H70',bub:[[59,20]],pins:G2});
        defSym('xor','gate','XOR','XOR',{W:70,H:40,d:XOR2+'M58 20H70',pins:G2});
        defSym('xnor','gate','XNOR','XNOR',{W:70,H:40,d:XOR2+'M66 20H70',bub:[[62,20]],pins:G2});
        defSym('buf','gate','버퍼','버퍼',{W:70,H:40,d:'M0 20H10M10 2L55 20L10 38ZM55 20H70',pins:G1});
        defSym('and3','gate','AND3','3입력 AND',{W:90,H:60,d:AND3+'M70 30H90',pins:G3});
        defSym('or3','gate','OR3','3입력 OR',{W:90,H:60,d:OR3+'M70 30H90',pins:G3});
        defSym('nand3','gate','NAND3','3입력 NAND',{W:90,H:60,d:AND3+'M78 30H90',bub:[[74,30]],pins:G3});
        defSym('nor3','gate','NOR3','3입력 NOR',{W:90,H:60,d:OR3+'M78 30H90',bub:[[74,30]],pins:G3});
        defSym('tbuf','gate','3상','3상 버퍼',{W:70,H:40,d:'M0 20H10M10 2L55 20L10 38ZM55 20H70M30 0V10',pins:[[0,20,'l'],[30,0,'t'],[70,20,'r']]});
        defSym('tinv','gate','3상NOT','3상 인버터',{W:70,H:40,d:'M0 20H10M10 4L48 20L10 36ZM56 20H70M30 0V12',bub:[[52,20]],pins:[[0,20,'l'],[30,0,'t'],[70,20,'r']]});
        const num=(n,x,y0,anchor)=>[...Array(n)].map((_,i)=>[String(i),x,y0+20*i,anchor,9]);
        defSym('mux2','plex','MUX2','MUX 2:1',plexSym(2));
        defSym('mux4','plex','MUX4','MUX 4:1',plexSym(4));
        defSym('mux8','plex','MUX8','MUX 8:1',plexSym(8));
        defSym('mux16','plex','MUX16','MUX 16:1',plexSym(16));
        defSym('demux2','plex','DEMUX2','DEMUX 1:2',plexSym(2,true));
        defSym('demux4','plex','DEMUX4','DEMUX 1:4',plexSym(4,true));
        defSym('dec2','plex','DEC2:4','디코더 2:4',blockSym({l:['A0','A1','EN'],r:['Y0','Y1','Y2','Y3'],title:'DEC'}));
        defSym('dec3','plex','DEC3:8','디코더 3:8',blockSym({l:['A0','A1','A2','EN'],r:['Y0','Y1','Y2','Y3','Y4','Y5','Y6','Y7'],title:'DEC'}));
        defSym('enc4','plex','ENC4:2','우선순위 인코더 4:2',blockSym({l:['D0','D1','D2','D3'],r:['Y0','Y1','V'],title:'ENC'}));
        const circ='M8 20A12 12 0 1 0 32 20A12 12 0 1 0 8 20Z';
        defSym('add','arith','+','가산기(+)',{W:40,H:40,d:'M0 20H8'+circ+'M20 32V40M32 20H40',txt:[['+',20,25.5,'middle',15]],pins:[[0,20,'l'],[20,40,'b'],[40,20,'r']]});
        defSym('sub','arith','−','감산기(−)',{W:40,H:40,d:'M0 20H8'+circ+'M20 32V40M32 20H40',txt:[['−',20,25.5,'middle',15]],pins:[[0,20,'l'],[20,40,'b'],[40,20,'r']]});
        defSym('mul','arith','×','곱셈기(×)',{W:40,H:40,d:'M0 20H8'+circ+'M20 32V40M32 20H40',txt:[['×',20,25,'middle',15]],pins:[[0,20,'l'],[20,40,'b'],[40,20,'r']]});
        defSym('inc','arith','+1','증가기(+1)',{W:40,H:40,d:'M0 20H8'+circ+'M32 20H40',txt:[['+1',20,24,'middle',11]],pins:[[0,20,'l'],[40,20,'r']]});
        defSym('ha','arith','HA','반가산기',blockSym({l:['A','B'],r:['S','C'],title:'HA'}));
        defSym('fa','arith','FA','전가산기',blockSym({l:['A','B','Cin'],r:['S','Cout'],title:'FA'}));
        defSym('alu','arith','ALU','ALU',{W:60,H:110,d:'M0 20H10M0 80H10M10 0L50 20V80L10 100V60L20 50L10 40ZM50 50H60M30 90V110',txt:[['ALU',33,54,'middle',11],['A',13,23.5,'start',8],['B',13,83.5,'start',8]],pins:[[0,20,'l'],[0,80,'l'],[60,50,'r'],[30,110,'b']]});
        defSym('cmp','arith','비교','비교기',blockSym({l:['A','B'],r:['A<B','A=B','A>B'],title:'CMP'}));
        defSym('shl','arith','<<','왼쪽 시프트',blockSym({l:['A','N'],r:['Y'],title:'<<'}));
        defSym('shr','arith','>>','오른쪽 시프트',blockSym({l:['A','N'],r:['Y'],title:'>>'}));
        const FF=h=>`M10 0H50V${h}H10Z`,CK=y=>`M10 ${y-6}L18 ${y}L10 ${y+6}`;
        defSym('dff','mem','D-FF','D 플립플롭',{W:60,H:60,d:'M0 20H10M0 40H10'+FF(60)+CK(40)+'M50 20H60',txt:[['D',13,24,'start',10],['Q',47,24,'end',10]],pins:[[0,20,'l'],[0,40,'l'],[60,20,'r']]});
        defSym('dffr','mem','DFF·R','D 플립플롭(리셋)',{W:60,H:70,d:'M0 20H10M0 40H10'+FF(60)+CK(40)+'M50 20H60M30 60V70',txt:[['D',13,24,'start',10],['Q',47,24,'end',10],['R',30,57,'middle',8]],pins:[[0,20,'l'],[0,40,'l'],[60,20,'r'],[30,70,'b']]});
        defSym('dffe','mem','DFF·EN','D 플립플롭(EN·리셋)',{W:60,H:90,d:'M0 20H10M0 40H10M0 60H10'+FF(80)+CK(60)+'M50 20H60M30 80V90',txt:[['D',13,24,'start',10],['EN',13,44,'start',9],['Q',47,24,'end',10],['R',30,77,'middle',8]],pins:[[0,20,'l'],[0,40,'l'],[0,60,'l'],[60,20,'r'],[30,90,'b']]});
        defSym('tff','mem','T-FF','T 플립플롭',{W:60,H:60,d:'M0 20H10M0 40H10'+FF(60)+CK(40)+'M50 20H60',txt:[['T',13,24,'start',10],['Q',47,24,'end',10]],pins:[[0,20,'l'],[0,40,'l'],[60,20,'r']]});
        defSym('jkff','mem','JK-FF','JK 플립플롭',{W:60,H:80,d:'M0 20H10M0 40H10M0 60H10'+FF(80)+CK(40)+'M50 20H60M50 60H60',txt:[['J',13,24,'start',10],['K',13,64,'start',10],['Q',47,24,'end',10],['Q̄',47,64,'end',10]],pins:[[0,20,'l'],[0,40,'l'],[0,60,'l'],[60,20,'r'],[60,60,'r']]});
        defSym('srl','mem','SR래치','SR 래치',{W:60,H:60,d:'M0 20H10M0 40H10'+FF(60)+'M50 20H60M50 40H60',txt:[['S',13,24,'start',10],['R',13,44,'start',10],['Q',47,24,'end',10],['Q̄',47,44,'end',10]],pins:[[0,20,'l'],[0,40,'l'],[60,20,'r'],[60,40,'r']]});
        defSym('dlat','mem','D래치','D 래치',{W:60,H:60,d:'M0 20H10M0 40H10'+FF(60)+'M50 20H60',txt:[['D',13,24,'start',10],['EN',13,44,'start',9],['Q',47,24,'end',10]],pins:[[0,20,'l'],[0,40,'l'],[60,20,'r']]});
        defSym('reg','mem','REG','레지스터',blockSym({l:[['D','d','D'],'EN'],r:[['Q','d','Q']],b:['CLK','RST'],title:'REG'}));
        defSym('cnt','mem','카운터','카운터',blockSym({l:['EN','LD',['D','d','D']],r:[['Q','d','Q'],'TC'],b:['CLK','RST'],title:'CNT'}));
        defSym('shreg','mem','시프트','시프트 레지스터',blockSym({l:['SI','EN'],r:[['Q','d','Q'],'SO'],b:['CLK','RST'],title:'SHIFT'}));
        defSym('ram','mem','RAM','RAM',blockSym({l:[['ADDR','a','A'],['DIN','d','D'],'WE'],r:[['DOUT','d','Q']],b:['CLK'],title:'RAM'}));
        defSym('rom','mem','ROM','ROM',blockSym({l:[['ADDR','a','A']],r:[['DATA','d','D']],title:'ROM'}));
        defSym('rf','mem','RF','레지스터 파일',blockSym({l:[['RA1','a','RA1_'],['RA2','a','RA2_'],['WA','a','WA'],['WD','d','WD'],'WE'],r:[['RD1','d','RD1_'],['RD2','d','RD2_']],b:['CLK'],title:'RF'}));
        defSym('fifo','mem','FIFO','FIFO',blockSym({l:[['DIN','d','D'],'WR','RD'],r:[['DOUT','d','Q'],'FULL','EMPTY'],b:['CLK','RST'],title:'FIFO'}));
        defSym('in','io','입력','입력 포트',{W:40,H:20,d:'M0 0H30L40 10L30 20H0Z',pins:[[40,10,'r']]});
        defSym('out','io','출력','출력 포트',{W:40,H:20,d:'M0 10L10 0H40V20H10Z',pins:[[0,10,'l']]});
        defSym('io','io','양방향','양방향 포트',{W:40,H:20,d:'M0 10L10 0H30L40 10L30 20H10Z',pins:[[0,10,'l']]});
        defSym('clk','io','클럭','클럭',{W:40,H:20,d:'M0 0H30V20H0ZM5 15V5H12V15H19V5H26M30 10H40',pins:[[40,10,'r']]});
        defSym('vcc','io','1','1 (전원)',{W:20,H:30,d:'M2 12H18M10 12V30',txt:[['1',10,9,'middle',11]],pins:[[10,30,'b']]});
        defSym('gnd','io','0','0 (접지)',{W:20,H:30,d:'M10 0V14M1 14H19M5 19H15M8 24H12',pins:[[10,0,'t']]});
        defSym('split','io','분기','버스 분기',{W:30,H:80,d:'M10 10H30M10 30H30M10 50H30M10 70H30',thick:'M0 40H10M10 10V70',txt:num(4,27,8,'end'),pins:[[0,40,'l'],[30,10,'r'],[30,30,'r'],[30,50,'r'],[30,70,'r']]});
        defSym('merge','io','합치기','버스 합치기',{W:30,H:80,d:'M0 10H20M0 30H20M0 50H20M0 70H20',thick:'M20 40H30M20 10V70',txt:num(4,3,8,'start'),pins:[[0,10,'l'],[0,30,'l'],[0,50,'l'],[0,70,'l'],[30,40,'r']]});
        defSym('state','fsm','상태','상태',{W:60,H:60,d:'M0 30A30 30 0 1 0 60 30A30 30 0 1 0 0 30Z',pins:[[0,30,'l'],[60,30,'r'],[30,0,'t'],[30,60,'b']]});
        defSym('start','fsm','시작','시작 상태',{W:60,H:60,d:'M0 30A30 30 0 1 0 60 30A30 30 0 1 0 0 30ZM5 30A25 25 0 1 0 55 30A25 25 0 1 0 5 30Z',pins:[[0,30,'l'],[60,30,'r'],[30,0,'t'],[30,60,'b']]});
    }
    const validKind=k=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(SYMBOLS,k);
    // v69: 줄 수 n = {a:주소, d:데이터, s:선택} (2 이상만 저장, 없으면 1줄). 부품 모양은 n마다 한 번 만들어 둔다.
    const LINE_NAMES={a:'주소',d:'데이터',s:'선택'},SYM_CACHE=new Map();
    // v70: 판서 층 맨 뒤에 겹쳐 그리는 것(그리는 중인 획·레이저·선택 틀·올가미·부품 미리보기)
    const OVERLAYS=['data-yja-live','data-yja-laser','data-yja-selection','data-yja-lasso','data-yja-ghost','data-yja-remote'];   // remote: 수강생 화면의 강사 획 미리보기
    function normN(kind,n){const G=SYMBOLS[kind]?.groups;if(!G||!n||typeof n!=='object'||Array.isArray(n))return undefined;const o={};for(const k of Object.keys(G))if(Number.isInteger(n[k])&&n[k]>=2&&n[k]<=G[k])o[k]=n[k];return Object.keys(o).length?o:undefined;}
    const validN=(kind,n)=>n===undefined||(!!n&&typeof n==='object'&&!Array.isArray(n)&&Object.keys(n).length>0&&Object.keys(n).every(k=>{const G=SYMBOLS[kind]?.groups;return !!G&&Object.prototype.hasOwnProperty.call(G,k)&&Number.isInteger(n[k])&&n[k]>=2&&n[k]<=G[k];}));
    function symDef(kind,n){const B=SYMBOLS[kind];n=normN(kind,n);if(!B||!n)return B;const key=kind+JSON.stringify(n);let S=SYM_CACHE.get(key);if(!S){S={...B,...B.make(n)};SYM_CACHE.set(key,S);}return S;}
    // 회전·반전: 기호 좌표(x,y) → 상자 좌표. [a,b,c,d,e,f]: X=a·x+c·y+e, Y=b·x+d·y+f (SVG matrix와 같음)
    function symMatrix(S,box,rot=0,flip=false){
        const odd=rot%2===1,sx=(box.r-box.l)/(odd?S.H:S.W)||1,sy=(box.b-box.t)/(odd?S.W:S.H)||1;
        const m=rot===1?[0,1,-1,0,S.H,0]:rot===2?[-1,0,0,-1,S.W,S.H]:rot===3?[0,-1,1,0,0,S.W]:[1,0,0,1,0,0];
        const fa=flip?-1:1,fe=flip?S.W:0;
        return [m[0]*fa*sx,m[1]*fa*sy,m[2]*sx,m[3]*sy,box.l+(m[0]*fe+m[4])*sx,box.t+(m[1]*fe+m[5])*sy];
    }
    const mapPt=(M,x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]];
    const DIRS={l:[-1,0],r:[1,0],t:[0,-1],b:[0,1]};
    // 상자(px) 안의 핀 위치·방향 [{x,y,dir}]
    function symPins(kind,box,rot=0,flip=false,n){const S=symDef(kind,n);if(!S)return [];const M=symMatrix(S,box,rot,flip);
        return S.pins.map(([x,y,dir,id],i)=>{const [X,Y]=mapPt(M,x,y),v=DIRS[dir],dx=M[0]*v[0]+M[2]*v[1],dy=M[1]*v[0]+M[3]*v[1];
            return {x:X,y:Y,id:id??'#'+i,dir:Math.abs(dx)>=Math.abs(dy)?(dx<0?'l':'r'):(dy<0?'t':'b')};});}
    // 기호 그림(<g>): 상자에 맞춰 늘리되 선 굵기는 그대로(vector-effect). 글자는 회전해도 바로 서게 따로 놓는다. 아이콘은 큰 글자만.
    function symbolArt(kind,box,color,width,icon=false,rot=0,flip=false,n){
        const S=symDef(kind,n),g=svg('g');if(!S)return g;
        const M=symMatrix(S,box,rot,flip),inner=svg('g',{transform:`matrix(${M.map(v=>+v.toFixed(4)).join(' ')})`});
        const line={stroke:color,fill:'none','stroke-width':width,'vector-effect':'non-scaling-stroke','stroke-linecap':'round','stroke-linejoin':'round'};
        inner.append(svg('path',{d:S.d,...line}));
        if(S.thick)inner.append(svg('path',{d:S.thick,...line,'stroke-width':width*2.2}));
        for(const [cx,cy] of S.bub||[])inner.append(svg('circle',{cx,cy,r:4,...line}));
        g.append(inner);
        const sc=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]))||1;
        for(const [t,x,y,anchor,size] of S.txt||[]){
            if(icon&&(size||11)<11)continue;
            const [X,Y]=mapPt(M,x,y),horiz=Math.abs(M[0])>=Math.abs(M[1]),a=!horiz||anchor==='middle'?'middle':(M[0]>0)===(anchor!=='end')?'start':'end';
            const e=svg('text',{x:+X.toFixed(2),y:+Y.toFixed(2),fill:color,stroke:'none','font-family':'system-ui,sans-serif','font-size':+((size||11)*sc).toFixed(2),'font-weight':600,'text-anchor':a});e.textContent=t;g.append(e);
        }
        return g;
    }
    // 자동 화살표·배선: 두 끝점만 저장하고 가로·세로선으로만 꺾어 잇는다(대각선 없음).
    //      route: hvh(가로→세로→가로) · vhv(세로→가로→세로) · hv(ㄱ) · vh(ㄴ). m: 가운데 선 자리(0~1, 기본 0.5).
    //      옮기거나 크기를 바꾸거나 연결된 부품이 움직여도 같은 꺾임 규칙으로 다시 그린다.
    const ROUTES=['auto','hvh','vhv','hv','vh'],PIN_DIRS=['l','r','t','b'],STUB=16;
    // 반환: 꺾인 점 목록. pts.adj = 가운데 선을 옮길 수 있으면 {axis:'x'|'y', lo, hi, seg:[p,q]}
    function routePoints(a,b,route,m=.5,da,db){
        if(!Number.isFinite(m))m=.5;let pts,adj=null;
        const tidy=list=>{const out=list.filter((p,i)=>i===0||Math.abs(p[0]-list[i-1][0])+Math.abs(p[1]-list[i-1][1])>.01);out.adj=adj;return out;};
        if(route==='auto'){
            // v67: 핀에서 STUB만큼 핀 방향으로 나가고(들어오고), 그 사이를 가로·세로로 잇는다. 대상이 뒤쪽이면 위·아래(왼쪽·오른쪽)로 돌아간다.
            const D=d=>DIRS[d]||[0,0],A=da?[a[0]+D(da)[0]*STUB,a[1]+D(da)[1]*STUB]:a,B=db?[b[0]+D(db)[0]*STUB,b[1]+D(db)[1]*STUB]:b;
            const H=d=>d==='l'||d==='r',wide=Math.abs(B[0]-A[0])>=Math.abs(B[1]-A[1]);
            let ha=da?H(da):null,hb=db?H(db):null;if(ha===null&&hb===null)ha=hb=wide;else if(ha===null)ha=hb;else if(hb===null)hb=ha;
            let mid;
            if(ha===hb){const i=ha?0:1,j=1-i,fw=(!da||D(da)[i]*(B[i]-A[i])>=0)&&(!db||D(db)[i]*(A[i]-B[i])>=0);
                if(fw){const v=A[i]+(B[i]-A[i])*m,p=[0,0],q=[0,0];p[i]=v;p[j]=A[j];q[i]=v;q[j]=B[j];mid=[p,q];adj={axis:i?'y':'x',lo:A[i],hi:B[i],seg:[p,q]};}
                else{const far=Math.abs(B[j]-A[j])>=2*STUB,v=far?A[j]+(B[j]-A[j])*m:Math.max(A[j],B[j])+4*STUB,p=[0,0],q=[0,0];p[j]=v;p[i]=A[i];q[j]=v;q[i]=B[i];mid=[p,q];if(far)adj={axis:j?'y':'x',lo:A[j],hi:B[j],seg:[p,q]};}}
            else if(ha)mid=[[B[0],A[1]]];else mid=[[A[0],B[1]]];
            return tidy([a,A,...mid,B,b]);
        }
        if(route==='hv')pts=[a,[b[0],a[1]],b];
        else if(route==='vh')pts=[a,[a[0],b[1]],b];
        else if(route==='vhv'){const y=a[1]+(b[1]-a[1])*m;pts=[a,[a[0],y],[b[0],y],b];adj={axis:'y',lo:a[1],hi:b[1],seg:[pts[1],pts[2]]};}
        else {const x=a[0]+(b[0]-a[0])*m;pts=[a,[x,a[1]],[x,b[1]],b];adj={axis:'x',lo:a[0],hi:b[0],seg:[pts[1],pts[2]]};}
        return tidy(pts);
    }
    // 끝점이 붙은 핀의 방향(없으면 끈 방향)으로 꺾임 규칙을 고른다. a·b는 px.
    function chooseRoute(a,b,da,db){
        const wide=Math.abs(b[0]-a[0])>=Math.abs(b[1]-a[1]),horiz=d=>d==='l'||d==='r';
        let ha=da?horiz(da):null,hb=db?horiz(db):null;
        if(ha===null&&hb===null)ha=hb=wide;else if(ha===null)ha=hb;else if(hb===null)hb=ha;
        return ha&&hb?'hvh':!ha&&!hb?'vhv':ha?'hv':'vh';
    }
    // Lasso uses rendered centerlines, not a bounding-box-only hit test.
    function outline(tool,pts,width) {
        const a=pts[0],b=pts.at(-1);
        if(tool==='rect'||tool==='text'||tool==='image'||tool==='sym')return [a,[b[0],a[1]],b,[a[0],b[1]],a];
        if(tool==='diamond'){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;return [[mx,a[1]],[b[0],my],[mx,b[1]],[a[0],my],[mx,a[1]]];}
        if(tool==='arrow2')return [...arrowHead(b,a,width),a,b,...arrowHead(a,b,width)];
        if(tool==='elbow'||tool==='wire'){const r=routePoints(a,b,pts.route,pts.m,pts.da,pts.db);return tool==='elbow'?[...r,...arrowHead(r.at(-2)||a,b,width)]:r;}
        if(tool==='circle')return Array.from({length:65},(_,i)=>[(a[0]+b[0])/2+(b[0]-a[0])/2*Math.cos(i*Math.PI/32),(a[1]+b[1])/2+(b[1]-a[1])/2*Math.sin(i*Math.PI/32)]);
        if(tool==='arrow')return [a,b,...arrowHead(a,b,width)];
        return pts;
    }
    function inPolygon(p,poly){
        let inside=false;
        for(let i=0,j=poly.length-1;i<poly.length;j=i++){
            const a=poly[j],b=poly[i];if(segmentDistance(p[0],p[1],a,b)<1e-6)return true;
            if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
        }return inside;
    }
    function segmentsCross(a,b,c,d){
        const cross=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
        if(Math.max(a[0],b[0])+1e-6<Math.min(c[0],d[0])||Math.max(c[0],d[0])+1e-6<Math.min(a[0],b[0])||Math.max(a[1],b[1])+1e-6<Math.min(c[1],d[1])||Math.max(c[1],d[1])+1e-6<Math.min(a[1],b[1]))return false;
        const x=cross(a,b,c),y=cross(a,b,d),z=cross(c,d,a),w=cross(c,d,b);
        return ((x>=-1e-6&&y<=1e-6)||(y>=-1e-6&&x<=1e-6))&&((z>=-1e-6&&w<=1e-6)||(w>=-1e-6&&z<=1e-6));
    }
    function pixelBounds(pts){let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;for(const p of pts){l=Math.min(l,p[0]);t=Math.min(t,p[1]);r=Math.max(r,p[0]);b=Math.max(b,p[1]);}return {l,t,r,b};}
    // v11: conservative broad phase; exact strokeHit is the final decision.
    function makeGrid(cell=64){
        const cells=new Map(),large=[],all=[];
        const span=b=>[Math.floor(b.l/cell),Math.floor(b.t/cell),Math.floor(b.r/cell),Math.floor(b.b/cell)];
        const overlaps=(a,b)=>a.l<=b.r&&b.l<=a.r&&a.t<=b.b&&b.t<=a.b;
        function add(value,b){const item={value,b};all.push(item);const [l,t,r,d]=span(b);
            if((r-l+1)*(d-t+1)>256){large.push(item);return;}
            for(let y=t;y<=d;y++)for(let x=l;x<=r;x++){const k=x+','+y;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);}}
        function query(b){const [l,t,r,d]=span(b);if((r-l+1)*(d-t+1)>512)return all.filter(v=>overlaps(v.b,b)).map(v=>v.value);
            const found=new Set(large);for(let y=t;y<=d;y++)for(let x=l;x<=r;x++)for(const v of cells.get(x+','+y)||[])found.add(v);
            return [...found].filter(v=>overlaps(v.b,b)).map(v=>v.value);}
        return {add,query};
    }
    function hitBounds(s,pts){const b=pixelBounds(outline(s.tool,pts,s.width)),pad=7+(s.tool==='highlight'?s.width+10:s.width)/2;
        return {l:b.l-pad,t:b.t-pad,r:b.r+pad,b:b.b+pad};}
    function validLasso(poly){
        if(poly.length<3)return false;
        const a=poly[0],b=poly.reduce((best,p)=>Math.hypot(p[0]-a[0],p[1]-a[1])>Math.hypot(best[0]-a[0],best[1]-a[1])?p:best,a);
        const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        return len>=5&&poly.some(p=>Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/len>=3);
    }
    function lassoHit(tool,pts,width,poly){
        if(!validLasso(poly)||!pts.length)return false;
        const path=outline(tool,pts,width),a=pixelBounds(path),b=pixelBounds(poly);
        if(a.r<b.l||b.r<a.l||a.b<b.t||b.b<a.t)return false;
        if((tool==='text'||tool==='image'||tool==='sym')&&poly.some(p=>inPolygon(p,path)))return true;
        for(let i=0;i<path.length;i++){
            if(inPolygon(path[i],poly))return true;
            if(i)for(let j=0;j<poly.length;j++)if(segmentsCross(path[i-1],path[i],poly[j],poly[(j+1)%poly.length]))return true;
        }return false;
    }
    // A single shared transform prevents relative spacing from changing at anchor edges.
    function transformGroup(items,dx,dy,pivot=null,k=1){
        const all=items.flatMap(s=>s.points), moved=pivot?scalePoints(all,pivot,k):translatePoints(all,dx,dy);
        let off=0;return items.map(s=>{const points=moved.slice(off,off+s.points.length);off+=s.points.length;return {...s,points};});
    }
    // v09: geometry in CSS pixels, never normalized aspect-ratio space.
    // Axis snap keeps the start point and pressure; only near-horizontal/vertical endpoints change.
    function snapAxis(points,w,h){
        if(points.length!==2||!(w>0&&h>0))return points;
        const [a,b]=points,dx=(b[0]-a[0])*w,dy=(b[1]-a[1])*h,t=Math.tan(Math.PI/12);
        if(Math.hypot(dx,dy)<12)return points;
        if(Math.abs(dy)<=Math.abs(dx)*t)return [a,[b[0],a[1],b[2]]];
        if(Math.abs(dx)<=Math.abs(dy)*t)return [a,[a[0],b[1],b[2]]];
        return points;
    }
    // Conservative one-stroke recognizer. Unknown paths remain pen strokes.
    function recognizeShape(points,w,h,axis=false){
        if(points.length<2||points.length>POINT_LIMIT||!(w>0&&h>0))return null;
        const pts=points.map(p=>[p[0]*w,p[1]*h]);
        const a=pts[0],z=pts.at(-1),dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
        let length=0;for(let i=1;i<pts.length;i++)length+=dist(pts[i-1],pts[i]);
        const chord=dist(a,z),b=pixelBounds(pts),bw=b.r-b.l,bh=b.b-b.t;
        const p0=points[0][2],p1=points.at(-1)[2];
        // v22: tolerate ordinary hand jitter, but reject reversals and strongly curved paths.
        const lineTol=Math.min(22,Math.max(3,chord*.085));
        if(chord>=32&&length/chord<=1.20){
            let peak=0,back=0,sum=0,maxDev=0;
            for(const p of pts){const along=((p[0]-a[0])*(z[0]-a[0])+(p[1]-a[1])*(z[1]-a[1]))/chord;
                back=Math.max(back,peak-along);peak=Math.max(peak,along);
                const d=segmentDistance(p[0],p[1],a,z);sum+=d*d;maxDev=Math.max(maxDev,d);}
            if(back<=Math.max(3,chord*.055)&&maxDev<=lineTol&&Math.sqrt(sum/pts.length)<=lineTol*.72){
            const ends=[points[0],points.at(-1)];return {tool:'line',points:axis?snapAxis(ends,w,h):ends};
            }
        }
        if(pts.length<5||Math.min(bw,bh)<22||Math.max(bw,bh)/Math.min(bw,bh)>10||chord>Math.min(36,Math.min(bw,bh)*.32))return null;
        const perimeter=2*(bw+bh),cx=(b.l+b.r)/2,cy=(b.t+b.b)/2,rx=bw/2,ry=bh/2;
        if(length<perimeter*.63||length>perimeter*1.25)return null;
        // A single traversal (no retracing / double loop / figure eight).
        let turn=0,travel=0;
        const angles=pts.map(p=>Math.atan2((p[1]-cy)/ry,(p[0]-cx)/rx));
        for(let i=1;i<angles.length;i++){const d=Math.atan2(Math.sin(angles[i]-angles[i-1]),Math.cos(angles[i]-angles[i-1]));turn+=d;travel+=Math.abs(d);}
        if(Math.abs(turn)<5.1||Math.abs(turn)>7.0||travel>7.8||travel-Math.abs(turn)>.9)return null;
        const corners=[[b.l,b.t],[b.r,b.t],[b.r,b.b],[b.l,b.b]];
        const tol=Math.min(24,Math.max(4,Math.min(bw,bh)*.15));
        const edge=p=>Math.min(Math.abs(p[0]-b.l),Math.abs(p[0]-b.r),Math.abs(p[1]-b.t),Math.abs(p[1]-b.b));
        const rect=length>=perimeter*.78&&pts.every(p=>edge(p)<=tol)&&corners.every(c=>pts.some(p=>dist(p,c)<=tol*1.65));
        const radial=pts.map(p=>Math.abs(Math.hypot((p[0]-cx)/rx,(p[1]-cy)/ry)-1));
        const ellipse=pts.length>=9&&radial.every(v=>v<=.22)&&radial.reduce((sum,v)=>sum+v,0)/radial.length<=.10;
        if(!rect&&!ellipse)return null;
        return {tool:rect?'rect':'circle',points:[[b.l/w,b.t/h,p0],[b.r/w,b.b/h,p1]]};
    }
    // v23: preserve existing highlighter alpha, width and JSON format.
    function highlightShapePoints(shape,w=1,h=1,width=3){
        const [a,b]=shape.points;
        if(shape.tool==='line')return [a,b];
        if(shape.tool==='arrow'){
            const head=arrowHead([a[0]*w,a[1]*h],[b[0]*w,b[1]*h],width);
            return [a,b,...head.map(p=>[clamp(p[0]/w),clamp(p[1]/h),b[2]])];
        }
        if(shape.tool==='rect')return [a,[b[0],a[1],a[2]],b,[a[0],b[1],b[2]],a];
        if(shape.tool==='circle'){
            const cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,rx=(b[0]-a[0])/2,ry=(b[1]-a[1])/2;
            const pts=Array.from({length:64},(_,i)=>[clamp(cx+rx*Math.cos(i*Math.PI/32)),clamp(cy+ry*Math.sin(i*Math.PI/32)),a[2]]);
            return [...pts,pts[0]];
        }
        return shape.points;
    }
    if(typeof module==='object'   && module.exports && typeof document==='undefined') {
        module.exports={makeHistory,canDraw,samplePressure,penWidth,segmentDistance,strokeHit,sweptHit,inputSamples,inkPath,smoothPoints,pointBounds,translatePoints,scalePoints,lassoHit,inPolygon,segmentsCross,transformGroup,validLasso,defaultPresets,validatePresets,snapAxis,recognizeShape,highlightShapePoints,makeGrid,hitBounds}; return;
    }
    function init() {
        // v16: one explicit host per document; ambiguous hosts fail closed.
        if (document.documentElement.dataset.yjaConfigError) return;
        const externalNode=document.querySelector('script[type="application/json"][data-yja-config]');
        const external=externalNode?.yjaExternalConfig;
        const candidates = external?[external.host]:document.querySelectorAll('[data-yja-content]');
        if (candidates.length !== 1) { if(candidates.length>1) console.warn('YJA: exactly one host required'); return; }
        const host = candidates[0];
        if (!host || host.dataset.yjaActive || externalNode?.yjaExternalActive)
            return;
        const course = external?.course??host.dataset.yjaCourse, chapter = external?.chapter??host.dataset.yjaChapter, revision = external?.revision??host.dataset.yjaRevision;
        if (!course || !chapter || !revision) {
            console.warn('YJA: course/chapter/revision required');
            return;
        }
        const sections = external?[...external.sections]:[...host.querySelectorAll('[data-yja-anchor]')];
        const externalIds=external?new Map(sections.map(e=>[e,e.id])):null;
        const anchorId=e=>e?(externalIds?.get(e)??e.dataset.yjaAnchor):undefined;
        // v21: opt-in document-wide ink; existing integrations keep section mode.
        const PAGE_ANCHOR='__yja_page__', pageEnabled=!!external||host.dataset.yjaPageInk==='true';
        let pageMode=pageEnabled;
        const anchors = new Map(sections.map(e => [anchorId(e), e]));
        if (!sections.length || anchors.size !== sections.length || sections.some(e => !anchorId(e) || e.querySelector('[data-yja-anchor]'))) {
            console.warn('YJA: unique non-nested anchors required');
            return;
        }
        // v17: do not install an input-capturing engine if its required CSS is absent or overridden.
        // The probe is detached immediately, before modifying the content or registering handlers.
        const probe=el('div','yja-ui');
        probe.style.visibility='hidden';probe.style.pointerEvents='none';
        const probeLayer=svg('svg',{class:'yja-layer'});probe.append(probeLayer);
        document.body.append(probe);
        let cssReady=false;
        try {
            const u=getComputedStyle(probe), l=getComputedStyle(probeLayer), h=getComputedStyle(host);
            cssReady=u.getPropertyValue('--yja-css-contract').trim()==='1' && u.position==='fixed' &&
                l.position==='absolute' && l.pointerEvents==='none' && (external||['static','relative'].includes(h.position));
            if(external){const body=getComputedStyle(document.body),root=getComputedStyle(document.documentElement);
                cssReady=cssReady&&[body,root].every(x=>x.position==='static'&&x.transform==='none'&&x.perspective==='none'&&x.filter==='none'&&x.contain==='none'&&x.willChange==='auto'&&x.zoom==='1');}
        } finally { probe.remove(); }
        if(!cssReady){console.warn('YJA: missing/incompatible CSS or host positioning; annotation disabled');return;}
        // (추가) 별도 판서 공간: 기존 절을 변경하지 않고 엔진이 관리하는 예약 앵커.
        if ([...anchors.keys()].some(k=>k.startsWith(BOARD_FIRST)||k===PAGE_ANCHOR)) { console.warn('YJA: reserved board anchor'); return; }
        let boards=defaultBoards(),activeBoard=BOARD_FIRST;
        const board=el('section','yja-board'); board.dataset.yjaAnchor=activeBoard;
        board.setAttribute('aria-label','독립 판서 공간'); board.hidden=true;
        board.append(el('h2','yja-board-title','추가 판서 공간'),el('p','yja-board-help','수식 · 회로 · 타이밍 설명'),el('div','yja-board-grid'));
        const boardNav=el('div','yja-board-nav');boardNav.hidden=true;boardNav.setAttribute('role','group');boardNav.setAttribute('aria-label','판서노트 페이지 관리');
        // External boards live outside the original content container.
        const boardParent=external?document.body:host;
        boardParent.append(boardNav,board); sections.push(board); anchors.set(activeBoard,board);
        if(external)externalNode.yjaExternalActive=true;
        else {host.dataset.yjaActive = 'true';host.classList.add('yja-host');}
        const key = 'yja-live:' + JSON.stringify([course, chapter, revision]);
        // v19: authenticated pilot frame never reads/writes shared browser storage.
        const serverManaged=false;
        const mem=new Map();
        const storage=serverManaged?{getItem:k=>mem.has(k)?mem.get(k):null,setItem:(k,v)=>mem.set(k,v)}:null;
        // Access browser storage lazily (blocked storage remains covered by existing try/catch).
        // v61: 나스 저장 — 나스가 강사 화면에 #yj-ink-config 를 넣어 주면, 이 장 판서는 브라우저 저장소(5MB 한도) 대신
        //      나스에 날짜별로 저장한다. 나스에 올라가기 전까지는 IndexedDB에 임시 보관해 연결이 끊겨도 잃지 않는다.
        const inkCfg=serverManaged?null:readInkConfig(),inkMem=new Map();
        const lsGet=k=>{try{return localStorage.getItem(k);}catch{return null;}};
        const store=storage||(inkCfg?{getItem:k=>k===key?(inkMem.has(k)?inkMem.get(k):lsGet(k)):localStorage.getItem(k),setItem:(k,v)=>{if(k===key){inkMem.set(k,v);inkQueue(v);}else localStorage.setItem(k,v);}}
            :{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)});

        let layoutHidden = 0, inputMode='both', mouseMock=null, laserTimer=0, laserPoint=null;
        let navHeld=false, smooth=true, barrelErase=true, eraseReturn=true, eraserSize=14, autoShape=false, axisSnap=true, highlightShape='free';
        // v54: 지우개가 닿는 범위를 동그라미로 보여 준다(지우개 단추·펜 옆 버튼·펜 뒤 지우개 모두).
        const ring=el('div','yja-eraser-ring');ring.hidden=true;ring.setAttribute('aria-hidden','true');document.body.append(ring);
        function showRing(e,on){
            if(!on){if(!ring.hidden)ring.hidden=true;return;}
            const d=eraserSize*2;ring.style.width=ring.style.height=d+'px';ring.style.left=(e.clientX-eraserSize)+'px';ring.style.top=(e.clientY-eraserSize)+'px';if(ring.hidden)ring.hidden=false;
        }
        const ERASER_KEY='yja-eraser-size',ERASER_SIZES=[[6,'작게'],[14,'보통'],[28,'크게']];
        try{const v=Number(localStorage.getItem(ERASER_KEY));if(ERASER_SIZES.some(([n])=>n===v))eraserSize=v;}catch{}
        // (추가) 출처별 프리셋 저장소. 장별 판서 저장 키와 독립.
        const presetStorageKey='yja-live-presets:v1';
        let presetData=defaultPresets(),presetRaw=null,presetWarning='',presetBlocked=false;
        try{presetRaw=store.getItem(presetStorageKey);if(presetRaw!==null)presetData=validatePresets(JSON.parse(presetRaw));}
        catch{presetWarning='프리셋 읽기 오류 · 임시 사용';presetBlocked=true;}
        function persistPresets(){if(presetBlocked)return;
            try{if(store.getItem(presetStorageKey)!==presetRaw){presetBlocked=true;presetWarning='다른 탭 설정 변경 · 새로고침';return;}
                const raw=JSON.stringify(presetData);store.setItem(presetStorageKey,raw);presetRaw=raw;presetWarning='';}
            catch{presetWarning='프리셋 저장 불가 · 임시 사용';}
        }
        const styleFor=k=>k==='shape'?presetData.shape:presetData.slots[presetData[k]];
        // v24: geometry uses the selected ink preset, not a surprising independent color.
        const presetKey=t=>t==='pen'||SHAPE_TOOLS.includes(t)?'pen':t==='highlight'?'highlight':null;
        let lastInk='pen', selected=new Set(), addSelection=false;
        const diagnostic={type:'—',raw:0,used:0,min:1,max:0,events:0,button:0,buttons:0,tiltX:0,tiltY:0};
        const historyStore=makeHistory(),{undo,redo}=historyStore;
        let strokes = [], tool = 'select', color = styleFor('pen').color, width = styleFor('pen').width, pressure = true, visible = true, live = null, saveFailed = false, dirty = false;
        // Committed stroke objects are immutable; cache only by object identity.
        const nodeCache=new Map(), jsonCache=new WeakMap();let dataRev=0;
        const jsonOf=s=>{let raw=jsonCache.get(s);if(raw===undefined){raw=JSON.stringify(s);jsonCache.set(s,raw);}return raw;};
        // v60: 부분판서 빈칸 상태
        let gaps=[],gapMetrics=null,xyOffset=[0,0],gapGuide=null;const gapEls=new Map();
        let saveAttempts=0,saveSuccesses=0,lastSaveMs=0;
        function serializedPayload(){const {strokes:items,...meta}=payload();return JSON.stringify(meta).slice(0,-1)+',"strokes":['+items.map(jsonOf).join(',')+']}';}
        const layer = svg('svg', { class: 'yja-layer', 'aria-hidden': 'true' });
        if(pageEnabled){
            layer.classList.add('yja-page-layer');document.body.append(layer);anchors.set(PAGE_ANCHOR,layer);
        }else host.append(layer);
        const ui = el('div', 'yja-ui');
        ui.dataset.yjaEdgeOpen = 'false'; // initial mount is hidden, not a closing animation
        ui.setAttribute('role', 'group');
        ui.setAttribute('aria-label', '교재 판서 도구');
        // v71: 기본 위치는 '위쪽'(얇은 가로 줄). 고른 위치는 이 브라우저에 기억한다(yja-ui-dock).
        const DOCK_KEY='yja-ui-dock';let savedDock='';try{savedDock=localStorage.getItem(DOCK_KEY)||'';}catch{}
        ui.dataset.dock = ['top','right','left','bottom'].includes(savedDock) ? savedDock : innerWidth <= 860 ? 'bottom' : 'top';
        document.body.append(ui);
        // 포인터로 도구를 선택한 경우에만 포커스를 해제하여 Space 탐색을 바로 사용한다.
        // 키보드로 도구를 선택한 경우에는 초점을 유지한다.
        ui.addEventListener('click',e=>{const b=e.target.closest?.('button');if(e.detail>0&&b)b.blur();});
        const buttons = new Map();
        // v66: 회로 기호 단추·고른 기호, 접는 칸 머리의 현재 색·굵기 표시
        const LINES_KEY='yja-circuit-lines:v1';let symNs={},syncLines=null;try{const o=JSON.parse(localStorage.getItem(LINES_KEY)||'{}');for(const [k,v] of Object.entries(o&&typeof o==='object'?o:{})){const n=validKind(k)?normN(k,v):undefined;if(n)symNs[k]=n;}}catch{}
        const symLines=k=>symNs[k];   // v69: 다음에 놓을 부품의 줄 수(부품마다 따로 기억)
        function setSymLines(key,delta){const G=SYMBOLS[symKind]?.groups;if(!G?.[key])return;const v=Math.max(1,Math.min(G[key],(symNs[symKind]?.[key]||1)+delta)),n=normN(symKind,{...(symNs[symKind]||{}),[key]:v});
            if(n)symNs[symKind]=n;else delete symNs[symKind];try{localStorage.setItem(LINES_KEY,JSON.stringify(symNs));}catch{}syncLines?.();drawGhost();status('다음에 놓을 '+SYMBOLS[symKind].name+': '+LINE_NAMES[key]+' '+v+'줄');}
        const symButtons=new Map();let symKind='and',secColorDot=null,secWidthText=null,gridU=12,symRot=0,symFlip=false,ghost=null,junctionMask=new Map();
        const group = () => { const g = el('div', 'yja-group'); ui.append(g); return g; };
        // v44: original, consistent 24-unit outline glyphs; tool names and handlers unchanged.
        const macIcons={menu:'M5 6h14M5 12h14M5 18h14',select:'M5 3l14 10-7 1-3 7z',pen:'M4 20l1-5L17 3l4 4L9 19z M14 6l4 4',highlight:'M4 15l10-10 5 5-10 10z M4 20h6M14 20h6',eraser:'M3 14l9-9a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-7 7H9z M8 9l8 8M13 20h8',text:'M5 7V4h14v3M12 4v16M8 20h8',line:'M5 19 19 5',rect:'M5 5h14v14H5z',circle:'M12 4a8 8 0 1 0 0 16 8 8 0 1 0 0-16',arrow:'M5 19 19 5M10 5h9v9',undo:'M8 5 3 10l5 5M3 10h10a5 5 0 0 1 0 10',redo:'M16 5l5 5-5 5M21 10H11a5 5 0 0 0 0 10',eye:'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6z M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',laser:'M12 3v4M12 17v4M3 12h4M17 12h4M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',edit:'M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4M12 9v6M9 12h6',lasso:'M7 17C2 15 3 6 10 5s12 3 10 8-7 5-11 3c-2 0-2 5 0 5s3-2 3-4',autoShape:'M4 17l5-6 4 3 6-9M15 5h4v4',axisSnap:'M5 4v15h15M10 14h5V9',pageScope:'M6 4h12v16H6zM9 8h6M9 12h6M9 16h6',input:'M4 4h9v16H4zM8.5 7v3M16 15l4-9 2 1-4 9-2 2z',board:'M4 4h16v13H4zM8 21l4-4 4 4',output:'M7 8V4h10v4M7 16H4V9h16v7h-3M7 13h10v7H7z',deleteSelection:'M5 6h14M9 6V4h6v2M7 6l1 14h8l1-14M10 10v6M14 10v6',more:'M5 12h1M11.5 12h1M18 12h1'};
        function button(parent, id, label, fn) { const b = el('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); const icon = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }); icon.append(svg('path', { d: macIcons[id] || icons[id] || icons.more })); b.append(icon, el('small', '', label)); b.addEventListener('click', fn); parent.append(b); buttons.set(id, b); return b; }
        const topbar=el('div','yja-topbar');ui.append(topbar);
        const fold = button(topbar, 'menu', '판서 도구', () => { const collapsed = ui.dataset.collapsed !== 'true'; ui.dataset.collapsed = String(collapsed); fold.setAttribute('aria-expanded', String(!collapsed)); if (collapsed){setMore(false);setTool('select');ui.scrollTop=0;} fitFloat(); });
        fold.setAttribute('aria-expanded', 'true');
        // (추가) 도구 모음 이동은 별도 손잡이에서만 시작한다.
        const grip=el('button','yja-grip','⠿ 이동');grip.type='button';grip.setAttribute('aria-label','도구 모음 이동');grip.title='드래그 또는 방향키로 이동 · Shift+방향키: 빠르게 이동';grip.setAttribute('aria-description','방향키로 이동, Shift와 함께 누르면 빠르게 이동');topbar.append(grip);
        const modeReadout=el('div','yja-mode-readout','읽기');topbar.append(modeReadout);
        icons.compact='M4 5h16M4 12h16M4 19h16 M9 8l3 2 3-2 M9 16l3-2 3 2';
        const compactButton=button(topbar,'compact','간소화',()=>{ui.dataset.compact=String(ui.dataset.compact!=='true');compactButton.setAttribute('aria-pressed',ui.dataset.compact);compactButton.querySelector('small').textContent=ui.dataset.compact==='true'?'간소화 켜짐':'간소화';fitFloat();});
        compactButton.setAttribute('aria-pressed','false');compactButton.title='색상·굵기 빠른 설정 표시/숨김';ui.dataset.compact='false';
        let drag=null;
        function place(x,y){ui.dataset.dock='float';dock.value='float';const r=ui.getBoundingClientRect();ui.style.left=Math.max(0,Math.min(innerWidth-r.width,x))+'px';ui.style.top=Math.max(0,Math.min(window.innerHeight-r.height,y))+'px';}
        function fitFloat(){if(ui.dataset.dock==='float'){const r=ui.getBoundingClientRect();place(r.left,r.top);}}
        function setDock(v){drag=null;ui.style.left='';ui.style.top='';ui.dataset.dock=v;dock.value=v;if(v!=='float')try{localStorage.setItem(DOCK_KEY,v);}catch{}}
        // v28: the existing grip is also a keyboard movement handle.
        grip.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;e.preventDefault();const r=ui.getBoundingClientRect(),step=e.shiftKey?48:12;place(r.left+d[0]*step,r.top+d[1]*step);});
        grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;const r=ui.getBoundingClientRect();drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top};grip.setPointerCapture(e.pointerId);e.preventDefault();});
        grip.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)place(e.clientX-drag.dx,e.clientY-drag.dy);});
        for(const event of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
        const g = group();
        button(g, 'select', '읽기', () => setTool('select'));
        button(g, 'pen', '펜', () => setTool('pen'));
        button(g, 'highlight', '형광펜', () => setTool('highlight'));
        button(g, 'eraser', '지우개', () => toggleTransient('eraser')).title='지우개 · 다시 누르면 자유 필기 복귀';
        icons.text='M4 5h16M12 5v14M8 19h8';
        button(g,'text','텍스트',()=>toggleTransient('text')).title='텍스트 주석 · 위치 클릭 후 입력 · T';
        icons.fullscreen='M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6';icons.diagnostic='M3 12h4l3-7 4 14 3-7h4';
        icons.laser='M12 2v4M12 18v4M2 12h4M18 12h4 M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8';
        button(g, 'laser', '포인터', () => toggleTransient('laser')).title='포인터 · 다시 누르면 자유 필기 복귀';
        icons.input='M3 8h10v12H3z M8 8v5 M15 15l5-10 2 1-5 10-3 2z';
        const modeButton=button(g,'input','펜+마우스',()=>{finish(false); inputMode=inputMode==='both'?'pen':'both';refresh();});
        modeButton.title='입력 방식: 펜과 마우스로 판서 / 펜만 판서하고 마우스로 탐색';
        icons.edit='M3 3h6 M3 3v6 M21 3h-6 M21 3v6 M3 21h6 M3 21v-6 M21 21h-6 M21 21v-6 M9 12h6 M12 9v6';
        button(g,'edit','편집',()=>toggleTransient('edit')).title='편집 · 다시 누르면 자유 필기 복귀';
        icons.lasso='M18 15c4-2 4-9-2-11C8 1 1 6 3 12c1 4 6 5 10 4 M13 16c-5 0-5 6-1 5 3-1 1-5 1-5';
        button(g,'lasso','올가미',()=>toggleTransient('lasso')).title='올가미 · 다시 누르면 자유 필기 복귀';
        icons.gap='M3 4h18 M3 20h18 M5 8h14v8H5z M9 12h6';
        button(g,'gap','부분판서',()=>toggleTransient('gap')).title='부분판서: 교재 사이를 눌러 빈칸 끼우기 · 다시 누르면 자유 필기 복귀';
        // (추가) 즐겨찾기: 도구 및 스타일을 동시에 전환한다.
        let pageButton=null;
        if(pageEnabled){const scopeGroup=group();scopeGroup.classList.add('yja-scope-group');
            icons.pageScope='M3 3h18v18H3z M7 7h10v10H7z';
            pageButton=button(scopeGroup,'pageScope','전체 판서',()=>{finish(false);clearLaser();selected.clear();pageMode=!pageMode;render();});
            pageButton.title='전체 페이지 판서 / 절별 판서 전환';
        }
        // v22: drawing aids visible directly; normal pen stays unmodified by default.
        const shapeGroup=group();shapeGroup.classList.add('yja-shape-group');
        icons.autoShape='M3 17l5-5 4 4 9-11 M15 5h6v6';icons.axisSnap='M3 20h18 M4 20V3 M7 14h7v-7';
        const autoButton=button(shapeGroup,'autoShape','자동 도형',()=>shapeTool('auto'));
        autoButton.title='현재 펜 또는 형광펜: 직선·사각형·타원 자동 보정 / 자유 필기 전환';
        const axisButton=button(shapeGroup,'axisSnap','축 정렬',()=>{finish(false);axisSnap=!axisSnap;refresh();});
        axisButton.title='수평·수직에 가까운 직선과 화살표를 정확히 정렬 (±15°)';
        // v24: one state transition for every geometry button, including keyboard activation.
        const shapeNames={auto:'자동 도형',line:'직선',rect:'사각형',arrow:'화살표',circle:'타원',arrow2:'양방향 화살표',diamond:'마름모',elbow:'자동 화살표',wire:'배선',sym:'회로 기호'};
        function shapeMode(){return tool==='highlight'?highlightShape:tool==='pen'&&autoShape?'auto':SHAPE_TOOLS.includes(tool)?tool:'free';}
        function shapeTool(t){
            const medium=tool==='highlight'||(!presetKey(tool)&&lastInk==='highlight')?'highlight':'pen';
            if(shapeMode()===t){setTool(medium);return;}
            // v66: 새 도형(양방향·마름모·자동 화살표·배선)은 형광펜 모양 없이 펜 설정으로 그린다.
            if((medium==='highlight'&&['line','rect','arrow','circle'].includes(t))||t==='auto')setTool(medium,t);else setTool(t);
        }
        button(shapeGroup,'line','직선',()=>shapeTool('line')).title='현재 펜 또는 형광펜으로 직선 그리기 · 다시 누르면 해제';
        button(shapeGroup,'rect','사각형',()=>shapeTool('rect')).title='현재 펜 또는 형광펜으로 사각형 그리기 · 다시 누르면 해제';
        // v66: 자주 쓰는 도형과 자동 화살표(가로·세로로만 꺾임, 회로 기호 핀에 붙음)
        icons.arrow2='M6 18 18 6M11 6h7v7M13 18H6v-7';icons.diamond='M12 3l9 9-9 9-9-9z';icons.elbow='M3 6h8v12h7M15 15l3 3-3 3';icons.wire='M3 6h8v12h10M3 6h.01M21 18h.01';
        button(shapeGroup,'arrow2','양방향',()=>shapeTool('arrow2')).title='양방향 화살표 그리기 · 다시 누르면 해제';
        button(shapeGroup,'diamond','마름모',()=>shapeTool('diamond')).title='마름모(순서도 판단) 그리기 · 다시 누르면 해제';
        button(shapeGroup,'elbow','자동 화살표',()=>shapeTool('elbow')).title='자동 화살표: 끌면 가로·세로로만 꺾여 이어짐. 회로 기호의 핀이나 도형 변 가운데 가까이에서 시작·끝내면 그 자리에 붙음 · 다시 누르면 해제';
        button(shapeGroup,'wire','배선',()=>shapeTool('wire')).title='배선(화살표 없는 꺾은 선): 회로 기호 핀끼리 이을 때 · 다시 누르면 해제';
        // v67: 회로 칸 — 위에 배선·회전·반전·크기, 그 아래 분류(게이트·선택기·연산·기억·포트·FSM)와 부품.
        //      부품을 고르면 교재 위에 미리보기가 따라다니고, 누르면 격자에 맞춰 놓인다(끌면 놓을 자리를 옮김). 놓는 중 R 회전, X 반전.
        //      놓은 부품은 회로 도구 상태에서도 몸체를 끌어 바로 옮길 수 있고(연결된 배선이 따라옴), 누르기만 하면 골라서 편집(회전·반전·복제·삭제).
        const symGroup=el('div','yja-sym-wrap');
        {const dummy=el('button');dummy.type='button';dummy.hidden=true;dummy.setAttribute('aria-label','회로 기호');dummy.append(el('small','','회로 기호'));buttons.set('sym',dummy);}   // 상태 표시용(화면에는 넣지 않음)
        const symTools=el('div','yja-group yja-sym-tools');symGroup.append(symTools);
        symTools.append(buttons.get('wire'));
        icons.rotate='M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7';icons.mirror='M12 3v18M9 6 3 12l6 6zM15 6l6 6-6 6z';
        button(symTools,'rotate','회전 R',()=>rotateAction()).title='회전 (R): 고른 부품, 또는 다음에 놓을 부품을 시계 방향 90°';
        button(symTools,'mirror','반전 X',()=>mirrorAction()).title='좌우 반전 (X): 고른 부품, 또는 다음에 놓을 부품';
        const GRID_KEY='yja-circuit-grid:v2',GRID_SIZES=[[8,'작게'],[12,'보통'],[16,'크게']];   // 판서노트 모눈 24px의 1/3·1/2
        try{const v=Number(localStorage.getItem(GRID_KEY));if(GRID_SIZES.some(([n])=>n===v))gridU=v;}catch{}
        const symSizes=el('div','yja-sym-sizes');symSizes.title='새로 놓는 부품 크기와 격자 간격';symGroup.append(symSizes);
        symSizes.append(el('span','yja-size-label','크기'));
        const sizeBtns=GRID_SIZES.map(([n,name])=>{const b=el('button','',name);b.type='button';b.setAttribute('aria-label','회로 크기 '+name);b.addEventListener('click',()=>{gridU=n;try{localStorage.setItem(GRID_KEY,String(n));}catch{}syncSym();drawGhost();});symSizes.append(b);return [n,b];});
        const symCats=el('div','yja-sym-cats');symGroup.append(symCats);
        const CAT_KEY='yja-circuit-cat';let symCat='gate';try{const v=localStorage.getItem(CAT_KEY);if(SYM_CATS.some(c=>c[0]===v))symCat=v;}catch{}
        const catGrids=new Map(),catButtons=new Map(),symStack=el('div','yja-sym-stack');   // v70: 분류별 부품 칸을 한 자리에 겹침 → 분류를 바꿔도 도구함 높이 그대로
        for(const [c,label] of SYM_CATS){
            const cb=el('button','yja-sym-cat',label);cb.type='button';cb.setAttribute('aria-label','회로 분류 '+label);
            cb.addEventListener('click',()=>{symCat=c;try{localStorage.setItem(CAT_KEY,c);}catch{}syncSym();});symCats.append(cb);catButtons.set(c,cb);
            const grid=el('div','yja-group yja-sym-group');grid.dataset.cat=c;symStack.append(grid);if(!symStack.isConnected)symGroup.append(symStack);catGrids.set(c,grid);
        }
        for(const [k,S] of Object.entries(SYMBOLS)){
            const b=el('button','yja-sym');b.type='button';b.title=S.name+' · 누르면 미리보기가 따라다니고, 교재를 누르면 놓임 · 다시 누르면 해제';b.setAttribute('aria-label','회로 '+S.name);
            const ic=svg('svg',{viewBox:`-4 -4 ${S.W+8} ${S.H+8}`,'aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'});ic.append(symbolArt(k,{l:0,t:0,r:S.W,b:S.H},'currentColor',1.3,true));
            b.append(ic,el('small','',S.short));b.addEventListener('click',()=>{if(tool==='sym'&&symKind===k){setTool(lastInk);return;}symKind=k;setTool('sym');});catGrids.get(S.cat).append(b);symButtons.set(k,b);
        }
        const symLinesRow=el('div','yja-sym-lines');symLinesRow.title='새로 놓을 부품의 줄 수: 버스 한 줄 대신 A0, A1 …처럼 핀을 하나씩';symGroup.append(symLinesRow);
        let linesKey=null;
        // v70: 줄 수 줄은 늘 같은 자리·한 줄 높이로 둔다(줄 수가 없는 부품이면 꺼진 모양) → 부품을 바꿔도 도구함 높이·배율이 그대로
        syncLines=()=>{const G=tool==='sym'?SYMBOLS[symKind]?.groups:null,lk=G?symKind+JSON.stringify(symNs[symKind]||{}):'';if(lk===linesKey)return;linesKey=lk;symLinesRow.replaceChildren(el('span','yja-size-label','줄 수'));
            if(!G){symLinesRow.dataset.off='true';symLinesRow.append(el('span','yja-line-none','기억·선택기 부품을 고르면'));return;}
            delete symLinesRow.dataset.off;
            for(const k of Object.keys(G)){const v=symNs[symKind]?.[k]||1,box=el('span','yja-line-ctl'),minus=el('button','','−'),num=el('b','',String(v)),plus=el('button','','+');minus.type=plus.type='button';
                minus.setAttribute('aria-label',LINE_NAMES[k]+' 줄 줄이기');plus.setAttribute('aria-label',LINE_NAMES[k]+' 줄 늘리기');minus.disabled=v<=1;plus.disabled=v>=G[k];
                minus.addEventListener('click',()=>setSymLines(k,-1));plus.addEventListener('click',()=>setSymLines(k,1));box.append(el('span','',LINE_NAMES[k]),minus,num,plus);symLinesRow.append(box);}};
        function syncSym(){for(const [c,b] of catButtons)b.setAttribute('aria-pressed',String(c===symCat));for(const [c,gr] of catGrids)gr.hidden=c!==symCat;for(const [n,b] of sizeBtns)b.setAttribute('aria-pressed',String(n===gridU));}
        syncSym();
        const pg=group();pg.classList.add('yja-sep');pg.classList.add('yja-presets');
        const presetButtons=[];
        for(let i=0;i<4;i++){
            const b=el('button','yja-preset');b.type='button';b.setAttribute('aria-label','프리셋 '+(i+1));
            const sample=svg('svg',{viewBox:'0 0 36 18','aria-hidden':'true'});
            const mark=svg('path',{d:'M4 12 Q12 3 20 10 T32 7'});sample.append(mark);
            const label=el('small','','');b.append(sample,label);b.addEventListener('click',()=>choosePreset(i));pg.append(b);presetButtons.push({b,mark,label});
        }
        const presetStatus=el('div','yja-preset-status','');presetStatus.setAttribute('role','status');pg.append(presetStatus);
        function choosePreset(i){if(!Number.isInteger(i)||i<0||i>=4)return;const k=slotTypes[i];if(presetData[k]!==i){presetData[k]=i;persistPresets();}setTool(k);}
        function changeStyle(patch){finish(false);Object.assign(styleFor(presetKey(tool)||lastInk),patch);({color,width}=styleFor(presetKey(tool)||lastInk));persistPresets();refresh();}
        function refreshPresets(){for(let i=0;i<4;i++){const {b,mark,label}=presetButtons[i],v=presetData.slots[i],k=slotTypes[i];
            b.setAttribute('aria-pressed',String(presetKey(tool)===k&&presetData[k]===i&&!navHeld&&visible));b.title=`${i+1}번 ${k==='pen'?'펜':'형광펜'} · ${v.color} · ${v.width}px`;
            label.textContent=(i+1)+' '+(k==='pen'?'펜':'형광')+' '+v.width;
            mark.setAttribute('style',`stroke:${v.color};stroke-width:${k==='highlight'?Math.min(v.width+3,12):Math.min(v.width,8)};stroke-opacity:${v.opacity??defaultOpacity(k)};fill:none`);
        }presetStatus.textContent=presetWarning||'1–4 빠른 전환';presetStatus.dataset.warn=String(!!presetWarning);presetStatus.hidden=!presetWarning;}   // v66: 경고가 있을 때만 보임
        const cg = group();
        cg.classList.add('yja-sep');cg.classList.add('yja-style-group');
        const sw = el('div', 'yja-swatches');
        cg.append(sw);
        const colorButtons = [];
        for (const c of colors) {
            const b = el('button');
            b.type = 'button';
            b.title = c;
            b.setAttribute('aria-label', '색상 ' + c);
            b.dataset.tone = colorTone(c);
            const dot = el('i');
            dot.style.background = c; dot.style.color = c;
            b.append(dot);
            b.addEventListener('click', () => { changeStyle({color:c}); });
            sw.append(b);
            colorButtons.push([c, b]);
        }
        // v39: choose any RGB color and per-preset opacity, without changing existing strokes.
        const customColor=el('input');customColor.type='color';customColor.setAttribute('aria-label','사용자 지정 색상');customColor.title='사용자 지정 색상';
        const customLabel=el('label','yja-custom-color','색상');customLabel.append(customColor);cg.append(customLabel);
        customColor.addEventListener('change',()=>{if(validColor(customColor.value))changeStyle({color:customColor.value});});
        const opacityLabel=el('label','yja-opacity-label','');const opacityRange=el('input');opacityRange.type='range';opacityRange.min='10';opacityRange.max='100';opacityRange.step='5';opacityRange.setAttribute('aria-label','불투명도');
        const opacityText=el('span');opacityLabel.append(opacityText,opacityRange);cg.append(opacityLabel);
        opacityRange.addEventListener('input',()=>{const v=Number(opacityRange.value)/100;if(validOpacity(v))changeStyle({opacity:v});});
        // (추가) 자주 쓰는 굵기를 별도 메뉴 진입 없이 선택한다.
        const widths=el('div','yja-widths');cg.append(widths);const widthButtons=[];
        for(const n of [1,2,3,4,6,8,12,16,20]){  // v52: 굵은 펜 12·16·20 추가
const b=el('button','',String(n));b.type='button';b.setAttribute('aria-label','굵기 '+n+' px');b.addEventListener('click',()=>setWidth(n));widths.append(b);widthButtons.push([n,b]);}
        // v54: 지우개 크기 (누르면 그 크기의 지우개를 바로 든다)
        const erasers=el('div','yja-erasers');erasers.title='지우개 크기';cg.append(erasers);const eraserButtons=[];
        const markEraser=()=>{for(const [n,b] of eraserButtons)b.setAttribute('aria-pressed',String(n===eraserSize));};
        for(const [n,name] of ERASER_SIZES){const b=el('button');b.type='button';b.setAttribute('aria-label','지우개 '+name);b.title='지우개 '+name;
            const dot=el('i');dot.style.width=dot.style.height=Math.round(n*0.5+5)+'px';b.append(dot);
            b.addEventListener('click',()=>{eraserSize=n;try{localStorage.setItem(ERASER_KEY,String(n));}catch{}markEraser();if(tool!=='eraser')setTool('eraser');});
            erasers.append(b);eraserButtons.push([n,b]);}
        markEraser();
        const ug = group();ug.classList.add('yja-history-group');
        ug.classList.add('yja-sep');
        button(ug, 'undo', '취소', () => history(false));
        button(ug, 'redo', '복원', () => history(true));
        button(ug, 'eye', '숨김', () => { finish(false); clearLaser(); visible = !visible; if (!visible)
            setTool('select'); refresh(); updateGaps(); schedule(); });
        const mg = group();mg.classList.add('yja-action-group');
        button(mg, 'more', '더보기', e => setMore(more.hidden,e.detail===0));
        buttons.get('more').setAttribute('aria-expanded', 'false');
        const more = el('div', 'yja-more');
        more.hidden = true;
        ui.append(more);
        // v28: reveal the existing menu locally, without scrolling the lesson.
        // v66: '더보기'는 '설정·기타' 칸이 되었다. 칸이 있으면 그 칸을 열고 닫는다(펼친 상태 기억은 칸 머리를 누를 때만).
        function moreOpen(){const sec=ui.querySelector('.yja-sec[data-sec="etc"]');return sec?sec.dataset.open==='true':!more.hidden;}
        function setMore(open,keyboard=false){
            {const sec=ui.querySelector('.yja-sec[data-sec="etc"]');if(sec){sec.yjaSet(open,false);if(open&&keyboard)sec.querySelector('.yja-sec-body button:not([hidden])')?.focus({preventScroll:true});fitFloat();return;}}
            const trigger=buttons.get('more'),returnFocus=!open&&more.contains(document.activeElement);
            more.hidden=!open;trigger.setAttribute('aria-expanded',String(open));fitFloat();
            if(open){const first=more.querySelector('button');if(first){
                if(keyboard)first.focus({preventScroll:true});
                const r=first.getBoundingClientRect(),u=ui.getBoundingClientRect(),h=topbar.getBoundingClientRect();
                const top=Math.max(u.top,h.bottom)+4,bottom=u.bottom-8;
                if(r.top<top||r.bottom>bottom)ui.scrollTop+=r.top-top;
            }}else if(returnFocus){trigger.focus({preventScroll:true});}
        }
        for (const [id, label] of [['arrow', '화살표'], ['circle', '타원']])
            button(more, id, label, () => shapeTool(id)).title=label+' 그리기 · 다시 누르면 해제';
        // v66: 화살표·타원은 '도형' 칸으로 옮긴다(아래 칸 만들기에서).
        const shapeHelp=el('div','yja-help','자동 도형: 한 획을 그리고 놓으면 직선·사각형·타원 보정. 취소 1회로 원래 획, 2회로 제거. 축 정렬: 수평·수직 ±15° 이내. 자동 화살표·배선: 가로·세로로만 꺾이고, 회로 기호 핀·도형 변 가운데 가까이에서 붙음. 회로 기호: 누르면 놓이고 끌면 크기 지정, 편집으로 옮기기·크기. 활성 도형을 다시 누르거나 Esc를 누르면 자유 필기 복귀.');more.append(shapeHelp);
        const wl = el('label', '', '굵기 3');
        const range = el('input');
        range.type = 'range';
        range.min = '1';
        range.max = '12';
        range.value = '3';
        range.setAttribute('aria-label', '펜 굵기');
        function setWidth(n){if(Number.isInteger(n)&&n>=1&&n<=20)changeStyle({width:n});}
        range.oninput = () => setWidth(Number(range.value));
        more.append(wl, range);
        const pl = el('label');
        const pc = el('input');
        pc.type = 'checkbox';
        pc.checked = true;
        pc.onchange = () => { finish(false);pressure = pc.checked; };
        pl.append(pc, document.createTextNode(' 필압'));
        more.append(pl);
        const toggleSetting=(label,checked,fn)=>{const l=el('label','yja-setting');const c=el('input');c.type='checkbox';c.checked=checked;c.onchange=()=>{finish(false);fn(c.checked);};l.append(c,document.createTextNode(' '+label));more.append(l);return c;};
        toggleSetting('필기 부드럽게',true,v=>smooth=v);
        toggleSetting('펜 옆 버튼으로 지우기 (와콤 등)',true,v=>{barrelErase=v;});
        toggleSetting('지운 뒤 펜으로 돌아가기',true,v=>{eraseReturn=v;});
        toggleSetting('올가미 선택 추가',false,v=>addSelection=v);
        button(more,'deleteSelection','선택 삭제',()=>deleteSelection());
        button(more,'resetPresets','펜 설정 초기화',()=>{if(!confirm('펜 1~4와 도형 설정만 초기화할까요? 기존 판서는 유지됩니다.'))return;finish(false);presetData=defaultPresets();
            // (추가) 명시적 초기화에서만 손상된 설정을 대체한다.
            try{presetRaw=store.getItem(presetStorageKey);presetBlocked=false;presetWarning='';persistPresets();}catch{presetBlocked=true;presetWarning='프리셋 저장 불가 · 임시 사용';}
            ({color,width}=styleFor(presetKey(tool)||lastInk));refresh();});
        const help=el('div','yja-help','1~4 즐겨찾기 · P 펜 · H 형광펜 · E 지우개 · V 편집 · A 올가미 · R 읽기 · L 포인터 · G 자동 도형 · I 직선 · B 사각형 · J 화살표 · O 타원 · W 자동 화살표 · 회로: R 회전 · X 반전 · Ctrl+D 복제 · Delete 삭제 · Space 일시 탐색 · Esc 취소/도형 해제/읽기');more.append(help);
        const shortcuts={p:'pen',r:'select',e:'eraser',h:'highlight',l:'laser',v:'edit',a:'lasso',t:'text'};
        const shapeShortcuts={g:'auto',i:'line',b:'rect',j:'arrow',o:'circle',w:'elbow'};
        for(const [k,t] of [...Object.entries(shortcuts),...Object.entries(shapeShortcuts)]){const b=buttons.get(t==='auto'?'autoShape':t);b.setAttribute('aria-keyshortcuts',k.toUpperCase());b.title+=' · '+k.toUpperCase()+' 키';}
        const dock = el('select');
        dock.setAttribute('aria-label', '도구 위치');
        for (const [v, t] of [['top', '위쪽'], ['right', '오른쪽'], ['left', '왼쪽'], ['bottom', '아래쪽'], ['float','자유 이동']]) {
            const o = el('option', '', t);
            o.value = v;if(v==='float')o.disabled=true;
            dock.append(o);
        }
        dock.value = ui.dataset.dock;
        dock.onchange = () => setDock(dock.value);
        more.append(dock);
        icons.board='M3 4h18v14H3z M8 22l4-4 4 4';
        // v25: opening an auxiliary board must not invalidate the chapter's coordinate basis.
        let boardReturn=null,boardPageBasis=null;
        const boardButton=button(mg,'board','판서노트',()=>{
            finish(false);clearLaser();selected.clear();
            if(board.hidden){
                boardReturn={x:window.scrollX,y:window.scrollY};
                if(pageEnabled)boardPageBasis={height:virtualPageRect().height,end:lessonEnd()};
                board.hidden=false;boardNav.hidden=false;fitBoard();
                showBoardTop();if(tool==='select')setTool(lastInk);
            }else{
                board.hidden=true;boardNav.hidden=true;boardPageBasis=null;
                if(boardReturn&&typeof window.scrollTo==='function'){const back=boardReturn;window.scrollTo({left:back.x,top:back.y,behavior:'instant'});requestAnimationFrame(()=>window.scrollTo({left:back.x,top:back.y,behavior:'instant'}));}
                boardReturn=null;
            }
            boardButton.setAttribute('aria-pressed',String(!board.hidden));render();schedule();
        });
        // 페이지 관리 UI는 판서 앵커 밖에 배치한다.
        const boardLabel=el('strong','yja-board-count');boardLabel.setAttribute('aria-live','polite');boardNav.append(boardLabel);
        const pageSelect=el('select');pageSelect.setAttribute('aria-label','판서노트 페이지');boardNav.append(pageSelect);
        const navButton=(label,fn)=>{const b=el('button','',label);b.type='button';b.setAttribute('aria-label',label);b.addEventListener('click',fn);boardNav.append(b);return b;};
        // v46: 판서노트는 화면 아래 끝까지 채우고, 교재로 돌아가는 버튼을 맨 앞에 크게 둔다.
        const backToLesson=navButton('교재로 돌아가기',()=>{if(!board.hidden)boardButton.click();});
        backToLesson.classList.add('yja-board-back');backToLesson.textContent='← 교재로 돌아가기';
        const saveThis=navButton('현재 판서노트 저장',()=>openOutput('board'));saveThis.classList.add('yja-board-save');saveThis.title='지금 판서노트를 그림(PNG) 또는 PDF로 저장';
        const saveAll=navButton('전체 판서노트 저장',()=>openOutput('courseBoards'));saveAll.classList.add('yja-board-save');saveAll.title='이 강좌 모든 장의 판서노트를 그림(PNG) 또는 PDF로 저장';
        // v52: 판서노트 화면에서 바로 되돌리기·다시 실행·선택 삭제
        const boardUndo=navButton('되돌리기',()=>history(false));boardUndo.classList.add('yja-board-edit');boardUndo.textContent='↶ 되돌리기';boardUndo.title='마지막 판서 되돌리기 (Ctrl+Z)';
        const boardRedo=navButton('다시 실행',()=>history(true));boardRedo.classList.add('yja-board-edit');boardRedo.textContent='↷ 다시 실행';boardRedo.title='되돌린 판서 다시 실행';
        const boardDel=navButton('선택 삭제',()=>{if(!['edit','lasso'].includes(tool))return;deleteSelection();});boardDel.classList.add('yja-board-edit','yja-board-del');boardDel.textContent='✕ 선택 삭제';boardDel.title='편집 도구로 고른 판서·그림 삭제 (Delete)';
        boardNav.yjaSync=()=>{boardUndo.disabled=buttons.get('undo').disabled;boardRedo.disabled=buttons.get('redo').disabled;boardDel.disabled=buttons.get('deleteSelection').disabled||!['edit','lasso'].includes(tool);};
        function fitBoard(){if(board.hidden)return;const grid=board.querySelector('.yja-board-grid');if(!grid)return;
            const vh=document.documentElement.clientHeight,pad=board.offsetHeight-grid.offsetHeight;
            grid.style.height=Math.max(320,vh-boardNav.offsetHeight-pad)+'px';}
        window.addEventListener('resize',()=>{if(!board.hidden){fitBoard();render();showBoardTop();}});
        // 교재의 부드러운 스크롤(scroll-behavior:smooth)이 판서 화면 갱신에 끊겨 판서노트가 화면 밖에 남던 문제: 즉시 이동한다.
        function showBoardTop(){const go=()=>{if(board.hidden)return;const y=boardNav.getBoundingClientRect().top+window.scrollY;window.scrollTo({left:window.scrollX,top:y,behavior:'instant'});};go();requestAnimationFrame(()=>{go();setTimeout(go,120);});}
        const prevBoard=navButton('이전 판서노트',()=>switchBoard(boards[boards.findIndex(b=>b.id===activeBoard)-1]?.id));
        const nextBoard=navButton('다음 판서노트',()=>switchBoard(boards[boards.findIndex(b=>b.id===activeBoard)+1]?.id));
        const addBoard=navButton('새 판서노트',()=>{if(boards.length>=BOARD_LIMIT)return;const id=BOARD_FIRST+':'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));let n=1;while(boards.some(b=>b.name==='판서노트 '+n))n++;commit(strokes,[...boards,{id,name:'판서노트 '+n}],id);});
        const pageName=el('input');pageName.type='text';pageName.maxLength=60;pageName.setAttribute('aria-label','판서노트 이름');boardNav.append(pageName);
        const renameBoard=navButton('이름 변경',()=>{const name=pageName.value.trim();if(!name||name.length>60||/[\x00-\x1f\x7f]/.test(name)){boardLabel.textContent='이름은 1~60자';return;}if(name===boards.find(b=>b.id===activeBoard).name)return;commit(strokes,boards.map(b=>b.id===activeBoard?{...b,name}:b));});
        const deleteBoard=navButton('판서노트 삭제',()=>{if(boards.length<=1)return;const i=boards.findIndex(b=>b.id===activeBoard),id=activeBoard;if(!confirm('이 판서노트와 해당 판서를 삭제할까요? 실행 취소할 수 있습니다.'))return;const next=boards.filter(b=>b.id!==id);commit(strokes.filter(s=>s.anchor!==id),next,next[Math.min(i,next.length-1)].id);});
        pageSelect.onchange=()=>switchBoard(pageSelect.value);
        pageName.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();renameBoard.click();}});
        function syncBoard(){for(const k of [...anchors.keys()])if(isBoardId(k))anchors.delete(k);board.dataset.yjaAnchor=activeBoard;anchors.set(activeBoard,board);
            const i=boards.findIndex(b=>b.id===activeBoard);pageSelect.replaceChildren(...boards.map((b,j)=>{const o=el('option','',`${j+1}. ${b.name}`);o.value=b.id;return o;}));pageSelect.value=activeBoard;pageName.value=boards[i].name;boardLabel.textContent=`판서노트 ${i+1} / ${boards.length}`;prevBoard.disabled=i===0;nextBoard.disabled=i===boards.length-1;addBoard.disabled=boards.length>=BOARD_LIMIT;deleteBoard.disabled=boards.length<=1;
        }
        function switchBoard(id){if(id===activeBoard||!boards.some(b=>b.id===id))return;finish(false);clearLaser();selected.clear();activeBoard=id;syncBoard();save();render();schedule();}
        boardButton.setAttribute('aria-pressed','false');
        icons.output='M7 8V3h10v5 M7 17H4V9h16v8h-3 M7 14h10v7H7z M16 11h1';
        button(mg,'output','출력',()=>openOutput());
        button(more,'fullscreen','전체 화면',async()=>{try{if(document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen();}catch(e){status('전체 화면 제한 · 브라우저 F11 사용',true);}});
        document.addEventListener('fullscreenchange',()=>{const b=buttons.get('fullscreen'),name=document.fullscreenElement?'전체 해제':'전체 화면';b.querySelector('small').textContent=name;b.setAttribute('aria-label',name);});
        const diagButton=button(more,'diagnostic','입력 진단',()=>{panel.hidden=!panel.hidden;diagButton.setAttribute('aria-expanded',String(!panel.hidden)); updateDiag();});
        diagButton.setAttribute('aria-expanded','false');
        const panel=el('div','yja-diagnostic');panel.hidden=true;document.body.append(panel);
        const dt=el('div','yja-diag-title','입력 장치 진단');const dc=el('button','','닫기');dc.type='button';dc.onclick=()=>{panel.hidden=true;diagButton.setAttribute('aria-expanded','false');};dt.append(dc);panel.append(dt);
        const dr=el('pre','yja-diag-readout');panel.append(dr);
        const mockLabel=el('label');const mock=el('input');mock.type='checkbox';mockLabel.append(mock,document.createTextNode(' 마우스 필압 모의 시험'));panel.append(mockLabel);
        const mockRange=el('input');mockRange.type='range';mockRange.min='0';mockRange.max='100';mockRange.value='50';mockRange.setAttribute('aria-label','모의 필압');mockRange.disabled=true;panel.append(mockRange);
        const mockText=el('div','','모의 필압: 꺼짐');panel.append(mockText);
        const mockUpdate=()=>{mouseMock=mock.checked?Number(mockRange.value)/100:null;mockRange.disabled=!mock.checked;mockText.textContent=mouseMock===null?'모의 필압: 꺼짐':'모의 필압: '+mouseMock.toFixed(2)+' (실제 펜 아님)';};mock.onchange=mockUpdate;mockRange.oninput=mockUpdate;
        const resetDiag=el('button','','측정 초기화');resetDiag.type='button';resetDiag.onclick=()=>{Object.assign(diagnostic,{type:'—',raw:0,used:0,min:1,max:0,events:0,button:0,buttons:0,tiltX:0,tiltY:0});updateDiag();};panel.append(resetDiag);
        function updateDiag(){if(panel.hidden)return;dr.textContent=`장치: ${diagnostic.type}
원시 필압: ${diagnostic.raw.toFixed(3)}
적용 필압: ${diagnostic.used.toFixed(3)}
범위: ${diagnostic.events?diagnostic.min.toFixed(3)+' ~ '+diagnostic.max.toFixed(3):'—'}
이벤트: ${diagnostic.events}
button/buttons: ${diagnostic.button}/${diagnostic.buttons}
기울기 X/Y: ${diagnostic.tiltX}/${diagnostic.tiltY}
입력: ${inputMode==='both'?'펜+마우스':'펜만 판서'}`;}
        function recordInput(e,p,refreshNow=true){const type=e.pointerType||'unknown';if(diagnostic.type!==type){diagnostic.min=1;diagnostic.max=0;diagnostic.events=0;}Object.assign(diagnostic,{type,raw:Number(e.pressure)||0,used:p,button:e.button,buttons:e.buttons,tiltX:e.tiltX||0,tiltY:e.tiltY||0});diagnostic.min=Math.min(diagnostic.min,p);diagnostic.max=Math.max(diagnostic.max,p);diagnostic.events++;if(refreshNow)updateDiag();}
        function downloadRaw(raw,suffix=''){const b=new Blob([raw],{type:'application/json'}),u=URL.createObjectURL(b),a=el('a');a.href=u;a.download='판서-'+chapter.replace(/[^\w-]/g,'_')+suffix+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
        button(more, 'export', '내보내기', () => downloadRaw(serializedPayload()));
        if(inkCfg){icons.inkDays='M4 5h16v15H4z M4 9h16 M8 3v4 M16 3v4 M8 13h3 M8 16h6';button(more,'inkDays','지난 판서',()=>inkDays()).title='나스에 날짜별로 저장된 이 장의 판서 불러오기';}
        const file = el('input');
        file.type = 'file';
        file.accept = '.json,application/json';
        file.hidden = true;
        more.append(file);
        button(more, 'import', '불러오기', () => file.click());
        file.onchange = async () => { try {
            const f = file.files[0];
            if (!f)
                return;
            if (f.size > 15e6)
                throw Error('파일이 너무 큽니다');
            const before=strokes,beforeBoards=boards,beforeActive=activeBoard;
            const next = validate(JSON.parse(await f.text()));
            if(live||before!==strokes||beforeBoards!==boards||beforeActive!==activeBoard)throw Error('읽는 동안 판서가 변경되었습니다. 다시 불러오세요.');
            if (!confirm('이 장의 현재 판서를 가져온 데이터로 교체할까요?'))
                return;
            // Only a known corrupt startup record is replaceable; never overwrite another tab.
            if(corruptRaw!==null&&storageBlocked){
                if(!confirm('오류 원본을 별도 보존하고 복구할까요?'))return;
                const archive=key+':recovery';
                if(store.getItem(key)!==corruptRaw)throw Error('다른 탭에서 변경된 원본 · 복구 중단');
                const previous=store.getItem(archive);
                if(previous!==null&&previous!==corruptRaw)throw Error('기존 복구 원본 존재 · 오류 원본 백업 후 별도 확인 필요');
                store.setItem(archive,corruptRaw);
                if(store.getItem(archive)!==corruptRaw||store.getItem(key)!==corruptRaw)throw Error('오류 원본 보존 확인 실패 · 복구 중단');
                storageBlocked=false;
            }
            commit(next.strokes,next.boards,next.activeBoard,next.gaps);
            if(!saveFailed){corruptRaw=null;refreshRecovery();status('가져오기 완료');}
        }
        catch (e) {
            status('가져오기 실패: ' + e.message, true);
        }
        finally {
            file.value = '';
        } };
        button(more, 'trash', '전체 삭제', () => { if (strokes.length && confirm('이 장의 판서를 모두 삭제할까요? 실행 취소가 가능합니다.'))
            commit([]); });
        // v12: compact recovery actions remain visible even while folded.
        const recovery=el('div','yja-recovery');recovery.hidden=true;ui.append(recovery);
        const recoveryText=el('div','yja-recovery-text');recoveryText.setAttribute('role','alert');recovery.append(recoveryText);
        const retry=button(recovery,'retrySave','저장 재시도',()=>{save();refresh();});
        button(recovery,'backupNow','긴급 백업',()=>buttons.get('export').click());
        const rawBackup=button(recovery,'rawBackup','오류 원본 백업',()=>{if(corruptRaw!==null)downloadRaw(corruptRaw,'-오류원본');});
        const sessionInfo=el('div','yja-help yja-session-info');more.append(sessionInfo);
        const info = el('div', 'yja-status', '읽기');
        info.setAttribute('role', 'status');
        ui.append(info);
        // v40: frequent style controls first; keep DOM and keyboard navigation in the same order.
        cg.classList.remove('yja-sep');
        cg.prepend(widths);
        ui.insertBefore(cg,g);
        g.classList.add('yja-primary-group');
        const utilityGroup=el('div','yja-group yja-utility-group');
        for(const id of ['laser','input','lasso','gap','deleteSelection'])utilityGroup.append(buttons.get(id));
        buttons.get('deleteSelection').querySelector('small').textContent='삭제';
        ui.insertBefore(ug,shapeGroup);
        ui.insertBefore(utilityGroup,mg);
        if(pageButton)ui.insertBefore(pageButton.parentElement,mg);
        more.prepend(compactButton);
        fold.querySelector('small').textContent='도구';
        autoButton.querySelector('small').textContent='자동';
        axisButton.querySelector('small').textContent='정렬';
        // v66: 칸별 접기 — 자주 쓰는 것(도구·색·굵기·도형·회로·빠른 펜)은 펼쳐 두고, 나머지(색 더보기·설정·기타)는 접어 둔다.
        //      칸 이름을 누르면 접고 펼치며, 누른 결과는 이 브라우저에 기억한다(yja-ui-sections:v1).
        const SEC_KEY='yja-ui-sections:v1';let secState={};try{secState=JSON.parse(localStorage.getItem(SEC_KEY)||'{}')||{};}catch{}
        function section(key,title,defOpen){
            const box=el('div','yja-sec');box.dataset.sec=key;
            const head=el('button','yja-sec-head');head.type='button';head.append(el('span','yja-sec-title',title));
            const body=el('div','yja-sec-body');box.append(head,body);
            const set=(open,persist=true)=>{box.dataset.open=String(open);head.setAttribute('aria-expanded',String(open));head.title=(open?'접기':'펼치기')+' · '+title;
                if(persist){secState[key]=open;try{localStorage.setItem(SEC_KEY,JSON.stringify(secState));}catch{}}};
            box.yjaSet=set;head.addEventListener('click',()=>set(box.dataset.open!=='true'));
            set(typeof secState[key]==='boolean'?secState[key]:defOpen,false);
            return {box,body,head};
        }
        // 도구: 읽기·펜·형광펜·지우개·텍스트·편집 + 포인터·올가미·삭제
        for(const id of ['laser','lasso','deleteSelection'])g.append(buttons.get(id));g.classList.add('yja-tool-grid');
        // 색: 기본 8색은 펼쳐 두고, 나머지 12색·직접 고르기·불투명도는 '색 더보기'로
        const BASIC_COLORS=['#25262b','#c93649','#2364b5','#23734e','#d76b27','#d69e16','#8a5a2b','#ffffff'];
        const sw2=el('div','yja-swatches yja-swatches-more');
        for(const [c,b] of colorButtons)if(!BASIC_COLORS.includes(c))sw2.append(b);
        for(const c of BASIC_COLORS){const b=colorButtons.find(x=>x[0]===c)?.[1];if(b)sw.append(b);}
        const secColor=section('color','색',true);secColorDot=el('i','yja-sec-dot');secColor.head.append(secColorDot);secColor.body.append(sw);
        const secWidth=section('width','굵기',true);secWidthText=el('b','yja-sec-val');secWidth.head.append(secWidthText);secWidth.body.append(widths,erasers);
        const secShape=section('shape','도형',true);const shapeGrid=el('div','yja-group yja-shape-grid');
        for(const id of ['line','arrow','arrow2','rect','circle','diamond','elbow','autoShape'])shapeGrid.append(buttons.get(id));   // v67: 배선은 회로 칸으로
        secShape.body.append(shapeGrid);
        const secSym=section('sym','회로',true);secSym.body.append(symGroup);
        const secPreset=section('preset','빠른 펜',true);secPreset.body.append(pg);
        const secColor2=section('color2','색 더보기',false);secColor2.body.append(sw2,customLabel,opacityLabel);
        const secEtc=section('etc','설정·기타',false);
        const etcTop=el('div','yja-group yja-etc-group');etcTop.append(buttons.get('input'),buttons.get('axisSnap'));
        if(pageButton){const sg=pageButton.parentElement;etcTop.append(pageButton);sg.remove();}
        more.hidden=false;compactButton.hidden=true;buttons.get('more').hidden=true;secEtc.body.append(etcTop,more);
        cg.remove();shapeGroup.remove();
        // 배치: 도구 → 취소·복원·숨김 → 색 → 굵기 → 도형 → 회로 → 빠른 펜 → 색 더보기 → 설정·기타 → (복구) → 출력 → 상태
        for(const n of [g,ug,secColor.box,secWidth.box,secShape.box,secSym.box,secPreset.box,secColor2.box,secEtc.box,utilityGroup,recovery,mg,info])ui.append(n);
        function status(t, w = false) { if(info.textContent!==t){info.textContent = t;info.title=t;} info.dataset.warn = String(w); }   // v70: 한 줄 고정(CSS) — 글 길이에 따라 도구함 높이·배율이 바뀌지 않게
        function refreshRecovery(){recovery.hidden=!saveFailed;retry.disabled=storageBlocked;rawBackup.hidden=corruptRaw===null;recoveryText.textContent=storageBlocked?(corruptRaw!==null?'오류 원본 백업 · 정상 JSON 불러오기 가능':'저장 충돌/읽기 오류 · 백업 후 새로고침'):'저장 실패 · 재시도 또는 백업';}
        function payload() { return { schema: SCHEMA, course, chapter, revision, strokes, boards, activeBoard, ...(gaps.length?{gaps}:{}) }; }
        function validate(o) { if (!o || o.schema !== SCHEMA || o.course !== course || o.chapter !== chapter || o.revision !== revision || !Array.isArray(o.strokes) || o.strokes.length > LIMIT)
            throw Error('스키마 또는 교재/장/개정 ID 불일치'); const pageData=validateBoards(o.boards,o.activeBoard),validBoardIds=new Set(pageData.boards.map(b=>b.id)),gapData=validateGaps(o.gaps),gapIds=new Set(gapData.map(g=>g.id)); let total = 0; const ids = new Set(); const validated=o.strokes.map(s => { if (!s || typeof s.id !== 'string' || s.id.length > 100 || ids.has(s.id) || !(isBoardId(s.anchor)?validBoardIds.has(s.anchor):isGapId(s.anchor)?gapIds.has(s.anchor):anchors.has(s.anchor)) || !drawTools.includes(s.tool) || (s.tool==='text'&&(!validText(s.text)||(s.sourceText!==undefined&&!validText(s.sourceText)))) || (s.tool==='image'&&!validImageSrc(s.src)) || (s.tool==='sym'&&(!validKind(s.kind)||(s.rot!==undefined&&![0,1,2,3].includes(s.rot))||(s.flip!==undefined&&typeof s.flip!=='boolean')||!validN(s.kind,s.n))) || (WIRES.includes(s.tool)&&(!ROUTES.includes(s.route)||(s.m!==undefined&&!(Number.isFinite(s.m)&&s.m>=0&&s.m<=1))||(s.da!==undefined&&!PIN_DIRS.includes(s.da))||(s.db!==undefined&&!PIN_DIRS.includes(s.db)))) || !validColor(s.color) || (s.opacity!==undefined&&!validOpacity(s.opacity)) || !Number.isFinite(s.width) || s.width < 1 || s.width > 20 || !Array.isArray(s.layout) || s.layout.length < 2 || s.layout.length > 100 || !s.layout.every(Number.isFinite) || !Array.isArray(s.points) || !s.points.length || s.points.length > POINT_LIMIT || (total += s.points.length) > TOTAL_POINTS || (!['pen', 'highlight'].includes(s.tool) && s.points.length !== 2))
            throw Error('잘못된 판서 데이터'); ids.add(s.id); return { id: s.id, anchor: s.anchor, tool: s.tool, color: s.color, width: s.width, ...(s.opacity===undefined?{}:{opacity:s.opacity}), layout: s.layout.slice(), smooth: s.smooth === true, ...(s.tool==='text'?{text:s.text,...(s.sourceText===undefined?{}:{sourceText:s.sourceText})}:{}), ...(s.tool==='image'?{src:s.src}:{}), ...(s.tool==='sym'?{kind:s.kind,...(s.rot?{rot:s.rot}:{}),...(s.flip?{flip:true}:{}),...(s.n?{n:{...s.n}}:{})}:{}), ...(WIRES.includes(s.tool)?{route:s.route,...(s.m!==undefined&&s.m!==.5?{m:s.m}:{}),...(s.da?{da:s.da}:{}),...(s.db?{db:s.db}:{})}:{}), points: s.points.map(p => { if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite) || p[0] < 0 || p[0] > 1 || p[1] < 0 || p[1] > 1 || p[2] < 0 || p[2] > 1)
                throw Error('잘못된 좌표'); return p.slice(); }) }; }); return {...pageData,gaps:gapData,strokes:validated}; }
        // v12: retain the exact loaded value; never silently replace a changed or corrupt record.
        let storedRaw = null, corruptRaw = null, inherited = 0;
        try {
            const raw = store.getItem(key); storedRaw = raw;
            if (raw !== null){try{const loaded=validate(JSON.parse(raw));({strokes,boards,activeBoard,gaps}=loaded);}catch(e){corruptRaw=raw;throw e;}}
            else if(!serverManaged){
                // v55: 교재 내용이 바뀌면(개정) 저장 이름이 달라져 그 쪽 판서가 모두 안 보였다. 같은 장의 이전 개정 판서를 이어받는다.
                //      이전 개정 저장값은 지우지 않는다(백업). 바뀐 부분 위의 판서는 기존 배치 검사가 그대로 숨긴다.
                const prefix=key.slice(0,key.indexOf('['));let best=null;
                try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!k||!k.startsWith(prefix)||k===key)continue;
                    try{const a=JSON.parse(k.slice(prefix.length));if(!Array.isArray(a)||a[0]!==course||a[1]!==chapter)continue;
                        const d=validate({...JSON.parse(localStorage.getItem(k)),revision});if(!best||d.strokes.length>best.strokes.length)best=d;}catch{}}}catch{}
                if(best&&best.strokes.length){({strokes,boards,activeBoard,gaps}=best);inherited=best.strokes.length;}
            }
            syncBoard();syncGaps();
        }
        catch (e) {
            saveFailed = true;
            status('저장소/기존 데이터 오류 · 내보내기 권장', true);
        }
        let storageBlocked = saveFailed;
        if(storageBlocked)syncBoard();
        if(inherited&&!saveFailed)setTimeout(()=>status(`교재가 바뀌어 이전 판의 판서 ${inherited}개를 이어받음 · 바뀐 부분 위 판서는 숨김`),600);
        function save() { dataRev++; dirty = true; if (storageBlocked) {
            saveFailed = true;
            return;
        } const started=globalThis.performance?.now?.()??Date.now();saveAttempts++;try {
            if (store.getItem(key) !== storedRaw) { storageBlocked = true; saveFailed = true; return; }
            const raw = serializedPayload();
            store.setItem(key, raw); storedRaw = raw;
            // Read back to detect an immediate conflicting write; not atomic across tabs.
            if(store.getItem(key)!==raw){storageBlocked=true;saveFailed=true;return;}
            saveSuccesses++;dirty = false;corruptRaw=null;
            saveFailed = false;
        }
        catch (e) {
            saveFailed = true;
        } finally {lastSaveMs=(globalThis.performance?.now?.()??Date.now())-started;if(serverManaged)window.dispatchEvent(new Event('yja-server-change'));} }
        // Retry only unsaved committed data. Never recreate an externally changed record.
        function flushPending(){if(dirty&&!storageBlocked){save();refresh();}}
        function snapshot(){return {strokes,boards,activeBoard,gaps};}
        function commit(next,nextBoards=boards,nextActive=activeBoard,nextGaps=gaps) { const pageChange=nextBoards!==boards||nextActive!==activeBoard;if(pageChange){finish(false);clearLaser();selected.clear();}historyStore.record(snapshot()); strokes = next; boards=nextBoards;activeBoard=nextActive;if(nextGaps!==gaps){gaps=nextGaps;selected.clear();syncGaps();}if(pageChange)syncBoard();save(); render(); }
        function history(forward) { finish(false);clearLaser(); selected.clear(); const prev=historyStore.step(forward,snapshot());if(!prev){render();return;}({strokes,boards,activeBoard,gaps=[]}=prev);syncBoard();syncGaps();save(); render(); }
        // v24: transient tool re-selection returns to the most recent free ink.
        function toggleTransient(t){setTool(tool===t?lastInk:t);}
        function setTool(t,mode='free') { if(t!=='select'&&ui.dataset.collapsed==='true'){ui.dataset.collapsed='false';fold.setAttribute('aria-expanded','true');} finish(false); clearLaser(); navHeld=false; if(!(['edit','lasso'].includes(tool)&&['edit','lasso'].includes(t)))selected.clear(); tool = t; if(t!=='eraser')showRing(null,false); autoShape=t==='pen'&&mode==='auto';highlightShape=t==='highlight'?mode:'free'; drawSelection();
            const k=presetKey(t);if(k){lastInk=k;({color,width}=styleFor(k));}
            if (t !== 'select') visible = true; refresh(); fitFloat(); }
        function setNavigation(v){if(navHeld===v)return;finish(false);clearLaser();navHeld=v;drawSelection();refresh();}
        function refresh() { if(pageButton){pageButton.querySelector('small').textContent=pageMode?'전체 판서':'절별 판서';pageButton.setAttribute('aria-label',pageMode?'전체 판서':'절별 판서');pageButton.setAttribute('aria-pressed',String(pageMode));document.body.classList.toggle('yja-page-drawing',tool!=='select'&&visible&&!navHeld);document.body.classList.toggle('yja-page-pen-only',inputMode==='pen');} const hs=historyStore.stats();sessionInfo.textContent=(inkState?inkLabel()+' · ':'')+`이력 ${hs.undo}/${hs.redo} · 보존 좌표 ${hs.points.toLocaleString('ko-KR')}/300,000 · 오래된 이력 정리 ${hs.evicted}회 · 저장 ${saveSuccesses}/${saveAttempts} · ${lastSaveMs.toFixed(1)}ms`; modeReadout.textContent=!visible?'판서 숨김':navHeld?'일시 탐색':tool==='select'?'읽기 모드':(tool==='pen'&&autoShape?'자동 도형':tool==='highlight'&&highlightShape!=='free'?'형광펜 · '+shapeNames[highlightShape]:(tool==='sym'?'회로 · '+SYMBOLS[symKind].name:buttons.get(tool).getAttribute('aria-label')))+' · '+(inputMode==='pen'?'펜만':'펜+마우스');modeReadout.dataset.active=String(tool!=='select'&&visible&&!navHeld); refreshRecovery(); buttons.get('autoShape').setAttribute('aria-pressed',String(autoShape&&tool==='pen'||tool==='highlight'&&highlightShape==='auto'));buttons.get('axisSnap').setAttribute('aria-pressed',String(axisSnap));refreshPresets(); const currentOpacity=styleFor(presetKey(tool)||lastInk).opacity??defaultOpacity(presetKey(tool)||lastInk);customColor.value=color;opacityRange.value=String(Math.round(currentOpacity*100));opacityText.textContent='불투명도 '+Math.round(currentOpacity*100)+'%'; range.value=String(width);wl.textContent='굵기 '+width; for(const [n,b] of widthButtons)b.setAttribute('aria-pressed',String(n===width)); if(!external){host.classList.toggle('yja-drawing', tool !== 'select' && visible && !navHeld); host.classList.toggle('yja-pen-only',inputMode==='pen');} modeButton.querySelector('small').textContent=inputMode==='both'?'혼합':'펜만';modeButton.setAttribute('aria-pressed',String(inputMode==='pen'));modeButton.setAttribute('aria-label',inputMode==='both'?'펜+마우스':'펜만 판서'); updateDiag(); layer.toggleAttribute('hidden', !visible); if(gapGuide&&tool!=='gap'&&!gapGuide.hidden)gapGuide.hidden=true; for (const t of ['select', 'edit', 'lasso', 'gap', 'eraser', 'laser', ...drawTools.filter(t=>t!=='image')])
            buttons.get(t).setAttribute('aria-pressed', String((t === tool && !(t==='pen'&&autoShape))||(tool==='highlight'&&['line','rect','arrow','circle'].includes(t)&&highlightShape===t))); buttons.get('eye').setAttribute('aria-pressed', String(!visible)); for (const [c, b] of colorButtons)
            b.setAttribute('aria-pressed', String(c === color)); for(const [k,b2] of symButtons)b2.setAttribute('aria-pressed',String(tool==='sym'&&symKind===k));syncLines?.(); if(secColorDot)secColorDot.style.background=color; if(secWidthText)secWidthText.textContent=String(width); buttons.get('undo').disabled = !undo.length; buttons.get('redo').disabled = !redo.length; buttons.get('deleteSelection').disabled=!selected.size||!visible||navHeld; boardNav.yjaSync?.(); const name = buttons.get(tool).textContent; status(saveFailed ? '저장 불가 · JSON 내보내기' : (!visible ? '판서 숨김' : navHeld ? '일시 탐색 · Space 해제' : name + ' · ' + strokes.length + '개' + (autoShape&&tool==='pen'?' · 자동 도형':tool==='highlight'&&highlightShape!=='free'?' · '+shapeNames[highlightShape]:'') + (axisSnap&&(autoShape&&tool==='pen'||['line','arrow'].includes(tool)||tool==='highlight'&&['auto','line','arrow'].includes(highlightShape))?' · 축 정렬':'') + (['edit','lasso'].includes(tool) ? (selected.size?' · 선택 '+selected.size+'개':tool==='lasso'?' · 영역 그리기':' · 획 선택'):'') + (layoutHidden ? ' · 배치 변경 숨김 ' + layoutHidden : '') + (inkState ? ' · ' + inkLabel() : '')), saveFailed || layoutHidden > 0 || inkState?.t==='err'); }
        // v61: 나스 저장 (강사 화면에서만)
        let inkPending=null,inkTimer=0,inkBusy=false,inkAgain=false,inkLoading=!!inkCfg,inkState=inkCfg?{t:'load'}:null,inkDb=null;
        function idb(){return inkDb||(inkDb=new Promise((ok,no)=>{const r=indexedDB.open('yja-ink',1);r.onupgradeneeded=()=>r.result.createObjectStore('pending');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);}));}
        async function idbOp(mode,fn){const db=await idb();return new Promise((ok,no)=>{const tx=db.transaction('pending',mode),q=fn(tx.objectStore('pending'));tx.oncomplete=()=>ok(q?.result);tx.onerror=()=>no(tx.error);tx.onabort=()=>no(tx.error);});}
        const idbGet=k=>idbOp('readonly',st=>st.get(k)),idbPut=(k,v)=>idbOp('readwrite',st=>st.put(v,k)),idbDel=k=>idbOp('readwrite',st=>st.delete(k));
        const gzip=raw=>new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
        const gunzip=buf=>new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
        function inkParams(extra={}){return new URLSearchParams({_wpnonce:inkCfg.nonce,course:inkCfg.course,ks:key.slice(0,key.indexOf(':')),kc:course,kch:chapter,kr:revision,...extra});}
        function inkLabel(){if(!inkState)return '';const t=inkState.t;return t==='load'?'나스 불러오는 중':t==='wait'?'나스 저장 대기':t==='ok'?'나스 저장 '+new Date(inkState.at).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}):'나스 연결 안 됨 · 이 PC에 보관 중';}
        function inkQueue(raw){
            inkPending=raw;inkState={t:'wait'};
            idbPut(key,{raw,at:Date.now()}).catch(e=>console.warn('YJA ink idb',e));
            clearTimeout(inkTimer);inkTimer=setTimeout(inkFlush,1200);
        }
        async function inkFlush(){
            if(!inkCfg||!inkPending)return;if(inkBusy){inkAgain=true;return;}
            const raw=inkPending;inkBusy=true;clearTimeout(inkTimer);
            try{
                const fd=new FormData();for(const [k,v] of inkParams({action:'yj_ink_save'}))fd.append(k,v);fd.append('blob',await gzip(raw),'ink.json.gz');
                const r=await fetch(inkCfg.ajax,{method:'POST',body:fd,credentials:'same-origin',cache:'no-store'});let j=null;try{j=await r.json();}catch{}
                if(!r.ok||!j?.ok)throw Error(j?.error||('HTTP '+r.status));
                inkState={t:'ok',at:Date.now(),day:j.day};
                if(inkPending===raw){inkPending=null;idbDel(key).catch(()=>{});}   // 그사이 새 판서가 없으면 임시 보관 비움
            }catch(e){
                console.warn('YJA ink save',e);if(inkState?.t!=='err')status('나스에 저장하지 못했습니다 · 이 PC에 보관하고 다시 시도합니다',true);
                inkState={t:'err'};clearTimeout(inkTimer);inkTimer=setTimeout(inkFlush,15000);
            }finally{inkBusy=false;refresh();if(inkAgain){inkAgain=false;inkFlush();}}
        }
        async function inkFetch(extra={}){
            const r=await fetch(inkCfg.ajax+'?'+inkParams({action:'yj_ink_load',...extra}),{credentials:'same-origin',cache:'no-store'});
            if(r.status===204)return null;if(!r.ok)throw Error('HTTP '+r.status);
            return {raw:await gunzip(await r.arrayBuffer()),inherited:r.headers.get('X-Ink-Inherited')==='1',day:r.headers.get('X-Ink-Day')||''};
        }
        function applyInk(raw,inherit){
            const o=JSON.parse(raw),v=validate(inherit?{...o,revision}:o);
            finish(false);clearLaser();selected.clear();historyStore.clear();
            ({strokes,boards,activeBoard,gaps}=v);syncBoard();syncGaps();
            const now=serializedPayload();inkMem.set(key,now);storedRaw=now;saveFailed=false;dirty=false;render();return now;
        }
        async function inkStart(){
            try{navigator.storage?.persist?.();}catch{}
            let pend=null,srv=null,err=null;
            try{pend=await idbGet(key);}catch(e){console.warn('YJA ink idb',e);}
            try{srv=await inkFetch();}catch(e){err=e;}
            inkLoading=false;
            try{
                if(pend?.raw){applyInk(pend.raw,false);inkPending=storedRaw;inkFlush();}             // 올리지 못한 판서가 가장 최신
                else if(srv){const now=applyInk(srv.raw,srv.inherited);inkState={t:'ok',at:Date.now()};if(srv.inherited){inkPending=now;inkFlush();}}
                else if(!err){inkState={t:'ok',at:Date.now()};if(strokes.length||gaps.length||boards.length>1){inkPending=serializedPayload();inkFlush();}}   // 처음: 이 PC 판서를 나스로 옮김
            }catch(e){console.warn('YJA ink load',e);status('나스 판서를 읽지 못했습니다 · 내보내기 권장',true);}
            if(err){inkState={t:'err'};status('나스에 연결하지 못했습니다 · 이 PC 판서로 계속하고 연결되면 올립니다',true);clearTimeout(inkTimer);inkTimer=setTimeout(()=>{if(!inkPending)inkPending=serializedPayload();inkFlush();},15000);}
            refresh();
        }
        async function inkDays(){
            document.querySelector('.yja-ink-days')?.remove();
            const box=el('div','yja-ink-days');box.setAttribute('role','dialog');box.setAttribute('aria-label','지난 판서 불러오기');
            const close=el('button','yja-ink-close','닫기');close.type='button';close.addEventListener('click',()=>box.remove());
            box.append(close,el('h3','','지난 판서 (나스)'),el('p','','날짜를 고르면 그날 마지막 판서로 바꿉니다. 지금 판서는 되돌리기로 돌아올 수 있습니다.'));
            const list=el('ul');box.append(list);document.body.append(box);
            try{
                const r=await fetch(inkCfg.ajax+'?'+inkParams({action:'yj_ink_days'}),{credentials:'same-origin',cache:'no-store'});const j=await r.json();
                if(!r.ok||!Array.isArray(j.days))throw Error(j?.error||'HTTP '+r.status);
                if(!j.days.length)list.append(el('li','','나스에 저장된 판서가 아직 없습니다.'));
                for(const d of j.days){const li=el('li'),b=el('button');b.type='button';
                    b.append(el('span','',d.day+(d.same?'':' · 이전 교재판')),el('small','',Math.max(1,Math.round(d.size/1024))+'KB'));
                    b.addEventListener('click',async()=>{try{if(live)return;const got=await inkFetch({day:d.day,tag:d.tag});if(!got)throw Error('없음');
                        const o=JSON.parse(got.raw),v=validate({...o,revision});commit(v.strokes,v.boards,v.activeBoard,v.gaps);box.remove();status(d.day+' 판서를 불러왔습니다 · 되돌리기로 이전 판서');}
                        catch(e){status('불러오지 못했습니다: '+(e?.message||e),true);}});
                    li.append(b);list.append(li);}
            }catch(e){list.append(el('li','','목록을 읽지 못했습니다: '+(e?.message||e)));}
        }
        // v60: 부분판서 — 교재 사이에 끼운 빈칸. 교재 판서는 빈칸이 없는 것처럼 잰 좌표(가상 좌표)로 저장·검사하고
        //      그릴 때만 빈칸 높이만큼 아래로 옮긴다. 그래서 빈칸을 끼우거나 접어도 기존 판서의 자리·배치 검사가 그대로다.
        function mapped(a){return typeof a==='string'&&!isBoardId(a)&&!isGapId(a);}
        function layerOrigin(){if(pageEnabled)return {left:-window.scrollX,top:-window.scrollY};const r=layer.getBoundingClientRect();return {left:r.left,top:r.top};}
        function validateGaps(list){
            if(list===undefined)return [];
            if(!Array.isArray(list)||list.length>GAP_LIMIT)throw Error('부분판서 빈칸 목록 오류');
            const seen=new Set();
            return list.map(g=>{if(!g||!isGapId(g.id)||seen.has(g.id)||!mapped(g.anchor)||g.anchor===PAGE_ANCHOR||!anchors.has(g.anchor)||!Number.isInteger(g.after)||g.after<0||g.after>100000||
                !Number.isFinite(g.w)||g.w<50||g.w>20000||!Number.isFinite(g.h)||g.h<40||g.h>20000||typeof g.open!=='boolean')throw Error('부분판서 빈칸 오류');
                seen.add(g.id);return {id:g.id,anchor:g.anchor,after:g.after,w:Math.round(g.w),h:Math.round(g.h),open:g.open};});
        }
        function contentWidth(sec){const cs=getComputedStyle(sec);return Math.max(1,sec.clientWidth-(parseFloat(cs.paddingLeft)||0)-(parseFloat(cs.paddingRight)||0));}
        function gapKids(sec){return [...sec.children].filter(c=>!c.classList.contains('yja-gap'));}
        function makeGapEl(id){
            const e=el('div','yja-gap');e.dataset.yjaGap=id;e.setAttribute('role','group');e.setAttribute('aria-label','부분판서 빈칸');
            const bar=el('div','yja-gap-bar');
            for(const [act,name] of [['toggle','접기'],['grow','늘리기'],['shrink','줄이기'],['remove','빈칸 지우기']]){
                const b=el('button','',name);b.type='button';b.dataset.act=act;b.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();gapAction(id,act,b);});bar.append(b);}
            e.append(bar);return e;
        }
        function syncGaps(){
            const want=new Set(gaps.map(g=>g.id));
            for(const [id,e] of gapEls)if(!want.has(id)){e.remove();gapEls.delete(id);anchors.delete(id);}
            const last=new Map();
            for(const g of gaps){
                let e=gapEls.get(g.id);if(!e){e=makeGapEl(g.id);gapEls.set(g.id,e);}
                anchors.set(g.id,e);
                const sec=anchors.get(g.anchor),kids=gapKids(sec),ref=kids[Math.min(g.after,kids.length-1)];
                if(!ref){if(e.parentElement!==sec)sec.append(e);}
                else{const at=last.get(ref)||ref;if(at.nextElementSibling!==e)at.after(e);last.set(ref,e);}
                e.dataset.open=String(g.open);
                const t=e.querySelector('[data-act=toggle]');t.textContent=g.open?'접기':'부분판서 펼치기';t.setAttribute('aria-expanded',String(g.open));
            }
            gapMetrics=null;updateGaps();
        }
        // 빈칸 높이는 끼운 때의 본문 너비 기준 비율로 유지한다. 앞뒤 여백이 겹치던 것은 그대로 겹치게(음수 여백) 해 빈칸 높이만큼만 밀린다.
        function updateGaps(){
            for(const g of gaps){const e=gapEls.get(g.id);if(!e)continue;
                if(e.hidden!==!visible)e.hidden=!visible;
                if(!visible)continue;
                let hp=0,mt=0,mb=0;
                if(g.open){
                    const sec=e.parentElement;hp=Math.max(40,Math.round(g.h*contentWidth(sec)/g.w));
                    if(!/flex|grid/.test(getComputedStyle(sec).display)){
                        // 연달아 끼운 빈칸은 한 덩어리로 본다: 맨 앞 빈칸이 앞 여백을, 맨 뒤 빈칸이 뒤 여백을 맡는다(접힌 빈칸은 건너뜀).
                        const m=(n,side)=>n?Math.max(0,parseFloat(getComputedStyle(n)[side])||0):0,isGap=n=>n?.classList.contains('yja-gap');
                        const walk=dir=>{let x=e[dir],open=false;while(isGap(x)){if(x.dataset.open==='true')open=true;x=x[dir];}return [x,open];};
                        const [prev,openBefore]=walk('previousElementSibling'),[next,openAfter]=walk('nextElementSibling'),m1=m(prev,'marginBottom');
                        if(next){if(!openBefore)mt=-Math.min(m1,m(next,'marginTop'));}else{if(!openBefore)mt=-m1;if(!openAfter)mb=m1;}
                    }
                }
                const st=e.style;if(st.height!==hp+'px')st.height=hp+'px';if(st.marginTop!==mt+'px')st.marginTop=mt+'px';if(st.marginBottom!==mb+'px')st.marginBottom=mb+'px';
            }
        }
        function gapProbe(e){let n=e;while(n&&n!==document.body&&n!==document.documentElement){for(let x=n.nextElementSibling;x;x=x.nextElementSibling){if(x.classList.contains('yja-gap')||x.hidden)continue;const cs=getComputedStyle(x);if(cs.display==='none'||cs.position==='absolute'||cs.position==='fixed')continue;return x;}n=n.parentElement;}return null;}
        // 빈칸마다 '그 아래 내용이 실제로 얼마나 밀렸는지'를 잰다(빈칸을 잠깐 빼고 다시 넣어 비교, 화면에는 나타나지 않음).
        function gapList(){
            if(!gapEls.size)return [];
            const els=[];for(const e of gapEls.values())if(e.isConnected&&!e.hidden)els.push(e);
            if(!els.length)return [];
            const o=layerOrigin(),tops=els.map(e=>{const r=e.getBoundingClientRect();return [r.top-o.top,r.height];}),sig=JSON.stringify(tops);
            if(gapMetrics&&gapMetrics.sig===sig)return gapMetrics.list;
            const order=els.map((e,i)=>({e,top:tops[i][0]})).sort((a,b)=>a.top-b.top),probes=order.map(x=>gapProbe(x.e));
            const docY=n=>(n?n.getBoundingClientRect().top:document.body.getBoundingClientRect().bottom)+window.scrollY;
            const sx=window.scrollX,sy=window.scrollY,withGap=probes.map(docY);let without;
            for(const x of order)x.e.classList.add('yja-gap-measure');
            try{without=probes.map(docY);}finally{for(const x of order)x.e.classList.remove('yja-gap-measure');}
            if(window.scrollX!==sx||window.scrollY!==sy)window.scrollTo(sx,sy);
            const list=[];let cum=0;
            for(let i=0;i<order.length;){
                let j=i;while(j+1<order.length&&probes[j+1]===probes[i])j++;
                const base=cum,total=Math.max(cum,withGap[i]-without[i]),vtop=order[i].top-base;
                for(let k=i;k<=j;k++){const shift=k<j?Math.max(0,order[k+1].top-order[k].top):Math.max(0,total-cum);cum+=shift;list.push({top:order[k].top,shift,cum,vtop});}
                i=j+1;
            }
            gapMetrics={sig,list};return list;
        }
        function toAct(v){let acc=0;for(const g of gapList()){if(v>g.vtop)acc=g.cum;else break;}return v+acc;}
        function toVirt(a){let acc=0;for(const g of gapList()){if(a>=g.top+g.shift){acc=g.cum;continue;}if(a>g.top)return g.vtop;break;}return a-acc;}
        function vRect(e){const r=e.getBoundingClientRect();if(!gapEls.size||!gapList().length)return r;const o=layerOrigin(),top=toVirt(r.top-o.top)+o.top,bottom=toVirt(r.bottom-o.top)+o.top;return {left:r.left,right:r.right,width:r.width,x:r.left,top,y:top,bottom,height:Math.max(0,bottom-top)};}
        function vClientY(y){if(!gapEls.size)return y;const o=layerOrigin();return toVirt(y-o.top)+o.top;}
        function clientOfV(a,y){if(!mapped(a)||!gapEls.size)return y;const o=layerOrigin();return toAct(y-o.top)+o.top;}
        function gapKey(){return gapList().map(g=>g.vtop+':'+g.cum).join(',');}
        function virtualPageRect(){const r=physicalPageRect();if(gapEls.size&&gapList().length){const b=document.body.getBoundingClientRect();r.height=Math.max(document.documentElement.clientHeight,Math.ceil(toVirt(b.bottom+window.scrollY)));}return r;}
        const inRect=(r,e)=>r.width>0&&r.height>0&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
        function gapAt(e){for(const [id,g] of gapEls){if(g.hidden||g.dataset.open!=='true')continue;if(inRect(g.getBoundingClientRect(),e))return id;}return null;}
        function gapButtonAt(e){for(const g of gapEls.values()){if(g.hidden)continue;for(const b of g.querySelectorAll('button'))if(inRect(b.getBoundingClientRect(),e))return b;}return null;}
        // 누른 곳에서 가장 가까운 '블록 사이'(문단·코드·그림 경계)를 찾는다.
        function gapSpot(e){
            const sec=sections.find(a=>a!==board&&inRect(a.getBoundingClientRect(),e));if(!sec)return null;
            const kids=gapKids(sec);let best=-1,bd=Infinity;
            kids.forEach((c,i)=>{const q=c.getBoundingClientRect();if(q.height<=0||q.top>=e.clientY)return;const cs=getComputedStyle(c);if(cs.position==='absolute'||cs.position==='fixed')return;const d=Math.abs(q.bottom-e.clientY);if(d<bd){bd=d;best=i;}});
            if(best<0)best=kids.findIndex(c=>c.getBoundingClientRect().height>0);
            if(best<0)return null;
            let at=kids[best];while(at.nextElementSibling?.classList.contains('yja-gap'))at=at.nextElementSibling;
            return {sec,after:best,line:at.getBoundingClientRect().bottom};
        }
        function insertGapAt(e){
            if(gapGuide)gapGuide.hidden=true;
            const spot=gapSpot(e);if(!spot){status('교재 본문 위를 누르세요',true);return;}
            if(gaps.length>=GAP_LIMIT){status('부분판서 빈칸은 '+GAP_LIMIT+'개까지 끼울 수 있습니다',true);return;}
            const w=Math.max(50,Math.round(contentWidth(spot.sec))),id='__yja_gap__:'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
            finish(false);clearLaser();
            commit(strokes,boards,activeBoard,[...gaps,{id,anchor:anchorId(spot.sec),after:spot.after,w,h:GAP_DEFAULT,open:true}]);
            setTool(lastInk);status('빈칸을 끼웠습니다 · 바로 쓰세요');
        }
        function gapAction(id,act,btn){
            const g=gaps.find(x=>x.id===id),e=gapEls.get(id);if(!g||!e)return;
            finish(false);clearLaser();
            if(act==='remove'){
                const ink=strokes.filter(s=>s.anchor===id).length;
                if(ink&&btn.dataset.armed!=='true'){btn.dataset.armed='true';btn.textContent='한 번 더 누르면 판서 '+ink+'개와 함께 지움';setTimeout(()=>{if(btn.isConnected){btn.dataset.armed='false';btn.textContent='빈칸 지우기';}},4000);return;}
                commit(strokes.filter(s=>s.anchor!==id),boards,activeBoard,gaps.filter(x=>x.id!==id));status('빈칸을 지웠습니다 · 되돌리기로 살릴 수 있음');return;
            }
            let next;
            if(act==='toggle')next={...g,open:!g.open};
            else{
                const cw=contentWidth(e.parentElement),step=Math.round(160*g.w/cw);
                let h=Math.max(40,Math.min(20000,g.h+(act==='grow'?step:-step)));
                if(act==='shrink'){
                    // 빈칸 판서가 잘리지 않게: 가장 아래 판서보다 짧게 줄이지 않는다.
                    const base=geometry(id);let low=0;
                    for(const s of strokes)if(s.anchor===id){const f=boardFrame(base,s.layout);for(const q of s.points)low=Math.max(low,q[1]*f.h+s.width);}
                    h=Math.max(h,Math.ceil((low+12)*g.w/cw));
                    if(h>=g.h){status('빈칸 판서가 잘려 더 줄일 수 없습니다',true);return;}
                }
                next={...g,h};
            }
            commit(strokes,boards,activeBoard,gaps.map(x=>x.id===id?next:x));
        }
        gapGuide=el('div','yja-gap-guide');gapGuide.hidden=true;gapGuide.setAttribute('aria-hidden','true');document.body.append(gapGuide);
        window.addEventListener('pointermove',e=>{if(tool!=='gap'||!visible||navHeld){if(!gapGuide.hidden)gapGuide.hidden=true;return;}
            const spot=gapSpot(e);if(!spot){gapGuide.hidden=true;return;}const r=spot.sec.getBoundingClientRect();
            Object.assign(gapGuide.style,{left:r.left+'px',width:r.width+'px',top:(spot.line+2)+'px'});gapGuide.hidden=false;},{passive:true});
        function physicalPageRect(){const r=document.body.getBoundingClientRect();return {left:-window.scrollX,top:-window.scrollY,width:document.documentElement.clientWidth,height:Math.max(document.documentElement.clientHeight,Math.ceil(r.bottom+window.scrollY))};}
        function lessonEnd(){return Math.max(0,...sections.filter(e=>e!==board).map(e=>vRect(e).bottom+window.scrollY));}
        function pageRect(){const r=virtualPageRect();if(boardPageBasis&&!board.hidden)r.height=Math.max(document.documentElement.clientHeight,Math.round(boardPageBasis.height+lessonEnd()-boardPageBasis.end));return r;}
        // SVG covers the auxiliary board too; chapter ink retains its original logical extent.
        function syncPageLayer(){if(pageEnabled){const r=physicalPageRect();layer.style.width=r.width+'px';layer.style.height=r.height+'px';}}
        function rectOf(a){return a===PAGE_ANCHOR?pageRect():mapped(a)?vRect(anchors.get(a)):anchors.get(a).getBoundingClientRect();}
        function geometry(anchor) { const h = pageEnabled?pageRect():layer.getBoundingClientRect(), r = rectOf(anchor); return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }; }
        function localPoint(e, a, previous=null, ending=false,r=rectOf(a),refreshNow=true) { const p = samplePressure(e.pointerType,e.pressure,pressure,mouseMock,previous,ending); recordInput(e,p,refreshNow); return [clamp((e.clientX - r.left) / Math.max(r.width, 1)), clamp(((mapped(a)?vClientY(e.clientY):e.clientY) - r.top) / Math.max(r.height, 1)), p]; }
        // v56: 넣은 그림이 덮은 곳은 그 아래가 링크·메뉴여도 판서할 수 있다(엔진 도구함·대화상자는 제외)
        function overImage(e){
            if(e.target?.closest?.('.yja-note-actions,.yja-text-dialog,.yja-ui,.yja-diagnostic,.yja-board-nav,.yja-output-dialog,.yja-sync-panel'))return false;
            if(!strokes.some(s=>s.tool==='image'))return false;
            const base=pageEnabled?pageRect():layer.getBoundingClientRect(),cache=new Map();
            return strokes.some(s=>{if(s.tool!=='image')return false;const g=strokeGeometry(s,cache);if(!g)return false;const [a,b]=s.points;
                const top=g.y+Math.min(a[1],b[1])*g.h,d=mapped(s.anchor)?toAct(top)-top:0;
                const l=base.left+g.x+Math.min(a[0],b[0])*g.w,r=base.left+g.x+Math.max(a[0],b[0])*g.w,t=base.top+top+d,bt=base.top+g.y+Math.max(a[1],b[1])*g.h+d;
                return e.clientX>=l&&e.clientX<=r&&e.clientY>=t&&e.clientY<=bt;});
        }
        function protectedTarget(e){return !!e.target?.closest?.('.yja-note-actions,.yja-text-dialog,.yja-ui,.yja-diagnostic,.yja-board-nav,.yja-output-dialog,.yja-sync-panel,nav,button,input,select,textarea,a,summary,[contenteditable=true]'+(external?',label,[contenteditable],[role=button],[role=link],[role=checkbox],[role=menuitem],[role=tab],[role=slider],[role=textbox]':''));}
        function anchorAt(e) { const gap=gapAt(e);if(gap)return gap; const section=anchorId(sections.find(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; })); if(isBoardId(section))return section; if(pageEnabled&&pageMode){const r=pageRect();if(e.clientX>=r.left&&e.clientX<=r.left+r.width&&e.clientY>=r.top&&e.clientY<=r.top+r.height)return PAGE_ANCHOR;} return section; }
        // Layout signature: fail closed rather than place a mark over the wrong text.
        function layoutOf(a) {
            if(a!==PAGE_ANCHOR)return layoutOfElement(anchors.get(a));
            const r=pageRect();let h1=2166136261,h2=0x9e3779b9;
            const mix=v=>{v=Math.round(v)|0;h1=Math.imul(h1^v,16777619);h2=Math.imul(h2^v,2246822519);};
            for(const e of sections.filter(e=>e!==board)){const q=vRect(e);for(const v of [q.left-r.left,q.top-r.top,...layoutOfElement(e)])mix(v);}
            return [r.width,r.height,-21,sections.length-1,h1>>>0,h2>>>0];
        }
        function layoutOfElement(e) { const real=e===board||e.classList.contains('yja-gap'), r = real?e.getBoundingClientRect():vRect(e);
            // v15: include every relevant block and both scroll axes. Compact dual hash
            // avoids copying large layout arrays into every stroke. Position is section-relative.
            const blocks=[...new Set([...e.children,...e.querySelectorAll('pre,[data-yja-scroll],img,svg,table,.tablewrap,.codeblock,details,figure')])].filter(v=>!v.closest('.yja-gap'));
            let h1=2166136261,h2=0x9e3779b9;
            function mix(v){v=v|0;h1=Math.imul(h1^v,16777619);h2=Math.imul(h2^v,2246822519);}
            for(const v of blocks){const q=real?v.getBoundingClientRect():vRect(v);for(const n of [q.left-r.left,q.top-r.top,q.width,q.height,v.scrollLeft||0,v.scrollTop||0])mix(Math.round(n));}
            return [Math.round(r.width),Math.round(r.height),-15,blocks.length,h1>>>0,h2>>>0];
        }
        function sameLayout(a,b){return a.length===b.length&&a.every((v,i)=>i<2?Math.abs(v-b[i])<=1:v===b[i]);}
        function anchorState(a,cache){if(cache?.has(a))return cache.get(a);let state=null;
            if(anchors.has(a)&&!(isBoardId(a)&&board.hidden)){const g=geometry(a);if(g.w>0&&g.h>0)state={g,n:layoutOf(a)};}
            cache?.set(a,state);return state;}
        // v26: bind completed page strokes to the bands they actually cross.
        // No scaling on reflow: only a proven rigid translation of unchanged sections is allowed.
        // Old -21 signatures remain supported; the serialized schema and storage key are unchanged.
        const bandCacheKey=Symbol('page bands'), bandBounds=new WeakMap();
        function pageBands(cache){
            if(cache?.has(bandCacheKey))return cache.get(bandCacheKey);
            const g=geometry(PAGE_ANCHOR), entries=sections.filter(e=>e!==board).map((e,i)=>{
                const r=geometry(anchorId(e));return {i,g:r,n:layoutOfElement(e)};
            }).filter(e=>e.g.w>0&&e.g.h>0);
            const v={g,entries};cache?.set(bandCacheKey,v);return v;
        }
        function bandRange(s,g){
            let b=bandBounds.get(s);if(!b){b=pointBounds(s.points);bandBounds.set(s,b);}
            const pad=['arrow','arrow2','elbow'].includes(s.tool)?10+s.width*3:s.tool==='highlight'?(s.width+10)/2+2:s.width/2+2;
            return {l:g.x+b.l*g.w-pad,r:g.x+b.r*g.w+pad,t:g.y+b.t*g.h-pad,b:g.y+b.b*g.h+pad};
        }
        function bandsFor(entries,b){return entries.filter(e=>e.g.y<=b.b&&e.g.y+e.g.h>=b.t);}
        function bandSignature(bands,ref){
            let h1=2166136261,h2=0x9e3779b9;
            const mix=v=>{v=Math.round(v)|0;h1=Math.imul(h1^v,16777619);h2=Math.imul(h2^v,2246822519);};
            for(const e of bands)for(const v of [e.i,e.g.x-ref.g.x,e.g.y-ref.g.y,...e.n])mix(v);
            return [bands.length,h1>>>0,h2>>>0];
        }
        function bindPageStroke(s,cache=new Map()){
            if(s.anchor!==PAGE_ANCHOR)return s;
            const {g,entries}=pageBands(cache),bounds=bandRange(s,g),bands=bandsFor(entries,bounds);
            // Header/footer/gap-only marks lack a stable section reference; retain strict page protection.
            if(!bands.length||bounds.t<bands[0].g.y-1||bounds.b>bands.at(-1).g.y+bands.at(-1).g.h+1)return {...s,layout:layoutOf(PAGE_ANCHOR)};
            const ref=bands[0];
            return {...s,layout:[g.w,g.h,-26,ref.i,ref.g.x,ref.g.y,...bandSignature(bands,ref)]};
        }
        function strokeGeometry(s,cache=new Map()){
            if(cache.has(s))return cache.get(s);
            let result=null;
            if(s.anchor===PAGE_ANCHOR&&s.layout[2]===-26){
                const [w,h,marker,index,x,y,count,h1,h2]=s.layout;
                const {g:current,entries}=pageBands(cache),ref=entries.find(e=>e.i===index);
                if(s.layout.length===9&&w>0&&h>0&&ref){
                    const g={x:ref.g.x-x,y:ref.g.y-y,w,h},b=bandRange(s,g),bands=bandsFor(entries,b);
                    const sig=bandSignature(bands,ref);
                    // Permit a partially clipped stroke only if its centerline is still inside the page.
                    const p=bandBounds.get(s);
                    if(bands[0]===ref&&sig[0]===count&&sig[1]===h1&&sig[2]===h2&&
                        g.x+p.l*w>=-1&&g.y+p.t*h>=-1&&g.x+p.r*w<=current.w+1&&g.y+p.b*h<=current.h+1)result=g;
                }
            }else{
                const state=anchorState(s.anchor,cache);
                // v55: 판서노트는 빈 종이라 '배치'가 없다. 창 크기가 바뀌어도 숨기지 않고, 쓴 때의 가로세로 비율 그대로
                //      지금 판서노트 너비에 맞춰 키우거나 줄인다(이전에는 창 크기가 1px만 달라도 판서노트 판서가 모두 숨겨졌다).
                if(state)result=(isBoardId(s.anchor)||isGapId(s.anchor))?boardFrame(state.g,s.layout):sameLayout(state.n,s.layout)?state.g:null;
            }
            // 판서 Live 수강생 화면: 글꼴·기기 차이로 배치가 조금 달라도 강사 판서를 가까운 자리에 그린다(보기 전용).
            if(!result&&window.YJA_LIVE_LENIENT){
                if(s.anchor===PAGE_ANCHOR&&s.layout[2]===-26&&s.layout.length===9){const [w,h,,index,x,y]=s.layout;const ref=pageBands(cache).entries.find(e=>e.i===index);if(ref&&w>0&&h>0)result={x:ref.g.x-x,y:ref.g.y-y,w,h};}
                else{const state=anchorState(s.anchor,cache);if(state)result=state.g;}
            }
            // Live strokes mutate points and must not be cached across events.
            cache.set(s,result);return result;
        }
        function boardFrame(g,layout){const W=layout?.[0],H=layout?.[1];return W>0&&H>0?{x:g.x,y:g.y,w:g.w,h:g.w*H/W}:g;}
        function matches(s,cache){return !!strokeGeometry(s,cache instanceof Map?cache:new Map());}
        const geometryKey=({g,n})=>JSON.stringify([g.x,g.y,g.w,g.h,n]);
        function xy(s, r = geometry(s.anchor)) { let pts=s.points.map(p => [r.x + p[0] * r.w, r.y + p[1] * r.h, p[2]]);
            // v60: 빈칸 아래 교재 판서는 빈칸 높이만큼 내려 그린다(글상자·그림은 모양 그대로 통째로).
            if(gapEls.size&&mapped(s.anchor)){if(s.tool==='text'||s.tool==='image'||s.tool==='sym'){const t=Math.min(...pts.map(p=>p[1])),d=toAct(t)-t;if(d)pts=pts.map(p=>[p[0],p[1]+d,p[2]]);}else pts=pts.map(p=>[p[0],toAct(p[1]),p[2]]);}
            if(xyOffset[0]||xyOffset[1])pts=pts.map(p=>[p[0]+xyOffset[0],p[1]+xyOffset[1],p[2]]);
            if(s.route){pts.route=s.route;pts.m=s.m;pts.da=s.da;pts.db=s.db;}   // v66·v67: 꺾은 선의 꺾임 규칙·가운데 선 자리를 윤곽(맞히기·올가미)에 넘긴다
            return s.tool==='pen'&&s.smooth?smoothPoints(pts):pts; }
        function graphic(s, bounds) {
            const pts = xy(s, bounds), a = pts[0], b = pts.at(-1), g = svg('g', { 'data-stroke': s.id, 'stroke': s.color, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'fill': 'none' });
            const w = s.width;
            const alpha=s.opacity??defaultOpacity(s.tool);if(alpha!==1)g.setAttribute('opacity',String(alpha));
            if(s.tool==='image'){
                const box=pixelBounds(pts);
                g.append(svg('image',{href:s.src,x:box.l,y:box.t,width:Math.max(1,box.r-box.l),height:Math.max(1,box.b-box.t),preserveAspectRatio:'none'}));
            }
            else if(s.tool==='text'){
                const box=pixelBounds(pts),lines=s.text.split('\n'),size=Math.max(1,(box.b-box.t)/lines.length/1.25);
                lines.forEach((line,i)=>{const t=svg('text',{x:box.l,y:box.t+size*(1+i*1.25),fill:s.color,stroke:'none','font-family':'system-ui,sans-serif','font-size':size,'xml:space':'preserve'});t.textContent=line;const measured=measureText(line,size);if(measured>box.r-box.l&&box.r>box.l){t.setAttribute('textLength',box.r-box.l);t.setAttribute('lengthAdjust','spacingAndGlyphs');}g.append(t);});
            }
            else if(s.tool==='sym'){g.append(symbolArt(s.kind,pixelBounds(pts),s.color,w,false,s.rot||0,!!s.flip,s.n));}
            else if (s.tool === 'pen') {
                g.append(svg('path',{d:inkPath(pts,w),fill:s.color,stroke:'none','fill-rule':'nonzero'}));
            }
            else if (s.tool === 'highlight') {
                g.append(svg('polyline', { points: pts.map(p => p.slice(0, 2).join(',')).join(' '), 'stroke-width': w + 10 }));
                if (pts.every(p=>p[0]===a[0]&&p[1]===a[1]))
                    g.append(svg('circle', { cx: a[0], cy: a[1], r: (w + 10) / 2, fill: s.color, stroke: 'none' }));
            }
            else {
                g.setAttribute('stroke-width', w);
                if (s.tool === 'rect')
                    g.append(svg('rect', { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), width: Math.abs(a[0] - b[0]), height: Math.abs(a[1] - b[1]) }));
                else if (s.tool === 'circle')
                    g.append(svg('ellipse', { cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, rx: Math.abs(a[0] - b[0]) / 2, ry: Math.abs(a[1] - b[1]) / 2 }));
                else if (s.tool === 'diamond'){const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;g.append(svg('polygon',{points:[[mx,a[1]],[b[0],my],[mx,b[1]],[a[0],my]].map(p=>p.join(',')).join(' ')}));}
                else if (s.tool === 'elbow' || s.tool === 'wire'){const r=routePoints(a,b,s.route,s.m,s.da,s.db);g.append(svg('polyline',{points:r.map(p=>p[0]+','+p[1]).join(' ')}));if(s.tool==='elbow')g.append(svg('polyline',{points:arrowHead(r.at(-2)||a,b,w).map(p=>p[0]+','+p[1]).join(' ')}));
                    const jm=junctionMask.get(s.id)||0;for(const [bit,p] of [[1,r[0]],[2,r.at(-1)]])if(jm&bit)g.append(svg('circle',{cx:p[0],cy:p[1],r:Math.max(3,w*1.4),fill:s.color,stroke:'none'}));}   // v67: 연결점
                else {
                    g.append(svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }));
                    if (s.tool === 'arrow2') g.append(svg('polyline',{points:arrowHead(b,a,w).map(p=>p[0]+','+p[1]).join(' ')}));
                    if (s.tool === 'arrow' || s.tool === 'arrow2') {
                        const t = Math.atan2(b[1] - a[1], b[0] - a[0]), l = 10 + w * 2;
                        g.append(svg('polyline', { points: [[b[0] - l * Math.cos(t - .5), b[1] - l * Math.sin(t - .5)], b.slice(0, 2), [b[0] - l * Math.cos(t + .5), b[1] - l * Math.sin(t + .5)]].map(p => p.join(',')).join(' ') }));
                    }
                }
            }
            return g;
        }
        // (추가) 선택 상자는 원본 필기에 포함되지 않는 임시 UI 레이어.
        // v10: local, read-only export snapshots. Never change the active page or stored strokes.
        // v55: 판서는 장(HTML 파일)마다 따로 저장된다. '모든 장의 판서노트'는 이 쪽의 장 목록 링크로 같은 강좌의 장을 찾아
        //      브라우저에 저장된 각 장의 판서노트를 읽어 온다(다른 장 저장값은 읽기만 하고 고치지 않는다).
        async function courseBoardSets(){
            const sha=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),n=>n.toString(16).padStart(2,'0')).join('');
            const norm=u=>u.origin+u.pathname.replace(/\/index\.html$/,'/')+u.search;
            const here=norm(new URL(location.href)),pages=new Map();   // 장 식별값 → {title, order, url}
            const links=[...document.querySelectorAll('a[href]')].filter(a=>!a.closest('.yja-ui,.yja-board-nav,.yja-output-dialog'));
            let order=0;
            for(const a of links){
                let u;try{u=new URL(a.getAttribute('href'),location.href);}catch{continue;}
                if(u.origin!==location.origin||!/(\.html?|\/)$/.test(u.pathname))continue;
                const n=norm(u);if(n===here)continue;
                const id=await sha(n);if(pages.has(id))continue;
                const label=[...a.childNodes].map(x=>(x.textContent||'').trim()).filter(Boolean).join(' ').replace(/\s+/g,' ').slice(0,40);   // '02'+'Clock' → '02 Clock'
                pages.set(id,{title:label||u.pathname.split('/').pop(),order:order++,url:n});
            }
            const prefix=key.slice(0,key.indexOf('[')),found=new Map();
            if(!serverManaged){
                let n=0;try{n=localStorage.length;}catch{}
                for(let i=0;i<n;i++){
                    const k=localStorage.key(i);if(!k||!k.startsWith(prefix)||k===key)continue;
                    let id;try{const a=JSON.parse(k.slice(prefix.length));if(!Array.isArray(a)||a[0]!==course||a[1]===chapter||!pages.has(a[1]))continue;id=a[1];}catch{continue;}
                    let data;try{const o=JSON.parse(localStorage.getItem(k));data=validate({...o,course,chapter,revision});}catch{continue;}   // 정상 불러오기와 같은 검사
                    const boardIds=new Set(data.boards.map(b=>b.id)),used=data.strokes.filter(x=>boardIds.has(x.anchor));
                    const prev=found.get(id);if(prev&&prev.used.length>=used.length)continue;   // 같은 장의 개정이 여럿이면 판서가 많은 쪽
                    found.set(id,{...pages.get(id),boards:data.boards,used});
                }
            }
            return [...found.values()].filter(c=>c.used.length).sort((a,b)=>a.order-b.order);
        }
        function openOutput(preset){
            finish(false);clearLaser();
            if(document.querySelector('.yja-output-dialog'))return;
            const dialog=el('dialog','yja-output-dialog');dialog.setAttribute('aria-label','판서 출력');
            const header=el('div','yja-output-head');header.append(el('strong','','교재 · 판서 출력'));
            const close=el('button','','닫기');close.type='button';header.append(close);dialog.append(header);
            const settings=el('div','yja-output-settings');dialog.append(settings);
            function choice(label,options){const l=el('label','',label),s=el('select');s.setAttribute('aria-label',label);for(const [v,t] of options){const o=el('option','',t);o.value=v;s.append(o);}l.append(s);settings.append(l);return s;}
            const lessonSections=sections.filter(e=>e!==board);
            const scope=choice('출력 범위',[['chapter','교재 전체 (절별)'],['page','전체 배경 · 여백 포함'],...lessonSections.map(e=>['section:'+anchorId(e),e.querySelector('h2,h3')?.textContent||anchorId(e)]),['board','현재 판서노트'],['boards','이 장의 판서노트'],['courseBoards','모든 장의 판서노트'],['all','교재 + 이 장의 판서노트']]);
            const ink=choice('판서 포함',[['yes','판서 포함'],['no','원본만']]);
            const quality=choice('이미지 해상도',[['1','표준 (1배)'],['2','고해상도 (2배)']]);
            const orientation=choice('PDF 용지',[['portrait','A4 세로'],['landscape','A4 가로']]);
            const create=el('button','','미리보기 생성');create.type='button';settings.append(create);
            const print=el('button','','PDF 저장 / 인쇄');print.type='button';print.disabled=true;settings.append(print);
            const message=el('p','yja-output-message','절·판서노트별 또는 전체 배경 PNG를 생성합니다. 전체 배경은 긴 페이지를 나누어 출력합니다. PDF는 이미지 기반입니다.');message.setAttribute('role','status');dialog.append(message);
            const previews=el('div','yja-output-previews');dialog.append(previews);
            const printRoot=el('div','yja-print-root');document.body.append(dialog,printRoot);
            const printStyle=el('style');document.head.append(printStyle);
            let busy=false,closed=false;
            function clear(){previews.replaceChildren();printRoot.replaceChildren();print.disabled=true;}
            function dispose(){closed=true;dialog.remove();printRoot.remove();printStyle.remove();}
            close.onclick=()=>dialog.close();dialog.addEventListener('close',dispose,{once:true});
            for(const s of [scope,ink,quality,orientation])s.onchange=()=>{clear();message.textContent='설정 변경 · 미리보기를 다시 생성하세요.';};
            print.onclick=()=>{if(!print.disabled)window.print();};
            // v46.2: 판서노트 화면의 저장 버튼에서 열면 범위를 미리 고르고 미리보기까지 바로 만든다.
            if(preset&&[...scope.options].some(o=>o.value===preset)){scope.value=preset;setTimeout(()=>{if(!closed)create.click();},0);}
            create.onclick=async()=>{
                if(busy)return;busy=true;clear();for(const x of [scope,ink,quality,orientation,create])x.disabled=true;
                message.textContent='출력 이미지 생성 중…';
                try{
                    await document.fonts?.ready;
                    const v=scope.value,include=ink.value==='yes',scale=Number(quality.value),land=orientation.value==='landscape';
                    const snapshotStrokes=strokes.slice(),snapshotBoards=boards.slice();
                    const targets=[];
                    if(v==='page')targets.push({id:'page',title:'전체 배경',page:true});
                    if(v==='chapter'||v==='all')for(const e of lessonSections)targets.push({id:anchorId(e),e,title:e.querySelector('h2,h3')?.textContent||anchorId(e)});
                    if(v.startsWith('section:')){const e=anchors.get(v.slice(8));if(e)targets.push({id:anchorId(e),e,title:e.querySelector('h2,h3')?.textContent||anchorId(e)});}
                    if(['board','boards','all'].includes(v))for(const b of snapshotBoards.filter(b=>v!=='board'||b.id===activeBoard))targets.push({id:b.id,title:b.name,board:true});
                    let otherChapters=0;
                    if(v==='courseBoards'){
                        // 이 장: 판서가 있는 판서노트만 / 다른 장: 저장소에서 읽은 판서노트
                        const h1=document.querySelector('h1'),hereTitle=(h1?[...h1.childNodes].map(x=>(x.textContent||'').trim()).filter(Boolean).join(' '):document.title||'이 장').replace(/\s+/g,' ').trim().slice(0,40);
                        for(const b of snapshotBoards)if(snapshotStrokes.some(s=>s.anchor===b.id))targets.push({id:b.id,title:hereTitle+' · '+b.name,board:true});
                        const others=await courseBoardSets();otherChapters=others.length+(targets.length?1:0);
                        for(const [ci,c] of others.entries())for(const b of c.boards){const items=c.used.filter(s=>s.anchor===b.id);if(items.length)targets.push({id:'ch'+(ci+1)+'-'+b.id.replace(/[^\w-]/g,'_').slice(-24),title:c.title+' · '+b.name,board:true,foreign:items});}
                        if(!targets.length)throw Error('판서가 있는 판서노트가 없습니다. (다른 장의 판서노트는 이 쪽 장 목록에 있는 장만 찾습니다)');
                    }
                    if(!targets.length)throw Error('출력할 범위가 없습니다.');
                    let pixels=0,omitted=0,shrunk=0;const outputs=[];
                    const pageInk=include&&pageEnabled?snapshotStrokes.filter(s=>s.anchor===PAGE_ANCHOR):[];
                    const exportCache=new Map(),pageValid=pageInk.filter(s=>matches(s,exportCache));const pageBox=pageEnabled?pageRect():null;
                    // Capture every DOM snapshot synchronously before asynchronous rasterization.
                    for(const t of targets){
                        let stage=null;
                        try{
                            if(t.page){
                                const box=physicalPageRect(),w=Math.ceil(box.width),h=Math.ceil(box.height);
                                if(w<1||h<1||w*scale>8192||w*h*scale*scale>40000000)throw Error('전체 배경 크기 제한 · 표준 해상도 또는 절별 출력 사용');
                                const origin=pageEnabled?box:layer.getBoundingClientRect();
                                const extra=[];
                                for(const s of include?snapshotStrokes:[]){
                                    const g=strokeGeometry(s,exportCache);
                                    if(!g){omitted++;continue;}
                                    extra.push({s,g:{...g,x:g.x+origin.left-box.left,y:g.y+origin.top-box.top}});
                                }
                                const xml=exportSection(document.body,[],w,h,w,h,extra,snapshotStrokes,true);
                                // Crop one immutable snapshot into A4-proportional vertical tiles; no gaps.
                                const step=Math.max(1,Math.min(Math.floor(8192/scale),Math.floor(w*(land?174/277:261/190))));
                                for(let y=0,i=1;y<h;y+=step,i++){
                                    const th=Math.min(step,h-y),tile=xml.replace(/viewBox="0 0 [^"]+"/,`viewBox="0 ${y} ${w} ${th}"`).replace(/^<svg[^>]*>/,m=>m.replace(/height="[^"]+"/,`height="${th}"`));
                                    outputs.push({id:'page-'+i,title:'전체 배경 '+i,w,h:th,snapshot:tile});
                                }
                                continue;
                            }
                            let source=t.e,boardInk=null;
                            if(t.board){
                                const boardAll=t.foreign||snapshotStrokes.filter(s=>s.anchor===t.id);boardInk=include?boardAll:[];   // 크기는 '원본만'이어도 판서 기준
                                if(!t.foreign&&t.id===activeBoard&&!board.hidden)source=board;
                                else {
                                    // 보이지 않는 판서노트·다른 장 판서노트: 판서를 쓴 때의 너비(가장 많이 쓴 너비)로 빈 판서노트를 만든다
                                    const widths=new Map();for(const s of boardAll){const W=s.layout?.[0];if(W>0)widths.set(W,(widths.get(W)||0)+1);}
                                    const bw=[...widths].sort((a,b)=>b[1]-a[1])[0]?.[0]||(board.hidden?host.clientWidth:board.getBoundingClientRect().width);
                                    const bh=Math.max(320,...boardAll.map(s=>s.layout?.[0]>0&&s.layout?.[1]>0?bw*s.layout[1]/s.layout[0]:0));
                                    stage=board.cloneNode(true);stage.hidden=false;stage.removeAttribute('data-yja-anchor');
                                    Object.assign(stage.style,{position:'fixed',left:'-100000px',top:'0',width:Math.round(bw)+'px',height:Math.ceil(bh)+'px',overflow:'hidden',boxSizing:'border-box',margin:'0',pointerEvents:'none'});
                                    stage.querySelector('.yja-board-grid')?.style.setProperty('height','100%');
                                    boardParent.append(stage);source=stage;
                                }
                            }
                            const r=source.getBoundingClientRect(),w=Math.ceil(r.width),h=Math.ceil(r.height);
                            if(w<1||h<1||w*scale>8192||h*scale>8192||(pixels+=w*h*scale*scale)>40000000)throw Error('출력 크기 제한 초과 · 범위를 줄이거나 표준 해상도를 선택하세요.');
                            let valid=[],extra;
                            if(t.board){
                                // 판서노트 판서는 배치 검사 없이, 쓴 때의 비율대로 이 판서노트 너비에 맞춘다(화면과 같은 규칙)
                                extra=boardInk.map(s=>({s,g:boardFrame({x:0,y:0,w:r.width,h:r.height},s.layout)}));
                            }else{
                                const signature=layoutOfElement(source),candidates=include?snapshotStrokes.filter(s=>s.anchor===t.id):[];
                                valid=candidates.filter(s=>sameLayout(signature,s.layout));
                                omitted+=candidates.length-valid.length;
                                // v60: 화면과 같은 규칙(빈칸 반영)으로 그린 뒤 절 기준으로 옮긴다. 절 안 빈칸(부분판서)의 판서도 함께.
                                const o=layerOrigin(),inGap=include?snapshotStrokes.filter(s=>isGapId(s.anchor)&&anchors.has(s.anchor)&&source.contains(anchors.get(s.anchor))):[];
                                extra=[...valid,...pageValid,...inGap].map(s=>({s,g:strokeGeometry(s,exportCache)})).filter(x=>x.g);valid=[];
                                xyOffset=[o.left-r.left,o.top-r.top];
                            }
                            const snapshot=exportSection(source,valid,w,h,r.width,r.height,extra,t.foreign||snapshotStrokes);
                            outputs.push({id:t.id,title:t.title,w,h,snapshot});
                        }finally{stage?.remove();xyOffset=[0,0];}
                    }
                    const ready=[];
                    for(const o of outputs){if(closed)return;const url=await rasterExport(o.snapshot,o.w,o.h,scale);ready.push({...o,url,snapshot:null});}
                    if(closed)return;
                    printStyle.textContent=`@page { size: A4 ${land?'landscape':'portrait'}; margin: 10mm; }`;
                    for(const [i,o] of ready.entries()){
                        const card=el('article','yja-output-card');card.append(el('h3','',`${i+1}. ${o.title}`));
                        const img=el('img');img.src=o.url;img.alt=o.title;card.append(img);
                        const dl=el('a','','PNG 저장');dl.href=o.url;dl.download=`${chapter.replace(/[^\w-]/g,'_')}-${o.id.replace(/[^\w-]/g,'_')}-${include?'ink':'original'}.png`;card.append(dl);previews.append(card);
                        const sheet=el('article','yja-print-sheet');sheet.append(el('h2','',`${i+1}. ${o.title}`));
                        const pi=el('img');pi.src=o.url;pi.alt=o.title;
                        // Fit without reflow: one source section/board per page, never crop.
                        const maxW=land?277:190,maxH=land?174:261;
                        const mm=Math.min(maxW/o.w,maxH/o.h);if(mm*o.w<maxW*.8)shrunk++;
                        pi.style.width=(mm*o.w)+'mm';pi.style.height=(mm*o.h)+'mm';sheet.append(pi);printRoot.append(sheet);
                    }
                    print.disabled=false;
                    message.textContent=`${ready.length}개 출력 준비${v==='courseBoards'?` (${otherChapters}개 장의 판서노트)`:''} · ${include?'판서 포함':'원본만'}${omitted?` · 배치 불일치 판서 ${omitted}개 제외`:''}${pageInk.length&&v!=='page'?` · 전체 판서 중 절 밖 여백은 PNG/PDF 제외 (JSON 보존)${pageInk.length!==pageValid.length?' · 배치 불일치 전체 판서 '+(pageInk.length-pageValid.length)+'개 제외':''}`:''}${shrunk?` · 긴 절 ${shrunk}개 축소 (PNG는 원래 비율)`:''}`;
                    message.dataset.warn=String(omitted>0||shrunk>0||(v!=='page'&&pageInk.length>0));
                }catch(e){if(!closed){clear();message.textContent='출력 실패: '+e.message;message.dataset.warn='true';}}
                finally{busy=false;if(!closed)for(const x of [scope,ink,quality,orientation,create])x.disabled=false;}
            };
            dialog.showModal();
        }
        function exportSection(source,items,w,h,actualW,actualH,extra=[],order=[],full=false){
            // Snapshot computed visual styles; do not execute cloned content or fetch resources.
            const root=source.cloneNode(true),src=[source,...source.querySelectorAll('*')],dst=[root,...root.querySelectorAll('*')];
            const unsafe=/^(SCRIPT|IFRAME|OBJECT|EMBED|VIDEO|AUDIO|CANVAS|INPUT|TEXTAREA|SELECT|FORM|LINK|STYLE)$/i;
            const excluded=new Set();
            // Whole-page snapshot excludes only engine UI, non-rendered nodes and executable resources.
            const skip='.yja-gap-bar,.yja-gap-guide,.yja-note-actions,.yja-text-dialog,.yja-edge-tab,.yja-ui,.yja-diagnostic,.yja-layer,.yja-board-nav,.yja-output-dialog,.yja-print-root,.yja-sync-panel,script,style,link,template';
            const props='display position box-sizing width height min-width min-height max-width max-height margin margin-top margin-right margin-bottom margin-left padding padding-top padding-right padding-bottom padding-left border border-top border-right border-bottom border-left border-radius background-color background-image background-size background-position background-repeat color font-family font-size font-weight font-style line-height letter-spacing text-align text-decoration white-space overflow-wrap word-break vertical-align overflow overflow-x overflow-y opacity flex flex-direction flex-wrap justify-content align-items gap row-gap column-gap grid-template-columns grid-template-rows grid-column grid-row list-style-type list-style-position table-layout border-collapse border-spacing text-anchor dominant-baseline fill fill-opacity stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-dasharray marker-start marker-mid marker-end transform transform-origin'.split(' ');
            for(let i=0;i<src.length;i++){
                const a=src[i],b=dst[i],tag=a.localName.toLowerCase();
                if(full&&i>0&&(excluded.has(a.parentElement)||a.matches(skip)||getComputedStyle(a).display==='none')){excluded.add(a);b.remove();continue;}
                const checkInput=full&&tag==='input'&&['checkbox','radio'].includes(a.type);
                if(unsafe.test(tag)&&!checkInput)throw Error('출력 미지원 요소: '+tag);
                if(checkInput){b.toggleAttribute('checked',a.checked);b.removeAttribute('name');}
                if(a.scrollLeft||a.scrollTop)throw Error('내부 스크롤을 처음 위치로 돌린 뒤 다시 출력하세요.');
                for(const attr of [...b.attributes])if(/^on/i.test(attr.name)||['href','src','srcset','poster','action','style'].includes(attr.name.toLowerCase())||attr.name==='xlink:href'){
                    if((attr.name==='href'||attr.name==='xlink:href')&&attr.value.startsWith('#')&&a.namespaceURI===NS)b.setAttribute(attr.name,attr.value);else b.removeAttribute(attr.name);
                }
                const cs=getComputedStyle(a);
                for(const p of full?[...props,'top','right','bottom','left','z-index','box-shadow','align-self','justify-self','grid-auto-flow']:props){let value=cs.getPropertyValue(p);if(!value)continue;
                    if(/url\(/i.test(value)){
                        // Only same-document SVG fragment markers; never external CSS assets.
                        const m=value.match(/^url\(["']?(?:[^#"')]*#)([\w:.-]+)["']?\)$/);if(!m||a.namespaceURI!==NS)throw Error('외부 CSS 이미지/참조는 출력할 수 없습니다.');value=`url(#${m[1]})`;
                    }
                    b.style.setProperty(p,value);
                }
                if(tag==='img'){
                    if(!a.complete||!a.naturalWidth||a.naturalWidth*a.naturalHeight>16000000)throw Error('이미지 로딩 또는 크기 제한');
                    const c=el('canvas');c.width=a.naturalWidth;c.height=a.naturalHeight;c.getContext('2d').drawImage(a,0,0);b.setAttribute('src',c.toDataURL('image/png'));
                }
                if(full&&cs.position==='sticky'){b.style.position='relative';b.style.top='auto';b.style.bottom='auto';}
                if(full&&cs.position==='fixed')throw Error('고정 위치 교재 요소는 전체 출력 미지원');
                if(tag==='button'&&!full){b.style.visibility='hidden';}
            }
            let contentRoot=root;
            if(full){contentRoot=el('div');contentRoot.style.cssText=root.style.cssText;while(root.firstChild)contentRoot.append(root.firstChild);}
            Object.assign(contentRoot.style,{position:'relative',left:'auto',top:'auto',margin:'0',width:actualW+'px',height:actualH+'px',maxWidth:'none',maxHeight:'none',transform:'none'});
            const wrapper=document.createElementNS('http://www.w3.org/1999/xhtml','div');Object.assign(wrapper.style,{width:w+'px',height:h+'px',overflow:'hidden',background:'#F1F2EE'});wrapper.append(contentRoot);
            const out=svg('svg',{xmlns:NS,width:w,height:h,viewBox:`0 0 ${w} ${h}`});
            const fo=svg('foreignObject',{x:0,y:0,width:w,height:h});fo.append(wrapper);out.append(fo);
            const marks=new Map(items.map(s=>[s.id,{s,g:{x:0,y:0,w:actualW,h:actualH}}]));for(const item of extra)marks.set(item.s.id,item);
            for(const s of order.length?order:items){const item=marks.get(s.id);if(item)out.append(graphic(item.s,item.g));}
            return new XMLSerializer().serializeToString(out);
        }
        async function rasterExport(xml,w,h,scale){
            const image=new Image();const data='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
            await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('이미지 변환 시간 초과')),15000);image.onload=()=>{clearTimeout(timer);resolve();};image.onerror=()=>{clearTimeout(timer);reject(Error('이미지 변환 제한'));};image.src=data;});
            const c=el('canvas');c.width=w*scale;c.height=h*scale;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas 초기화 실패');ctx.fillStyle='#F1F2EE';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
            const result=c.toDataURL('image/png');if(!result.startsWith('data:image/png;base64,'))throw Error('PNG 생성 실패');return result;
        }
        function selectedItems(){const cache=new Map();return strokes.filter(s=>selected.has(s.id)&&matches(s,cache));}
        function selectionBox(items) {
            // v70: 판서 기준 위치를 한 번만 잰다(고른 것이 많아도 항목마다 교재 전체 위치를 다시 재지 않게)
            const cache=new Map(),r=geometry(items[0].anchor);let l=Infinity,t=Infinity,R=-Infinity,B=-Infinity,wmax=0;
            for(const s of items){const g=strokeGeometry(s,cache)||r;if(s.width>wmax)wmax=s.width;for(const p of s.points){const x=g.x+p[0]*g.w,y=g.y+p[1]*g.h;if(x<l)l=x;if(x>R)R=x;if(y<t)t=y;if(y>B)B=y;}}
            const b={l,t,r:R,b:B},pad=12+wmax/2;
            const box={l:Math.max(r.x,b.l-pad),t:Math.max(r.y,b.t-pad),r:Math.min(r.x+r.w,b.r+pad),b:Math.min(r.y+r.h,b.b+pad),resizable:Math.hypot(b.r-b.l,b.b-b.t)>3};
            if(gapEls.size&&mapped(items[0].anchor)){box.t=toAct(box.t);box.b=toAct(box.b);}return box;
        }
        function handles(b){return [[b.l,b.t],[b.r,b.t],[b.r,b.b],[b.l,b.b]];}
        function drawSelection(){
            dropOverlay('data-yja-selection');
            noteActions?.remove();noteActions=null;
            if(!['edit','lasso'].includes(tool)||!visible||navHeld||!selected.size)return;
            const items=live?.transform?.next||selectedItems();
            if(items.length!==selected.size){selected.clear();return;}
            const b=selectionBox(items),g=svg('g',{'data-yja-selection':'','data-count':items.length,'pointer-events':'none'});
            g.append(svg('rect',{x:b.l,y:b.t,width:b.r-b.l,height:b.b-b.t,fill:'none',stroke:'#1764d2','stroke-width':1.5,'stroke-dasharray':'5 3'}));
            if(b.resizable)handles(b).forEach(([x,y],i)=>g.append(svg('circle',{cx:x,cy:y,r:6,fill:'#fff',stroke:'#1764d2','stroke-width':2,'data-yja-handle':i})));
            if(items.length===1&&WIRES.includes(items[0].tool)&&!live?.transform){const mh=midHandle(live?.mid?.next||items[0]);if(mh)g.append(svg('rect',{x:mh[0]-5,y:mh[1]-5,width:10,height:10,rx:2,fill:'#fff',stroke:'#c2620e','stroke-width':2,'data-yja-mid':''}));}   // v67: 가운데 선 손잡이
            layer.append(g);showNoteActions(items);
        }
        function editDown(e,anchor,force=null){
            const r=layer.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
            // v25: visible ink is editable regardless of the current drawing scope.
            // Groups remain within one coordinate anchor; cross-anchor shift starts a new group.
            const cache=new Map(),old=selectedItems(),hit=()=>strokes.slice().reverse().find(s=>matches(s,cache)&&strokeHit(s.tool,xy(s,strokeGeometry(s,cache)),s.width,x,y));
            if(e.shiftKey){const s=hit();if(s){if(old.some(item=>item.anchor!==s.anchor)||old.length!==selected.size)selected.clear();if(selected.has(s.id))selected.delete(s.id);else selected.add(s.id);finish(false);return;}startMarquee(e,anchor,true);return;}
            // v67: 배선 하나를 골랐을 때 가운데 손잡이를 끌면 가운데 선 자리를 옮긴다
            if(!force&&old.length===1&&WIRES.includes(old[0].tool)){const mh=midHandle(old[0]);if(mh&&Math.hypot(x-mh[0],y-mh[1])<=12){live.mid={item:old[0]};return;}}
            let items=force?[force]:[],corner=-1;
            if(!force&&old.length){const b=selectionBox(old);if(b.resizable)corner=handles(b).findIndex(([hx,hy])=>Math.hypot(x-hx,y-hy)<=12);
                if(corner>=0||(x>=b.l&&x<=b.r&&y>=b.t&&y<=b.b))items=old;}
            if(!items.length){const s=hit();if(s)items=[s];}
            selected=new Set(items.map(s=>s.id));
            if(!items.length){startMarquee(e,anchor,false);return;}
            const g=geometry(items[0].anchor),start=[(x-g.x)/g.w,((mapped(items[0].anchor)?toVirt(y):y)-g.y)/g.h];
            // Work in the current coordinate frame; rebind moved page ink only on commit.
            const base=items.map(s=>{if(s.anchor!==PAGE_ANCHOR&&!isBoardId(s.anchor))return s;/* v55: 판서노트도 지금 크기 기준으로 다시 표현 */const old=strokeGeometry(s,cache);return {...s,layout:layoutOf(s.anchor),points:s.points.map(p=>[clamp((old.x+p[0]*old.w-g.x)/g.w),clamp((old.y+p[1]*old.h-g.y)/g.h),p[2]])};});
            let pivot=null;if(corner>=0){const b=pointBounds(base.flatMap(s=>s.points));pivot=[[b.r,b.b],[b.l,b.b],[b.l,b.t],[b.r,b.t]][corner];}
            live.transform={original:items,base,next:base,start,pivot,...(pivot?{}:circuitDrag(items,base,g))};drawSelection();refresh();
        }
        function editMove(e){
            if(live.mid){midMove(e);return;}
            const t=live.transform;if(!t)return;const cache=new Map();
            if(!t.original.every(s=>matches(s,cache))){finish(false);return;}
            const r=rectOf(t.original[0].anchor),q=[(e.clientX-r.left)/r.width,((mapped(t.original[0].anchor)?vClientY(e.clientY):e.clientY)-r.top)/r.height];
            let k=1;
            if(t.pivot){const a=[(t.start[0]-t.pivot[0])*r.width,(t.start[1]-t.pivot[1])*r.height],v=[(q[0]-t.pivot[0])*r.width,(q[1]-t.pivot[1])*r.height];const den=a[0]**2+a[1]**2;k=den?(a[0]*v[0]+a[1]*v[1])/den:1;}
            let dx=q[0]-t.start[0],dy=q[1]-t.start[1];if(t.snap&&!t.pivot)[dx,dy]=snapDelta(t,dx,dy,r);   // v67: 부품은 격자에 맞춰 옮김
            t.next=transformGroup(t.base,dx,dy,t.pivot,k);if(t.attach?.length)t.wireNext=rubber(t,geometry(t.original[0].anchor));schedule();
        }
        function lassoPoint(e){const r=rectOf(live.anchor),g=geometry(live.anchor),m=mapped(live.anchor),y=g.y+clamp(((m?vClientY(e.clientY):e.clientY)-r.top)/r.height)*r.height;return [g.x+clamp((e.clientX-r.left)/r.width)*r.width,m&&gapEls.size?toAct(y):y];}
        function drawLasso(){dropOverlay('data-yja-lasso');if(!live?.lasso)return;layer.append(svg('polygon',{'data-yja-lasso':'',points:live.lasso.map(p=>p.join(',')).join(' '),fill:'#1764d2','fill-opacity':'.09',stroke:'#1764d2','stroke-width':1.5,'stroke-dasharray':'5 3','pointer-events':'none'}));}
        // v51: 편집 도구에서 빈 곳을 끌면 사각형 범위 선택(Shift: 기존 선택에 추가). 선택한 것은 함께 옮기고·크기 바꾸고·Delete로 지운다.
        function startMarquee(e,anchor,add){live.activeTool='lasso';live.marquee=true;const p=lassoPoint(e);live.mstart=p;live.lasso=[p];live.layout=layoutOf(anchor);live.add=add;drawLasso();refresh();}
        function lassoMove(e){if(!live.lasso)return;if(!matches({anchor:live.anchor,layout:live.layout})){finish(false);return;}
            if(live.marquee){const p=lassoPoint(e),a=live.mstart;live.lasso=[a,[p[0],a[1]],p,[a[0],p[1]]];drawLasso();return;}
            const p=lassoPoint(e),a=live.lasso.at(-1);if(Math.hypot(p[0]-a[0],p[1]-a[1])>=3){if(live.lasso.length>=256)live.lasso=live.lasso.filter((_,i)=>i%2===0);live.lasso.push(p);}drawLasso();}
        function completeLasso(l){
            if(!matches({anchor:l.anchor,layout:l.layout}))return;
            if(!validLasso(l.lasso))return;
            const prior=selectedItems().filter(s=>s.anchor===l.anchor);
            const cache=new Map(),hit=strokes.filter(s=>s.anchor===l.anchor&&matches(s,cache)&&lassoHit(s.tool,xy(s,strokeGeometry(s,cache)),s.width,l.lasso));
            selected=new Set([...(l.add?prior:[]),...hit].map(s=>s.id));tool='edit';
        }
        function deleteSelection(){finish(false);if(!['edit','lasso'].includes(tool)||!visible||navHeld)return;const items=selectedItems();if(!items.length)return;const ids=new Set(items.map(s=>s.id));selected.clear();commit(strokes.filter(s=>!ids.has(s.id)));}
        // v70: 그림 하나·조작 하나에서 오류가 나도 판서 전체가 멈추지 않게 — 그 그림만 건너뛰고, 하던 조작은 취소한다
        function overlayNode(attr){for(let n=layer.lastElementChild;n;n=n.previousElementSibling){if(n.hasAttribute(attr))return n;if(n.hasAttribute('data-stroke')&&!OVERLAYS.some(a=>n.hasAttribute(a)))return null;}return null;}
        function dropOverlay(attr){overlayNode(attr)?.remove();}
        let faultShown=0,bakeHint=null;
        function drawFault(err,s){if(faultShown++<3)console.warn('[판서] 그리지 못한 항목',s?.id,s?.tool,err);status('일부 판서를 그리지 못함(나머지는 그대로)',true);}
        function recover(err){console.error('[판서] 조작 오류',err);const l=live;live=null;ghost=null;
            try{if(l&&layer.hasPointerCapture(l.pointer))layer.releasePointerCapture(l.pointer);}catch{}
            try{dropOverlay('data-yja-live');}catch{}status('조작 중 오류가 나서 그 동작만 취소함',true);schedule();}
        const safe=fn=>function(...a){try{return fn.apply(this,a);}catch(err){recover(err);}};
        function render() {
            syncPageLayer();updateGaps();const gk=gapKey();
            const cache=new Map(),shown=[],keep=new Set(),previews=new Map([...(live?.transform?.next||[]),...(live?.transform?.wireNext||[]),...(live?.mid?.next?[live.mid.next]:[])].map(s=>[s.id,s]));computeJunctions(cache);layoutHidden=0;
            // Remove only ephemeral overlays; committed SVG nodes survive ordinary edits.
            layer.querySelectorAll('[data-yja-remote]').forEach(n=>n.remove());   // 여러 미리보기 획을 한꺼번에 지운다
            for(const attr of OVERLAYS)dropOverlay(attr);
            // v70: 고른 것을 옮기는(크기 그대로) 동안에는 다시 그리지 않고 이미 그린 것을 그만큼 밀어 보여 준다 — 판서가 많아도 끊기지 않게
            //      손을 떼어 확정할 때도 같은 양만큼 민 그림을 그대로 쓴다(bakeHint) — 많이 옮겨도 손 뗄 때 멈칫하지 않게
            const T=live?.transform,bake=bakeHint;bakeHint=null;let sx=0,sy=0,moving=null;
            const tfOf=(x,y)=>`translate(${+x.toFixed(2)} ${+y.toFixed(2)})`,setShift=(entry,tf)=>{if(entry.shift!==tf){if(tf)entry.node.setAttribute('transform',tf);else entry.node.removeAttribute('transform');entry.shift=tf;}};
            if(T&&!T.pivot&&T.next!==T.base&&T.base.length&&T.base[0].points.length){const an=T.original[0].anchor;if(!(mapped(an)&&gapEls.size)){const G=geometry(an),a=T.base[0].points[0],b=T.next[0].points[0];
                sx=(b[0]-a[0])*G.w;sy=(b[1]-a[1])*G.h;moving=new Set(T.next.map(x=>x.id));}}
            for(const s of strokes){if(!matches(s,cache)){if(!(isBoardId(s.anchor)&&(board.hidden||s.anchor!==activeBoard))&&!isGapId(s.anchor))layoutHidden++;continue;}
                let entry=nodeCache.get(s.id);
                if(moving?.has(s.id)&&entry&&entry.item===s){const g0=strokeGeometry(s,cache)||geometry(s.anchor);
                    if(entry.k===JSON.stringify([g0.x,g0.y,g0.w,g0.h,mapped(s.anchor)?gk:'',junctionMask.get(s.id)||0])){setShift(entry,tfOf((entry.bx||0)+sx,(entry.by||0)+sy));
                        if(entry.node.style.visibility)entry.node.style.visibility='';shown.push(entry.node);keep.add(s.id);continue;}}
                const item=previews.get(s.id)||s,g=strokeGeometry(item,cache)||geometry(item.anchor),k=JSON.stringify([g.x,g.y,g.w,g.h,mapped(item.anchor)?gk:'',junctionMask.get(s.id)||0]);
                // 되돌리기·다시 하기로 방금 옮기기 전/후를 오갈 때도 같은 그림을 밀어서 쓴다(entry.alt)
                if(entry&&item===s&&entry.item!==s&&entry.k===k&&!(mapped(s.anchor)&&gapEls.size)&&(bake?.from.get(s.id)===entry.item||entry.alt?.item===s)){
                    if(entry.alt?.item===s){const cur={item:entry.item,bx:entry.bx||0,by:entry.by||0};entry.item=s;entry.bx=entry.alt.bx;entry.by=entry.alt.by;entry.alt=cur;}
                    else{entry.alt={item:entry.item,bx:entry.bx||0,by:entry.by||0};entry.item=s;entry.bx=(entry.bx||0)+bake.dx;entry.by=(entry.by||0)+bake.dy;}
                    entry.baked=entry.bx||entry.by?tfOf(entry.bx,entry.by):null;setShift(entry,entry.baked);}
                else if(!entry||entry.item!==item||entry.k!==k){let node;try{node=graphic(item,g);}catch(err){drawFault(err,s);if(entry){entry.node.remove();nodeCache.delete(s.id);}continue;}if(entry)entry.node.remove();entry={item,k,node};nodeCache.set(s.id,entry);}
                else setShift(entry,entry.baked||null);
                const vis=live?.ids.has(s.id)||textDraft?.id===s.id?'hidden':'';if(entry.node.style.visibility!==vis)entry.node.style.visibility=vis;shown.push(entry.node);keep.add(s.id);
            }
            for(const [id,entry] of nodeCache)if(!keep.has(id)){entry.node.remove();nodeCache.delete(id);}
            // Preserve document z-order including undo/redo and imported order.
            const existing=Array.from(layer.children);if(existing.length!==shown.length||shown.some((node,i)=>existing[i]!==node)){
                for(let i=0;i<shown.length;i++){const at=layer.children[i];if(at!==shown[i])layer.insertBefore(shown[i],at||null);}
            }
            if(live?.s&&matches(live.s,cache)){const node=graphic(live.s,strokeGeometry(live.s,cache));node.setAttribute('data-yja-live','');layer.append(node);}
            for(const rp of (remotePreview||[]))if(!keep.has(rp.id)&&matches(rp,cache)){try{const node=graphic(rp,strokeGeometry(rp,cache));node.setAttribute('data-yja-remote','');layer.append(node);}catch{}}
            drawLaser();drawSelection();drawLasso();drawGhost();if(!(live?.transform||live?.mid))refresh();   // v70: 끄는 동안에는 도구함 갱신을 쉼
        }
        let raf = 0;
        function schedule() { if (!raf)
            raf = requestAnimationFrame(() => { raf = 0; try{render();}catch(err){console.error('[판서] 그리기 오류',err);} }); }
        let liveFrame = 0;
        function scheduleLive() { if (!liveFrame)
            liveFrame = requestAnimationFrame(() => { liveFrame = 0; dropOverlay('data-yja-live'); if (live?.s && matches(live.s)) {
                const g = graphic(live.s);
                g.setAttribute('data-yja-live', '');
                layer.append(g);
            } }); }
        function drawLaser(){dropOverlay('data-yja-laser');if(!laserPoint||!visible)return;const r=geometry(laserPoint.anchor),p=laserPoint.point,x=r.x+p[0]*r.w,y0=r.y+p[1]*r.h,y=gapEls.size&&mapped(laserPoint.anchor)?toAct(y0):y0;const g=svg('g',{'data-yja-laser':'','pointer-events':'none'});g.append(svg('circle',{cx:x,cy:y,r:13,fill:'#ff3344',opacity:.22}),svg('circle',{cx:x,cy:y,r:4,fill:'#ff3344'}));layer.append(g);}
        function clearLaser(){clearTimeout(laserTimer);laserPoint=null;drawLaser();}
        function setLaser(e,a){clearTimeout(laserTimer);laserPoint={anchor:a,point:localPoint(e,a)};drawLaser();}
        function erase(e,samples=[e]) {
            const r=layer.getBoundingClientRect();
            const cache=new Map(),keys=[...sections.map(anchorId),...gaps.map(g=>g.id),...(pageEnabled?[PAGE_ANCHOR]:[])].map(id=>{const state=anchorState(id,cache);return [id,state?geometryKey(state):null];}),signature=JSON.stringify([keys,gapKey()]);
            // Do not bridge an eraser trajectory across a changed coordinate frame.
            if(!live.eraseIndex||live.eraseIndex.signature!==signature){const grid=makeGrid();for(const s of strokes)if(matches(s,cache)){const pts=xy(s,strokeGeometry(s,cache));grid.add([s,pts],hitBounds(s,pts));}live.eraseIndex={signature,grid};live.eraseLast=null;}
            for(const q of samples){
                const x=q.clientX-r.left,y=q.clientY-r.top,prev=live.eraseLast||[x,y];live.eraseLast=[x,y];
                const pad=Math.max(0,eraserSize-7),query={l:Math.min(x,prev[0])-pad,t:Math.min(y,prev[1])-pad,r:Math.max(x,prev[0])+pad,b:Math.max(y,prev[1])+pad};
                for(const [s,pts] of live.eraseIndex.grid.query(query)){if(live.ids.has(s.id))continue;
                    if(sweptHit(s.tool,pts,s.width,prev,[x,y],eraserSize)){live.ids.add(s.id);const entry=nodeCache.get(s.id);if(entry)entry.node.style.visibility='hidden';}}
            }
        }
        const textCanvas=el('canvas'),textContext=textCanvas.getContext('2d');
        function measureText(t,size){if(!textContext)return t.length*size;textContext.font=size+'px system-ui,sans-serif';return textContext.measureText(t).width;}
        let noteSize=18, textDraft=null, noteActions=null;
        function textAt(e){const r=layer.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,cache=new Map();return strokes.slice().reverse().find(s=>s.tool==='text'&&matches(s,cache)&&strokeHit('text',xy(s,strokeGeometry(s,cache)),1,x,y,3));}
        function closeText(cancel=false){return !textDraft||textDraft.close(cancel);}
        function showNoteActions(items){
            noteActions?.remove();noteActions=null;
            const circuit=items.length>0&&items.every(s=>s.tool==='sym'||WIRES.includes(s.tool));
            if(textDraft||!visible||navHeld||live?.transform||live?.mid||tool!=='edit'||!(circuit||(items.length===1&&items[0].tool==='text')))return;
            const item=items[0],box=selectionBox(items),r=layer.getBoundingClientRect();
            if(box.b+r.top<0||box.t+r.top>innerHeight)return;
            const bar=el('div','yja-note-actions');bar.setAttribute('role','group');bar.setAttribute('aria-label','선택 주석 조작');
            const action=(name,fn)=>{const b=el('button','',name);b.type='button';b.addEventListener('click',fn);bar.append(b);};
            if(circuit){if(items.some(s=>s.tool==='sym')){action('⟳ 회전',()=>rotateAction());action('⇋ 반전',()=>mirrorAction());}
                const syms=items.filter(s=>s.tool==='sym'&&SYMBOLS[s.kind]?.groups);   // v69: 줄 수
                for(const k of Object.keys(LINE_NAMES)){const has=syms.filter(s=>SYMBOLS[s.kind].groups[k]);if(!has.length)continue;const vals=[...new Set(has.map(s=>linesOf(s)(k)))],ctl=el('span','yja-na-lines'),mb=el('button','','−'),pb=el('button','','+');
                    mb.type=pb.type='button';mb.setAttribute('aria-label',LINE_NAMES[k]+' 줄 줄이기');pb.setAttribute('aria-label',LINE_NAMES[k]+' 줄 늘리기');mb.title=pb.title='버스 한 줄 대신 핀을 하나씩(붙은 배선은 같은 핀을 따라감)';
                    mb.addEventListener('click',()=>linesAction(k,-1));pb.addEventListener('click',()=>linesAction(k,1));ctl.append(el('span','',LINE_NAMES[k]+' '+(vals.length===1?vals[0]:'…')+'줄'),mb,pb);bar.append(ctl);}if(items.length===1&&WIRES.includes(item.tool))action('꺾임 바꾸기',()=>cycleRoute());action('⧉ 복제',()=>duplicateSel());action('삭제',()=>deleteSelection());}   // v67
            else {action('수정',()=>openText(null,item.anchor,item));action('삭제',()=>deleteSelection());}
            document.body.append(bar);noteActions=bar;const w=bar.offsetWidth,h=bar.offsetHeight;
            bar.style.left=Math.max(4,Math.min(innerWidth-w-4,r.left+box.l))+'px';bar.style.top=Math.max(4,Math.min(innerHeight-h-4,r.top+box.t-h-6<4?r.top+box.b+6:r.top+box.t-h-6))+'px';
        }
        function openText(e,anchor,existing=null){
            if(textDraft)return;
            const r=rectOf(anchor),g=geometry(anchor),oldBox=existing?pixelBounds(xy(existing,strokeGeometry(existing))):null;
            const start=oldBox?[(oldBox.l-g.x)/g.w,((mapped(anchor)?toVirt(oldBox.t):oldBox.t)-g.y)/g.h]:localPoint(e,anchor),layout=layoutOf(anchor);
            const ink=styleFor(presetKey(tool)||lastInk),paint=existing?.color||ink.color,alpha=existing?.opacity??(existing?1:ink.opacity??defaultOpacity(lastInk));
            const editor=el('div','yja-text-dialog yja-inline-note');editor.setAttribute('role','group');editor.setAttribute('aria-label','텍스트 주석 직접 편집');
            const area=el('textarea');area.rows=1;area.maxLength=500;area.placeholder='주석 입력';area.setAttribute('aria-label','주석 내용');area.value=existing?.sourceText??existing?.text??'';editor.append(area);
            const bar=el('div','yja-text-actions'),size=el('select');size.setAttribute('aria-label','주석 글자 크기');
            const initial=existing?Math.max(1,Math.round((oldBox.b-oldBox.t)/existing.text.split('\n').length/1.25)):noteSize;
            for(const n of [...new Set([12,14,16,18,20,24,28,32,initial])].sort((a,b)=>a-b)){const opt=el('option','',n+'px');opt.value=String(n);size.append(opt);}size.value=String(initial);bar.append(size);
            const action=(name,fn)=>{const b=el('button','',name);b.type='button';b.addEventListener('click',fn);bar.append(b);};
            action('완료',()=>closeText());action('취소',()=>closeText(true));editor.append(bar);
            const msg=el('div','yja-text-message','');msg.setAttribute('role','status');editor.append(msg);
            document.body.append(editor);noteActions?.remove();noteActions=null;
            let composing=false;
            const widthPx=Math.max(24,Math.min(g.w,oldBox?Math.max(oldBox.r-oldBox.l,120):280,Math.max(24,innerWidth-24)));
            const wrap=(raw,fs)=>{const result=[];for(const line of raw.split('\n')){let cur='';for(const ch of line){if(cur&&measureText(cur+ch,fs)>widthPx-10){result.push(cur);cur='';}cur+=ch;}result.push(cur);}return result;};
            function position(){const a=rectOf(anchor);editor.style.left=Math.max(4,Math.min(innerWidth-widthPx-8,a.left+start[0]*a.width))+'px';editor.style.top=Math.max(4,Math.min(innerHeight-80,clientOfV(anchor,a.top+start[1]*a.height)))+'px';}
            function update(){const fs=Number(size.value);area.style.fontSize=fs+'px';const rgb=paint.slice(1).match(/../g).map(v=>parseInt(v,16)/255),lum=rgb.reduce((n,v,i)=>n+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0);area.style.setProperty('--yja-note-color',paint);area.style.setProperty('--yja-note-bg',lum>.179?'#15171c':'#ffffff');area.style.width=widthPx+'px';area.style.height='auto';area.style.height=Math.min(240,Math.max(fs*1.25+10,area.scrollHeight+2))+'px';position();}
            function dispose(){textDraft=null;editor.remove();window.removeEventListener('scroll',position,true);window.removeEventListener('resize',position);}
            function close(cancel){if(composing&&!cancel)return false;
                const raw=area.value.replace(/\r\n?/g,'\n').trim();
                if(cancel){dispose();render();return true;}
                if(!raw){dispose();if(existing){selected.clear();commit(strokes.filter(s=>s.id!==existing.id));}else render();return true;}
                if(!validText(raw)){msg.textContent='최대 500자, 8줄까지 입력할 수 있습니다.';return false;}
                if(!anchors.has(anchor)||!sameLayout(layout,layoutOf(anchor))||(existing&&!strokes.includes(existing))){msg.textContent='교재 또는 주석이 변경되었습니다. 취소 후 다시 선택하세요.';return false;}
                const fs=Number(size.value),lines=wrap(raw,fs),text=lines.join('\n'),now=geometry(anchor),w=Math.max(fs,...lines.map(t=>measureText(t,fs)))+2,h=fs*1.25*lines.length;
                if(!validText(text)||w>now.w||h>now.h){msg.textContent='주석이 너무 큽니다. 글자 크기 또는 내용을 줄이세요.';return false;}
                if(!existing&&(strokes.length>=LIMIT||strokes.reduce((n,s)=>n+s.points.length,0)+2>TOTAL_POINTS)){msg.textContent='판서 한도 도달';return false;}
                const x=Math.max(0,Math.min(start[0]*now.w,now.w-w)),y=Math.max(0,Math.min(start[1]*now.h,now.h-h));
                const item=bindPageStroke({id:existing?.id||globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),anchor,tool:'text',color:paint,width:1,opacity:alpha,text,sourceText:raw,layout,points:[[x/now.w,y/now.h,1],[(x+w)/now.w,(y+h)/now.h,1]]});
                noteSize=fs;dispose();setTool('edit');selected=new Set([item.id]);commit(existing?strokes.map(s=>s===existing?item:s):[...strokes,item]);return true;
            }
            textDraft={editor,id:existing?.id,close};area.addEventListener('input',update);size.addEventListener('change',update);
            area.addEventListener('compositionstart',()=>{composing=true;});area.addEventListener('compositionend',()=>{composing=false;update();});
            editor.addEventListener('keydown',ev=>{if(composing||ev.isComposing||ev.keyCode===229)return;if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();close(true);}else if(ev.key==='Enter'&&(ev.ctrlKey||ev.metaKey)){ev.preventDefault();ev.stopPropagation();close(false);}});
            window.addEventListener('scroll',position,true);window.addEventListener('resize',position);update();render();area.focus({preventScroll:true});if(existing)area.setSelectionRange(area.value.length,area.value.length);
        }
        // v50: 캡처 이미지 붙여넣기 (Ctrl+V). 큰 그림은 자동으로 줄이고 압축해 브라우저 저장소에 맞춘다.
        const IMAGE_TARGET = 360000, STORE_BUDGET = 4500000;
        const blobToDataUrl = b => new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=()=>no(r.error);r.readAsDataURL(b);});
        async function shrinkImage(blob){
            // v57: 줄이는 동안 만든 그림판(캔버스)·원본 그림을 바로 놓아준다(그래픽 메모리를 붙잡아 두지 않게)
            const bmp=await createImageBitmap(blob);const W=bmp.width,H=bmp.height;
            const c=document.createElement('canvas');
            try{
                if(!W||!H)throw Error('그림 크기 오류');
                let scale=Math.min(1,1920/Math.max(W,H));
                if(scale===1&&blob.size*1.37<=IMAGE_TARGET&&/^image\/(png|jpeg|webp)$/.test(blob.type)){const src=await blobToDataUrl(blob);if(validImageSrc(src))return {src,ow:W,oh:H,shrunk:false};}
                const enc=(type,q)=>new Promise(ok=>c.toBlob(ok,type,q));
                let best=null;
                for(let round=0;round<8;round++){
                    const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
                    c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';ctx.drawImage(bmp,0,0,w,h);
                    for(const q of [0.9,0.8,0.7,0.6]){
                        let out=await enc('image/webp',q);if(!out||out.type!=='image/webp')out=await enc('image/jpeg',q);
                        if(!out)continue;best={blob:out,w,h};if(out.size*1.37<=IMAGE_TARGET)break;
                    }
                    if(best&&best.blob.size*1.37<=IMAGE_TARGET)break;
                    if(Math.max(w,h)<=360)break;scale*=0.8;
                }
                if(!best)throw Error('그림 변환 실패');
                const src=await blobToDataUrl(best.blob);
                if(!validImageSrc(src))throw Error('그림이 너무 큽니다');
                return {src,ow:W,oh:H,shrunk:true};
            }finally{bmp.close?.();c.width=0;c.height=0;}
        }
        async function pasteImage(blob){
            if(strokes.length>=LIMIT){status('판서 한도 도달',true);return;}
            status('그림 넣는 중…');
            let img;try{img=await shrinkImage(blob);}catch(err){status('그림을 넣지 못했습니다: '+(err?.message||err),true);return;}
            const used=(storedRaw||'').length;
            if(used+img.src.length>STORE_BUDGET){status('저장 공간 부족: 그림을 넣지 않았습니다. 다른 그림을 지우거나 내보내기 후 정리하세요.',true);return;}
            const cx=document.documentElement.clientWidth/2,cy=document.documentElement.clientHeight/2;
            const anchor=anchorAt({clientX:cx,clientY:cy});
            if(!anchor||!(anchor===PAGE_ANCHOR||anchors.has(anchor))){status('그림을 놓을 교재 위치를 찾지 못했습니다',true);return;}
            const r=rectOf(anchor);if(!r.width||!r.height){status('그림을 놓을 위치 오류',true);return;}
            const dpr=window.devicePixelRatio||1;
            // 캡처는 화면 픽셀 기준이므로 원래 크기(화면에 보이던 크기)로 놓고, 교재 폭·화면 높이에 맞춰 줄인다.
            let w=img.ow/dpr,h=img.oh/dpr;
            // v56: 왼쪽 장 목록·메뉴 위가 아니라 본문 칸 위에 놓는다(메뉴 위에서는 판서가 막혀 그림 일부에 쓸 수 없었다)
            const col=sections.filter(e=>e!==board).map(e=>e.getBoundingClientRect()).find(q=>q.width>0&&cy>=q.top&&cy<=q.bottom)||host.getBoundingClientRect();
            const colL=Math.max(r.left,col.left),colW=Math.max(1,Math.min(r.left+r.width,col.left+col.width)-colL);
            const fit=Math.min(1,(colW*0.96)/w,(document.documentElement.clientHeight*0.7)/h,r.height/h);w*=fit;h*=fit;
            let x=colL+colW/2-r.left-w/2,y=(mapped(anchor)?vClientY(cy):cy)-r.top-h/2;x=Math.max(0,Math.min(x,r.width-w));y=Math.max(0,Math.min(y,r.height-h));
            if(![x,y,w,h,r.width,r.height].every(Number.isFinite)||w<=0||h<=0){status('그림을 놓을 위치 계산 오류',true);return;}
            const item=bindPageStroke({id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),anchor,tool:'image',color:'#000000',width:1,opacity:1,src:img.src,layout:layoutOf(anchor),points:[[x/r.width,y/r.height,1],[(x+w)/r.width,(y+h)/r.height,1]]});
            // v56: 넣은 뒤에도 쓰던 펜을 그대로 둔다. 이전에는 '편집'으로 바뀌어 그 뒤 펜으로 써도 판서가 안 되었다
            //      (그림이 화면 대부분을 덮으면 그림을 끌기만 해 '멈춘 것'처럼 보였다). 옮기기·크기 바꾸기는 '편집'에서.
            finish(false);clearLaser();if(tool==='edit')selected=new Set([item.id]);commit([...strokes,item]);
            const kb=Math.round(img.src.length*0.75/1024);
            status((img.shrunk?`그림 넣음 (자동으로 줄임 · ${kb}KB)`:`그림 넣음 (${kb}KB)`)+(tool==='edit'?'':' · 바로 쓸 수 있음, 옮기려면 편집'));
        }
        window.addEventListener('paste',e=>{
            if(!visible||textDraft||live)return;
            const t=e.target;if(t?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))return;
            const item=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&/^image\//.test(i.type));
            const file=item?.getAsFile();if(!file)return;
            e.preventDefault();e.stopPropagation();pasteImage(file).catch(err=>{console.warn('YJA paste',err);status('그림을 넣지 못했습니다: '+(err?.message||err),true);});
        },true);
        // v67: 회로 편집 — 격자 맞춤, 부품 미리보기, 부품 끌어 옮기기(연결된 배선이 따라옴), 회전·반전·복제, 배선 끝 붙이기, 연결점
        // 정규화 좌표 p를 격자(gridU px, 그 판서 기준의 왼쪽 위에서)에 맞춘다
        // 격자 기준점(px): 판서노트는 모눈 무늬의 왼쪽 위, 그 밖은 판서 기준의 왼쪽 위
        function gridOrigin(anchor){if(!isBoardId(anchor))return [0,0];const gr=board.querySelector('.yja-board-grid'),b=board.getBoundingClientRect();if(!gr)return [0,0];const r=gr.getBoundingClientRect(),cs=getComputedStyle(gr);return [r.left+(parseFloat(cs.borderLeftWidth)||0)-b.left,r.top+(parseFloat(cs.borderTopWidth)||0)-b.top];}
        const snapPx=(v,o)=>Math.round((v-o)/gridU)*gridU+o;
        function snapNorm(anchor,p,g=geometry(anchor)){const [ox,oy]=gridOrigin(anchor);return [clamp(snapPx(p[0]*g.w,ox)/g.w),clamp(snapPx(p[1]*g.h,oy)/g.h),p[2]];}
        // 부품 상자: 가운데를 c(정규화)에 두고 왼쪽 위를 격자에 맞춘다(크기 = 기호 좌표 × gridU/10)
        function symPlace(anchor,c,kind,rot=symRot,n){
            const S=symDef(kind,n),g=geometry(anchor),s=gridU/10,odd=rot%2===1,w=(odd?S.H:S.W)*s,h=(odd?S.W:S.H)*s;
            const [ox,oy]=gridOrigin(anchor);let x=snapPx(c[0]*g.w-w/2,ox),y=snapPx(c[1]*g.h-h/2,oy);
            x=Math.max(0,Math.min(g.w-w,x));y=Math.max(0,Math.min(g.h-h,y));
            return [[x/g.w,y/g.h,1],[Math.min(1,(x+w)/g.w),Math.min(1,(y+h)/g.h),1]];
        }
        // 화면(층) 좌표의 부품 상자
        const symBoxPx=(s,cache)=>pixelBounds(xy(s,strokeGeometry(s,cache)||geometry(s.anchor)));
        // 누른 곳의 부품(위에 그린 것부터). nearPinFree: 배선 도구에서는 핀 가까이(배선 시작)는 부품으로 보지 않는다.
        function partAt(e,nearPinFree=false){
            const r=layer.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,cache=new Map();
            return strokes.slice().reverse().find(s=>{if(s.tool!=='sym'||!matches(s,cache))return false;const box=symBoxPx(s,cache);
                if(x<box.l-2||x>box.r+2||y<box.t-2||y>box.b+2)return false;
                if(nearPinFree&&symPins(s.kind,box,s.rot||0,!!s.flip,s.n).some(q=>Math.hypot(q.x-x,q.y-y)<=12))return false;return true;});
        }
        // 붙을 자리: 부품 핀, 도형 변 가운데, 다른 배선 끝
        const SNAP_PX=16,snapTools=['sym','rect','circle','diamond','elbow','wire'];
        function snapTargets(t,pts){
            if(t.tool==='sym')return symPins(t.kind,pixelBounds(pts),t.rot||0,!!t.flip,t.n);
            if(WIRES.includes(t.tool)){const r=routePoints(pts[0],pts.at(-1),t.route,t.m,t.da,t.db);return [{x:r[0][0],y:r[0][1],dir:null},{x:r.at(-1)[0],y:r.at(-1)[1],dir:null}];}
            const box=pixelBounds(pts),mx=(box.l+box.r)/2,my=(box.t+box.b)/2;return [{x:box.l,y:my,dir:'l'},{x:box.r,y:my,dir:'r'},{x:mx,y:box.t,dir:'t'},{x:mx,y:box.b,dir:'b'}];
        }
        // 배선 끝: 가까운 핀·끝점(16px) → 다른 배선의 선 위(8px) → 격자
        function wireSnap(s,p){
            const g=geometry(s.anchor),m=mapped(s.anchor)&&gapEls.size>0,X=g.x+p[0]*g.w,Yv=g.y+p[1]*g.h,Y=m?toAct(Yv):Yv;
            const cache=new Map(),back=q=>[clamp((q[0]-g.x)/g.w),clamp(((m?toVirt(q[1]):q[1])-g.y)/g.h),p[2]];let best=null,bd=SNAP_PX;
            for(const t of strokes){if(t.anchor!==s.anchor||t.id===s.id||!snapTools.includes(t.tool)||!matches(t,cache))continue;
                for(const q of snapTargets(t,xy(t,strokeGeometry(t,cache)))){const d=Math.hypot(q.x-X,q.y-Y);if(d<bd){bd=d;best=q;}}}
            if(best)return {p:back([best.x,best.y]),dir:best.dir};
            let seg=null;bd=8;
            for(const t of strokes){if(t.anchor!==s.anchor||t.id===s.id||!WIRES.includes(t.tool)||!matches(t,cache))continue;const pts=xy(t,strokeGeometry(t,cache)),r=routePoints(pts[0],pts.at(-1),t.route,t.m,t.da,t.db);
                for(let i=1;i<r.length;i++){const a=r[i-1],b=r[i],h=Math.abs(a[1]-b[1])<.01,q=h?[Math.max(Math.min(a[0],b[0]),Math.min(Math.max(a[0],b[0]),X)),a[1]]:[a[0],Math.max(Math.min(a[1],b[1]),Math.min(Math.max(a[1],b[1]),Y))],d=Math.hypot(q[0]-X,q[1]-Y);if(d<bd){bd=d;seg=q;}}}
            if(seg)return {p:back(seg),dir:null};
            return {p:snapNorm(s.anchor,p,g),dir:null};
        }
        // 부품 미리보기(놓기 전): 펜·마우스를 따라다니며 놓일 자리를 보여 준다
        function drawGhost(){
            dropOverlay('data-yja-ghost');
            if(!ghost||tool!=='sym'||live||!visible||navHeld||!SYMBOLS[symKind])return;
            if(!(ghost.anchor===PAGE_ANCHOR||anchors.has(ghost.anchor)))return;
            const tmp={id:'ghost',anchor:ghost.anchor,tool:'sym',kind:symKind,rot:symRot,flip:symFlip,...(symLines(symKind)?{n:symLines(symKind)}:{}),color,width,layout:layoutOf(ghost.anchor),points:symPlace(ghost.anchor,ghost.p,symKind,symRot,symLines(symKind))};
            const node=graphic(tmp,geometry(ghost.anchor));node.setAttribute('data-yja-ghost','');node.setAttribute('opacity','.45');node.setAttribute('pointer-events','none');layer.append(node);
        }
        function ghostMove(e){
            if(tool!=='sym'||live||!visible||navHeld||e.pointerType==='touch'||e.target?.closest?.('.yja-ui,.yja-board-nav,.yja-note-actions,.yja-gap-bar')){if(ghost){ghost=null;drawGhost();}return;}
            const a=anchorAt(e);if(!a){if(ghost){ghost=null;drawGhost();}return;}
            const r=rectOf(a);if(!r.width||!r.height)return;
            ghost={anchor:a,p:[clamp((e.clientX-r.left)/r.width),clamp(((mapped(a)?vClientY(e.clientY):e.clientY)-r.top)/r.height),1]};drawGhost();
        }
        // 편집 틀(지금 판서 기준)로 옮긴 사본: 전체 판서·판서노트 판서는 지금 크기 기준으로 다시 표현한다(editDown과 같은 방법)
        function inFrame(s,g,cache){if(s.anchor!==PAGE_ANCHOR&&!isBoardId(s.anchor))return s;const old=strokeGeometry(s,cache)||g;return {...s,layout:layoutOf(s.anchor),points:s.points.map(p=>[clamp((old.x+p[0]*old.w-g.x)/g.w),clamp((old.y+p[1]*old.h-g.y)/g.h),p[2]])};}
        const boxN=(s,g)=>{const b=pointBounds(s.points);return {l:b.l*g.w,t:b.t*g.h,r:b.r*g.w,b:b.b*g.h};};
        const pinsN=(s,g)=>symPins(s.kind,boxN(s,g),s.rot||0,!!s.flip,s.n);
        // 움직이는 부품의 핀에 끝이 붙은 배선 찾기(같은 판서 기준, 함께 움직이지 않는 배선)
        function findAttach(parts,g,cache,skip){
            const wires=[],attach=[];
            strokes.forEach(w=>{if(!WIRES.includes(w.tool)||w.anchor!==parts[0]?.anchor||skip.has(w.id)||!matches(w,cache))return;const fw=inFrame(w,g,cache);let hit=false;
                [0,1].forEach(end=>{const p=fw.points[end],px=[p[0]*g.w,p[1]*g.h];parts.forEach((s,pi)=>{if(s.tool!=='sym')return;pinsN(s,g).forEach((q,qi)=>{if(Math.hypot(q.x-px[0],q.y-px[1])<2.5){attach.push({w:wires.length,end,part:pi,pin:qi,id:q.id,dir:q.dir});hit=true;}});});});
                if(hit)wires.push(fw);});
            return {wires,attach};
        }
        // 부품이 바뀐 뒤(옮김·회전·반전·줄 수) 붙어 있던 배선 끝을 새 핀 자리로(핀 id로 찾음. 줄 수를 줄여 핀이 없어지면 그 배선 끝은 핀 밖으로 두 칸 물러나 끊긴 채 남음 — 다른 핀이 그 자리로 와도 잘못 이어지지 않게)
        function followPins(wires,attach,parts,g){
            const out=wires.map(w=>({...w,points:w.points.map(p=>p.slice())}));
            for(const a of attach){const ps=pinsN(parts[a.part],g),q=a.id!==undefined?ps.find(p=>p.id===a.id):ps[a.pin],w=out[a.w];if(!q){if(a.id!==undefined&&DIRS[a.dir]){const v=DIRS[a.dir],p=w.points[a.end];w.points[a.end]=[clamp(p[0]+v[0]*2*gridU/g.w),clamp(p[1]+v[1]*2*gridU/g.h),1];delete w[a.end?'db':'da'];}continue;}w.points[a.end]=[clamp((q.x)/g.w),clamp((q.y)/g.h),1];if(w.route==='auto')w[a.end?'db':'da']=q.dir;}
            return out;
        }
        // editDown이 부르는 준비: 부품이 있으면 격자에 맞춰 옮기고, 붙은 배선이 따라오게 한다
        function circuitDrag(items,base,g){
            if(!items.some(s=>s.tool==='sym'))return {};
            const cache=new Map(),{wires,attach}=findAttach(base,g,cache,new Set(items.map(s=>s.id)));
            const ref=base.find(s=>s.tool==='sym');return {snap:true,ref:pointBounds(ref.points),wireBase:wires,attach};
        }
        // 옮기는 양을 격자에 맞춘다(기준 부품의 왼쪽 위가 격자 위에 오게)
        function snapDelta(t,dx,dy,g){const [ox,oy]=gridOrigin(t.original[0].anchor),L=(t.ref.l+dx)*g.width,T=(t.ref.t+dy)*g.height;return [snapPx(L,ox)/g.width-t.ref.l,snapPx(T,oy)/g.height-t.ref.t];}
        function rubber(t,g){return followPins(t.wireBase,t.attach,t.next,g);}
        // 고른 부품을 바꾸고(회전·반전) 붙은 배선도 함께 고쳐 한 번에 적용
        function changeParts(fn){
            finish(false);const items=selectedItems();if(!items.length||!items.some(s=>s.tool==='sym'))return false;
            const anchor=items[0].anchor;if(items.some(s=>s.anchor!==anchor))return false;
            const g=geometry(anchor),cache=new Map(),base=items.map(s=>inFrame(s,g,cache));
            const {wires,attach}=findAttach(base,g,cache,new Set(items.map(s=>s.id)));
            const next=base.map(s=>s.tool==='sym'?fn(s,g):s),moved=followPins(wires,attach,next,g);
            const byId=new Map([...next,...moved].map(s=>[s.id,bindPageStroke(s,cache)]));commit(strokes.map(s=>byId.get(s.id)||s));return true;
        }
        // 회전: 상자 가운데를 축으로 90°, 왼쪽 위는 격자에
        function rotatePart(s,g){const b=boxN(s,g),cx=(b.l+b.r)/2,cy=(b.t+b.b)/2,w=b.b-b.t,h=b.r-b.l,[ox,oy]=gridOrigin(s.anchor);let x=snapPx(cx-w/2,ox),y=snapPx(cy-h/2,oy);x=Math.max(0,Math.min(g.w-w,x));y=Math.max(0,Math.min(g.h-h,y));
            return {...s,rot:((s.rot||0)+1)%4,points:[[x/g.w,y/g.h,1],[Math.min(1,(x+w)/g.w),Math.min(1,(y+h)/g.h),1]]};}
        // 반전: 좌우(부품 기준). 90°·270° 회전 상태에서는 화면 기준 상하가 된다.
        const mirrorPart=s=>({...s,flip:!s.flip});
        // v69: 줄 수 바꾸기 — 상자 왼쪽 위는 그대로, 같은 배율로 크기만 새 모양에 맞춘다(붙은 배선은 같은 핀 id를 따라감)
        function setPartN(s,g,n){const S0=symDef(s.kind,s.n),S1=symDef(s.kind,n),b=boxN(s,g),odd=(s.rot||0)%2===1,sc=(b.r-b.l)/(odd?S0.H:S0.W)||gridU/10,w=(odd?S1.H:S1.W)*sc,h=(odd?S1.W:S1.H)*sc;
            const x=Math.max(0,Math.min(g.w-w,b.l)),y=Math.max(0,Math.min(g.h-h,b.t)),o={...s,points:[[x/g.w,y/g.h,1],[Math.min(1,(x+w)/g.w),Math.min(1,(y+h)/g.h),1]]};delete o.n;if(n)o.n=n;return o;}
        const linesOf=s=>k=>s.n?.[k]||1;
        function linesAction(k,delta){
            const items=selectedItems().filter(s=>s.tool==='sym'&&SYMBOLS[s.kind]?.groups?.[k]);if(!items.length)return;
            const nextN=s=>{const G=SYMBOLS[s.kind].groups,cur=linesOf(s)(k),v=Math.max(1,Math.min(G[k],cur+delta));return v===cur?null:normN(s.kind,{...(s.n||{}),[k]:v})||0;};
            if(!items.some(s=>nextN(s)!==null)){status(LINE_NAMES[k]+' 줄: '+(delta>0?'더 늘릴 수 없음':'1줄이 가장 적음'));return;}
            if(changeParts((s,g)=>{if(!SYMBOLS[s.kind]?.groups?.[k])return s;const n=nextN(s);return n===null?s:setPartN(s,g,n||undefined);}))status(LINE_NAMES[k]+' '+(linesOf(selectedItems().find(s=>s.tool==='sym'&&SYMBOLS[s.kind]?.groups?.[k])||{})(k))+'줄');
        }
        function rotateAction(){if(['edit','lasso'].includes(tool)&&changeParts(rotatePart))return;symRot=(symRot+1)%4;status('다음에 놓을 부품: '+symRot*90+'° 회전');drawGhost();}
        function mirrorAction(){if(['edit','lasso'].includes(tool)&&changeParts(mirrorPart))return;symFlip=!symFlip;status('다음에 놓을 부품: '+(symFlip?'좌우 반전':'반전 없음'));drawGhost();}
        // 복제(Ctrl+D): 격자 두 칸 오른쪽 아래에 같은 것을 만들고 그것을 고른다
        function duplicateSel(){
            finish(false);const items=selectedItems();if(!items.length)return;const anchor=items[0].anchor;if(items.some(s=>s.anchor!==anchor))return;
            if(strokes.length+items.length>LIMIT){status('판서 한도 도달',true);return;}
            const g=geometry(anchor),cache=new Map(),base=items.map(s=>inFrame(s,g,cache)),moved=transformGroup(base,2*gridU/g.w,2*gridU/g.h);
            const copies=moved.map(s=>bindPageStroke({...s,id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random()},cache));
            if(tool!=='edit')setTool('edit');selected=new Set(copies.map(s=>s.id));commit([...strokes,...copies]);
        }
        // 배선 꺾임 바꾸기: ㄹ(가로 먼저) → ㄹ(세로 먼저) → ㄱ → ㄴ
        function cycleRoute(){finish(false);const items=selectedItems();if(items.length!==1||!WIRES.includes(items[0].tool))return;const s=items[0],order=s.da||s.db?ROUTES:ROUTES.slice(1),i=order.indexOf(s.route);
            commit(strokes.map(x=>x.id===s.id?{...s,route:order[(i+1)%order.length],m:.5}:x));}
        // 배선 하나를 골랐을 때 가운데 선 손잡이(화면 좌표)
        function midHandle(s){const pts=xy(s,strokeGeometry(s)||geometry(s.anchor)),r=routePoints(pts[0],pts.at(-1),s.route,s.m,s.da,s.db);if(!r.adj)return null;const [p,q]=r.adj.seg;return [(p[0]+q[0])/2,(p[1]+q[1])/2];}
        function midMove(e){const s=live.mid.item,pts=xy(s,strokeGeometry(s)||geometry(s.anchor)),r=routePoints(pts[0],pts.at(-1),s.route,s.m,s.da,s.db),L=layer.getBoundingClientRect();if(!r.adj)return;
            const v=r.adj.axis==='x'?e.clientX-L.left:e.clientY-L.top,span=r.adj.hi-r.adj.lo;if(Math.abs(span)<2)return;
            live.mid.next={...s,m:Math.round(Math.max(.02,Math.min(.98,(v-r.adj.lo)/span))*1000)/1000};schedule();}
        // 연결점: 배선 끝이 다른 배선의 중간에 닿거나, 배선 끝 셋 이상이 한 점에서 만나면 점을 찍는다(KiCad 연결점 규칙)
        function computeJunctions(cache){
            const ws=[];for(const s of strokes)if(WIRES.includes(s.tool)&&matches(s,cache)){const p=xy(s,strokeGeometry(s,cache));ws.push({s,r:routePoints(p[0],p.at(-1),s.route,s.m,s.da,s.db)});}
            const next=new Map(),near=(p,q)=>Math.abs(p[0]-q[0])<1.5&&Math.abs(p[1]-q[1])<1.5;
            // v70: 배선이 많아도 가볍게 — 배선 선분을 48px 칸에 나눠 두고, 배선 끝이 든 칸의 배선끼리만 비교한다(결과는 전과 같음).
            if(ws.length>1){
                const C=48,cells=new Map(),key=(a,x,y)=>a+'|'+Math.floor(x/C)+','+Math.floor(y/C);
                const put=(i,a,x0,y0,x1,y1)=>{for(let cx=Math.floor((x0-2)/C);cx<=Math.floor((x1+2)/C);cx++)for(let cy=Math.floor((y0-2)/C);cy<=Math.floor((y1+2)/C);cy++){const k=a+'|'+cx+','+cy;let set=cells.get(k);if(!set)cells.set(k,set=new Set());set.add(i);}};
                ws.forEach((w,i)=>{const r=w.r;if(r.length===1)put(i,w.s.anchor,r[0][0],r[0][1],r[0][0],r[0][1]);
                    for(let k=1;k<r.length;k++)put(i,w.s.anchor,Math.min(r[k-1][0],r[k][0]),Math.min(r[k-1][1],r[k][1]),Math.max(r[k-1][0],r[k][0]),Math.max(r[k-1][1],r[k][1]));});
                ws.forEach((w,wi)=>{let mask=0;
                    [w.r[0],w.r.at(-1)].forEach((e,i)=>{let ends=0,mid=false;const cand=cells.get(key(w.s.anchor,e[0],e[1]));if(!cand)return;
                        for(const oi of cand){if(oi===wi)continue;const o=ws[oi];
                            if(near(e,o.r[0])||near(e,o.r.at(-1))){ends++;continue;}
                            for(let k=1;k<o.r.length&&!mid;k++)if(segmentDistance(e[0],e[1],o.r[k-1],o.r[k])<1.5)mid=true;}
                        if(mid||ends>=2)mask|=1<<i;});
                    if(mask)next.set(w.s.id,mask);});
            }
            junctionMask=next;
        }
        function down(e) {
            if(inkLoading&&canDraw(e.pointerType,e.button,inputMode,barrelErase)&&tool!=='select'){status('나스 판서 불러오는 중…');return;}
            if(textDraft){if(textDraft.editor.contains(e.target))return;if(!closeText()){e.preventDefault();e.stopImmediatePropagation();return;}if(!protectedTarget(e)){e.preventDefault();e.stopImmediatePropagation();return;}}
            // A fresh press from the same pointer cannot continue an orphaned gesture.
            if(live?.captureLost&&live.pointer===e.pointerId&&live.pointerType===e.pointerType&&canDraw(e.pointerType,e.button,inputMode,barrelErase))finish(false);
            if(tool==='select'||navHeld||!visible||live||!canDraw(e.pointerType,e.button,inputMode,barrelErase)){if(!live)recordInput(e,samplePressure(e.pointerType,e.pressure,pressure,mouseMock));return;}
            {const gb=gapButtonAt(e);if(gb){e.preventDefault();e.stopPropagation();if(!gb.contains(e.target))gb.click();return;}}
            if(e.target?.closest?.('.yja-board-nav,.yja-gap-bar')||(pageEnabled&&protectedTarget(e)&&!overImage(e)))return;
            if(tool==='gap'){e.preventDefault();e.stopPropagation();insertGapAt(e);return;}
            const anchor=anchorAt(e);if(!anchor)return;
            e.preventDefault();e.stopPropagation();
            if(tool==='text'&&e.button===0){const item=textAt(e);openText(e,item?.anchor||anchor,item||null);return;}
            let captureLost=false;
            // Capture is an optimization, not a prerequisite: window capture listeners track the accepted gesture.
            try{layer.setPointerCapture(e.pointerId);}catch{captureLost=true;}
            const activeTool=(e.pointerType==='pen'&&(e.button===5||(e.buttons&32)||(barrelErase&&(e.button===2||e.button===1||(e.buttons&6)))))||(e.pointerType==='mouse'&&barrelErase&&e.button===2)?'eraser':tool;
            if(activeTool==='eraser')showRing(e,true);
            live={pointer:e.pointerId,pointerType:e.pointerType,ids:new Set(),activeTool,anchor,last:null,captureLost};
            // v67: 회로 도구(부품 놓기·배선·자동 화살표)에서 부품 몸체를 누르면 그 부품을 끌어 옮긴다(붙은 배선이 따라옴). 누르기만 하면 그 부품을 골라 편집으로.
            if(['sym','elbow','wire'].includes(activeTool)&&e.button===0){const part=partAt(e,activeTool!=='sym');if(part){live.activeTool='edit';live.partClick=part.id;ghost=null;drawGhost();editDown(e,part.anchor,part);return;}}
            if(activeTool==='eraser'){recordInput(e,samplePressure(e.pointerType,e.pressure,pressure,mouseMock));erase(e);return;}
            if(activeTool==='laser'){setLaser(e,anchor);return;}
            if(activeTool==='edit'){editDown(e,anchor);return;}
            if(activeTool==='lasso'){live.lasso=[lassoPoint(e)];live.layout=layoutOf(anchor);live.add=addSelection||e.shiftKey;drawLasso();return;}
            const p=localPoint(e,anchor);live.last=p;live.highlightMode=activeTool==='highlight'?highlightShape:'free';live.start=p;
            live.s={id:globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),anchor,tool:activeTool,color,width,...(styleFor(presetKey(activeTool)||lastInk).opacity===undefined?{}:{opacity:styleFor(presetKey(activeTool)||lastInk).opacity}),smooth:activeTool==='pen'&&smooth,layout:layoutOf(anchor),points:['pen','highlight'].includes(activeTool)?[p]:[p,p],...(activeTool==='sym'?{kind:symKind,...(symRot?{rot:symRot}:{}),...(symFlip?{flip:true}:{}),...(symLines(symKind)?{n:symLines(symKind)}:{})}:{}),...(WIRES.includes(activeTool)?{route:'hvh'}:{})};
            if(activeTool==='sym'){live.s.points=symPlace(anchor,p,symKind,symRot,symLines(symKind));ghost=null;drawGhost();}
            if(WIRES.includes(activeTool)){const sn=wireSnap(live.s,p);live.s.points=[sn.p,sn.p];live.start=sn.p;live.startDir=sn.dir;}
            scheduleLive();
        }
        function move(e,ending=false) {
            if(!live||live.pointer!==e.pointerId||live.pointerType!==e.pointerType)return;
            if(!ending&&['mouse','pen'].includes(e.pointerType)&&e.buttons===0){finish(false);return;}
            e.preventDefault();e.stopPropagation();
            if(live.activeTool==='laser'){if(!ending)setLaser(e,live.anchor);return;}
            if(live.activeTool==='edit'){editMove(e);return;}
            if(live.activeTool==='lasso'){lassoMove(e);return;}
            if(!live.s){erase(e,ending?[e]:inputSamples(e));return;}
            const s=live.s;if(!matches(s)){finish(false);return;}const samples=ending||!['pen','highlight'].includes(s.tool)?[e]:inputSamples(e),r=rectOf(s.anchor);   // v70: 부품·배선·도형은 마지막 위치만(붙을 곳 찾기를 점마다 하지 않게)
            for(const q of samples){
                const p=localPoint(q,s.anchor,live.last?.[2]??null,ending,r,false);
                if(s.tool==='highlight'&&['line','rect','arrow','circle'].includes(live.highlightMode)){
                    const g=geometry(s.anchor),ends=[live.start,p];
                    s.points=highlightShapePoints({tool:live.highlightMode,points:['line','arrow'].includes(live.highlightMode)&&axisSnap?snapAxis(ends,g.w,g.h):ends},g.w,g.h,s.width);
                }else if(['pen','highlight'].includes(s.tool)){
                    const last=s.points.at(-1);if(s.points.length<POINT_LIMIT&&(Math.abs(p[0]-last[0])+Math.abs(p[1]-last[1])>1e-7||(!ending&&s.tool==='pen'&&Math.abs(p[2]-last[2])>.01)))s.points.push(p);
                }else if(s.tool==='sym'){s.points=symPlace(s.anchor,p,s.kind,s.rot||0,s.n);}   // v67: 끄는 동안 놓을 자리가 따라옴
                else if(WIRES.includes(s.tool)){const sn=wireSnap(s,p),g=geometry(s.anchor);s.points=[live.start,sn.p];
                    // v67: 핀(방향 있는 끝)에 붙으면 핀 방향으로 한 칸 나가서 꺾는 auto 길, 아니면 예전처럼 ㄹ·ㄱ자
                    if(live.startDir||sn.dir){s.route='auto';if(live.startDir)s.da=live.startDir;else delete s.da;if(sn.dir)s.db=sn.dir;else delete s.db;}
                    else {delete s.da;delete s.db;s.route=chooseRoute([live.start[0]*g.w,live.start[1]*g.h],[sn.p[0]*g.w,sn.p[1]*g.h],null,null);}}
                else {s.points[1]=p;if(axisSnap&&['line','arrow','arrow2'].includes(s.tool)){const g=geometry(s.anchor);s.points=snapAxis(s.points,g.w,g.h);}}
                live.last=p;
            }updateDiag();scheduleLive();
        }
        function finish(accept) { if (!live)
            return; const l = live; live = null; if(l.activeTool==='eraser'&&tool!=='eraser')showRing(null,false); if (layer.hasPointerCapture(l.pointer))
            layer.releasePointerCapture(l.pointer); if(l.activeTool==='laser'){if(accept)laserTimer=setTimeout(clearLaser,650);else clearLaser();return;} if (accept) {
            if(l.lasso){completeLasso(l);render();return;}
            if(l.transform){const cache=new Map(),{original,base,next}=l.transform;if(original.every(s=>matches(s,cache))&&next.some((s,j)=>s.points.some((p,i)=>Math.abs(p[0]-base[j].points[i][0])+Math.abs(p[1]-base[j].points[i][1])>1e-7))){const byId=new Map([...next,...(l.transform.wireNext||[])].map(s=>[s.id,bindPageStroke(s,cache)]));if(!l.transform.pivot&&base[0]?.points.length){const a=base[0].points[0],b=next[0].points[0],G=geometry(original[0].anchor);bakeHint={dx:(b[0]-a[0])*G.w,dy:(b[1]-a[1])*G.h,from:new Map(next.map((n,j)=>[n.id,original[j]]))};}commit(strokes.map(s=>byId.get(s.id)||s));bakeHint=null;return;}}
            if(l.mid){if(l.mid.next&&matches(l.mid.item)){const c2=new Map();commit(strokes.map(s=>s.id===l.mid.item.id?bindPageStroke(l.mid.next,c2):s));}else render();return;}   // v67: 가운데 선 옮김
            if(l.partClick){setTool('edit');selected=new Set([l.partClick]);drawSelection();refresh();return;}   // v67: 부품을 누르기만 함 → 골라서 편집
            if (l.s) {
                if (strokes.length >= LIMIT || strokes.reduce((n, s) => n + s.points.length, 0) + l.s.points.length > TOTAL_POINTS) {
                    render();
                    status('판서 한도 도달 · 내보내기 후 정리', true);
                    return;
                }
                if(!matches(l.s)){render();return;}
                const g=geometry(l.s.anchor);
                const explicit=l.s.tool==='highlight'?l.highlightMode:l.s.tool;
                if([...LINE_LIKE,...BOX_LIKE].includes(explicit)){
                    const end=WIRES.includes(explicit)?l.s.points[1]:(l.last||l.s.points.at(-1)),dx=Math.abs(end[0]-l.start[0])*g.w,dy=Math.abs(end[1]-l.start[1])*g.h;
                    if(Math.hypot(dx,dy)<3||(BOX_LIKE.includes(explicit)&&Math.min(dx,dy)<3)){render();return;}
                }
                const shape=(autoShape&&l.s.tool==='pen'||l.s.tool==='highlight'&&l.highlightMode==='auto')?recognizeShape(l.s.points,g.w,g.h,axisSnap):null;
                const corrected=shape?(l.s.tool==='highlight'?{...l.s,points:highlightShapePoints(shape),smooth:false}:{...l.s,...shape,smooth:false}):null;
                // A sampled ellipse may have more points than the original gesture.
                // Keep the original if the converted shape exceeds the document budget.
                const fits=corrected&&strokes.reduce((n,s)=>n+s.points.length,0)+corrected.points.length<=TOTAL_POINTS;
                if(fits){
                    // One gesture, two undo levels: corrected -> original raw -> absent.
                    // Save only the final corrected state; the raw path remains in bounded history.
                    const before=snapshot(),raw={...before,strokes:[...strokes,bindPageStroke(l.s)]};
                    historyStore.record(before,raw);
                    strokes=[...strokes,bindPageStroke(corrected)];save();render();return;
                }
                commit([...strokes, bindPageStroke(l.s)]);
                return;
            }
            if (l.ids.size) {
                commit(strokes.filter(s => !l.ids.has(s.id)));
                // v54: 지우개 단추로 지운 경우, 지운 뒤 바로 직전 필기 도구로 돌아간다(설정으로 끔 가능)
                // v65: 마우스로 지울 때는 지우개를 그대로 둔다(여러 번 이어서 지우기). 펜으로 지울 때만 펜으로 돌아간다.
                if(eraseReturn&&l.activeTool==='eraser'&&tool==='eraser'&&l.pointerType==='pen')setTool(lastInk);
                return;
            }
        } render(); }
        const inputRoot=pageEnabled?document:host;
        inputRoot.addEventListener('pointerdown',safe(down),true);
        inputRoot.addEventListener('dblclick',e=>{if(tool!=='edit'||!visible||navHeld||protectedTarget(e)||textDraft)return;const item=textAt(e);if(item){e.preventDefault();e.stopPropagation();openText(e,item.anchor,item);}},true);
        // In pen-only mode mouse targets the real HTML; prevent pen clicks activating links after drawing.
        inputRoot.addEventListener('click',e=>{if(!(pageEnabled&&protectedTarget(e))&&!e.target?.closest?.('.yja-board-nav')&&tool!=='select'&&!navHeld&&visible&&e.pointerType==='pen'&&anchorAt(e)){e.preventDefault();e.stopImmediatePropagation();}},true);
        inputRoot.addEventListener('contextmenu',e=>{if(!(pageEnabled&&protectedTarget(e))&&tool!=='select'&&!navHeld&&visible&&(e.pointerType==='pen'||(barrelErase&&inputMode==='both'&&!e.target?.closest?.('.yja-ui,.yja-board-nav,input,textarea,select,a')&&anchorAt(e))))e.preventDefault();},true);
        inputRoot.addEventListener('auxclick',e=>{if(e.button===1&&tool!=='select'&&visible&&e.pointerType==='pen')e.preventDefault();},true);
        layer.addEventListener('pointermove', safe(move));
        inputRoot.addEventListener('pointermove',e=>{
            if(live&&live.pointer===e.pointerId){showRing(e,live.activeTool==='eraser');return;}
            showRing(e,tool==='eraser'&&visible&&!navHeld&&e.pointerType!=='touch'&&!e.target?.closest?.('.yja-ui,.yja-board-nav')&&!!anchorAt(e));
        },{capture:true,passive:true});
        document.addEventListener('pointerleave',()=>showRing(null,false));
        inputRoot.addEventListener('pointermove',safe(ghostMove),{capture:true,passive:true});   // v67: 부품 미리보기
        document.addEventListener('pointerleave',()=>{if(ghost){ghost=null;drawGhost();}});
        addEventListener('blur',()=>showRing(null,false));
        layer.addEventListener('pointerup', safe(e => { if (live?.pointer === e.pointerId && live.pointerType===e.pointerType) {
            move(e,true);
            finish(true);
        } }));
        // v30: observe accepted pointer events before host handlers can stop bubbling.
        // move() stops propagation; finish() clears live before releasing capture.
        // v65: 이 처리기가 이벤트를 먼저 받아 전파를 멈추므로, 지우개 범위 원도 여기서 마우스를 따라가게 한다(이전에는 누른 자리에 멈춰 있었다).
        window.addEventListener('pointermove',safe(e=>{if(live?.pointer===e.pointerId&&live.pointerType===e.pointerType){if(live.activeTool==='eraser')showRing(e,true);move(e);}}),true);
        window.addEventListener('pointerup',safe(e=>{if(live?.pointer===e.pointerId&&live.pointerType===e.pointerType){move(e,true);finish(true);}}),true);
        window.addEventListener('pointercancel',safe(e=>{if(live?.pointer===e.pointerId&&live.pointerType===e.pointerType)finish(false);}),true);
        layer.addEventListener('pointercancel',e=>{if(live?.pointer===e.pointerId&&live.pointerType===e.pointerType)finish(false);});
        layer.addEventListener('lostpointercapture',e=>{
            if(live?.pointer!==e.pointerId||live.pointerType!==e.pointerType)return;
            // Lost capture while still pressed is a routing change, NOT cancellation.
            // Keep the current samples; only pointerup commits. Cancel/blur/geometry changes still discard.
            if(e.buttons!==0){live.captureLost=true;return;}
            finish(false);
        });
        window.addEventListener('keydown', e => {
            // External reading mode must not steal the host's shortcuts. Activate a pen or focus our own toolbar first.
            if(external&&tool==='select'&&!e.target.closest?.('.yja-ui'))return;
            if (e.defaultPrevented || e.isComposing || e.keyCode===229 || e.altKey || (e.ctrlKey&&e.metaKey)) return; if (e.target.closest?.('.yja-text-dialog,.yja-output-dialog,input,textarea,select,[contenteditable],[role=textbox],[role=combobox],[role=slider],[role=spinbutton],[role=menu],[role=tablist]'))
            return; if (e.key === 'Escape') {
            if(e.repeat){e.preventDefault();return;}
            // Cancel only the current action first; do not unexpectedly leave the ink tool.
            if(live){finish(false);e.preventDefault();return;}
            if(navHeld){setNavigation(false);e.preventDefault();return;}
            if(shapeMode()!=='free'){setTool(lastInk);e.preventDefault();return;}
            if(['edit','lasso'].includes(tool)&&selected.size){selected.clear();drawSelection();refresh();e.preventDefault();return;}
            if(['eraser','laser','edit','lasso','text'].includes(tool)){setTool(lastInk);e.preventDefault();return;}
            if(moreOpen()){setMore(false);e.preventDefault();return;}
            setTool('select');
            return;
        }
        // v67: 회로 — R 회전, X 좌우 반전(부품을 골랐거나 놓는 중일 때), Ctrl+D 복제
        if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.repeat&&['r','x'].includes(e.key.toLowerCase())&&(tool==='sym'||(['edit','lasso'].includes(tool)&&selectedItems().some(s=>s.tool==='sym')))&&(!e.target.closest?.('a,button')||e.target.closest?.('.yja-ui button,.yja-note-actions'))){e.preventDefault();if(e.key.toLowerCase()==='r')rotateAction();else mirrorAction();return;}
        if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='d'&&['edit','lasso'].includes(tool)&&selected.size){e.preventDefault();duplicateSel();return;}
        if(e.code==='Space' && tool!=='select' && visible && !e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest?.('a,button')){e.preventDefault();if(!e.repeat)setNavigation(true);return;}
        // v28: letter shortcuts also work after keyboard activation of our own toolbar buttons.
        // Space/Enter retain native button activation; other site controls are not hijacked.
        if (!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.repeat&&(!e.target.closest?.('a,button')||e.target.closest?.('.yja-ui button'))) { if(/^[1-4]$/.test(e.key)){e.preventDefault();choosePreset(Number(e.key)-1);return;}const k=e.key.toLowerCase(),shape=shapeShortcuts[k],t=shortcuts[k];if(shape){e.preventDefault();shapeTool(shape);return;}if(t){e.preventDefault();if(['eraser','laser','edit','lasso','text'].includes(t))toggleTransient(t);else setTool(t);return;} }
        if((e.key==='Delete'||e.key==='Backspace')&&['edit','lasso'].includes(tool)&&selected.size&&(!e.target.closest?.('a,button')||e.target.closest?.('.yja-note-actions,.yja-ui button'))){e.preventDefault();deleteSelection();return;}
        if (tool === 'select')
            return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            history(e.shiftKey);
        }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
            e.preventDefault();
            history(true);
        } });
        window.addEventListener('keyup',e=>{if(e.code==='Space'&&navHeld){e.preventDefault();setNavigation(false);}});
        window.addEventListener('blur',()=>{finish(false);setNavigation(false);});
        document.addEventListener('visibilitychange',()=>{if(document.hidden){finish(false);setNavigation(false);flushPending();}});
        window.addEventListener('pagehide',()=>{finish(false);flushPending();});
        window.addEventListener('pageshow',()=>{flushPending();});
        const observer = new ResizeObserver(() => { finish(false); schedule(); });
        observer.observe(host);if(pageEnabled)observer.observe(document.body);
        sections.forEach(s => {observer.observe(s);for(const e of s.querySelectorAll('img,svg,pre,table,[data-yja-scroll],.tablewrap,.codeblock,details,figure'))observer.observe(e);});
        host.addEventListener('load',()=>{finish(false);schedule();},true);
        host.addEventListener('toggle',e=>{if(e.target instanceof HTMLDetailsElement){finish(false);schedule();}},true);
        window.addEventListener('resize', () => { finish(false); clearLaser(); if(ui.dataset.dock==='float'){const r=ui.getBoundingClientRect();place(r.left,r.top);} schedule(); });
        window.addEventListener('scroll',()=>{if(live)finish(false);if(noteActions)schedule();},{passive:true});
        document.fonts?.ready.then(schedule);
        host.addEventListener('scroll', e => { if (e.target !== host && e.target instanceof Element) {
            finish(false);
            schedule();
        } }, true);
        window.addEventListener('beforeunload', e => { if (dirty||inkPending) {
            e.preventDefault();
            e.returnValue = '';
        } });
        window.addEventListener('storage', e => { if(serverManaged)return; if(e.key===presetStorageKey||e.key===null){presetBlocked=true;presetWarning='다른 탭 설정 변경 · 새로고침';refreshPresets();} if ((e.key === key || e.key === null) && (!e.storageArea || e.storageArea === localStorage)) {
            // storage.clear() sends key=null; an equal value is harmless.
            try { if(store.getItem(key) === storedRaw) return; } catch {}
            storageBlocked = true;
            saveFailed = true;
            refreshRecovery();status('다른 탭 변경 감지 · 내보내기 후 새로고침', true);
        } });
        if (innerWidth <= 860) {
            ui.dataset.collapsed = 'true';
            fold.setAttribute('aria-expanded', 'false');
        }
        render();
        refresh();
        if(inkCfg)inkStart();
        // v19: the trusted same-origin sync adapter can use validated snapshots only.
        // 판서 Live: 실시간 수업 연결 창구 (같은 출처의 수업 화면만 사용)
        window.YJA_LIVE_ENGINE=Object.freeze({snapshot:()=>live?null:serializedPayload(),rev:()=>dataRev,parts:()=>live?null:{schema:SCHEMA,course,chapter,revision,boards,activeBoard,gaps,items:strokes.map(s=>[s.id,jsonOf(s)])},restore:o=>{if(live)throw Error('입력 진행 중');const next=validate(o);const prev=new Map(strokes.map(x=>[x.id,x]));next.strokes=next.strokes.map(x=>{const q=prev.get(x.id);return q&&JSON.stringify(q)===JSON.stringify(x)?q:x;});commit(next.strokes,next.boards,next.activeBoard,next.gaps);return true;},busy:()=>!!live,liveStroke:()=>{if(!live?.s||!Array.isArray(live.s.points))return null;let x=live.s;try{x=bindPageStroke({...live.s,points:live.s.points.slice()});}catch{}return JSON.stringify(x);},preview:o=>{const list=Array.isArray(o)?o:o?[o]:[];remotePreview=list.filter(x=>x&&typeof x==='object'&&Array.isArray(x.points)&&x.points.length&&validColor(x.color)&&drawTools.includes(x.tool)).slice(0,20);schedule();},laser:()=>{if(!laserPoint||typeof laserPoint.anchor!=='string')return null;return JSON.stringify({anchor:laserPoint.anchor,point:[+laserPoint.point[0].toFixed(4),+laserPoint.point[1].toFixed(4)]});},showLaser:o=>{if(!o||typeof o.anchor!=='string'||!Array.isArray(o.point)||!o.point.slice(0,2).every(v=>Number.isFinite(v)&&v>=0&&v<=1)){clearLaser();return;}clearTimeout(laserTimer);laserPoint={anchor:o.anchor,point:[o.point[0],o.point[1],1]};try{drawLaser();}catch{laserPoint=null;}laserTimer=setTimeout(clearLaser,1500);},pasteImage:b=>{if(!b||typeof b.arrayBuffer!=='function'||!/^image\//.test(b.type||''))return Promise.reject(Error('그림 없음'));if(live)return Promise.reject(Error('입력 진행 중'));const n=strokes.length;return pasteImage(b).then(()=>strokes.length>n);}});
        var remotePreview=[];
        if(serverManaged)window.YJA_SERVER_ENGINE=Object.freeze({
            snapshot:()=>live?null:serializedPayload(),
            restore:o=>{if(live)throw Error('입력 진행 중');const next=validate(o);commit(next.strokes,next.boards,next.activeBoard,next.gaps);return serializedPayload();},
            // Explicit server deletion must not leave deleted ink in undo/redo.
            clear:()=>{if(live)throw Error('입력 진행 중');clearLaser();selected.clear();historyStore.clear();strokes=[];boards=[{id:'__yja_board__',name:'판서노트 1'}];activeBoard='__yja_board__';syncBoard();gaps=[];syncGaps();save();render();return serializedPayload();}
        });
    }
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', init, { once: true });
    else
        init();
})();

}

/* v38: edge drawer, independent of ink and lesson layout. */
const edgeCss = `
/* v42: dock-directed slide, independently of the existing positioning transform. */
.yja-ui[data-yja-edge-open]{translate:0 0;opacity:1;transition:translate 320ms cubic-bezier(.2,.75,.25,1),opacity 320ms ease,visibility 0s linear}
.yja-ui[data-yja-edge-open="false"]{visibility:hidden!important;opacity:0!important;pointer-events:none!important;transition:translate 850ms cubic-bezier(.35,0,.2,1),opacity 850ms ease,visibility 0s linear 850ms}
.yja-ui[data-yja-edge-open="false"][data-dock="right"]{translate:calc(100% + 16px) 0}
.yja-ui[data-yja-edge-open="false"][data-dock="left"]{translate:calc(-100% - 16px) 0}
.yja-ui[data-yja-edge-open="false"][data-dock="bottom"]{translate:0 calc(100% + 16px)}
/* Floating position is preserved; fade instead of altering the saved drag coordinates. */
@media(prefers-reduced-motion:reduce){.yja-ui[data-yja-edge-open]{transition:none!important}}
.yja-edge-tab{all:initial;box-sizing:border-box;position:fixed;z-index:2147483001;right:0;top:50%;transform:translateY(-50%);width:10px;height:76px;padding:0;border:0;border-radius:5px 0 0 5px;background:#526479;opacity:.72;cursor:pointer;touch-action:manipulation;display:block;color:white}
.yja-edge-tab::after{content:'';position:absolute;inset:27px 3px;border-radius:2px;background:currentColor}
.yja-edge-tab:hover,.yja-edge-tab:focus-visible{opacity:1;background:#4635b1;outline:2px solid #fbbf24;outline-offset:-2px}
.yja-edge-tab[hidden]{display:none!important}
.yja-edge-tab[data-dock="left"]{right:auto;left:0;border-radius:0 5px 5px 0}
.yja-edge-tab[data-dock="bottom"]{top:auto;bottom:0;right:auto;left:50%;transform:translateX(-50%);width:76px;height:10px;border-radius:5px 5px 0 0}
.yja-edge-tab[data-dock="bottom"]::after{inset:3px 27px}
@media (pointer:fine){
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]):not([data-collapsed=true]){width:124px;padding:4px;gap:3px}
.yja-ui[data-yja-edge-open] button,.yja-ui[data-yja-edge-open] .yja-topbar button,.yja-ui[data-yja-edge-open] .yja-group button,.yja-ui[data-yja-edge-open] .yja-widths button,.yja-ui[data-yja-edge-open] .yja-preset,.yja-ui[data-yja-edge-open] .yja-recovery button{min-height:30px;min-width:0;padding:2px}
.yja-ui[data-yja-edge-open] button svg{width:14px;height:14px}
.yja-ui[data-yja-edge-open] .yja-preset svg{width:24px;height:13px}
.yja-ui[data-yja-edge-open] button small{font-size:10px}
.yja-ui[data-yja-edge-open] .yja-mode-readout{font-size:10px;padding:3px 2px}
.yja-ui[data-yja-edge-open] .yja-topbar button[aria-label="간소화"],.yja-ui[data-yja-edge-open] .yja-scope-group button,.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-style-group .yja-swatches button,.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-widths button{min-height:30px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-style-group .yja-swatches{grid-template-columns:repeat(4,minmax(0,1fr));gap:2px}
.yja-ui[data-yja-edge-open] .yja-swatches i{width:13px;height:13px}
}
.yja-ui .yja-custom-color,.yja-ui .yja-opacity-label{grid-column:1/-1;display:flex;align-items:center;gap:6px;justify-content:space-between;min-width:0;font-size:11px}
.yja-ui .yja-custom-color input{width:54px;height:30px;padding:1px;border:1px solid #526479;background:#26374a;cursor:pointer}
.yja-ui .yja-opacity-label{display:grid;gap:2px}.yja-ui .yja-opacity-label input{margin:0;min-width:0}
.yja-ui[data-dock=bottom] .yja-opacity-label{width:112px}.yja-ui[data-dock=bottom] .yja-custom-color{width:94px}
/* v40: isolate the toolbar text from lesson styles, and prioritize frequent controls. */
.yja-ui[data-yja-edge-open]{color:#f1f5f9!important;color-scheme:dark}
.yja-ui[data-yja-edge-open] button{color:#f1f5f9!important;background:#26374a;border-color:#526479}
.yja-ui[data-yja-edge-open] button:hover:not(:disabled){background:#394d63}
.yja-ui[data-yja-edge-open] button[aria-pressed=true]{color:#142e50!important;background:#dbeafe;border-color:#60a5fa}
.yja-ui[data-yja-edge-open] button small{color:inherit!important;opacity:1!important;font-weight:600;line-height:1.15}
.yja-ui[data-yja-edge-open] button:disabled{opacity:.55}
.yja-ui[data-yja-edge-open] .yja-mode-readout{color:#f1f5f9!important}
.yja-ui[data-yja-edge-open] .yja-mode-readout[data-active=true]{color:#38258e!important}
.yja-ui[data-yja-edge-open] .yja-custom-color,.yja-ui[data-yja-edge-open] .yja-opacity-label{color:#f1f5f9!important}
.yja-ui[data-yja-edge-open] .yja-preset-status,.yja-ui[data-yja-edge-open] .yja-help,.yja-ui[data-yja-edge-open] .yja-status{color:#dbe5f2!important}
.yja-ui[data-yja-edge-open] [data-warn=true]{color:#fde68a!important}
@media (pointer:fine){
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-topbar{gap:1px;padding-bottom:1px}
.yja-ui[data-yja-edge-open]:is([data-dock=right],[data-dock=left]){top:4px;transform:none;max-height:calc(100dvh - 8px);align-content:start}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-topbar .yja-mode-readout{font-size:9px;padding:1px;line-height:1.1}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-topbar button{min-height:20px;min-width:0;display:flex;align-items:center;justify-content:center;gap:3px;padding:2px;font-size:11px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-mode-readout{padding:2px;line-height:1.2}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-group{gap:3px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-sep{padding-top:3px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-widths{grid-template-columns:repeat(3,minmax(0,1fr));gap:2px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-widths button{font-size:10px;font-weight:600}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-style-group .yja-swatches button{min-height:24px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-custom-color input{height:24px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-opacity-label{gap:0;line-height:1.25}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) :is(.yja-primary-group,.yja-shape-group,.yja-utility-group,.yja-scope-group,.yja-history-group,.yja-action-group) button{display:flex;align-items:center;justify-content:center;gap:2px;min-height:26px;padding:2px 1px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) :is(.yja-primary-group,.yja-shape-group,.yja-utility-group,.yja-scope-group,.yja-history-group,.yja-action-group) button small{font-size:10px;overflow-wrap:anywhere}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) :is(.yja-history-group,.yja-action-group) button svg{display:none}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) :is(.yja-widths,.yja-history-group) button{height:24px;min-height:24px;max-height:24px;line-height:1.15;padding:1px}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-scope-group button{grid-column:1/-1}
.yja-ui[data-yja-edge-open]:not([data-dock=bottom]) .yja-preset{min-height:28px}
}
.yja-text-dialog{box-sizing:border-box;width:min(420px,90vw);border:1px solid #526479;border-radius:10px;padding:16px;background:#182535;color:#f1f5f9;font:14px/1.5 system-ui,sans-serif;z-index:2147483002}
.yja-text-dialog::backdrop{background:#0003}.yja-text-dialog form{display:grid;gap:10px}.yja-text-dialog textarea{box-sizing:border-box;width:100%;resize:vertical;min-height:80px;font:16px/1.5 system-ui,sans-serif;color:#142e50;background:white;border:1px solid #aab4bf;border-radius:5px;padding:8px}
.yja-text-dialog .yja-text-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.yja-text-dialog label{color:#f1f5f9}.yja-text-dialog button,.yja-text-dialog select{font:inherit;color:#f1f5f9;background:#34475c;border:1px solid #789;border-radius:5px;padding:6px}.yja-text-dialog button[type=submit]{background:#dbeafe;color:#142e50}.yja-text-message{font-size:12px;color:#f1f5f9}
/* v44: macOS-inspired compact graphite glass, scoped to engine controls. */
.yja-ui[data-yja-edge-open]{--yja-mac-fg:#f5f5f7;--yja-mac-muted:#c6c8ce;--yja-mac-blue:#9dceff;--yja-mac-border:#51545b;background:rgba(31,33,38,.96);border:1px solid #55585f;border-radius:11px;box-shadow:0 6px 20px #0003,inset 0 1px 0 #ffffff16;color:var(--yja-mac-fg)!important;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;scrollbar-color:#777b84 transparent;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.yja-ui[data-yja-edge-open] button{color:#f5f5f7!important;background:#383b42!important;border:1px solid #51545b!important;border-radius:6px;box-shadow:inset 0 1px 0 #ffffff09;font-weight:550}
.yja-ui[data-yja-edge-open] button:hover:not(:disabled){background:#4a4e56!important;border-color:#777b84!important}
.yja-ui[data-yja-edge-open] button[aria-pressed=true],.yja-ui[data-yja-edge-open] button[aria-pressed=true]:hover:not(:disabled){color:#10273f!important;background:#a9d3ff!important;border-color:#79b8fb!important;box-shadow:inset 0 0 0 1px #ffffff38}
.yja-ui[data-yja-edge-open] button:active:not(:disabled):not([aria-pressed=true]){background:#50555f!important}
.yja-ui[data-yja-edge-open] button:disabled{opacity:1;color:#a6a8af!important;background:#303238!important;border-color:#43464d!important;box-shadow:none}
.yja-ui[data-yja-edge-open] button small{color:inherit!important;font-weight:550}
.yja-ui[data-yja-edge-open] button svg{stroke-width:1.65;stroke-linecap:round;stroke-linejoin:round}
.yja-ui[data-yja-edge-open] .yja-topbar{background:#292b30;border-color:#51545b;border-radius:6px}
.yja-ui[data-yja-edge-open] .yja-mode-readout{background:#383b42;border:1px solid #51545b;color:#f5f5f7!important;border-radius:5px}
.yja-ui[data-yja-edge-open] .yja-mode-readout[data-active=true]{background:#c5e0ff;border-color:#8fc5ff;color:#10273f!important}
.yja-ui[data-yja-edge-open] :is(.yja-sep,.yja-shape-group){border-color:#51545b}
.yja-ui[data-yja-edge-open] :is(.yja-custom-color,.yja-opacity-label,.yja-status,.yja-help,.yja-preset-status){color:#d5d7de!important}
.yja-ui[data-yja-edge-open] [data-warn=true]{color:#ffe0a1!important}
.yja-ui[data-yja-edge-open] input[type=range],.yja-ui[data-yja-edge-open] input[type=checkbox]{accent-color:#86c0ff}
.yja-ui[data-yja-edge-open] select,.yja-ui[data-yja-edge-open] .yja-custom-color input{background:#383b42;color:#f5f5f7;border-color:#777b84;border-radius:5px}
.yja-ui[data-yja-edge-open] :is(button,select,input):focus-visible{outline:2px solid #9dceff;outline-offset:-2px}
.yja-ui[data-yja-edge-open] .yja-swatches i{border:1px solid #ffffffa0;box-shadow:0 0 0 1px #0004}
.yja-ui[data-yja-edge-open] .yja-swatches button[aria-pressed=true] i{box-shadow:0 0 0 1px #1c4065,0 0 0 3px #f5f5f7}
.yja-ui[data-yja-edge-open] .yja-preset svg{background:#f5f5f7;stroke-width:1.65}
.yja-edge-tab{background:#5e626c;color:#f5f5f7;opacity:.85}
.yja-edge-tab:hover,.yja-edge-tab:focus-visible{background:#1769b8;outline-color:#b5d9ff}
.yja-text-dialog{background:#24262c;color:#f5f5f7;border-color:#62656d;border-radius:13px;box-shadow:0 12px 40px #0005;font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;color-scheme:dark}
.yja-text-dialog strong,.yja-text-dialog label,.yja-text-message{color:#f5f5f7!important}
.yja-text-dialog textarea{background:#f5f5f7;color:#20232a!important;border-color:#999da7;color-scheme:light;border-radius:7px}
.yja-text-dialog button,.yja-text-dialog select{background:#383b42;color:#f5f5f7!important;border-color:#62656d;border-radius:6px}
.yja-text-dialog button[type=submit]{background:#a9d3ff;color:#10273f!important;border-color:#79b8fb}
.yja-text-dialog :is(button,select,textarea):focus-visible{outline:2px solid #9dceff;outline-offset:2px}
/* v46: 판서노트 전체 화면 채움 + 눈에 띄는 '교재로 돌아가기'. */
.yja-board-nav{position:sticky;top:0;z-index:2147482985;margin:0!important;border-radius:0 0 10px 10px;box-shadow:0 2px 10px #0002}
.yja-board-nav+.yja-board{margin:0!important;padding:4px!important;border-radius:0;border-top:0}
.yja-board-nav{padding:6px 10px!important;border-radius:0!important}
.yja-board .yja-board-title,.yja-board .yja-board-help{display:none}
.yja-board-nav button.yja-board-back{order:-1;background:#d9480f!important;color:#fff!important;border:2px solid #9c3108!important;font-weight:800;font-size:16px;padding:8px 18px;min-height:48px;border-radius:24px;box-shadow:0 2px 6px #9c310855}
.yja-board-nav button.yja-board-back:hover{background:#b93d0c!important}
.yja-board-nav button.yja-board-save{order:-1;background:#0f6b3a!important;color:#fff!important;border:1px solid #0a4f2a!important;font-weight:700}
.yja-board-nav button.yja-board-save:hover{background:#0c5a31!important}
.yja-board-nav button.yja-board-edit{order:-1;background:#fff!important;color:#26233e!important;border:1px solid #8f8aa8!important;font-weight:700}
.yja-board-nav button.yja-board-edit:hover:not(:disabled){background:#e2dff7!important}
.yja-board-nav button.yja-board-del:not(:disabled){color:#a52232!important;border-color:#c9707c!important}
.yja-ui .yja-board-top{grid-column:1/-1;display:flex;border-bottom:1px solid #51545b;padding-bottom:4px}
.yja-ui .yja-board-top+.yja-board-top{padding-top:0}
.yja-ui .yja-board-top button{flex:1;display:flex!important;flex-direction:row;align-items:center;justify-content:center;gap:5px;min-height:32px!important;background:#2f5f8f!important;border-color:#4f86bd!important}
.yja-ui .yja-board-top button[aria-pressed=true]{background:#a9d3ff!important;color:#10273f!important}
.yja-ui .yja-board-top button[aria-label="부분판서"]{background:#8a4a12!important;border-color:#c2620e!important}
.yja-ui .yja-board-top button[aria-label="부분판서"][aria-pressed=true]{background:#ffd8b0!important;color:#4a2306!important}
.yja-ui .yja-board-top button small{font-size:12px!important;font-weight:700!important;letter-spacing:0!important}
.yja-ui .yja-board-top button svg{width:16px!important;height:16px!important}
.yja-ui[data-dock=bottom] .yja-board-top{border-bottom:0;padding-bottom:0}
.yja-board-nav{gap:5px!important;font-size:13px!important}.yja-board-nav button{padding:5px 8px!important;min-height:40px!important}.yja-board-nav button.yja-board-back{font-size:14px;padding:6px 12px!important}.yja-board-nav select,.yja-board-nav input{width:120px!important;min-height:40px!important}
.yja-ui .yja-swatches button[data-tone=pastel],.yja-ui .yja-swatches button[data-tone=neon]{margin-top:6px!important}
.yja-ui .yja-swatches button[data-tone=neon] i{box-shadow:0 0 0 1px #0006,0 0 5px currentColor}
.yja-ui .yja-size-row{display:flex;align-items:center;gap:2px;grid-column:1/-1;border-bottom:1px solid #51545b;padding-bottom:4px;flex-wrap:wrap}
.yja-ui .yja-size-row .yja-size-label{font-size:10px;color:#d5d7de;margin-right:2px;white-space:nowrap}
.yja-ui .yja-size-row button{flex:1;min-width:0!important;min-height:24px!important;padding:1px!important;font-size:10px!important;white-space:nowrap}
.yja-ui[data-dock=bottom] .yja-size-row{flex-basis:auto;border-bottom:0;padding-bottom:0}
.yja-ui button[aria-label="판서노트"] small,.yja-ui button[aria-label="부분판서"] small{white-space:nowrap!important;font-size:9.5px!important;letter-spacing:-.4px}
.yja-board-nav button.yja-board-back:focus-visible{outline:3px solid #15171c;outline-offset:2px}
/* v45: direct text editing and local note actions, no modal backdrop. */
.yja-inline-note.yja-text-dialog{position:fixed;display:grid;gap:3px;width:max-content;max-width:calc(100vw - 8px);margin:0;padding:3px;border:1px solid #79b8fb;background:#24262c;border-radius:6px;box-shadow:0 4px 14px #0004;z-index:2147483003}
.yja-inline-note textarea{display:block;box-sizing:border-box;margin:0;resize:none;min-height:0;padding:4px;line-height:1.25;overflow:auto;border:1px solid #79b8fb;border-radius:3px;white-space:pre-wrap;overflow-wrap:anywhere;font-family:system-ui,sans-serif;color:var(--yja-note-color,#20232a)!important;background:var(--yja-note-bg,#ffffff)!important;caret-color:currentColor}
.yja-inline-note .yja-text-actions{gap:4px;justify-content:flex-end}.yja-inline-note .yja-text-actions :is(button,select){font:12px/1.2 system-ui,sans-serif;min-height:25px;padding:3px 7px}.yja-inline-note .yja-text-message:empty{display:none}
.yja-note-actions{position:fixed;display:flex;gap:3px;background:#24262c;padding:3px;border:1px solid #62656d;border-radius:6px;z-index:2147483002;box-shadow:0 2px 10px #0003}
.yja-note-actions button{font:12px/1.2 system-ui,sans-serif;color:#f5f5f7!important;background:#383b42;border:1px solid #62656d;border-radius:4px;padding:4px 8px;cursor:pointer;margin:0}.yja-note-actions button:hover{background:#51545b}.yja-note-actions button:focus-visible{outline:2px solid #9dceff}
@media print{.yja-note-actions{display:none!important}}
/* v66: 칸별 접기 · 도형 · 회로 기호 */
/* v66: 세로 도구함은 한 칸 폭에 맞춘다(가장 넓은 칸 때문에 전체가 넘치지 않게) */
.yja-ui:not([data-dock=bottom]){grid-template-columns:minmax(0,1fr)}
.yja-ui .yja-sym-group button[hidden],.yja-ui .yja-shape-grid button[hidden],.yja-ui .yja-preset-status[hidden]{display:none!important}
.yja-ui:not([data-dock=bottom]) .yja-tool-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:2px!important}
.yja-ui[data-yja-edge-open] .yja-tool-grid button,.yja-ui .yja-tool-grid button{display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;gap:1px!important;min-height:31px!important;height:auto!important;max-height:none!important;padding:2px 1px!important;min-width:0!important}
.yja-ui .yja-tool-grid button small{display:block;font-size:9.5px!important;line-height:1.05!important;white-space:nowrap!important}
.yja-ui .yja-tool-grid button svg{display:block!important;width:15px!important;height:15px!important}
.yja-ui:not([data-dock=bottom]) .yja-sec .yja-widths{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:2px}
.yja-ui .yja-sec{display:grid;gap:3px;grid-column:1/-1;border-top:1px solid #51545b;padding-top:2px;min-width:0}
.yja-ui .yja-sec-body{display:grid;gap:3px;min-width:0}
.yja-ui .yja-sec[data-open=false] .yja-sec-body{display:none}
.yja-ui[data-collapsed=true] .yja-sec{display:none}
.yja-ui .yja-group:empty{display:none}
.yja-ui[data-yja-edge-open] .yja-sec-head,.yja-ui .yja-sec-head{display:flex!important;flex-direction:row!important;align-items:center;justify-content:flex-start;gap:5px!important;width:100%;min-height:18px!important;height:auto!important;max-height:none!important;padding:1px 3px!important;background:none!important;border:0!important;box-shadow:none!important;color:#d5d7de!important;font-size:10.5px!important;font-weight:700!important;line-height:1.2;cursor:pointer;border-radius:4px}
.yja-ui[data-yja-edge-open] .yja-sec-head:hover:not(:disabled){background:#ffffff16!important}
.yja-ui .yja-sec-head::after{content:'';margin-left:auto;width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid currentColor}
.yja-ui .yja-sec-head[aria-expanded=false]::after{border-top:4px solid transparent;border-bottom:4px solid transparent;border-left:5px solid currentColor;border-right:0}
.yja-ui .yja-sec-dot{display:inline-block;flex:none;width:10px;height:10px;border-radius:50%;border:1px solid #ffffffb0;box-shadow:0 0 0 1px #0005}
.yja-ui .yja-sec-val{font-weight:700;color:#f5f5f7}
.yja-ui:not([data-dock=bottom]) .yja-sec .yja-swatches{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:2px}
.yja-ui .yja-swatches-more button[data-tone=pastel],.yja-ui .yja-swatches-more button[data-tone=neon]{margin-top:0!important}
.yja-ui:not([data-dock=bottom]) :is(.yja-shape-grid,.yja-sym-group){display:grid;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:2px!important}
.yja-ui[data-yja-edge-open] :is(.yja-shape-grid,.yja-sym-group) button,.yja-ui :is(.yja-shape-grid,.yja-sym-group) button:not([hidden]){display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;gap:1px!important;min-height:32px!important;height:auto!important;max-height:none!important;padding:2px 1px!important;min-width:0!important}
.yja-ui :is(.yja-shape-grid,.yja-sym-group) button small{display:block;font-size:9px!important;line-height:1.05!important;white-space:normal!important;text-align:center;word-break:keep-all;overflow-wrap:anywhere}
.yja-ui :is(.yja-shape-grid,.yja-sym-group) button svg{display:block!important;width:15px!important;height:15px!important}
.yja-ui .yja-sym-group button.yja-sym svg{width:30px!important;max-width:100%;height:16px!important;stroke-width:1.4}
.yja-ui .yja-shape-grid button[aria-label="자동 도형"][aria-pressed=true]{background:#e8e3fb!important}
.yja-ui .yja-board-top{gap:3px}
.yja-ui[data-collapsed=true] .yja-board-top{flex-direction:column}
.yja-ui .yja-board-top button small{font-size:11.5px!important}
.yja-ui .yja-board-top button svg{display:none!important}
.yja-ui:not([data-dock=bottom]) .yja-action-group{grid-template-columns:1fr!important}
.yja-ui:not([data-dock=bottom]) .yja-etc-group{grid-template-columns:repeat(2,minmax(0,1fr))}
.yja-ui[data-dock=bottom] .yja-sec{display:flex;align-items:center;flex-wrap:wrap;gap:4px;border-top:0;border-left:1px solid #51545b;padding:0 0 0 6px}
.yja-ui[data-dock=bottom] .yja-sec-head{width:auto!important}
.yja-ui[data-dock=bottom] .yja-sec-body{display:flex;flex-wrap:wrap;gap:3px}
.yja-ui[data-dock=bottom] .yja-sec[data-open=false] .yja-sec-body{display:none}
/* v66: 넓은 도구함(data-wide=true) — 판서 Live 강사 화면에서 채팅 칸을 덮을 때. 폭은 --yja-wide-w(수업 화면이 채팅 칸 폭에 맞춰 줌) */
.yja-ui[data-wide=true]:not([data-dock=bottom]):not([data-collapsed=true]),.yja-ui[data-yja-edge-open][data-wide=true]:not([data-dock=bottom]):not([data-collapsed=true]){width:var(--yja-wide-w,280px)!important;padding:6px!important;gap:4px!important}
.yja-ui[data-wide=true] .yja-tool-grid{grid-template-columns:repeat(5,minmax(0,1fr))!important}
.yja-ui[data-wide=true] :is(.yja-shape-grid,.yja-sym-group){grid-template-columns:repeat(5,minmax(0,1fr))!important}
.yja-ui[data-wide=true] .yja-sec .yja-swatches{grid-template-columns:repeat(8,minmax(0,1fr))!important}
.yja-ui[data-wide=true] .yja-sec .yja-widths{grid-template-columns:repeat(9,minmax(0,1fr))!important}
.yja-ui[data-wide=true] .yja-presets{grid-template-columns:repeat(4,minmax(0,1fr))!important}
.yja-ui[data-wide=true] :is(.yja-etc-group,.yja-more){grid-template-columns:repeat(3,minmax(0,1fr))!important}
.yja-ui[data-wide=true] :is(.yja-tool-grid,.yja-shape-grid,.yja-sym-group) button:not([hidden]){min-height:38px!important}
.yja-ui[data-wide=true] :is(.yja-tool-grid,.yja-shape-grid,.yja-sym-group) button small{font-size:10.5px!important}
.yja-ui[data-wide=true] :is(.yja-tool-grid,.yja-shape-grid) button svg{width:17px!important;height:17px!important}
.yja-ui[data-wide=true] .yja-sym-group button.yja-sym svg{width:38px!important;height:20px!important}
.yja-ui[data-wide=true] .yja-sec-head{font-size:11.5px!important;min-height:20px!important}
.yja-ui[data-wide=true] .yja-board-top button{min-height:36px!important}
.yja-ui[data-wide=true] .yja-board-top button small{font-size:13px!important}
/* v67: 회로 칸 — 도구 줄·크기·분류 */
.yja-ui .yja-sym-wrap{display:grid;gap:3px;min-width:0}
.yja-ui:not([data-dock=bottom]) .yja-sym-tools{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:2px!important}
.yja-ui[data-yja-edge-open] .yja-sym-tools button,.yja-ui .yja-sym-tools button{display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;gap:1px!important;min-height:30px!important;height:auto!important;max-height:none!important;padding:2px 1px!important;min-width:0!important}
.yja-ui .yja-sym-tools button small{display:block;font-size:9px!important;line-height:1.05!important;white-space:nowrap!important}
.yja-ui .yja-sym-tools button svg{display:block!important;width:15px!important;height:15px!important}
.yja-ui .yja-sym-sizes,.yja-ui .yja-sym-cats{display:flex;flex-wrap:wrap;gap:2px;align-items:center}
.yja-ui .yja-sym-sizes .yja-size-label{font-size:10px;color:#d5d7de;margin-right:2px}
.yja-ui[data-yja-edge-open] .yja-sym-sizes button,.yja-ui .yja-sym-sizes button{flex:1;min-width:0!important;min-height:22px!important;height:auto!important;padding:1px!important;font-size:10px!important}
.yja-ui[data-yja-edge-open] .yja-sym-cats button,.yja-ui .yja-sym-cats button{flex:1 1 30%;min-width:0!important;min-height:22px!important;height:auto!important;padding:1px 2px!important;font-size:10px!important;font-weight:700!important}
.yja-ui .yja-sym-group[hidden]{display:none!important}
.yja-ui .yja-sym-lines{display:flex;flex-wrap:nowrap;gap:2px 6px;align-items:center;margin-top:2px;height:24px;overflow:hidden;white-space:nowrap}
.yja-ui .yja-sym-lines[data-off=true]{opacity:.55}
.yja-ui .yja-line-none{font-size:10px;color:#d5d7de;overflow:hidden;text-overflow:ellipsis}
.yja-ui .yja-sym-stack{display:grid}
.yja-ui .yja-sym-stack>.yja-sym-group{grid-area:1/1;align-self:start}
.yja-ui .yja-sym-stack>.yja-sym-group[hidden]{display:grid!important;visibility:hidden!important;pointer-events:none!important}
.yja-ui .yja-status{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;overflow-wrap:normal!important}
.yja-ui .yja-sym-lines .yja-size-label{font-size:10px;color:#d5d7de}
.yja-ui .yja-line-ctl{display:inline-flex;align-items:center;gap:1px;font-size:10px;color:#f5f5f7;flex:none}
.yja-ui .yja-line-ctl b{min-width:14px;text-align:center;font-size:11px}
.yja-ui[data-yja-edge-open] .yja-line-ctl button,.yja-ui .yja-line-ctl button{min-width:20px!important;width:20px!important;min-height:20px!important;height:20px!important;padding:0!important;font-size:13px!important;line-height:1!important;flex:none!important}
.yja-ui[data-wide=true] .yja-line-ctl{font-size:11px}
.yja-note-actions .yja-na-lines{display:inline-flex;align-items:center;gap:2px;font:12px/1.2 system-ui,sans-serif;color:#f5f5f7;padding-left:6px;margin-left:2px;border-left:1px solid #62656d}
.yja-note-actions .yja-na-lines span{margin-right:2px;white-space:nowrap}
.yja-note-actions .yja-na-lines button{padding:4px 7px}
.yja-ui[data-wide=true] .yja-sym-tools{grid-template-columns:repeat(5,minmax(0,1fr))!important}
.yja-ui[data-wide=true] .yja-sym-cats button{flex:1 1 15%;font-size:11px!important;min-height:26px!important}
.yja-ui[data-wide=true] .yja-sym-sizes button{font-size:11px!important;min-height:24px!important}
/* v71: 위쪽 도구함 — 화면 맨 위 가운데의 얇은 가로 줄. 자주 쓰는 도구·색은 줄에 바로, 나머지 칸은 이름을 누르면 아래로 펼쳐짐 */
.yja-ui.yja-ui.yja-ui[data-dock=top]{top:0!important;bottom:auto!important;left:50%!important;right:auto!important;transform:translateX(-50%)!important;width:max-content!important;max-width:calc(100vw - 8px)!important;max-height:none!important;overflow:visible!important;display:flex!important;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px!important;padding:3px 6px!important;border-radius:0 0 10px 10px!important;border-top:0!important;scrollbar-gutter:auto}
.yja-ui[data-yja-edge-open="false"][data-dock="top"]{translate:0 calc(-100% - 16px)}
.yja-ui.yja-ui.yja-ui[data-dock=top] :is(.yja-topbar,.yja-board-top,.yja-tool-grid,.yja-history-group,.yja-sec,.yja-sec-body,.yja-swatches,.yja-utility-group,.yja-action-group){display:flex!important;flex-wrap:nowrap;align-items:center;gap:2px!important;width:auto!important;grid-template-columns:none!important;border:0!important;padding:0!important;margin:0!important;position:static;background:none}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-topbar{order:0}
.yja-ui.yja-ui.yja-ui[data-dock=top] :is(.yja-board-top,.yja-tool-grid,.yja-history-group,.yja-sec,.yja-utility-group,.yja-action-group){border-left:1px solid #51545b!important;padding-left:4px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-topbar :is(.yja-grip,.yja-mode-readout){display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button{min-height:0!important;min-width:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-topbar button,.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-pin{height:32px!important;padding:0 5px!important;font-size:11px!important;display:flex!important;align-items:center;gap:3px}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-topbar button[aria-label="판서 도구"] small{display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-group:empty{display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-board-top button{height:32px!important;min-height:32px!important;padding:0 6px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-board-top button small{font-size:12px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] :is(.yja-tool-grid,.yja-history-group,.yja-action-group,.yja-utility-group) button{width:31px!important;height:32px!important;min-height:32px!important;max-height:32px!important;padding:1px!important;display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;gap:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] :is(.yja-tool-grid,.yja-history-group,.yja-action-group,.yja-utility-group) button svg{display:block!important;width:14px!important;height:14px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] :is(.yja-tool-grid,.yja-history-group,.yja-action-group,.yja-utility-group) button small{font-size:9px!important;line-height:1.05!important;white-space:nowrap!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-head{width:auto!important;height:32px!important;min-height:32px!important;padding:0 4px!important;gap:3px!important;border:1px solid #526479!important;border-radius:6px!important;background:#26374a!important;font-size:10.5px!important;white-space:nowrap}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-head::after{border-top:5px solid currentColor!important;border-bottom:0!important;border-left:4px solid transparent!important;border-right:4px solid transparent!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-pop=true] .yja-sec-head{background:#dbeafe!important;color:#142e50!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-sec=color] .yja-sec-head{display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-sec=color] .yja-sec-body{display:flex!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-sec=color] .yja-swatches button{width:23px!important;height:23px!important;min-height:24px!important;padding:0!important;margin:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-sec=color] .yja-swatches i{width:13px!important;height:13px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color]) .yja-sec-body{display:none!important}
/* v71.2: 펼친 칸은 도구 줄 바로 아래 둘째 줄로, 항목을 가로로 쭉 늘어놓는다(펼쳤을 때만 2줄). 길면 그 줄 안에서 옆으로 밀어 봄 */
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body{display:flex!important;flex-wrap:nowrap!important;align-items:center;gap:4px!important;position:absolute!important;top:100%!important;left:-1px!important;right:-1px!important;width:auto!important;z-index:3;max-height:none;overflow-x:auto;overflow-y:hidden;padding:4px 6px!important;border:1px solid #b45309!important;border-top:1px dashed #c2841f!important;border-radius:0 0 10px 10px!important;box-shadow:0 6px 14px #0005;scrollbar-width:thin}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(.yja-swatches,.yja-widths,.yja-erasers,.yja-shape-grid,.yja-sym-wrap,.yja-sym-tools,.yja-sym-sizes,.yja-sym-cats,.yja-sym-group,.yja-presets,.yja-etc-group,.yja-more,.yja-size-row,.yja-custom-color,.yja-opacity-label,.yja-sym-lines){display:flex!important;flex-wrap:nowrap!important;align-items:center;gap:2px!important;width:auto!important;flex:none!important;grid-template-columns:none!important;margin:0!important;border:0!important;padding:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(.yja-erasers,.yja-sym-tools,.yja-sym-sizes,.yja-sym-cats,.yja-sym-stack,.yja-sym-lines,.yja-etc-group,.yja-more,.yja-custom-color,.yja-opacity-label){padding-left:6px!important;border-left:1px solid #c2841f!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body .yja-sym-stack{display:block!important;flex:none}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body .yja-sym-stack>.yja-sym-group[hidden]{display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body button{flex:none!important;width:auto!important;min-width:30px!important;height:30px!important;min-height:30px!important;max-height:30px!important;padding:1px 5px!important;display:flex!important;flex-direction:column!important;align-items:center;justify-content:center;gap:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body button svg{display:block!important;width:14px!important;height:14px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body button.yja-sym svg{width:26px!important;height:14px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body button small{font-size:9px!important;line-height:1.05!important;white-space:nowrap!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body .yja-swatches button{width:26px!important;min-width:26px!important;padding:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(.yja-sym-sizes,.yja-sym-cats) button{font-size:10.5px!important;font-weight:700!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body .yja-sym-lines{height:30px!important;white-space:nowrap}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(.yja-help,.yja-preset-status){display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(label,span,.yja-size-label){white-space:nowrap;font-size:11px}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body label.yja-setting{display:flex!important;align-items:center;gap:3px;flex:none}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body select{height:30px;font-size:11px}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body input[type=range]{width:90px}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(button,label,input)[hidden]{display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body input[type=checkbox]{width:14px!important;height:14px!important;margin:0!important;flex:none}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body label.yja-setting{font-size:10.5px!important;line-height:1.1;max-width:110px;white-space:normal!important;min-height:0!important;height:30px!important;padding:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body select{max-width:80px}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-status{position:absolute!important;top:100%;left:50%;transform:translateX(-50%);max-width:90%;font-size:11px!important;margin:3px 0 0!important;padding:1px 8px!important;background:#182535e6;border-radius:6px;pointer-events:none}
.yja-edge-tab[data-dock=top][aria-expanded=true]{display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-status:is(:empty,:not([data-warn=true])){display:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top][data-collapsed=true] > :not(.yja-topbar){display:none!important}
.yja-edge-tab[data-dock="top"]{top:0;bottom:auto;right:auto;left:50%;transform:translateX(-50%);width:76px;height:10px;border-radius:0 0 5px 5px}
.yja-edge-tab[data-dock="top"]::after{inset:3px 27px}
/* v71.4: 위쪽 도구함을 macOS 도구 막대처럼 — 반투명 젖빛 유리 바탕(뒤가 흐리게 비침), 머리카락 굵기 테두리, 둥근 알약 모양,
   테두리 없는 단추(올리면 옅은 회색, 고르면 강조색), macOS 주황 강조색(보라 대신), 시스템 글꼴 */
.yja-ui.yja-ui.yja-ui[data-dock=top]{top:6px!important;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Apple SD Gothic Neo",system-ui,sans-serif!important;background:rgba(246,246,246,.86)!important;-webkit-backdrop-filter:saturate(180%) blur(20px);backdrop-filter:saturate(180%) blur(20px);border:.5px solid rgba(0,0,0,.18)!important;border-radius:12px!important;color:#1d1d1f!important;color-scheme:light;box-shadow:0 0 0 .5px rgba(255,255,255,.6) inset,0 8px 24px rgba(0,0,0,.22),0 1px 3px rgba(0,0,0,.12)!important;padding:4px 8px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button,.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-head{color:#1d1d1f!important;background:transparent!important;border:0!important;border-radius:7px!important;box-shadow:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button svg{opacity:.85}
.yja-ui.yja-ui.yja-ui[data-dock=top] button:hover:not(:disabled),.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-head:hover{background:rgba(0,0,0,.07)!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button:active:not(:disabled){background:rgba(0,0,0,.13)!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button[aria-pressed=true]{color:#fff!important;background:#f7821b!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button[aria-pressed=true] svg{opacity:1}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-pop=true] .yja-sec-head{color:#1d1d1f!important;background:rgba(0,0,0,.12)!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] button:disabled{opacity:.35}
.yja-ui.yja-ui.yja-ui[data-dock=top] button small,.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-val,.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-title{color:inherit!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec-head{font-weight:500!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] :is(.yja-board-top,.yja-tool-grid,.yja-history-group,.yja-sec,.yja-utility-group,.yja-action-group){border-left:1px solid rgba(0,0,0,.12)!important;padding-left:5px!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec+.yja-sec:not([data-sec=width]){border-left-color:transparent!important;padding-left:0!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-board-top button{background:rgba(0,0,0,.06)!important;font-weight:600}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-board-top button[aria-pressed=true]{background:#f7821b!important;color:#fff!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-sec=color] .yja-swatches button{background:transparent!important;border-radius:50%!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec[data-sec=color] .yja-swatches button[aria-pressed=true]{background:transparent!important;box-shadow:0 0 0 2px #f7821b inset!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-swatches i{border:.5px solid rgba(0,0,0,.25)!important;box-shadow:none!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body{top:calc(100% + 6px)!important;left:0!important;right:0!important;background:#f6f6f6!important;-webkit-backdrop-filter:none;backdrop-filter:none;border:.5px solid rgba(0,0,0,.18)!important;border-radius:12px!important;color:#1d1d1f!important;color-scheme:light;box-shadow:0 8px 24px rgba(0,0,0,.2),0 1px 3px rgba(0,0,0,.1)!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(.yja-erasers,.yja-sym-tools,.yja-sym-sizes,.yja-sym-cats,.yja-sym-stack,.yja-sym-lines,.yja-etc-group,.yja-more,.yja-custom-color,.yja-opacity-label){border-left-color:rgba(0,0,0,.12)!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body :is(.yja-help,.yja-size-label,label,span,.yja-line-none){color:#1d1d1f!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body .yja-swatches button{border-radius:50%!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body .yja-swatches button[aria-pressed=true]{background:transparent!important;box-shadow:0 0 0 2px #f7821b inset!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body input{accent-color:#f7821b}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-sec:not([data-sec=color])[data-pop=true] .yja-sec-body select{border:.5px solid rgba(0,0,0,.2);border-radius:6px;background:#fff;color:#1d1d1f}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-pin[aria-pressed=true]{color:#fff!important;background:#f7821b!important}
.yja-ui.yja-ui.yja-ui[data-dock=top] .yja-pin[aria-pressed=true]::before{background:#fff!important;border-color:#fff!important}
.yja-edge-tab[data-dock=top]{background:rgba(120,120,128,.55)!important;opacity:1;top:3px!important;height:6px!important;border-radius:3px!important}
.yja-edge-tab[data-dock=top]::after{display:none}
/* v73: 위쪽 도구함이 펼쳐져 있으면 판서노트 위쪽 줄(쪽 고르기·새 판서노트·저장)을 도구함 아래로 내린다(가려지지 않게) */
html:has(.yja-ui[data-dock=top][data-yja-edge-open=true]:not([data-collapsed=true])) .yja-board-nav{top:52px!important;margin-top:52px!important}
/* v73: 판서노트 위쪽 줄 색 — 보라 계열을 빼고 도구함(맥 모양)과 같은 옅은 회색·주황으로 */
html .yja-board-nav{background:#f6f6f6!important;border-color:rgba(0,0,0,.12)!important;color:#1d1d1f!important}
html .yja-board-nav :is(button,select,input){border-color:rgba(0,0,0,.2)!important;color:#1d1d1f}
html .yja-board-nav button:hover:not(:disabled){background:#fff1e3!important}
html .yja-board-nav button[aria-label='새 판서노트']{background:#f7821b!important;border-color:#f7821b!important;color:#fff!important}
html .yja-board-nav :focus-visible{outline-color:#f7821b!important}
html .yja-board-nav .yja-board-label,html .yja-board-nav strong{color:#8a3d1f!important}
/* v71: 고정 단추 */
.yja-ui .yja-pin{font-size:11px}
.yja-ui .yja-pin::before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;border:1.5px solid currentColor;margin-right:3px;vertical-align:middle}
.yja-ui .yja-pin[aria-pressed=true]::before{background:#f59e0b;border-color:#f59e0b}
.yja-ui[data-yja-edge-open] .yja-pin[aria-pressed=true]{color:#3a2400!important;background:#fde68a!important;border-color:#f59e0b!important}
.yja-ui:not([data-dock=top]) .yja-topbar .yja-pin{grid-column:1/-1}
@media print{.yja-edge-tab,.yja-text-dialog{display:none!important}}
`;
let edgeDrawer = null;
function installEdgeDrawer() {
  const panel = document.querySelector('.yja-ui');
  if (!panel) throw Error('toolbar not found');
  const tab = document.createElement('button');
  tab.type = 'button'; tab.className = 'yja-edge-tab'; tab.title = '판서 도구 펼치기';
  tab.setAttribute('aria-label','판서 도구 펼치기'); tab.setAttribute('aria-expanded','false');
  document.body.append(tab);
  let enabled = false, open = false, timer = 0, last = null, keyboard = false, held = null;
  // v71: 고정 단추 — 누르면 도구함이 저절로 숨지 않고 계속 펼쳐져 있다(이 브라우저에 기억, yja-ui-pin).
  const PIN_KEY='yja-ui-pin';let pinned=false;try{pinned=localStorage.getItem(PIN_KEY)==='1';}catch{}
  const pinBtn=document.createElement('button');pinBtn.type='button';pinBtn.className='yja-pin';pinBtn.textContent='고정';
  const pinSync=()=>{pinBtn.setAttribute('aria-pressed',String(pinned));pinBtn.setAttribute('aria-label',pinned?'도구함 고정 풀기':'도구함 고정');pinBtn.title=pinned?'고정됨 · 누르면 다시 저절로 숨김':'누르면 도구함이 숨지 않고 계속 보임';panel.dataset.pinned=String(pinned);};
  pinBtn.addEventListener('click',()=>{pinned=!pinned;try{localStorage.setItem(PIN_KEY,pinned?'1':'0');}catch{}pinSync();if(pinned){clear();setOpen(true);}else later();});
  panel.querySelector('.yja-topbar')?.append(pinBtn);pinSync();
  // v71: 위쪽 도구함 — 한 줄로 얇게. 칸(굵기·도형·회로·빠른 펜·색 더보기·설정)은 이름을 누르면 아래로 펼쳐지는 작은 창(data-pop).
  //      한 번에 하나만 열고, 도구함 밖을 누르거나 Esc를 누르면 닫는다. 굵기·도형·빠른 펜·회로 부품은 고르면 바로 닫는다.
  const isTop=()=>panel.dataset.dock==='top';
  const pops=()=>[...panel.querySelectorAll('.yja-sec[data-pop=true]')];
  // 작은 창이 화면 밖으로 나가면 안쪽으로 민다
  const fitPop=box=>{const bd=box.querySelector('.yja-sec-body');if(!bd)return;bd.style.removeProperty('margin-left');const z=parseFloat(panel.style.zoom)||1,r=bd.getBoundingClientRect(),w=document.documentElement.clientWidth;let d=0;if(r.right>w-4)d=w-4-r.right;if(r.left+d<4)d=4-r.left;if(d)bd.style.setProperty('margin-left',(d/z).toFixed(1)+'px','important');};
  const closePops=except=>{for(const b of pops())if(b!==except)b.dataset.pop='false';};
  panel.addEventListener('click',e=>{
    if(!isTop())return;
    const head=e.target.closest?.('.yja-sec-head');
    if(head&&panel.contains(head)){const box=head.closest('.yja-sec');if(box.dataset.sec==='color')return;
      e.stopPropagation();const on=box.dataset.pop!=='true';closePops(box);box.dataset.pop=String(on);return;}
    const box=e.target.closest?.('.yja-sec[data-pop=true]');
    if(box&&((['width','shape','preset'].includes(box.dataset.sec)&&e.target.closest('button'))||e.target.closest('button.yja-sym')||e.target.closest('.yja-sym-tools button')))setTimeout(()=>{box.dataset.pop='false';},120);
  },true);
  // 밖을 누르면 닫기만 한다(그 누름으로 교재에 점이 찍히지 않게)
  window.addEventListener('pointerdown',e=>{if(isTop()&&pops().length&&!pops().some(b=>b.contains(e.target))&&!e.target.closest?.('.yja-sec-head')){closePops();if(!panel.contains(e.target)){e.preventDefault();e.stopPropagation();}}},true);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'&&pops().length){e.preventDefault();closePops();}},true);
  new MutationObserver(()=>{if(!isTop())closePops();}).observe(panel,{attributes:true,attributeFilter:['data-dock']});
  const clear = () => { clearTimeout(timer); timer = 0; };
  const side = () => ['left','bottom','top'].includes(panel.dataset.dock) ? panel.dataset.dock : 'right';
  const sync = () => { tab.dataset.dock = side(); };
  const contains = target => !!target && (panel.contains(target) || tab.contains(target));
  const focusHeld = () => (keyboard || document.activeElement?.matches?.('.yja-custom-color input')) && contains(document.activeElement) && document.activeElement !== tab;
  function setOpen(value) {
    clear(); open = enabled && value;
    if (!open && panel.contains(document.activeElement)) document.activeElement.blur();
    panel.dataset.yjaEdgeOpen = String(open); panel.inert = !open;
    tab.setAttribute('aria-expanded',String(open));
    tab.title = open ? '판서 도구 열림' : '판서 도구 펼치기';
  }
  function nearEdge(e) {
    const w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
    if (side()==='left') return e.clientX <= 10;
    if (side()==='bottom') return e.clientY >= h-10;
    if (side()==='top') return e.clientY <= 10;
    return e.clientX >= w-10;
  }
  function later() {
    if (pinned) return;   // v71: 고정하면 저절로 숨지 않는다
    if (!enabled || !open || timer || held!==null || focusHeld()) return;
    timer = setTimeout(() => {
      timer=0;
      if (held!==null || focusHeld()) return;
      if (last && (contains(document.elementFromPoint(last.x,last.y)) || last.edge)) return;
      setOpen(false);
    }, 5400);
  }
  function move(e) {
    if (!enabled) return;
    const hover = e.buttons === 0 && e.pointerType !== 'touch';
    last={x:e.clientX,y:e.clientY,edge:hover && nearEdge(e)};
    if (contains(e.target) || last.edge) { clear(); if (hover && (last.edge || tab.contains(e.target))) setOpen(true); }
    else later();
  }
  window.addEventListener('pointermove',move,true);
  window.addEventListener('pointerdown',e=>{
    if(!enabled)return;
    keyboard=false;
    if(contains(e.target)){held=e.pointerId;clear();}
    else {if(document.activeElement?.matches?.('.yja-custom-color input'))document.activeElement.blur();last={x:e.clientX,y:e.clientY,edge:false};later();}
  },true);
  function release(e){if(held===e.pointerId){held=null;if(last && !contains(document.elementFromPoint(last.x,last.y)) && !last.edge)later();}}
  window.addEventListener('pointerup',release,true);
  window.addEventListener('pointercancel',release,true);
  document.documentElement.addEventListener('pointerleave',()=>{last=null;later();});
  window.addEventListener('blur',()=>{held=null;last=null;keyboard=false;later();});
  window.addEventListener('keydown',e=>{if(e.key==='Tab')keyboard=true;},true);
  tab.addEventListener('click',e=>{if(!enabled)return;setOpen(true);if(e.detail===0){keyboard=true;panel.querySelector('button:not([disabled])')?.focus({preventScroll:true});}});
  panel.addEventListener('focusout',()=>{queueMicrotask(later);});
  new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:['data-dock']});
  sync();
  // v47: 도구함 글자 크기 — 자동(화면 높이에 맞춰 아래 여백까지 채움) · 12 · 16 · 20px.
  const SIZE_KEY='yja-ui-text-size', BASE=11;
  let sizeChoice='auto';
  try{const v=localStorage.getItem(SIZE_KEY);if(['auto','12','16','20'].includes(v))sizeChoice=v;}catch(e){}
  const sizeRow=document.createElement('div');sizeRow.className='yja-size-row';sizeRow.setAttribute('role','group');sizeRow.setAttribute('aria-label','도구함 글자 크기');
  const sizeLabel=document.createElement('span');sizeLabel.className='yja-size-label';sizeLabel.textContent='글자';sizeRow.append(sizeLabel);
  const sizeButtons=[['auto','자동'],['12','12'],['16','16'],['20','20']].map(([v,t])=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.dataset.size=v;b.title=v==='auto'?'화면 높이에 맞춰 자동':'도구함 글자 '+v+'px';b.setAttribute('aria-label',v==='auto'?'도구함 글자 자동':'도구함 글자 '+v+'px');b.addEventListener('click',()=>{sizeChoice=v;try{localStorage.setItem(SIZE_KEY,v);}catch(e){}applySize();});sizeRow.append(b);return b;});
  // v50.1: 도구함 맨 위(도구·이동 줄 바로 아래)에 둔다.
  // v66: 글자 크기는 자주 바꾸지 않으므로 '설정·기타' 칸 맨 위로 옮긴다.
  const topbar=panel.querySelector('.yja-topbar'),etcBody=panel.querySelector('.yja-sec[data-sec="etc"] .yja-sec-body');
  if(etcBody)etcBody.prepend(sizeRow);else if(topbar)topbar.after(sizeRow);else panel.prepend(sizeRow);
  // v53: 자주 쓰는 '판서노트' 단추를 맨 위(글자 줄 바로 아래)에 넓게 둔다. 같은 단추를 옮기므로 동작·단축키는 그대로.
  const boardBtn=panel.querySelector('button[aria-label="판서노트"]');
  // v62: 자주 쓰는 '부분판서'도 같은 줄(판서노트 오른쪽)에 둔다.
  const gapBtn=panel.querySelector('button[aria-label="부분판서"]');
  // v66: 판서노트·부분판서를 맨 위(도구·이동 줄 바로 아래) 한 줄에 나란히 둔다.
  {const wrap=document.createElement('div');wrap.className='yja-board-top';if(topbar)topbar.after(wrap);else panel.prepend(wrap);for(const btn of [boardBtn,gapBtn])if(btn)wrap.append(btn);}
  let sizing=false;
  let sizeKey='';
  const sizeState=()=>[document.documentElement.clientHeight,panel.scrollHeight,panel.clientHeight,panel.style.zoom,panel.dataset.wide,panel.dataset.wideVis,panel.dataset.wideBottom,panel.dataset.collapsed,panel.dataset.dock,sizeChoice,side()].join('|');
  function applySize(){
    if(sizing)return;
    // v70: 높이·내용·폭 설정이 그대로면 다시 재지 않는다(재는 동안 도구함을 여러 번 배치해 무겁다)
    if(sizeState()===sizeKey)return;
    sizing=true;
    try{
      for(const b of sizeButtons)b.setAttribute('aria-pressed',String(b.dataset.size===sizeChoice));
      const flat=side()==='bottom'||side()==='top',vertical=!flat&&panel.dataset.collapsed!=='true';
      // v68: 넓은 도구함(판서 Live)은 '화면에 보일 폭'(data-wide-vis, 수업 화면이 채팅 칸 폭으로 줌)을 받아 zoom에 맞춰 CSS 폭을 여기서 정한다.
      //      전에는 수업 화면이 zoom을 보고 폭을 다시 정해, 폭→높이→zoom→폭이 서로 물려 화면 배율 125% 등에서 초당 10번 넘게 떨렸다.
      const prevZ=parseFloat(panel.style.zoom)||1,vis=panel.dataset.wide==='true'?parseFloat(panel.dataset.wideVis)||0:0;
      // v71: 판서 Live 넓은 도구함은 채팅 입력 칸(아래)을 덮지 않도록 그 높이(data-wide-bottom)만큼 짧게 둔다.
      const wb=vis?Math.max(0,parseFloat(panel.dataset.wideBottom)||0):0;
      const setW=zz=>{if(vis)panel.style.setProperty('--yja-wide-w',Math.max(150,vis/zz).toFixed(1)+'px');};
      const setZ=zz=>{panel.style.zoom=String(zz);setW(zz);};
      panel.style.zoom='1';panel.style.maxHeight='';setW(1);
      let z=1;
      if(sizeChoice!=='auto')z=Number(sizeChoice)/BASE;
      else if(vertical){
        const avail=document.documentElement.clientHeight-8-wb,cap=panel.dataset.wide==='true'?1:1.35;   // v66: 칸을 접어 짧아져도 지나치게 커지지 않게 최대 1.35배(넓은 도구함은 1배)
        if(!vis){const natural=panel.scrollHeight;if(natural>0)z=Math.max(0.8,Math.min(cap,avail/natural));}
        else{
          // 폭이 zoom에 따라 바뀌므로(폭 = 보일 폭 / zoom) 한 번 계산으로는 오락가락할 수 있다 → 들어가는 가장 큰 zoom을 반씩 좁혀 찾는다(늘 같은 답).
          const fits=zz=>{setW(zz);const n=panel.scrollHeight;return n<=0||n*zz<=avail;};
          if(fits(cap))z=cap;else if(!fits(0.8))z=0.8;
          else{let lo=0.8,hi=cap;for(let i=0;i<9;i++){const mid=(lo+hi)/2;if(fits(mid))lo=mid;else hi=mid;}z=lo;}
        }
      }
      z=Math.floor(z*1000)/1000;
      // v70: 커질 여지가 2% 미만이면 지금 배율 그대로(작은 내용 변화에 도구함 전체가 들썩이지 않게). 넘칠 때는 아래에서 줄인다.
      if(sizeChoice==='auto'&&vertical&&z>prevZ&&z-prevZ<0.02)z=prevZ;
      setZ(z);
      // zoom은 max-height도 함께 키우므로 화면 밖으로 넘치지 않게 나눠 준다(넘치면 도구함 안에서 스크롤).
      panel.style.maxHeight=flat?'':`calc((100dvh - 8px - ${wb}px) / ${z})`;
      // 자동: 확대 뒤에도 넘치면(글꼴·줄바꿈 차이) 넘친 비율만큼 다시 줄인다. 최소 0.8배.
      if(sizeChoice==='auto'&&vertical){for(let i=0;i<3&&panel.scrollHeight>panel.clientHeight+1;i++){z=Math.max(0.8,Math.floor(z*panel.clientHeight/panel.scrollHeight*0.99*1000)/1000);setZ(z);panel.style.maxHeight=`calc((100dvh - 8px - ${wb}px) / ${z})`;if(z===0.8)break;}}
      panel.dataset.yjaTextSize=sizeChoice;
    }finally{sizing=false;sizeKey=sizeState();}
  }
  let sizeTimer=0;const sizeSoon=()=>{clearTimeout(sizeTimer);sizeTimer=setTimeout(applySize,60);};
  window.addEventListener('resize',sizeSoon);
  panel.addEventListener('click',e=>{if(!sizeRow.contains(e.target))sizeSoon();});
  new MutationObserver(sizeSoon).observe(panel,{attributes:true,attributeFilter:['data-dock','data-collapsed','data-compact','data-wide','data-wide-vis','data-wide-bottom']});
  applySize();
  return {enable(value){enabled=value;held=null;last=null;keyboard=false;tab.hidden=!value;setOpen(!!value&&pinned);if(value)sizeSoon();}};
}

async function toggle() {
  if (busy) return;
  if (failed) { report('failed'); return; }
  busy = true;
  const bridge = bookmarkBridge;
  try {
    let result;
    if (bridge.state() === 'ready') result = bridge.toggle();
    else {
      result = await bridge.prepare();
      if (result !== 'prepared') { report(result); return; }
      style = document.createElement('style'); style.textContent = css + edgeCss; document.head.append(style);
      loadCore();
      result = bridge.complete();
      if (result !== 'on') throw new Error('activation incomplete');
      edgeDrawer = installEdgeDrawer();
    }
    if (result === 'on' || result === 'off') edgeDrawer?.enable(result === 'on');
    report(result);
  } catch (error) {
    failed = true;
    if (bridge.cleanup()) style?.remove();
    report('failed', String(error?.message || error));
  } finally { busy = false; }
}
window.addEventListener('keydown', event => {
  if (failed || bookmarkBridge.state() !== 'ready' || document.querySelector('.yja-text-dialog')) return;
  if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey) return;
  const original = event.altKey && event.shiftKey && event.code === 'KeyY';
  const alternate = !event.altKey && !event.shiftKey && event.code === 'F8';
  if (!original && !alternate) return;
  if (original && event.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])')) return;
  event.preventDefault();
  toggle();
}, true);
Object.defineProperty(window, '__YJA_LIVE_V1', {value: Object.freeze({version:'70.0.0',toggle}),configurable:false});
toggle();
})();
