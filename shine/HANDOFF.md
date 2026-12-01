# Shine 개발자 안내서

Shine 패키지를 처음 받은 개발자를 위한 문서다. 10분 안에 화면을 띄우고 구조를 파악하는 것을 목표로 한다.

## 1. Shine은 무엇인가

- 개인 비서이자 업무 허브 웹앱. 한 줄 입력(또는 음성)을 일정, 할 일, 메모로 정리하고 Gmail 브리핑, Google 캘린더 연동, 가벼운 영업 파이프라인을 제공한다.
- 사용자는 한 명. iPad 가로 화면을 기본으로 설계했고 PC, 핸드폰에서도 쓴다.
- **HTML 파일 하나**(`app/shine.html`, 약 2,500줄)로 되어 있다. 빌드 도구, 프레임워크, 서버가 없다.
- 실제 서비스는 claude.ai **Artifact**로 배포한다. 저장소, AI, Gmail, 캘린더는 claude.ai가 제공하는 기능을 `window.claude.use()`로 호출해서 쓴다. 그래서 별도 API 비용이 없다.

## 2. 바로 실행해보기 (설치 없음)

1. `demo/index.html`을 Chrome, Safari, Edge 중 하나로 연다.
2. 샘플 일정, 할 일, 메일 브리핑, 영업 딜이 미리 들어 있다. 날짜는 연 날 기준으로 자동으로 맞춰진다.
3. 오른쪽 아래 **[데모 초기화]**를 누르면 샘플 데이터로 되돌아간다.

데모에서 되는 것과 안 되는 것:

| 되는 것 | 안 되는 것 (claude.ai 환경에서만 동작) |
|---|---|
| 화면, 레이아웃, 다크 모드, 반응형 | Shine AI 해석·요약·메일 분석 |
| 한국어 날짜·시간 해석 (로컬 파서) | Gmail 읽기, 답장 초안 저장 |
| 항목 추가·수정·삭제, 보관함 | Google 캘린더 읽기·미팅 생성 |
| 일·주·월 보기, 영업 보드 이동 | 기기 간 동기화 (데모는 브라우저 localStorage에 저장) |

데모 파일은 `node scripts/build-demo.js`로 `app/shine.html`에서 다시 만든다.

## 3. 폴더 구성

```
shine/
├── HANDOFF.md            ← 이 문서
├── README.md             ← 프로젝트 개요, 기능 현황
├── app/shine.html        ← 앱 소스 전체 (배포본과 동일)
├── demo/index.html       ← 브라우저로 바로 여는 데모
├── docs/
│   ├── 01-planning.md     기획: 목표, 기능, 구축 방식 결정
│   ├── 02-architecture.md 데이터 구조, 연동, AI 프롬프트, 시간대 처리
│   ├── 03-changelog.md    버전별 변경 이력 (v1 ~ v21)
│   ├── 04-roadmap.md      다음 단계
│   └── 05-app-plan.md     독립 앱(iPad/iPhone) 전환 계획과 비용 검토
├── design/
│   ├── design-system.md   색, 글꼴, 레이아웃 규칙
│   └── screenshots/       기기별 화면
└── scripts/               Playwright 테스트, 미리보기, 데모 빌드
```

## 4. 실행 환경: claude.ai Artifact

`app/shine.html`은 완전한 HTML 문서가 아니라 `<style>`, 마크업, `<script>`로 된 본문 조각이다. claude.ai가 문서 뼈대를 씌워서 띄운다. 로컬에서 열 때는 `demo/index.html`이나 테스트 스크립트처럼 `<!doctype html>…<body>`로 감싸서 쓴다.

앱이 쓰는 claude.ai 기능:

| 기능 | 호출 | 용도 | 없을 때 동작 |
|---|---|---|---|
| `db` | `claude.use('db')` → `collection().onSnapshot`, `doc().set` | items, mail, briefs, deals, settings 저장과 실시간 동기화 | localStorage (`hub.*` 키) |
| `sample` | `claude.use('sample')` → `sample.json(...)` | Shine AI: 한 줄 해석, 미팅 메모 정리, 메일 분석, 답장 초안 | 로컬 한국어 파서만 사용 |
| `mcp` | `claude.use('mcp')` → Gmail, Google Calendar 도구 | 메일 검색·읽기·초안 저장, 일정 읽기·생성 | 연결 안내 표시 |
| `dictation` | `claude.use('dictation')` | 음성 입력 | 키보드 받아쓰기 안내 |
| `user`, `permissions` | | 사용자 이름, 권한 관리 화면 | 기본값 |

외부 호출은 모두 `callMcp(server, tool, input)` 한 곳을 거친다. 연결 상태(정상, 끊김)도 여기서 기록한다.

## 5. 코드 지도 (`app/shine.html`)

| 줄 (대략) | 구역 | 핵심 함수 |
|---|---|---|
| 1 ~ 580 | CSS | 디자인 토큰 `:root`, 반응형, 다크 모드 |
| 583 | utils | 날짜, 시간대 `tzOffset`·`wallToUtc`·`utcToTz` |
| 624 | state | 전역 상태 `S` |
| 638 | store | `Store` (db 또는 localStorage) |
| 726 | 로컬 한국어 파서 | "다음주 수요일 오후 3시" 같은 표현 해석 |
| 779 | AI | `sample.json` 프롬프트와 결과 정리 |
| 847 | 입력 흐름 | 한 줄 입력 → 미리보기 → 저장 |
| 1001 / 1255 | Google 캘린더 | 미팅 생성, 30초마다 읽기 동기화 `syncGcal` |
| 1037 | 메일 브리핑 | 30초 감시, 새 스레드만 AI 분석, 중요도 규칙 `QUOTE_RE`·`URGENT_RE` |
| 1050 | 연결 관리 | `callMcp`, 상태 표시, 다시 연결 |
| 1355 | 화면 | 오늘, 할 일, 메모, 흐름(일·주·월) |
| 1437 | 아침 브리핑 | 예약 작업이 써 둔 `briefs/morning_<날짜>` 표시 |
| 1461 | 사람·회사 타임라인 | |
| 1560 | 상단 알림창 | `queueAlert` (메일, 미팅 리마인더. Slack도 같은 큐에 추가 가능) |
| 1620 | 영업 (설정에서 on/off) | 딜 보드, 견적 메일 → 딜, 후속 레이더, 다음 행동 |
| 1778 | 미팅 준비 카드 | |
| 2013 | 답장 초안 | Gmail 임시보관함에만 저장 |
| 2178 ~ | render, 이벤트, 음성, 스와이프 삭제, 부팅 | |

데이터 구조와 AI 프롬프트는 `docs/02-architecture.md`에 정리돼 있다.

## 6. 테스트

Node 18 이상과 Playwright(Chromium)가 필요하다. 저장소 루트(`shine/`의 상위 폴더)에서 실행한다.

```bash
npm i -D playwright && npx playwright install chromium
node shine/scripts/test-parser.js            # 한국어 날짜·시간대 해석
node shine/scripts/mail-test.js /tmp         # 메일 감시·중요도·알림 (17)
node shine/scripts/sales-test.js /tmp        # 영업 기능 (12)
node shine/scripts/preview.js /tmp/shine     # 기기별 스크린샷
```

이 밖에 `gcal`, `draft`, `people`, `morning`, `voice`, `reminder`, `conn`, `swipe` 테스트가 있다. 모두 `window.claude.use`를 가짜로 바꾸고 시계를 고정해서 돌린다. 실제 계정에는 접근하지 않는다.

## 7. 지켜야 할 규칙

- **메일은 절대 발송하지 않는다.** 답장은 Gmail 임시보관함 초안으로만 저장한다.
- 초안과 이메일 문장에 em dash(—)를 쓰지 않는다. 코드에서 자동으로 바꾼다.
- 디자인: 그라데이션 금지, 포인트 색 하나만 단색으로 쓴다(`design/design-system.md`).
- CSS 클래스 `.alert`는 상단 알림창 전용이다.
- 입력칸 글자는 핸드폰에서 16px 이상이어야 한다(iOS 자동 확대 방지).

## 8. 독립 앱으로 옮길 때

claude.ai 밖으로 옮기면 `window.claude.use`를 대신할 것이 필요하다. 바꿀 곳이 `Store`, `callMcp`, AI 호출 세 군데에 모여 있어서 범위는 작다.

| claude.ai 기능 | 대체 예시 |
|---|---|
| `db` | Firebase Firestore (같은 `onSnapshot` 방식이라 거의 그대로) |
| `sample` | Claude API (유료, 사용량 과금) |
| `mcp` Gmail·캘린더 | Google OAuth + Gmail API·Calendar API |
| `dictation` | Web Speech API 또는 iOS 기본 받아쓰기 |

비용, Google 권한 심사, 배포 방식 검토는 `docs/05-app-plan.md`에 있다.
