#!/usr/bin/env python3
"""출력(PNG) 시험: 빈칸이 있는 절을 '절 출력'과 '전체 배경'으로 저장해 그림 파일로 남긴다."""
import json, sys, base64, pathlib
from playwright.sync_api import sync_playwright
ENGINE = pathlib.Path('/home/claude/textbook_handwirte_engine/live/annotation-live.js').read_text()
OUT = pathlib.Path('/home/claude/p2work/v60test')
HELP = r'''window.T={btn(n){return [...document.querySelectorAll('.yja-ui button')].find(b=>b.getAttribute('aria-label')===n);},
 rect(sel){const r=document.querySelector(sel).getBoundingClientRect();return [r.left,r.top,r.width,r.height];}};'''
with sync_playwright() as pw:
    b = pw.chromium.launch(); page = b.new_page(viewport={'width': 1400, 'height': 900}); errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto('http://127.0.0.1:8765/p1_12_1_uart_rx1_v02.html'); page.evaluate('localStorage.clear()')
    page.add_style_tag(content='html,body{scroll-behavior:auto!important}')
    page.add_script_tag(content=ENGINE); page.wait_for_selector('.yja-ui', state='attached'); page.evaluate(HELP); page.wait_for_timeout(300)
    def draw(pts, color=None):
        page.mouse.move(*pts[0]); page.mouse.down()
        for p in pts[1:]: page.mouse.move(*p, steps=5)
        page.mouse.up(); page.wait_for_timeout(100)
    page.evaluate("T.btn('색상 #c93649').click()")
    page.evaluate("document.querySelector('#overview .table-wrap').scrollIntoView({block:'center'})"); page.wait_for_timeout(100)
    x, y, w, h = page.evaluate("T.rect('#overview .table-wrap')")
    draw([(x+10, y-4), (x+w-10, y-4)]); draw([(x+10, y+h+4), (x+w-10, y+h+4)])   # 표 위·아래 밑줄(빨강)
    page.evaluate("T.btn('부분판서').click()")
    page.evaluate("document.querySelector('#overview figure').scrollIntoView({block:'center'})"); page.wait_for_timeout(100)
    fx, fy, fw, fh = page.evaluate("T.rect('#overview figure')"); page.mouse.click(fx+100, fy+fh+3); page.wait_for_timeout(200)
    page.evaluate("T.btn('색상 #2364b5').click()")
    gx, gy, gw, gh = page.evaluate("T.rect('.yja-gap')")
    draw([(gx+40, gy+50), (gx+140, gy+150), (gx+260, gy+60), (gx+380, gy+160)])     # 빈칸 판서(파랑)
    draw([(gx+40, gy+200), (gx+gw-40, gy+200)])
    x, y, w, h = page.evaluate("T.rect('#overview .table-wrap')")
    page.screenshot(path=str(OUT/'o0_screen.png'), clip={'x': 0, 'y': max(0, gy-80), 'width': 1400, 'height': 820})
    def export(scope, name):
        page.evaluate("T.btn('출력').click()"); page.wait_for_selector('.yja-output-dialog')
        page.select_option('.yja-output-dialog select[aria-label="출력 범위"]', scope)
        page.click('.yja-output-dialog button:has-text("미리보기 생성")')
        page.wait_for_selector('.yja-output-card img', timeout=20000)
        urls = page.evaluate("[...document.querySelectorAll('.yja-output-card img')].map(i=>i.src)")
        msg = page.evaluate("document.querySelector('.yja-output-message').textContent")
        for i, u in enumerate(urls[:2]):
            (OUT/f'{name}_{i}.png').write_bytes(base64.b64decode(u.split(',', 1)[1]))
        page.click('.yja-output-dialog button:has-text("닫기")'); page.wait_for_timeout(200)
        return len(urls), msg
    print('절 출력', export('section:overview', 'o1_section'))
    print('전체 배경', export('page', 'o2_page'))
    print('오류', errs)
    b.close()
