#!/usr/bin/env python3
"""v60 부분판서 자동 시험 — 실제 교재(amd_soc_p1 12.1)를 로컬에서 열고 판서 Live 엔진을 넣어 시험한다."""
import json, sys, pathlib
from playwright.sync_api import sync_playwright

ENGINE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '/home/claude/textbook_handwirte_engine/live/annotation-live.js').read_text()
URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
OUT = pathlib.Path('/home/claude/p2work/v60test')
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok), detail)); print(('통과 ' if ok else '실패 ') + name + (' · ' + str(detail) if detail else ''))

JS_HELP = r'''
window.T = {
  boxes(){return [...document.querySelectorAll('.yja-layer [data-stroke]')].filter(n=>n.style.visibility!=='hidden').map(n=>{const r=n.getBoundingClientRect();return {id:n.dataset.stroke,top:r.top+scrollY,left:r.left,bottom:r.bottom+scrollY,h:r.height,w:r.width};});},
  docTop(sel){const e=document.querySelector(sel);const r=e.getBoundingClientRect();return r.top+scrollY;},
  data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
  status(){return document.querySelector('.yja-ui [role=status], .yja-ui .yja-status')?.textContent||'';},
  btn(name){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===name);},
};
'''

def start(page, clear=True):
    page.goto(URL)
    if clear: page.evaluate('localStorage.clear()')
    page.add_style_tag(content='html,body{scroll-behavior:auto!important}')
    page.add_script_tag(content=ENGINE)
    page.wait_for_selector('.yja-ui', state='attached', timeout=5000)
    page.evaluate(JS_HELP)
    page.wait_for_timeout(300)

def scroll_to(page, doc_y):
    page.evaluate(f'window.scrollTo(0,{doc_y}-200)'); page.wait_for_timeout(150)
    return page.evaluate('scrollY')

def draw(page, pts):
    page.mouse.move(*pts[0]); page.mouse.down()
    for p in pts[1:]: page.mouse.move(*p, steps=6)
    page.mouse.up(); page.wait_for_timeout(120)

def stroke_at(page, sel, dx=10, dy=-6, length=180):
    """sel 요소 왼쪽 위 근처에 가로선을 긋고 문서 좌표를 돌려준다."""
    y = page.evaluate(f'T.docTop({json.dumps(sel)})'); sy = scroll_to(page, y)
    r = page.evaluate(f'(()=>{{const r=document.querySelector({json.dumps(sel)}).getBoundingClientRect();return [r.left,r.top,r.width]}})()')
    x0, y0 = r[0] + dx, r[1] + dy + 20
    draw(page, [(x0, y0), (x0 + length / 2, y0 + 3), (x0 + length, y0)])

def rel(page, sel):
    """각 획의 위치를 기준 요소 위끝과의 차이로."""
    top = page.evaluate(f'T.docTop({json.dumps(sel)})')
    return top

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 1400, 'height': 900}, device_scale_factor=1)
    page = ctx.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    start(page)
    check('엔진 켜짐(v60)', page.evaluate("window.__YJA_LIVE_V1?.version")=='60.0.0', page.evaluate("window.__YJA_LIVE_V1?.version"))
    check('부분판서 단추 있음', page.evaluate("!!T.btn('부분판서')"))

    # 1) 기존 판서: 위(00 절 문단), 아래(01 절 제목, 03 절 코드 옆) — 전체 판서
    stroke_at(page, '#overview > p')
    stroke_at(page, '#ports > h2')
    stroke_at(page, '#fsm > h2')
    n0 = len(page.evaluate('T.data().strokes'))
    check('기존 판서 3획 저장', n0 == 3, n0)
    ref = {'#overview > p': page.evaluate("T.docTop('#overview > p')"), '#ports > h2': page.evaluate("T.docTop('#ports > h2')"), '#fsm > h2': page.evaluate("T.docTop('#fsm > h2')")}
    before = page.evaluate('T.boxes()')
    page.screenshot(path=str(OUT/'s0_before.png'))

    # 2) 부분판서: 00 절 그림 바로 아래를 눌러 빈칸 끼우기
    page.evaluate("T.btn('부분판서').click()")
    fig_bottom = page.evaluate("(()=>{const f=document.querySelector('#overview figure');f.scrollIntoView({block:'center'});const r=f.getBoundingClientRect();return [r.left+200,r.bottom+4]})()")
    page.wait_for_timeout(150)
    page.mouse.move(fig_bottom[0], fig_bottom[1]); page.wait_for_timeout(100)
    check('끼울 자리 안내선 표시', page.evaluate("!document.querySelector('.yja-gap-guide').hidden"))
    page.screenshot(path=str(OUT/'s1_guide.png'))
    page.mouse.click(fig_bottom[0], fig_bottom[1]); page.wait_for_timeout(250)
    gap = page.evaluate("(()=>{const g=document.querySelector('.yja-gap');if(!g)return null;const r=g.getBoundingClientRect();return {h:r.height,prev:g.previousElementSibling.tagName,id:g.dataset.yjaGap}})()")
    check('빈칸 끼워짐(그림 바로 아래, 높이 260)', gap and gap['prev'] == 'FIGURE' and abs(gap['h'] - 260) < 1.5, gap)
    shift = page.evaluate("T.docTop('#ports > h2')") - ref['#ports > h2']
    check('아래 내용이 빈칸 높이만큼만 밀림', abs(shift - 260) < 1.5, shift)
    after = page.evaluate('T.boxes()')
    def same_rel(b0, b1, sel, sh):
        return abs((b1['top']) - (b0['top'] + sh)) < 1.5
    bmap = {x['id']: x for x in before}; amap = {x['id']: x for x in after}
    ids = [s['id'] for s in page.evaluate('T.data().strokes') if not s['anchor'].startswith('__yja_gap__')]
    check('빈칸 위 판서 제자리', abs(amap[ids[0]]['top'] - bmap[ids[0]]['top']) < 1.5, (bmap[ids[0]]['top'], amap[ids[0]]['top']))
    check('빈칸 아래 판서 함께 내려감(01 절)', abs(amap[ids[1]]['top'] - bmap[ids[1]]['top'] - 260) < 1.5, amap[ids[1]]['top'] - bmap[ids[1]]['top'])
    check('빈칸 아래 판서 함께 내려감(03 절)', abs(amap[ids[2]]['top'] - bmap[ids[2]]['top'] - 260) < 1.5, amap[ids[2]]['top'] - bmap[ids[2]]['top'])
    check('배치 변경으로 숨은 판서 없음', len(after) == 3 and '배치 변경 숨김' not in page.evaluate('T.status()'), page.evaluate('T.status()'))
    check('끼운 뒤 펜으로 돌아옴', page.evaluate("T.btn('펜').getAttribute('aria-pressed')") == 'true')

    # 3) 빈칸에 쓰기
    g = page.evaluate("(()=>{const r=document.querySelector('.yja-gap').getBoundingClientRect();return [r.left,r.top,r.width,r.height]})()")
    draw(page, [(g[0]+40, g[1]+60), (g[0]+160, g[1]+140), (g[0]+300, g[1]+80), (g[0]+420, g[1]+170)])
    draw(page, [(g[0]+40, g[1]+210), (g[0]+500, g[1]+210)])
    d = page.evaluate('T.data()')
    gapInk = [s for s in d['strokes'] if s['anchor'] == gap['id']]
    check('빈칸 판서 2획 저장(빈칸 앵커)', len(gapInk) == 2 and len(d.get('gaps', [])) == 1, (len(gapInk), d.get('gaps')))
    page.screenshot(path=str(OUT/'s2_gap_ink.png'))

    # 4) 접기 → 기존 판서 원래 자리, 빈칸 판서 숨김
    page.mouse.click(*page.evaluate("(()=>{const r=document.querySelector('.yja-gap [data-act=toggle]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")); page.wait_for_timeout(250)
    folded = {x['id']: x for x in page.evaluate('T.boxes()')}
    check('접으면 빈칸 판서 숨김', all(s['id'] not in folded for s in gapInk) and len(folded) == 3, len(folded))
    check('접으면 교재 판서 원래 자리', all(abs(folded[i]['top'] - bmap[i]['top']) < 1.5 for i in ids), [round(folded[i]['top'] - bmap[i]['top'], 2) for i in ids])
    check('접은 상태 저장', page.evaluate('T.data().gaps[0].open') is False)
    page.screenshot(path=str(OUT/'s3_folded.png'))
    page.mouse.click(*page.evaluate("(()=>{const r=document.querySelector('.yja-gap [data-act=toggle]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})()")); page.wait_for_timeout(250)
    reopened = {x['id']: x for x in page.evaluate('T.boxes()')}
    check('다시 펼치면 5획 모두 보임', len(reopened) == 5, len(reopened))

    # 5) 늘리기·줄이기
    def act(a):
        page.mouse.click(*page.evaluate(f"(()=>{{const r=document.querySelector('.yja-gap [data-act={a}]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}})()")); page.wait_for_timeout(250)
    act('grow'); h1 = page.evaluate("document.querySelector('.yja-gap').getBoundingClientRect().height")
    check('늘리기 +160', abs(h1 - 420) < 1.5, h1)
    grown = {x['id']: x for x in page.evaluate('T.boxes()')}
    check('늘린 뒤 아래 판서도 따라 내려감', abs(grown[ids[1]]['top'] - bmap[ids[1]]['top'] - 420) < 1.5, grown[ids[1]]['top'] - bmap[ids[1]]['top'])
    act('shrink'); act('shrink'); h2 = page.evaluate("document.querySelector('.yja-gap').getBoundingClientRect().height")
    check('줄이기는 빈칸 판서가 잘리지 않는 데까지만', 215 <= h2 < 260, h2)

    # 6) 되돌리기·다시 실행
    n_hist = page.evaluate('T.data().gaps[0].h')
    page.evaluate("T.btn('취소')?.click()") if page.evaluate("!!T.btn('취소')") else page.keyboard.press('Control+z')
    page.wait_for_timeout(200)
    check('되돌리기로 빈칸 크기 복원', page.evaluate('T.data().gaps[0].h') != n_hist, (n_hist, page.evaluate('T.data().gaps[0].h')))

    # 7) 새로고침 후 복원
    saved = page.evaluate('T.data()')
    snap_rel = {x['id']: x['top'] for x in page.evaluate('T.boxes()')}
    start(page, clear=False)
    page.wait_for_timeout(300)
    re = {x['id']: x['top'] for x in page.evaluate('T.boxes()')}
    check('새로고침 후 빈칸 복원', page.evaluate("document.querySelectorAll('.yja-gap').length") == 1)
    check('새로고침 후 5획 같은 자리', len(re) == 5 and all(abs(re[i] - snap_rel[i]) < 1.5 for i in snap_rel), [round(re.get(i, -999) - snap_rel[i], 2) for i in snap_rel])

    # 8) 판서 Live: 강사 snapshot → 수강생 restore
    snap = page.evaluate('window.YJA_LIVE_ENGINE.snapshot()')
    ctx2 = b.new_context(viewport={'width': 1400, 'height': 900}); p2 = ctx2.new_page()
    p2.on('pageerror', lambda e: errors.append('학생:' + str(e)))
    start(p2)
    p2.evaluate(f'window.YJA_LIVE_ENGINE.restore(JSON.parse({json.dumps(snap)}))'); p2.wait_for_timeout(300)
    st = {x['id']: x['top'] for x in p2.evaluate('T.boxes()')}
    check('수강생 화면에 빈칸·판서 동기화', p2.evaluate("document.querySelectorAll('.yja-gap').length") == 1 and len(st) == 5 and all(abs(st[i] - re[i]) < 1.5 for i in re), [round(st.get(i, -999) - re[i], 2) for i in re])
    p2.screenshot(path=str(OUT/'s4_student.png'))
    ctx2.close()

    # 9) 절별 판서 모드에서도
    page.evaluate("T.btn('전체 판서')?.click()"); page.wait_for_timeout(200)
    stroke_at(page, '#fifo > h2')
    secInk = [s for s in page.evaluate('T.data().strokes') if s['anchor'] == 'fifo']
    check('절별 판서 저장', len(secInk) == 1)
    top_before = {x['id']: x['top'] for x in page.evaluate('T.boxes()')}
    stroke_at(page, '#overview > h2', dy=30)
    page.evaluate("T.btn('부분판서').click()")
    pos = page.evaluate("(()=>{const f=document.querySelector('#ports > h2');const r=f.getBoundingClientRect();return [r.left+200,r.bottom+3]})()")
    page.mouse.click(*pos); page.wait_for_timeout(250)
    top_after = {x['id']: x['top'] for x in page.evaluate('T.boxes()')}
    gtop = page.evaluate("[...document.querySelectorAll('.yja-gap')].at(-1).getBoundingClientRect().top+scrollY")
    gh = page.evaluate("[...document.querySelectorAll('.yja-gap')].at(-1).getBoundingClientRect().height")
    check('두 번째 빈칸(절별 판서) 뒤 판서 정렬', all(abs(top_after[i] - top_before[i] - (gh if top_before[i] > gtop else 0)) < 1.5 for i in top_before) and '배치 변경 숨김' not in page.evaluate('T.status()'),
          [round(top_after[i] - top_before[i], 1) for i in top_before])

    # 10) 빈칸 지우기(판서 있으면 두 번 눌러야)
    first = page.evaluate("document.querySelector('.yja-gap').dataset.yjaGap")
    page.evaluate("document.querySelector('.yja-gap').scrollIntoView({block:'center'})"); page.wait_for_timeout(100)
    act('remove')
    check('판서 있는 빈칸: 첫 누름은 확인만', page.evaluate("document.querySelectorAll('.yja-gap').length") == 2, page.evaluate("document.querySelector('.yja-gap [data-act=remove]').textContent"))
    act('remove')
    d = page.evaluate('T.data()')
    check('두 번째 누름에 빈칸과 그 판서 지움', page.evaluate("document.querySelectorAll('.yja-gap').length") == 1 and not any(s['anchor'] == first for s in d['strokes']))
    page.keyboard.press('Control+z'); page.wait_for_timeout(200)
    check('되돌리기로 빈칸·판서 살림', page.evaluate("document.querySelectorAll('.yja-gap').length") == 2 and sum(1 for s in page.evaluate('T.data().strokes') if s['anchor'] == first) == 2)

    # 11) 숨김(눈) → 빈칸도 사라지고 교재 원래 모양
    page.evaluate("T.btn('숨김').click()"); page.wait_for_timeout(200)
    check('판서 숨기면 빈칸도 사라짐', page.evaluate("[...document.querySelectorAll('.yja-gap')].every(g=>g.getBoundingClientRect().height===0)") and abs(page.evaluate("T.docTop('#ports > h2')") - ref['#ports > h2']) < 1.5)
    page.evaluate("T.btn('숨김').click()"); page.wait_for_timeout(200)

    check('페이지 오류 없음', not errors, errors[:3])
    json.dump({'saved': saved}, open(OUT/'saved.json', 'w'), ensure_ascii=False)
    b.close()

bad = [r for r in results if not r[1]]
print(f'\n{len(results)-len(bad)}/{len(results)} 통과')
sys.exit(1 if bad else 0)
