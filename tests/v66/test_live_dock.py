#!/usr/bin/env python3
"""판서 Live 강사 화면: 판서 도구함이 열리면 교재가 아니라 채팅 칸을 덮는지(넓은 도구함), 교재 배치는 그대로인지, 닫으면 돌아오는지.
쓰는 법: (p2work/v63test 에서 php -S 127.0.0.1:8771 router.php) python3 tests/v66/test_live_dock.py live/live-room.js"""
import pathlib, sys, json
from playwright.sync_api import sync_playwright
FAKE = pathlib.Path(__file__).with_name('fake_lk.js').read_text()
LK = pathlib.Path('/tmp/lk/package/dist/livekit-client.umd.js').read_bytes()
ROOM = pathlib.Path(sys.argv[1]).read_bytes(); ENG = pathlib.Path(__file__).parents[2].joinpath('live/annotation-live.js').read_bytes()
BASE = 'http://127.0.0.1:8771'; SHOT = sys.argv[2] if len(sys.argv) > 2 else None
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={'width': 1600, 'height': 900}); c.add_init_script(FAKE)
    c.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(body=LK, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
    c.route('https://yuul-jung.github.io/**', lambda r: r.fulfill(body=ROOM if 'live-room' in r.request.url else ENG, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
    c.add_cookies([{'name': 'stubuser', 'value': 'teacher', 'url': BASE}])
    t = c.new_page(); errs = []; t.on('pageerror', lambda e: errs.append(str(e)))
    t.goto(BASE + '/live/?course=amd_soc_p1'); t.wait_for_timeout(4000)
    tf = [f for f in t.frames if 'learn/courses' in f.url][0]
    R = lambda sel: t.evaluate(f"(()=>{{const r=document.querySelector({json.dumps(sel)}).getBoundingClientRect();return [r.left,r.top,r.width,r.height];}})()")
    FR = lambda sel: tf.evaluate(f"(()=>{{const r=document.querySelector({json.dumps(sel)}).getBoundingClientRect();return [r.left,r.top,r.width,r.height];}})()")
    check('강사 엔진 켜짐', tf.evaluate('!!window.YJA_LIVE_ENGINE'))
    f0 = R('.yjl-frame'); side = R('.yjl-side'); main0 = FR('main, .main, article, #overview')
    check('도구함 넓은 모양(채팅 칸 폭에 맞춤)', tf.evaluate("document.querySelector('.yja-ui').dataset.wide") == 'true')
    # 오른쪽 끝(교재와 채팅 경계)에 펜을 가져가 연다
    t.mouse.move(f0[0] + f0[2] - 30, f0[1] + 300); t.mouse.move(f0[0] + f0[2] - 3, f0[1] + 300, steps=5); t.wait_for_timeout(1200)
    f1 = R('.yjl-frame'); ui = FR('.yja-ui'); main1 = FR('main, .main, article, #overview')
    check('열리면 교재 화면이 채팅 칸 쪽으로 넓어짐', abs((f1[2] - f0[2]) - side[2]) < 4, (round(f0[2]), round(f1[2]), round(side[2])))
    uil = f1[0] + ui[0]; uir = uil + ui[2]
    check('도구함이 채팅 칸 위에 있음', uil >= side[0] - 2 and uir <= side[0] + side[2] + 1, (round(uil), round(uir), round(side[0]), round(side[0] + side[2])))
    check('도구함 폭 ≈ 채팅 칸 폭', abs(ui[2] - (side[2] - 18)) < 6, (round(ui[2]), round(side[2])))
    check('교재 배치(본문 위치·폭) 그대로', abs(main1[0] - main0[0]) < 1 and abs(main1[2] - main0[2]) < 1, (main0[:3], main1[:3]))
    check('도구 칸 5열', tf.evaluate("getComputedStyle(document.querySelector('.yja-tool-grid')).gridTemplateColumns.split(' ').length") == 5)
    check('도구함 스크롤 없이 다 보임', tf.evaluate("(()=>{const u=document.querySelector('.yja-ui');return u.scrollHeight<=u.clientHeight+1})()"))
    if SHOT: t.screenshot(path=SHOT)
    # 열린 채로 교재에 판서 → 저장값 폭 기준은 교재 폭
    w_view = t.evaluate("innerWidth")  # 화면 확인용
    tf.evaluate("[...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')==='펜').click()")
    n_before = tf.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    x = f1[0] + main1[0] + 80; y = f1[1] + 400
    t.mouse.move(x, y); t.mouse.down(); t.mouse.move(x + 200, y + 10, steps=8); t.mouse.up(); t.wait_for_timeout(300)
    n_open = tf.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    # 교재 쪽으로 펜을 옮겨 두면 잠시 뒤 도구함이 닫히고 원래 폭으로
    t.mouse.move(f0[0] + 300, f0[1] + 500, steps=5); t.wait_for_timeout(7500)
    f2 = R('.yjl-frame')
    check('닫히면 원래 폭', abs(f2[2] - f0[2]) < 2 and not tf.evaluate("!!document.getElementById('yjl-dock-pad')"), (round(f2[2]), round(f0[2])))
    n_closed = tf.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    check('열린 동안 쓴 판서가 닫은 뒤에도 보임', n_open == n_before + 1 and n_closed == n_open, (n_before, n_open, n_closed))
    # 채팅 칸을 닫으면 넓은 모양을 쓰지 않음
    t.evaluate("[...document.querySelectorAll('.yjl-btn')].find(b=>b.textContent.trim()==='채팅')?.click()")
    t.evaluate("[...document.querySelectorAll('.yjl-btn')].find(b=>b.textContent.trim()==='참여자 관리')?.click()"); t.wait_for_timeout(300)
    if t.evaluate("document.querySelector('.yjl-side').hidden"):
        check('채팅·참여자 칸을 닫으면 넓은 모양 끔', tf.evaluate("document.querySelector('.yja-ui').dataset.wide") == 'false')
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과')
sys.exit(0 if all(res) else 1)
