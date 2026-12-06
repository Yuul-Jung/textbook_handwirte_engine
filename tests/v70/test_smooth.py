#!/usr/bin/env python3
"""v70 부드러움·멈춤 방지 시험(판서노트에 부품·배선·펜 240개):
1) 도구를 바꿔도 도구함 배율이 들썩이지 않음  2) 미리보기·부품 끌기·배선·펜·전체 옮기기·되돌리기에서 긴 멈춤 없음
3) 옮긴 그림(다시 그리지 않고 민 것)이 새로 그린 것과 같은 자리 · 되돌리기/다시 하기도 같은 자리 · 끌다 취소하면 제자리
4) 무작위 조작 600번 — 오류 없음, 저장값으로 다시 열어도 같음
쓰는 법: (교재 폴더에서 python3 -m http.server 8765) python3 tests/v70/test_smooth.py live/annotation-live.js"""
import json, sys, pathlib, random, math
from playwright.sync_api import sync_playwright
ENG = pathlib.Path(sys.argv[1]).read_text()
URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button,.yja-note-actions button')].find(b=>b.getAttribute('aria-label')===n||b.textContent.trim()===n);},
 key(){return Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));},data(){const k=T.key();return k?JSON.parse(localStorage.getItem(k)):null;},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 box(id){const r=document.querySelector('.yja-layer [data-stroke="'+id+'"]').getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 boxes(){const o={};for(const n of document.querySelectorAll('.yja-layer [data-stroke]:not([data-yja-live]):not([data-yja-ghost])')){const r=n.getBoundingClientRect();o[n.dataset.stroke]=[r.left+scrollX,r.top+scrollY,r.width,r.height];}return o;}};'''
MON = r'''window.__f=[];window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push(e.duration)}).observe({type:'longtask'});}catch(e){}
(function tick(t){__f.push(t);requestAnimationFrame(tick)})(performance.now());'''
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
random.seed(70)
with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={'width': 1600, 'height': 1000}); p = ctx.new_page(); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    def start(clear=True):
        p.goto(URL)
        if clear: p.evaluate('localStorage.clear()')
        p.add_style_tag(content='html,body{scroll-behavior:auto!important}')
        p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
    def tool(n): p.evaluate(f"T.btn({json.dumps(n)})?.click()"); p.wait_for_timeout(40)
    def drag(pts, steps=8):
        p.mouse.move(*pts[0]); p.mouse.down()
        for q in pts[1:]: p.mouse.move(*q, steps=steps)
        p.mouse.up(); p.wait_for_timeout(150)
    # 1) 도구 바꾸기 — 배율 그대로
    start(); p.evaluate("window.__z=new Set();new MutationObserver(()=>__z.add(document.querySelector('.yja-ui').style.zoom)).observe(document.querySelector('.yja-ui'),{attributes:true,attributeFilter:['style']})")
    for n in ['판서노트', '펜', '형광펜', '지우개', '텍스트', '편집', '포인터', '올가미', '읽기', '회로 분류 기억', '회로 RAM', '회로 분류 게이트', '회로 AND', '배선', '회로 분류 FSM', '펜']: tool(n); p.wait_for_timeout(100)
    z = p.evaluate('[...__z]'); check('도구·분류를 바꿔도 도구함 배율 그대로', len(z) == 0, z)
    check('상태 줄은 한 줄', p.evaluate("getComputedStyle(document.querySelector('.yja-status')).whiteSpace") == 'nowrap')
    p.keyboard.press('Escape')
    # 무거운 판서노트 만들기
    bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
    tool('회로 크기 작게'); tool('회로 분류 게이트'); tool('회로 AND'); p.mouse.click(bx + 60, by + 80); tool('회로 분류 기억'); tool('회로 D 플립플롭'); p.mouse.click(bx + 150, by + 90); p.keyboard.press('Escape')
    d = p.evaluate('T.data()'); syms = [s for s in d['strokes'] if s['tool'] == 'sym']
    a, f = [p.evaluate(f"T.box({json.dumps(s['id'])})") for s in syms]
    tool('배선'); drag([(a[0] + a[2] - 1, a[1] + a[3] / 2), (f[0] + 1, f[1] + f[3] / 3)]); drag([(f[0] + f[2] - 1, f[1] + f[3] / 3), (f[0] + f[2] + 40, f[1] + 90)])
    tool('펜'); drag([(bx + 40, by + 160), (bx + 120, by + 170)])
    d = p.evaluate('T.data()'); base = d['strokes']; out = []; uid = 0
    for c in range(48):
        ox, oy = (c % 8) * 150 / bw, (c // 8) * 170 / bh
        for s in base:
            t = json.loads(json.dumps(s)); uid += 1; t['id'] = f'h{uid}'
            if t['tool'] == 'pen':
                x0, y0 = t['points'][0][0] + ox, t['points'][0][1] + oy
                t['points'] = [[min(1, max(0, x0 + i * 0.6 / bw + math.sin(i / 3) * 6 / bw)), min(1, max(0, y0 + math.cos(i / 2.5) * 8 / bh)), 0.5] for i in range(120)]
            else: t['points'] = [[min(1, q[0] + ox), min(1, q[1] + oy), q[2]] for q in t['points']]
            out.append(t)
    d['strokes'] = out; p.evaluate("(s)=>localStorage.setItem(T.key(),s)", json.dumps(d))
    start(clear=False); tool('판서노트'); p.wait_for_timeout(500); p.evaluate(MON)
    bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
    check('판서 240개 그려짐', p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length") == 240)
    def measure(name, fn, limit=150):
        p.evaluate("__f.length=0;__lt.length=0"); fn(); p.wait_for_timeout(300)
        fr = p.evaluate('__f'); lt = p.evaluate('__lt'); gaps = [y - x for x, y in zip(fr, fr[1:])]
        check(f'{name}: 긴 멈춤 없음(가장 긴 화면 간격 {max(gaps):.0f}ms, 긴 작업 {len(lt)}개)', max(gaps) < limit and sum(lt) < 300, [round(v) for v in lt][:5])
    # 2) 조작별 멈춤
    tool('회로 분류 게이트'); tool('회로 AND')
    measure('부품 미리보기', lambda: [(p.mouse.move(bx + 100 + i * 7, by + 300 + (i % 5) * 3), p.wait_for_timeout(8)) for i in range(100)])
    p.keyboard.press('Escape'); tool('편집'); s0 = p.evaluate("T.box('h1')")
    def dragpart():
        p.mouse.move(s0[0] + s0[2] / 2, s0[1] + s0[3] / 2); p.mouse.down()
        for i in range(60): p.mouse.move(s0[0] + s0[2] / 2 + i * 3, s0[1] + s0[3] / 2 + i * 2); p.wait_for_timeout(8)
        p.mouse.up()
    measure('부품 끌기(배선 따라옴)', dragpart)
    tool('배선')
    def wire():
        p.mouse.move(bx + 70, by + 600); p.mouse.down()
        for i in range(60): p.mouse.move(bx + 70 + i * 9, by + 600 + i * 2); p.wait_for_timeout(8)
        p.mouse.up()
    measure('배선 긋기', wire)
    tool('펜')
    def pen():
        p.mouse.move(bx + 300, by + 700); p.mouse.down()
        for i in range(120): p.mouse.move(bx + 300 + i * 3, by + 700 + math.sin(i / 4) * 20); p.wait_for_timeout(8)
        p.mouse.up()
    measure('펜 획', pen)
    # 3) 전체 골라 옮기기 — 민 그림이 새로 그린 것과 같은 자리
    tool('편집'); p.mouse.move(bx + 5, by + 5); p.mouse.down(); p.mouse.move(bx + bw - 20, by + min(bh - 10, 1500), steps=10); p.mouse.up(); p.wait_for_timeout(200)
    cnt = int(p.evaluate("document.querySelector('[data-yja-selection]')?.dataset.count||0")); check('범위로 많이 고름', cnt > 200, cnt)
    before = p.evaluate('T.boxes()'); tf0 = p.evaluate("document.querySelectorAll('.yja-layer [data-stroke][transform]').length")
    # 끌다가 Esc → 제자리, 변형 없음
    p.mouse.move(bx + 70, by + 85); p.mouse.down(); p.mouse.move(bx + 130, by + 125, steps=6); p.keyboard.press('Escape'); p.mouse.up(); p.wait_for_timeout(200)
    after = p.evaluate('T.boxes()'); tf = p.evaluate("document.querySelectorAll('.yja-layer [data-stroke][transform]').length")
    same = lambda A, B: max(abs(x - y) for k in A if k in B for x, y in zip(A[k], B[k])) if A else 0
    check('끌다 취소하면 제자리(밀어 둔 것이 남지 않음)', same(before, after) < 0.6 and tf == tf0, (round(same(before, after), 2), tf0, tf))
    p.mouse.move(bx + 5, by + 5); p.mouse.down(); p.mouse.move(bx + bw - 20, by + min(bh - 10, 1500), steps=10); p.mouse.up(); p.wait_for_timeout(200)
    def groupmove():
        p.mouse.move(bx + 70, by + 85); p.mouse.down()
        for i in range(40): p.mouse.move(bx + 70 + i * 2, by + 85 + i); p.wait_for_timeout(8)
        p.mouse.up()
    measure('전체 골라 옮기기', groupmove)
    moved = p.evaluate('T.boxes()'); data_moved = p.evaluate('T.data().strokes')
    start(clear=False); tool('판서노트'); p.wait_for_timeout(500); fresh = p.evaluate('T.boxes()'); p.evaluate(MON)
    check('옮긴 그림 = 새로 그린 그림(같은 자리, 0.6px 이내)', len(fresh) == len(moved) and same(moved, fresh) < 0.6, round(same(moved, fresh), 3))
    # 되돌리기·다시 하기(민 그림 재사용)도 같은 자리
    tool('편집'); p.mouse.move(bx + 5, by + 5); p.mouse.down(); p.mouse.move(bx + bw - 20, by + min(bh - 10, 1500), steps=10); p.mouse.up(); p.wait_for_timeout(200)
    b0 = p.evaluate('T.boxes()')
    p.mouse.move(bx + 100, by + 110); p.mouse.down()
    for i in range(20): p.mouse.move(bx + 100 + i * 3, by + 110 + i * 2); p.wait_for_timeout(8)
    p.mouse.up(); p.wait_for_timeout(200); b1 = p.evaluate('T.boxes()')
    p.keyboard.press('Control+z'); p.wait_for_timeout(200); u = p.evaluate('T.boxes()')
    check('되돌리기 → 옮기기 전 자리', same(b0, u) < 0.6, round(same(b0, u), 3))
    p.keyboard.press('Control+y'); p.wait_for_timeout(200); r = p.evaluate('T.boxes()')
    if same(b1, r) > 0.6: p.keyboard.press('Control+Shift+z'); p.wait_for_timeout(200); r = p.evaluate('T.boxes()')
    check('다시 하기 → 옮긴 자리', same(b1, r) < 0.6, round(same(b1, r), 3))
    measure('되돌리기 6번', lambda: [(p.keyboard.press('Control+z'), p.wait_for_timeout(30)) for _ in range(6)])
    # 4) 무작위 조작 600번
    p.keyboard.press('Escape'); tool('새 판서노트') if p.evaluate("!!T.btn('새 판서노트')") else None
    p.evaluate("document.querySelector('.yja-board-nav button[aria-label=\\'새 판서노트\\']')?.click()"); p.wait_for_timeout(300)
    bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
    TOOLS = ['펜', '형광펜', '지우개', '편집', '올가미', '배선', '자동 화살표', '직선', '사각형', '타원', '화살표']
    PARTS = [('게이트', '회로 AND'), ('게이트', '회로 NOT'), ('선택기', '회로 MUX 4:1'), ('기억', '회로 RAM'), ('기억', '회로 D 플립플롭'), ('포트', '회로 입력 포트')]
    rp = lambda: (bx + random.uniform(40, min(bw, 1300) - 40), by + random.uniform(40, 760))
    e0 = len(errs); slow = 0
    p.evaluate("document.addEventListener('click',e=>{if(e.target.closest?.('a'))e.preventDefault();},true)")   # 시험 중 교재 링크로 넘어가지 않게
    for step in range(600):
        if step % 20 == 0:
            p.evaluate("document.querySelector('.yja-board').scrollIntoView({block:'start'})"); p.wait_for_timeout(30)
            bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
        k = random.random()
        try:
            if k < 0.18: tool(random.choice(TOOLS))
            elif k < 0.30:
                c, n = random.choice(PARTS); tool('회로 분류 ' + c); tool(n); x, y = rp(); p.mouse.click(x, y)
                if random.random() < .3: p.keyboard.press('r')
            elif k < 0.62:
                x, y = rp(); p.mouse.move(x, y); p.mouse.down()
                for _ in range(random.randint(2, 8)): x += random.uniform(-60, 60); y += random.uniform(-40, 40); p.mouse.move(x, y, steps=2)
                if random.random() < .05: p.keyboard.press('Escape')
                p.mouse.up()
            elif k < 0.70: p.keyboard.press(random.choice(['Control+z', 'Control+y', 'Control+z']))
            elif k < 0.75: p.keyboard.press(random.choice(['Delete', 'Control+d', 'r', 'x']))
            elif k < 0.80:
                lbl = random.choice(['주소 줄 늘리기', '주소 줄 줄이기', '데이터 줄 늘리기', '선택 줄 늘리기', '⟳ 회전', '⇋ 반전', '꺾임 바꾸기', '⧉ 복제'])
                p.evaluate(f"T.btn({json.dumps(lbl)})?.click()")
            elif k < 0.84:
                x, y = rp(); tool('편집'); p.mouse.click(x, y)
            elif k < 0.87: p.mouse.wheel(0, random.choice([-200, 200])); p.wait_for_timeout(30); bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
            elif k < 0.89:   # 손을 떼지 않은 채 취소 신호
                x, y = rp(); p.mouse.move(x, y); p.mouse.down(); p.mouse.move(x + 30, y + 10, steps=2)
                p.evaluate("document.querySelector('.yja-layer').dispatchEvent(new PointerEvent('pointercancel',{pointerId:1,pointerType:'mouse',bubbles:true}))"); p.mouse.up()
            else: p.keyboard.press('Escape')
        except Exception as ex:
            errs.append('조작 실패 ' + str(ex)[:80])
        if step % 100 == 99: p.wait_for_timeout(50)
    p.wait_for_timeout(300)
    check('무작위 조작 600번 — 페이지 오류 없음', len(errs) == e0, errs[e0:e0 + 3])
    tool('펜'); x, y = bx + 200, by + 820; drag([(x, y), (x + 80, y + 10)])
    n1 = p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    check('그 뒤에도 펜이 그려짐(멈춘 조작 없음)', p.evaluate("T.data().strokes.at(-1).tool") == 'pen')
    data1 = p.evaluate('T.data().strokes'); start(clear=False); data2 = p.evaluate('T.data().strokes')
    check('저장값으로 다시 열어도 같음', json.dumps(data1, sort_keys=True) == json.dumps(data2, sort_keys=True), (len(data1), len(data2)))
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과')
sys.exit(0 if all(res) else 1)
