/* WORKS 카드: 제목 길이에 맞춰 Hover 도형 크기를 늘림
   - 도형마다 글자가 안전하게 들어가는 가로 비율(SAFE)이 다름
   - 1) 도형을 키움(카드 폭의 94%까지) → 2) 그래도 길면 글자를 줄임(최소 70%) → 3) 그래도 길면 두 줄 */
const SAFE = {
  ellipse: 0.68, circle: 0.46, rect: 0.8, pill: 0.76, arch: 0.5,
  diamond: 0.44, hexagon: 0.7, star: 0.4, flower: 0.58, blob: 0.68,
};
const MAX_OF_CARD = 0.94;
const PAD = 14;   // 글자 양옆 여유(px)

export function fitCardShapes(root = document) {
  root.querySelectorAll('.card').forEach((card) => {
    const hover = card.querySelector('.card__hover');
    const title = card.querySelector('.card__title');
    if (!hover || !title) return;
    // 초기화 후 기본 크기에서 다시 잼
    hover.style.width = '';
    title.style.fontSize = '';
    title.style.whiteSpace = '';
    title.style.maxWidth = '';
    const safe = SAFE[hover.dataset.shape] || SAFE.ellipse;
    const cardW = card.clientWidth;
    const baseW = hover.offsetWidth;
    const textW = title.offsetWidth + PAD * 2;
    if (!cardW || !baseW || textW <= baseW * safe) return;

    // 1) 도형 키우기
    const maxW = cardW * MAX_OF_CARD;
    const needW = Math.min(maxW, textW / safe);
    hover.style.width = `${needW}px`;
    const room = needW * safe;
    if (textW <= room) return;

    // 2) 글자 줄이기
    const k = Math.max(0.7, room / textW);
    const fs = parseFloat(getComputedStyle(title).fontSize);
    title.style.fontSize = `${fs * k}px`;
    if (title.offsetWidth + PAD * 2 <= room) return;

    // 3) 두 줄로
    title.style.whiteSpace = 'normal';
    title.style.maxWidth = `${room - PAD * 2}px`;
    title.style.textAlign = 'center';
  });
}
