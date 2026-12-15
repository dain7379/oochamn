# Dev_status — 개발 이력

## 2026-12-15 · 작품 자동 등록 시스템 (V1)

### 추가 / 변경
- `scripts/Code.gs` (신규): Google Forms 응답 시트용 Apps Script
  - 설치형 폼 제출 트리거 + 메뉴 *포트폴리오 → 전체 동기화*
  - 응답 행마다 변경되지 않는 고유 `ID` 부여, `수정 시간` · `발행 상태` 열 관리, `발행로그` 시트에 오류 기록
  - 공개 작품만 선별 → Drive 원본에서 가로 2000px 웹용 사본 생성 → `assets/projects/<ID>/`
  - `data/projects.json` 생성 (개인 정보 · 비공개 작품 제외)
  - GitHub Git Data API로 **단일 커밋** 발행, 마지막에 ref 이동 → 실패 시 이전 상태 유지
  - git blob SHA 비교로 바뀐 파일만 업로드, 변경 없으면 커밋 생략, 동시 실행은 LockService로 차단
  - 비공개 전환 · 행 삭제 시 해당 이미지 삭제 (전체 동기화)
  - Vimeo 주소 검증: 공식 호스트 + 숫자 ID (+ 비공개 해시)만 허용 → `player.vimeo.com/video/ID`
  - 토큰은 Script Properties(`GITHUB_TOKEN`)에만 저장
- `js/content.js` (신규): `data/projects.json`을 읽어 WORKS · 상세 · 홈 마시멜로(대표작) 구성. 비어 있으면 `data.js` 예시 사용. 새 카테고리는 메뉴에 자동 추가
- `js/pages.js`: 상세 레이아웃 A(비주얼 갤러리) / B(에디토리얼 2열) / C(프로젝트 설명형 — 제작 과정 본문 표시), 부제목, 영상 비율(16:9 · 9:16 · 1:1) · 영상 설명, 빈 항목 숨김
- `js/main.js`: 시작 시 projects.json 로드, 이미지 확대(라이트박스, Esc로 닫기)
- `js/media.js`: YouTube · Google Drive 영상 주소도 임베드 가능 (수동 입력용)
- `css/style.css`: 레이아웃 B/C, 세로/정사각 영상, 라이트박스 스타일
- `.nojekyll`, `data/projects.json`(빈 목록) 추가, README 4-1 설치·연동·배포 가이드

### 검증 구분
| 항목 | 방법 | 결과 |
|---|---|---|
| Code.gs 발행 로직 (공개 선별, ID 생성, 이미지/JSON, 단일 커밋, 중복 방지, 비공개 전환 시 삭제, 오류 시 해당 작품 롤백) | Node에서 Sheets · Drive · GitHub API를 흉내 낸 가짜 환경으로 실행 | 통과 |
| 사이트 projects.json 렌더링 (WORKS, 레이아웃 A/B/C, 세로 영상, 대표작, 새 카테고리, 라이트박스) | 로컬 서버 + 헤드리스 Chromium | 통과 |
| 실제 Google Forms / Apps Script / GitHub 토큰 / Pages 재배포 / 모바일 실기기 | **계정 연결 후 직접 확인 필요** | 미검증 |

### 다음 할 일
- [ ] 폼 · 시트 · 스크립트 설정 후 테스트 작품 1개 제출 → 커밋 · 사이트 반영 확인
- [ ] 작품 3개 이상 (영상 또는 혼합 1개 포함) 등록
- [ ] 수정 · 비공개 전환 · 삭제 후 전체 동기화 확인
- [ ] 모바일 화면 캡처
- [x] 이름 반영 (민다인 · Min Dain · 閔茶仁)
- [ ] `js/data.js`의 연락처(이메일 · 인스타그램 · 비핸스) 실제 정보로 교체
