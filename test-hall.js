// 진짜 크롬을 화면 없이 띄워 전시장 조작을 확인한다: 시점, 걷기, 커서, 올라서기, 나가기, 작품 카드, 개인전, 자동 관람, 소리, 방명록. 실행: npm run test:hall
// 크롬을 못 찾으면 CHROME에 실행 파일 경로를 적는다.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const exe = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(d => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')])].find(f => f && fs.existsSync(f));
assert.ok(exe, '크롬을 찾지 못했습니다. CHROME에 실행 파일 경로를 적어 주세요.');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jgd-hall-')), PORT = 4900 + Math.floor(Math.random() * 90), HOST = `http://localhost:${PORT}`, wait = ms => new Promise(r => setTimeout(r, ms));
const { RESEND_API_KEY, ...clean } = process.env;
const srv = spawn(process.execPath, ['server.js'], { cwd: import.meta.dirname, env: { ...clean, PORT, DATA_DIR: path.join(dir, 'data') }, stdio: ['ignore', 'pipe', 'ignore'] }); let log = ''; srv.stdout.on('data', d => { log += d; });
const chrome = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${path.join(dir, 'chrome')}`, '--window-size=900,600', '--no-first-run', '--mute-audio', '--enable-unsafe-swiftshader', ...(process.env.CI ? ['--no-sandbox'] : []), ...process.argv.slice(2), 'about:blank'], { stdio: 'ignore' });
const until = async (f, why, ms = 30000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(50)) { const v = await Promise.resolve().then(f).catch(() => null); if (v) return v; } throw new Error('시간 초과: ' + why); };

try {
  const port = await until(() => fs.readFileSync(path.join(dir, 'chrome/DevToolsActivePort'), 'utf8').split('\n')[0], '크롬 켜기');
  await until(async () => (await fetch(HOST)).ok, '서버 켜기');
  const page = await until(async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'), '크롬 화면');
  const ws = new WebSocket(page.webSocketDebuggerUrl), calls = new Map(), errors = []; let n = 0; await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) calls.get(d.id)(d); else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description); };
  const cmd = (method, params = {}) => new Promise((ok, no) => { calls.set(++n, d => d.error ? no(new Error(method + ' ' + d.error.message)) : ok(d.result)); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async expression => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
  const mouse = (type, x, y, o = {}) => cmd('Input.dispatchMouseEvent', { type, x, y, ...o }), key = (type, code) => cmd('Input.dispatchKeyEvent', { type, code, key: { Space: ' ', ShiftLeft: 'Shift', KeyW: 'ㅈ', KeyS: 'ㄴ' }[code] ?? code });
  const press = (x, y) => mouse('mousePressed', x, y, { button: 'left', buttons: 1, clickCount: 1 }), release = (x, y) => mouse('mouseReleased', x, y, { button: 'left', clickCount: 1 });
  const click = async (x, y) => { await press(x, y); await release(x, y); }, tap = async code => { await key('keyDown', code); await key('keyUp', code); };
  const spot = () => run('play.spot'), locked = () => run('!!document.pointerLockElement'), card = () => run("document.querySelector('.card3').hidden ? '' : document.querySelector('.info b').textContent");
  const calm = async () => { let a = await spot(); await until(async () => { await wait(250); const b = await spot(), same = !b.air && Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.yaw - b.yaw) + Math.abs(a.lift - b.lift) < .002; a = b; return same; }, '멈추기'); return a; };
  const enter = async start => { await run(`(async () => { window.play?.destroy(); window.left = false; const box = document.querySelector('#hall'); box.hidden = false; window.play = await createHall(box, works, { start: ${JSON.stringify(start)}, onLeave: () => { window.left = true; } }); })()`); await calm(); };

  // 방명록과 스티커를 써 보려고 미리 로그인해 둔다
  const send = (p, method, body, cookie = '') => fetch(HOST + '/api/' + p, { method, headers: { cookie }, body: JSON.stringify(body) }); await send('code', 'POST', { email: 'kim@sunmoon.ac.kr' });
  const code = await until(() => log.match(/→ {2}(\d{6})/)?.[1], '로그인 코드'), pass = (await send('login', 'POST', { email: 'kim@sunmoon.ac.kr', code })).headers.get('set-cookie').split(';')[0], [name, value] = pass.split('=');
  await send('me', 'PUT', { name: '김선문', dept: '디자인학부' }, pass); await cmd('Network.setCookie', { url: HOST, name, value });

  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Page.navigate', { url: HOST }); await until(() => run("!!document.querySelector('.grid li')"), '첫 화면');
  // 화면 없는 크롬은 마우스를 붙잡지 못한다. 붙잡은 상태만 흉내 내고, 마우스와 키 입력은 진짜로 보낸다.
  await run(`(async () => { let held = null; const hold = v => { held = v; document.dispatchEvent(new Event('pointerlockchange')); };
    Object.defineProperty(document, 'pointerLockElement', { get: () => held }); Element.prototype.requestPointerLock = async function () { hold(this); }; document.exitPointerLock = () => { if (held) hold(null); };
    window.createHall = (await import('/hall.js')).createHall; window.works = (await (await fetch('/api/works')).json()).works; })()`);

  // 끌기: 손가락은 화면을 잡아끌고, 마우스는 보고 싶은 쪽으로 돈다. yaw가 커지면 왼쪽을 본다
  await enter({ area: 0 }); let a = await spot();
  const touch = (type, x) => cmd('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 400 }] : [] });
  await touch('touchStart', 400); for (const x of [440, 480, 520]) await touch('touchMove', x); await touch('touchEnd');
  let b = await calm(); assert.ok(b.yaw > a.yaw + .2, '손가락을 오른쪽으로 끌면 왼쪽을 본다'); assert.equal(await locked(), false);
  await press(400, 400); for (const x of [440, 480, 520]) await mouse('mouseMoved', x, 400, { button: 'left', buttons: 1 }); await release(520, 400);
  a = await calm(); assert.ok(a.yaw < b.yaw - .2, '마우스를 오른쪽으로 끌면 오른쪽을 본다');

  // 누르면 붙잡고, 움직이는 대로 돈다. 한글 자판에서도 걷고, Shift로 달린다
  await click(450, 400); assert.ok(await locked(), '화면을 누르면 마우스를 붙잡는다'); b = await calm(); assert.deepEqual([b.x, b.z], [a.x, a.z], '첫 누름으로는 걷지 않는다');
  await mouse('mouseMoved', 550, 400); a = await calm(); assert.ok(a.yaw < b.yaw - .1, '마우스를 움직이면 바로 돈다'); await mouse('mouseMoved', 450, 400); await calm();
  const pace = async codes => { await enter({ area: 0 }); await click(450, 400); for (const c of codes) await key('keyDown', c); const d = await run(`(async () => { const next = () => new Promise(requestAnimationFrame); await next(); await next(); const a = play.spot, t = performance.now(); let k = 0; while (k < 12) { await next(); k++; } const b = play.spot; return Math.hypot(b.x - a.x, b.z - a.z) / Math.min(performance.now() - t, k * 50); })()`); for (const c of codes) await key('keyUp', c); return d; };
  const slow = await pace(['KeyW']), fast = await pace(['ShiftLeft', 'KeyW']); assert.ok(slow > 0, 'W로 걷는다'); assert.ok(fast / slow > 1.4 && fast / slow < 2.8, `Shift로 달린다: ${(fast / slow).toFixed(2)}배`);

  // 작품: 고르면 커서와 메뉴가 나오고, 움직이면 다시 붙잡는다
  const web = await run("works.find(w => w.kind === 'web').id"); await enter({ id: web }); const first = await card(); assert.ok(first, '작품 앞에서 메뉴가 나온다');
  await tap('Space'); assert.ok(await locked(), '움직이면 다시 붙잡는다'); assert.equal(await card(), '', '움직이면 메뉴가 닫힌다'); await calm();
  await click(450, 300); assert.equal(await card(), first, '가운데 작품을 누르면 메뉴가 나온다'); assert.equal(await locked(), false, '작품을 고르면 커서가 나온다'); await calm();
  for (let i = 0; i < 5; i++) { await tap('Space'); await calm(); await tap('Enter'); const s = await calm(); assert.ok([s.x, s.z].every(Number.isFinite), '제자리의 작품을 다시 골라도 위치가 깨지지 않는다'); }

  // 올라서기: 걸어서는 전시대에 막히고, 뛰면 노트북 자판, 화면 위 순서로 선다. 높이는 실제 모양에서 나온다
  await enter({ id: web }); await key('keyDown', 'KeyW'); a = await calm(); assert.equal(a.lift, 0, '걸어서는 전시대에 막힌다');
  await tap('Space'); a = await calm(); assert.ok(a.lift > .8 && a.lift < 1, `자판 위에 선다: ${a.lift}`);
  await tap('Space'); a = await calm(); await key('keyUp', 'KeyW'); assert.ok(a.lift > 2 && a.lift < 2.3, `화면 위에 선다: ${a.lift}`);
  await key('keyDown', 'KeyS'); await until(async () => { const s = await spot(); return !s.air && s.lift === 0; }, '내려오기'); await key('keyUp', 'KeyS');

  // Esc: 처음에는 커서만 나오고, 다음에 나간다
  assert.ok(await locked()); await run('document.exitPointerLock()'); await tap('Escape'); assert.equal(await run('left'), false, '커서를 꺼내는 Esc로는 나가지 않는다');
  await wait(1100); await tap('Escape'); assert.equal(await run('left'), true, '다음 Esc로 나간다');
  // 작품 카드: 한 번 더 누르면 설명이 펼쳐지고, Esc는 카드부터 닫고, 걸으면 닫힌다
  const on = sel => run(`!!document.querySelector(${JSON.stringify(sel)})`), text = sel => run(`document.querySelector(${JSON.stringify(sel)})?.textContent ?? ''`), push = sel => run(`document.querySelector(${JSON.stringify(sel)}).click()`), work = title => run(`works.find(w => w.title === ${JSON.stringify(title)}).id`), shown = (sel, why) => until(() => on(sel), why);
  await enter({ id: await work('셔틀 언제 와') }); assert.equal(await on('.card3.open'), false); assert.match(await text('.info'), /다음 셔틀까지/);
  await click(660, 260); await shown('.card3.open .full dl', '설명 펼치기'); assert.match(await text('.full'), /시간표에서 지금을.*기획, 디자인, 개발 모두 혼자.*HTML, CSS, SVG/s); assert.ok(await on('.pics img[src$="shuttle2.jpg"]')); assert.ok(!await on('.pics img[src$="shuttle.jpg"]'), '걸린 그림은 되풀이하지 않는다');
  const covered = await run("document.querySelector('.card3').getBoundingClientRect().right"); assert.ok(covered < 450, '작품이 놓인 오른쪽은 가리지 않는다');
  await push('.next'); assert.ok(await on('.card3.open')); assert.notEqual(await card(), '셔틀 언제 와', '펼친 채로 다음 작품에 간다'); await calm();
  await wait(1100); await tap('Escape'); assert.equal(await on('.card3.open'), false); assert.ok(await card(), 'Esc는 설명만 접는다'); assert.equal(await run('left'), false); await wait(1100); await tap('Escape'); assert.equal(await run('left'), true);
  await enter({ id: web }); await push('[data-do=open]'); await tap('KeyW'); assert.equal(await card(), '', '걸으면 카드가 닫힌다');

  // 응원 스티커: 붙이고 떼면 수가 바뀐다
  await enter({ id: web }); await push('[data-do=open]'); await shown('[data-cheer=star] i', '스티커'); const stars = async () => [await run("document.querySelector('[data-cheer=star]').ariaPressed"), +await text('[data-cheer=star] i')], [, had] = await stars();
  await push('[data-cheer=star]'); await until(async () => (await stars())[0] === 'true', '스티커 붙이기'); assert.equal((await stars())[1], had + 1); await push('[data-cheer=star]'); await until(async () => (await stars())[0] === 'false', '스티커 떼기'); assert.equal((await stars())[1], had);

  // 방명록: 쓰는 동안 걷지 않고, 쪽지를 남기고 두 번 눌러 지운다
  await enter({ area: 0 }); await run("(() => { const s = document.querySelector('#hall select'); s.value = [...s.options].find(o => o.text === '방명록').value; s.onchange(); })()"); assert.equal(await card(), '방명록'); a = await calm();
  await shown('.write textarea', '방명록 쓰기'); await run("document.querySelector('.write textarea').focus()"); await key('keyDown', 'KeyW'); await wait(300); await key('keyUp', 'KeyW'); b = await spot(); assert.deepEqual([b.x, b.z], [a.x, a.z], '글을 쓰는 동안 걷지 않는다');
  await cmd('Input.insertText', { text: '<i>잘 봤습니다</i>' }); await push('.write .btn'); await until(async () => /<i>잘 봤습니다<\/i>/.test(await text('.notes li p')), '쪽지 남기기'); assert.match(await text('.many'), /8장/);
  await push('.notes li button'); assert.equal(await text('.notes li button'), '정말 지우기'); await push('.notes li button'); await until(async () => /7장/.test(await text('.many')), '쪽지 지우기');

  // 개인전: 한 학생의 작품만 걸리고, 전체 전시와 오간다
  const plan = () => run('play.plan'), owners = async () => [...new Set(await run('play.plan.ring.map(id => works.find(w => w.id === id).maker.id)'))];
  await enter({ host: 3 }); assert.equal((await plan()).ring.length, 5); assert.deepEqual(await owners(), [3]); assert.equal(await text('.modes [aria-pressed=true]'), '예시 학생 다 개인전');
  await push('.modes [data-m=main]'); await until(async () => (await plan()).host === null, '전체 전시로'); assert.equal((await plan()).ring.length, 21); await calm();
  await enter({ id: web }); await push('[data-do=open]'); await shown('[data-do=solo]', '개인전 단추'); await push('[data-do=solo]'); await until(async () => (await plan()).host === 1, '개인전으로'); assert.deepEqual(await owners(), [1]);
  await enter({ host: 999 }); assert.equal((await plan()).host, null, '없는 학생이면 전체 전시를 연다');

  // 자동 관람: 정한 차례대로 돌고, 설명을 펼치면 기다리고, 움직이면 멈춘다. 시계는 열 배 빠르게 돌린다
  await run('window.slow = setInterval; window.setInterval = (f, ms) => slow(f, ms / 10); 0'); await enter({ host: 4 }); const titles = await run('play.plan.ring.map(id => works.find(w => w.id === id).title)'); await push('.tour'); const first2 = titles.indexOf(await card()), seen = [];
  await until(async () => { const t = await card(); if (t !== seen.at(-1)) seen.push(t); return seen.length === 4; }, '자동 관람', 60000); assert.deepEqual(seen, [0, 1, 2, 3].map(i => titles[(first2 + i) % titles.length]));
  await push('[data-do=open]'); await wait(2500); assert.equal(await card(), seen[3], '읽는 동안 기다린다'); await push('[data-do=fold]'); assert.ok((await plan()).tour); await tap('KeyS'); assert.equal((await plan()).tour, false, '움직이면 멈춘다'); await run('window.setInterval = slow; 0');

  // 소리: 처음에는 끄고, 켜면 다음 영상에서도 이어지며, 그동안 배경음악은 비켜 준다
  const ear = () => run('play.sound'); await click(450, 400); await enter({ id: await work('새벽 기차') }); await until(async () => (await ear()).level > .5, '배경음악 켜기'); await until(async () => (await ear()).film === false, '소리 없이 틀기'); await until(async () => await text('.snd') === '소리 켜기', '소리 단추');
  await push('[data-do=sound]'); assert.equal((await ear()).film, true); assert.equal(await text('.snd'), '소리 끄기'); await until(async () => (await ear()).level < .01, '배경음악 줄이기'); await push('.next'); assert.equal(await card(), '파도 세 번'); await until(async () => (await ear()).film === true, '소리 이어 듣기');
  await tap('KeyS'); await until(async () => (await ear()).level > .5, '배경음악 되돌리기'); await enter({ id: await work('비 오는 정류장') }); await until(async () => await text('.snd') === '소리 없는 영상', '소리 없는 영상');
  await run(`(async () => { play.destroy(); window.play = await createHall(document.querySelector('#hall'), works, { start: { id: ${await work('새벽 기차')} }, onLeave() {} }); document.querySelector('[data-do=sound]').click(); })()`); await until(async () => (await ear()).film === true, '영상이 뜨기 전에 켜도 소리가 난다');
  await run("works.find(w => w.title === '오차').embed = 'about:blank'"); await enter({ id: await work('오차') }); await until(async () => (await ear()).level > .5, '배경음악'); await push('[data-do=open]'); await until(async () => (await ear()).level < .01, '카드에 링크 영상이 있으면 배경음악을 줄인다'); await push('[data-do=fold]'); await until(async () => (await ear()).level > .5, '접으면 되돌린다');
  await push('.music'); assert.equal((await ear()).music, false); assert.equal(await text('.music'), '음악 켜기'); await enter({ area: 0 }); await wait(600); assert.equal((await ear()).music, false, '끈 것을 기억한다'); await tap('KeyM'); await until(async () => (await ear()).music, 'M으로 켜기');

  // 주소: 개인전과 작품 앞으로 바로 들어간다
  const visit = async (hash, sel) => { await cmd('Page.navigate', { url: 'about:blank' }); await cmd('Page.navigate', { url: `${HOST}/${hash}` }); await shown(sel, hash); await until(() => text('.music'), hash); };
  const third = await work('날씨 우표'); await visit('#hall/u3', '#hall .modes [data-m=solo]'); assert.equal(await text('.modes [aria-pressed=true]'), '예시 학생 다 개인전'); await push('.modes [data-m=main]'); await until(async () => await run('location.hash') === '#hall', '주소 바꾸기');
  await visit(`#hall/w${third}`, '.card3:not([hidden])'); assert.equal(await card(), '날씨 우표');
  assert.deepEqual(errors, []); ws.close(); console.log('전시장 조작을 모두 통과했습니다.');
} finally {
  const gone = [srv, chrome].map(p => p.exitCode !== null ? null : new Promise(r => p.once('exit', r))); srv.kill(); chrome.kill(); await Promise.all(gone);
  try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {} // 크롬이 파일을 늦게 놓으면 임시 폴더가 남을 수 있다
}
