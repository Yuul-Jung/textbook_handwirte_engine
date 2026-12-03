#!/usr/bin/env python3
"""지우개 검증: 전체 판서·절별 판서·판서노트·부분판서 빈칸·빈칸 아래 판서를 지우개 단추와 펜 옆 버튼으로 지운다."""
import json, sys, pathlib
from playwright.sync_api import sync_playwright
ENG = pathlib.Path(sys.argv[1]).read_text(); WITH_GAP = 'gap' in sys.argv[2:]
URL = 'http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n);},
 data(){const k=Object.keys(localStorage).find(k=>k.startsWith('yja-live:'));return k?JSON.parse(localStorage.getItem(k)):null;},
 n(){return document.querySelectorAll('.yja-layer [data-stroke]').length;},
 rect(s){const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.width,r.height];}};'''
res=[]
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · '+str(d) if d!='' else ''))
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_page(viewport={'width':1400,'height':900}); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)))
    p.goto(URL); p.evaluate('localStorage.clear()'); p.add_style_tag(content='html,body{scroll-behavior:auto!important}')
    p.add_script_tag(content=ENG); p.wait_for_selector('.yja-ui',state='attached'); p.evaluate(HELP); p.wait_for_timeout(300)
    def tool(n): p.evaluate(f"T.btn({json.dumps(n)}).click()"); p.wait_for_timeout(60)
    def drag(pts, button='left'):
        p.mouse.move(*pts[0]); p.mouse.down(button=button)
        for q in pts[1:]: p.mouse.move(*q, steps=8)
        p.mouse.up(button=button); p.wait_for_timeout(150)
    def view(sel): p.evaluate(f"document.querySelector({json.dumps(sel)}).scrollIntoView({{block:'center'}})"); p.wait_for_timeout(80); return p.evaluate(f"T.rect({json.dumps(sel)})")
    def line_at(sel, dy):
        x,y,w,h=view(sel); yy=y+dy; drag([(x+40,yy),(x+300,yy)]); return (x,yy)
    def erase_at(x,yy, how='tool'):
        if how=='tool': tool('지우개'); drag([(x+150,yy-30),(x+150,yy+30)])
        else: drag([(x+150,yy-30),(x+150,yy+30)], button='right')   # 마우스 오른쪽 = 지우개(펜 옆 버튼과 같은 길)
    if WITH_GAP:
        tool('부분판서'); x,y,w,h=view('#overview figure'); p.mouse.click(x+100,y+h+3); p.wait_for_timeout(200)
    cases=[]
    # 1) 전체 판서(빈칸 아래)
    tool('펜'); c=line_at('#ports > h2', 40); n0=p.evaluate('T.n()'); erase_at(*c); cases.append(('전체 판서 · 지우개 단추', n0, p.evaluate('T.n()')))
    tool('펜'); c=line_at('#fsm > h2', 40); n0=p.evaluate('T.n()'); erase_at(*c,'right'); cases.append(('전체 판서 · 오른쪽 버튼 지우기', n0, p.evaluate('T.n()')))
    # 2) 지우개로 지운 뒤 펜으로 돌아왔는지
    pen_back = p.evaluate("T.btn('펜').getAttribute('aria-pressed')")
    # 3) 절별 판서
    tool('전체 판서'); tool('펜'); c=line_at('#fifo > h2', 40); n0=p.evaluate('T.n()'); erase_at(*c); cases.append(('절별 판서 · 지우개 단추', n0, p.evaluate('T.n()')))
    tool('절별 판서') if p.evaluate("!!T.btn('절별 판서')") else None
    # 4) 빈칸 안
    if WITH_GAP:
        tool('펜'); x,y,w,h=view('.yja-gap'); yy=y+120; drag([(x+40,yy),(x+300,yy)]); n0=p.evaluate('T.n()'); erase_at(x,yy); cases.append(('부분판서 빈칸 안 · 지우개', n0, p.evaluate('T.n()')))
    # 5) 판서노트
    tool('판서노트'); p.wait_for_timeout(200); tool('펜'); x,y,w,h=p.evaluate("T.rect('.yja-board')"); yy=y+200; drag([(x+100,yy),(x+400,yy)]); n0=p.evaluate('T.n()'); erase_at(x+60,yy); cases.append(('판서노트 · 지우개', n0, p.evaluate('T.n()'))); tool('판서노트')
    for name,a,bb in cases: check(name+' (하나 지워짐)', bb==a-1, (a,bb))
    check('지우개로 지운 뒤 펜으로 복귀', pen_back=='true', pen_back)
    d=p.evaluate('T.data()'); check('저장값 획 수 = 화면 획 수', len(d['strokes'])==p.evaluate('T.n()') , (len(d['strokes']),p.evaluate('T.n()')))
    check('페이지 오류 없음', not errs, errs[:3])
    b.close()
print(f'{sum(res)}/{len(res)} 통과')
