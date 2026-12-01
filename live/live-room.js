/* 판서 Live 수업 화면 — 나스의 /live/?course=… 페이지가 불러온다.
 * 강사: 교재 화면(iframe)에 판서 Live 엔진을 붙이고, 판서·쪽·스크롤·판서노트 상태를 실시간으로 보낸다.
 * 수강생: 강사가 보는 쪽으로 따라가고, 강사 판서를 그대로 그린다(보기 전용). 채팅은 모두 가능.
 * 통신: LiveKit 데이터 통로(신뢰 전송). 영상·음성은 다음 단계.
 */
(() => {
'use strict';
const LK = window.LivekitClient;
const app = document.getElementById('yjl-app');
if (!app || !LK) { document.body.textContent = '실시간 수업 화면을 불러오지 못했습니다.'; return; }
const course = app.dataset.course, ajax = app.dataset.ajax, startUrl = app.dataset.start, engineUrl = app.dataset.engine;
const CHUNK = 4000;            // 글자 단위 조각 (한 메시지 약 12KB 이하)
const enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- 화면 ---------- */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const bar = el('header', 'yjl-bar');
const title = el('strong', 'yjl-title', '판서 Live');
const dot = el('span', 'yjl-dot'); dot.dataset.state = 'off';
const status = el('span', 'yjl-status', '연결 준비 중');
const who = el('span', 'yjl-who', '');
const people = el('span', 'yjl-people', '');
const followBtn = el('button', 'yjl-btn', '강사 화면 따라가기'); followBtn.type = 'button'; followBtn.hidden = true;
const chatBtn = el('button', 'yjl-btn', '채팅'); chatBtn.type = 'button'; chatBtn.setAttribute('aria-pressed', 'true');
const leaveA = el('a', 'yjl-btn yjl-leave', '나가기'); leaveA.href = startUrl;
bar.append(title, dot, status, who, people, followBtn, chatBtn, leaveA);
const main = el('div', 'yjl-main');
const stage = el('div', 'yjl-stage');
const frame = el('iframe', 'yjl-frame'); frame.title = '교재'; frame.src = startUrl; stage.append(frame);
const chat = el('aside', 'yjl-chat'); chat.setAttribute('aria-label', '채팅');
const log = el('div', 'yjl-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
const form = el('form', 'yjl-form');
const input = el('input'); input.type = 'text'; input.maxLength = 500; input.placeholder = '메시지 입력 후 Enter'; input.setAttribute('aria-label', '채팅 메시지');
const send = el('button', 'yjl-btn yjl-send', '보내기'); send.type = 'submit';
form.append(input, send); chat.append(el('div', 'yjl-chat-head', '채팅'), log, form);
main.append(stage, chat); app.append(bar, main);
chatBtn.onclick = () => { const on = chat.hidden; chat.hidden = !on; chatBtn.setAttribute('aria-pressed', String(on)); };
const setStatus = (t, state) => { status.textContent = t; if (state) dot.dataset.state = state; };
function addChat(name, text, mine, system) {
    const row = el('div', 'yjl-msg' + (mine ? ' yjl-mine' : '') + (system ? ' yjl-sys' : ''));
    if (!system) row.append(el('b', '', name));
    row.append(el('span', '', text));   // textContent 로만 넣어 HTML 로 해석하지 않는다
    log.append(row); log.scrollTop = log.scrollHeight;
    while (log.children.length > 300) log.firstChild.remove();
}

/* ---------- 큰 메시지 나눠 보내기 ---------- */
let room = null, role = 'student', myName = '';
async function sendObj(topic, obj, to) {
    if (!room || room.state !== 'connected') return;
    const s = JSON.stringify(obj);
    const opts = { reliable: true, topic, ...(to ? { destinationIdentities: to } : {}) };
    if (s.length <= CHUNK) { await room.localParticipant.publishData(enc.encode('0' + s), opts); return; }
    const id = Math.random().toString(36).slice(2, 10), n = Math.ceil(s.length / CHUNK);
    for (let i = 0; i < n; i++) await room.localParticipant.publishData(enc.encode('1' + JSON.stringify({ id, i, n, p: s.slice(i * CHUNK, (i + 1) * CHUNK) })), opts);
}
const partial = new Map();
function receive(bytes, from) {
    const t = dec.decode(bytes);
    if (t[0] === '0') return JSON.parse(t.slice(1));
    const c = JSON.parse(t.slice(1)), key = from + ':' + c.id;
    let b = partial.get(key); if (!b) { b = { parts: [], got: 0, at: Date.now() }; partial.set(key, b); }
    if (b.parts[c.i] === undefined) { b.parts[c.i] = c.p; b.got++; }
    if (b.got < c.n) { for (const [k, v] of partial) if (Date.now() - v.at > 60000) partial.delete(k); return null; }
    partial.delete(key); return JSON.parse(b.parts.join(''));
}

/* ---------- 교재 화면(iframe) 안의 판서 엔진 ---------- */
const fwin = () => frame.contentWindow, fdoc = () => frame.contentDocument;
const engine = () => { try { return fwin()?.YJA_LIVE_ENGINE || null; } catch { return null; } };
const framePath = () => { try { const l = fwin().location; return l.pathname + l.search; } catch { return ''; } };
let engineReady = false;
function injectEngine() {
    engineReady = false;
    const d = fdoc(); if (!d || !d.head) return;
    if (role === 'student') {   // 수강생: 도구함 숨김(보기 전용), 휴대폰 글자 자동 확대 끔, 배치가 조금 달라도 판서 표시
        const st = d.createElement('style');
        st.textContent = 'html{-webkit-text-size-adjust:100%!important;text-size-adjust:100%!important}.yja-ui,.yja-edge-tab{display:none!important}.yja-board-nav button:not(.yja-board-back){display:none!important}';
        d.head.append(st);
        try { fwin().YJA_LIVE_LENIENT = true; } catch {}
    }
    const s = d.createElement('script'); s.src = engineUrl + '?t=' + Date.now(); s.referrerPolicy = 'no-referrer';
    d.head.append(s);
    const started = Date.now();
    const wait = setInterval(() => {
        if (engine()) { clearInterval(wait); engineReady = true; onEngine(); }
        else if (Date.now() - started > 15000) { clearInterval(wait); setStatus('이 쪽에서는 판서를 켤 수 없습니다(교재 구조 확인 필요)', 'warn'); }
    }, 200);
}
const button = label => { try { return [...fdoc().querySelectorAll('.yja-ui button')].find(b => b.getAttribute('aria-label') === label); } catch { return null; } };
const boardOpen = () => { try { const b = fdoc().querySelector('.yja-board'); return !!b && !b.hidden; } catch { return false; } };
function scrollRatio() { try { const de = fdoc().documentElement, max = de.scrollHeight - fwin().innerHeight; return max > 0 ? fwin().scrollY / max : 0; } catch { return 0; } }
function setScrollRatio(r) { try { const de = fdoc().documentElement, max = de.scrollHeight - fwin().innerHeight; fwin().scrollTo({ top: Math.round(max * r), behavior: 'instant' }); } catch {} }

/* ---------- 강사: 보내기 ---------- */
let lastSnap = null, lastMap = new Map(), lastOrder = '', lastView = '';
function parseSnap(s) { const o = JSON.parse(s); return { meta: { schema: o.schema, course: o.course, chapter: o.chapter, revision: o.revision }, boards: o.boards, activeBoard: o.activeBoard, strokes: o.strokes }; }
function fullState() {
    const E = engine(); const s = E && E.snapshot(); if (!s) return null;
    const p = parseSnap(s);
    return { t: 'sync', path: framePath(), ...p };
}
function teacherTick() {
    const E = engine(); if (!E || !engineReady) return;
    const s = E.snapshot(); if (!s || s === lastSnap) return;
    lastSnap = s; const p = parseSnap(s), map = new Map(), put = [];
    for (const st of p.strokes) { const j = JSON.stringify(st); map.set(st.id, j); if (lastMap.get(st.id) !== j) put.push(st); }
    const del = [...lastMap.keys()].filter(id => !map.has(id));
    const order = p.strokes.map(x => x.id).join(',');
    const msg = { t: 'diff', path: framePath(), meta: p.meta, boards: p.boards, activeBoard: p.activeBoard, put, del };
    if (order !== lastOrder) msg.order = p.strokes.map(x => x.id);
    lastMap = map; lastOrder = order;
    sendObj('ink', msg);
}
/* 강사가 쓰는 중인 획: 펜을 떼기 전에도 0.08초마다 새 점만 보낸다 */
let penId = null, penSent = 0;
function teacherPen() {
    const E = engine(); if (!E || !engineReady || !E.liveStroke) return;
    const j = E.liveStroke();
    if (!j) { if (penId) { teacherTick(); sendObj('pen', { t: 'end', id: penId }); penId = null; } return; }   // 확정 획을 먼저 보내고 끝 신호
    const st = JSON.parse(j);
    if (st.id !== penId) {
        if (penId) { teacherTick(); sendObj('pen', { t: 'end', id: penId }); }   // 바로 다음 획을 시작해도 앞 획 확정을 먼저 보냄
        penId = st.id; penSent = st.points.length;
        sendObj('pen', { t: 'start', path: framePath(), s: st }); return;
    }
    if (st.tool === 'pen' || st.tool === 'highlight') {
        if (st.points.length > penSent) { sendObj('pen', { t: 'add', id: penId, from: penSent, pts: st.points.slice(penSent), layout: st.layout }); penSent = st.points.length; }
    } else sendObj('pen', { t: 'shape', id: penId, pts: st.points, layout: st.layout });   // 직선·사각형 등은 두 점만 바뀐다
}
function viewState() {
    let w = 0, h = 0, sy = 0; try { w = fwin().innerWidth; h = fwin().innerHeight; sy = Math.round(fwin().scrollY); } catch {}
    return { t: 'view', path: framePath(), y: Math.round(scrollRatio() * 10000) / 10000, sy, w, h, board: boardOpen() };
}
function teacherView(force) {
    if (!engineReady && !force) return;
    const v = viewState(), k = JSON.stringify(v);
    if (k === lastView && !force) return; lastView = k; sendObj('view', v);
}

/* ---------- 수강생: 받기 ---------- */
let follow = true, want = null, ink = null, applyTimer = 0;
function resetInk(meta, path) { ink = { meta, path, boards: null, activeBoard: null, map: new Map(), order: [] }; }
function onInk(m) {
    if (!ink || ink.path !== m.path || ink.meta.chapter !== m.meta.chapter || m.t === 'sync') resetInk(m.meta, m.path);
    ink.meta = m.meta; ink.boards = m.boards; ink.activeBoard = m.activeBoard;
    if (m.t === 'sync') { for (const s of m.strokes) ink.map.set(s.id, s); ink.order = m.strokes.map(s => s.id); }
    else {
        for (const id of m.del || []) ink.map.delete(id);
        for (const s of m.put || []) { if (!ink.map.has(s.id) && !m.order) ink.order.push(s.id); ink.map.set(s.id, s); }
        if (m.order) ink.order = m.order;
        ink.order = ink.order.filter(id => ink.map.has(id));
    }
    scheduleApply();
}
let pen = null, lastApplied = '', engineApplied = null;
const pending = new Map();      // 펜을 뗐지만 확정 획이 아직 안 온 획들 (빠르게 이어 쓸 때 앞 획이 사라지지 않게)
function showPreview() {
    const E = engine(); if (!E || !E.preview) return;
    const list = [...pending.values()]; if (pen) list.push(pen);
    try { E.preview(list); } catch {}
}
function onPen(m) {
    const E = engine(); if (!E || !engineReady || !E.preview) return;
    if (m.t === 'start') { pen = m.path === framePath() ? m.s : null; }
    else if (!pen || pen.id !== m.id) return;
    else if (m.t === 'add') { if (m.from === pen.points.length) pen.points.push(...m.pts); if (m.layout) pen.layout = m.layout; }
    else if (m.t === 'shape') { pen.points = m.pts; if (m.layout) pen.layout = m.layout; }
    else if (m.t === 'end') {
        // 확정 획이 올 때까지(최대 2초) 미리보기를 남겨 깜빡임을 막는다
        const done = pen; pen = null;
        pending.set(done.id, done); setTimeout(() => { if (pending.delete(done.id)) showPreview(); }, 2000);   // 확정 획이 실제로 그려진 뒤 applyInk에서 지운다
        scheduleApply();
    }
    showPreview();
}
function scheduleApply() { clearTimeout(applyTimer); applyTimer = setTimeout(applyInk, 60); }
function applyInk() {
    const E = engine(); if (!E || !engineReady || !ink || !ink.boards) return;
    if (ink.path !== framePath()) return;          // 아직 다른 쪽을 보는 중
    if (E.busy()) { scheduleApply(); return; }
    try {
        const payload = { ...ink.meta, boards: ink.boards, activeBoard: ink.activeBoard, strokes: ink.order.map(id => ink.map.get(id)).filter(Boolean) };
        const key = JSON.stringify(payload);
        if (key === lastApplied && engineApplied === E) return;   // 바뀐 것이 없으면 다시 그리지 않는다
        E.restore(payload); lastApplied = key; engineApplied = E;
        // 확정 획이 그려지면 엔진이 같은 획의 미리보기를 자동으로 건너뛴다. 이후 목록에서만 정리한다.
        let cleared = false;
        for (const id of [...pending.keys()]) if (ink.map.has(id)) { pending.delete(id); cleared = true; }
        if (pen && ink.map.has(pen.id)) { pen = null; cleared = true; }
        if (cleared) showPreview();
        if (dot.dataset.state === 'warn') setStatus('강사 판서를 받는 중', 'on');
    } catch (e) { setStatus('강사 판서를 그리지 못했습니다: ' + (e.message || e), 'warn'); }
}
/* 수강생 화면을 강사 화면과 같은 폭으로 그린 뒤 비율만 맞춰 줄이거나 키운다.
   (같은 폭이어야 교재 배치가 같고, 강사 판서가 정확히 같은 자리에 그려진다) */
let mirrorW = 0, mirrorH = 0;
function fitStage() {
    if (role !== 'student' || !mirrorW) return;
    const aw = stage.clientWidth, ah = stage.clientHeight; if (!aw || !ah) return;
    const k = Math.min(aw / mirrorW, ah / mirrorH);
    frame.style.width = mirrorW + 'px'; frame.style.height = mirrorH + 'px';
    frame.style.transform = 'scale(' + k + ')'; frame.style.transformOrigin = '0 0';
    frame.style.flex = 'none';
}
addEventListener('resize', fitStage);
new ResizeObserver(fitStage).observe(stage);
function applyView() {
    if (!want) return;
    if (want.w && want.h && (want.w !== mirrorW || want.h !== mirrorH)) { mirrorW = want.w; mirrorH = want.h; fitStage(); }
    if (!follow) return;
    if (want.path && want.path !== framePath()) { try { fwin().location.assign(want.path); } catch {} return; }
    if (!engineReady) return;
    const b = button('판서노트'); if (b && boardOpen() !== want.board) b.click();
    if (want.w && want.w === mirrorW) { try { fwin().scrollTo({ top: want.sy, behavior: 'instant' }); } catch {} } else setScrollRatio(want.y);
    scheduleApply();
}
followBtn.onclick = () => { follow = true; followBtn.hidden = true; applyView(); };

/* ---------- iframe 쪽 바뀔 때 ---------- */
let scrollTimer = 0, userScrolled = false;
frame.addEventListener('load', () => {
    injectEngine();
    try {
        fwin().addEventListener('scroll', () => {
            if (role === 'teacher') { clearTimeout(scrollTimer); scrollTimer = setTimeout(() => teacherView(), 120); }
            else if (!userScrolled) {} // 프로그램 스크롤은 무시
        }, { passive: true });
        if (role === 'student') ['wheel', 'touchmove', 'keydown'].forEach(ev => fwin().addEventListener(ev, () => { if (follow) { follow = false; followBtn.hidden = false; } }, { passive: true }));
    } catch {}
});
function onEngine() {
    if (role === 'teacher') { lastSnap = null; lastMap = new Map(); lastOrder = ''; teacherView(true); sendObj('ink', fullState() || { t: 'noop' }); }
    else {
        const E = engine(); const b = button('읽기'); if (b) b.click();   // 수강생은 읽기(보기) 모드
        applyView(); scheduleApply();
        if (!ink || ink.path !== framePath()) sendObj('ctl', { t: 'hello' });
    }
}

/* ---------- 연결 ---------- */
async function connect() {
    setStatus('입장 확인 중');
    let info;
    try {
        const r = await fetch(ajax + '?action=yj_live_token&course=' + encodeURIComponent(course), { credentials: 'same-origin', cache: 'no-store' });
        info = await r.json(); if (!r.ok) throw Error(info.error || ('HTTP ' + r.status));
    } catch (e) { setStatus('입장할 수 없습니다: ' + (e.message || e), 'err'); return; }
    role = info.role; myName = info.name;
    who.textContent = (role === 'teacher' ? '강사 · ' : '수강생 · ') + myName;
    app.dataset.role = role;
    room = new LK.Room({ adaptiveStream: true, dynacast: true });
    room.on(LK.RoomEvent.DataReceived, (payload, participant, kind, topic) => {
        let m; try { m = receive(payload, participant?.identity || '?'); } catch { return; } if (!m) return;
        const fromTeacher = (() => { try { return JSON.parse(participant?.metadata || '{}').role === 'teacher'; } catch { return false; } })();
        if (topic === 'chat') { addChat(participant?.name || participant?.identity || '?', String(m.text || '').slice(0, 500), false, false); return; }
        if (role === 'teacher') {
            if (topic === 'ctl' && m.t === 'hello' && participant) { const f = fullState(); if (f) sendObj('ink', f, [participant.identity]); sendObj('view', viewState(), [participant.identity]); }
            return;
        }
        if (!fromTeacher) return;               // 수강생 화면은 강사 데이터만 따른다
        if (topic === 'view') { want = m; applyView(); }
        else if (topic === 'pen') onPen(m);
        else if (topic === 'ink') onInk(m);
    });
    const count = () => { people.textContent = '접속 ' + (room.remoteParticipants.size + 1) + '명'; };
    room.on(LK.RoomEvent.ParticipantConnected, p => { count(); addChat('', (p.name || p.identity) + ' 님 입장', false, true); });
    room.on(LK.RoomEvent.ParticipantDisconnected, p => { count(); addChat('', (p.name || p.identity) + ' 님 퇴장', false, true); });
    room.on(LK.RoomEvent.Disconnected, () => setStatus('연결 끊김 · 새로고침하세요', 'err'));
    room.on(LK.RoomEvent.Reconnecting, () => setStatus('다시 연결 중', 'warn'));
    room.on(LK.RoomEvent.Reconnected, () => { setStatus(role === 'teacher' ? '수업 중 (판서 송출)' : '강사 판서를 받는 중', 'on'); if (role === 'student') sendObj('ctl', { t: 'hello' }); });
    try { await room.connect(info.url, info.token); }
    catch (e) { setStatus('실시간 서버에 연결하지 못했습니다: ' + (e.message || e), 'err'); return; }
    count();
    setStatus(role === 'teacher' ? '수업 중 (판서 송출)' : '강사 판서를 받는 중', 'on');
    if (role === 'teacher') {
        setInterval(teacherTick, 250); setInterval(() => teacherView(), 1000); setInterval(teacherPen, 80);
        setInterval(() => teacherView(true), 5000);        // 늦게 들어온 수강생도 따라오도록 5초마다 현재 화면 알림
        if (engineReady) onEngine();
    } else {
        // 강사 화면을 받을 때까지 2초마다 다시 요청 (최대 30초)
        let tries = 0; const ask = setInterval(() => { if (want || ++tries > 15) { clearInterval(ask); return; } sendObj('ctl', { t: 'hello' }); }, 2000);
        sendObj('ctl', { t: 'hello' });
    }
}
form.addEventListener('submit', e => {
    e.preventDefault(); const text = input.value.trim(); if (!text || !room) return;
    sendObj('chat', { text: text.slice(0, 500) }); addChat(myName, text.slice(0, 500), true, false); input.value = '';
});
connect();
})();
