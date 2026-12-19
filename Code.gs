/* =========================================================================
   포트폴리오 자동 발행 — Google Forms → Sheets → (이 스크립트) → GitHub Pages
   -------------------------------------------------------------------------
   · 폼 응답 시트에 연결된 Apps Script에 붙여넣어 사용합니다.
   · 폼이 제출되면(설치형 트리거) 또는 메뉴 [포트폴리오 → 전체 동기화]를 누르면
     '공개' 작품만 골라 웹용 이미지 사본 + data/projects.json 을
     GitHub 저장소에 "커밋 하나"로 올립니다.
   · 실패하면 아무것도 바뀌지 않습니다 (마지막에 브랜치를 한 번에 옮기기 때문).
   · 비공개 작품 · 응답자 이메일 같은 개인 정보는 GitHub에 보내지 않습니다.

   [스크립트 속성] (프로젝트 설정 → 스크립트 속성)  ※ 코드에 토큰을 쓰지 마세요
     GITHUB_TOKEN   : Fine-grained token (이 저장소만, Contents: Read and write)
     GITHUB_REPO    : dain7379/oochamn
     GITHUB_BRANCH  : main            (생략 가능)
   ========================================================================= */

const CONFIG = {
  IMAGE_DIR: 'assets/projects',   // 웹용 이미지 사본이 저장될 폴더
  JSON_PATH: 'data/projects.json',
  IMAGE_WIDTH: 2000,              // 웹용 사본 최대 가로(px)
  MAX_DETAIL_IMAGES: 5,
  LOG_SHEET: '발행로그',
  // 폼 질문 제목 (앞부분만 같으면 인식). 폼 질문 이름을 바꾸면 여기도 바꿔 주세요.
  FIELDS: {
    title: '작품 제목',
    subtitle: '부제목',
    category: '카테고리',
    year: '제작 연도',
    description: '프로젝트 소개',
    process: '제작 과정',
    tools: '제작 도구',
    cover: '대표 이미지',
    images: '상세 이미지',
    captions: '이미지 캡션',
    mediaType: '작품 유형',
    vimeoUrl: 'Vimeo 영상 주소',
    videoRatio: '영상 비율',
    videoDescription: '영상 설명',
    layout: '레이아웃',
    featured: '대표작',
    visibility: '공개 여부',
  },
  // 스크립트가 시트에 추가로 관리하는 열
  COL_ID: 'ID',
  COL_UPDATED: '수정 시간',
  COL_STATUS: '발행 상태',
};

/* ---------------- 메뉴 · 트리거 ---------------- */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('포트폴리오')
    .addItem('전체 동기화 (지금 발행)', 'syncAll')
    .addSeparator()
    .addItem('처음 설정 (트리거 만들기)', 'setup')
    .addItem('GitHub 연결 테스트', 'testConnection')
    .addToUi();
}

/** 처음 한 번 실행: 관리 열 추가 + 폼 제출 트리거 생성 */
function setup() {
  const sheet = responseSheet_();
  ensureColumns_(sheet);
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'onFormSubmitTrigger')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('onFormSubmitTrigger').forSpreadsheet(SpreadsheetApp.getActive()).onFormSubmit().create();
  testConnection();
  toast_('설정 완료: 이제 폼을 제출하면 자동으로 발행됩니다.');
}

function onFormSubmitTrigger() {
  syncAll();
}

function testConnection() {
  const { repo, branch } = settings_();
  const ref = gh_('GET', `/repos/${repo}/git/ref/heads/${branch}`);
  toast_(`GitHub 연결 OK: ${repo}@${branch} (${ref.object.sha.slice(0, 7)})`);
}

/* ---------------- 전체 동기화 ---------------- */
function syncAll() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60 * 1000)) { log_('SKIP', '다른 발행이 진행 중이라 건너뜀'); return; }
  try {
    const sheet = responseSheet_();
    const cols = ensureColumns_(sheet);
    const values = sheet.getDataRange().getValues();
    const head = values[0].map(String);
    const col = (key) => findCol_(head, CONFIG.FIELDS[key]);

    // 1) 행 → 작품 데이터 (고유 ID가 없으면 만들어 시트에 저장)
    const projects = [];
    const rowStatus = [];
    const takenIds = values.slice(1).map((r) => String(r[cols.id] || '').trim()).filter(Boolean);
    for (let r = 1; r < values.length; r++) {
      const row = values[r];
      const get = (key) => { const c = col(key); return c < 0 ? '' : String(row[c] ?? '').trim(); };
      if (!get('title')) { rowStatus.push(''); continue; }

      let id = String(row[cols.id] || '').trim();
      if (!id) {
        id = makeId_(get('title'), takenIds);
        takenIds.push(id);
        sheet.getRange(r + 1, cols.id + 1).setValue(id);
      }
      const isPublic = !/비공개|private/i.test(get('visibility'));
      const problems = [];
      const mediaType = normMediaType_(get('mediaType'));
      // Vimeo 주소: 한 줄에 하나씩 여러 개 가능
      const vimeoRaw = get('vimeoUrl').split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
      const vimeos = vimeoRaw.map(vimeoEmbed_).filter(Boolean);
      if (mediaType !== 'image' && !vimeos.length) problems.push('Vimeo 주소 확인 필요');
      else if (vimeos.length < vimeoRaw.length) problems.push(`Vimeo 주소 ${vimeoRaw.length - vimeos.length}개 인식 안 됨`);
      // 영상 설명: 영상이 여러 개면 한 줄에 하나씩, 하나면 전체
      const vdesc = get('videoDescription');
      const vdescLines = vdesc.split('\n').map((t) => t.trim());
      const videos = mediaType === 'image' ? [] : vimeos.map((url, i) => ({
        url, description: vimeos.length > 1 ? (vdescLines[i] || '') : vdesc,
      }));
      if (!get('description')) problems.push('소개 없음');

      if (!isPublic) { rowStatus.push('비공개 — 발행 안 함'); continue; }
      projects.push({
        _row: r + 1,
        _problems: problems,
        _cover: driveIds_(get('cover'))[0] || '',
        _images: driveIds_(get('images')).slice(0, CONFIG.MAX_DETAIL_IMAGES),
        id,
        title: get('title'),
        subtitle: get('subtitle'),
        category: (get('category') || 'GRAPHIC').toUpperCase(),
        year: get('year'),
        description: get('description'),
        process: get('process'),
        tools: get('tools').split(/[,\n]/).map((s) => s.trim()).filter(Boolean),
        captions: get('captions').split('\n').map((s) => s.trim()),
        mediaType,
        videoUrl: videos.length ? videos[0].url : '',
        videos,
        videoRatio: ['16:9', '9:16', '1:1'].includes(get('videoRatio')) ? get('videoRatio') : '16:9',
        videoDescription: mediaType === 'image' ? '' : get('videoDescription'),
        layout: normLayout_(get('layout')),
        featured: /^(예|yes|y|o|대표)/i.test(get('featured')),
        createdAt: row[0] instanceof Date ? row[0].toISOString() : '',
      });
      rowStatus.push(null);
    }

    // 2) GitHub 현재 상태
    const { repo, branch } = settings_();
    const ref = gh_('GET', `/repos/${repo}/git/ref/heads/${branch}`);
    const baseCommit = gh_('GET', `/repos/${repo}/git/commits/${ref.object.sha}`);
    const tree = gh_('GET', `/repos/${repo}/git/trees/${baseCommit.tree.sha}?recursive=1`);
    const existing = {};
    tree.tree.forEach((t) => { if (t.type === 'blob') existing[t.path] = t.sha; });

    // 3) 이미지 사본 + JSON 만들기
    const cache = JSON.parse(PropertiesService.getScriptProperties().getProperty('IMG_CACHE') || '{}');
    const nextCache = {};
    const entries = [];           // 바뀐 파일만
    const keepPaths = new Set();

    const addImage = (fileId, path) => {
      keepPaths.add(path);
      let file;
      try { file = DriveApp.getFileById(fileId); }      // 폼 업로드 원본 (본인 드라이브)
      catch (e) { throw new Error('드라이브에서 이미지 파일을 찾을 수 없습니다 (삭제되었거나 권한 없음)'); }
      if (!/^image\//.test(file.getMimeType())) throw new Error(`이미지가 아닙니다: ${file.getName()}`);
      const key = `${fileId}:${file.getLastUpdated().getTime()}:${CONFIG.IMAGE_WIDTH}`;
      if (cache[key] && existing[path] === cache[key]) { nextCache[key] = cache[key]; return; } // 변경 없음
      const bytes = webCopy_(file);
      const sha = gitBlobSha_(bytes);
      nextCache[key] = sha;
      if (existing[path] === sha) return;
      const blob = gh_('POST', `/repos/${repo}/git/blobs`, { content: Utilities.base64Encode(bytes), encoding: 'base64' });
      entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    };

    const publicList = [];
    projects.forEach((p) => {
      const mark = entries.length;
      const keepBefore = new Set(keepPaths);
      try {
        const dir = `${CONFIG.IMAGE_DIR}/${p.id}`;
        const images = [];
        p._images.forEach((fid, i) => {
          const notImage = nonImageName_(fid); // 영상 등 이미지가 아닌 파일은 건너뜀
          if (notImage) { p._problems.push(`이미지가 아니라 제외됨: ${notImage} (영상은 Vimeo 주소로)`); return; }
          const path = `${dir}/${String(images.length + 1).padStart(2, '0')}.jpg`;
          addImage(fid, path);
          images.push({ src: path, caption: p.captions[i] || '' });
        });
        let thumbnail = '';
        const coverNotImage = p._cover ? nonImageName_(p._cover) : '';
        if (coverNotImage) p._problems.push(`대표 이미지가 이미지가 아님: ${coverNotImage}`);
        if (p._cover && !coverNotImage) { thumbnail = `${dir}/cover.jpg`; addImage(p._cover, thumbnail); }
        else if (images[0]) thumbnail = images[0].src;
        if (p.mediaType !== 'video' && !images.length && !thumbnail) p._problems.push('이미지 없음');

        const { _row, _problems, _cover, _images, captions, ...pub } = p;
        publicList.push({ ...pub, thumbnail, images });
        rowStatusFor_(rowStatus, values, _row, _problems.length ? `발행됨 (확인: ${_problems.join(', ')})` : '발행됨');
      } catch (e) {
        // 이 작품만 빼고 계속: 방금 만든 파일은 취소하고, 예전에 올라간 이미지는 유지
        entries.length = mark;
        keepPaths.clear(); keepBefore.forEach((k) => keepPaths.add(k));
        Object.keys(existing).filter((k) => k.startsWith(`${CONFIG.IMAGE_DIR}/${p.id}/`)).forEach((k) => keepPaths.add(k));
        rowStatusFor_(rowStatus, values, p._row, `오류: ${e.message}`);
        log_('ERROR', `${p.title}: ${e.message}`);
      }
    });

    // 4) 삭제/비공개 전환된 작품 이미지 제거
    Object.keys(existing)
      .filter((k) => k.startsWith(CONFIG.IMAGE_DIR + '/') && !keepPaths.has(k))
      .forEach((path) => entries.push({ path, mode: '100644', type: 'blob', sha: null }));

    // 5) projects.json — 작품 내용이 바뀌었거나 이미지가 바뀐 경우에만 새로 씀
    const oldJson = existing[CONFIG.JSON_PATH] ? readJson_(repo, existing[CONFIG.JSON_PATH]) : null;
    const sameJson = oldJson && JSON.stringify(oldJson.projects) === JSON.stringify(publicList);
    if (!sameJson || entries.length) {
      const json = JSON.stringify({ updatedAt: new Date().toISOString(), projects: publicList }, null, 2);
      const blob = gh_('POST', `/repos/${repo}/git/blobs`, {
        content: Utilities.base64Encode(Utilities.newBlob(json, 'application/json').getBytes()),
        encoding: 'base64',
      });
      entries.push({ path: CONFIG.JSON_PATH, mode: '100644', type: 'blob', sha: blob.sha });
    }

    writeStatus_(sheet, cols, rowStatus);
    PropertiesService.getScriptProperties().setProperty('IMG_CACHE', JSON.stringify(nextCache));

    if (!entries.length) { log_('OK', '변경 사항 없음 — 커밋하지 않음'); toast_('변경 사항이 없습니다.'); return; }

    // 6) 커밋 하나로 발행 (마지막에 브랜치 이동 → 중간 실패 시 사이트는 이전 상태 유지)
    const newTree = gh_('POST', `/repos/${repo}/git/trees`, { base_tree: baseCommit.tree.sha, tree: entries });
    const commit = gh_('POST', `/repos/${repo}/git/commits`, {
      message: `포트폴리오 발행: 작품 ${publicList.length}개 (${Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm')})`,
      tree: newTree.sha,
      parents: [ref.object.sha],
    });
    gh_('PATCH', `/repos/${repo}/git/refs/heads/${branch}`, { sha: commit.sha });
    log_('OK', `커밋 ${commit.sha.slice(0, 7)} — 파일 ${entries.length}개 변경, 공개 작품 ${publicList.length}개`);
    toast_('발행 완료! 1~2분 뒤 사이트에 반영됩니다.');
  } catch (e) {
    log_('ERROR', e.stack || e.message);
    toast_('발행 실패: ' + e.message);
    throw e;
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- 이미지 ---------------- */
/** 웹 게시용 사본: 가로 IMAGE_WIDTH 이하 JPEG. 실패하면 원본(5MB 이하) 사용 */
function webCopy_(file) {
  try {
    const url = `https://drive.google.com/thumbnail?id=${file.getId()}&sz=w${CONFIG.IMAGE_WIDTH}`;
    const res = UrlFetchApp.fetch(url, {
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      muteHttpExceptions: true,
      followRedirects: true,
    });
    const type = String(res.getHeaders()['Content-Type'] || res.getHeaders()['content-type'] || '');
    if (res.getResponseCode() === 200 && type.startsWith('image/')) return res.getBlob().getBytes();
  } catch (e) { /* fall through */ }
  const blob = file.getBlob();
  if (blob.getBytes().length > 5 * 1024 * 1024) throw new Error(`이미지가 너무 큽니다(5MB 초과): ${file.getName()}`);
  return blob.getBytes();
}

/** 이미지가 아닌 드라이브 파일이면 파일 이름, 이미지이거나 못 찾으면 '' */
function nonImageName_(fileId) {
  try {
    const f = DriveApp.getFileById(fileId);
    return /^image\//.test(f.getMimeType()) ? '' : f.getName();
  } catch (e) { return ''; }
}

/** git 이 쓰는 blob SHA-1 (같은 파일이면 다시 올리지 않기 위해) */
function gitBlobSha_(bytes) {
  const header = Utilities.newBlob(`blob ${bytes.length}\0`).getBytes();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, header.concat(bytes));
  return digest.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}

function readJson_(repo, sha) {
  try {
    const b = gh_('GET', `/repos/${repo}/git/blobs/${sha}`);
    return JSON.parse(Utilities.newBlob(Utilities.base64Decode(b.content.replace(/\n/g, ''))).getDataAsString('UTF-8'));
  } catch (e) { return null; }
}

/* ---------------- 검증 · 변환 ---------------- */
/** 교수님 예제와 같은 규칙: vimeo 공식 호스트 + 숫자 ID (+ 비공개 해시) 만 허용 */
function vimeoEmbed_(raw) {
  const s = String(raw || '').trim();
  let m = s.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d+)(?:\/([a-zA-Z0-9]+))?\/?(?:\?.*)?$/);
  if (!m) m = s.match(/^https:\/\/player\.vimeo\.com\/video\/(\d+)\/?(?:\?(?:.*&)?h=([a-zA-Z0-9]+).*)?$/);
  if (!m) return '';
  return 'https://player.vimeo.com/video/' + m[1] + (m[2] ? '?h=' + m[2] : '');
}

function normMediaType_(v) {
  if (/혼합|\+|mixed/i.test(v)) return 'mixed';
  if (/동영상|영상|video/i.test(v)) return 'video';
  return 'image';
}

function normLayout_(v) {
  const m = String(v || '').trim().match(/^[ABC]/i);
  return m ? m[0].toUpperCase() : 'A';
}

/** 폼 파일 업로드 답변("https://drive.google.com/open?id=..., ...")에서 파일 ID 추출 */
function driveIds_(cell) {
  return (String(cell || '').match(/[-\w]{25,}/g) || []);
}

function makeId_(title, taken) {
  let base = String(title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  if (!base) base = 'work';
  const stamp = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMdd');
  let id = `${base}-${stamp}`;
  let n = 2;
  while (taken.includes(id)) id = `${base}-${stamp}-${n++}`;
  return id;
}

/* ---------------- 시트 ---------------- */
function responseSheet_() {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheets().find((s) => s.getFormUrl()) || ss.getSheets()[0];
}

function findCol_(head, name) {
  const norm = (s) => String(s).replace(/\s+/g, '').toLowerCase();
  const n = norm(name);
  let i = head.findIndex((h) => norm(h) === n);
  if (i < 0) i = head.findIndex((h) => norm(h).startsWith(n));
  return i;
}

function ensureColumns_(sheet) {
  const head = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const out = {};
  [['id', CONFIG.COL_ID], ['updated', CONFIG.COL_UPDATED], ['status', CONFIG.COL_STATUS]].forEach(([k, name]) => {
    let i = head.findIndex((h) => String(h).trim() === name);
    if (i < 0) {
      i = head.length;
      sheet.getRange(1, i + 1).setValue(name).setFontWeight('bold');
      head.push(name);
    }
    out[k] = i;
  });
  return out;
}

function rowStatusFor_(rowStatus, values, row, text) {
  rowStatus[row - 2] = text; // rowStatus[0] = 시트 2행
}

function writeStatus_(sheet, cols, rowStatus) {
  if (!rowStatus.length) return;
  const now = new Date();
  const status = rowStatus.map((s) => [s || '']);
  sheet.getRange(2, cols.status + 1, status.length, 1).setValues(status);
  sheet.getRange(2, cols.updated + 1, status.length, 1).setValues(status.map(() => [now]));
}

function log_(level, msg) {
  console.log(`[${level}] ${msg}`);
  try {
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(CONFIG.LOG_SHEET) || ss.insertSheet(CONFIG.LOG_SHEET);
    if (sh.getLastRow() === 0) sh.appendRow(['시간', '구분', '내용']);
    sh.appendRow([new Date(), level, String(msg).slice(0, 4000)]);
  } catch (e) { /* 로그 실패는 무시 */ }
}

function toast_(msg) {
  try { SpreadsheetApp.getActive().toast(msg, '포트폴리오', 8); } catch (e) { /* 트리거 실행 중엔 무시 */ }
}

/* ---------------- GitHub API ---------------- */
function settings_() {
  const p = PropertiesService.getScriptProperties();
  const token = p.getProperty('GITHUB_TOKEN');
  const repo = p.getProperty('GITHUB_REPO');
  if (!token || !repo) throw new Error('스크립트 속성에 GITHUB_TOKEN, GITHUB_REPO 를 등록하세요.');
  return { token, repo, branch: p.getProperty('GITHUB_BRANCH') || 'main' };
}

function gh_(method, path, body) {
  const { token } = settings_();
  const res = UrlFetchApp.fetch('https://api.github.com' + path, {
    method,
    contentType: 'application/json',
    payload: body ? JSON.stringify(body) : undefined,
    headers: {
      Authorization: 'Bearer ' + token,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  const text = res.getContentText();
  if (code >= 300) throw new Error(`GitHub ${method} ${path.split('?')[0]} → ${code}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : {};
}
