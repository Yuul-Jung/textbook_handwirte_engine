#!/usr/bin/env python3
"""v61 나스 저장 시험 — 시험용 WordPress 흉내(router.php, 실제 yj-live-class 플러그인 코드) + 실제 교재 쪽 + 판서 Live 엔진."""
import json, gzip, glob, os, pathlib, sys
from playwright.sync_api import sync_playwright
ENGINE = pathlib.Path('/home/claude/textbook_handwirte_engine/live/annotation-live.js').read_text()
BASE = 'http://127.0.0.1:8770'; URL = BASE + '/learn/courses/amd_soc_p1/p1_12_1_uart_rx1_v02.html'
UP = '/home/claude/p2work/v61test/wp/uploads'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n);},
 ls(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 n(){return document.querySelectorAll('.yja-layer [data-stroke]').length;},
 info(){return document.querySelector('.yja-ui').textContent;},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];}};'''
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
def server_files():
    out = {}
    for f in glob.glob(UP + '/**/*.json.gz', recursive=True):
        out[os.path.basename(f)] = json.loads(gzip.open(f).read())
    return out

with sync_playwright() as pw:
    b = pw.chromium.launch(); ctx = b.new_context(viewport={'width': 1400, 'height': 900}); page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    def cookie(**kv):
        ctx.add_cookies([{'name': k, 'value': v, 'url': BASE} for k, v in kv.items()])
    def open_(wait=900):
        page.goto(URL); page.add_style_tag(content='html,body{scroll-behavior:auto!important}')
        page.add_script_tag(content=ENGINE); page.wait_for_selector('.yja-ui', state='attached'); page.evaluate(HELP); page.wait_for_timeout(wait)
    def draw(sel, dy=0):
        page.evaluate(f"document.querySelector({json.dumps(sel)}).scrollIntoView({{block:'center'}})"); page.wait_for_timeout(80)
        x, y, w, h = page.evaluate(f"T.rect({json.dumps(sel)})")
        page.mouse.move(x+20, y+h/2+dy); page.mouse.down(); page.mouse.move(x+200, y+h/2+dy+5, steps=6); page.mouse.up(); page.wait_for_timeout(100)

    # 1) 수강생(설정 없음): 지금처럼 브라우저 저장
    cookie(stubuser='student'); page.goto(URL); page.evaluate('localStorage.clear()'); open_(400)
    check('수강생 화면에는 나스 설정 없음', page.evaluate("!document.getElementById('yj-ink-config')"))
    draw('#overview > p'); draw('#ports > h2')
    check('수강생 판서는 브라우저 저장', len((page.evaluate('T.ls()') or {}).get('strokes', [])) == 2)
    check('수강생은 나스에 아무것도 안 올림', not server_files())

    # 2) 강사: 처음 열면 이 PC 판서를 나스로 옮김
    cookie(stubuser='teacher'); open_(2500)
    files = server_files()
    check('처음 열면 브라우저 판서 2획을 나스로 옮김', len(files) == 1 and len(list(files.values())[0]['strokes']) == 2, list(files))
    check('상태 표시: 나스 저장', '나스 저장' in page.evaluate('T.info()'), page.evaluate("T.info().match(/나스[^·]*/)?.[0]"))
    ls_before = page.evaluate("JSON.stringify(T.ls())")

    # 3) 브라우저 저장소를 가득 채운 상태에서도 강사 판서는 나스에 저장
    filled = page.evaluate("(()=>{let i=0;try{for(;i<400;i++)localStorage.setItem('__fill'+i,'x'.repeat(100000));}catch(e){return [i,e.name];}return [i,'none'];})()")
    check('브라우저 저장소 가득 참(시험 조건)', filled[1] == 'QuotaExceededError', filled)
    draw('#fsm > h2'); draw('#fifo > h2'); page.wait_for_timeout(2500)
    files = server_files(); f0 = list(files.values())[0]
    check('저장소가 가득 차도 나스에 4획 저장', len(files) == 1 and len(f0['strokes']) == 4)
    check('저장 실패 경고 없음', '저장 불가' not in page.evaluate('T.info()') and '저장 0/' not in page.evaluate('T.info()'), page.evaluate("T.info().match(/저장 \\d+\\/\\d+/)?.[0]"))
    check('브라우저 저장소의 이 장 기록은 건드리지 않음', page.evaluate("JSON.stringify(T.ls())") == ls_before)
    page.evaluate("for(const k of Object.keys(localStorage))if(k.startsWith('__fill'))localStorage.removeItem(k)")

    # 4) 브라우저 기록을 지우고 새로 열어도 나스에서 불러옴
    page.evaluate("localStorage.clear()"); open_(2000)
    check('나스에서 4획 불러옴', page.evaluate('T.n()') == 4, page.evaluate('T.n()'))

    # 5) 나스가 끊긴 동안: 이 PC(IndexedDB)에 보관 → 다시 열어도 남음 → 연결되면 올림
    cookie(stubdown='1')
    draw('#overview > h2'); page.wait_for_timeout(2200)
    check('끊김 표시', '연결 안 됨' in page.evaluate('T.info()'))
    check('끊긴 동안 나스는 4획 그대로', len(list(server_files().values())[0]['strokes']) == 4)
    pend = page.evaluate("new Promise(ok=>{const r=indexedDB.open('yja-ink',1);r.onsuccess=()=>{const q=r.result.transaction('pending').objectStore('pending').getAll();q.onsuccess=()=>ok(q.result.map(x=>JSON.parse(x.raw).strokes.length));};})")
    check('이 PC에 5획 임시 보관', pend == [5], pend)
    page.evaluate("window.onbeforeunload=null"); page.goto('about:blank')
    open_(1500)
    check('끊긴 채 다시 열어도 5획 보임', page.evaluate('T.n()') == 5, page.evaluate('T.n()'))
    cookie(stubdown='0'); page.wait_for_timeout(16500)
    check('연결되면 자동으로 나스에 5획', len(list(server_files().values())[0]['strokes']) == 5)
    pend = page.evaluate("new Promise(ok=>{const r=indexedDB.open('yja-ink',1);r.onsuccess=()=>{const q=r.result.transaction('pending').objectStore('pending').count();q.onsuccess=()=>ok(q.result);};})")
    check('올린 뒤 임시 보관 비움', pend == 0, pend)

    # 6) 날짜별: 다른 날 저장 → 날짜 2개, 지난 날짜 불러오기·되돌리기
    cookie(stubday='2026-12-04'); draw('#rtl > h2'); page.wait_for_timeout(2200)
    names = sorted(server_files())
    check('날짜별 파일 2개', len(names) == 2 and names[1].startswith('2026-12-04'), names)
    page.evaluate("T.btn('지난 판서').click()"); page.wait_for_selector('.yja-ink-days li button'); page.wait_for_timeout(200)
    days = page.evaluate("[...document.querySelectorAll('.yja-ink-days li button')].map(b=>b.textContent)")
    check('지난 판서 목록', len(days) == 2 and days[0].startswith('2026-12-04'), days)
    page.screenshot(path='/home/claude/p2work/v61test/i1_days.png')
    page.evaluate("[...document.querySelectorAll('.yja-ink-days li button')][1].click()"); page.wait_for_timeout(500)
    check('지난 날짜(5획) 불러옴', page.evaluate('T.n()') == 5, page.evaluate('T.n()'))
    page.keyboard.press('Control+z'); page.wait_for_timeout(300)
    check('되돌리기로 오늘 판서(6획)', page.evaluate('T.n()') == 6, page.evaluate('T.n()'))

    # 7) 교재가 바뀐 경우(개정): 이전 판 판서를 이어받아 새 판으로 저장
    page.wait_for_timeout(2000); cookie(stubedit='1'); open_(2500)
    check('교재가 바뀌어도 이전 판 판서 이어받음', page.evaluate('T.n()') >= 5, page.evaluate('T.n()'))
    tags = {n.split('__')[1] for n in server_files()}
    check('새 교재판 이름으로도 저장', len(tags) == 2, tags)
    cookie(stubedit='0')

    # 8) 다른 사람이 나스 판서를 못 읽음 / 형식이 다른 파일은 거부
    r = page.evaluate("fetch('/wp-admin/admin-ajax.php?action=yj_ink_days&_wpnonce=nonce-yj_ink-2&course=amd_soc_p1&ks=yja-live&kc=a&kch=b&kr=c').then(r=>r.status)")
    check('강사 아닌 계정은 거부', r == 403, r)
    r = page.evaluate("""(async()=>{const fd=new FormData();for(const [k,v] of Object.entries({action:'yj_ink_save',_wpnonce:JSON.parse(document.getElementById('yj-ink-config').textContent).nonce,course:'amd_soc_p1',ks:'yja-live',kc:'x',kch:'y',kr:'z'}))fd.append(k,v);
      const gz=await new Response(new Blob(['{"schema":1,"course":"other","chapter":"y","revision":"z","strokes":[]}']).stream().pipeThrough(new CompressionStream('gzip'))).blob();fd.append('blob',gz,'a.gz');
      return (await fetch('/wp-admin/admin-ajax.php',{method:'POST',body:fd})).status;})()""")
    check('형식이 맞지 않는 판서는 거부', r == 400, r)
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'\n{sum(res)}/{len(res)} 통과')
