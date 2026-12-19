/* =========================================================================
   CONTENT LOADER — data/projects.json 불러오기
   Google Forms → Sheets → Apps Script(scripts/Code.gs) 가 공개 작품만
   data/projects.json 으로 발행합니다. 이 파일을 읽어 data.js 의 예시 작품을 대체합니다.
   (파일이 없거나 비어 있으면 data.js 예시 내용이 그대로 보입니다)
   ========================================================================= */
import { PROJECTS, FEATURED, CATEGORIES } from './data.js';

const SHAPES = ['ellipse', 'star', 'rect', 'arch', 'circle', 'pill', 'flower', 'diamond', 'hexagon', 'blob'];
const ROTATE = [-8, 6, -5, 8, -12, 10, -4, 9, -10];
const RATIOS = { '16:9': '16/9', '9:16': '9/16', '1:1': '1/1' };

export async function loadProjects() {
  const res = await fetch(`data/projects.json?v=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return false;
  const data = await res.json();
  const list = (Array.isArray(data) ? data : data.projects || []).filter((p) => p && p.id && p.title);
  if (!list.length) return false;

  const projects = list.map((p, i) => ({
    id: String(p.id),
    title: String(p.title),
    subtitle: p.subtitle || '',
    category: String(p.category || 'GRAPHIC').toUpperCase(),
    year: p.year ? String(p.year) : '',
    description: p.description || '',
    process: p.process || '',
    tools: Array.isArray(p.tools) ? p.tools : [],
    thumbnail: p.thumbnail || '',
    images: Array.isArray(p.images) ? p.images : [],
    videoUrl: p.videoUrl || '',
    // 영상 여러 개: [{ url, description }] (예전 형식 videoUrl 하나도 지원)
    videos: Array.isArray(p.videos) && p.videos.length
      ? p.videos.filter((v) => v && v.url).map((v) => ({ url: String(v.url), description: v.description || '' }))
      : (p.videoUrl ? [{ url: p.videoUrl, description: p.videoDescription || '' }] : []),
    videoRatio: RATIOS[p.videoRatio] || '16/9',
    videoDescription: p.videoDescription || '',
    layout: ['A', 'B', 'C'].includes(p.layout) ? p.layout : 'A',
    hoverShape: { type: SHAPES[i % SHAPES.length], rotate: ROTATE[i % ROTATE.length] },
    placeholders: ['16/10'],
    featured: !!p.featured,
  }));

  PROJECTS.splice(0, PROJECTS.length, ...projects);
  projects.forEach((p) => { if (!CATEGORIES.includes(p.category)) CATEGORIES.push(p.category); });

  // 홈 마시멜로 = 폼에서 '대표작'으로 고른 작품 (없으면 최근 3개)
  const colors = ['#ffffff', '#ffe1ea', '#ffffff', '#fff6c9'];
  const feat = (projects.some((p) => p.featured) ? projects.filter((p) => p.featured) : projects.slice(0, 3)).slice(0, 4);
  FEATURED.splice(0, FEATURED.length, ...feat.map((p, i) => ({ projectId: p.id, color: colors[i % colors.length], label: p.category })));
  return true;
}
