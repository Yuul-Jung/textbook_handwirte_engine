"""판서 Live: 강사가 부분판서 빈칸을 끼우고 쓸 때 수강생 화면에 그대로 보이는지(가짜 실시간 서버로 두 화면 연결)"""
import pathlib, sys, json
from playwright.sync_api import sync_playwright
FAKE=pathlib.Path('/home/claude/p2work/v66test/fake_lk.js').read_text()
LK=pathlib.Path('/tmp/lk/package/dist/livekit-client.umd.js').read_bytes()
ROOM=pathlib.Path(sys.argv[1]).read_bytes(); ENG=pathlib.Path('/home/claude/textbook_handwirte_engine/live/annotation-live.js').read_bytes()
BASE='http://127.0.0.1:8771'
with sync_playwright() as pw:
    b=pw.chromium.launch()
    def page(user,nick=None):
        c=b.new_context(viewport={'width':1400,'height':900});c.add_cookies([{'name':'stubuser','value':user,'url':BASE}])
        c.add_init_script(FAKE)
        if nick:c.add_init_script(f"localStorage.setItem('yjl-nick',{json.dumps(nick)})")
        c.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body=LK,content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'}))
        c.route('https://yuul-jung.github.io/**',lambda r:r.fulfill(body=ROOM if 'live-room' in r.request.url else ENG,content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'}))
        p=c.new_page();p.errs=[];p.on('pageerror',lambda e:p.errs.append(str(e)));return p
    # 같은 브라우저 안 BroadcastChannel은 같은 context끼리만 — 한 context에 두 페이지
    c=b.new_context(viewport={'width':1400,'height':900});c.add_init_script(FAKE)
    c.route('https://cdn.jsdelivr.net/**',lambda r:r.fulfill(body=LK,content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'}))
    c.route('https://yuul-jung.github.io/**',lambda r:r.fulfill(body=ROOM if 'live-room' in r.request.url else ENG,content_type='application/javascript',headers={'Access-Control-Allow-Origin':'*'}))
    c.add_cookies([{'name':'stubuser','value':'teacher','url':BASE}])
    t=c.new_page();t.errs=[];t.on('pageerror',lambda e:t.errs.append(str(e)))
    t.goto(BASE+'/live/?course=amd_soc_p1');t.wait_for_timeout(4000)
    tf=[f for f in t.frames if 'learn/courses' in f.url][0]
    print('강사 상태',t.evaluate("document.querySelector('.yjl-status').textContent"),'엔진',tf.evaluate('!!window.YJA_LIVE_ENGINE'))
    # 수강생: 같은 context(쿠키 공유)라 쿠키를 바꿔 새 페이지를 연다 → 서버는 요청마다 쿠키를 읽으므로 수강생으로 인식
    c.add_cookies([{'name':'stubuser','value':'student','url':BASE}])
    s=c.new_page();s.errs=[];s.on('pageerror',lambda e:s.errs.append(str(e)))
    s.add_init_script("localStorage.setItem('yjl-nick','홍길동')")
    s.goto(BASE+'/live/?course=amd_soc_p1');s.wait_for_timeout(5000)
    c.add_cookies([{'name':'stubuser','value':'teacher','url':BASE}])
    sf=[f for f in s.frames if 'learn/courses' in f.url][0]
    print('수강생 상태',s.evaluate("document.querySelector('.yjl-status').textContent"))
    off=t.evaluate("(()=>{const r=document.querySelector('.yjl-frame').getBoundingClientRect();return [r.left,r.top]})()")
    tf.evaluate("window.B=n=>[...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n)")
    tf.evaluate("document.querySelector('#overview figure').scrollIntoView({block:'center',behavior:'instant'})");t.wait_for_timeout(300)
    fr=tf.evaluate("(()=>{const r=document.querySelector('#overview figure').getBoundingClientRect();return [r.left,r.bottom]})()")
    tf.evaluate("B('부분판서').click()");t.mouse.click(off[0]+fr[0]+100,off[1]+fr[1]+3);t.wait_for_timeout(300)
    g=tf.evaluate("(()=>{const r=document.querySelector('.yja-gap').getBoundingClientRect();return [r.left,r.top]})()")
    t.mouse.move(off[0]+g[0]+60,off[1]+g[1]+80);t.mouse.down();t.mouse.move(off[0]+g[0]+400,off[1]+g[1]+160,steps=10);t.mouse.up()
    t.wait_for_timeout(3000)
    print('강사: 빈칸',tf.evaluate("document.querySelectorAll('.yja-gap').length"),'획',tf.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length"))
    print('수강생: 빈칸',sf.evaluate("document.querySelectorAll('.yja-gap').length"),'획',sf.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length"),'상태',s.evaluate("document.querySelector('.yjl-status').textContent"))
    print('오류',t.errs[:2],s.errs[:2])
