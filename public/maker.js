import { $, api, card, DEPTS, esc, session } from '/app.js';
const main = $('#main');
try {
  const { maker: m, works, mine } = await api('makers/' + location.pathname.split('/').pop());
  main.innerHTML = `<div class="id"><h1>${esc(m.name)}</h1><div><p>${esc(m.dept)}</p>${m.bio ? `<p>${esc(m.bio)}</p>` : ''}${m.link ? `<a class="text" href="${esc(m.link)}" target="_blank" rel="noopener nofollow ugc">${esc(new URL(m.link).host)}</a>` : ''}
    ${works.length ? `<div class="acts solo"><a class="btn" href="/#hall/u${m.id}">개인전 들어가기</a><button type="button" class="text" id="copy">개인전 주소 복사하기</button></div><p class="note" role="status"></p>` : ''}
    ${mine ? '<div class="acts"><button type="button" class="text" id="edit">소개 고치기</button><button type="button" class="text" id="out">로그아웃</button></div>' : ''}</div></div>
    ${mine ? `<dialog><form id="pf"><h2>소개 고치기</h2><label>이름<input name="name" maxlength="20" required></label><label>학과<input name="dept" list="dl" maxlength="30" required></label><datalist id="dl">${DEPTS.map(d => `<option value="${d}">`).join('')}</datalist><label>소개 (선택)<textarea name="bio" rows="3" maxlength="200"></textarea></label><label>링크 (선택)<input name="link" type="url" placeholder="https://"></label><p class="err" role="alert"></p><div class="acts"><button class="btn">소개 저장하기</button><button type="button" class="text" id="no">그만두기</button></div></form></dialog>` : ''}
    ${works.length ? `<ul class="grid">${works.map(card).join('')}</ul>` : `<div class="none"><p>아직 올린 작품이 없습니다.</p>${mine ? '<a class="btn" href="/post">첫 작품 올리기</a>' : ''}</div>`}`;
  if (works.length) $('#copy').onclick = async () => { const url = $('.solo a').href; try { await navigator.clipboard.writeText(url); $('.note').textContent = '개인전 주소를 복사했습니다. 이 주소로 들어오면 이 학생의 작품만 걸린 전시장이 열립니다.'; } catch { $('.note').textContent = url; } };
  if (mine) {
    const d = $('dialog'), f = $('#pf');
    $('#edit').onclick = async () => { const { user } = await session; for (const k of ['name', 'dept', 'bio', 'link']) f.elements[k].value = user[k]; d.showModal(); };
    $('#no').onclick = () => d.close();
    f.onsubmit = async e => { e.preventDefault(); try { await api('me', 'PUT', Object.fromEntries(new FormData(f))); location.reload(); } catch (x) { $('.err', f).textContent = x.message; } };
    $('#out').onclick = async () => { await api('logout', 'POST'); location.href = '/'; };
  }
} catch (e) { main.innerHTML = `<div class="lost"><h1>${esc(e.message)}</h1><p><a class="btn" href="/#makers">만든 사람 모두 보기</a></p></div>`; }
main.removeAttribute('aria-busy');
