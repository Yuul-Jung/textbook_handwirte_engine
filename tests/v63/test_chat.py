#!/usr/bin/env python3
"""판서 Live 채팅 기록·파일 시험 — 시험용 WordPress 흉내(실제 yj-live-class 코드, SQLite) + 실제 live-room.js."""
import json, pathlib, sqlite3, struct, zlib
from playwright.sync_api import sync_playwright
BASE = 'http://127.0.0.1:8771'; URL = BASE + '/live/?course=amd_soc_p1'
LK = pathlib.Path('/tmp/lk/package/dist/livekit-client.umd.js').read_bytes()
ROOM = pathlib.Path('/home/claude/textbook_handwirte_engine/live/live-room.js').read_bytes()
OUT = pathlib.Path('/home/claude/p2work/v63test')
def png(w, h, rgb):
    raw = b''.join(b'\x00' + bytes(rgb) * w for _ in range(h))
    c = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(raw)) + c(b'IEND', b'')
(OUT/'board.png').write_bytes(png(320, 180, (60, 130, 200)))
(OUT/'과제_보고서.pdf').write_bytes(b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')
(OUT/'evil.html').write_text('<script>alert(1)</script>')
(OUT/'fake.png').write_text('not an image')
res = []
def check(n, ok, d=''): res.append(bool(ok)); print(('통과 ' if ok else '실패 ') + n + (' · ' + str(d) if d != '' else ''))
def rows(): return sqlite3.connect(str(OUT/'chat.sqlite')).execute('select id,name,role,text,file_name,deleted from wp_yj_live_chat order by id').fetchall()

with sync_playwright() as pw:
    b = pw.chromium.launch()
    def open_page(user, nick=None):
        ctx = b.new_context(viewport={'width': 1300, 'height': 800})
        ctx.add_cookies([{'name': 'stubuser', 'value': user, 'url': BASE}])
        ctx.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(body=LK, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
        ctx.route('https://yuul-jung.github.io/**', lambda r: r.fulfill(body=b'', content_type='application/javascript'))
        ctx.route('https://yuul-jung.github.io/textbook_handwirte_engine/live/live-room.js*', lambda r: r.fulfill(body=ROOM, content_type='application/javascript', headers={'Access-Control-Allow-Origin': '*'}))
        p = ctx.new_page(); errs = []; p.on('pageerror', lambda e: errs.append(str(e)))
        if nick: ctx.add_init_script(f"try{{localStorage.setItem('yjl-nick',{json.dumps(nick)})}}catch(e){{}}")
        p.goto(URL); p.wait_for_selector('.yjl-chat', state='attached'); p.wait_for_timeout(1500)
        return ctx, p, errs
    msgs = lambda p: p.evaluate("[...document.querySelectorAll('.yjl-log .yjl-msg')].map(r=>({sys:r.classList.contains('yjl-sys'),name:r.querySelector('b')?.textContent||'',text:r.querySelector('.yjl-text')?.textContent||r.textContent,img:!!r.querySelector('.yjl-img img'),file:r.querySelector('.yjl-file-name')?.textContent||'',del:!!r.querySelector('.yjl-del')}))")
    def say(p, t): p.fill('.yjl-form input[type=text]', t); p.press('.yjl-form input[type=text]', 'Enter'); p.wait_for_timeout(500)
    def up(p, f): p.set_input_files('.yjl-form input[type=file]', str(OUT/f)); p.wait_for_timeout(1200)

    # 1) 강사: 글·그림 올리기
    tc, t, terr = open_page('teacher')
    check('채팅에 파일 단추', t.is_visible('.yjl-attach'))
    say(t, '오늘은 UART RX를 봅니다'); up(t, 'board.png')
    m = msgs(t); real = [x for x in m if not x['sys']]
    check('강사 글이 나스에 저장되고 화면에 표시', any(x['text'] == '오늘은 UART RX를 봅니다' and x['name'] == '정병우' for x in real) and rows()[-2][3] == '오늘은 UART RX를 봅니다', real)
    nat = t.evaluate("(()=>{const i=document.querySelector('.yjl-img img');return i?i.naturalWidth:0})()")
    check('그림 올리면 채팅에 그림 표시(나스에서 받아옴)', nat == 320, nat)
    check('강사 화면에는 지우기 단추', all(x['del'] for x in real))

    # 2) 수강생: 들어오면 이전 대화가 보임, PDF 올리기
    sc, s, serr = open_page('student', '홍길동')
    m = msgs(s); real = [x for x in m if not x['sys']]
    check('늦게 들어온 수강생에게 이전 대화 표시', any('이전 대화' in x['text'] for x in m if x['sys']) and len(real) == 2 and real[1]['img'], [x['text'][:20] for x in m])
    check('수강생 화면에는 지우기 단추 없음', not any(x['del'] for x in real))
    up(s, '과제_보고서.pdf'); say(s, '질문 있습니다')
    m = [x for x in msgs(s) if not x['sys']]
    check('수강생 PDF 올림(파일 카드)', any(x['file'] == '과제_보고서.pdf' for x in m), [x['file'] for x in m])
    check('수강생 이름은 적은 이름(계정)', m[-1]['name'] == '홍길동 (ondevice26)', m[-1]['name'])
    href = s.evaluate("document.querySelector('.yjl-file').href")
    st = s.evaluate(f"fetch({json.dumps(href)}).then(r=>[r.status,r.headers.get('content-disposition'),r.headers.get('content-type')])")
    check('PDF 내려받기(첨부 파일로)', st[0] == 200 and st[1].startswith('attachment') and st[2] == 'application/pdf', st)

    # 3) 막아야 하는 것
    up(s, 'evil.html'); up(s, 'fake.png')
    sysm = [x['text'] for x in msgs(s) if x['sys']]
    check('HTML 파일은 거부', any('올릴 수 없습니다' in x and 'evil.html' in x for x in sysm), sysm[-2:])
    check('그림이 아닌 .png는 거부', any('그림 파일이 아닙니다' in x for x in sysm), sysm[-1:])
    nologin = b.new_context().request.get(href)
    check('로그인 안 한 사람은 파일 못 받음', nologin.status != 200, nologin.status)
    r = s.evaluate("fetch('/wp-admin/admin-ajax.php',{method:'POST',body:new URLSearchParams({action:'yj_chat_delete',course:'amd_soc_p1',_wpnonce:'nonce-yj_live-2',id:'1'})}).then(r=>r.status)")
    check('수강생은 지우기 못 함', r == 403, r)

    # 4) 강사가 놓친 메시지 보충(15초마다) → 수강생 PDF 지우기
    t.wait_for_timeout(15500)
    m = [x for x in msgs(t) if not x['sys']]
    check('강사 화면에 수강생 파일·글 보충', any(x['file'] == '과제_보고서.pdf' for x in m) and m[-1]['text'] == '질문 있습니다', [x['text'][:12] for x in m])
    t.once('dialog', lambda d: d.accept())
    t.evaluate("[...document.querySelectorAll('.yjl-log .yjl-msg')].find(r=>r.querySelector('.yjl-file'))?.querySelector('.yjl-del').click()"); t.wait_for_timeout(600)
    check('강사가 지우면 화면·나스 기록에서 사라짐', not any(x['file'] == '과제_보고서.pdf' for x in msgs(t)) and any(r[4] == '과제_보고서.pdf' and r[5] == 1 for r in rows()))
    gone = s.evaluate(f"fetch({json.dumps(href)}).then(r=>r.status)")
    check('지운 파일은 더 이상 받을 수 없음', gone == 404, gone)
    t.screenshot(path=str(OUT/'c1_teacher.png'))
    sc.close(); sc, s, serr = open_page('student', '홍길동')
    m = [x for x in msgs(s) if not x['sys']]
    check('다시 들어온 수강생에게도 지운 파일 안 보임', len(m) == 3 and not any(x['file'] for x in m), [x['text'][:12] for x in m])
    s.screenshot(path=str(OUT/'c2_student.png'))
    check('페이지 오류 없음', not [e for e in terr + serr if 'connect' not in e.lower()], (terr + serr)[:3])
    b.close()
print(f'\n{sum(res)}/{len(res)} 통과')
