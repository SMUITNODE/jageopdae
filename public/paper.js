// 벽에 붙는 종이들: 작품 이름표 곁의 응원 스티커와 안내실의 방명록 판. 단위는 미터.
import * as T from '/vendor/three.js';
import { M, put, slab } from '/stage.js';
import { CHEERS, NOTES } from '/cheer.js';

const FONT = '"Wanted Sans Variable", sans-serif';
function sheet(w, h, k) {
  const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); x.textBaseline = 'middle';
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return { x, t, m: new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })) };
}

/** 작품이 받은 스티커를 폭 w, 높이 h 안에 한 줄로 붙인다. 넘치면 남은 수를 적는다. 하나도 없으면 null. */
export function stickers(work, w, h, middle) {
  const kinds = Object.keys(CHEERS), left = kinds.map(k => work.cheers?.[k] ?? 0), total = left.reduce((a, b) => a + b, 0); if (!total) return null;
  const room = Math.floor(w / h), n = total > room ? room - 1 : total, line = [], { x, m } = sheet(w, h, 300);
  while (line.length < n) kinds.forEach((k, i) => { if (left[i]-- > 0 && line.length < n) line.push(k); }); // 종류를 번갈아 붙인다
  const from = middle ? (w - (n + (total > n)) * h) / 2 : 0; x.lineJoin = 'round';
  line.forEach((k, i) => {
    x.save(); x.translate(from + (i + .5) * h, h / 2); x.rotate(((work.id * 7 + i * 5) % 9 - 4) * .07); x.scale(h / 30, h / 30); x.translate(-12, -12); const p = new Path2D(CHEERS[k].d);
    x.strokeStyle = '#ffffff'; x.lineWidth = 4.5; x.shadowColor = 'rgba(16,22,20,.45)'; x.shadowBlur = 5; x.stroke(p); x.shadowColor = 'transparent'; x.fillStyle = CHEERS[k].color; x.fill(p); x.restore();
  });
  if (total > n) { x.fillStyle = '#101614'; x.font = `750 ${h * .5}px ${FONT}`; x.textAlign = 'center'; x.fillText('+' + (total - n), from + (n + .5) * h, h * .52); }
  return m;
}

// 글을 폭에 맞춰 줄로 나눈다. 낱말 사이에서 끊고, 한 낱말이 폭보다 길면 글자에서 끊는다.
function wrap(x, text, max) {
  const lines = ['']; for (const word of text.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word; if (x.measureText(next).width <= max) { lines[lines.length - 1] = next; continue; }
    if (lines.at(-1)) lines.push(''); for (const c of word) { if (x.measureText(lines.at(-1) + c).width > max) lines.push(''); lines[lines.length - 1] += c; }
  }
  return lines;
}

/** 방명록 판. pin(글들)로 가장 새 쪽지 열 장을 붙인다. */
export function noteBoard() {
  const W = 4.4, H = 2.35, COLS = 5, g = new T.Group(), { x, t, m } = sheet(W, H, 300); put(g, slab(W + .1, H + .1, .1, .012, M.foam, .008)); put(g, m, 0, 0, .056);
  function draw(notes) {
    x.fillStyle = '#0b6e51'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(214,250,230,.2)'; for (let i = .2; i < W; i += .2) x.fillRect(i, 0, .004, H); for (let i = .15; i < H; i += .2) x.fillRect(0, i, W, .004);
    x.textAlign = 'left'; x.fillStyle = '#ffffff'; x.font = '400 .3px "Gasoek One", sans-serif'; x.fillText('방명록', .2, .28); x.textAlign = 'right'; x.font = `600 .125px ${FONT}`; x.fillText(notes.length ? '누르면 쪽지를 읽고 남길 수 있습니다' : '첫 쪽지를 남겨 주세요', W - .2, .3);
    const pw = (W - .3) / COLS, w = pw - .1, h = .78; x.textAlign = 'left';
    notes.slice(0, COLS * 2).forEach((n, i) => {
      x.save(); x.translate(.15 + (i % COLS + .5) * pw, .95 + Math.floor(i / COLS) * .88); x.rotate(((n.id * 5) % 7 - 3) * .014); x.shadowColor = 'rgba(0,20,12,.5)'; x.shadowBlur = 14; x.shadowOffsetY = 5; x.fillStyle = NOTES[n.color] ?? NOTES[0]; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = 'transparent';
      x.fillStyle = '#101614'; let size = .092, lines; for (;; size -= .006) { x.font = `600 ${size}px ${FONT}`; lines = wrap(x, n.text, w - .12); if (lines.length * size * 1.32 < h - .24 || size < .05) break; }
      lines.forEach((l, k) => x.fillText(l, .06 - w / 2, .11 - h / 2 + k * size * 1.32)); x.font = `500 .062px ${FONT}`; x.fillText(n.maker.name, .06 - w / 2, h / 2 - .08, w - .12); x.restore();
    });
    t.needsUpdate = true;
  }
  draw([]);
  return { g, async pin(notes) { await document.fonts.load(`600 20px ${FONT}`, notes.map(n => n.text + n.maker.name).join('')); draw(notes); } };
}
