#!/usr/bin/env python3
"""판서 Live 강사 화면: 도구함을 연 채로 두면 화면이 떨리지 않는지(배율·폭·교재 칸 폭이 매 프레임 그대로인지).
v67까지는 화면 배율 125%(1536×864 등)에서 도구함 zoom·폭과 교재 칸 폭이 초당 10번 넘게 오갔다.
쓰는 법: (p2work/v63test 에서 php -S 127.0.0.1:8771 router.php) python3 tests/v68/test_no_jitter.py live/live-room.js"""
import pathlib, sys
from playwright.sync_api import sync_playwright
FAKE = pathlib.Path(__file__).parents[1].joinpath('v66/fake_lk.js').read_text()
LK = pathlib.Path('/tmp/lk/package/dist/livekit-client.umd.js').read_bytes()
ROOM = pathlib.Path(sys.argv[1]).read_bytes(); ENG = pathlib.Path(__file__).parents[2].joinpath('live/annotation-live.js').read_bytes()
BASE = 'http://127.0.0.1:8771'
LOG = """window.__log=[];(function tick(){const u=document.querySelector('.yja-ui');const r=u.getBoundingClientRect();
window.__log.push([u.style.zoom,Math.round(r.width*10),Math.round(r.left*10),innerWidth,u.style.getPropertyValue('--yja-wide-w'),u.dataset.yjaEdgeOpen]);
if(window.__log.length<120)requestAnimationFrame(tick);})()"""
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for W, H, dpr in [(1536, 864, 1.25), (1366, 768, 1.25), (1280, 720, 1.5), (1600, 900, 1)]:
        c = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=dpr); c.add_init_script(FAKE)
        c.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(body=LK, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
        c.route('https://yuul-jung.github.io/**', lambda r: r.fulfill(body=ROOM if 'live-room' in r.request.url else ENG, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
        c.add_cookies([{'name': 'stubuser', 'value': 'teacher', 'url': BASE}])
        t = c.new_page(); errs = []; t.on('pageerror', lambda e: errs.append(str(e)))
        t.goto(BASE + '/live/?course=amd_soc_p1'); t.wait_for_timeout(4000)
        tf = [f for f in t.frames if 'learn/courses' in f.url][0]
        f0 = t.evaluate("(()=>{const r=document.querySelector('.yjl-frame').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
        t.mouse.move(f0[0] + f0[2] / 2, f0[1] + f0[3] / 2); t.mouse.move(f0[0] + f0[2] - 3, f0[1] + f0[3] / 2, steps=3); t.wait_for_timeout(1500)
        # 도구함 위에서 펜 버튼을 누른 뒤(크기 다시 맞춤이 일어남) 프레임마다 기록
        tf.evaluate("[...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')==='펜').click()"); t.wait_for_timeout(400)
        tf.evaluate(LOG); t.wait_for_timeout(2200)
        log = tf.evaluate('window.__log'); states = sorted(set(tuple(x) for x in log))
        tag = f'{W}×{H} 배율 {int(dpr * 100)}%'
        check(tag + ' 도구함 열림', all(x[5] == 'true' for x in log))
        check(tag + ' 2초 동안 떨림 없음(배율·폭·교재 칸 폭 그대로)', len(states) == 1, states[:3])
        fit = tf.evaluate("(()=>{const u=document.querySelector('.yja-ui'),r=u.getBoundingClientRect();return r.bottom<=innerHeight+1&&(u.scrollHeight<=u.clientHeight+1||u.style.zoom==='0.8')})()")
        check(tag + ' 도구함이 화면 안에 있음(최소 0.8배에서만 안쪽 스크롤)', fit)
        check(tag + ' 페이지 오류 없음', not errs, errs[:2])
        c.close()
    b.close()
print(f'\n{sum(res)}/{len(res)} 통과'); sys.exit(0 if all(res) else 1)
