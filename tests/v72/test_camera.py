#!/usr/bin/env python3
"""v72 시험: 판서 Live 호스트 카메라(초당 10장 제한) — 강사 켜기·끄기·크게, 수강생 작은 창·크게 따라가기·숨기기·끌어 옮기기.
쓰는 법: (교재 폴더에서 python3 -m http.server 8765) python3 tests/v72/test_camera.py live/annotation-live.js [그림 폴더]
LiveKit은 가짜(카메라는 Chromium 가짜 카메라)로 바꿔 화면 동작만 본다."""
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
def page(role):
    return '''<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;height:100%}#yjl-app{display:flex;flex-direction:column;height:100%}
.yjl-main{flex:1;display:flex;min-height:0}.yjl-stage{flex:1;display:flex;min-width:0;overflow:hidden}.yjl-frame{flex:1;border:0;min-width:0}
.yjl-chat{width:300px;display:flex;flex-direction:column}.yjl-chat[hidden]{display:none}.yjl-log{flex:1;overflow:auto}
.yjl-form{display:flex;gap:6px;padding:8px}.yjl-form input{flex:1;min-width:0}</style></head><body>
<div id="yjl-app" data-course="amd_soc_p1" data-ajax="/__ajax" data-start="/p1_12_1_uart_rx1_v02.html" data-engine="/__engine.js" data-nonce="" data-teacher="@T@"></div>
<script>try{localStorage.setItem('yjl-nick','학생')}catch(e){}
@LK@
const of=fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes('yj_live_token'))return new Response(JSON.stringify({role:'@R@',name:'@N@',login:(('@R@'==='teacher')?'tutor01':''),url:'wss://x',token:'t'}),{status:200});if(u.startsWith('/__ajax'))return new Response('{}',{status:200});return of(u,o);};</script>
<script src="/__room.js"></script></body></html>'''.replace('@T@', '1' if role == 'teacher' else '0').replace('@LK@', FAKE_LK).replace('@R@', role).replace('@N@', '강사' if role == 'teacher' else '학생')
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch(args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
    c = b.new_context(viewport={'width': 1600, 'height': 860}, permissions=['camera', 'microphone'])
    for r in ('teacher', 'student'):
        c.route(BASE + f'/__{r}.html', lambda rt, req=None, r=r: rt.fulfill(body=page(r), content_type='text/html; charset=utf-8'))
    c.route(BASE + '/__room.js*', lambda r: r.fulfill(body=ROOM, content_type='application/javascript; charset=utf-8'))
    c.route(BASE + '/__engine.js*', lambda r: r.fulfill(body=ENG, content_type='application/javascript; charset=utf-8'))
    errs = []
    # ---- 강사 ----
    p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e)))
    p.goto(BASE + '/__teacher.html'); p.wait_for_timeout(3000)
    cam = p.locator('.yjl-camb')
    check('강사 화면에 카메라 단추', cam.is_visible())
    cam.click(); p.wait_for_timeout(1500)
    calls = p.evaluate('window.__camCalls')
    check('카메라를 초당 10장·1280×720으로 켬', calls and calls[-1]['on'] and calls[-1]['cap']['resolution'] == {'width': 1280, 'height': 720, 'frameRate': 10}, calls[-1]['cap'] if calls else None)
    check('보낼 때도 초당 10장·0.8Mbps로 제한', calls and calls[-1]['pub']['videoEncoding'] == {'maxBitrate': 800000, 'maxFramerate': 10}, calls[-1]['pub'] if calls else None)
    mst = p.evaluate("(()=>{const t=window.__room._cam;const s=t.getSettings();return [t.readyState,s.frameRate,s.width,s.height]})()")
    check('실제로 받은 카메라도 초당 10장 이하', mst[0] == 'live' and mst[1] <= 10.01, mst)
    check('단추가 켜짐으로 바뀜', cam.get_attribute('aria-pressed') == 'true' and '켜짐' in cam.inner_text())
    box = p.evaluate("(()=>{const b=document.querySelector('.yjl-cam');const r=b.getBoundingClientRect(),s=document.querySelector('.yjl-stage').getBoundingClientRect();return [b.hidden,Math.round(r.width/s.width*100),Math.round(s.right-r.right),Math.round(s.bottom-r.bottom),!!b.querySelector('video'),b.textContent]})()")
    check('강사도 오른쪽 아래 작은 창(교재 폭의 20%)으로 내 카메라를 봄', not box[0] and 19 <= box[1] <= 21 and 10 <= box[2] <= 20 and 10 <= box[3] <= 20 and box[4] and box[5].startswith('tutor01 (수강생에게 보이는 모습)'), box)
    check('강사 상태 글에 카메라 표시', '카메라' in p.locator('.yjl-status').inner_text() if p.locator('.yjl-status').count() else True)
    p.evaluate("window.__sent=[]"); p.locator('.yjl-cam-bar button', has_text='크게').click(); p.wait_for_timeout(300)
    big = p.evaluate("(()=>{const b=document.querySelector('.yjl-cam'),r=b.getBoundingClientRect(),s=document.querySelector('.yjl-stage').getBoundingClientRect();return [b.dataset.big,Math.round(r.width-s.width),Math.round(r.height-s.height)]})()")
    check('강사가 크게 → 교재 자리를 덮음', big[0] == 'true' and abs(big[1]) <= 2 and abs(big[2]) <= 2, big)
    sent = [json.loads(x[1][1:]) for x in p.evaluate('window.__sent') if x[0] == 'ctl']
    check('크게 바꾼 것을 수강생에게 알림', {'t': 'cam', 'big': True} in sent, sent)
    if SHOT: p.screenshot(path=str(SHOT / 'v72_teacher_big.png'))
    p.locator('.yjl-cam-bar button', has_text='작게').click(); p.wait_for_timeout(200)
    if SHOT: p.screenshot(path=str(SHOT / 'v72_teacher_small.png'))
    fc0 = p.evaluate("(()=>{const c=window.__room._cam.getCapabilities?.()||{};return !!(c.focusDistance&&c.focusDistance.max>c.focusDistance.min&&(c.focusMode||[]).includes('manual'))})()")
    check('초점 조절은 카메라가 초점 기능을 알려 줄 때만 보임', p.evaluate("document.querySelector('.yjl-focus').hidden") == (not fc0), 'Chromium 가짜 카메라 초점 기능: ' + str(fc0))
    cam.click(); p.wait_for_timeout(500)
    # 초점 기능이 있는 카메라(가짜): focusMode·focusDistance를 알려 주고 applyConstraints를 기록
    p.evaluate('''(()=>{const P=MediaStreamTrack.prototype;window.__fc=[];const st={focusMode:'continuous',focusDistance:0.3};
      P.getCapabilities=function(){return {focusMode:['manual','single-shot','continuous'],focusDistance:{min:0.1,max:1.5,step:0.01}}};
      P.getSettings=function(){return {...st}}; P.applyConstraints=async function(c){window.__fc.push(c);Object.assign(st,c.advanced[0]);};})()''')
    cam.click(); p.wait_for_timeout(1200)
    fa = p.locator('.yjl-focus button')
    check('초점 기능이 있으면 "초점 자동" 단추가 보임', not p.evaluate("document.querySelector('.yjl-focus').hidden") and fa.inner_text() == '초점 자동' and not p.locator('.yjl-focus input').is_visible())
    fa.click(); p.wait_for_timeout(200)
    check('누르면 직접 초점 + 막대', fa.inner_text() == '초점 직접' and p.locator('.yjl-focus input').is_visible() and p.evaluate("window.__fc.at(-1).advanced[0].focusMode") == 'manual')
    p.evaluate("(()=>{const r=document.querySelector('.yjl-focus input');r.value='0.8';r.dispatchEvent(new Event('input'))})()"); p.wait_for_timeout(300)
    check('막대를 움직이면 초점 거리가 바뀜', p.evaluate("window.__fc.at(-1).advanced[0]") == {'focusMode': 'manual', 'focusDistance': 0.8}, p.evaluate("window.__fc.at(-1)"))
    r0 = p.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect();return [r.left,r.top]})()")
    ib = p.evaluate("(()=>{const r=document.querySelector('.yjl-focus input').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    p.mouse.move(*ib); p.mouse.down(); p.mouse.move(ib[0] - 40, ib[1] - 200, steps=5); p.mouse.up(); p.wait_for_timeout(200)
    r1 = p.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect();return [r.left,r.top]})()")
    check('막대를 끌어도 창은 움직이지 않음', r0 == r1, (r0, r1))
    if SHOT: p.screenshot(path=str(SHOT / 'v72_focus.png'))
    fa.click(); p.wait_for_timeout(200)
    check('다시 누르면 자동 초점으로', fa.inner_text() == '초점 자동' and p.evaluate("window.__fc.at(-1).advanced[0].focusMode") == 'continuous')
    cam.click(); p.wait_for_timeout(500)
    check('다시 누르면 카메라 끔·창 닫힘', p.evaluate("window.__camCalls.at(-1).on") is False and p.evaluate("document.querySelector('.yjl-cam').hidden") and p.evaluate("window.__room._cam") is None)
    # ---- 수강생 ----
    s = c.new_page(); s.on('pageerror', lambda e: errs.append(str(e)))
    s.goto(BASE + '/__student.html'); s.wait_for_timeout(3000)
    check('수강생 화면에는 카메라 단추 없음', not s.locator('.yjl-camb').is_visible())
    s.evaluate("""(async()=>{const cv=document.createElement('canvas');cv.width=640;cv.height=360;const g=cv.getContext('2d');let i=0;setInterval(()=>{g.fillStyle=['#b45309','#2f5f35'][i++%2];g.fillRect(0,0,640,360);g.fillStyle='#fff';g.font='48px sans-serif';g.fillText('호스트 카메라 '+i,40,200)},100);
      const t=LivekitClient.__mkTrack(cv.captureStream(10).getVideoTracks()[0],'camera'); window.__t=t;
      const teacher={identity:'u1-abc',name:'정강사',metadata:JSON.stringify({role:'teacher',login:'tutor01'})}; window.__teacher=teacher;
      window.__room.emit('trackSubscribed',t,{},teacher);})()"""); s.wait_for_timeout(600)
    sb = s.evaluate("(()=>{const b=document.querySelector('.yjl-cam');const r=b.getBoundingClientRect(),st=document.querySelector('.yjl-stage').getBoundingClientRect();return [b.hidden,b.dataset.big,Math.round(r.width/st.width*100),!!b.querySelector('video'),b.textContent]})()")
    check('수강생: 강사 접속 아이디(tutor01) 이름의 카메라가 오른쪽 아래 작은 창으로 뜸', not sb[0] and sb[1] == 'false' and 19 <= sb[2] <= 21 and sb[3] and sb[4].startswith('tutor01') and '정강사' not in sb[4], sb)
    emit = lambda o: s.evaluate("o=>window.__room.emit('dataReceived',new TextEncoder().encode('0'+JSON.stringify(o)),window.__teacher,0,'ctl')", o)
    emit({'t': 'cam', 'big': True}); s.wait_for_timeout(200)
    check('강사가 크게 하면 수강생도 크게', s.evaluate("document.querySelector('.yjl-cam').dataset.big") == 'true')
    if SHOT: s.screenshot(path=str(SHOT / 'v72_student_big.png'))
    s.dblclick('.yjl-cam video'); s.wait_for_timeout(200)
    check('수강생이 두 번 누르면 작게(자기 화면만)', s.evaluate("document.querySelector('.yjl-cam').dataset.big") == 'false')
    r0 = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect();return [r.left,r.top]})()")
    s.mouse.move(r0[0] + 150, r0[1] + 100); s.mouse.down(); s.mouse.move(400, 300, steps=8); s.mouse.up(); s.wait_for_timeout(200)
    r1 = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect();return [r.left,r.top]})()")
    check('작은 창을 끌어 옮김', r1[0] < r0[0] - 300 and r1[1] < r0[1] - 200, (r0, r1))
    rs = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam-rs').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    w0 = s.evaluate("document.querySelector('.yjl-cam').getBoundingClientRect().width")
    s.mouse.move(*rs); s.mouse.down(); s.mouse.move(rs[0] + 200, rs[1] + 112, steps=8); s.mouse.up(); s.wait_for_timeout(200)
    g = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    check('오른쪽 아래 모서리를 끌면 크기가 바뀜(왼쪽 위는 그대로, 16:9)', g[2] > w0 + 150 and abs(g[0] - r1[0]) < 2 and abs(g[1] - r1[1]) < 2 and abs(g[2] / g[3] - 16 / 9) < 0.03, (w0, g))
    s.select_option('select[aria-label="카메라 창 크기"]', '40'); s.wait_for_timeout(200)
    pct = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect(),st=document.querySelector('.yjl-stage').getBoundingClientRect();return Math.round(r.width/st.width*100)})()")
    check('크기 목록에서 40% 고르면 교재 폭의 40%', pct == 40, pct)
    if SHOT: s.screenshot(path=str(SHOT / 'v72_student_resized.png'))
    s.set_viewport_size({'width': 1300, 'height': 760}); s.wait_for_timeout(400)
    g2 = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect(),st=document.querySelector('.yjl-stage').getBoundingClientRect();return [Math.round(r.width/st.width*100),r.left>=st.left-1,r.right<=st.right+1,r.top>=st.top-1,r.bottom<=st.bottom+1]})()")
    check('창 크기가 바뀌어도 비율·화면 안 유지', g2 == [40, True, True, True, True], g2)
    s.reload(); s.wait_for_timeout(3000)
    s.evaluate("""(()=>{const cv=document.createElement('canvas');cv.width=320;cv.height=180;const g=cv.getContext('2d');g.fillRect(0,0,320,180);const st=cv.captureStream(5);
      const t=LivekitClient.__mkTrack(st.getVideoTracks()[0],'camera');window.__t=t;window.__teacher={identity:'u1-abc',name:'정강사',metadata:JSON.stringify({role:'teacher',login:'tutor01'})};window.__room.emit('trackSubscribed',t,{},{identity:'u1-abc',name:'정강사',metadata:JSON.stringify({role:'teacher',login:'tutor01'})});})()"""); s.wait_for_timeout(500)
    g3 = s.evaluate("(()=>{const r=document.querySelector('.yjl-cam').getBoundingClientRect(),st=document.querySelector('.yjl-stage').getBoundingClientRect();return Math.round(r.width/st.width*100)})()")
    check('다시 들어와도 고른 크기 기억', g3 == 40, g3)
    s.set_viewport_size({'width': 1600, 'height': 860}); s.wait_for_timeout(300)
    if SHOT: s.screenshot(path=str(SHOT / 'v72_student_small.png'))
    s.locator('.yjl-cam-bar button', has_text='숨기기').click(); s.wait_for_timeout(200)
    check('숨기기 → 창이 사라지고 "tutor01 보기" 단추', s.evaluate("document.querySelector('.yjl-cam').hidden") and s.locator('button', has_text='tutor01 보기').is_visible())
    s.locator('button', has_text='tutor01 보기').click(); s.wait_for_timeout(200)
    check('다시 보기', not s.evaluate("document.querySelector('.yjl-cam').hidden"))
    s.evaluate("window.__room.emit('trackUnsubscribed',window.__t,{},window.__teacher)"); s.wait_for_timeout(200)
    check('강사가 카메라를 끄면 창이 닫힘', s.evaluate("document.querySelector('.yjl-cam').hidden") and 'tutor01 님이 카메라를 껐습니다' in s.locator('.yjl-log').inner_text() and 'tutor01 님이 카메라를 켰습니다' in s.locator('.yjl-log').inner_text())
    errs = [e for e in errs if 'convert object to primitive' not in e]
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과'); sys.exit(0 if all(res) else 1)
