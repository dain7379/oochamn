# Teacup Portfolio — 실행 & 관리 가이드

흰색 도자기 찻잔(3D)을 중심으로 한 인터랙티브 포트폴리오입니다.
HTML / CSS / Vanilla JS + Three.js + GSAP 로 만들었고, 별도 빌드 과정이 없습니다.

---

## 1. 실행 방법 (로컬 서버)

ES Module과 GLB 파일을 불러오기 때문에 `index.html`을 더블클릭(file://)하면 3D가 뜨지 않습니다.
폴더에서 아래 중 하나를 실행한 뒤 브라우저에서 **http://localhost:8000** 을 엽니다.

```bash
# Python (Mac 기본 설치)
cd portfolio
python3 -m http.server 8000

# 또는 Node.js
npx serve -l 8000
```

VS Code를 쓴다면 **Live Server** 확장으로 `index.html`을 열어도 됩니다.

배포는 GitHub Pages · Netlify · Vercel 등에 폴더를 그대로 올리면 됩니다. 해시 라우팅(`#/works`)을 쓰므로 서버 설정이 필요 없습니다.

> **Adobe Fonts 주의**: Kit(lip6exn)의 *Web Projects → Domains* 에 `localhost`와 실제 배포 도메인을 등록해야 폰트가 로드됩니다. 등록되지 않은 도메인에서는 폴백 산세리프로 표시됩니다.

---

## 2. 사용 라이브러리 (CDN)

| 라이브러리 | 버전 | 용도 |
|---|---|---|
| Three.js | 0.170.0 | 3D 렌더링, GLTFLoader, Raycaster, Line2(외곽선) |
| GSAP | 3.12.5 | 페이지 전환, 찻잔 이동/축소 애니메이션 |
| Adobe Fonts | kit `lip6exn` | neutronic-hangeul / neutronic-hangeul-condensed |

모두 `index.html`의 `<head>`에서 jsDelivr CDN으로 불러옵니다 (`importmap`).

---

## 3. 폴더 구조

```
portfolio/
├─ index.html              공통 뼈대 (네비, 76:24 레이아웃, 3D 캔버스, 커서)
├─ css/style.css           디자인 시스템 · 페이지 · 반응형
├─ .nojekyll              GitHub Pages가 파일을 그대로 배포하도록
├─ data/projects.json      폼으로 등록한 공개 작품 (Apps Script가 자동 발행)
├─ scripts/Code.gs         Apps Script 자동 발행 코드
├─ Dev_status.md           개발 이력
├─ assets/
│  ├─ models/teacup.glb    찻잔 모델 (Blender에서 내보낸 파일)
│  ├─ projects/            웹용 이미지 사본 (Apps Script가 자동 발행)
│  └─ works/               (선택) 작업물 이미지를 직접 넣을 폴더
└─ js/
   ├─ data.js              ★ 문구 · 연락처 + 예시 프로젝트 (projects.json이 비었을 때)
   ├─ content.js           data/projects.json 불러오기
   ├─ main.js              앱 시작, 페이지 전환, 네비 상태
   ├─ router.js            해시 라우터 (뒤로/앞으로 가기)
   ├─ pages.js             페이지 HTML 템플릿
   ├─ shapes.js            WORKS Hover 도형(SVG)
   ├─ media.js             Google Drive / Vimeo URL 변환
   ├─ cursor.js            Magic Cursor
   └─ teacup/
      ├─ scene.js          3D 씬, 회전·관성·줌, 페이지별 위치 이동
      ├─ cocoa.js          코코아 · 따르기 연출 · 마시멜로 (둥둥 물리, 물결)
      └─ toon.js           평면 일러스트 스타일 (단색 · 얇은 선)
```

---

## 4. 콘텐츠 교체 — 문구는 `js/data.js`, 작품은 구글 폼 (4-1)

### 문구 · 연락처
```js
export const SITE = {
  homeIntro: '안녕하세요.........',
  name: 'NAME',
  aboutIntro: '저는 누구누구입니다',
  contacts: [
    { label: 'E-MAIL', value: 'me@gmail.com', href: 'mailto:me@gmail.com' },
    ...
  ],
};
```

### 프로젝트 추가
`PROJECTS` 배열에 객체를 하나 추가하면 WORKS 그리드, 카테고리 필터, 상세 페이지, 이전/다음 이동에 자동으로 반영됩니다.

```js
{
  id: 'project-10',                 // 주소에 쓰임: #/works/project-10
  title: 'Poster Series',
  category: 'GRAPHIC',              // GRAPHIC | BRANDING | MOTION
  thumbnail: 'assets/works/p10-thumb.jpg',
  hoverShape: { type: 'star', rotate: -6 },
  description: '설명\n줄바꿈 가능',
  year: '2026',
  tools: ['Illustrator', 'Photoshop'],
  images: [
    'assets/works/p10-01.jpg',
    { src: 'https://drive.google.com/file/d/파일ID/view?usp=sharing', caption: '포스터 B' },
  ],
  videoUrl: 'https://vimeo.com/123456789',
}
```

- **hoverShape.type**: `ellipse` `star` `rect` `arch` `circle` `pill` `flower` `diamond` `hexagon` `blob`
- **Google Drive 이미지**: 공유 링크를 그대로 붙여넣으면 자동으로 표시용 주소로 바뀝니다. 파일 공유 설정을 *링크가 있는 모든 사용자*로 해 주세요. (트래픽이 많은 사이트라면 이미지를 `assets/works/`에 넣는 방식을 권장합니다.)
- **Vimeo**: `videoUrl`에 영상 주소를 넣으면 상세 페이지 상단에 플레이어가 임베드됩니다. 비공개(unlisted) 링크 `vimeo.com/ID/해시` 형식도 지원합니다.
- `images`와 `videoUrl`이 모두 비어 있으면 `placeholders` 비율대로 가상 프레임이 보입니다.

### 코코아 위 마시멜로 = 대표 작업물
```js
export const FEATURED = [
  { projectId: 'project-01', color: '#ffffff', label: 'GRAPHIC' },
  { projectId: 'project-02', color: '#ffe1ea', label: 'BRANDING' },
  { projectId: 'project-03', color: '#ffffff', label: 'GRAPHIC' },
];
```
- `projectId`: 마시멜로를 클릭하면 이동할 프로젝트
- `color`: 마시멜로 색
- `label`: 호버 라벨에 프로젝트 이름과 함께 표시되는 작은 글자
- 항목을 늘리거나 줄이면 마시멜로 수가 바뀝니다 (2~4개 권장)

---

## 4-1. 작품 자동 등록 (Google Forms → Sheets → Apps Script → GitHub Pages)

```
Google Forms 제출 ─▶ 응답 Sheets + Drive(이미지 원본)
                      │  설치형 트리거 (폼 제출 시 자동)
                      ▼
               scripts/Code.gs (Apps Script)
                      │  공개 작품만 · 웹용 이미지 사본 + data/projects.json
                      ▼  GitHub API — 커밋 1개로 발행
               GitHub 저장소 ─▶ GitHub Pages (1~2분 후 반영)
```

사이트는 시작할 때 `data/projects.json`을 읽어 WORKS · 상세 · 홈 마시멜로를 만듭니다. 비어 있으면 `js/data.js`의 예시 작품이 보입니다.
소개 문구 · 연락처는 계속 `js/data.js`에서 수정합니다.

### ① Google Forms 만들기
[forms.google.com](https://forms.google.com)에서 빈 양식을 만들고 아래 질문을 **제목 그대로** 추가합니다. (제목 앞부분이 같으면 인식합니다. 바꾸려면 `Code.gs`의 `CONFIG.FIELDS`도 같이 수정)

| 질문 제목 | 유형 | 비고 |
|---|---|---|
| 작품 제목 | 단답형 | **필수** |
| 부제목 | 단답형 | |
| 카테고리 | 드롭다운 | GRAPHIC / BRANDING / MOTION (새 값을 넣으면 메뉴에 자동 추가) |
| 제작 연도 | 단답형 | |
| 프로젝트 소개 | 장문형 | **필수**, 줄바꿈 그대로 표시 |
| 제작 과정 | 장문형 | |
| 제작 도구 | 단답형 | 쉼표로 구분 |
| 대표 이미지 | 파일 업로드 | 이미지 · 최대 1개 · 최대 10MB → WORKS 썸네일 |
| 상세 이미지 | 파일 업로드 | 이미지 · 최대 5개 · 최대 10MB, 업로드 순서대로 표시 |
| 이미지 캡션 | 장문형 | 상세 이미지 순서대로 한 줄에 하나씩 |
| 작품 유형 | 객관식 | 이미지 / 동영상 / 이미지 + 동영상 |
| Vimeo 영상 주소 | 단답형 | `https://vimeo.com/숫자ID` (비공개 링크는 `/숫자ID/해시`) |
| 영상 비율 | 객관식 | 16:9 / 9:16 / 1:1 |
| 영상 설명 | 장문형 | |
| 레이아웃 | 객관식 | A — 비주얼 갤러리 / B — 에디토리얼 / C — 프로젝트 설명형 |
| 대표작 | 객관식 | 예 / 아니오 → '예'면 홈 마시멜로 (최대 4개) |
| 공개 여부 | 객관식 | 공개 / 비공개 → 비공개는 GitHub에 올라가지 않음 |

- 파일 업로드 질문은 응답자 Google 로그인이 필요합니다. 학교 계정 정책으로 막히면 개인 계정으로 폼을 만드세요.
- **설정 → 응답**: *응답 1회로 제한* 끄기, 폼 링크는 본인만 보관 (본인만 응답하도록).
- 이미지는 1MB 안팎 JPG 권장 (스크립트가 가로 2000px 웹용 사본을 따로 만들어 올립니다).
- 영상: Vimeo 업로드 → 공개 범위 *공개* 또는 *링크가 있는 사람* + **삽입(Embed) 허용** 확인.

### ② 응답 시트 연결
폼 **응답** 탭 → *Sheets에 연결* → 새 스프레드시트 만들기.

### ③ GitHub 토큰 만들기 (최소 권한)
GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token
- Repository access: **Only select repositories → oochamn**
- Permissions → Repository → **Contents: Read and write** (나머지는 없음)
- Expiration: 학기 끝날 때까지 정도로 설정, 만료되면 새로 발급해 ④의 값만 교체

> 토큰은 비밀번호와 같습니다. 코드 · README · 채팅 등에 붙여넣지 말고 아래 스크립트 속성에만 넣으세요.

### ④ Apps Script 설치
1. 응답 시트에서 **확장 프로그램 → Apps Script**
2. `Code.gs` 내용을 지우고 이 저장소의 `scripts/Code.gs`를 통째로 붙여넣기 → 저장
3. 왼쪽 ⚙️ **프로젝트 설정 → 스크립트 속성 추가**

   | 속성 | 값 |
   |---|---|
   | `GITHUB_TOKEN` | ③에서 만든 토큰 |
   | `GITHUB_REPO` | `dain7379/oochamn` |
   | `GITHUB_BRANCH` | `main` |
4. 편집기 위쪽 함수 선택에서 **setup** 선택 → **실행** → 권한 승인 (*고급 → 안전하지 않은 페이지로 이동* 은 본인 스크립트라 괜찮습니다)
5. 시트를 새로고침하면 상단에 **포트폴리오** 메뉴가 생깁니다.

### ⑤ 사용
- **등록**: 폼 제출 → 1분 안에 자동 발행 → 1~2분 뒤 사이트 반영
- **수정**: 응답 시트에서 칸을 고친 뒤 **포트폴리오 → 전체 동기화**
- **비공개 전환 / 삭제**: '공개 여부'를 *비공개*로 바꾸거나 행 삭제 → **전체 동기화** (해당 이미지도 저장소에서 지워짐)
- 시트 끝에 `ID`(바꾸지 마세요 — 주소 `#/works/ID`에 쓰임) · `수정 시간` · `발행 상태` 열이 자동으로 생깁니다. 오류는 `발행 상태` 열과 `발행로그` 시트에서 확인합니다.

### 동작 · 보안 메모
- 발행할 때마다 저장소 전체를 다시 계산해 **바뀐 파일만** 올리고, 바뀐 게 없으면 커밋하지 않습니다 (중복 방지).
- 이미지 · JSON을 **커밋 하나**로 올리고 마지막에 브랜치를 옮기므로, 중간에 실패하면 사이트는 이전 상태 그대로입니다.
- 이미지를 못 가져온 작품은 그 작품만 건너뛰고(이전에 올라간 이미지는 유지) 나머지는 발행합니다.
- 공개 저장소에 한 번 올라간 파일은 지워도 **Git 이력에 남습니다.** 올리면 안 되는 이미지는 처음부터 *비공개*로 등록하세요.
- 응답자 이메일 등 개인 정보는 `projects.json`에 들어가지 않습니다. 사이트는 모든 값을 이스케이프해 표시하고, 영상은 Vimeo 공식 주소(숫자 ID)만 허용합니다.
- GitHub Pages 반영은 보통 1~2분, 길면 10분까지 걸릴 수 있습니다 (저장소 **Actions** 탭에서 확인).

---

## 5. 인터랙션 정리

| 위치 | 동작 |
|---|---|
| HOME 찻잔 | 드래그 → 회전(관성), 휠/핀치 → 확대·축소 (0.65~1.3배 제한) |
| 마시멜로 | 호버 → 살짝 떠오르며 프로젝트 이름 표시 / 드래그 → 코코아 위에서 둥둥 이동 (서로 밀어내고 컵 벽 안에 머묾) / 클릭 → 대표 작업물 |
| 서브 페이지의 작은 찻잔 | 드래그 → 회전 / 클릭 → HOME (찻잔이 다시 크게 돌아옴) |
| WORKS 카드 | Hover → 도형 외곽선이 그려지며 제목 등장 / 클릭 → 상세 |
| 터치 기기 | 카드 제목 항상 표시, 커스텀 커서 비활성, 핀치 줌 |

옮긴 마시멜로 위치는 페이지를 이동해도 유지됩니다 (새로고침하면 초기화).

### Magic Cursor 조정
`js/cursor.js` 상단 `CURSOR_OPTIONS`에서 추적 속도, 늘어남, 회전, Glow를 조정할 수 있습니다.
(Originkit 원본 코드는 첨부되지 않아, 요청하신 동작 명세 — 40px 화살표, Stretch, 눌림, 회전, 관성, 화면 밖 숨김, Glow off — 를 기준으로 Vanilla JS로 구현했습니다. 원본 코드를 주시면 수치를 맞춰 드릴 수 있습니다.)

---

## 6. Blender → GLB 내보내기 (모델 수정 시)

1. Blender에서 `teacup.blend` 열기
2. **File → Export → glTF 2.0 (.glb/.gltf)**
3. 설정
   - Format: **glTF Binary (.glb)**
   - Include: *Selected Objects* 해제 (컵 + 받침 모두)
   - Transform: **+Y Up** 체크
   - Data → Mesh: **Apply Modifiers** 체크 (Subdivision 등이 적용된 매끈한 형태로 내보내짐), UVs · Normals 체크
   - Material: Export
4. `assets/models/teacup.glb` 에 덮어쓰기

### 현재 모델에 대한 참고
- 현재 모델은 `CUP.glb`(받침 없는 컵 하나)입니다. Blender에서 오브젝트 스케일이 음수(반전)로 되어 있어 코드에서 자동으로 바로잡습니다. 다시 내보낼 때 *Object → Apply → Scale*을 먼저 해 두면 깔끔합니다.
- 화면 스타일은 평면 일러스트처럼 그려지는 3D입니다: 단색 면 + 얇은 선, 조명·그림자 없음.
  - 컵 바깥 색: `scene.js` 상단 `CUP_LOOK.color` (안쪽은 흰색)
  - 선 색 · 두께: `toon.js` 상단 `LINE`
  - 코코아 색 · 높이 · 따르는 줄기 굵기 · 마시멜로 크기: `cocoa.js` 상단 `COCOA`
- 컵 모델을 바꿨다면 `scene.js` 상단 `CUP_INNER`(바닥 높이 · 입구 높이 · 안쪽 반지름)를 맞춰 주세요.
- 첫 진입 연출(컵 확대 등장 → 코코아 따르기 → 마시멜로 퐁당)은 HOME으로 처음 들어왔을 때만 재생됩니다 (`scene.js` → `playIntro`, `cocoa.js` → `pour`).

---

## 7. 개발용

- `http://localhost:8000/?debug#/` 로 열면 콘솔에서 `teacup` 객체에 접근할 수 있습니다.
  예: `teacup.yaw = 0`, `teacup.cocoa.items`
- 색상은 `css/style.css` 상단 `:root` 변수 4개만 사용합니다 (`#4b4b4b` `#ffff67` `#ededed` `#ffffff`). 메뉴바는 흰색, 메인 영역은 아래 노랑 → 위 흰색 그라데이션(`--bg-gradient`), 오른쪽은 회색입니다. HOME에서는 회색 영역이 숨겨지고 컵이 화면 중앙에 오며, 다른 메뉴로 가면 회색 영역이 오른쪽에서 밀려 들어옵니다. HOME 컵 크기와 회색 영역의 작은 컵 크기는 `scene.js`의 `targetFor`(크기 주석)에서 조절합니다. 컵·코코아처럼 3D 오브제 자체의 색만 예외입니다.
