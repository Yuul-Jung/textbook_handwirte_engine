#!/usr/bin/env python3
"""판서 Live 엔진 만들기: 기존 판서 엔진(install/annotation-bookmark.js)을 복사해 live/annotation-live.js 로 만든다.

기존 엔진 파일은 바꾸지 않는다. 복제본에서만 다음을 바꾼다.
  - 실시간 수업 화면(iframe) 안에서도 실행되도록 iframe 차단 해제
  - 저장 이름 분리: 'yja:' → 'yja-live:', 빠른 펜 설정 'yja-presets:v1' → 'yja-live-presets:v1'
  - 전역 이름 분리: __YJA_BOOKMARK_V1 → __YJA_LIVE_V1
  - 실시간 수업 연결용 창구 window.YJA_LIVE_ENGINE (snapshot / restore / busy)
기존 엔진을 고친 뒤에는 이 스크립트를 다시 돌리면 같은 변경이 다시 적용된다.
"""
import pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'install' / 'annotation-bookmark.js').read_text(encoding='utf-8')
rules = [
    ("if (window.top !== window.self) return;\n", "// 판서 Live: 실시간 수업 화면(iframe) 안에서도 실행한다.\n", 1),
    ("__YJA_BOOKMARK_V1", "__YJA_LIVE_V1", None),
    ("const key = 'yja:' + JSON.stringify", "const key = 'yja-live:' + JSON.stringify", 1),
    ("'yja-presets:v1'", "'yja-live-presets:v1'", 1),
    # 판서 Live 판서는 LMS 서버 저장과 절대 섞지 않는다(교재 페이지에 서버 저장 설정이 있어도 무시)
    ("const serverManaged=!!document.querySelector('#yja-server-config');", "const serverManaged=false;", 1),
    ("        if(serverManaged)window.YJA_SERVER_ENGINE=Object.freeze({",
     "        // 판서 Live: 실시간 수업 연결 창구 (같은 출처의 수업 화면만 사용)\n"
     "        window.YJA_LIVE_ENGINE=Object.freeze({snapshot:()=>live?null:serializedPayload(),rev:()=>dataRev,parts:()=>live?null:{schema:SCHEMA,course,chapter,revision,boards,activeBoard,gaps,items:strokes.map(s=>[s.id,jsonOf(s)])},"
     "restore:o=>{if(live)throw Error('입력 진행 중');const next=validate(o);"
     # 바뀌지 않은 획은 기존 객체를 그대로 써서 화면 요소를 다시 만들지 않는다(휴대폰 깜빡임 방지)
     "const prev=new Map(strokes.map(x=>[x.id,x]));next.strokes=next.strokes.map(x=>{const q=prev.get(x.id);return q&&JSON.stringify(q)===JSON.stringify(x)?q:x;});"
     "commit(next.strokes,next.boards,next.activeBoard,next.gaps);return true;},"
     "busy:()=>!!live});\n"
     "        if(serverManaged)window.YJA_SERVER_ENGINE=Object.freeze({", 1),
    ("            // Live strokes mutate points and must not be cached across events.\n            cache.set(s,result);return result;",
     "            // 판서 Live 수강생 화면: 글꼴·기기 차이로 배치가 조금 달라도 강사 판서를 가까운 자리에 그린다(보기 전용).\n"
     "            if(!result&&window.YJA_LIVE_LENIENT){\n"
     "                if(s.anchor===PAGE_ANCHOR&&s.layout[2]===-26&&s.layout.length===9){const [w,h,,index,x,y]=s.layout;const ref=pageBands(cache).entries.find(e=>e.i===index);if(ref&&w>0&&h>0)result={x:ref.g.x-x,y:ref.g.y-y,w,h};}\n"
     "                else{const state=anchorState(s.anchor,cache);if(state)result=state.g;}\n"
     "            }\n"
     "            // Live strokes mutate points and must not be cached across events.\n            cache.set(s,result);return result;", 1),
    # 강사가 쓰는 중인 획을 수강생 화면에 미리 그리기 (저장·실행 취소 기록에는 남기지 않음)
    ("for(const attr of OVERLAYS)dropOverlay(attr);",
     "layer.querySelectorAll('[data-yja-remote]').forEach(n=>n.remove());   // 여러 미리보기 획을 한꺼번에 지운다\n            for(const attr of OVERLAYS)dropOverlay(attr);", 1),
    ("if(live?.s&&matches(live.s,cache)){const node=graphic(live.s,strokeGeometry(live.s,cache));node.setAttribute('data-yja-live','');layer.append(node);}",
     "if(live?.s&&matches(live.s,cache)){const node=graphic(live.s,strokeGeometry(live.s,cache));node.setAttribute('data-yja-live','');layer.append(node);}\n"
     "            for(const rp of (remotePreview||[]))if(!keep.has(rp.id)&&matches(rp,cache)){try{const node=graphic(rp,strokeGeometry(rp,cache));node.setAttribute('data-yja-remote','');layer.append(node);}catch{}}", 1),
    ("busy:()=>!!live});",
     "busy:()=>!!live,"
     "liveStroke:()=>{if(!live?.s||!Array.isArray(live.s.points))return null;let x=live.s;try{x=bindPageStroke({...live.s,points:live.s.points.slice()});}catch{}return JSON.stringify(x);},"
     "preview:o=>{const list=Array.isArray(o)?o:o?[o]:[];remotePreview=list.filter(x=>x&&typeof x==='object'&&Array.isArray(x.points)&&x.points.length&&validColor(x.color)&&drawTools.includes(x.tool)).slice(0,20);schedule();},"
     # 레이저 포인터: 강사는 현재 위치를 읽고, 수강생은 받은 위치에 표시(1.5초 동안 소식 없으면 사라짐)
     "laser:()=>{if(!laserPoint||typeof laserPoint.anchor!=='string')return null;return JSON.stringify({anchor:laserPoint.anchor,point:[+laserPoint.point[0].toFixed(4),+laserPoint.point[1].toFixed(4)]});},"
     "showLaser:o=>{if(!o||typeof o.anchor!=='string'||!Array.isArray(o.point)||!o.point.slice(0,2).every(v=>Number.isFinite(v)&&v>=0&&v<=1)){clearLaser();return;}"
     "clearTimeout(laserTimer);laserPoint={anchor:o.anchor,point:[o.point[0],o.point[1],1]};try{drawLaser();}catch{laserPoint=null;}laserTimer=setTimeout(clearLaser,1500);},"
     # v59: '이 화면에 판서' — 공유 화면 한 장을 그림으로 붙인다
     "pasteImage:b=>{if(!b||typeof b.arrayBuffer!=='function'||!/^image\\//.test(b.type||''))return Promise.reject(Error('그림 없음'));if(live)return Promise.reject(Error('입력 진행 중'));const n=strokes.length;return pasteImage(b).then(()=>strokes.length>n);}});\n"
     "        var remotePreview=[];", 1),
]
out = src
for old, new, count in rules:
    n = out.count(old)
    if n == 0 or (count is not None and n != count):
        sys.exit(f'바꿀 곳을 찾지 못함({n}): {old[:60]!r}')
    out = out.replace(old, new)
out = "/* 판서 Live 엔진 — tools/build_live.py 가 install/annotation-bookmark.js 에서 자동 생성. 직접 고치지 말 것. */\n" + out
(root / 'live' / 'annotation-live.js').write_text(out, encoding='utf-8')
print('live/annotation-live.js 생성', len(out), '자')
