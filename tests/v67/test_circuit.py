#!/usr/bin/env python3
"""v67 회로 그리기 시험(판서노트 위): 부품 56종 놓기, 미리보기·격자, 놓는 중 회전, 배선 핀 붙기, 회로 도구에서 부품 끌기(배선 따라옴),
누르면 골라 편집, R 회전·X 반전·Ctrl+D 복제·삭제, 배선 T 연결점, 가운데 선 옮기기, 꺾임 바꾸기, 저장·복원, 수강생 동기화.
쓰는 법: (교재 폴더에서 python3 -m http.server 8765) python3 tests/v67/test_circuit.py live/annotation-live.js [그림.png]"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
ENG = pathlib.Path(sys.argv[1]).read_text(); SHOT = sys.argv[2] if len(sys.argv) > 2 else None
URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button,.yja-note-actions button')].find(b=>b.getAttribute('aria-label')===n||b.textContent.trim()===n);},
 data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 n(){return document.querySelectorAll('.yja-layer [data-stroke]').length;},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 box(id){const r=document.querySelector('.yja-layer [data-stroke="'+id+'"]').getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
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
    bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
    sx = lambda s: p.evaluate(f"T.box({json.dumps(s['id'])})")
    def pins(s):   # 엔진과 같은 계산으로 화면 핀 위치
        return p.evaluate("""(id)=>{const s=T.st(id),r=document.querySelector('.yja-layer [data-stroke="'+id+'"]');return null;}""", s['id'])

    # 1) 분류와 부품 수
    cats = p.evaluate("[...document.querySelectorAll('.yja-sym-cats button')].map(b=>b.textContent)")
    check('분류 6개', cats == ['게이트', '선택기', '연산', '기억', '포트', 'FSM'], cats)
    total = p.evaluate("document.querySelectorAll('.yja-sym-group button.yja-sym').length")
    check('부품 50종 넘음', total >= 50, total)

    # 2) 미리보기·격자 놓기
    tool('회로 AND'); p.mouse.move(bx + 203, by + 157); p.mouse.move(bx + 207, by + 161, steps=3); p.wait_for_timeout(100)
    check('미리보기 보임', p.evaluate("!!document.querySelector('.yja-layer [data-yja-ghost]')"))
    p.mouse.click(bx + 207, by + 161); p.wait_for_timeout(150); a = last()
    ab = sx(a); gx, gy = p.evaluate("(()=>{const r=document.querySelector('.yja-board').getBoundingClientRect();return [r.left,r.top]})()")
    og = p.evaluate("(()=>{const g=document.querySelector('.yja-board-grid').getBoundingClientRect();return [g.left+1,g.top+1]})()")
    check('AND 놓임(크기 84×48, 왼쪽 위가 모눈 반 칸 격자)', a['kind'] == 'and' and abs(ab[2] - 84) < 3 and abs(ab[3] - 48) < 3 and abs(((ab[0] - og[0]) / 12) - round((ab[0] - og[0]) / 12)) < .1, [round(v, 1) for v in ab])
    # 3) 놓는 중 R → 90° 회전으로 놓임
    tool('회로 MUX 2:1'); p.mouse.move(bx + 520, by + 180, steps=2); p.keyboard.press('r'); p.mouse.click(bx + 520, by + 180); p.wait_for_timeout(150); mx = last()
    mb = sx(mx); check('놓는 중 R → 회전해서 놓임', mx.get('rot') == 1 and mb[2] > mb[3], (mx.get('rot'), [round(v) for v in mb]))
    p.keyboard.press('r'); p.keyboard.press('r'); p.keyboard.press('r')   # 다시 0°
    tool('회로 D 플립플롭'); p.mouse.click(bx + 420, by + 330); p.wait_for_timeout(150); d = last(); db = sx(d)
    # 4) 배선: AND 출력 → D-FF D
    ab = sx(a); out = (ab[0] + ab[2] - 1, ab[1] + ab[3] / 2); dpin = (db[0] + 1, db[1] + db[3] * 20 / 60)
    tool('배선'); drag([out, (out[0] + 30, out[1]), (dpin[0] + 3, dpin[1] + 4)])
    w = last(); check('배선 저장(핀→핀: 핀 방향으로 나가는 auto 길)', w['tool'] == 'wire' and w['route'] == 'auto' and w.get('da') == 'r' and w.get('db') == 'l', (w['tool'], w.get('route'), w.get('da'), w.get('db')))
    def wpts(id):
        return p.evaluate(f"""document.querySelector('.yja-layer [data-stroke="{id}"] polyline').getAttribute('points').trim().split(' ').map(q=>q.split(',').map(Number))""")
    lx, ly = p.evaluate("(()=>{const r=document.querySelector('.yja-layer').getBoundingClientRect();return [r.left,r.top]})()")
    wp = wpts(w['id'])
    check('배선 끝이 AND 출력 핀', abs(wp[0][0] + lx - (ab[0] + ab[2])) < 2 and abs(wp[0][1] + ly - (ab[1] + ab[3] / 2)) < 2, (wp[0], ab))
    check('배선 끝이 D 핀', abs(wp[-1][0] + lx - db[0]) < 2 and abs(wp[-1][1] + ly - (db[1] + db[3] / 3)) < 2, (wp[-1], db))
    # 5) 배선 도구 그대로 AND 몸체를 끌면 옮겨지고 배선이 따라옴
    drag([(ab[0] + 25, ab[1] + 20), (ab[0] + 25 - 43, ab[1] + 20 + 57)])
    ab2 = sx(a); check('부품 끌어 옮김(격자 12px 단위)', abs(ab2[0] - ab[0] + 48) < 1.5 and abs(ab2[1] - ab[1] - 60) < 1.5, (round(ab2[0] - ab[0], 1), round(ab2[1] - ab[1], 1)))
    wp = wpts(w['id'])
    check('배선이 따라옴(시작 = 새 출력 핀, 가로세로만)', abs(wp[0][0] + lx - (ab2[0] + ab2[2])) < 2 and abs(wp[0][1] + ly - (ab2[1] + ab2[3] / 2)) < 2 and all(abs(wp[i][0] - wp[i + 1][0]) < .01 or abs(wp[i][1] - wp[i + 1][1]) < .01 for i in range(len(wp) - 1)), wp)
    check('끈 뒤에도 배선 도구 그대로', p.evaluate("T.btn('배선').getAttribute('aria-pressed')") == 'true')
    # 6) 누르기만 → 골라서 편집, 조작 단추
    db = sx(d); p.mouse.click(db[0] + 30, db[1] + 45); p.wait_for_timeout(200)
    check('부품 누르면 골라서 편집', p.evaluate("T.btn('편집').getAttribute('aria-pressed')") == 'true' and p.evaluate("document.querySelectorAll('.yja-note-actions button').length") >= 4,
          p.evaluate("[...document.querySelectorAll('.yja-note-actions button')].map(b=>b.textContent)"))
    # 7) R 회전 → 배선 끝이 D 핀 새 자리로
    p.keyboard.press('r'); p.wait_for_timeout(200); d2 = p.evaluate(f"T.st({json.dumps(d['id'])})"); db2 = sx(d)
    wp = wpts(w['id'])
    # 90° 회전: D 핀(왼쪽, 위에서 1/3) → 위쪽, 오른쪽에서 1/3
    check('R 회전(가로세로 바뀜)', d2.get('rot') == 1 and db2[2] > db2[3] - 1, (d2.get('rot'), [round(v) for v in db2]))
    check('회전 뒤 배선 끝이 D 핀 새 자리', abs(wp[-1][1] + ly - db2[1]) < 2 and abs(wp[-1][0] + lx - (db2[0] + db2[2] * 2 / 3)) < 2.5, (wp[-1], [round(v) for v in db2]))
    p.keyboard.press('x'); p.wait_for_timeout(150); check('X 반전', p.evaluate(f"T.st({json.dumps(d['id'])}).flip") is True)
    n0 = p.evaluate('T.data().strokes.length'); p.keyboard.press('Control+d'); p.wait_for_timeout(200)
    check('Ctrl+D 복제(새 것 선택)', p.evaluate('T.data().strokes.length') == n0 + 1 and p.evaluate("document.querySelectorAll('.yja-layer [data-yja-handle]').length") > 0)
    p.keyboard.press('Delete'); p.wait_for_timeout(150); check('Delete로 복제본 삭제', p.evaluate('T.data().strokes.length') == n0)
    p.keyboard.press('Escape')
    # 8) T 연결점: 기존 배선 가운데에서 새 배선 시작
    wp = wpts(w['id']); mid = ((wp[1][0] + wp[2][0]) / 2 + lx, (wp[1][1] + wp[2][1]) / 2 + ly)
    tool('배선'); drag([(mid[0] + 3, mid[1] + 2), (mid[0] + 3, mid[1] + 120)])
    w2 = last(); check('T 연결점(점 찍힘)', p.evaluate(f"""!!document.querySelector('.yja-layer [data-stroke="{w2['id']}"] circle')"""), w2.get('route'))
    # 9) 가운데 선 옮기기 · 꺾임 바꾸기
    tool('편집'); wp2 = wpts(w2['id']); pt2 = ((wp2[0][0] + wp2[1][0]) / 2 + lx, (wp2[0][1] + wp2[1][1]) / 2 + ly)
    p.mouse.click(*pt2); p.wait_for_timeout(150)
    hd = p.evaluate("(()=>{const h=document.querySelector('.yja-layer [data-yja-mid]');if(!h)return null;const r=h.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()")
    check('배선 고르면 가운데 손잡이', hd is not None)
    if hd:
        drag([tuple(hd), (hd[0], hd[1] + 30)]); m = p.evaluate(f"T.st({json.dumps(w2['id'])}).m")
        check('가운데 선 옮김(m 바뀜)', m is not None and abs(m - .5) > .05, m)
    wp = wpts(w['id']); pt = (wp[0][0] + lx + 5, wp[0][1] + ly); p.mouse.click(*pt); p.wait_for_timeout(150)
    tool('꺾임 바꾸기'); check('꺾임 바꾸기(auto → ㄹ자)', p.evaluate(f"T.st({json.dumps(w['id'])}).route") == 'hvh')
    p.keyboard.press('Escape')
    # 10) 부품 56종 모두 놓기
    p.evaluate("document.querySelector('.yja-board-nav button[aria-label=\\'새 판서노트\\']').click()"); p.wait_for_timeout(300)
    p.evaluate("T.btn('회로 크기 작게').click()")
    bx, by, bw, bh = p.evaluate("T.rect('.yja-board')")
    errs0 = len(errs); placed = 0; x0, y0 = bx + 60, by + 90; col = 0
    for c in cats:
        p.evaluate(f"T.btn('회로 분류 {c}').click()")
        names = p.evaluate("[...document.querySelectorAll('.yja-sym-group:not([hidden]) button.yja-sym')].map(b=>b.getAttribute('aria-label'))")
        for nm in names:
            tool(nm); px = x0 + (col % 15) * 95; py = y0 + (col // 15) * 200; p.mouse.click(px, py); p.wait_for_timeout(40); col += 1; placed += 1
    p.keyboard.press('Escape')
    kinds = p.evaluate("new Set(T.data().strokes.filter(s=>s.tool==='sym').map(s=>s.kind)).size")
    check('모든 부품 놓임·오류 없음', kinds == total and len(errs) == errs0, (kinds, total, errs[errs0:errs0 + 2]))
    if SHOT: p.screenshot(path=SHOT, clip={'x': bx, 'y': by, 'width': min(bw, 1500), 'height': 880})
    # 11) 저장 → 새로 열기 · 수강생
    before = p.evaluate('T.data().strokes'); start(clear=False)
    after = p.evaluate('T.data().strokes')
    keep = lambda L: sorted(json.dumps({k: s.get(k) for k in ('tool', 'kind', 'rot', 'flip', 'route', 'm')}, sort_keys=True) for s in L)
    check('새로 열어도 같음(회전·반전·꺾임·가운데 선 포함)', keep(before) == keep(after), len(after))
    snap = p.evaluate('YJA_LIVE_ENGINE.snapshot()')
    p.goto(URL); p.evaluate('localStorage.clear()'); p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
    p.evaluate('(s)=>YJA_LIVE_ENGINE.restore(JSON.parse(s))', snap); p.evaluate("T.btn('판서노트').click()"); p.wait_for_timeout(400)
    act = json.loads(snap)['activeBoard']; check('수강생 엔진이 받아 그림(지금 판서노트)', p.evaluate('T.n()') == sum(1 for x in after if x['anchor'] == act), (p.evaluate('T.n()'), len(after)))
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과')
sys.exit(0 if all(res) else 1)
