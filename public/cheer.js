// 응원 스티커와 방명록 쪽지. 서버도 이 이름들을 쓴다. 그림은 24×24 칸의 선이라 화면(SVG)과 전시장(캔버스)에서 같이 쓴다.
const petal = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`;
export const CHEERS = {
  star: { name: '멋져요', color: '#f3b61f', d: 'M12 2.6l2.8 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5L2.6 9.4l6.6-.8z' },
  heart: { name: '좋아요', color: '#e8465a', d: 'M12 20.6C5.6 15.6 3 12.2 3 8.7A4.7 4.7 0 0 1 12 6.8 4.7 4.7 0 0 1 21 8.7c0 3.5-2.6 6.9-9 11.9z' },
  bulb: { name: '기발해요', color: '#1f7ae0', d: 'M12 2.6a6.6 6.6 0 0 0-3.8 12v2h7.6v-2a6.6 6.6 0 0 0-3.8-12zM8.6 17.8h6.8v1.5H8.6zM10 20.3h4v1.2h-4z' },
  flower: { name: '응원해요', color: '#1c9a68', d: [petal(12, 7.2, 3.9), petal(16.8, 12, 3.9), petal(12, 16.8, 3.9), petal(7.2, 12, 3.9), petal(12, 12, 2.4)].join('') },
};
export const NOTES = ['#ffe27a', '#ffc2cf', '#bfe6d2', '#c5dbff']; // 방명록 쪽지 색
export const NOTE_MAX = 80;
export const mark = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${CHEERS[k].d}"/></svg>`;
