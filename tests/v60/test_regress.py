#!/usr/bin/env python3
"""회귀 시험: 같은 입력을 v59와 v60 엔진에 똑같이 넣고, 저장값·화면 SVG가 같은지 비교한다(빈칸을 쓰지 않을 때)."""
import json, sys, re, pathlib
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n);},
 data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 rect(sel){const r=document.querySelector(sel).getBoundingClientRect();return [r.left,r.top,r.width,r.height];}};'''

def run(engine_path, gap=False):
    eng = pathlib.Path(engine_path).read_text()
    with sync_playwright() as pw:
        b = pw.chromium.launch(); page = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
        page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(URL); page.evaluate('localStorage.clear()')
        page.add_style_tag(content='html,body{scroll-behavior:auto!important}')
        page.add_script_tag(content=eng); page.wait_for_selector('.yja-ui', state='attached'); page.evaluate(HELP); page.wait_for_timeout(300)
        def draw(pts):
            page.mouse.move(*pts[0]); page.mouse.down()
            for p in pts[1:]: page.mouse.move(*p, steps=5)
            page.mouse.up(); page.wait_for_timeout(100)
        def tool(n): page.evaluate(f"T.btn({json.dumps(n)}).click()"); page.wait_for_timeout(80)
        if gap:   # 위쪽(00 절 그림 아래)에 빈칸을 끼우고 같은 시나리오를 돈다
            tool('부분판서'); page.evaluate("document.querySelector('#overview figure').scrollIntoView({block:'center'})"); page.wait_for_timeout(100)
            fx, fy, fw, fh = page.evaluate("T.rect('#overview figure')"); page.mouse.click(fx+100, fy+fh+3); page.wait_for_timeout(200)
            gx, gy, gw, gh = page.evaluate("T.rect('.yja-gap')"); draw([(gx+50, gy+60), (gx+300, gy+120)])
        page.evaluate("document.querySelector('#ports').scrollIntoView()"); page.wait_for_timeout(150)
        x, y, w, h = page.evaluate("T.rect('#ports > h2')")
        draw([(x+20, y+60), (x+200, y+90), (x+300, y+70)])                 # 펜
        tool('형광펜'); draw([(x+20, y+120), (x+320, y+120)])                 # 형광펜
        tool('사각형'); draw([(x+400, y+40), (x+600, y+140)])                 # 사각형
        tool('화살표'); draw([(x+100, y+200), (x+400, y+260)])                # 화살표
        tool('텍스트'); page.mouse.click(x+450, y+220); page.wait_for_timeout(150)
        page.keyboard.type('memo'); page.keyboard.press('Control+Enter'); page.wait_for_timeout(150)
        tool('편집'); draw([(x+310, y+100), (x+360, y+140)])                 # 사각형 옮기기(선택 후 끌기)
        page.mouse.click(x+700, y+300); page.wait_for_timeout(80)
        tool('올가미'); draw([(x+0, y+40), (x+340, y+40), (x+340, y+140), (x+0, y+140), (x+0, y+40)])
        page.keyboard.press('Escape'); page.wait_for_timeout(80)
        tool('펜'); draw([(x+30, y+300), (x+260, y+330)])
        tool('지우개'); draw([(x+100, y+290), (x+100, y+350)])               # 방금 선 지우기
        page.keyboard.press('Control+z'); page.wait_for_timeout(80); page.keyboard.press('Control+y'); page.wait_for_timeout(80)
        tool('펜')
        tool('전체 판서'); page.evaluate("document.querySelector('#fsm').scrollIntoView()"); page.wait_for_timeout(150)
        x2, y2, _, _ = page.evaluate("T.rect('#fsm > h2')"); draw([(x2+30, y2+50), (x2+330, y2+80)])  # 절별
        tool('판서노트'); page.wait_for_timeout(200)
        bx, by, bw, bh = page.evaluate("T.rect('.yja-board')"); draw([(bx+100, by+150), (bx+400, by+300)])
        tool('판서노트'); page.wait_for_timeout(200)
        d = page.evaluate('T.data()')
        if gap: d['strokes'] = [q for q in d['strokes'] if not q['anchor'].startswith('__yja_gap__')]; d.pop('gaps', None)
        svgs = page.evaluate("[...document.querySelectorAll('.yja-layer [data-stroke]')].map(n=>n.outerHTML)")
        b.close()
    ids = {}
    def norm(o):
        s = json.dumps(o, ensure_ascii=False, sort_keys=True)
        for m in re.findall(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', s):
            ids.setdefault(m, f'ID{len(ids)}')
        for k, v in ids.items(): s = s.replace(k, v)
        return s
    return norm(d), norm(svgs), errs

a = run(sys.argv[1]); b = run(sys.argv[2], gap=len(sys.argv) > 3)
print('v59 저장 획 수', len(json.loads(a[0])['strokes']), '· v60', len(json.loads(b[0])['strokes']))
print('저장값 같음:', a[0] == b[0]); print('화면 SVG 같음:', a[1] == b[1]); print('오류:', a[2], b[2])
if a[0] != b[0]:
    import difflib; print('\n'.join(list(difflib.unified_diff(a[0].split(','), b[0].split(','), lineterm=''))[:40]))
sys.exit(0 if a[0] == b[0] and (a[1] == b[1] or len(sys.argv) > 3) and not a[2] and not b[2] else 1)
