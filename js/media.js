/* =========================================================================
   MEDIA HELPERS — Google Drive / Vimeo URL 변환
   ========================================================================= */

/** Google Drive 공유 링크 → 이미지로 직접 표시 가능한 URL */
export function resolveImageUrl(url) {
  if (!url) return '';
  const m =
    url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) ||
    url.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([^&#]+)/);
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w2400`;
  return url;
}

/** Vimeo / YouTube / Google Drive 영상 주소 → iframe 임베드 URL (없거나 형식이 다르면 '') */
export function resolveVimeoEmbed(url) {
  if (!url) return '';
  const d = url.match(/drive\.google\.com\/file\/d\/([^/?#]+)/);
  if (d) return `https://drive.google.com/file/d/${d[1]}/preview`;
  const y = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (y) return `https://www.youtube.com/embed/${y[1]}`;
  if (url.includes('player.vimeo.com/video/')) return url;
  const m = url.match(/vimeo\.com\/(?:.*\/)?(\d+)(?:\/([a-zA-Z0-9]+))?/);
  if (!m) return '';
  const hash = m[2] ? `&h=${m[2]}` : '';
  return `https://player.vimeo.com/video/${m[1]}?title=0&byline=0&portrait=0${hash}`;
}

/** images 배열 항목을 { src, ratio, caption } 으로 통일 */
export function normalizeImage(item) {
  if (typeof item === 'string') return { src: resolveImageUrl(item), ratio: '', caption: '' };
  return { src: resolveImageUrl(item.src || ''), ratio: item.ratio || '', caption: item.caption || '' };
}
