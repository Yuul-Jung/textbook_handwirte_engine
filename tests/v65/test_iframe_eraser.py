import json, pathlib, sys
from playwright.sync_api import sync_playwright
ENG=pathlib.Path(sys.argv[1]).read_text()
with sync_playwright() as pw:
    b=pw.chromium.launch();p=b.new_page(viewport={'width':1400,'height':900});errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
    p.goto('http://127.0.0.1:8765/__livewrap.html');p.wait_for_timeout(800)
    f=p.frame_locator('#f');fr=p.frames[1];fr.evaluate('localStorage.clear()')
    fr.add_script_tag(content=ENG);fr.wait_for_timeout(600)
    fr.evaluate("window.B=n=>[...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n)")
    fr.evaluate("document.querySelector('#ports > h2').scrollIntoView({block:'center',behavior:'instant'})");p.wait_for_timeout(200)
    r=fr.evaluate("(()=>{const r=document.querySelector('#ports > h2').getBoundingClientRect();return [r.left,r.top]})()")
    x,y=r
    def drag(pts):
        p.mouse.move(*pts[0]);p.mouse.down()
        for q in pts[1:]:p.mouse.move(*q,steps=10)
        p.mouse.up();p.wait_for_timeout(200)
    fr.evaluate("B('펜').click()")
    for i in range(4): drag([(x+40+i*80,y+30),(x+40+i*80,y+120)])   # 세로선 4개
    n0=fr.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    fr.evaluate("B('지우개').click()")
    p.mouse.move(x+10,y+75);p.mouse.down()
    ring=[]
    for k in range(1,9):
        p.mouse.move(x+10+k*45,y+75,steps=4);ring.append(fr.evaluate("(()=>{const r=document.querySelector('.yja-eraser-ring');return r.hidden?null:Math.round(r.getBoundingClientRect().left+r.offsetWidth/2)})()"))
    p.mouse.up();p.wait_for_timeout(200)
    n1=fr.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    print('획',n0,'→',n1,'(4개 모두 지워져야 0)');print('지우개 원 x',ring,'마우스 x',[round(x+10+k*45) for k in range(1,9)]);print('오류',errs)
