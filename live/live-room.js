/* 판서 Live 수업 화면 — 나스의 /live/?course=… 페이지가 불러온다.
 * 강사: 교재 화면(iframe)에 판서 Live 엔진을 붙이고, 판서·쪽·스크롤·판서노트 상태를 실시간으로 보낸다.
 * 수강생: 강사가 보는 쪽으로 따라가고, 강사 판서를 그대로 그린다(보기 전용). 채팅은 모두 가능.
 * 통신: LiveKit 데이터 통로(신뢰 전송) + 음성(강사 마이크, 강사가 허락한 수강생 마이크).
 * 화면 공유: 강사가 '화면 공유'를 누르면 고른 화면(창·탭·전체)을 초당 10장으로 보낸다. 수강생 화면은 교재 위에
 *         강사 화면을 덮어 보여 주고, 공유가 끝나면 교재·판서로 돌아간다. 정지 화면이 목적이라 해상도를 지킨다.
 *         '이 화면에 판서'를 누르면 지금 공유 화면 한 장을 새 판서노트에 붙이고, 수강생 화면도 그 판서노트로 넘긴다.
 * 카메라: 강사가 '카메라'를 누르면 카메라(노트북 카메라·실물화상기)를 초당 10장, 1280×720으로 보낸다. 수강생 화면
 *         오른쪽 아래에 작은 창으로 뜨고, 강사가 '크게'를 누르면 교재 자리를 덮어 크게 보인다(수강생도 바꿔 볼 수 있음).
 * 발언권: 수강생 열쇠에는 음성 송출 권한이 없다. 강사가 '발언 허락'을 누르면 LiveKit 서버가 그 수강생에게만
 *         마이크 권한을 주고, '회수'하면 서버가 마이크를 강제로 끊는다(수강생 화면을 고쳐도 우회 불가).
 */
(() => {
'use strict';
const LK = window.LivekitClient;
const app = document.getElementById('yjl-app');
if (!app || !LK) { document.body.textContent = '실시간 수업 화면을 불러오지 못했습니다.'; return; }
const course = app.dataset.course, ajax = app.dataset.ajax, startUrl = app.dataset.start, engineUrl = app.dataset.engine, nonce = app.dataset.nonce || '';
/* 칠판강의: 강좌 없이 판서노트만 쓰는 수업(나스 /live/?course=board). 교재 자리에는 빈 쪽이 오고, 판서노트가 늘 열려 칠판이 된다 */
const isBoard = app.dataset.board === '1', leaveUrl = app.dataset.leave || startUrl;
const boardOf = path => { const m = /[?&]s=(\d+)/.exec(path || ''); return m ? m[1] : ''; };
const isTeacherPage = app.dataset.teacher === '1';
/* 한 계정(예: ondevice26)을 여러 명이 같이 쓰므로 기기마다 번호를 두고, 수강생은 이름을 한 번 적는다 */
const store = { get: k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let device = store.get('yjl-dev');
if (!/^[a-z0-9]{6,16}$/.test(device)) { device = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join(''); store.set('yjl-dev', device); }
let nick = store.get('yjl-nick').slice(0, 20);
const CHUNK = 4000;            // 글자 단위 조각 (한 메시지 약 12KB 이하)
const enc = new TextEncoder(), dec = new TextDecoder();

/* ---------- 화면 ---------- */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const bar = el('header', 'yjl-bar');
const title = el('strong', 'yjl-title', isBoard ? '칠판강의' : '판서 Live');
const dot = el('span', 'yjl-dot'); dot.dataset.state = 'off';
const status = el('span', 'yjl-status', '연결 준비 중');
const who = el('span', 'yjl-who', '');
const people = el('span', 'yjl-people', '');
const followBtn = el('button', 'yjl-btn', '강사 화면 따라가기'); followBtn.type = 'button'; followBtn.hidden = true;
const chatBtn = el('button', 'yjl-btn', '채팅'); chatBtn.type = 'button'; chatBtn.setAttribute('aria-pressed', 'true');
const leaveA = el('a', 'yjl-btn yjl-leave', '나가기'); leaveA.href = leaveUrl;
bar.append(title, dot, status, who, people, followBtn, chatBtn, leaveA);
/* 음성·관리 화면 모양 (나스 플러그인을 고치지 않도록 여기서 넣는다) */
const css = el('style'); css.textContent = `
.yjl-mic[aria-pressed=true]{background:#e5484d;border-color:#e5484d;color:#fff}
.yjl-end{border-color:#e5484d;color:#ffb4b6}.yjl-end:hover{background:#e5484d;color:#fff}
.yjl-over{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(20,22,26,.86);color:#f2f3f5;font-size:18px;text-align:center;padding:20px}
.yjl-gate{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:rgba(20,22,26,.9);padding:16px}
.yjl-gate form{background:#2a2d33;border:1px solid #3b3f47;border-radius:10px;padding:20px;display:flex;flex-direction:column;gap:10px;width:min(360px,100%)}
.yjl-gate h2{margin:0;font-size:17px}.yjl-gate p{margin:0;color:#c6c8ce;font-size:13px}
.yjl-gate input{font:inherit;font-size:16px;padding:9px 10px;border-radius:6px;border:1px solid #51545b;background:#1f2126;color:#f2f3f5}
.yjl-gate .yjl-btn{padding:9px;font-size:15px;background:#2f6fb2;border-color:#2f6fb2}
.yjl-attn{background:#f2c14e;border-color:#f2c14e;color:#2a2000}.yjl-attn:hover{background:#ffd56b}
.yjl-meter{width:64px;height:8px;background:#383b42;border-radius:4px;overflow:hidden}.yjl-meter i{display:block;height:100%;width:0;background:#3ccf7a;transition:width .08s}
.yjl-meter[data-hot] i{background:#e5484d}
.yjl-side{width:300px;display:flex;flex-direction:column;border-left:1px solid #3b3f47;background:#24262b;min-height:0}.yjl-side[hidden]{display:none}
.yjl-side .yjl-chat{width:auto;flex:1;min-height:0;border-left:0}
.yjl-admin{display:flex;flex-direction:column;flex:none;max-height:42%;min-height:0;border-bottom:1px solid #3b3f47}.yjl-admin[hidden]{display:none}
.yjl-admin-head{display:flex;align-items:center;gap:6px;padding:6px 10px;border-bottom:1px solid #3b3f47}.yjl-admin-head b{margin-right:auto}
.yjl-admin-head .yjl-btn,.yjl-row .yjl-btn{padding:2px 7px;font-size:12px;white-space:nowrap}.yjl-admin-head b{white-space:nowrap}
.yjl-hand{font:inherit;font-size:11px;padding:0 6px;border-radius:9px;border:0;background:#f2c14e;color:#2a2000;cursor:pointer;white-space:nowrap}.yjl-hand:hover{background:#ffd56b}
.yjl-list{overflow:auto;padding:5px 8px;display:flex;flex-direction:column;gap:4px;min-height:0}
.yjl-row{background:#30333a;border-radius:6px;padding:4px 8px;display:flex;align-items:center;gap:5px;flex-wrap:wrap}.yjl-row[data-speaking]{box-shadow:inset 3px 0 #3ccf7a}
.yjl-row>b{flex:1 1 70px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}
.yjl-badge{font-size:11px;padding:0 6px;border-radius:9px;background:#383b42;color:#c6c8ce;white-space:nowrap}
.yjl-badge[data-k=listen]{background:#2f6b4a;color:#e6fff0}.yjl-badge[data-k=hand]{background:#f2c14e;color:#2a2000}.yjl-badge[data-k=talk]{background:#a9d3ff;color:#10273f}
.yjl-empty{color:#9a9ca3;font-size:12px;padding:4px 2px}
.yjl-share[aria-pressed=true]{background:#2f6fb2;border-color:#2f6fb2;color:#fff}
.yjl-screen{position:absolute;inset:0;z-index:3;display:flex;align-items:center;justify-content:center;background:#111317}.yjl-screen[hidden]{display:none}
.yjl-screen video{width:100%;height:100%;object-fit:contain;background:#111317}
.yjl-cam{position:absolute;right:14px;bottom:14px;width:288px;aspect-ratio:16/9;z-index:6;background:#111317;border:2px solid #8a3d1f;border-radius:10px;overflow:hidden;box-shadow:0 6px 20px rgba(0,0,0,.35);touch-action:none;cursor:grab}
.yjl-cam[hidden]{display:none}
.yjl-cam-rs{position:absolute;right:0;bottom:0;width:22px;height:22px;cursor:nwse-resize;touch-action:none;background:linear-gradient(135deg,transparent 50%,rgba(255,255,255,.75) 50%,rgba(255,255,255,.75) 58%,transparent 58%,transparent 70%,rgba(255,255,255,.75) 70%,rgba(255,255,255,.75) 78%,transparent 78%)}
.yjl-cam[data-big=true] .yjl-cam-rs,.yjl-cam[data-big=true] .yjl-cam-pct{display:none}
.yjl-cam-pct{font:inherit;font-size:11px;padding:1px 2px;border-radius:6px;border:1px solid rgba(255,255,255,.35);background:rgba(20,22,26,.55);color:#fff;max-width:64px}
.yjl-cam[data-narrow=true] .yjl-cam-bar b{display:none}
.yjl-cam[data-big=true]{inset:0;width:auto;height:auto;aspect-ratio:auto;border-radius:0;border:0;box-shadow:none;cursor:default}
.yjl-cam video{width:100%;height:100%;object-fit:contain;display:block;background:#111317}
.yjl-cam-bar{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:4px;padding:4px 6px;background:linear-gradient(rgba(20,22,26,.75),rgba(20,22,26,0));color:#f1ece4;font-size:12px}
.yjl-cam-bar b{flex:1;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.yjl-cam-bar button{font:inherit;font-size:11px;padding:2px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.35);background:rgba(20,22,26,.55);color:#fff;cursor:pointer}
.yjl-cam-bar button:hover{background:#8a3d1f;border-color:#8a3d1f}
.yjl-focus{display:flex;align-items:center;gap:4px}.yjl-focus[hidden]{display:none}
.yjl-focus input[type=range]{width:110px;accent-color:#e0a07a}.yjl-focus input[hidden]{display:none}
.yjl-cam-bar button[aria-pressed=true]{background:#8a3d1f;border-color:#8a3d1f}
.yjl-cam-sel{max-width:200px;font-size:12px;padding:3px 4px;border-radius:6px;border:1px solid #d8ccb8;background:#fffdf9;color:#2a1f14}
.yjl-cam-sel[hidden]{display:none}
.yjl-camb[aria-pressed=true]{background:#8a3d1f;border-color:#8a3d1f;color:#fff}
.yjl-screen-tag{position:absolute;left:10px;top:8px;font-size:12px;color:#d5d7de;background:rgba(20,22,26,.75);border-radius:4px;padding:2px 8px;pointer-events:none}
.yjl-head{display:flex;align-items:baseline;gap:6px;min-width:0}.yjl-msg .yjl-head b{display:inline;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.yjl-msg .yjl-head b.yjl-t{color:#ffd8b0}
.yjl-head time{font-size:11px;color:#8d9098;flex:none}.yjl-del{margin-left:auto;font:inherit;font-size:12px;line-height:1;background:none;border:0;color:#8d9098;cursor:pointer;padding:0 2px}.yjl-del:hover,.yjl-del:focus-visible{color:#ff8a8f}
.yjl-text{display:block;white-space:pre-wrap}
.yjl-img{display:block;margin-top:5px}.yjl-img img{display:block;max-width:100%;max-height:220px;border-radius:6px;background:#1f2126}
.yjl-file{display:flex;align-items:center;gap:6px;margin-top:5px;padding:6px 8px;border-radius:6px;background:#24262b;border:1px solid #444851;color:#e6e7ea;text-decoration:none;font-size:13px}
.yjl-file:hover,.yjl-file:focus-visible{border-color:#8ab4ff}.yjl-file-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.yjl-file small{color:#9a9ca3;flex:none}
.yjl-attach{padding:5px 9px;font-size:15px;line-height:1}
.yjl-chat.yjl-drop{outline:2px dashed #8ab4ff;outline-offset:-4px}
/* 교재 맨 위 도서관 사진의 책 색(가죽 갈색·적갈색·크림)으로 맞춤 */
html,body{background:#f4efe6!important;color:#2a1f14!important}
.yjl-bar{background:#fffdf9;border-bottom:1px solid #e6dccb;color:#2a1f14}
.yjl-title{color:#75371e;font-weight:700}.yjl-status{color:#5a4a3a}.yjl-who,.yjl-people{color:#7a6a58}
.yjl-btn{color:#2a1f14;background:#fffdf9;border:1px solid #d8ccb8}.yjl-btn:hover{background:#f7ead3;border-color:#c9a77f}
.yjl-btn[aria-pressed=true]{background:#8a3d1f;border-color:#8a3d1f;color:#fff}
.yjl-btn:focus-visible,.yjl-form input:focus-visible{outline:2px solid #be6742;outline-offset:1px}
.yjl-stage{background:#f4efe6}
.yjl-side{background:#fffdf9;border-left:1px solid #e6dccb}.yjl-chat{background:#fffdf9;border-left:0}
.yjl-chat-head,.yjl-admin-head{color:#2a1f14;border-bottom:1px solid #e6dccb;background:#f7efe2}
.yjl-admin{border-bottom:1px solid #e6dccb}
.yjl-msg{background:#f8f4ee;color:#2a1f14;border:1px solid #ebe2d4}.yjl-msg b,.yjl-msg .yjl-head b{color:#6b4a2b}.yjl-msg .yjl-head b.yjl-t{color:#9b2f1c}
.yjl-mine{background:#f7ead3;border-color:#ead6b4}
.yjl-sys{background:none;border:0;color:#7a6a58}
.yjl-head time{color:#9a8b78}.yjl-del{color:#a89884}.yjl-del:hover,.yjl-del:focus-visible{color:#b3261e}
.yjl-file{background:#fffdf9;border:1px solid #e6dccb;color:#2a1f14}.yjl-file:hover,.yjl-file:focus-visible{border-color:#be6742}.yjl-file small{color:#7a6a58}
.yjl-img img{background:#f4efe6;border:1px solid #ebe2d4}
.yjl-form{border-top:1px solid #e6dccb;background:#f7efe2}
.yjl-form input{background:#fffdf9;color:#2a1f14;border:1px solid #d8ccb8}.yjl-form input::placeholder{color:#9a8b78}
.yjl-send{background:#8a3d1f;border-color:#8a3d1f;color:#fff}.yjl-send:hover{background:#6f2f17;border-color:#6f2f17}
.yjl-chat.yjl-drop{outline-color:#be6742}
.yjl-row{background:#f8f4ee;border:1px solid #ebe2d4;color:#2a1f14}.yjl-empty{color:#7a6a58}
.yjl-badge{background:#efe7da;color:#5a4a3a}.yjl-badge[data-k=listen]{background:#e3efe0;color:#2f5f35}.yjl-badge[data-k=talk]{background:#f7ead3;color:#75371e}
.yjl-meter{background:#ebe2d4}
.yjl-end{border-color:#e0a99a;color:#b3261e}.yjl-end:hover{background:#b3261e;color:#fff}
.yjl-share[aria-pressed=true]{background:#8a3d1f;border-color:#8a3d1f;color:#fff}
@media(max-width:760px){.yjl-side{border-top:1px solid #e6dccb!important}}
@media(max-width:760px){.yjl-side{width:auto;height:45%;border-left:0;border-top:1px solid #3b3f47}.yjl-side .yjl-chat{height:auto;border-top:0}}`;
document.head.append(css);
const mk = (text, cls) => { const b = el('button', 'yjl-btn' + (cls ? ' ' + cls : ''), text); b.type = 'button'; return b; };
// 강사용
const micBtn = mk('마이크 꺼짐', 'yjl-mic'); micBtn.setAttribute('aria-pressed', 'false'); micBtn.hidden = true;
const meter = el('span', 'yjl-meter'); meter.append(el('i')); meter.hidden = true; meter.setAttribute('aria-hidden', 'true');
const adminBtn = mk('참여자 관리'); adminBtn.setAttribute('aria-pressed', 'true'); adminBtn.hidden = true;
const attA = el('a', 'yjl-btn', '출석 기록'); attA.hidden = true; attA.title = '이 강좌의 수업별 입장·퇴장 기록을 엑셀(CSV)로 내려받습니다';
const endBtn = mk('수업 종료', 'yjl-end'); endBtn.hidden = true;
const shareBtn = mk('화면 공유', 'yjl-share'); shareBtn.setAttribute('aria-pressed', 'false'); shareBtn.hidden = true;
shareBtn.title = '내 화면(창·탭·화면 전체)을 수강생에게 보여 줍니다. 멈추면 수강생 화면이 교재로 돌아갑니다';
const snapBtn = mk('이 화면에 판서', 'yjl-attn'); snapBtn.hidden = true;
snapBtn.title = '지금 공유 중인 화면 한 장을 새 판서노트에 붙입니다. 수강생 화면도 그 판서노트로 넘어갑니다';
const showBtn = mk('공유 화면 다시 보이기'); showBtn.hidden = true;
showBtn.title = '수강생 화면을 다시 공유 화면으로 바꿉니다';
const camBtn = mk('카메라', 'yjl-camb'); camBtn.setAttribute('aria-pressed', 'false'); camBtn.hidden = true;
camBtn.title = '카메라(노트북 카메라·실물화상기)를 수강생에게 보여 줍니다. 초당 10장으로 보냅니다';
const camSel = el('select', 'yjl-cam-sel'); camSel.hidden = true; camSel.setAttribute('aria-label', '카메라 고르기'); camSel.title = '보낼 카메라를 고릅니다';
// 수강생용
const camViewBtn = mk('카메라 보기'); camViewBtn.hidden = true; camViewBtn.title = '숨긴 강사 카메라 창을 다시 보입니다';
const listenBtn = mk('소리 듣기', 'yjl-attn'); listenBtn.setAttribute('aria-pressed', 'false'); listenBtn.hidden = true;
const handBtn = mk('손들기'); handBtn.setAttribute('aria-pressed', 'false'); handBtn.hidden = true;
const smicBtn = mk('내 마이크 켜기', ''); smicBtn.setAttribute('aria-pressed', 'false'); smicBtn.hidden = true;
const viewBtn = mk('교재 보기'); viewBtn.hidden = true; viewBtn.title = '강사 화면과 교재를 바꿔 봅니다';
bar.insertBefore(micBtn, followBtn); bar.insertBefore(meter, followBtn); bar.insertBefore(shareBtn, followBtn); bar.insertBefore(camBtn, followBtn); bar.insertBefore(camSel, followBtn); bar.insertBefore(snapBtn, followBtn); bar.insertBefore(showBtn, followBtn); bar.insertBefore(adminBtn, followBtn);
/* 칠판강의(강사): 지난 칠판 불러오기 — 수업마다 저절로 저장된 칠판을 '날짜_번호'(예: 2026-12-11_1)로 골라 다시 연다 */
const boardSel = el('select', 'yjl-cam-sel'); boardSel.hidden = true; boardSel.setAttribute('aria-label', '지난 칠판 불러오기');
boardSel.title = '지난 칠판강의 판서를 불러옵니다(수강생 화면도 같이 바뀜)';
bar.insertBefore(attA, followBtn); bar.insertBefore(boardSel, followBtn); bar.insertBefore(endBtn, followBtn);
bar.insertBefore(listenBtn, followBtn); bar.insertBefore(handBtn, followBtn); bar.insertBefore(smicBtn, followBtn); bar.insertBefore(viewBtn, followBtn); bar.insertBefore(camViewBtn, followBtn);
const audioBox = el('div'); audioBox.hidden = true;
const admin = el('aside', 'yjl-admin'); admin.setAttribute('aria-label', '참여자 관리'); admin.hidden = true;
const allMuteBtn = mk('소리 끄기'), allRevokeBtn = mk('발언 회수'), allHandBtn = mk('손 내림');
allMuteBtn.title = '모든 수강생 기기의 소리를 끕니다(하울링 방지)'; allRevokeBtn.title = '모든 수강생의 발언권을 회수합니다'; allHandBtn.title = '든 손을 모두 내립니다';
const adminHead = el('div', 'yjl-admin-head'); const adminCount = el('b', '', '참여자'); adminHead.append(adminCount, allMuteBtn, allRevokeBtn, allHandBtn);
adminHead.title = '하울링(삐- 소리)이 나면 강사 근처에서 스피커로 듣는 기기의 "소리 끄기"를 누르세요. 같은 소리가 계속 울리면 강사 마이크가 저절로 꺼집니다.';
const list = el('div', 'yjl-list');
admin.append(adminHead, list);
const main = el('div', 'yjl-main');
const stage = el('div', 'yjl-stage');
const frame = el('iframe', 'yjl-frame'); frame.title = isBoard ? '칠판' : '교재'; frame.src = startUrl; stage.append(frame);
const screenBox = el('div', 'yjl-screen'); screenBox.hidden = true; screenBox.setAttribute('aria-label', '강사 화면');
screenBox.append(el('span', 'yjl-screen-tag', '강사 화면 · 두 번 누르면 전체 화면'));
stage.style.position = 'relative'; stage.append(screenBox);
const camBox = el('div', 'yjl-cam'); camBox.hidden = true; camBox.dataset.big = 'false'; camBox.setAttribute('aria-label', '카메라');
const camBar = el('div', 'yjl-cam-bar'); const camTag = el('b', '', '카메라');
const camBigBtn = mk('크게'); camBigBtn.className = ''; const camHideBtn = mk('숨기기'); camHideBtn.className = '';
/* 초점(강사만, 카메라가 초점 조정을 지원할 때만 보임): '자동' 단추를 끄면 막대로 직접 맞춘다 */
const focusBox = el('span', 'yjl-focus'); focusBox.hidden = true;
const focusAuto = mk('초점 자동'); focusAuto.className = ''; focusAuto.setAttribute('aria-pressed', 'true');
focusAuto.title = '누르면 직접 초점(막대로 가까이·멀리)으로 바뀝니다';
const focusRange = el('input'); focusRange.type = 'range'; focusRange.hidden = true; focusRange.setAttribute('aria-label', '초점 거리');
focusRange.title = '왼쪽 = 가까이, 오른쪽 = 멀리';
focusBox.append(focusAuto, focusRange);
/* 작은 창 크기: 교재 화면 폭의 몇 %인지 고르거나(목록), 오른쪽 아래 모서리를 끌어 마음대로 */
const CAM_PCTS = [15, 20, 30, 40, 50, 70];
const camPctSel = el('select', 'yjl-cam-pct'); camPctSel.setAttribute('aria-label', '카메라 창 크기'); camPctSel.title = '작은 창 크기(교재 화면 폭의 %)';
const camRs = el('div', 'yjl-cam-rs'); camRs.title = '끌어서 크기 바꾸기'; camRs.setAttribute('aria-hidden', 'true');
camBar.append(camTag, focusBox, camPctSel, camBigBtn, camHideBtn); camBox.append(camBar, camRs); stage.append(camBox);
const chat = el('aside', 'yjl-chat'); chat.setAttribute('aria-label', '채팅');
const log = el('div', 'yjl-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-live', 'polite');
const form = el('form', 'yjl-form');
const input = el('input'); input.type = 'text'; input.maxLength = 500; input.placeholder = '메시지 입력 후 Enter'; input.setAttribute('aria-label', '채팅 메시지');
const send = el('button', 'yjl-btn yjl-send', '보내기'); send.type = 'submit';
const attach = el('button', 'yjl-btn yjl-attach', '📎'); attach.type = 'button'; attach.title = '파일·그림 올리기 (채팅 칸에 끌어 놓거나 Ctrl+V로 그림 붙여넣기도 됨)'; attach.setAttribute('aria-label', '파일 올리기');
const picker = el('input'); picker.type = 'file'; picker.multiple = true; picker.hidden = true;
form.append(attach, input, send, picker); chat.append(el('div', 'yjl-chat-head', '채팅'), log, form);
const side = el('div', 'yjl-side'); side.append(admin, chat);
main.append(stage, side); app.append(bar, main, audioBox);
const sideFit = () => { side.hidden = admin.hidden && chat.hidden; admin.style.maxHeight = chat.hidden ? 'none' : ''; if (typeof dockCheck === 'function' && dockPanel) dockCheck(); };
adminBtn.onclick = () => { const on = admin.hidden; admin.hidden = !on; adminBtn.setAttribute('aria-pressed', String(on)); sideFit(); };
chatBtn.onclick = () => { const on = chat.hidden; chat.hidden = !on; chatBtn.setAttribute('aria-pressed', String(on)); sideFit(); };
const setStatus = (t, state) => { status.textContent = t; if (state) dot.dataset.state = state; };
function addChat(name, text, mine, system) {
    const row = el('div', 'yjl-msg' + (mine ? ' yjl-mine' : '') + (system ? ' yjl-sys' : ''));
    if (!system) row.append(el('b', '', name));
    row.append(el('span', '', text));   // textContent 로만 넣어 HTML 로 해석하지 않는다
    log.append(row); log.scrollTop = log.scrollHeight;
    while (log.children.length > 300) log.firstChild.remove();
}


/* ---------- 채팅 기록·파일 (나스 저장) ----------
 * 글·파일은 먼저 나스에 저장하고, 다른 사람에게는 '새 대화 있음(번호)'만 보낸다. 받은 사람은 나스에서 가져와 그린다
 * (이름·파일 주소를 다른 사람이 꾸밀 수 없음). 늦게 들어와도 최근 대화가 보인다. 강사는 메시지를 지울 수 있다. */
const msgRows = new Map(); let lastId = 0, chatMax = 20971520, chatTypes = null, pulling = false, pullAgain = false, historyShown = false;
const fmtSize = n => n < 1024 ? n + 'B' : n < 1048576 ? Math.round(n / 1024) + 'KB' : (n / 1048576).toFixed(1) + 'MB';
const fmtTime = t => new Date(t * 1000).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
const nearBottom = () => log.scrollHeight - log.scrollTop - log.clientHeight < 60;
function chatQuery(extra) { return new URLSearchParams({ course, _wpnonce: nonce, dev: device, nick, ...extra }); }
async function chatPost(action, extra) {
    const r = await fetch(ajax, { method: 'POST', credentials: 'same-origin', body: chatQuery({ action, ...extra }) });
    let j = null; try { j = await r.json(); } catch {} if (!r.ok || !j) throw Error(j?.error || ('HTTP ' + r.status)); return j;
}
function renderMsg(m) {
    if (!m || !Number.isInteger(m.id) || msgRows.has(m.id)) return;
    lastId = Math.max(lastId, m.id);
    const stick = nearBottom(), row = el('div', 'yjl-msg' + (m.name === myName ? ' yjl-mine' : '')), head = el('div', 'yjl-head'), b = el('b', '', m.name);
    if (m.role === 'teacher') b.classList.add('yjl-t');
    head.append(b, el('time', '', fmtTime(m.at)));
    if (role === 'teacher') { const x = el('button', 'yjl-del', '✕'); x.type = 'button'; x.title = '이 메시지 지우기'; x.setAttribute('aria-label', '메시지 지우기'); x.onclick = () => deleteMsg(m.id); head.append(x); }
    row.append(head);
    if (m.text) row.append(el('span', 'yjl-text', m.text));
    const f = m.file;
    if (f && typeof f.url === 'string' && f.url.startsWith(ajax + '?action=yj_chat_file&')) {
        if (f.image) { const a = el('a', 'yjl-img'); a.href = f.url; a.target = '_blank'; a.rel = 'noopener'; a.title = f.name + ' · 누르면 크게'; const img = el('img'); img.loading = 'lazy'; img.alt = f.name; img.src = f.url; img.onload = () => { if (stick) log.scrollTop = log.scrollHeight; }; a.append(img); row.append(a); }
        else { const a = el('a', 'yjl-file'); a.href = f.url; a.download = f.name; a.rel = 'noopener'; a.append(el('span', '', '📄'), el('span', 'yjl-file-name', f.name), el('small', '', fmtSize(f.size))); row.append(a); }
    }
    msgRows.set(m.id, row); log.append(row);
    while (log.children.length > 300) { const first = log.firstChild; if (first.dataset?.id) msgRows.delete(+first.dataset.id); first.remove(); }
    row.dataset.id = m.id;
    if (stick || m.name === myName) log.scrollTop = log.scrollHeight;
}
function removeMsg(id) { const r = msgRows.get(id); if (r) { r.remove(); msgRows.delete(id); } }
async function pullChat() {
    if (!nonce) return; if (pulling) { pullAgain = true; return; } pulling = true;
    try {
        const r = await fetch(ajax + '?' + chatQuery({ action: 'yj_chat_history', ...(lastId ? { after: lastId } : {}) }), { credentials: 'same-origin', cache: 'no-store' });
        const j = await r.json(); if (!r.ok) throw Error(j.error || ('HTTP ' + r.status));
        if (j.max) chatMax = j.max; if (Array.isArray(j.types)) chatTypes = j.types;
        if (j.days) { const h = chat.querySelector('.yjl-chat-head'); h.textContent = '채팅 · ' + j.days + '일 보관'; h.title = '대화와 올린 파일은 ' + j.days + '일이 지나면 나스에서 자동으로 지워집니다'; }
        if (!historyShown) { historyShown = true; if (j.msgs.length) addChat('', '— 이전 대화 —', false, true); }
        j.msgs.forEach(renderMsg);
    } catch (e) { console.warn('chat history', e); }
    finally { pulling = false; if (pullAgain) { pullAgain = false; pullChat(); } }
}
async function deleteMsg(id) {
    if (!confirm('이 메시지를 지울까요? 모든 사람 화면과 나스 기록에서 지워집니다.')) return;
    try { await chatPost('yj_chat_delete', { id }); removeMsg(id); sendObj('chat-del', { id }); }
    catch (e) { addChat('', '지우지 못했습니다: ' + (e.message || e), false, true); }
}
function uploadFile(file) {
    if (!room) return;
    const ext = (file.name.includes('.') ? file.name.split('.').pop() : '').toLowerCase();
    if (chatTypes && !chatTypes.includes(ext)) { addChat('', '이 형식은 올릴 수 없습니다: ' + file.name + ' (그림·PDF·글·코드 파일만 가능)', false, true); return; }
    if (file.size > chatMax) { addChat('', '파일은 ' + Math.round(chatMax / 1048576) + 'MB까지 올릴 수 있습니다: ' + file.name, false, true); return; }
    const note = el('div', 'yjl-msg yjl-sys', '올리는 중 · ' + file.name + ' 0%'); log.append(note); log.scrollTop = log.scrollHeight;
    const fd = new FormData(); for (const [k, v] of chatQuery({ action: 'yj_chat_upload' })) fd.append(k, v); fd.append('file', file, file.name);
    const x = new XMLHttpRequest(); x.open('POST', ajax); x.withCredentials = true;
    x.upload.onprogress = e => { if (e.lengthComputable) note.textContent = '올리는 중 · ' + file.name + ' ' + Math.round(e.loaded / e.total * 100) + '%'; };
    x.onload = () => { note.remove(); let j = null; try { j = JSON.parse(x.responseText); } catch {}
        if (x.status === 200 && j?.msg) { renderMsg(j.msg); sendObj('chat', { sync: j.msg.id, text: '(파일) ' + j.msg.file.name }); }
        else addChat('', '올리지 못했습니다: ' + (j?.error || ('HTTP ' + x.status)) + ' · ' + file.name, false, true); };
    x.onerror = () => { note.remove(); addChat('', '올리지 못했습니다(연결 오류): ' + file.name, false, true); };
    x.send(fd);
}
attach.onclick = () => picker.click();
picker.onchange = () => { [...picker.files].slice(0, 10).forEach(uploadFile); picker.value = ''; };
input.addEventListener('paste', e => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); files.slice(0, 10).forEach(uploadFile); } });
chat.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); chat.classList.add('yjl-drop'); } });
chat.addEventListener('dragleave', e => { if (!chat.contains(e.relatedTarget)) chat.classList.remove('yjl-drop'); });
chat.addEventListener('drop', e => { chat.classList.remove('yjl-drop'); const files = [...(e.dataTransfer?.files || [])]; if (files.length) { e.preventDefault(); files.slice(0, 10).forEach(uploadFile); } });

/* ---------- 큰 메시지 나눠 보내기 ---------- */
let room = null, role = 'student', myName = '';
async function sendObj(topic, obj, to, lossy) {
    if (!room || room.state !== 'connected') return;
    const s = JSON.stringify(obj);
    const opts = { reliable: !lossy, topic, ...(to ? { destinationIdentities: to } : {}) };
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
    if (isBoard) {   // 칠판강의: 판서노트를 닫는 단추·교재 관련 단추를 감춘다(돌아갈 교재가 없음)
        const st = d.createElement('style');
        const U = 'html body .yja-ui.yja-ui.yja-ui.yja-ui.yja-ui';   // 도구함 자체 규칙보다 강하게
        st.textContent = '.yja-board-back,' + U + ' .yja-board-top,' + U + ' button[aria-label="판서노트"],' + U + ' button[aria-label="부분판서"]{display:none!important}';
        d.head.append(st);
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
function parseSnap(s) { const o = JSON.parse(s); return { meta: { schema: o.schema, course: o.course, chapter: o.chapter, revision: o.revision }, boards: o.boards, activeBoard: o.activeBoard, gaps: Array.isArray(o.gaps) ? o.gaps : [], strokes: o.strokes }; }   // gaps: 부분판서 빈칸(v60)
function fullState() {
    const E = engine(); const s = E && E.snapshot(); if (!s) return null;
    const p = parseSnap(s);
    return { t: 'sync', path: framePath(), ...p };
}
let lastRev = null, lastFull = 0, lastMeta = '';
/* v70: 엔진의 '바뀜 번호'가 그대로면 건너뛰고(2초마다 한 번은 확인), 바뀌면 획마다 미리 만들어 둔 글자만 비교한다.
 *      전에는 0.25초마다 판서 전체를 글자로 만들고, 바뀔 때마다 전체를 다시 풀고 묶어 판서가 많으면 화면이 잠깐씩 멈췄다. */
function teacherTick() {
    const E = engine(); if (!E || !engineReady) return;
    const rev = typeof E.rev === 'function' ? E.rev() : null, now = Date.now();
    if (rev !== null && rev === lastRev && now - lastFull < 2000) return;
    let meta, boards, activeBoard, gaps, items;
    if (typeof E.parts === 'function') {
        const q = E.parts(); if (!q) return;
        meta = { schema: q.schema, course: q.course, chapter: q.chapter, revision: q.revision }; boards = q.boards; activeBoard = q.activeBoard; gaps = Array.isArray(q.gaps) ? q.gaps : []; items = q.items;
    } else {
        const s = E.snapshot(); if (!s) return;
        if (s === lastSnap) { lastRev = rev; lastFull = now; return; }
        lastSnap = s; const p = parseSnap(s); ({ meta, boards, activeBoard, gaps } = p); items = p.strokes.map(st => [st.id, JSON.stringify(st)]);
    }
    lastRev = rev; lastFull = now;
    const map = new Map(items), put = [];
    for (const [id, j] of items) if (lastMap.get(id) !== j) put.push(JSON.parse(j));
    const del = [...lastMap.keys()].filter(id => !map.has(id));
    const order = items.map(x => x[0]).join(','), metaKey = JSON.stringify([meta, boards, activeBoard, gaps, framePath()]);
    if (!put.length && !del.length && order === lastOrder && metaKey === lastMeta) return;
    const msg = { t: 'diff', path: framePath(), meta, boards, activeBoard, gaps, put, del };
    if (order !== lastOrder) msg.order = items.map(x => x[0]);
    lastMap = map; lastOrder = order; lastMeta = metaKey;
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
/* 강사 레이저 포인터: 0.05초마다 바뀐 위치만 보낸다(빠른 전송, 하나쯤 빠져도 다음 위치가 곧 온다) */
let lastLaser = null;
function teacherLaser() {
    const E = engine(); if (!E || !engineReady || !E.laser) return;
    const j = E.laser();
    if (j === lastLaser) return;
    const was = lastLaser; lastLaser = j;
    if (j) sendObj('ptr', { t: 'laser', path: framePath(), ...JSON.parse(j) }, undefined, true);
    else if (was) { sendObj('ptr', { t: 'laser', off: true }); }   // 끝 신호는 확실히 보낸다
}
function viewState() {
    let w = 0, h = 0, sy = 0; try { w = fwin().innerWidth - dockExt; h = fwin().innerHeight; sy = Math.round(fwin().scrollY); } catch {}
    return { t: 'view', path: framePath(), y: Math.round(scrollRatio() * 10000) / 10000, sy, w, h, board: boardOpen() };
}
function teacherView(force) {
    if (!engineReady && !force) return;
    const v = viewState(), k = JSON.stringify(v);
    if (k === lastView && !force) return; lastView = k; sendObj('view', v);
}

/* ---------- 수강생: 받기 ---------- */
let follow = true, want = null, ink = null, applyTimer = 0;
function resetInk(meta, path) { ink = { meta, path, boards: null, activeBoard: null, gaps: [], map: new Map(), order: [] }; }
function onInk(m) {
    if (!ink || ink.path !== m.path || ink.meta.chapter !== m.meta.chapter || m.t === 'sync') resetInk(m.meta, m.path);
    ink.meta = m.meta; ink.boards = m.boards; ink.activeBoard = m.activeBoard; ink.gaps = Array.isArray(m.gaps) ? m.gaps : [];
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
        const payload = { ...ink.meta, boards: ink.boards, activeBoard: ink.activeBoard, ...(ink.gaps.length ? { gaps: ink.gaps } : {}), strokes: ink.order.map(id => ink.map.get(id)).filter(Boolean) };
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
    dockObs?.disconnect(); dockObs = null; dockPanel = null; setDockExt(0);   // v66: 새 쪽은 원래 폭에서 시작
    injectEngine();
    if (isBoard && role === 'teacher' && !boardSel.hidden) boardList();   // 지금 보는 칠판 이름(제목) 갱신
    try {
        fwin().addEventListener('scroll', () => {
            if (role === 'teacher') { clearTimeout(scrollTimer); scrollTimer = setTimeout(() => teacherView(), 120); }
            else if (!userScrolled) {} // 프로그램 스크롤은 무시
        }, { passive: true });
        if (role === 'student') ['wheel', 'touchmove', 'keydown'].forEach(ev => fwin().addEventListener(ev, () => { if (follow) { follow = false; followBtn.hidden = false; } }, { passive: true }));
    } catch {}
});
function onEngine() {
    dockAttach();
    if (role === 'teacher') {
        if (isBoard && !boardOpen()) { const b = button('판서노트'); if (b) b.click(); }   // 칠판강의: 판서노트를 칠판으로 연다
        lastSnap = null; lastMap = new Map(); lastOrder = ''; lastRev = null; lastMeta = ''; teacherView(true); sendObj('ink', fullState() || { t: 'noop' });
    }
    else {
        const E = engine(); const b = button('읽기'); if (b) b.click();   // 수강생은 읽기(보기) 모드
        applyView(); scheduleApply();
        if (!ink || ink.path !== framePath()) sendObj('ctl', { t: 'hello' });
    }
}

/* ---------- v66: 강사 화면 — 판서 도구함이 교재가 아니라 채팅 칸을 덮는다 ----------
 * 도구함(교재 화면 iframe 안)이 열리면 iframe을 채팅 칸 폭만큼 오른쪽으로 넓혀 채팅 칸 위에 겹치고,
 * 교재 쪽에는 같은 폭의 오른쪽 여백을 줘 교재 배치(폭)는 그대로 둔다. 도구함은 채팅 칸 폭에 맞춰 넓게(칸 수를 늘려) 보인다.
 * 도구함이 닫히면(펼침 애니메이션이 끝난 뒤) 원래대로 돌린다. 채팅·참여자 칸을 닫았거나 도구함 위치가 오른쪽이 아니면 하지 않는다. */
let dockExt = 0, dockTimer = 0, dockObs = null, dockPanel = null;
function dockPad(px) {
    try { const d = fdoc(); if (!d || !d.head) return; let st = d.getElementById('yjl-dock-pad');
        if (!px) { st?.remove(); return; }
        if (!st) { st = d.createElement('style'); st.id = 'yjl-dock-pad'; d.head.append(st); }
        st.textContent = 'html{padding-right:' + px + 'px!important}'; } catch {}
}
function setDockExt(px) {
    px = Math.max(0, Math.round(px)); if (px === dockExt) return; dockExt = px;
    frame.style.flex = px ? '0 0 calc(100% + ' + px + 'px)' : ''; frame.style.maxWidth = px ? 'none' : '';   // 교재 화면(flex 칸)을 채팅 칸 쪽으로 넓힘
    frame.style.position = px ? 'relative' : ''; frame.style.zIndex = px ? '4' : '';
    stage.style.overflow = px ? 'visible' : ''; dockPad(px); dockClip();
}
/* v71: 넓힌 교재 화면이 채팅 입력 줄(아래)까지 덮으면 채팅에 글을 쓰거나 붙여 넣을 수 없었다.
 * 덮는 부분에서 입력 줄 높이만큼은 잘라 내(clip-path) 그 아래 채팅 입력 줄을 그대로 누를 수 있게 한다. */
let dockBottom = 0;
function dockClip() {
    const b = dockExt && !chat.hidden ? dockBottom : 0;
    frame.style.clipPath = b ? 'polygon(0 0,100% 0,100% calc(100% - ' + b + 'px),calc(100% - ' + dockExt + 'px) calc(100% - ' + b + 'px),calc(100% - ' + dockExt + 'px) 100%,0 100%)' : '';
}
function dockCheck() {
    clearTimeout(dockTimer); dockTimer = 0;
    const p = dockPanel;
    if (!p || !p.isConnected) { setDockExt(0); return; }
    const sideW = side.hidden ? 0 : side.getBoundingClientRect().width;
    const can = role === 'teacher' && sideW >= 160 && (p.dataset.dock || 'right') === 'right';
    if (can !== (p.dataset.wide === 'true')) p.dataset.wide = String(can);
    const z = parseFloat(p.style.zoom) || 1;
    // v68: 화면에 보일 폭만 알려 주고, zoom에 맞춘 실제 폭은 판서 엔진이 정한다(서로 물려 떨리지 않게).
    if (can) { const vis = (sideW - 18).toFixed(1); if (p.dataset.wideVis !== vis) p.dataset.wideVis = vis;
        // v71: 도구함은 채팅 입력 줄 위에서 끝난다(입력 줄 높이 + 여유 6px)
        const fb = chat.hidden ? 0 : Math.ceil(form.getBoundingClientRect().height + 6); const fbs = String(fb);
        if (p.dataset.wideBottom !== fbs) p.dataset.wideBottom = fbs; if (fb !== dockBottom) { dockBottom = fb; dockClip(); } }
    if (!can || p.dataset.yjaEdgeOpen !== 'true') { if (dockExt) dockTimer = setTimeout(() => setDockExt(0), 900); return; }
    // 펼친 도구함은 채팅 칸 폭 그대로 덮는다(zoom이 조금 바뀌어도 교재 칸 폭이 1px씩 오가지 않게).
    // 접힌 도구함만 실제 폭(오른쪽 여백 12px × 확대 포함)을 쓰고, 4px 이내 변화는 무시한다.
    const want = p.dataset.collapsed === 'true' ? Math.min(sideW, Math.ceil(p.getBoundingClientRect().width + 12 * z + 6)) : Math.round(sideW);
    if (dockExt && Math.abs(want - dockExt) <= 4) return;
    setDockExt(want);
}
function dockAttach() {
    if (role !== 'teacher') return;
    let p = null; try { p = fdoc()?.querySelector('.yja-ui'); } catch {}
    if (!p || p === dockPanel) { dockCheck(); return; }
    dockObs?.disconnect(); dockPanel = p;
    dockObs = new MutationObserver(() => requestAnimationFrame(dockCheck));
    dockObs.observe(p, { attributes: true, attributeFilter: ['data-yja-edge-open', 'data-collapsed', 'data-dock', 'style'] });
    dockCheck();
}
addEventListener('resize', () => { if (dockPanel) dockCheck(); });

/* ---------- 음성 ---------- */
let liveInfo = null, micOn = false, listening = false, hand = false, smicOn = false;
const peers = new Map();       // 강사: 수강생별 상태 { listen, hand, mic }
const playEls = new Set();
function setListen(on) {        // 수강생: 받은 소리를 켜고 끈다 (켜기는 화면을 누른 순간에만 가능 — 휴대폰 규칙)
    listening = on;
    for (const a of playEls) a.muted = !on;
    if (on && room) room.startAudio().catch(() => {});
    listenBtn.textContent = on ? '소리 켜짐' : '소리 듣기';
    listenBtn.classList.toggle('yjl-attn', !on); listenBtn.setAttribute('aria-pressed', String(on));
    sendState();
}
function sendState() { if (role === 'student') sendObj('ctl', { t: 'state', listen: listening, hand, mic: smicOn }); }
function pruneAudio() { for (const a of [...playEls]) if (!a.srcObject || a.srcObject.getAudioTracks().every(t => t.readyState === 'ended')) { playEls.delete(a); a.remove(); } }
function attachAudio(track) {
    pruneAudio();
    const a = track.attach(); a.muted = role === 'student' ? !listening : false;
    playEls.add(a); audioBox.append(a);
}
function detachAudio(track) { for (const a of track.detach()) { playEls.delete(a); a.remove(); } pruneAudio(); }
const audioOpts = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };

/* 강사 마이크 + 소리 크기 표시 + 하울링 자동 차단 */
let meterCtx = null, meterRaf = 0, hotSince = 0;
async function setMic(on) {
    if (!room) return;
    try {
        await room.localParticipant.setMicrophoneEnabled(on, audioOpts);
        room.startAudio().catch(() => {});
    } catch (e) { addChat('', '마이크를 켜지 못했습니다: ' + (e.message || e) + ' (브라우저 주소창의 마이크 권한을 확인하세요)', false, true); on = false; }
    micOn = on;
    micBtn.textContent = on ? '마이크 켜짐 · 방송 중' : '마이크 꺼짐';
    micBtn.setAttribute('aria-pressed', String(on));
    meter.hidden = !on; startMeter(on);
    setStatus('수업 중 (판서' + (on ? '·음성' : '') + (shareOn ? '·화면' : '') + (camOn ? '·카메라' : '') + ' 송출)', 'on');
}
function startMeter(on) {
    cancelAnimationFrame(meterRaf); meter.firstChild.style.width = '0'; delete meter.dataset.hot; hotSince = 0;
    if (meterCtx) { meterCtx.close().catch(() => {}); meterCtx = null; }
    if (!on) return;
    const pub = room.localParticipant.getTrackPublication(LK.Track.Source.Microphone);
    const mst = pub?.track?.mediaStreamTrack; if (!mst) return;
    try {
        meterCtx = new AudioContext();
        const an = meterCtx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.2;
        meterCtx.createMediaStreamSource(new MediaStream([mst])).connect(an);
        const buf = new Float32Array(an.fftSize), freq = new Float32Array(an.frequencyBinCount);
        const hz = meterCtx.sampleRate / an.fftSize, lo = Math.ceil(150 / hz), hi = Math.floor(8000 / hz);
        let lastBin = -9;
        const tick = () => {
            an.getFloatTimeDomainData(buf); let sum = 0; for (const v of buf) sum += v * v;
            const rms = Math.sqrt(sum / buf.length);
            meter.firstChild.style.width = Math.min(100, Math.round(rms * 300)) + '%';
            // 하울링 = 한 높이의 소리가 끊기지 않고 계속 울림. 말소리는 높이가 계속 바뀌고 쉬는 틈이 있다.
            an.getFloatFrequencyData(freq);
            let max = -Infinity, at = 0, tot = 0;
            for (let i = lo; i <= hi; i++) { const d = freq[i]; tot += d; if (d > max) { max = d; at = i; } }
            const prominence = max - tot / (hi - lo + 1);
            const now = performance.now();
            const ringing = rms > 0.01 && prominence > 35 && Math.abs(at - lastBin) <= 2;
            lastBin = at;
            if (ringing) { if (!hotSince) hotSince = now; if (now - hotSince > 800) meter.dataset.hot = ''; } else { hotSince = 0; delete meter.dataset.hot; }
            if (hotSince && now - hotSince > 2500) {      // 2.5초 넘게 같은 높이로 계속 울림 → 하울링으로 보고 끔
                setMic(false);
                addChat('', '같은 소리가 계속 울려 하울링으로 보고 마이크를 껐습니다. 근처에서 스피커로 듣는 기기의 소리를 끈 뒤 다시 켜세요.', false, true);
                return;
            }
            meterRaf = requestAnimationFrame(tick);
        };
        tick();
    } catch {}
}
micBtn.onclick = () => setMic(!micOn);

/* 강사: LiveKit 방 관리(발언권 부여·회수). 강사 열쇠에만 방 관리 권한이 있다. */
async function lkAdmin(method, body) {
    const base = liveInfo.url.replace(/^ws/, 'http').replace(/\/+$/, '');
    const r = await fetch(base + '/twirp/livekit.RoomService/' + method, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + liveInfo.token },
        body: JSON.stringify({ room: liveInfo.room, ...body })
    });
    if (!r.ok) { let m = 'HTTP ' + r.status; try { m = (await r.json()).msg || m; } catch {} throw Error(m); }
    return r.json();
}
const PERM_TALK = { canSubscribe: true, canPublish: true, canPublishData: true, canPublishSources: ['MICROPHONE'] };
const PERM_LISTEN = { canSubscribe: true, canPublish: false, canPublishData: true };
async function setTalk(identity, on) {
    try {
        await lkAdmin('UpdateParticipant', { identity, permission: on ? PERM_TALK : PERM_LISTEN });
        const p = room.remoteParticipants.get(identity);
        addChat('', (p?.name || identity) + ' 님 발언 ' + (on ? '허락' : '회수'), false, true);
        if (on) sendObj('ctl', { t: 'hand-down' }, [identity]);
    } catch (e) { addChat('', '발언권을 바꾸지 못했습니다: ' + (e.message || e), false, true); }
    renderPeers();
}
const canTalk = p => !!p?.permissions?.canPublish;
function renderPeers() {
    if (role !== 'teacher' || !room) return;
    const ps = [...room.remoteParticipants.values()].filter(p => { try { return JSON.parse(p.metadata || '{}').role !== 'teacher'; } catch { return true; } });
    ps.sort((a, b) => (peers.get(b.identity)?.hand ? 1 : 0) - (peers.get(a.identity)?.hand ? 1 : 0) || (a.name || '').localeCompare(b.name || ''));
    const talkers = ps.filter(canTalk).length; adminCount.textContent = '참여자 ' + ps.length + '명';
    allRevokeBtn.disabled = !talkers; allHandBtn.disabled = !ps.some(p => peers.get(p.identity)?.hand);
    allMuteBtn.disabled = !ps.some(p => peers.get(p.identity)?.listen);
    const nodes = [];
    for (const p of ps) {
        const st = peers.get(p.identity) || {};
        const row = el('div', 'yjl-row'); row.dataset.id = p.identity; if (p.isSpeaking) row.dataset.speaking = '';
        const nm = el('b', '', p.name || p.identity); nm.title = p.name || p.identity; row.append(nm);
        const badge = (k, t) => { const b = el('span', 'yjl-badge', t); b.dataset.k = k; row.append(b); };
        badge(st.listen ? 'listen' : 'off', st.listen ? '듣는 중' : '꺼짐');
        if (st.hand) { const h = el('button', 'yjl-hand', '손 듦 ✕'); h.type = 'button'; h.title = '손 내리기'; h.onclick = () => sendObj('ctl', { t: 'hand-down' }, [p.identity]); row.append(h); }
        if (canTalk(p)) badge('talk', st.mic ? (p.isSpeaking ? '말하는 중' : '마이크 켬') : '발언 가능');
        const talk = mk(canTalk(p) ? '회수' : '발언'); talk.title = canTalk(p) ? '발언권 회수' : '발언 허락'; talk.onclick = () => setTalk(p.identity, !canTalk(p));
        const mute = mk('소리 끔'); mute.disabled = !st.listen; mute.title = '이 기기에서 나오는 소리를 끕니다(하울링 방지)';
        mute.onclick = () => { sendObj('ctl', { t: 'play', on: false }, [p.identity]); st.listen = false; peers.set(p.identity, st); renderPeers(); };
        row.append(talk, mute);
        nodes.push(row);
    }
    if (!nodes.length) nodes.push(el('div', 'yjl-empty', '아직 들어온 수강생이 없습니다.'));
    // 누르는 중인 단추가 사라지지 않게, 내용이 바뀐 경우에만 다시 그린다
    const sig = nodes.map(n => n.outerHTML).join('');
    if (list.dataset.sig !== sig) { list.dataset.sig = sig; list.replaceChildren(...nodes); }
}
allMuteBtn.onclick = () => { sendObj('ctl', { t: 'play', on: false }); for (const v of peers.values()) v.listen = false; renderPeers(); };
allHandBtn.onclick = () => sendObj('ctl', { t: 'hand-down' });
allRevokeBtn.onclick = async () => { for (const p of room.remoteParticipants.values()) if (canTalk(p)) await setTalk(p.identity, false); };

/* 수강생: 손들기·발언 */
listenBtn.onclick = () => setListen(!listening);
handBtn.onclick = () => setHand(!hand);
function setHand(on) {
    hand = on; handBtn.textContent = on ? '손 내리기' : '손들기'; handBtn.setAttribute('aria-pressed', String(on));
    handBtn.classList.toggle('yjl-attn', on); sendState();
}
async function setStudentMic(on) {
    try { await room.localParticipant.setMicrophoneEnabled(on, audioOpts); }
    catch (e) { addChat('', '마이크를 켜지 못했습니다: ' + (e.message || e), false, true); on = false; }
    smicOn = on; smicBtn.textContent = on ? '내 마이크 끄기' : '내 마이크 켜기';
    smicBtn.setAttribute('aria-pressed', String(on)); smicBtn.classList.toggle('yjl-mic', on);
    if (on) addChat('', '이어폰을 쓰면 하울링(삐- 소리)을 막을 수 있습니다.', false, true);
    sendState();
}
smicBtn.onclick = () => setStudentMic(!smicOn);
function onMyPermissions() {
    const ok = !!room.localParticipant.permissions?.canPublish;
    if (ok && smicBtn.hidden) { smicBtn.hidden = false; setHand(false); addChat('', '강사가 발언을 허락했습니다. "내 마이크 켜기"를 누르고 말하세요.', false, true); }
    if (!ok && !smicBtn.hidden) {
        smicBtn.hidden = true;
        room.localParticipant.setMicrophoneEnabled(false).catch(() => {});
        smicOn = false; smicBtn.textContent = '내 마이크 켜기'; smicBtn.setAttribute('aria-pressed', 'false'); smicBtn.classList.remove('yjl-mic');
        addChat('', '발언 시간이 끝났습니다(강사가 마이크를 회수함).', false, true); sendState();
    }
}

/* ---------- 화면 공유 ---------- */
/* 정지 화면(설계 도구·터미널) 위주: 초당 10장, 글자가 흐려지지 않게 해상도 우선, 한 사람당 최대 1.5 Mbps
   (수강생 20명이면 나스 업로드 약 30 Mbps) */
const SHARE_CAPTURE = { audio: false, resolution: { width: 1920, height: 1080, frameRate: 10 }, contentHint: 'detail',
    selfBrowserSurface: 'exclude', surfaceSwitching: 'include' };
const SHARE_PUBLISH = { screenShareEncoding: { maxBitrate: 1500000, maxFramerate: 10 }, simulcast: false, degradationPreference: 'maintain-resolution' };
let shareOn = false, screenShown = true;
function shareState(on) {
    shareOn = on;
    if (on) screenShown = true;
    snapBtn.hidden = !on; showBtn.hidden = !on || screenShown;
    shareBtn.textContent = on ? '화면 공유 중 · 멈추기' : '화면 공유';
    shareBtn.setAttribute('aria-pressed', String(on));
    if (role === 'teacher' && !ended) setStatus('수업 중 (판서' + (micOn ? '·음성' : '') + (on ? '·화면' : '') + (camOn ? '·카메라' : '') + ' 송출)', 'on');
}
async function setShare(on) {
    if (!room) return;
    shareBtn.disabled = true;
    try { await room.localParticipant.setScreenShareEnabled(on, SHARE_CAPTURE, SHARE_PUBLISH); }
    catch (e) {
        on = false;
        // 고르는 창에서 '취소'를 누르면 NotAllowedError가 난다 → 알림 없이 넘어간다
        if (e && e.name !== 'NotAllowedError' && e.name !== 'AbortError') addChat('', '화면을 공유하지 못했습니다: ' + (e.message || e), false, true);
    }
    shareBtn.disabled = false;
    shareState(on);
    if (on) addChat('', '화면 공유를 시작했습니다. 멈추면 수강생 화면이 교재로 돌아갑니다.', false, true);
}
shareBtn.onclick = () => setShare(!shareOn);
/* 강사: 수강생 화면에 공유 화면을 보일지(보임) 판서노트를 보일지(숨김) 알린다 */
function showScreenToStudents(show, to) {
    screenShown = show; showBtn.hidden = !shareOn || show;
    sendObj('ctl', { t: 'screen', show }, to);
}
showBtn.onclick = () => showScreenToStudents(true);
/* 강사: 지금 공유 화면 한 장 → 새 판서노트에 붙이기 */
async function grabShareFrame() {
    const pub = room.localParticipant.getTrackPublication(LK.Track.Source.ScreenShare);
    const mst = pub?.track?.mediaStreamTrack;
    if (!mst || mst.readyState !== 'live') throw Error('공유 중인 화면이 없습니다');
    let bmp = null;
    if (window.ImageCapture) { try { bmp = await new ImageCapture(mst).grabFrame(); } catch {} }
    if (!bmp) {
        const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = new MediaStream([mst]);
        await v.play(); await new Promise(r => setTimeout(r, 120));
        bmp = await createImageBitmap(v); v.pause(); v.srcObject = null;
    }
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    try {
        c.getContext('2d').drawImage(bmp, 0, 0);
        const blob = await new Promise(r => c.toBlob(r, 'image/png'));
        if (!blob) throw Error('화면을 그림으로 바꾸지 못했습니다');
        return blob;
    } finally { bmp.close?.(); c.width = 0; c.height = 0; }
}
const waitFor = (test, ms) => new Promise(ok => { const t0 = Date.now(); const k = setInterval(() => { if (test() || Date.now() - t0 > ms) { clearInterval(k); ok(test()); } }, 80); });
async function snapToBoard() {
    const E = engine();
    if (!E || !engineReady || !E.pasteImage) { addChat('', '이 쪽에서는 판서노트를 열 수 없습니다(판서 엔진 준비 전).', false, true); return; }
    snapBtn.disabled = true;
    try {
        const blob = await grabShareFrame();
        if (!boardOpen()) { const b = button('판서노트'); if (b) b.click(); await waitFor(boardOpen, 3000); }
        if (!boardOpen()) throw Error('판서노트를 열지 못했습니다');
        // 새 판서노트 한 장을 만들어 그 위에 붙인다(기존 판서노트 내용과 겹치지 않게)
        const nb = fdoc().querySelector(".yja-board-nav button[aria-label='새 판서노트']");
        if (nb && !nb.disabled) { nb.click(); await new Promise(r => setTimeout(r, 250)); }
        const board = fdoc().querySelector('.yja-board');
        if (board) { board.scrollIntoView({ block: 'start', behavior: 'instant' }); await new Promise(r => setTimeout(r, 150)); }
        let pic = blob; try { pic = new (fwin().Blob)([blob], { type: blob.type }); } catch {}   // 교재 창 쪽 Blob으로 넘긴다
        const ok = await E.pasteImage(pic);
        if (!ok) throw Error('판서노트에 붙이지 못했습니다(판서 도구함의 안내 문구를 확인하세요)');
        teacherTick(); teacherView(true);
        showScreenToStudents(false);            // 수강생 화면도 판서노트로 넘긴다
        addChat('', '공유 화면을 새 판서노트에 붙였습니다. 그 위에 판서하세요. 다시 공유 화면을 보이려면 "공유 화면 다시 보이기".', false, true);
    } catch (e) { addChat('', '이 화면을 판서노트에 붙이지 못했습니다: ' + (e.message || e), false, true); }
    snapBtn.disabled = false;
}
snapBtn.onclick = () => snapToBoard();
/* 수강생: 강사 화면을 교재 위에 덮어 보여 준다 */
let screenTrack = null, showScreen = true, teacherShow = true;   // teacherShow: 강사가 마지막으로 정한 보임/숨김
function screenLayout() {
    const has = !!screenTrack;
    screenBox.hidden = !(has && showScreen);
    viewBtn.hidden = !has;
    viewBtn.textContent = showScreen ? '교재 보기' : '강사 화면 보기';
    viewBtn.classList.toggle('yjl-attn', has && !showScreen);
}
function attachScreen(track) {
    detachScreen();
    screenTrack = track; showScreen = teacherShow;
    const v = track.attach(); v.muted = true; v.playsInline = true; v.autoplay = true;
    screenBox.append(v); screenLayout();
    addChat('', '강사가 화면을 보여 주고 있습니다. 위쪽 "교재 보기"로 교재와 바꿔 볼 수 있습니다.', false, true);
}
function detachScreen(track) {
    if (track && track !== screenTrack) return;
    const t = screenTrack; screenTrack = null; teacherShow = true;
    if (t) { for (const v of t.detach()) v.remove(); addChat('', '강사 화면 공유가 끝났습니다. 교재 화면으로 돌아갑니다.', false, true); }
    screenBox.querySelectorAll('video').forEach(v => v.remove());
    screenLayout();
}
viewBtn.onclick = () => { showScreen = !showScreen; screenLayout(); };
screenBox.addEventListener('dblclick', () => {
    try { if (document.fullscreenElement) document.exitFullscreen(); else screenBox.requestFullscreen(); } catch {}
});

/* ---------- 카메라 ---------- */
/* 사람 얼굴·실물화상기(보드·회로) 용: 초당 10장으로 제한, 글자가 보이게 1280×720, 한 사람당 최대 0.8 Mbps
   (수강생 20명이면 나스 업로드 약 16 Mbps — 화면 공유와 함께 켜도 약 46 Mbps로 회선 85 Mbps 안) */
const CAM_FPS = 10;
const CAM_CAPTURE = () => ({ resolution: { width: 1280, height: 720, frameRate: CAM_FPS }, ...(camSel.value ? { deviceId: camSel.value } : {}) });
const CAM_PUBLISH = { videoEncoding: { maxBitrate: 800000, maxFramerate: CAM_FPS }, simulcast: false, degradationPreference: 'maintain-resolution' };
let camOn = false, camTrack = null, camBig = false, camHidden = false, camTeacherBig = false;
function camLayout() {
    const has = !!camTrack;
    camBox.hidden = !has || camHidden;
    camBox.dataset.big = String(camBig);
    camBigBtn.textContent = camBig ? '작게' : '크게';
    camBigBtn.title = camBig ? '오른쪽 아래 작은 창으로' : '교재 자리를 덮어 크게' + (role === 'teacher' ? ' (수강생 화면도 크게)' : '');
    camHideBtn.hidden = role === 'teacher';
    camViewBtn.hidden = !(has && camHidden);
    if (!camBig) {
        const sw = stage.clientWidth || 1, sh = stage.clientHeight || 1;
        let w = Math.round(sw * camPct / 100), h = Math.round(w * 9 / 16);
        if (h > sh - 8) { h = sh - 8; w = Math.round(h * 16 / 9); }
        camBox.style.width = w + 'px';
        camBox.dataset.narrow = String(w < 240);
        if (camPos) {   // 위치는 교재 화면 안에서의 비율로 기억(창 크기가 바뀌어도 그 자리)
            const x = Math.round(Math.max(0, Math.min(sw - w, camPos.rx * (sw - w)))), y = Math.round(Math.max(0, Math.min(sh - h, camPos.ry * (sh - h))));
            camBox.style.right = 'auto'; camBox.style.bottom = 'auto'; camBox.style.left = x + 'px'; camBox.style.top = y + 'px';
        } else { camBox.style.left = camBox.style.top = camBox.style.right = camBox.style.bottom = ''; }
        const v = String(Math.round(camPct));
        if (![...camPctSel.options].some(o => o.value === v)) camPctSel.replaceChildren(...[...new Set([...CAM_PCTS, Math.round(camPct)])].sort((a, b) => a - b).map(n => { const o = el('option', '', n + '%'); o.value = String(n); return o; }));
        camPctSel.value = v;
    }
    else { camBox.style.left = camBox.style.top = camBox.style.right = camBox.style.bottom = camBox.style.width = ''; }
}
/* 카메라 창 이름 = 강사 접속 아이디(나스 로그인 아이디). 서버가 강사 열쇠에 실어 준다(없으면 표시 이름) */
const loginOf = p => { try { return JSON.parse(p?.metadata || '{}').login || ''; } catch { return ''; } };
function camAttach(track, local, who) {
    camDetach();
    const id = (local ? (liveInfo?.login || myName) : (loginOf(who) || who?.name || who?.identity)) || '카메라';
    camTrack = track; camTag.textContent = local ? id + ' (수강생에게 보이는 모습)' : id;
    camTag.title = camTag.textContent; camViewBtn.textContent = id + ' 보기'; camBox.setAttribute('aria-label', id + ' 카메라');
    const v = track.attach(); v.muted = true; v.playsInline = true; v.autoplay = true;
    camBox.append(v);
    if (!local) { camBig = camTeacherBig; camHidden = false; addChat('', id + ' 님이 카메라를 켰습니다. 오른쪽 아래 창을 두 번 누르면 크게·작게 바뀝니다.', false, true); }
    camLayout();
}
function camDetach(track) {
    if (track && track !== camTrack) return;
    const t = camTrack; camTrack = null;
    if (t) { try { for (const v of t.detach()) v.remove(); } catch {} }
    camBox.querySelectorAll('video').forEach(v => v.remove());
    camLayout();
}
async function camList() {
    try {
        const ds = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
        const cur = camSel.value;
        camSel.replaceChildren(...ds.map((d, i) => { const o = el('option', '', d.label || ('카메라 ' + (i + 1))); o.value = d.deviceId; return o; }));
        if (cur && ds.some(d => d.deviceId === cur)) camSel.value = cur;
        else { const act = room?.getActiveDevice?.('videoinput'); if (act && ds.some(d => d.deviceId === act)) camSel.value = act; }
        camSel.hidden = !camOn || ds.length < 2;
    } catch { camSel.hidden = true; }
}
function camState(on) {
    camOn = on;
    camBtn.textContent = on ? '카메라 켜짐 · 끄기' : '카메라';
    camBtn.setAttribute('aria-pressed', String(on));
    if (!on) { camSel.hidden = true; focusBox.hidden = true; camDetach(); }
    if (role === 'teacher' && !ended) setStatus('수업 중 (판서' + (micOn ? '·음성' : '') + (shareOn ? '·화면' : '') + (on ? '·카메라' : '') + ' 송출)', 'on');
}
async function setCam(on) {
    if (!room) return;
    camBtn.disabled = true;
    try {
        const pub = await room.localParticipant.setCameraEnabled(on, CAM_CAPTURE(), CAM_PUBLISH);
        if (on && pub?.track) camAttach(pub.track, true);
    } catch (e) {
        on = false;
        if (e && e.name === 'NotAllowedError') addChat('', '카메라를 쓸 수 없습니다. 주소창 왼쪽 자물쇠 → 카메라를 "허용"으로 바꾼 뒤 다시 누르세요.', false, true);
        else if (e && e.name === 'NotFoundError') addChat('', '연결된 카메라가 없습니다.', false, true);
        else addChat('', '카메라를 켜지 못했습니다: ' + (e?.message || e), false, true);
        try { await room.localParticipant.setCameraEnabled(false); } catch {}
    }
    camBtn.disabled = false;
    camState(on);
    if (on) { camList(); focusSetup(); sendObj('ctl', { t: 'cam', big: camBig }); addChat('', '카메라를 켰습니다(초당 ' + CAM_FPS + '장). 창의 "크게"를 누르면 수강생 화면에도 크게 보입니다.', false, true); }
}
camBtn.onclick = () => setCam(!camOn);
camSel.onchange = async () => {
    if (!room || !camOn) return;
    try { await room.switchActiveDevice('videoinput', camSel.value); }
    catch (e) { addChat('', '카메라를 바꾸지 못했습니다: ' + (e?.message || e), false, true); }
    setTimeout(focusSetup, 300);
};
navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (camOn) camList(); });
/* ---------- 카메라 초점 ----------
   브라우저가 카메라의 초점 기능(focusMode·focusDistance)을 알려 줄 때만 쓴다(웹캠·실물화상기마다 다름).
   자동 초점이 보드 글자 대신 손에 맞춰질 때 '초점 자동'을 끄고 막대로 고정한다. */
const camMst = () => { const t = room?.localParticipant?.getTrackPublication?.(LK.Track.Source.Camera)?.track || (camOn ? camTrack : null); return t?.mediaStreamTrack || null; };
function focusSetup() {
    const mst = camMst();
    let caps = {}; try { caps = mst?.getCapabilities?.() || {}; } catch {}
    const modes = caps.focusMode || [], fd = caps.focusDistance;
    const can = !!(mst && fd && fd.max > fd.min && modes.includes('manual'));
    focusBox.hidden = !can || role !== 'teacher';
    if (!can) return;
    let st = {}; try { st = mst.getSettings?.() || {}; } catch {}
    focusRange.min = fd.min; focusRange.max = fd.max; focusRange.step = fd.step || ((fd.max - fd.min) / 100);
    focusRange.value = st.focusDistance ?? fd.min;
    const auto = st.focusMode !== 'manual';
    focusAuto.setAttribute('aria-pressed', String(auto)); focusAuto.textContent = auto ? '초점 자동' : '초점 직접';
    focusRange.hidden = auto;
}
async function focusApply(c) {
    const mst = camMst(); if (!mst) return;
    try { await mst.applyConstraints({ advanced: [c] }); }
    catch (e) { addChat('', '이 카메라는 초점을 바꿀 수 없습니다: ' + (e?.message || e), false, true); }
}
focusAuto.onclick = async e => {
    e.stopPropagation();
    const auto = focusAuto.getAttribute('aria-pressed') !== 'true';
    if (auto) { let modes = []; try { modes = camMst()?.getCapabilities?.().focusMode || []; } catch {}
        await focusApply({ focusMode: modes.includes('continuous') ? 'continuous' : 'single-shot' }); }
    else await focusApply({ focusMode: 'manual', focusDistance: Number(focusRange.value) });
    focusAuto.setAttribute('aria-pressed', String(auto)); focusAuto.textContent = auto ? '초점 자동' : '초점 직접';
    focusRange.hidden = auto;
};
let focusT = 0;
focusRange.addEventListener('input', () => { clearTimeout(focusT); focusT = setTimeout(() => focusApply({ focusMode: 'manual', focusDistance: Number(focusRange.value) }), 60); });
for (const ev of ['pointerdown', 'dblclick']) { focusBox.addEventListener(ev, e => e.stopPropagation()); }
function camToggleBig() {
    camBig = !camBig; camLayout();
    if (role === 'teacher') { camTeacherBig = camBig; if (camOn) sendObj('ctl', { t: 'cam', big: camBig }); }
}
camBigBtn.onclick = e => { e.stopPropagation(); camToggleBig(); };
camHideBtn.onclick = e => { e.stopPropagation(); camHidden = true; camLayout(); };
camViewBtn.onclick = () => { camHidden = false; camLayout(); };
camBox.addEventListener('dblclick', e => { if (e.target.closest('button')) return; camToggleBig(); });
/* 작은 창은 끌어서 옮긴다(교재를 가리지 않게) */
/* 작은 창: 아무 곳이나 끌면 옮기고, 오른쪽 아래 모서리를 끌면 크기를 바꾼다. 위치·크기는 이 브라우저에 기억 */
const CAM_KEY = 'yjl-cam-view';
let camPos = null, camPct = 20, camDrag = null;
try { const v = JSON.parse(localStorage.getItem(CAM_KEY) || '{}'); if (v.pct >= 10 && v.pct <= 95) camPct = v.pct; if (v.pos && isFinite(v.pos.rx) && isFinite(v.pos.ry)) camPos = v.pos; } catch {}
const camSave = () => { try { localStorage.setItem(CAM_KEY, JSON.stringify({ pct: Math.round(camPct * 10) / 10, pos: camPos })); } catch {} };
camBox.addEventListener('pointerdown', e => {
    if (camBig || e.button !== 0 || e.target.closest('button,select,input')) return;
    const r = camBox.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    camDrag = { id: e.pointerId, mode: e.target === camRs ? 'size' : 'move', dx: e.clientX - r.left, dy: e.clientY - r.top, left: r.left - sr.left, top: r.top - sr.top, sr };
    camBox.setPointerCapture(e.pointerId); if (camDrag.mode === 'move') camBox.style.cursor = 'grabbing';
    e.preventDefault();
});
camBox.addEventListener('pointermove', e => {
    if (!camDrag || e.pointerId !== camDrag.id) return;
    const sr = camDrag.sr;
    if (camDrag.mode === 'size') {   // 왼쪽 위 모서리는 그대로, 16:9 유지
        const maxW = Math.min(sr.width - camDrag.left, (sr.height - camDrag.top) * 16 / 9);
        const w = Math.max(sr.width * 0.1, Math.min(maxW, e.clientX - sr.left - camDrag.left));
        camPct = w / sr.width * 100;
        const h = w * 9 / 16;
        camPos = { rx: sr.width - w > 0 ? camDrag.left / (sr.width - w) : 0, ry: sr.height - h > 0 ? camDrag.top / (sr.height - h) : 0 };
    } else {
        const w = camBox.offsetWidth, h = camBox.offsetHeight;
        const x = Math.max(0, Math.min(sr.width - w, e.clientX - sr.left - camDrag.dx)), y = Math.max(0, Math.min(sr.height - h, e.clientY - sr.top - camDrag.dy));
        camPos = { rx: sr.width - w > 0 ? x / (sr.width - w) : 0, ry: sr.height - h > 0 ? y / (sr.height - h) : 0 };
    }
    camLayout();
});
const camDragEnd = e => { if (camDrag && e.pointerId === camDrag.id) { camDrag = null; camBox.style.cursor = ''; camSave(); } };
camBox.addEventListener('pointerup', camDragEnd); camBox.addEventListener('pointercancel', camDragEnd);
camPctSel.addEventListener('pointerdown', e => e.stopPropagation());
camPctSel.addEventListener('dblclick', e => e.stopPropagation());
camPctSel.onchange = () => { camPct = Number(camPctSel.value) || 20; camLayout(); camSave(); };
addEventListener('resize', () => camLayout());

/* ---------- 칠판강의: 지난 칠판 목록·불러오기 (강사) ---------- */
let boardNames = [];
async function boardList() {
    if (!isBoard || role !== 'teacher') return;
    try {
        const r = await fetch(ajax + '?action=yj_live_board_list&_wpnonce=' + encodeURIComponent(nonce), { credentials: 'same-origin', cache: 'no-store' });
        const d = await r.json(); boardNames = Array.isArray(d.boards) ? d.boards : [];
    } catch { boardNames = []; }
    const cur = boardOf(framePath()) || boardOf(startUrl);
    const head = el('option', '', '지난 칠판 불러오기'); head.value = ''; head.disabled = true;
    boardSel.replaceChildren(head, ...boardNames.map(b => {
        const o = el('option', '', b.name + ' (' + b.time + (b.now ? ' · 이번 수업' : '') + ')' + (String(b.s) === cur ? ' ✓ 보는 중' : ''));
        o.value = String(b.s); return o;
    }));
    boardSel.value = '';
    const now = boardNames.find(b => String(b.s) === cur);
    title.textContent = '칠판강의' + (now ? ' · ' + now.name : '');
}
boardSel.addEventListener('focus', boardList);
boardSel.addEventListener('mousedown', () => { if (!boardNames.length) boardList(); });
boardSel.onchange = () => {
    const s = boardSel.value; if (!s) return;
    const b = boardNames.find(x => String(x.s) === s);
    try { fwin().location.assign('/live/board/?s=' + encodeURIComponent(s)); } catch {}
    addChat('', (b ? b.name : '지난 칠판') + ' 칠판을 열었습니다. 이어서 쓰면 그 칠판에 저장됩니다.', false, true);
    setTimeout(boardList, 1500);
};

/* ---------- 수업 중 신호·출석 (20초마다) ---------- */
let ended = false;
function beat(state) {
    if (!nonce) return Promise.resolve(null);
    const body = new URLSearchParams({ action: 'yj_live_beat', course, state, _wpnonce: nonce, dev: device, nick });
    if (state === 'leave') { try { navigator.sendBeacon(ajax, body); } catch {} return Promise.resolve(null); }
    return fetch(ajax, { method: 'POST', credentials: 'same-origin', body }).then(r => r.ok ? r.json() : null).catch(() => null);
}
addEventListener('pagehide', () => { if (!ended) beat('leave'); });
function classOver(text) {
    if (ended) return; ended = true;
    const over = el('div', 'yjl-over', text); stage.style.position = 'relative'; stage.append(over);
    setStatus('수업 종료', 'off');
    try { room.localParticipant.setMicrophoneEnabled(false); } catch {}
    try { if (shareOn) room.localParticipant.setScreenShareEnabled(false); } catch {}
    try { if (camOn) room.localParticipant.setCameraEnabled(false); } catch {}
    setTimeout(() => { try { room.disconnect(); } catch {} }, 800);
    setTimeout(() => { location.href = leaveUrl; }, 4000);
}
endBtn.onclick = async () => {
    if (!confirm('수업을 끝낼까요?\n수강생 화면이 모두 닫히고, 강좌 화면의 "수업 중" 표시가 꺼집니다.')) return;
    endBtn.disabled = true;
    await sendObj('ctl', { t: 'end' });
    await beat('end');
    try { await lkAdmin('DeleteRoom', {}); } catch {}      // 서버에서 방을 닫아 남은 연결도 끊는다
    classOver('수업을 끝냈습니다. 출석 기록은 강좌 화면의 "판서 Live" → "출석 기록"에서 받을 수 있습니다.');
};

/* ---------- 연결 ---------- */
async function connect() {
    setStatus('입장 확인 중');
    let info;
    try {
        const r = await fetch(ajax + '?action=yj_live_token&course=' + encodeURIComponent(course) + '&dev=' + device + '&nick=' + encodeURIComponent(nick), { credentials: 'same-origin', cache: 'no-store' });
        info = await r.json(); if (!r.ok) throw Error(info.error || ('HTTP ' + r.status));
    } catch (e) { setStatus('입장할 수 없습니다: ' + (e.message || e), 'err'); return; }
    role = info.role; myName = info.name; liveInfo = info;
    who.textContent = (role === 'teacher' ? '강사 · ' : '수강생 · ') + myName;
    if (role === 'student') { who.title = '이름 바꾸기'; who.style.cursor = 'pointer'; }
    app.dataset.role = role;
    if (engineReady) dockAttach();
    room = new LK.Room({ adaptiveStream: true, dynacast: true, audioCaptureDefaults: audioOpts,
        publishDefaults: { dtx: true, red: true, ...(LK.AudioPresets?.speech ? { audioPreset: LK.AudioPresets.speech } : {}) } });
    room.on(LK.RoomEvent.TrackSubscribed, (track, pub, p) => {
        if (track.kind === 'audio') attachAudio(track);
        else if (track.source === LK.Track.Source.ScreenShare && role === 'student') attachScreen(track);
        else if (track.source === LK.Track.Source.Camera && role === 'student') camAttach(track, false, p);
    });
    room.on(LK.RoomEvent.TrackUnsubscribed, track => {
        if (track.kind === 'audio') detachAudio(track);
        else if (track.source === LK.Track.Source.ScreenShare) detachScreen(track);
        else if (track.source === LK.Track.Source.Camera) { if (track === camTrack) addChat('', camTag.textContent + ' 님이 카메라를 껐습니다.', false, true); camDetach(track); }
    });
    // 강사가 브라우저의 '공유 중지'를 눌러도 단추 상태를 맞춘다
    room.on(LK.RoomEvent.LocalTrackUnpublished, pub => { if (pub.source === LK.Track.Source.ScreenShare && shareOn) { shareState(false); addChat('', '화면 공유를 멈췄습니다.', false, true); }
        if (pub.source === LK.Track.Source.Camera && camOn) { camState(false); addChat('', '카메라가 꺼졌습니다.', false, true); } });
    room.on(LK.RoomEvent.DataReceived, (payload, participant, kind, topic) => {
        let m; try { m = receive(payload, participant?.identity || '?'); } catch { return; } if (!m) return;
        const fromTeacher = (() => { try { return JSON.parse(participant?.metadata || '{}').role === 'teacher'; } catch { return false; } })();
        if (topic === 'chat') { if (Number.isInteger(m.sync) && nonce) pullChat(); else addChat(participant?.name || participant?.identity || '?', String(m.text || '').slice(0, 500), false, false); return; }
        if (topic === 'chat-del') { if (fromTeacher && Number.isInteger(m.id)) removeMsg(m.id); return; }
        if (role === 'teacher') {
            if (topic === 'ctl' && m.t === 'hello' && participant) { const f = fullState(); if (f) sendObj('ink', f, [participant.identity]); sendObj('view', viewState(), [participant.identity]); if (shareOn) sendObj('ctl', { t: 'screen', show: screenShown }, [participant.identity]); if (camOn) sendObj('ctl', { t: 'cam', big: camTeacherBig }, [participant.identity]); }
            if (topic === 'ctl' && m.t === 'state' && participant) { peers.set(participant.identity, { listen: !!m.listen, hand: !!m.hand, mic: !!m.mic }); renderPeers();
                if (m.hand) addChat('', (participant.name || participant.identity) + ' 님이 손을 들었습니다', false, true); }
            return;
        }
        if (!fromTeacher) return;               // 수강생 화면은 강사 데이터만 따른다
        if (topic === 'ctl') {
            if (m.t === 'play' && !m.on && listening) { setListen(false); addChat('', '강사가 이 기기의 소리를 껐습니다(하울링 방지). 이어폰을 끼고 "소리 듣기"를 누르면 다시 들립니다.', false, true); }
            else if (m.t === 'hand-down' && hand) setHand(false);
            else if (m.t === 'screen') { teacherShow = showScreen = !!m.show; screenLayout(); }
            else if (m.t === 'cam') { camTeacherBig = camBig = !!m.big; if (camBig) camHidden = false; camLayout(); }
            else if (m.t === 'ask') sendState();
            else if (m.t === 'end') classOver('강사가 수업을 끝냈습니다. 잠시 뒤 교재 화면으로 돌아갑니다.');
            return;
        }
        if (topic === 'ptr') { const E = engine(); if (E && E.showLaser && engineReady) { try { E.showLaser(m.off || m.path !== framePath() ? null : m); } catch {} } return; }
        if (topic === 'view') { want = m; applyView(); }
        else if (topic === 'pen') onPen(m);
        else if (topic === 'ink') onInk(m);
    });
    const count = () => { people.textContent = '접속 ' + (room.remoteParticipants.size + 1) + '명'; };
    room.on(LK.RoomEvent.ParticipantConnected, p => { count(); renderPeers(); addChat('', (p.name || p.identity) + ' 님 입장', false, true); });
    room.on(LK.RoomEvent.ParticipantDisconnected, p => { count(); peers.delete(p.identity); renderPeers(); addChat('', (p.name || p.identity) + ' 님 퇴장', false, true); });
    room.on(LK.RoomEvent.ParticipantPermissionsChanged, (prev, p) => { if (p === room.localParticipant || p?.isLocal) { if (role === 'student') onMyPermissions(); } else renderPeers(); });
    room.on(LK.RoomEvent.ActiveSpeakersChanged, () => renderPeers());
    room.on(LK.RoomEvent.TrackMuted, () => renderPeers()); room.on(LK.RoomEvent.TrackUnmuted, () => renderPeers());
    room.on(LK.RoomEvent.Disconnected, reason => {
        if (ended) return;
        if (reason === LK.DisconnectReason?.ROOM_DELETED) { classOver('수업이 끝났습니다. 잠시 뒤 교재 화면으로 돌아갑니다.'); return; }
        setStatus('연결 끊김 · 새로고침하세요', 'err');
    });
    room.on(LK.RoomEvent.Reconnecting, () => setStatus('다시 연결 중', 'warn'));
    room.on(LK.RoomEvent.Reconnected, () => { setStatus(role === 'teacher' ? '수업 중 (판서 송출)' : '강사 판서를 받는 중', 'on'); if (role === 'student') sendObj('ctl', { t: 'hello' }); });
    pullChat(); setInterval(pullChat, 15000);        // 최근 대화 불러오기 + 놓친 메시지 보충
    try { await room.connect(info.url, info.token); }
    catch (e) { setStatus('실시간 서버에 연결하지 못했습니다: ' + (e.message || e), 'err'); return; }
    count();
    setStatus(role === 'teacher' ? '수업 중 (판서 송출)' : '강사 판서를 받는 중', 'on');
    beat('on'); setInterval(() => { if (!ended) beat('on'); }, 20000);
    if (role === 'teacher') {
        setInterval(teacherTick, 250); setInterval(() => teacherView(), 1000); setInterval(teacherPen, 80); setInterval(teacherLaser, 50);
        setInterval(() => teacherView(true), 5000);        // 늦게 들어온 수강생도 따라오도록 5초마다 현재 화면 알림
        if (engineReady) onEngine();
        micBtn.hidden = false; adminBtn.hidden = false; admin.hidden = false; endBtn.hidden = false; if (isBoard) { boardSel.hidden = false; boardList(); }
        shareBtn.hidden = !(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);   // 휴대폰 등 화면 공유가 안 되는 기기는 숨김
        camBtn.hidden = !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
        if (nonce) { attA.hidden = false; attA.href = ajax + '?action=yj_live_attendance&course=' + encodeURIComponent(course) + '&_wpnonce=' + encodeURIComponent(nonce); }
        sendObj('ctl', { t: 'ask' });                     // 강사가 새로고침해도 수강생 상태(듣는 중·손 듦)를 다시 받는다
        renderPeers(); setInterval(renderPeers, 1000);
    } else {
        // 강사 화면을 받을 때까지 2초마다 다시 요청 (최대 30초)
        let tries = 0; const ask = setInterval(() => { if (want || ++tries > 15) { clearInterval(ask); return; } sendObj('ctl', { t: 'hello' }); }, 2000);
        sendObj('ctl', { t: 'hello' });
        listenBtn.hidden = false; handBtn.hidden = false; sendState();
        if (room.localParticipant.permissions?.canPublish) onMyPermissions();
    }
}
/* 수강생: 입장 전에 이름 받기 (다음부터는 기억한 이름으로 바로 입장, 바꾸려면 이름을 누름) */
function askName() {
    return new Promise(done => {
        const gate = el('div', 'yjl-gate'), f = el('form');
        const box = el('input'); box.type = 'text'; box.maxLength = 20; box.required = true; box.value = nick; box.placeholder = '예) 홍길동'; box.setAttribute('aria-label', '이름');
        const go = el('button', 'yjl-btn', '입장'); go.type = 'submit';
        f.append(el('h2', '', '이름을 적어 주세요'), el('p', '', '같은 계정으로 여러 명이 들어오므로, 적은 이름이 채팅·출석에 표시됩니다.'), box, go);
        gate.append(f); stage.style.position = 'relative'; stage.append(gate); setTimeout(() => box.focus(), 50);
        f.addEventListener('submit', e => {
            e.preventDefault();
            const v = box.value.replace(/[\u0000-\u001f\u007f<>"'`]+/g, '').trim().slice(0, 20); if (!v) { box.focus(); return; }
            nick = v; store.set('yjl-nick', v); gate.remove(); done();
        });
    });
}
who.addEventListener('click', async () => {
    if (role !== 'student' || ended) return;
    await askName(); addChat('', '이름을 "' + nick + '"(으)로 바꿨습니다. 새로고침하면 모두에게 새 이름으로 보입니다.', false, true); beat('on');
});
form.addEventListener('submit', e => {
    e.preventDefault(); const text = input.value.trim().slice(0, 500); if (!text || !room) return; input.value = '';
    // 나스에 먼저 저장(기록). 저장이 안 되면 예전처럼 바로 보내기만 한다.
    chatPost('yj_chat_send', { text }).then(j => { renderMsg(j.msg); sendObj('chat', { sync: j.msg.id, text }); })
        .catch(err => { sendObj('chat', { text }); addChat(myName, text, true, false); addChat('', '대화 기록에 저장하지 못했습니다: ' + (err.message || err), false, true); });
});
(async () => {
    if (app.dataset.teacher === '0' && !nick) await askName();     // 처음 들어온 수강생 기기만 이름을 묻는다
    connect();
})();
})();
