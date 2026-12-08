#!/usr/bin/env python3
"""v71 시험: 위쪽 얇은 도구함 · 고정 단추 · 판서 Live 채팅 입력 줄이 도구함에 가려지지 않음.
쓰는 법: (교재 폴더에서 python3 -m http.server 8765) python3 tests/v71/test_top_pin.py live/annotation-live.js [그림 폴더]"""
import sys, pathlib, re
from playwright.sync_api import sync_playwright
root = pathlib.Path(__file__).parents[2]
ENG = pathlib.Path(sys.argv[1]).read_text(); ROOM = root.joinpath('live/live-room.js').read_text()
SHOT = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
BASE = 'http://127.0.0.1:8765'; LESSON = BASE + '/p1_12_1_uart_rx1_v02.html'
# 나스 /live/ 쪽을 흉내 낸 수업 화면(LiveKit·나스 응답은 가짜, 강사로 입장)
LIVE = '''<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;height:100%}#yjl-app{display:flex;flex-direction:column;height:100%}
.yjl-main{flex:1;display:flex;min-height:0}.yjl-stage{flex:1;display:flex;min-width:0;overflow:hidden}.yjl-frame{flex:1;border:0;min-width:0}
.yjl-chat{width:300px;display:flex;flex-direction:column}.yjl-chat[hidden]{display:none}.yjl-log{flex:1;overflow:auto}
.yjl-form{display:flex;gap:6px;padding:8px}.yjl-form input{flex:1;min-width:0;padding:7px 9px}</style></head><body>
<div id="yjl-app" data-course="amd_soc_p1" data-ajax="/__ajax" data-start="/p1_12_1_uart_rx1_v02.html" data-engine="/__engine.js" data-nonce="" data-teacher="1"></div>
<script>const any=()=>new Proxy(function(){},{get:(t,k)=>k==='then'?undefined:any(),apply:()=>any(),construct:()=>any()});window.LivekitClient=any();
const of=fetch;window.fetch=async(u,o)=>{u=String(u);if(u.includes('yj_live_token'))return new Response(JSON.stringify({role:'teacher',name:'강사'}),{status:200});if(u.startsWith('/__ajax'))return new Response('{}',{status:200});return of(u,o);};</script>
<script src="/__room.js"></script></body></html>'''
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={'width': 1600, 'height': 860}); errs = []
    c.route(BASE + '/__live.html', lambda r: r.fulfill(body=LIVE, content_type='text/html; charset=utf-8'))
    c.route(BASE + '/__room.js*', lambda r: r.fulfill(body=ROOM, content_type='application/javascript; charset=utf-8'))
    c.route(BASE + '/__engine.js*', lambda r: r.fulfill(body=ENG, content_type='application/javascript; charset=utf-8'))
    p = c.new_page(); p.on('pageerror', lambda e: errs.append(str(e)))
    def start(clear=True, width=1600):
        p.set_viewport_size({'width': width, 'height': 860}); p.goto(LESSON)
        if clear: p.evaluate('localStorage.clear()')
        p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.wait_for_timeout(400)
    U = lambda js: p.evaluate("(()=>{const u=document.querySelector('.yja-ui');" + js + "})()")
    head = lambda n: p.evaluate(f"[...document.querySelectorAll('.yja-sec-head')].find(h=>h.textContent.startsWith('{n}')).click()")
    # 1) 기본 위치 = 위쪽, 한 줄로 얇게
    start(width=1300)
    check('기본 위치는 위쪽', U("return u.dataset.dock") == 'top')
    p.mouse.move(650, 2); p.wait_for_timeout(800)
    r = U("const r=u.getBoundingClientRect();return [r.top,r.height,r.width]")
    check('맨 위(6px 띄움)에 펼쳐짐', U("return u.dataset.yjaEdgeOpen") == 'true' and 0 <= r[0] <= 8, r)
    check('교재 폭 1300px에서 한 줄(높이 44px 이하)', r[1] <= 44, r)
    check('색 8개는 줄에 바로 보임', p.evaluate("[...document.querySelectorAll('.yja-sec[data-sec=color] .yja-swatches button')].filter(b=>b.getBoundingClientRect().width>0).length") == 8)
    # 2) 칸은 아래로 펼쳐지는 작은 창, 하나만, 밖을 누르면 닫힘
    head('도형'); vis = p.evaluate("getComputedStyle(document.querySelector('.yja-sec[data-sec=shape] .yja-sec-body')).display")
    check('도형 이름 누르면 둘째 줄이 펼쳐짐', vis == 'flex', vis)
    head('회로'); open_ = p.evaluate("[...document.querySelectorAll('.yja-sec[data-pop=true]')].map(b=>b.dataset.sec)")
    check('한 번에 하나만 열림', open_ == ['sym'], open_)
    br = p.evaluate("(()=>{const r=document.querySelector('.yja-sec[data-sec=sym] .yja-sec-body').getBoundingClientRect(),u=document.querySelector('.yja-ui').getBoundingClientRect();return [r.top,r.left,r.right,r.height,u.bottom,u.left,u.right]})()")
    check('둘째 줄은 도구 줄 바로 아래(간격 8px 이하), 같은 폭', 0 <= br[0] - br[4] <= 8 and abs(br[1] - br[5]) < 2 and abs(br[2] - br[6]) < 2 and br[2] <= 1300, br)
    check('둘째 줄은 한 줄(높이 44px 이하)', br[3] <= 44, br[3])
    for n in ['굵기', '도형', '빠른', '색 더보기', '설정']:
        head(n); hh = p.evaluate("(()=>{const b=document.querySelector('.yja-sec[data-pop=true] .yja-sec-body');return b?Math.round(b.getBoundingClientRect().height):-1})()")
        check(n + ' 펼침도 한 줄', 0 < hh <= 46, hh)
    head('설정'); head('회로')
    nb = p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    p.mouse.click(700, 500); p.wait_for_timeout(200)
    check('교재를 누르면 닫힘(그 누름으로 점이 찍히지 않음)', p.evaluate("document.querySelectorAll('.yja-sec[data-pop=true]').length") == 0 and p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length") == nb)
    head('회로'); p.evaluate("document.querySelector('.yja-sec[data-sec=sym] button.yja-sym').click()"); p.wait_for_timeout(300)
    check('회로 부품을 고르면 작은 창이 닫힘', p.evaluate("document.querySelectorAll('.yja-sec[data-pop=true]').length") == 0)
    p.keyboard.press('Escape'); p.evaluate("document.querySelector('.yja-ui button[aria-label=\"펜\"]').click()")
    head('굵기'); p.evaluate("[...document.querySelectorAll('.yja-widths button')].find(b=>b.getAttribute('aria-label')==='굵기 6 px').click()"); p.wait_for_timeout(300)
    check('굵기를 고르면 바로 닫히고 적용', p.evaluate("document.querySelectorAll('.yja-sec[data-pop=true]').length") == 0 and '6' in p.evaluate("document.querySelector('.yja-sec[data-sec=width] .yja-sec-val').textContent"))
    head('설정'); p.keyboard.press('Escape'); p.wait_for_timeout(150)
    check('Esc로 닫힘(도구는 그대로)', p.evaluate("document.querySelectorAll('.yja-sec[data-pop=true]').length") == 0 and p.evaluate("document.querySelector('.yja-ui button[aria-label=\"펜\"]').getAttribute('aria-pressed')") == 'true')
    if SHOT: head('회로'); p.wait_for_timeout(200); p.screenshot(path=str(SHOT / 'v71_top.png')); head('설정'); p.wait_for_timeout(200); p.screenshot(path=str(SHOT / 'v71_top_etc.png')); p.mouse.click(700, 500)
    # 펜으로 쓰기는 그대로
    n0 = p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    p.mouse.move(600, 420); p.mouse.down(); p.mouse.move(700, 440, steps=6); p.mouse.up(); p.wait_for_timeout(300)
    check('위쪽 도구함일 때 판서 됨', p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length") == n0 + 1)
    # 3) 고정 단추
    p.mouse.move(650, 600); p.wait_for_timeout(6500)
    check('고정 안 하면 잠시 뒤 숨음', U("return u.dataset.yjaEdgeOpen") == 'false')
    p.mouse.move(650, 2); p.wait_for_timeout(700); p.evaluate("document.querySelector('.yja-pin').click()")
    p.mouse.move(650, 600); p.wait_for_timeout(6500)
    check('고정하면 숨지 않음', U("return u.dataset.yjaEdgeOpen") == 'true' and p.evaluate("document.querySelector('.yja-pin').getAttribute('aria-pressed')") == 'true')
    start(clear=False, width=1300)
    check('새로 열어도 고정된 채 바로 펼쳐짐', U("return u.dataset.yjaEdgeOpen") == 'true')
    # 4) 위치 기억
    p.evaluate("(()=>{const s=document.querySelector('.yja-ui select[aria-label=\"도구 위치\"]');s.value='left';s.dispatchEvent(new Event('change'));})()")
    start(clear=False, width=1300)
    check('고른 위치(왼쪽)를 기억', U("return u.dataset.dock") == 'left')
    # 5) 판서 Live: 오른쪽 넓은 도구함이 열려도 채팅 입력 줄은 누르고 붙여 넣을 수 있음
    p.set_viewport_size({'width': 1600, 'height': 860}); p.goto(BASE + '/__live.html'); p.wait_for_timeout(4000)
    f = [x for x in p.frames if 'p1_12_1' in x.url][0]
    f.evaluate("(()=>{localStorage.setItem('yja-ui-pin','1');const s=document.querySelector('.yja-ui select[aria-label=\"도구 위치\"]');s.value='right';s.dispatchEvent(new Event('change'));if(document.querySelector('.yja-pin').getAttribute('aria-pressed')!=='true')document.querySelector('.yja-pin').click();})()")
    p.wait_for_timeout(1500)
    check('넓은 도구함이 채팅 칸을 덮음', f.evaluate("document.querySelector('.yja-ui').dataset.wide") == 'true' and p.evaluate("document.querySelector('.yjl-frame').getBoundingClientRect().width") > 1550)
    ib = p.evaluate("(()=>{const r=document.querySelector('.yjl-form input').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")
    check('채팅 입력 줄 위에는 교재 화면이 없음', p.evaluate(f"document.elementFromPoint({ib[0]},{ib[1]})?.getAttribute('aria-label')") == '채팅 메시지')
    ub = f.evaluate("document.querySelector('.yja-ui').getBoundingClientRect().bottom"); fb = p.evaluate("document.querySelector('.yjl-form').getBoundingClientRect().top - document.querySelector('.yjl-frame').getBoundingClientRect().top")
    check('도구함은 입력 줄 위에서 끝남', ub <= fb, (round(ub), round(fb)))
    p.mouse.click(*ib); p.evaluate("document.execCommand('insertText',false,'붙여넣기 시험')")
    check('채팅 칸에 글 넣기 됨', p.evaluate("document.querySelector('.yjl-form input').value") == '붙여넣기 시험')
    if SHOT: p.screenshot(path=str(SHOT / 'v71_live_right.png'))
    f.evaluate("(()=>{const s=document.querySelector('.yja-ui select[aria-label=\"도구 위치\"]');s.value='top';s.dispatchEvent(new Event('change'));})()"); p.wait_for_timeout(1500)
    check('위쪽으로 바꾸면 교재 화면은 원래 폭', p.evaluate("document.querySelector('.yjl-frame').style.clipPath") == '' and p.evaluate("document.querySelector('.yjl-frame').getBoundingClientRect().width") < 1310)
    if SHOT: p.screenshot(path=str(SHOT / 'v71_live_top.png'))
    errs = [e for e in errs if 'convert object to primitive' not in e]   # 가짜 LiveKit 때문에 나는 오류는 뺀다
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과'); sys.exit(0 if all(res) else 1)
