#!/usr/bin/env python3
"""v73 시험: 칠판강의(강좌 없이 판서노트만, 나스 /live/?course=board) — 강사·수강생 화면.
쓰는 법: (아무 폴더에서 python3 -m http.server 8765) python3 tests/v73/test_board.py live/annotation-live.js [그림 폴더]
LiveKit·나스 응답은 가짜. 칠판 쪽은 나스(yj-live-class board_page)와 같은 빈 쪽."""
import sys, pathlib, json
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).parents[2]
ENG = pathlib.Path(sys.argv[1]).read_text(); ROOM = root.joinpath('live/live-room.js').read_text()
SHOT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
BASE = 'http://127.0.0.1:8765'
FAKE_LK = r'''
const ev = { TrackSubscribed:'trackSubscribed', TrackUnsubscribed:'trackUnsubscribed', LocalTrackUnpublished:'localTrackUnpublished', DataReceived:'dataReceived',
  ParticipantConnected:'participantConnected', ParticipantDisconnected:'participantDisconnected', ParticipantPermissionsChanged:'participantPermissionsChanged',
  ActiveSpeakersChanged:'activeSpeakersChanged', TrackMuted:'trackMuted', TrackUnmuted:'trackUnmuted', Disconnected:'disconnected', Reconnecting:'reconnecting', Reconnected:'reconnected' };
const mkTrack = (mst, source) => ({ source, kind: 'video', mediaStreamTrack: mst, _els: [],
  attach() { const v = document.createElement('video'); v.srcObject = new MediaStream([mst]); v.play?.().catch(()=>{}); this._els.push(v); return v; },
  detach() { const e = this._els; this._els = []; return e; } });
window.__camCalls = []; window.__sent = [];
class Room { constructor(o){ this.opts=o; this.h={}; this.state='new'; this.remoteParticipants=new Map(); window.__room=this;
    const self=this; this.localParticipant={ permissions:{canPublish:true}, identity:'me',
      async publishData(b,o){ window.__sent.push([o.topic,new TextDecoder().decode(b)]); },
      async setMicrophoneEnabled(){}, async setScreenShareEnabled(){},
      getTrackPublication(){ return null; },
      async setCameraEnabled(on,cap,pub){ window.__camCalls.push({on,cap,pub});
        if(on){ const st=await navigator.mediaDevices.getUserMedia({video:{width:cap.resolution.width,height:cap.resolution.height,frameRate:cap.resolution.frameRate,...(cap.deviceId?{deviceId:cap.deviceId}:{})}});
          self._cam=st.getVideoTracks()[0]; return { track: mkTrack(self._cam,'camera') }; }
        if(self._cam){ self._cam.stop(); self._cam=null; } return null; } }; }
  on(e,f){ (this.h[e]=this.h[e]||[]).push(f); return this; } emit(e,...a){ for(const f of this.h[e]||[]) f(...a); }
  async connect(){ this.state='connected'; } disconnect(){ this.state='disconnected'; }
  async switchActiveDevice(k,id){ window.__switched=id; } getActiveDevice(){ return ''; } }
window.LivekitClient = { Room, RoomEvent: ev, Track: { Source: { Camera:'camera', ScreenShare:'screen_share', Microphone:'microphone' } }, DisconnectReason: { ROOM_DELETED: 9 }, AudioPresets: {} ,
  __mkTrack: mkTrack };
'''
BOARD = ('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  '<title>칠판강의</title><style>html,body{margin:0;background:#fff;color:#2a1f14;font:15px/1.6 system-ui,sans-serif}main{max-width:900px;margin:0 auto;padding:40px 24px}h2{margin:0 0 8px}</style></head><body>'
  '<main><section id="board"><h2>칠판강의</h2><p>강좌 없이 판서노트로 하는 수업입니다. 강사가 칠판(판서노트)에 쓰는 내용이 그대로 보입니다.</p></section></main></body></html>')
def page(role):
    return '''<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;height:100%}#yjl-app{display:flex;flex-direction:column;height:100%}
.yjl-main{flex:1;display:flex;min-height:0}.yjl-stage{flex:1;display:flex;min-width:0;overflow:hidden}.yjl-frame{flex:1;border:0;min-width:0}
.yjl-chat{width:300px;display:flex;flex-direction:column}.yjl-chat[hidden]{display:none}.yjl-log{flex:1;overflow:auto}
.yjl-form{display:flex;gap:6px;padding:8px}.yjl-form input{flex:1;min-width:0}</style></head><body>
<div id="yjl-app" data-course="board" data-ajax="/__ajax" data-start="/__board.html?s=1796999000" data-leave="/learn/" data-board="1" data-engine="/__engine.js" data-nonce="" data-teacher="@T@"></div>
<script>try{localStorage.setItem('yjl-nick','학생')}catch(e){}
@LK@
const of=fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes('yj_live_token'))return new Response(JSON.stringify({role:'@R@',name:'@N@',login:'',url:'wss://x',token:'t'}),{status:200});if(u.includes('yj_live_board_list'))return new Response(JSON.stringify({boards:[{s:1796999000,name:'2026-12-11_2',time:'23:43',now:true},{s:1796990000,name:'2026-12-11_1',time:'21:13',now:false}]}),{status:200});if(u.startsWith('/__ajax'))return new Response('{}',{status:200});return of(u,o);};</script>
<script src="/__room.js"></script></body></html>'''.replace('@T@', '1' if role == 'teacher' else '0').replace('@LK@', FAKE_LK).replace('@R@', role).replace('@N@', '강사' if role == 'teacher' else '학생')
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={'width': 1600, 'height': 860}); errs = []
    for r in ('teacher', 'student'):
        c.route(BASE + f'/__{r}.html', lambda rt, req=None, r=r: rt.fulfill(body=page(r), content_type='text/html; charset=utf-8'))
    c.route(BASE + '/__board.html*', lambda r: r.fulfill(body=BOARD, content_type='text/html; charset=utf-8'))
    c.route(BASE + '/__room.js*', lambda r: r.fulfill(body=ROOM, content_type='application/javascript; charset=utf-8'))
    c.route(BASE + '/__engine.js*', lambda r: r.fulfill(body=ENG, content_type='application/javascript; charset=utf-8'))
    # ---- 강사 ----
    p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(BASE + '/__teacher.html'); p.wait_for_timeout(5000)
    f = [x for x in p.frames if '__board' in x.url][0]
    check('제목이 칠판강의', p.locator('.yjl-title').inner_text().startswith('칠판강의'))
    check('나가기는 교육자료 첫 화면으로', p.locator('.yjl-leave').get_attribute('href') == '/learn/')
    check('판서 엔진이 켜짐', f.evaluate("!!window.YJA_LIVE_ENGINE"))
    check('강사 화면에서 판서노트(칠판)가 저절로 열림', f.evaluate("(()=>{const b=document.querySelector('.yja-board');return !!b&&!b.hidden})()"))
    hid = f.evaluate("""(()=>{const v=e=>e&&getComputedStyle(e).display!=='none';const q=l=>[...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===l);return [v(document.querySelector('.yja-board-back')),v(q('판서노트')),v(q('부분판서')),v(q('펜'))]})()""")
    check('교재로 돌아가기·판서노트·부분판서 단추는 감춤, 펜은 보임', hid == [False, False, False, True], hid)
    f.evaluate("document.querySelector('.yja-ui').dataset.yjaEdgeOpen"); p.mouse.move(650, 30); p.wait_for_timeout(800)
    box = p.evaluate("(()=>{const r=document.querySelector('.yjl-frame').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    x0, y0 = box[0] + box[2] * 0.3, box[1] + box[3] * 0.5
    n0 = f.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    p.mouse.move(x0, y0); p.mouse.down(); p.mouse.move(x0 + 200, y0 + 40, steps=8); p.mouse.up(); p.wait_for_timeout(500)
    check('칠판에 판서 됨', f.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length") == n0 + 1)
    nav = f.evaluate("(()=>{const n=document.querySelector('.yja-board-nav').getBoundingClientRect(),u=document.querySelector('.yja-ui').getBoundingClientRect();return [Math.round(n.top),Math.round(u.bottom)]})()")
    check('판서노트 위쪽 줄(쪽 고르기·저장)이 도구함에 가려지지 않음', nav[0] >= nav[1], nav)
    if SHOT: p.screenshot(path=str(SHOT / 'v73_board_teacher.png'))
    sel = p.locator('select[aria-label="지난 칠판 불러오기"]')
    check('강사 화면에 지난 칠판 불러오기 목록', sel.is_visible())
    p.wait_for_timeout(500)
    opts = p.evaluate("[...document.querySelectorAll('select[aria-label=\"지난 칠판 불러오기\"] option')].map(o=>o.textContent)")
    check('이름은 날짜_번호, 이번 수업·보는 중 표시', opts[1:] == ['2026-12-11_2 (23:43 · 이번 수업) ✓ 보는 중', '2026-12-11_1 (21:13)'], opts)
    check('제목에 지금 칠판 이름', p.locator('.yjl-title').inner_text() == '칠판강의 · 2026-12-11_2')
    p.route(BASE + '/live/board/*', lambda r: r.fulfill(body=BOARD, content_type='text/html; charset=utf-8'))
    sel.select_option('1796990000'); p.wait_for_timeout(4000)
    f2 = [x for x in p.frames if 's=1796990000' in x.url]
    check('고르면 그 칠판(지난 수업)으로 바뀜', bool(f2) and f2[0].evaluate("(()=>{const b=document.querySelector('.yja-board');return !!b&&!b.hidden})()"))
    check('제목이 고른 칠판 이름으로', p.locator('.yjl-title').inner_text() == '칠판강의 · 2026-12-11_1', p.locator('.yjl-title').inner_text())
    check('채팅에 불러온 칠판 알림', '2026-12-11_1 칠판을 열었습니다' in p.locator('.yjl-log').inner_text())
    if SHOT: p.screenshot(path=str(SHOT / 'v73_board_load.png'))
    # ---- 수강생 ----
    s = c.new_page(); s.on('pageerror', lambda e: errs.append(str(e)))
    s.goto(BASE + '/__student.html'); s.wait_for_timeout(5000)
    sf = [x for x in s.frames if '__board' in x.url][0]
    check('수강생 화면도 제목 칠판강의', s.locator('.yjl-title').inner_text() == '칠판강의')
    s.evaluate("""(()=>{const teacher={identity:'T',name:'강사',metadata:JSON.stringify({role:'teacher'})};
      window.__room.emit('dataReceived',new TextEncoder().encode('0'+JSON.stringify({t:'view',path:'/__board.html?s=1796999000',y:0,sy:0,w:1300,h:830,board:true})),teacher,0,'view');})()""")
    s.wait_for_timeout(1500)
    check('강사가 칠판을 열면 수강생 화면도 칠판', sf.evaluate("(()=>{const b=document.querySelector('.yja-board');return !!b&&!b.hidden})()"))
    check('수강생 화면에 교재로 돌아가기 단추 없음', sf.evaluate("(()=>{const e=document.querySelector('.yja-board-back');return !e||getComputedStyle(e).display==='none'})()"))
    if SHOT: s.screenshot(path=str(SHOT / 'v73_board_student.png'))
    errs = [e for e in errs if 'convert object to primitive' not in e]
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과'); sys.exit(0 if all(res) else 1)
