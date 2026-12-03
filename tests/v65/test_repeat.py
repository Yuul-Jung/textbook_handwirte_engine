import pathlib,sys
from playwright.sync_api import sync_playwright
ENG=pathlib.Path(sys.argv[1]).read_text()
with sync_playwright() as pw:
    b=pw.chromium.launch();p=b.new_page(viewport={'width':1400,'height':900})
    p.goto('http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html');p.evaluate('localStorage.clear()');p.add_script_tag(content=ENG);p.wait_for_timeout(500)
    p.evaluate("window.B=n=>[...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n)")
    n=lambda:p.evaluate("document.querySelectorAll('.yja-layer [data-stroke]').length")
    p.evaluate("B('펜').click()")
    for i in range(3):p.mouse.move(500+i*100,300);p.mouse.down();p.mouse.move(500+i*100,500,steps=6);p.mouse.up();p.wait_for_timeout(100)
    p.evaluate("B('지우개').click()")
    for i in range(3):
        p.mouse.move(470+i*100,400);p.mouse.down();p.mouse.move(530+i*100,420,steps=6);p.mouse.up();p.wait_for_timeout(150)
        print(f'{i+1}번째 지우기 뒤 획',n(),'지우개 눌림',p.evaluate("B('지우개').getAttribute('aria-pressed')"))
