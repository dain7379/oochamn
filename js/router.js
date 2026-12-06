/* =========================================================================
   HASH ROUTER — 정적 서버 어디서나 동작, 뒤로/앞으로 가기 지원
   #/                → home
   #/about           → about
   #/works           → works (ALL)
   #/works?cat=MOTION→ works (filter)
   #/works/:id       → project detail
   ========================================================================= */
export function parseRoute(hash = location.hash) {
  const raw = hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = new URLSearchParams(query);

  if (!parts.length) return { name: 'home' };
  if (parts[0] === 'about') return { name: 'about' };
  if (parts[0] === 'works' && parts[1]) return { name: 'project', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'works') return { name: 'works', cat: (params.get('cat') || 'ALL').toUpperCase() };
  return { name: 'home' };
}

export function onRouteChange(fn) {
  window.addEventListener('hashchange', () => fn(parseRoute()));
}

export function go(path) {
  if (location.hash !== path) location.hash = path;
}
