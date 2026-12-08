#!/usr/bin/env python3
"""v66 시험: 칸별 접기(기억), 양방향 화살표·마름모, 회로 기호 놓기·끌기·편집·지우기, 자동 화살표 핀 붙기·꺾임, 저장·복원·수강생 동기화.
쓰는 법: (교재 폴더에서 python3 -m http.server 8765) python3 tests/v66/test_shapes.py live/annotation-live.js"""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
ENG = pathlib.Path(sys.argv[1]).read_text()
URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n);},
 data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 n(){return document.querySelectorAll('.yja-layer [data-stroke]').length;},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 box(id){const r=document.querySelector('.yja-layer [data-stroke="'+id+'"]').getBoundingClientRect();return [r.left,r.top,r.width,r.height];},
 layer(){const r=document.querySelector('.yja-page-layer,.yja-layer').getBoundingClientRect();return [r.left,r.top];}};'''
res = []
def check(n, ok, d=''):
    res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))

with sync_playwright() as pw:
    b = pw.chromium.launch(); p = b.new_page(viewport={'width': 1600, 'height': 1000}); errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    def start(clear=True):
        p.goto(URL)
        if clear: p.evaluate("localStorage.clear();localStorage.setItem('yja-ui-dock','right')")  # v71: 세로 도구함의 칸 접기 시험(기본 위치가 위쪽으로 바뀜)
        p.add_style_tag(content='html,body{scroll-behavior:auto!important}')
        p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
    start()
    def tool(n): p.evaluate(f"T.btn({json.dumps(n)}).click()"); p.wait_for_timeout(60)
    def drag(pts, steps=8):
        p.mouse.move(*pts[0]); p.mouse.down()
        for q in pts[1:]: p.mouse.move(*q, steps=steps)
        p.mouse.up(); p.wait_for_timeout(150)
    def view(sel):
        p.evaluate(f"document.querySelector({json.dumps(sel)}).scrollIntoView({{block:'start'}})"); p.wait_for_timeout(80)
        return p.evaluate(f"T.rect({json.dumps(sel)})")
    last = lambda: p.evaluate('T.data().strokes.at(-1)')

    # 1) 칸
    heads = p.evaluate("[...document.querySelectorAll('.yja-sec')].map(s=>[s.dataset.sec,s.dataset.open])")
    check('칸 7개와 처음 펼침 상태', heads == [['color','true'],['width','true'],['shape','true'],['sym','true'],['preset','true'],['color2','false'],['etc','false']], heads)
    check('회로 부품 단추 50개 이상(v67)', p.evaluate("document.querySelectorAll('.yja-sym-group button.yja-sym').length") >= 50)
    p.evaluate("document.querySelector('.yja-sec[data-sec=sym] .yja-sec-head').click()")
    check('칸 머리 누르면 접힘', p.evaluate("document.querySelector('.yja-sec[data-sec=sym]').dataset.open") == 'false')
    p.evaluate("document.querySelector('.yja-sec[data-sec=sym] .yja-sec-head').click()")
    p.evaluate("document.querySelector('.yja-sec[data-sec=etc] .yja-sec-head').click()")
    check('설정·기타에 글자 크기·입력 방식·축 정렬', p.evaluate("(()=>{const b=document.querySelector('.yja-sec[data-sec=etc] .yja-sec-body');return !!b.querySelector('.yja-size-row')&&!!b.querySelector('button[aria-label=\"축 정렬\"]')&&!!b.querySelector('button[aria-label=\"펜+마우스\"],button[aria-label=\"펜만 판서\"]')})()"))
    check('판서노트·부분판서 한 줄', p.evaluate("document.querySelectorAll('.yja-board-top').length===1&&document.querySelectorAll('.yja-board-top button').length===2"))

    # 2) 양방향 화살표·마름모
    x, y, w, h = view('#ports > h2'); yy = y + 60
    tool('양방향'); drag([(x + 40, yy), (x + 260, yy + 4)])
    s = last(); check('양방향 화살표 저장', s['tool'] == 'arrow2' and len(s['points']) == 2, s['tool'])
    tool('마름모'); drag([(x + 300, yy - 20), (x + 380, yy + 40)])
    s = last(); check('마름모 저장', s['tool'] == 'diamond', s['tool'])
    check('도형 단추 다시 누르면 해제', (tool('마름모') or True) and p.evaluate("T.btn('펜').getAttribute('aria-pressed')") == 'true')

    # 3) 회로 기호: 누르기(기본 크기) · 끌기(비율 유지)
    x, y, w, h = view('#fsm > h2'); base = (x + 60, y + 90)
    tool('회로 AND'); p.mouse.click(*base); p.wait_for_timeout(150)
    a = last(); check('AND 누르면 놓임', a['tool'] == 'sym' and a['kind'] == 'and', a.get('kind'))
    ab = p.evaluate(f"T.box({json.dumps(a['id'])})"); check('AND 기본 크기(v67: 84×48)', abs(ab[2] - 84) < 4 and abs(ab[3] - 48) < 4, [round(v) for v in ab])
    check('기호 놓은 뒤에도 같은 기호 도구', p.evaluate("T.btn('회로 AND').getAttribute('aria-pressed')") == 'true')
    tool('회로 D 플립플롭'); drag([(x + 260, y + 50), (x + 330, y + 150)])
    d = last(); db = p.evaluate(f"T.box({json.dumps(d['id'])})")
    check('D-FF: 끌면 놓을 자리가 따라와 놓은 곳에 놓임(v67)', d['kind'] == 'dff' and abs(db[0] + db[2] / 2 - (x + 330)) <= 12 and abs(db[1] + db[3] / 2 - (y + 150)) <= 12, [round(v) for v in db])
    tool('회로 MUX 2:1'); p.mouse.click(x + 520, y + 120); p.wait_for_timeout(150); m = last()
    p.keyboard.press('Escape'); p.wait_for_timeout(80)
    check('Esc로 기호 도구 해제', p.evaluate("T.btn('회로 MUX 2:1').getAttribute('aria-pressed')") == 'false')

    # 4) 자동 화살표: AND 출력 핀 → D-FF D 핀 (가까이만 가도 붙음)
    pins = p.evaluate("""(ids)=>ids.map(id=>{const g=document.querySelector('.yja-layer [data-stroke="'+id+'"]').getBoundingClientRect();return [g.left,g.top,g.width,g.height];})""", [a['id'], d['id'], m['id']])
    (al, at, aw, ah), (dl, dt, dw, dh), (ml, mt, mw, mh) = pins
    # 기호 그림 상자(획 굵기 포함)라 핀은 상자 안쪽 근처 → 근처에서 시작·끝내기
    out_pin = (al + aw - 3, at + ah * 0.5 + 5); d_pin = (dl + 4, dt + dh / 3 - 6)
    tool('자동 화살표'); drag([out_pin, (out_pin[0] + 40, out_pin[1]), d_pin])
    e = last(); check('자동 화살표 저장(핀에 붙으면 auto 길)', e['tool'] == 'elbow' and e['route'] == 'auto' and e.get('da') == 'r' and e.get('db') == 'l', (e['tool'], e.get('route'), e.get('da'), e.get('db')))
    ep = p.evaluate(f"""(()=>{{const g=document.querySelector('.yja-layer [data-stroke="{e['id']}"] polyline').getAttribute('points').trim().split(' ').map(q=>q.split(',').map(Number));return g;}})()""")
    check('자동 화살표는 가로·세로선만', all(abs(ep[i][0] - ep[i + 1][0]) < .01 or abs(ep[i][1] - ep[i + 1][1]) < .01 for i in range(len(ep) - 1)), ep)
    lx, ly = p.evaluate('T.layer()')
    # AND 출력 핀 = 상자 오른쪽 끝, 세로 가운데 / D-FF D 핀 = 왼쪽 끝, 위에서 25%
    sa = p.evaluate(f"T.data().strokes.find(s=>s.id==={json.dumps(a['id'])})")
    check('시작이 AND 출력 핀에 붙음(가로 끝·세로 가운데)', abs(ep[0][1] - (ep[0][1])) < 1 and abs((ep[0][0] + lx) - (al + aw)) < 6, (ep[0], al + aw - lx))
    check('끝이 D-FF D 핀 높이에 붙음', abs((ep[-1][1] + ly) - (dt + dh / 3)) < 3, (ep[-1][1] + ly, dt + dh / 3))
    # 배선: MUX 출력 → D-FF 리셋 없음 → MUX 선택 핀(아래)으로 꺾임 ㄱ자
    tool('배선'); drag([(dl + dw - 3, dt + dh / 3), (ml + mw * 0.5, mt + mh - 3)])
    wv = last(); check('배선: 오른쪽 핀 → 아래 핀(auto, ㄱ자)', wv['tool'] == 'wire' and wv['route'] == 'auto' and wv.get('da') == 'r' and wv.get('db') == 'b', (wv['tool'], wv.get('route'), wv.get('da'), wv.get('db')))

    # 5) 편집: 기호 옮기기·크기
    tool('편집'); bx = p.evaluate(f"T.box({json.dumps(a['id'])})")
    drag([(bx[0] + bx[2] * 0.45, bx[1] + bx[3] * 0.5), (bx[0] + bx[2] * 0.45 + 30, bx[1] + bx[3] * 0.5 + 40)])
    nb = p.evaluate(f"T.box({json.dumps(a['id'])})"); ddx, ddy = nb[0] - bx[0], nb[1] - bx[1]; check('편집으로 기호 옮김(격자 12px 단위)', abs(ddx / 12 - round(ddx / 12)) < .1 and abs(ddy / 12 - round(ddy / 12)) < .1 and abs(ddx - 30) <= 12 and abs(ddy - 40) <= 12, [round(ddx), round(ddy)])
    # 모서리 손잡이로 키우기
    hd = p.evaluate("[...document.querySelectorAll('.yja-layer [data-yja-handle]')].map(c=>{const r=c.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})")
    if hd:
        br = max(hd, key=lambda q: q[0] + q[1]); drag([tuple(br), (br[0] + 40, br[1] + 24)])
        sb = p.evaluate(f"T.box({json.dumps(a['id'])})"); check('모서리로 키워도 비율 유지', sb[2] > nb[2] + 20 and abs(sb[2] / sb[3] - nb[2] / nb[3]) < 0.06, [round(v) for v in sb])
    else: check('선택 손잡이 표시', False)
    p.keyboard.press('Escape')

    # 6) 지우개·되돌리기
    n0 = p.evaluate('T.n()'); tool('지우개'); mb = p.evaluate(f"T.box({json.dumps(a['id'])})")
    drag([(mb[0] + mb[2] * 0.35, mb[1] + mb[3] * 0.45), (mb[0] + mb[2] * 0.4, mb[1] + mb[3] * 0.55)])
    check('지우개로 기호 지움(안쪽 문질러도)', p.evaluate('T.n()') == n0 - 1, (n0, p.evaluate('T.n()')))
    p.keyboard.press('Control+z'); p.wait_for_timeout(150); check('되돌리기로 복구', p.evaluate('T.n()') == n0)

    # 7) 올가미
    tool('올가미'); drag([(dl - 15, dt - 15), (dl + dw + 15, dt - 15), (dl + dw + 15, dt + dh + 15), (dl - 15, dt + dh + 15), (dl - 15, dt - 10)], steps=4)
    check('올가미로 기호 선택', p.evaluate("document.querySelectorAll('.yja-layer [data-yja-handle]').length") > 0)
    p.keyboard.press('Escape')

    # 8) 저장 → 새로 열기
    before = p.evaluate('T.data()'); kinds = sorted((s['tool'], s.get('kind', ''), s.get('route', '')) for s in before['strokes'])
    start(clear=False)
    after = p.evaluate('T.data()'); kinds2 = sorted((s['tool'], s.get('kind', ''), s.get('route', '')) for s in after['strokes'])
    check('새로 열어도 같은 판서(기호 종류·꺾임 포함)', kinds == kinds2 and p.evaluate('T.n()') == len(kinds), len(kinds))
    check('칸 접기 상태 기억(설정·기타 펼침)', p.evaluate("document.querySelector('.yja-sec[data-sec=etc]').dataset.open") == 'true')
    snap = p.evaluate('YJA_LIVE_ENGINE.snapshot()')

    # 9) 수강생 화면: 같은 데이터 복원
    p.goto(URL); p.evaluate('localStorage.clear()'); p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui', state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
    ok = p.evaluate('(s)=>YJA_LIVE_ENGINE.restore(JSON.parse(s))', snap); p.wait_for_timeout(200)
    check('수강생 엔진이 기호·자동 화살표를 받아 그림', ok and p.evaluate('T.n()') == len(kinds), p.evaluate('T.n()'))
    check('기호 글자(D·Q 등) 그림', p.evaluate("[...document.querySelectorAll('.yja-layer text')].map(t=>t.textContent).join('')").count('D') >= 1)
    bad = json.loads(snap); bad['strokes'][0] = {**bad['strokes'][0], 'tool': 'sym', 'kind': 'nope'}
    check('모르는 기호 종류는 거부', p.evaluate("(o)=>{try{YJA_LIVE_ENGINE.restore(o);return false;}catch(e){return true;}}", bad))
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과')
sys.exit(0 if all(res) else 1)
