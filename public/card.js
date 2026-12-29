// 전시장의 작품 카드와 방명록. 접으면 제목과 단추만 보이고, 펼치면 작품 페이지의 내용을 걷던 자리에서 읽는다.
import { $, $$, api, by, esc, file, filmSrc, isVideo, KINDS, linkName, LIVE, para, session } from '/app.js';
import { CHEERS, mark, NOTE_MAX, NOTES } from '/cheer.js';

const day = t => new Date(t).toLocaleDateString('ko-KR', { dateStyle: 'long' });
const login = () => `/login?next=${encodeURIComponent(location.pathname + location.hash)}`; // 로그인하고 나면 보던 자리로 돌아온다
const SOUND = { off: '소리 켜기', on: '소리 끄기', still: '영상 재생하기' };

/**
 * on은 카드에서 고른 일을 전시장에 알린다: fold(펼치거나 접음), shut(방명록 닫기), sound(소리 단추), solo(학생), canSolo(학생), cheered(작품), notes(방명록 글), noise(카드 안 영상을 틀거나 멈춤), away(새 창을 엶)
 */
export function createCard(box, on) {
  const info = $('.info', box), walk = $('.walk', box), read = new Map(); // read: 한 번 펼쳐 본 작품
  let s = null, title = '', open = false, heard = '', turn = 0, draft = '', tint = 0;
  const note = html => { const el = $('.note', info); if (el) el.innerHTML = html; };

  function render() {
    const mine = ++turn; box.hidden = !s; box.classList.toggle('open', !!s && (open || !!s.book)); walk.hidden = !s?.w; info.scrollTop = 0;
    if (!s) { info.innerHTML = ''; return; }
    if (s.book) return book(mine);
    const { w } = s, name = `<b>${esc(title)}</b><span>${by(w)}</span>`, sum = `<p class="sum">${esc(w.summary)}</p>`;
    if (!open) info.innerHTML = `${name}${sum}<div class="acts"><button type="button" class="btn" data-do="open">${w.embed && !filmSrc(w) ? '영상과 설명 보기' : '설명 보기'}</button><span class="snd"></span></div>`;
    else { info.innerHTML = `<div class="bar3"><div>${name}</div><button type="button" data-do="fold">접기</button></div>${sum}<div class="acts">${w.link ? `<a class="btn" href="${esc(w.link)}" target="_blank" rel="noopener nofollow ugc">${linkName(w)}</a>` : ''}<span class="snd"></span></div><div class="full"><p>설명을 불러오는 중입니다.</p></div>`; fill(w, mine); }
    sound(heard);
  }

  async function fill(w, mine) {
    let d; try { d = read.get(w.id) ?? await api('works/' + w.id); read.set(w.id, d); } catch (x) { if (mine === turn) $('.full', info).innerHTML = `<p class="err">${esc(x.message)}</p>`; return; }
    const { user } = await session; if (mine !== turn) return;
    // 벽과 화면에 이미 걸린 대표 이미지와 영상은 빼고 나머지를 보여 준다
    const more = d.work.media.filter(n => n !== w.cover && file(n) !== filmSrc(w)).map((n, i) => isVideo(n) ? `<video controls playsinline preload="metadata" src="${file(n)}"></video>` : `<img src="${file(n)}" alt="${esc(w.title)} 추가 이미지 ${i + 1}" loading="lazy">`);
    if (w.embed) more.unshift(`<iframe src="${esc(w.embed)}" title="${esc(w.title)} 영상" allow="fullscreen; picture-in-picture" allowfullscreen></iframe>`);
    const row = (name, v) => v ? `<div><dt>${name}</dt><dd>${v}</dd></div>` : '';
    $('.full', info).innerHTML = `${more.length ? `<div class="pics">${more.join('')}</div>` : ''}${para(d.work.body)}
      <dl>${row('맡은 일', esc(d.work.credits).replace(/\n/g, '<br>'))}${row('사용한 도구', esc(d.work.tools))}${row('종류', KINDS[w.kind])}${row('올린 날', day(w.created))}</dl>${w.sample ? '<p class="hint">사이트를 보여 주려고 만든 예시 작품입니다.</p>' : ''}
      <h3>응원 스티커</h3><div class="cheer" role="group" aria-label="응원 스티커 붙이기">${Object.entries(CHEERS).map(([k, c]) => `<button type="button" data-cheer="${k}" style="--c:${c.color}"${!LIVE || d.mine ? ' disabled' : ''}>${mark(k)}<span>${c.name}</span><i></i></button>`).join('')}</div>
      <p class="note" role="status">${!LIVE ? '스티커 붙이기는 준비 중입니다.' : d.mine ? '내 작품이 받은 스티커입니다.' : user?.name ? '작품마다 하나씩 붙일 수 있습니다.' : ''}</p>
      <div class="acts">${on.canSolo(w.maker) ? `<button type="button" data-do="solo">${esc(w.maker.name)} 개인전 가기</button>` : ''}<a class="text" href="/w/${w.id}">작품 페이지</a><button type="button" data-do="copy">주소 복사하기</button></div>`;
    count(w, d); on.noise();
  }
  const count = (w, d) => { for (const b of $$('.cheer button', info)) { b.setAttribute('aria-pressed', d.cheer === b.dataset.cheer); $('i', b).textContent = w.cheers?.[b.dataset.cheer] ?? 0; } };
  async function cheer(kind) {
    const { w } = s, d = read.get(w.id), { user } = await session;
    if (!user?.name) return note(`스티커를 붙이려면 <a href="${login()}">로그인</a>해 주세요.`);
    try { const r = await api(`works/${w.id}/cheer`, 'PUT', { kind: d.cheer === kind ? '' : kind }); w.cheers = r.cheers; d.cheer = r.cheer; if (s?.w === w) { count(w, d); note(r.cheer ? `‘${CHEERS[r.cheer].name}’ 스티커를 붙였습니다.` : '스티커를 뗐습니다.'); } on.cheered(w); }
    catch (x) { note(esc(x.message)); }
  }

  // --- 방명록 ---
  const path = () => s.host ? `makers/${s.host.id}/guest` : 'guest';
  async function book(mine) {
    info.innerHTML = `<div class="bar3"><div><b>${s.host ? `${esc(s.host.name)} 개인전 ` : ''}방명록</b><span class="many"></span></div><button type="button" data-do="shut">닫기</button></div><div class="write"></div><p class="note" role="status"></p><ul class="notes"></ul>`;
    const { user } = await session; if (mine !== turn) return;
    $('.write', info).innerHTML = !LIVE ? '<p>방명록 쓰기는 준비 중입니다. 지금은 예시 글만 볼 수 있습니다.</p>' : !user?.name ? `<a class="btn" href="${login()}">로그인하고 남기기</a>`
      : `<form><textarea name="text" rows="3" maxlength="${NOTE_MAX}" required aria-label="방명록에 남길 말" placeholder="전시를 본 느낌을 ${NOTE_MAX}자까지 적어 주세요">${esc(draft)}</textarea><fieldset class="tint"><legend class="hide">쪽지 색</legend>${['노랑', '분홍', '초록', '파랑'].map((n, i) => `<label><input type="radio" name="color" value="${i}" aria-label="${n}"${i === tint ? ' checked' : ''}><span style="background:${NOTES[i]}"></span></label>`).join('')}<button class="btn small">남기기</button></fieldset></form>`;
    try { const d = await api(path()); if (mine === turn) list(d); } catch (x) { if (mine === turn) note(esc(x.message)); }
  }
  function list(d) {
    $('.many', info).textContent = d.total ? `쪽지 ${d.total}장` : '아직 쪽지가 없습니다. 첫 쪽지를 남겨 주세요.'; on.notes(d.notes);
    $('.notes', info).innerHTML = d.notes.map(n => `<li style="background:${NOTES[n.color] ?? NOTES[0]}"><p>${esc(n.text)}</p><span>${esc(n.maker.name)}, ${day(n.created)}</span>${n.canDelete ? `<button type="button" data-note="${n.id}">지우기</button>` : ''}</li>`).join('');
  }
  info.onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('.btn', f), mine = turn, to = path(); b.disabled = true;
    try { const d = await api(to, 'POST', { text: f.elements.text.value, color: +f.elements.color.value }); draft = ''; if (mine === turn) { f.elements.text.value = ''; list(d); note('쪽지를 붙였습니다.'); } } catch (x) { if (mine === turn) note(esc(x.message)); }
    b.disabled = false;
  };
  info.oninput = e => { if (e.target.name === 'text') draft = e.target.value; if (e.target.name === 'color') tint = +e.target.value; };
  info.onkeydown = e => { if (e.key === 'Enter' && e.target.name === 'text' && !e.isComposing) { e.preventDefault(); e.target.form.requestSubmit(); } };
  // 한 번 누르면 되묻고, 한 번 더 누르면 지운다
  async function erase(b) {
    if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = '정말 지우기'; return; }
    const mine = turn; b.disabled = true; try { await api('guest/' + b.dataset.note, 'DELETE'); const d = await api(path()); if (mine === turn) { list(d); note('쪽지를 지웠습니다.'); } } catch (x) { if (mine === turn) note(esc(x.message)); b.disabled = false; }
  }

  function sound(state) {
    heard = state; const el = $('.snd', info), b = el && $('button', el); if (!el) return;
    if (b && SOUND[state]) b.textContent = SOUND[state]; else el.innerHTML = SOUND[state] ? `<button type="button" data-do="sound">${SOUND[state]}</button>` : state === 'silent' ? '소리 없는 영상' : '';
  }
  function fold(v) { if (!s?.w || v === open) return; open = v; render(); $(`[data-do=${v ? 'fold' : 'open'}]`, info).focus({ preventScroll: true }); on.fold(); }
  const DO = {
    open: () => fold(true), fold: () => fold(false), shut: on.shut, sound: on.sound, solo: () => on.solo(s.w.maker),
    copy: async () => { const url = `${location.origin}${location.pathname}#hall/w${s.w.id}`; try { await navigator.clipboard.writeText(url); note('이 작품 앞으로 바로 오는 주소를 복사했습니다.'); } catch { note(esc(url)); } },
  };
  info.onclick = e => { const b = e.target.closest('button'); if (e.target.closest('a[target]')) on.away(); if (!b) return; if (b.dataset.do) DO[b.dataset.do](); else if (b.dataset.cheer) cheer(b.dataset.cheer); else if (b.dataset.note) erase(b); };
  for (const t of ['play', 'pause']) info.addEventListener(t, on.noise, true);
  return {
    get open() { return !!s && (open || !!s.book); },
    get noisy() { return !!$('iframe', info) || $$('video', info).some(v => !v.paused); },
    /** 작품이나 방명록을 띄운다. 펼친 채로 다음 작품에 가면 펼친 채로 둔다. */
    show(next, name) { if (!next) open = false; s = next; title = name; render(); },
    fold, sound, step(text) { $('.step', walk).textContent = text; },
  };
}
