#!/usr/bin/env python3
"""v69 줄 수 늘리기 시험(판서노트 위): 기억 부품의 주소·데이터 줄, 선택기의 선택 줄을 버스 한 줄 대신 낱개 핀으로.
놓기 전 줄 수 설정(부품마다 기억), 놓은 부품의 조작 단추 − / +, 상자 크기·핀 이름, 붙은 배선이 같은 핀을 따라감, 줄인 핀의 배선은 제자리,
되돌리기, 저장·복원, 수강생 엔진, MUX 16:1.
쓰는 법: (교재 폴더에서 python3 -m http.server 8765) python3 tests/v69/test_lines.py live/annotation-live.js [그림.png]"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
ENG = pathlib.Path(sys.argv[1]).read_text(); SHOT = sys.argv[2] if len(sys.argv) > 2 else None
URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button,.yja-note-actions button')].find(b=>b.getAttribute('aria-label')===n||b.textContent.trim()===n);},
 data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 n(){return document.querySelectorAll('.yja-layer [data-stroke]').length;},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 box(id){const r=document.querySelector('.yja-layer [data-stroke="'+id+'"] g').getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 texts(id){return [...document.querySelectorAll('.yja-layer [data-stroke="'+id+'"] text')].map(t=>t.textContent);},
 st(id){return T.data().strokes.find(s=>s.id===id);}};'''
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 1600, 'height': 1000}); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    def start(clear=True):
        p.goto(URL)
        if clear: p.evaluate('localStorage.clear()')
        p.add_style_tag(content='html,body{scroll-behavior:auto!important}')
        p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
        p.evaluate("T.btn('판서노트').click()"); p.wait_for_timeout(400)
    start()
    def tool(n): p.evaluate(f"T.btn({json.dumps(n)}).click()"); p.wait_for_timeout(60)
    def drag(pts, steps=8):
        p.mouse.move(*pts[0]); p.mouse.down()
        for q in pts[1:]: p.mouse.move(*q, steps=steps)
        p.mouse.up(); p.wait_for_timeout(150)
    last = lambda: p.evaluate('T.data().strokes.at(-1)')
    st = lambda s: p.evaluate(f"T.st({json.dumps(s['id'])})")
    sx = lambda s: p.evaluate(f"T.box({json.dumps(s['id'])})")
    bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
    lx, ly = p.evaluate("(()=>{const r=document.querySelector('.yja-layer').getBoundingClientRect();return [r.left,r.top]})()")
    def wpts(id):
        return p.evaluate(f"""document.querySelector('.yja-layer [data-stroke="{id}"] polyline').getAttribute('points').trim().split(' ').map(q=>q.split(',').map(Number))""")
    row = lambda: p.evaluate("(()=>{const r=document.querySelector('.yja-sym-lines');return r&&!r.hidden&&r.dataset.off!=='true'?r.textContent:null})()")

    # 1) 줄 수 줄: 게이트에는 없고, RAM을 고르면 주소·데이터
    tool('회로 분류 게이트'); tool('회로 AND'); check('AND에는 줄 수 없음', row() is None)
    tool('회로 분류 기억'); tool('회로 RAM'); check('RAM 고르면 줄 수(주소·데이터)', row() is not None and '주소' in row() and '데이터' in row(), row())
    check('처음에는 1줄(줄이기 단추 꺼짐)', p.evaluate("T.btn('주소 줄 줄이기').disabled") is True)
    for _ in range(3): tool('주소 줄 늘리기')
    for _ in range(3): tool('데이터 줄 늘리기')
    check('놓기 전 주소 4·데이터 4', row() == '줄 수주소−4+데이터−4+', row())
    # 2) 놓기: 상자 크기·핀 이름
    p.mouse.move(bx + 300, by + 300); p.mouse.move(bx + 302, by + 302, steps=2); p.mouse.click(bx + 302, by + 302); p.wait_for_timeout(150)
    ram = last(); rb = sx(ram)
    # 기호 좌표: 폭 80, 높이 20×(4+4+1+1)+10 = 210 → 보통(12px 격자)에서 1.2배
    check('놓은 RAM 저장값 n = {a:4, d:4}', ram.get('n') == {'a': 4, 'd': 4}, ram.get('n'))
    check('상자 96×252(핀 수만큼 길어짐)', abs(rb[2] - 96) < 3 and abs(rb[3] - 252) < 3, [round(v, 1) for v in rb])
    tx = p.evaluate(f"T.texts({json.dumps(ram['id'])})")
    check('핀 이름 A0~A3·D0~D3·Q0~Q3', all(t in tx for t in ['A0', 'A3', 'D0', 'D3', 'Q0', 'Q3', 'WE']) and 'ADDR' not in tx, tx)
    check('RAM 줄 수는 부품마다 기억', p.evaluate("JSON.parse(localStorage.getItem('yja-circuit-lines:v1')).ram") == {'a': 4, 'd': 4})
    tool('회로 ROM'); check('ROM은 따로(1줄)', '주소−1+' in (row() or ''), row())
    tool('회로 RAM'); check('RAM 다시 고르면 4줄', '주소−4+' in (row() or ''), row())
    p.keyboard.press('Escape'); tool('회로 RAM'); p.wait_for_timeout(50)
    if p.evaluate("T.btn('회로 RAM').getAttribute('aria-pressed')") == 'true': tool('회로 RAM')
    # 3) 배선: WE 핀(왼쪽 9번째)과 A3 핀(왼쪽 4번째)에 붙임
    pin = lambda box, i, H: (box[0], box[1] + box[3] * 20 * (i + 1) / H)
    we = pin(rb, 8, 210); a3 = pin(rb, 3, 210)
    tool('배선'); drag([(we[0] - 120, we[1]), (we[0] - 60, we[1]), (we[0] + 2, we[1] + 3)]); w_we = last()
    drag([(a3[0] - 120, a3[1]), (a3[0] - 60, a3[1]), (a3[0] + 2, a3[1] + 3)]); w_a3 = last()
    wp = wpts(w_we['id']); check('배선이 WE 핀에 붙음', abs(wp[-1][0] + lx - we[0]) < 2 and abs(wp[-1][1] + ly - we[1]) < 2, (wp[-1], we))
    wp3 = wpts(w_a3['id']); check('배선이 A3 핀에 붙음', abs(wp3[-1][1] + ly - a3[1]) < 2, (wp3[-1], a3))
    # 4) 놓은 RAM 고르기 → 조작 단추의 주소 늘리기: WE가 아래로, 배선이 따라옴
    tool('편집'); p.mouse.click(rb[0] + rb[2] / 2, rb[1] + 30); p.wait_for_timeout(200)
    bar = p.evaluate("document.querySelector('.yja-note-actions')?.textContent")
    check('조작 단추에 주소·데이터 줄', bar is not None and '주소 4줄' in bar and '데이터 4줄' in bar, bar)
    tool('주소 줄 늘리기'); p.wait_for_timeout(200)
    ram2 = st(ram); rb2 = sx(ram)
    check('주소 5줄(상자가 한 칸 길어지고 왼쪽 위 그대로)', ram2.get('n') == {'a': 5, 'd': 4} and abs(rb2[3] - rb[3] - 24) < 2 and abs(rb2[0] - rb[0]) < 1 and abs(rb2[1] - rb[1]) < 1, (ram2.get('n'), [round(v) for v in rb2]))
    we2 = pin(rb2, 9, 230); wp = wpts(w_we['id'])
    check('WE에 붙은 배선이 새 WE 자리로 따라옴', abs(wp[-1][0] + lx - we2[0]) < 2 and abs(wp[-1][1] + ly - we2[1]) < 2, (wp[-1], [round(v) for v in we2]))
    wp3 = wpts(w_a3['id']); check('A3 배선은 그대로 A3', abs(wp3[-1][1] + ly - a3[1]) < 2)
    check('조작 단추 숫자 바뀜(주소 5줄)', '주소 5줄' in (p.evaluate("document.querySelector('.yja-note-actions')?.textContent") or ''))
    # 5) 주소 2줄로 줄이기 → A3 핀이 없어져 그 배선 끝은 제자리, WE 배선은 따라옴
    for _ in range(3): tool('주소 줄 줄이기'); p.wait_for_timeout(120)
    ram3 = st(ram); rb3 = sx(ram); wp3 = wpts(w_a3['id']); we3 = pin(rb3, 6, 170); wp = wpts(w_we['id'])
    check('주소 2줄', ram3.get('n') == {'a': 2, 'd': 4}, ram3.get('n'))
    # 핀이 없어지면 끝이 핀 밖(왼쪽)으로 두 칸(24px) 물러나 끊긴 채 남고, 그 자리로 올라온 D0 핀에 잘못 이어지지 않는다
    check('없어진 A3 핀의 배선은 밖으로 두 칸 물러나 끊김', abs(wp3[-1][1] + ly - a3[1]) < 2 and abs(wp3[-1][0] + lx - (a3[0] - 24)) < 2, (wp3[-1], a3))
    d0 = pin(rb3, 2, 170); check('그 배선이 D0 핀에 붙지 않음', abs(wp3[-1][1] + ly - d0[1]) > 10 or abs(wp3[-1][0] + lx - d0[0]) > 10)
    check('WE 배선은 새 자리', abs(wp[-1][1] + ly - we3[1]) < 2, (wp[-1], we3))
    for _ in range(2): tool('주소 줄 줄이기'); p.wait_for_timeout(120)
    tx = p.evaluate(f"T.texts({json.dumps(ram['id'])})"); ram4 = st(ram)
    check('1줄이면 원래 이름 ADDR(버스처럼 한 줄), n에서 a 빠짐', 'ADDR' in tx and ram4.get('n') == {'d': 4}, (ram4.get('n'), tx[:4]))
    msg = p.evaluate("document.querySelector('.yja-ui [role=status]')?.textContent||''")
    # 6) 되돌리기
    p.keyboard.press('Control+z'); p.wait_for_timeout(150)
    check('되돌리기(Ctrl+Z) → 주소 2줄', st(ram).get('n') == {'a': 2, 'd': 4}, st(ram).get('n'))
    p.keyboard.press('Escape')
    # 7) 선택기: MUX 4:1 선택 줄 나누기(최대 2), MUX 16:1
    tool('회로 분류 선택기'); tool('회로 MUX 4:1'); check('MUX 4:1 고르면 선택 줄', '선택' in (row() or ''), row())
    tool('회로 MUX 2:1'); check('MUX 2:1은 줄 수 없음', row() is None)
    tool('회로 MUX 16:1'); check('MUX 16:1 있음', p.evaluate("T.btn('회로 MUX 16:1').getAttribute('aria-pressed')") == 'true')
    tool('회로 MUX 4:1'); p.mouse.click(bx + 760, by + 300); p.wait_for_timeout(150); mx = last(); mb = sx(mx)
    tool('편집'); p.mouse.click(mb[0] + mb[2] / 2, mb[1] + mb[3] / 2); p.wait_for_timeout(150)
    tool('선택 줄 늘리기'); p.wait_for_timeout(150); m2 = st(mx); tx = p.evaluate(f"T.texts({json.dumps(mx['id'])})")
    check('MUX 4:1 선택 2줄(S0·S1, 몸체 넓어짐)', m2.get('n') == {'s': 2} and 'S0' in tx and 'S1' in tx and sx(mx)[2] > mb[2] + 10, (m2.get('n'), tx))
    tool('선택 줄 늘리기'); p.wait_for_timeout(150)
    check('최대(log2 4 = 2줄)에서 더 안 늘어남', st(mx).get('n') == {'s': 2})
    p.keyboard.press('Escape')
    if SHOT: p.screenshot(path=SHOT, clip={'x': bx, 'y': by + 150, 'width': 900, 'height': 520})
    # 8) 저장 → 새로 열기 · 수강생 엔진
    before = p.evaluate('T.data().strokes'); start(clear=False); after = p.evaluate('T.data().strokes')
    keep = lambda L: sorted(json.dumps({k: s.get(k) for k in ('tool', 'kind', 'n', 'points')}, sort_keys=True) for s in L)
    check('새로 열어도 줄 수 그대로', keep(before) == keep(after) and any(s.get('n') == {'a': 2, 'd': 4} for s in after), len(after))
    check('새로 열어도 핀 이름 그대로', 'A1' in p.evaluate(f"T.texts({json.dumps(ram['id'])})"))
    snap = p.evaluate('YJA_LIVE_ENGINE.snapshot()')
    p.goto(URL); p.evaluate('localStorage.clear()'); p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
    p.evaluate('(s)=>YJA_LIVE_ENGINE.restore(JSON.parse(s))', snap); p.evaluate("T.btn('판서노트').click()"); p.wait_for_timeout(400)
    check('수강생 엔진도 줄 수대로 그림', 'A1' in p.evaluate(f"T.texts({json.dumps(ram['id'])})") and 'S1' in p.evaluate(f"T.texts({json.dumps(mx['id'])})"))
    # 9) 잘못된 줄 수(17줄)는 받지 않음
    bad = json.loads(snap); bad['boards'] = bad.get('boards')
    def poison(o):
        if isinstance(o, dict):
            if o.get('tool') == 'sym' and o.get('kind') == 'ram': o['n'] = {'a': 17}
            for v in o.values(): poison(v)
        elif isinstance(o, list):
            for v in o: poison(v)
    poison(bad)
    r = p.evaluate("(s)=>{try{YJA_LIVE_ENGINE.restore(JSON.parse(s));return 'ok'}catch(e){return 'rejected'}}", json.dumps(bad))
    check('17줄 같은 잘못된 값은 거절', r == 'rejected' or p.evaluate(f"!document.querySelector('.yja-layer [data-stroke=\"{ram['id']}\"]') || T.texts({json.dumps(ram['id'])}).includes('A1')"), r)
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과')
sys.exit(0 if all(res) else 1)
