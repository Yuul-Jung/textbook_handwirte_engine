#!/usr/bin/env python3
"""추가 검증: v59 저장값 이어 쓰기, 같은 자리 빈칸 2개, 창 크기 변경, 다른 장(12.4·01장)."""
import json, pathlib
from playwright.sync_api import sync_playwright
V59 = pathlib.Path('/tmp/live59.js').read_text()
V60 = pathlib.Path('/home/claude/textbook_handwirte_engine/live/annotation-live.js').read_text()
BASE = 'http://127.0.0.1:8765/'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n);},
 data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 boxes(){return Object.fromEntries([...document.querySelectorAll('.yja-layer [data-stroke]')].filter(n=>n.style.visibility!=='hidden').map(n=>{const r=n.getBoundingClientRect();return [n.dataset.stroke,[r.left,r.top+scrollY,r.width,r.height]];}));},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 hidden(){return /배치 변경 숨김 (\d+)/.exec(document.querySelector('.yja-ui').textContent)?.[1]||'0';}};'''
res = []
def check(n, ok, d=''): res.append(ok); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={'width': 1400, 'height': 900}); page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    def open_(url, eng, clear):
        page.goto(BASE + url)
        if clear: page.evaluate('localStorage.clear()')
        page.add_style_tag(content='html,body{scroll-behavior:auto!important}')
        page.add_script_tag(content=eng); page.wait_for_selector('.yja-ui', state='attached'); page.evaluate(HELP); page.wait_for_timeout(300)
    def draw(pts):
        page.mouse.move(*pts[0]); page.mouse.down()
        for p in pts[1:]: page.mouse.move(*p, steps=5)
        page.mouse.up(); page.wait_for_timeout(100)
    def view(sel, block='center'):
        page.evaluate(f"document.querySelector({json.dumps(sel)}).scrollIntoView({{block:'{block}'}})"); page.wait_for_timeout(100)
        return page.evaluate(f"T.rect({json.dumps(sel)})")
    def add_gap(sel):
        page.evaluate("T.btn('부분판서').click()"); x, y, w, h = view(sel); page.mouse.click(x+100, y+h+3); page.wait_for_timeout(250)

    # 1) v59로 쓴 판서를 v60으로 열고 빈칸 끼우기
    open_('p1_12_1_uart_rx1_v02.html', V59, True)
    for s in ['#overview > p', '#ports > h2', '#fifo > h2']:
        x, y, w, h = view(s); draw([(x+10, y+h/2), (x+250, y+h/2)])
    old = page.evaluate('T.boxes()'); raw59 = page.evaluate('JSON.stringify(T.data())')
    open_('p1_12_1_uart_rx1_v02.html', V60, False)
    now = page.evaluate('T.boxes()')
    check('v59 판서를 v60에서 같은 자리로 엶', len(now) == 3 and all(abs(now[k][1]-old[k][1]) < 1.5 for k in old))
    check('열기만으로 저장값 바뀌지 않음', page.evaluate('JSON.stringify(T.data())') == raw59)
    add_gap('#overview figure'); add_gap('#overview figure')   # 같은 자리 2개(연달아)
    gs = page.evaluate("[...document.querySelectorAll('.yja-gap')].map(g=>[g.previousElementSibling.className,g.getBoundingClientRect().height])")
    check('같은 자리에 빈칸 2개가 차례로', len(gs) == 2 and gs[0][0] == 'fig' and gs[1][0] == 'yja-gap', gs)
    now = page.evaluate('T.boxes()'); ks = list(old)
    check('빈칸 2개 아래 판서는 520px 내려감, 위는 그대로', abs(now[ks[0]][1]-old[ks[0]][1]) < 1.5 and all(abs(now[k][1]-old[k][1]-520) < 1.5 for k in ks[1:]) and page.evaluate('T.hidden()') == '0',
          [round(now[k][1]-old[k][1], 1) for k in ks])
    for i in range(2):
        g = page.evaluate(f"(()=>{{const r=document.querySelectorAll('.yja-gap')[{i}].getBoundingClientRect();return [r.left,r.top,r.width,r.height]}})()")
        draw([(g[0]+50, g[1]+100+i*20), (g[0]+400, g[1]+120)])
    check('두 빈칸에 각각 판서 저장', sorted(set(s['anchor'] for s in page.evaluate('T.data().strokes') if s['anchor'].startswith('__yja_gap__'))) == sorted(page.evaluate("T.data().gaps.map(g=>g.id)")))

    # 2) 창 크기 변경: 빈칸 높이·빈칸 판서가 너비 비율대로
    gw0 = page.evaluate("document.querySelector('.yja-gap').getBoundingClientRect().width"); gh0 = page.evaluate("document.querySelector('.yja-gap').getBoundingClientRect().height")
    page.set_viewport_size({'width': 1000, 'height': 900}); page.wait_for_timeout(500)
    gw1 = page.evaluate("document.querySelector('.yja-gap').getBoundingClientRect().width"); gh1 = page.evaluate("document.querySelector('.yja-gap').getBoundingClientRect().height")
    check('좁은 창에서 빈칸 높이가 너비 비율대로', abs(gh1 - round(gh0*gw1/gw0)) <= 2, (round(gw0), round(gh0), round(gw1), round(gh1)))
    gap_ink = [s['id'] for s in page.evaluate('T.data().strokes') if s['anchor'].startswith('__yja_gap__')]
    nb = page.evaluate('T.boxes()')
    check('좁은 창에서 빈칸 판서 보임', all(k in nb for k in gap_ink))
    page.set_viewport_size({'width': 1400, 'height': 900}); page.wait_for_timeout(500)
    nb2 = page.evaluate('T.boxes()')
    check('원래 창 크기로 돌아오면 모든 판서 원래 자리', len(nb2) == 5 and page.evaluate('T.hidden()') == '0' and all(abs(nb2[k][1]-now[k][1]) < 1.5 for k in ks))

    # 3) 다른 장: 12.4(코드 많음), 01장
    for url in ['p1_12_4_uart_rxtx_v02.html', 'p1_01_microblaze_bram_v02.html']:
        try:
            open_(url, V60, True)
        except Exception as e:
            check(url + ' 열기', False, e); continue
        secs = page.evaluate("[...document.querySelectorAll('main section[id]')].map(s=>s.id)")
        s1, s2 = '#' + secs[1] + ' > *:nth-child(2)', '#' + secs[-1] + ' > h2'
        x, y, w, h = view(s2); draw([(x+10, y+h/2), (x+250, y+h/2)])
        before = page.evaluate('T.boxes()'); t0 = page.evaluate(f"T.rect({json.dumps(s2)})")[1] + page.evaluate('scrollY')
        add_gap(s1)
        after = page.evaluate('T.boxes()'); t1 = page.evaluate(f"T.rect({json.dumps(s2)})")[1] + page.evaluate('scrollY')
        k = list(before)[0]
        check(url + ': 빈칸 끼운 뒤 아래 절 판서가 제목과 함께 이동', abs((after[k][1]-before[k][1]) - (t1-t0)) < 1.5 and t1 - t0 > 200 and page.evaluate('T.hidden()') == '0', (round(t1-t0, 1), round(after[k][1]-before[k][1], 1)))
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'\n{sum(res)}/{len(res)} 통과')
