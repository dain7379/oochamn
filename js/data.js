/* =========================================================================
   CONTENT DATA
   사이트의 모든 문구 · 연락처 · 프로젝트 정보는 이 파일에서만 수정하면 됩니다.
   HTML이나 다른 JS 파일을 건드릴 필요가 없습니다.
   ========================================================================= */

export const SITE = {
  // HOME 오른쪽 회색 영역 소개 문구 (줄바꿈은 \n)
  homeIntro: '안녕하세요. 포트폴리오를 편히 감상하고 가세요.\n\nHello. Feel free to browse the portfolio.\n\nこんにちは\nポートフォリオをごゆっくりご覧ください。',

  // ABOUT 페이지
  name: '민다인',
  aboutIntro: '그래픽 디자이너 민다인입니다.\n한국을 중심으로 활동 중입니다.\n\nI am graphic designer Min Dain.\nI am active mainly in Korea.\n\nグラフィックデザイナーの閔茶仁(ミン・ダイン)です。\n韓国を中心に活動しています。',
  contacts: [
    { label: 'E-MAIL',    value: 'dain7379@naver.com',          href: 'mailto:dain7379@naver.com' },
    { label: 'INSTAGRAM', value: '@oocha.mn',                    href: 'https://www.instagram.com/oocha.mn' },
    { label: 'BEHANCE',   value: 'behance.net/4115c76d',         href: 'https://www.behance.net/4115c76d' },
  ],

  // WORKS 목록 페이지 오른쪽 문구
  worksIntro: '작업물 설명 어쩌고\n이러쿵저러쿵',
};

// WORKS 카테고리 (메뉴 순서 그대로 표시)
export const CATEGORIES = ['ALL', 'GRAPHIC', 'BRANDING', 'MOTION'];

/* -------------------------------------------------------------------------
   PROJECTS
   - thumbnail : WORKS 카드 이미지. 비워두면 흰 카드만 표시됩니다.
   - hoverShape: 카드 Hover 도형
       type   : 'ellipse' | 'star' | 'rect' | 'arch' | 'circle' | 'pill'
                | 'flower' | 'diamond' | 'hexagon' | 'blob'
       rotate : 도형 + 제목 기울기(도)
   - images    : 상세 페이지 갤러리. 문자열(URL) 또는 객체
                 { src: 'URL', ratio: '4/5', caption: '' }
                 Google Drive 공유 링크를 그대로 넣어도 자동 변환됩니다.
                 (드라이브 파일은 '링크가 있는 모든 사용자' 공개로 설정)
   - videoUrl  : Vimeo 주소 (https://vimeo.com/123456789). 갤러리 맨 위에 임베드.
   - placeholders: 실제 이미지가 없을 때 보여줄 가상 프레임의 비율 목록
   ------------------------------------------------------------------------- */
export const PROJECTS = [
  {
    id: 'project-01',
    title: 'Project 01',
    category: 'GRAPHIC',
    thumbnail: '',
    hoverShape: { type: 'ellipse', rotate: -8 },
    description: '작업물 설명 어쩌고\n이러쿵저러쿵',
    year: '2026',
    tools: ['Illustrator', 'Photoshop'],
    images: [],
    videoUrl: '',
    placeholders: ['16/10', '4/5', '4/5'],
  },
  {
    id: 'project-02',
    title: 'Project 02',
    category: 'BRANDING',
    thumbnail: '',
    hoverShape: { type: 'star', rotate: 6 },
    description: '브랜딩 프로젝트 설명이 들어갑니다.',
    year: '2026',
    tools: ['Illustrator', 'InDesign'],
    images: [],
    videoUrl: '',
    placeholders: ['16/9', '1/1', '16/9'],
  },
  {
    id: 'project-03',
    title: 'Project 03',
    category: 'GRAPHIC',
    thumbnail: '',
    hoverShape: { type: 'rect', rotate: -5 },
    description: '포스터 시리즈 설명이 들어갑니다.',
    year: '2025',
    tools: ['Photoshop'],
    images: [],
    videoUrl: '',
    placeholders: ['3/4', '3/4'],
  },
  {
    id: 'project-04',
    title: 'Project 04',
    category: 'MOTION',
    thumbnail: '',
    hoverShape: { type: 'arch', rotate: 8 },
    description: '모션그래픽 작업 설명이 들어갑니다.\nVimeo 링크를 videoUrl에 넣으면 영상이 표시됩니다.',
    year: '2025',
    tools: ['After Effects', 'Cinema 4D'],
    images: [],
    videoUrl: '',
    placeholders: ['16/9', '16/9'],
  },
  {
    id: 'project-05',
    title: 'Project 05',
    category: 'BRANDING',
    thumbnail: '',
    hoverShape: { type: 'flower', rotate: -12 },
    description: '패키지 디자인 설명이 들어갑니다.',
    year: '2025',
    tools: ['Illustrator', 'Blender'],
    images: [],
    videoUrl: '',
    placeholders: ['1/1', '4/3', '1/1'],
  },
  {
    id: 'project-06',
    title: 'Project 06',
    category: 'GRAPHIC',
    thumbnail: '',
    hoverShape: { type: 'pill', rotate: 10 },
    description: '편집 디자인 설명이 들어갑니다.',
    year: '2024',
    tools: ['InDesign'],
    images: [],
    videoUrl: '',
    placeholders: ['3/2', '3/2', '3/2'],
  },
  {
    id: 'project-07',
    title: 'Project 07',
    category: 'MOTION',
    thumbnail: '',
    hoverShape: { type: 'diamond', rotate: -4 },
    description: '영상 프로젝트 설명이 들어갑니다.',
    year: '2024',
    tools: ['Premiere Pro', 'After Effects'],
    images: [],
    videoUrl: '',
    placeholders: ['16/9'],
  },
  {
    id: 'project-08',
    title: 'Project 08',
    category: 'BRANDING',
    thumbnail: '',
    hoverShape: { type: 'hexagon', rotate: 9 },
    description: '아이덴티티 디자인 설명이 들어갑니다.',
    year: '2024',
    tools: ['Illustrator', 'Figma'],
    images: [],
    videoUrl: '',
    placeholders: ['16/10', '1/1'],
  },
  {
    id: 'project-09',
    title: 'Project 09',
    category: 'GRAPHIC',
    thumbnail: '',
    hoverShape: { type: 'blob', rotate: -10 },
    description: '목업 이미지 설명이 들어갑니다.',
    year: '2023',
    tools: ['Photoshop', 'Illustrator'],
    images: [],
    videoUrl: '',
    placeholders: ['4/5', '4/5', '16/9'],
  },
];

/* -------------------------------------------------------------------------
   FEATURED — 코코아 위 마시멜로 = 대표 작업물
   마시멜로를 클릭하면 연결된 프로젝트 상세 페이지로 이동합니다.
   - projectId : 연결할 프로젝트 id (위 PROJECTS의 id)
   - color     : 마시멜로 색
   - label     : 호버 시 이름 옆에 붙는 작은 설명 (비워도 됨)
   항목을 추가/삭제하면 마시멜로 수도 바뀝니다 (2~4개 권장).
   ------------------------------------------------------------------------- */
export const FEATURED = [
  { projectId: 'project-01', color: '#ffffff', label: 'GRAPHIC' },
  { projectId: 'project-02', color: '#ffe1ea', label: 'BRANDING' },
  { projectId: 'project-03', color: '#ffffff', label: 'GRAPHIC' },
];
