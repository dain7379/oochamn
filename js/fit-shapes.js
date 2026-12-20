/* WORKS 카드: 제목 길이에 맞춰 Hover 도형 크기를 늘림
   - 도형마다 글자가 안전하게 들어가는 가로 비율(SAFE)이 다름
   - 1) 도형을 "조금만" 키움(PC 최대 1.15배, 모바일 1.3배) → 2) 그래도 길면 두 줄 → 3) 그래도 넘치면 글자를 살짝 줄임(최소 75%) */
const SAFE = {
  ellipse: 0.72, circle: 0.52, rect: 0.82, pill: 0.8, arch: 0.58,
  diamond: 0.5, hexagon: 0.72, star: 0.48, flower: 0.62, blob: 0.72,
};
const MAX_OF_CARD = 0.9;
const PAD = 10;   // 글자 양옆 여유(px)
const maxGrow = () => (window.matchMedia('(max-width: 768px)').matches ? 1.3 : 1.15);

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
    title.style.textWrap = '';
    title.style.textAlign = '';
    const safe = SAFE[hover.dataset.shape] || SAFE.ellipse;
    const cardW = card.clientWidth;
    const baseW = hover.offsetWidth;
    const textW = title.offsetWidth + PAD * 2;
    if (!cardW || !baseW || textW <= baseW * safe) return;

    // 1) 도형 키우기
    const maxW = Math.min(cardW * MAX_OF_CARD, baseW * maxGrow());
    const needW = Math.min(maxW, textW / safe);
    hover.style.width = `${needW}px`;
    const room = needW * safe;
    if (textW <= room) return;

    // 2) 두 줄로 (줄 길이를 고르게)
    const fs = parseFloat(getComputedStyle(title).fontSize);
    const lineH = title.offsetHeight;
    title.style.whiteSpace = 'normal';
    title.style.textWrap = 'balance';
    title.style.maxWidth = `${room - PAD * 2}px`;
    title.style.textAlign = 'center';
    // 3) 그래도 세 줄 이상이면 글자를 조금씩 줄임 (최소 75%)
    const over = () => title.offsetHeight > lineH * 2.2 || title.scrollWidth > title.clientWidth + 1;
    for (let k = 0.95; k >= 0.75 && over(); k -= 0.05) {
      title.style.fontSize = `${fs * k}px`;
    }
    // 4) 아주 긴 제목일 때만: 도형을 조금 더(최대 1.4배) 키움
    for (let w = needW; w < baseW * 1.4 && w < cardW * MAX_OF_CARD && over(); w += 6) {
      hover.style.width = `${w + 6}px`;
      title.style.maxWidth = `${(w + 6) * safe - PAD * 2}px`;
    }
  });
}
