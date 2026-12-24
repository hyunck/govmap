# 공공기관 지도 프로젝트 — Claude 작업 가이드

> 새 세션에서 이어서 작업할 때 반드시 읽어야 하는 문서입니다.
> 마지막 업데이트: 2026-11-15 (세션16 — 애드센스 "가치가 별로 없는 콘텐츠" 대응 전면 개편, 맨 아래 §13 필독)

---

## ⚠️ 핵심 standing instruction

1. **"커밋해줘" = git commit + git push (GitHub까지 반영)**  
   → 별도로 "푸시해줘"라고 하지 않아도 항상 push까지 수행한다.

2. **연봉 필드는 절대 수정하지 않는다**  
   → `startingSalary`, `avgSalary`, `avgYears` 세 필드는 사용자가 ALIO 공시 기준으로 직접 수정함.  
   → 데이터 업데이트 시 이 세 필드는 기존 값 그대로 유지.

---

## 1. 프로젝트 개요

- **목적**: 공기업·공공기관 취업 준비생을 위한 지도 기반 기관 정보 앱
- **스택**: 단일 HTML SPA (`index.html`) + `data-orgs.js` (기관 데이터) + `orgs/[기관명]/index.html` (기관별 상세 페이지)
- **지도**: Kakao Maps API
- **GitHub**: `https://github.com/hyunck/govmap`
- **주요 파일**:
  - `data-orgs.js` — ORGS 배열, 모든 기관 데이터 (CRLF, ~600KB+)
  - `index.html` — 메인 지도 앱 (~4000줄)
  - `generate-org-pages.js` — 상세 페이지 일괄 생성 스크립트
  - `generate-eval-page.js` — 경영평가 랜딩페이지 생성 스크립트 (세션7 신규)
  - `orgs/[기관명]/index.html` — 기관별 상세 페이지 (generate-org-pages.js로 생성)
  - `eval/index.html` — 경영평가 결과 랜딩페이지 (세션7 신규, generate-eval-page.js로 생성)
  - `MOBILE_UI_NOTES.md` — 모바일 UI 작업 전용 노트

---

## 2. 데이터 스키마 (data-orgs.js)

```js
{
  "id": 숫자,
  "name": "기관 공식명칭",
  "shortName": "약칭 (영문)",
  "type": "공기업" | "준정부" | "기타공공기관",  // ⚠️ 준정부기관은 "준정부"로 저장 (UI 필터 매칭)
  "region": "수도권" | "경상권" | "충청권" | "경기권" 등,
  "industry": "에너지" | "SOC·건설" | "금융" | "보건·의료" | "해양·수산" 등,
  "address": "도로명 주소",
  "lat": 숫자,          // 선택. 설정 시 geocoding 생략 → org HQ 마커 위치 고정
  "lng": 숫자,          // 선택. lat와 함께 사용
  "startingSalary": 만원,   // ⚠️ 수정 금지 (사용자 직접 관리)
  "avgSalary": 만원,        // ⚠️ 수정 금지
  "avgYears": 년,           // ⚠️ 수정 금지
  "startingSalaryHistory": [{"year":2023,"val":4234}, ...],  // 선택. 연도별 초봉 이력 (만원). 알리오 공시 PDF에서 추출
  "avgSalaryHistory": [{"year":2023,"val":6524}, ...],       // 선택. 연도별 평균연봉 이력 (만원). 알리오 공시 PDF에서 추출
  "evalGrade": "S"|"A"|"B"|"C"|"D"|"E",  // 2025년도 경영실적 평가등급 (2026년 발표)
  "evalYear": 2025,                       // 평가 대상 연도 (발표 연도 아님)
  "prevEvalGrade": "A"|"B"|...,           // 2024년도 경영실적 평가등급 (2025년 발표)
  "evalType": "공기업",                   // 선택. type이 변경된 기관의 eval 페이지 표시용 override
                                          // (예: 한국방송광고진흥공사 — 현재 기타공공기관이나 평가 당시 공기업)
  "rotation": {                           // 선택. 순환근무 정보
    "type": "전국순환" | "권역순환" | "비순환",
    "note": "설명 문자열" | ["줄1", "줄2"],  // 배열로 쓰면 CRLF 인코딩 문제 방지
    "source": "출처"
  },
  "homepage": "https://...",
  "recruitUrl": "https://...",
  "description": "2~3문장 설명",
  "mainBusiness": ["사업1", ...],   // 5개 권장
  "welfare": ["복지1", ...],        // 5개 권장
  "branches": [                    // 지도 마커용 (실제 주소 geocoding)
    {"name": "지사명", "address": "도로명 주소"},
    ...
  ],
  "allBranches": [                 // 선택. 리스트 전용 그룹화 표시
    {"groupName": "그룹명", "items": [{"name": "...", "address": "..."}]},
    ...
  ],
  "ncs": ["의사소통능력", ...],     // 실제 평가 모듈
  "ncsOld": {                      // 선택. 직렬별 NCS 세분화
    "직렬명": ["모듈1", ...]
  },
  "ncsNote": "설명 문자열",          // 선택. 표준 NCS 필기시험이 없는 기관 전용 — ncs가 빈 배열([])일 때만 렌더링됨.
                                    // 예: "공간정보 관련 키워드를 통해 보고서 작성 능력 평가" (필기전형 실제 방식 서술)
  "majorSubjects": {               // 직렬별 전공과목
    "직렬명": "과목 설명"
  },
  "examSubjects": ["과목1", ...],
  "examNote": "설명 문자열"          // 선택. 전공 필기시험이 없는 기관 전용 — majorSubjects/examSubjects가 모두 없을 때만 렌더링됨.
                                    // 예: "조직적합성, 가치관, 업무태도 등을 중점적으로 면접 평가" (면접전형 평가기준 서술)
}
```

---

## 3. 핵심 기술 패턴

### branches[] vs allBranches[]

| 구분 | 용도 | 특징 |
|------|------|------|
| `branches[]` | **지도 마커** + 리스트 표시 | Kakao Maps geocoding 대상. 실제 주소 필수. |
| `allBranches[]` | **리스트 전용** 그룹화 | 그룹헤더로 묶어서 표시. 5개↑ 그룹은 기본 접힘. branches[]와 name+address 일치 시 📍 아이콘 + 지도 클릭 연동. |

⚠️ **중요(세션10에서 재확인)**: `allBranches[]`에만 있고 `branches[]`에는 없는 지사는 **지도에 마커가 전혀 찍히지 않는다** (리스트에만 보임). 지사가 많아 `allBranches[]`로 그룹화하더라도, 지도 마커가 필요하면 **동일한 항목을 `branches[]`에도 반드시 중복 기재**해야 한다. 근로복지공단(84개), 한국산업인력공단(26개 지사, 커밋 `624ab93`) 등 대형 기관은 전부 이 방식(두 배열에 동일 name으로 전량 중복)을 사용 중. "지사가 지도에 안 나온다"는 사용자 지적을 받으면 이것부터 확인할 것.

### HQ 마커 dedup 로직 (index.html ~line 2338)

```js
if (Math.abs(br.lat - org.lat) < 0.001 &&
    Math.abs(br.lng - org.lng) < 0.001 &&
    br.name.includes('본')) { return null; }
```
- branches 중 org HQ 좌표와 0.001° 이내이고 이름에 '본'이 포함된 항목 → 지도 마커 제거, 리스트에서 **(본사)** 표시
- **주의**: geocoding이 기관명으로 검색해 엉뚱한 좌표를 잡으면 dedup이 오작동할 수 있음
- **해결**: org에 `lat`/`lng` 직접 지정 + 2사옥·별관 등의 이름에서 '본' 제거

### org-level lat/lng 직접 지정

```js
"lat": 37.5645,
"lng": 126.9762,
```
→ geocoding 건너뜀, HQ 마커 위치 완전 고정.

### 단일 기관 페이지 생성 패턴

```js
// _gen_xxx.js 파일로 만들어서 실행하는 방식 권장 (인라인 -e는 한글 파싱 오류 위험)
const fs = require('fs'), path = require('path');
let src = fs.readFileSync('generate-org-pages.js','utf8');
let dataSrc = fs.readFileSync('data-orgs.js','utf8')
  .replace(/^const ORGS\s*=/, 'var ORGS =')
  .replace(/window\.ORGS\s*=/, 'var ORGS =');  // ⚠️ ^ 없이 써야 함 (파일 중간에 위치)
eval(dataSrc);
const ORGS_DIR = path.join(__dirname, 'orgs');
const cut = src.indexOf('\n// ── 페이지 생성 루프');
const helperCode = src.slice(0, cut) + `
const target = ORGS.find(o => o.name === "기관명");
const html = buildPage(target);
const dir = path.join(ORGS_DIR, target.name);
if (!fs.existsSync(dir)) fs.mkdirSync(dir, {recursive:true});
fs.writeFileSync(path.join(dir, "index.html"), html);
console.log("Generated:", target.name);`;
eval(helperCode);
// → node _gen_xxx.js && rm _gen_xxx.js
```

### 경영평가 랜딩페이지 재생성

```bash
node generate-eval-page.js
# → eval/index.html 재생성
```
- `generate-eval-page.js`가 `data-orgs.js`에서 evalGrade 있는 기관을 자동 집계
- evalGrade, prevEvalGrade, startingSalary, avgSalary, evalType 모두 반영

### rotation.note 배열 패턴 (CRLF 파일 인코딩 주의)

```json
"rotation": {
  "type": "전국순환",
  "note": ["• 줄1 내용", "• 줄2 내용"],
  "source": "출처"
}
```
- `note`를 단일 문자열에 `\n` 넣으면 CRLF 파일에서 파싱 오류 → **배열로 저장**
- 템플릿: `(Array.isArray(org.rotation.note) ? org.rotation.note : [org.rotation.note]).map(escHtml).join('<br>')`

### 연봉 히스토리 패턴 (알리오 공시 PDF 기반)

```json
"startingSalaryHistory": [
  {"year":2023,"val":4234},
  {"year":2024,"val":4289},
  {"year":2025,"val":4466},
  {"year":2026,"val":4601}
],
"avgSalaryHistory": [
  {"year":2023,"val":6524},
  {"year":2024,"val":6774},
  {"year":2025,"val":7018},
  {"year":2026,"val":7423}
]
```
- 사용자가 알리오 공시 PDF 또는 스크린샷을 제공하면 Claude가 읽고 추가
- 단위: **만원** (PDF 값이 천원 단위이면 ÷10)
- `startingSalary`/`avgSalary`/`avgYears`는 여전히 수정 금지 — 히스토리만 추가
- generate-org-pages.js의 연봉 탭에서 4개년 이력 그래프/표로 렌더링됨

### 오류 신고·정보 추가 요청 기능 (Google Forms 백그라운드 submit)

- **구현 위치**: `generate-org-pages.js` footer 직전
- **Google Forms URL**: `https://docs.google.com/forms/d/e/1FAIpQLSfMsbC-vS8JdVa9CPVwo0LXrQ1Hl2uGvwG99KI-z0pPvEfWTw/formResponse`
- **entry IDs**:
  - `entry.762690459` = 기관명 (자동 입력)
  - `entry.211514498` = 신고유형 (라디오: "오류 신고" | "정보 추가 요청" | "기타")
  - `entry.211514498_sentinel` = hidden 보조 필드 (빈 문자열)
  - `entry.1534037353` = 내용
- **submit 방식**: `fetch(URL, {method:'POST', mode:'no-cors', body: URLSearchParams})` — 사이트 이탈 없이 접수, 사용자에게는 완료 모달 표시
- **전체 344개 기관 페이지** generate-org-pages.js 재실행으로 일괄 반영됨 (세션9 완료)

### DESC_EXPANDED.md 패턴 (세션15 신규)

**파일 위치**: 프로젝트 루트 `DESC_EXPANDED.md` (커밋 `50d166d`)

description만 일괄 확장된 기관(실제 데이터 검증 없이 AI가 생성) 목록을 추적한다. 현재 **261개** (공기업 4·준정부 30·기타공공기관 227).

**Claude 자동 삭제 규칙**: 기관 데이터를 **전면 업데이트(주소·지사·NCS 등)** 완료 시, 반드시 이 파일에서 해당 기관명 행을 삭제하고 헤더의 총 개수도 갱신한다. 삭제는 data-orgs.js·orgs/ 커밋에 함께 포함.

**description patch guard 주의**: `},` 체크는 `startingSalaryHistory`/`avgSalaryHistory` 배열 아이템에 의해 오판됨 → **`/"id"\s*:\s*\d/.test(between)` 사용**

### evalType 오버라이드 패턴

기관의 `type`이 바뀌었지만 경영평가 시점에는 다른 분류였을 때:
```json
"type": "기타공공기관",
"evalType": "공기업"
```
- `generate-eval-page.js`에서 `(o.evalType || o.type) === '공기업'`으로 그룹핑
- 적용 사례: 한국방송광고진흥공사 (현재 기타공공기관, 평가 당시 공기업)

### ncsNote/examNote 패턴 (NCS·전공필기 없는 기관, 세션10 신규)

일부 기관은 표준 NCS 객관식 필기시험이나 전공 필기시험 없이 서류·면접(보고서 작성, 조직적합성 평가 등)으로만 채용한다. 이 경우 `ncs`/`examSubjects`를 빈 배열로 두면 카드 자체가 사라지는데, 실제 평가방식을 알려주려면:

```json
"ncs": [],
"ncsNote": "공간정보 관련 키워드를 통해 보고서 작성 능력 평가",
"examNote": "조직적합성, 가치관, 업무태도 등을 중점적으로 면접 평가"
```

- `ncsNote`: `ncs`가 빈 배열일 때만 렌더링됨. 상세페이지 카드 제목이 "NCS 직업기초능력 시험과목" 대신 **"필기전형"**으로 바뀜
- `examNote`: `majorSubjects`/`examSubjects`가 모두 없을 때만 렌더링됨. 카드 제목이 "전공 시험과목" 대신 **"면접전형 평가방식"**으로 바뀜
- `generate-org-pages.js`(상세페이지)와 `index.html`의 `renderTabExam()`(지도 팝업 시험과목 탭) 양쪽에 모두 반영해야 함
- 적용 사례: 공간정보산업진흥원 — NCS 필기 없이 "보고서 작성 능력 평가", 전공 필기 없이 "면접 중심 평가"

### 좌표 누락 기관 확인 콘솔 코드

**공기업 탭** (localStorage 키: `org_geocode_v1_places`, 배열: `ORGS`):
```js
const orgCache = JSON.parse(localStorage.getItem('org_geocode_v1_places') || '{}');
const missing = [];
ORGS.forEach(org => {
    if (!org.lat || !org.lng) {
        const key = `${org.id}_hq_${org.name}`;
        if (!orgCache[key] && !window.COORDS_CACHE[key]) {
            missing.push({ type: 'HQ', 기관: org.name, 주소: org.address });
        }
    }
    (org.branches || []).forEach((br, idx) => {
        if (!br.lat || !br.lng) {
            const key = `${org.id}_br${idx}_${br.name}`;
            if (!orgCache[key] && !window.COORDS_CACHE[key]) {
                missing.push({ type: '지사', 기관: org.name, 지사명: br.name, 주소: br.address });
            }
        }
    });
});
console.table(missing);
missing.length;
```

**정부기관 탭** (localStorage 키: `gov_geocode_v14_places`, 배열: `GOVS`):
```js
const govCache = JSON.parse(localStorage.getItem('gov_geocode_v14_places') || '{}');
const missing = [];
GOVS.forEach(gov => {
    if (!gov.lat || !gov.lng) {
        const key = `${gov.id}_hq_${gov.name}`;
        if (!govCache[key] && !window.COORDS_CACHE[key]) {
            missing.push({ type: 'HQ', 기관: gov.name, 주소: gov.address });
        }
    }
    (gov.branches || []).forEach((br, idx) => {
        if (!br.lat || !br.lng) {
            const key = `${gov.id}_br${idx}_${br.name}`;
            if (!govCache[key] && !window.COORDS_CACHE[key]) {
                missing.push({ type: '지사', 기관: gov.name, 지사명: br.name, 주소: br.address });
            }
        }
    });
});
console.table(missing);
missing.length;
```

### nav-bar 구조 (세션14에서 전면 개편)

**데스크탑**: 기존 좌측 세로 아이콘바 → 상단 가로 텍스트 메뉴바로 전환.

```css
/* app-container: 3열 1행 → 2열 2행 */
.app-container {
    grid-template-columns: var(--sidebar-width) 1fr;
    grid-template-rows: 60px 1fr;
}
/* nav-bar: 전체 폭 상단 60px 행 */
.nav-bar {
    grid-column: 1 / -1;
    grid-row: 1;
    height: 60px;
    z-index: 200;
}
/* .nav-logo: <a href="/"> 태그로 메인페이지 링크 */
/* .nav-item:first-of-type { margin-left: auto; } → 메뉴 3개 우측 정렬 */
```

**모바일**: `@media (max-width: 768px)`에서 완전히 독립적으로 정의된 하단 탭바 (베이스 스타일 상속 없음):
- `position: fixed; bottom: 0; z-index: 1000;` (인사이트 오버레이 900보다 위)
- `--mobile-navbar-reserve` CSS 변수로 사이드바·상세패널의 bottom 여백 동적 제어

⚠️ **데스크탑 nav-bar 스타일을 수정할 때 모바일 `@media` 블록이 완전히 override하는지 반드시 확인.** 이전 세션에서 데스크탑 스타일이 모바일까지 영향을 준 버그가 있었음 — 모바일은 완전 자체정의 블록이므로 서로 독립적으로 유지해야 함.

### 인사이트 탭 (세션14 신규)

`<div class="insight-overlay" id="insightOverlay">` 구조:
- **기관 상세 정보 / 공시 정보 / 블로그** 3개 서브탭 (`.insight-topbar` 안의 `.insight-tab`)
- **기관 상세 정보 탭**: `renderInsightOrgList()`로 공기업(30) 목록 렌더링
- `.insight-content-inner { max-width: 1080px; margin: 0 auto; }` — 컨텐츠 가운데 정렬
- JS: `switchInsightTab()`, `navType === 'insight'`일 때 `appContainerEl.classList.add('insight-active')`
- `.app-container.insight-active .sidebar, .map-area { display: none; }` (nav-bar는 항상 표시)

**모바일 인사이트 오버레이** (`@media (max-width: 768px)` 내):
```css
.insight-overlay {
    z-index: 900;
    top: 0;       /* 모바일 상단 nav-bar 없으므로 60px 여백 불필요 */
    bottom: calc(58px + env(safe-area-inset-bottom)); /* 하단 탭바 가리지 않게 */
}
```
→ 이 설정 덕분에 인사이트 탭 진입 시 하단 탭바가 계속 보임 (세션14에서 수정, 커밋 `459ce451`)

### Kakao AdFit 광고 (세션14 신규, generate-org-pages.js)

- **`KAKAO_ADS_ENABLED`** 플래그 (`generate-org-pages.js` 상단): 현재 `true` (승인 완료)
- **4개 단위**: 모바일 320×100 × 2개 / 데스크탑 728×90 × 2개 (800px breakpoint 기준)
- **게재 위치**: 연봉 카드 하단 / 지사 카드 하단 각 1쌍
- **CSS 클래스**: `.ad-mobile-unit { display: block; }` / `.ad-desktop-unit { display: none; }` (800px 미만), 반대로 800px 이상
- 구글 애드센스 슬롯(`ADS_ENABLED=false`)과 별개 — 승인 전이라 여전히 숨김 상태
- Kakao AdFit script: `//t1.kakaocdn.net/kas/static/ba.min.js`

### 모바일 하드웨어 뒤로가기 버튼 네비게이션 (세션14 신규)

History API 기반으로 구현. 주요 함수:
- `pushMobileBackLayer(type)` — `history.pushState({layer: type}, '')`로 레이어 스택에 추가
- `popMobileBackLayers()` — popstate 이벤트 시 스택 최상단 레이어 닫기
- `resetMobileBackStack()` — 탭 전환 시 스택 초기화
- `suppressPopstateCount` — JS로 `history.back()` 호출 시 이벤트 이중 처리 방지
- `window.addEventListener('popstate', ...)` — 레이어 스택 기반으로 닫기/이동 처리

**동작 흐름**:
1. 상세패널 열림 → `pushMobileBackLayer('detailOpen')`
2. 뒤로가기 → 상세패널 닫기 + `pushMobileBackLayer('listExpanded')` (다음 뒤로가기를 위해 즉시 재등록)
3. 다시 뒤로가기 → 리스트 접기 (바텀시트 내림)
4. 다시 뒤로가기 → 사이트 이탈 (스택 비어있으면 `history.back()` 그대로)

### 안내 문구 (전체 기관 공통)

```
⚠️ 국가중요시설 및 기관 사정으로 지도에 표시되지 않거나 불명확하게 표시되는 사업장·지사가 있을 수 있어요.
```
→ `generate-org-pages.js` line ~113, ~357 / `index.html` line ~2615, ~2685 / 모든 `orgs/*/index.html`에 반영됨

---

## 4. 데이터 전면 업데이트 완료 기관 (누적)

### 세션 1~2 (초기)

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| 한전원자력연료 | KNFC | `4055405` | 주소 정정(대덕대로989번길 242), TSA/NSA Plant 추가 |
| 한국수산자원공단 | FIRA | `54199f7` | 주소 정정(일광읍), 9개 지사·센터, 5개 권역 그룹화 |
| 한국보건의료정보원 | KHIS | `10fd2f8` | 주소 정정(세종대로 39), lat/lng 추가, dedup 버그 수정 |
| 한국마사회 | KRA | `d3edc23` | 경마공원3+장외발매소25+목장2 = 30개 지사, 5그룹 |
| 한국조폐공사 | KOMSCO | `c66cf3f` | 주소 정정(테크노10로 7), 제지본부 추가, 4개 지사 |
| 한국토지주택공사 | LH | `08bfece` | 지역본부16+사업본부18 = 34개 지사, 7권역 그룹 |
| 한국석유공사 | KNOC | `6f305e5` | 주소 정정(종가로 305), 9개 비축기지, 3그룹 |
| 한국수력원자력 | KHNP | `b50c706` | allBranches 4그룹 추가 (원자력/양수발전소 등) |
| 인천국제공항공사 | IIAC | `9c38e8a` | 마커 중복 버그 수정, lat/lng 직접 지정 |
| 한국공항공사 | KAC | `0f85bdf` | 17개 공항, NCS 5개, examSubjects 10개 |

### 세션 3 (준정부 1차)

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| 한전KPS | KPS | `1fc1cc4`+`9a23e07` | branches 25개, allBranches 5그룹, 양수·화력 주소 검증 |
| 한전KDN | KDN | `ea69bc9` | 주소 정정(빛가람로 661), branches 25개, allBranches 6그룹 |
| 주택도시보증공사 | HUG | `5a4f8b0`+`09b8c61` | branches 21개, allBranches 6그룹, 관리센터 4개 마커 추가 |
| 한국전력기술 | KEPCO E&C | `e0981fa` | 원자로설계개발본부 추가, 용인사무소 삭제 |
| 한국가스기술공사 | KOGAS-Tech | `2e67728` | 주소 정정(대덕대로 1227), homepage 정정, branches 14개 |
| 해양환경공단 | KOEM | `eacd649` | branches 13개, allBranches 4그룹 |

### 세션 4 (준정부 2차)

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| 국민연금공단 | NPS | `d349734` | branches 4→97개 (7개 지역본부+90개 지사), allBranches 9그룹 |
| 공무원연금공단 | GEPS | `4568ef6` | 본사 주소 정정(서호중앙로 63), 지부 7개, allBranches 6그룹 |
| 서울올림픽기념국민체육진흥공단 | KSPO | `551234a` | branches 3→18개, allBranches 5그룹, 경륜지사 전체 추가 |
| 한국무역보험공사 | K-SURE | `cbb73df` | branches 3→18개, allBranches 5그룹, 부산·대구 주소 정정 |
| 신용보증기금 | KODIT | `b84e4c6` | branches 4→86개, allBranches 10그룹, 영업본부 8개+전국 영업점 |
| 예금보험공사 | KDIC | `70bff64` | 국내 지사 없음 확인, NCS 3개로 정정, 직렬별 전공범위 상세화 |

### 세션 5 (준정부 3차 + coords-cache 업데이트)

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| (전체) | — | `65c3999` | coords-cache.js 전체 좌표 2336개 업데이트, const→window 버그 수정 |
| 한국자산관리공사 | KAMCO | `144e3f6`+fixes | 부산 본사, 전국 40개 지사, allBranches 7그룹 |
| 한국주택금융공사 | HF | `7319441` | 부산 본사, 전국 지사 업데이트 |
| 한국전력거래소 | KPX | `5f02139` | 중앙급전소 포함 branches 업데이트 |

### 세션 6 (준정부 4차 + 외부기관)

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| 한국소비자원 | KCA | `85fdec8` | 본사(음성), 지원 8개, allBranches 2그룹, NCS 4모듈, 논술시험 |
| 한국연구재단 | NRF | `74f2380` | 대전·세종 2개 청사, allBranches 2그룹, NCS 7모듈, 전공시험 없음 |
| 한국사회보장정보원 | SSiS | `eb1946b` | 주소 정정(광진구 능동로 400), branches 1→4, allBranches 2그룹 |
| 대한무역투자진흥공사 | KOTRA | `ea57e01`+`30708ac`+`76a8511` | 지방지원본부 명칭 정정, branches 4→17, allBranches 2그룹 |
| 한국은행 | BOK | `86b1889` | branches 5→17, allBranches 5그룹, NCS 없음·논술/전공 시험구조 |
| 금융감독원 | FSS | `d81db40` | branches 4→12, allBranches 2그룹, NCS 1차+전공주관식 2차 |
| 근로복지공단 | COMWEL | `511abf5`+`4991720` | branches 18→84개, allBranches 11그룹, 서울·강원 본부 주소 정정 |

### 세션 7 (경영평가·순환근무·KOBACO)

| 기관/작업 | 커밋 | 주요 변경 |
|-----------|------|-----------|
| 한국가스공사(KOGAS) | — | rotation 순환근무 필드 추가 (전국순환) |
| 한국전력공사(KEPCO) | `d7a8e19` | rotation 2트랙 분리: 전국권(전국순환) + 지역전문사원(권역순환), 신설규정(2026.6.5) 포함 |
| 경영평가 등급 전체 | — | evalGrade + evalYear(2025) → 88개 기관 일괄 적용 (공기업31+준정부57) |
| 전년도 경영평가 | — | prevEvalGrade → 86개 기관 적용 (2024년도 실적, 2025년 발표) |
| eval 랜딩페이지 | `5d9f236`~`a821497` | `/eval/` 신규 생성, 등급별 목록+초봉·평균연봉+전년비교 |
| 한국방송광고진흥공사 | `79e3979`+`cedf66b` | 주소 정정(중구 세종대로 124), branches 2→9개, evalType 공기업 override |

### 전체 기관 일괄 수정

| 변경 | 커밋 |
|------|------|
| 지사 안내 문구: "국가보안시설" → "국가중요시설 및 기관 사정으로... 불명확하게 표시되는" (346개 파일) | `268a8f7` |
| evalYear 2026→2025 정정 + 개별 페이지 표시 "2025년도 실적 (2026년 발표)" (88개) | `9305e92` |

### 세션 9 (시험과목 정정·오류신고 기능·기타공공기관 업데이트·연봉 히스토리)

| 기관/작업 | 커밋 | 주요 변경 |
|-----------|------|-----------|
| 농업정책보험금융원 (APFS) | — | NCS 4개 정정(자원관리능력 포함), 전공없음 안내, 연봉 히스토리 4개년(23~26) 추가 |
| 한전KDN | `5973200` | 26년 채용공고 기준: NCS 10개 전 직렬 공통, 직렬별 전공 8개, 코딩테스트 추가, ncsOld 제거 |
| 한전KPS | `a37153c` | 26년 채용공고 기준: G4/G3/G2 등급별 전공 세분화(10개 항목), 중기실기 추가, ncsOld 제거 |
| 오류신고 기능 (전체) | `3a867d6` | generate-org-pages.js에 Google Forms 백그라운드 submit 모달 추가, 344개 기관 일괄 재생성 |
| 국방기술품질원 (DTaQ) | `fb20e05` | 주소 정정, branches 2→8개, NCS 5개, 전공없음 |
| 한국보건복지인재원 (KOHI) | `bb5d94c` | 주소 정정(오송생명2로 187), branches 2→8개, NCS 5개, 전공논술 |
| 국방과학연구소 (ADD) | — | 주소 정정(북유성대로488번길 160), branches 1→8개, ncs:[], 전공없음, 연봉 히스토리 4개년(23~26) |

### 세션 8 (기타공공기관 전면 업데이트 + 한전KPS·한국농어촌공사 지사 확장)

| 기관/작업 | 커밋 | 주요 변경 |
|-----------|------|-----------|
| 한국농어촌공사 (KRC) | `96fb3e5`+`b1c2941` | branches 21→116개 (본사+115 지사·시설), allBranches 12그룹, 본사 📍 추가 |
| 국가유산진흥원 | `f8af68b`+`37f217c` | 주소·homepage·recrutiUrl 정정, mainBusiness/welfare 전면 개편, branches 1→7개, NCS 4개 정정 (자원관리능력), examSubjects 3개 추가 (한국사·관련법령·문화예술상식) |
| 한전KPS (KPS) | `1e19c2e` | branches 25→97개, allBranches 5→11그룹: 화력30·원자력15·양수7·전력지사6권역45·집단에너지14 전수 수집. 보령·삼천포·양양·예천 주소 정정 |

### 세션10 (SEO·애드센스·기타공공기관+준정부 혼합 업데이트+배포 인프라 정비)

**사이트 운영/수익화 작업:**

| 작업 | 커밋 | 주요 변경 |
|------|------|-----------|
| GA 이벤트 계측 4종 | `28526d9` | recruit_click·homepage_click·map_click·report_submit — 344개 기관 페이지 일괄 반영 |
| 타이틀 SEO 개선 | `073c7ca` | 전체 페이지 타이틀에 초봉 수치 삽입, "근무지" 키워드 반영 (서치어드바이저 분석 기반) |
| 구글 애드센스 신청 | `7c30b51`+`d046a72`+`2412df7` | 인증 스크립트·메타태그·ads.txt 전체 페이지 삽입 (`ca-pub-4864032615853020`) |
| 개인정보처리방침 페이지 | `2a7c63d` | `/privacy/` 신설, 전체 페이지 footer에 링크+문의 이메일 추가 |
| ncsNote/examNote 필드 신설 | `2bf14e4` | NCS·전공필기 없는 기관용 (§3 참고) |
| 배포 워크플로우 자체 구축 | `e718e2d`+`3204148`+`48dc0fd` | GitHub 자동관리 Jekyll 배포 → 자체 GitHub Actions 워크플로우로 전환. 상세는 **§11 배포 트러블슈팅** 참고 |

**기관 데이터 업데이트 (연봉 3필드 제외):**

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| 공간정보산업진흥원 | Spacen | `bc0527f` | 본사 이전 확인(성남 분당→안양 동안구), 단일조직(지사없음) 확인, ncsNote/examNote 최초 적용 |
| 한국에너지공단 | KEA | `416e6c5` | branches 3→13개(본사+12개 지역본부), ncs 6개 전면교체, majorSubjects 11개 세부직무로 세분화, 서울·부산 구주소 정정 |
| 한국상하수도협회 | KWWA | `192cd62`+`16546fd`+`11c9dd5` | **본사 주소 오류 발견**(송파구→영등포구 대림로244, 완전히 다른 지역), 단일조직 확인, 연봉 히스토리 4개년, 2026년 실제 채용공고로 NCS 5개·majorSubjects 재정정 |
| 코레일유통 | Korail Retail | `11b7488`+`c2830da` | **본사 주소 오류**(용산구→영등포구 국회대로612), branches 2→14개(9개본부+4개지사), description 기관유형 오류 정정(준정부→기타공공기관), 연봉 히스토리 4개년, 실제 공고 기준 전공과목 정밀화 |
| 한국산업인력공단 | HRDK | `5b8d901`+`624ab93` | branches 3→33개(본사+6개지역본부+26개지사, allBranches 6그룹), ncs 6개 전면교체, majorSubjects 4개 실제 모집분야로 교체, **지사 지도마커 누락 버그 수정**(allBranches만으론 마커 안 뜸) |
| 한국산업기술기획평가원 | KEIT | `e3d5203`+`8c7b83e` | **서울사무소 주소가 실은 다른 기관(KIAT) 주소였던 오류 발견 및 정정**, branches 2→4개, description 기관유형 오류 정정(기타공공기관→준정부), NCS·전공과목 실제 채용공고 원문 대조로 정밀 재확정, **coords-cache.js 본사 좌표 캐시 오류 수정**(§11 참고) |

**리서치 방법 관련 교훈**: Agent로 조사를 맡겼을 때, 에이전트가 스스로 하위 서브에이전트에 위임만 하고 "진행 중"이라며 결과 없이 끝내는 경우가 있었다(한국산업기술기획평가원 조사 시 발생). 이 경우 SendMessage로 같은 에이전트에 "직접 조사해라, 위임 금지"를 명시해 재요청하거나, 아예 새 Agent를 그 지시와 함께 다시 띄우는 게 빠르다. 또한 조사 결과가 여러 서브에이전트에서 나뉘어 도착할 수 있으니 취합 후 교차검증할 것 — 실제로 이번 세션에서 주소·기관유형·NCS를 각각 다른 에이전트가 조사해 서로 보완/검증되었다.

### 세션11 (국립공원공단 전면 업데이트)

| 기관 | shortName | 커밋 | 주요 변경 |
|------|-----------|------|-----------|
| 국립공원공단 | KNPS | `9fc7313` | **본사 주소 오류 발견 및 정정**(단구로 76 → 혁신로 22, 산하 국립공원연구원 주소와 혼동돼 있었음 — KEIT와 동일 패턴), **한라산국립공원사무소를 branches에서 제거**(한라산은 국립공원공단이 아닌 제주특별자치도가 직접 관리하는 유일한 국립공원), branches 4→35개(전국 23개 국립공원 사무소·분소 전량 + 국립공원연구원·야생생물보전원 3개 센터·해양생태보전원), allBranches 5그룹(동부/서부/중부/북부지역본부+산하연구기관) 신설, 2025년 실제 채용공고 기준 직렬 세분화(재난안전·자원조사 생물/해양 분리 등) 반영, coords-cache.js 잘못된 본사 좌표 캐시 삭제 |

**교훈**: 채용공고 첨부파일(PDF, 예: "필기전형 시험 과목.pdf")은 WebFetch/WebSearch로 직접 열람 불가능한 경우가 많다 — ALIO·나라일터·잡플랫폼 상세페이지에 첨부파일 "목록"은 나오지만 내용은 안 나옴. 이럴 땐 채용공고 본문에 명시된 "모집분야 목록"만으로 majorSubjects/examSubjects의 직렬 구분을 갱신하고, NCS 모듈 자체는 확정 근거 없이 바꾸지 않는 것이 안전하다(무리하게 추정해서 덮어쓰지 말 것). 또한 "한라산"처럼 특정 국립공원이 공단 관할이 아닌 경우가 있으므로, 기존 branches에 있던 항목이라도 관할권 자체를 재검증해야 한다.

### 세션13 (모바일 지도 확대 토글 버그 수정 + 기관 데이터 8건: KIC·KISED·KOBC·WISET·KTO 좌표·TIPA·KEIS·HIRA)

**모바일 UI**: 세션12에서 예고된 "모바일 환경 UX 개선"을 이어감. 지도 확대(⤢) 토글 버튼 도입 후 발견된 버그 2건 수정 — 상세는 커밋 메시지 참고:
- `754ca820` 확대 모드에서 하단바(58px)가 사라졌는데도 사이드바/설명창의 `bottom`이 하드코딩값(58px)에 고정돼 그 자리가 빈 채로 남던 버그 — `--mobile-navbar-reserve` CSS 변수 도입으로 해결
- `8aa8e04a` 확대 모드에서 설명창을 X버튼으로 닫아도 잔상이 남던 버그 — `closeDetailPanel()`이 `setSheetState`가 남긴 인라인 `top`을 안 지워서 발생. 평소엔 하단바에 가려 안 보이다가 확대 모드에서 하단바가 사라지며 드러남

**한국투자공사(KIC)**: `50f1fd13` — 본사 주소 오류 정정(청계천로 100 → 퇴계로 100, 스테이트타워 남산), branches 1→7개(본사+해외사무소 6곳: 뉴욕·런던·싱가포르·도쿄·샌프란시스코·뭄바이), 신입도 K-Milestone Program으로 해외파견 가능함을 확인해 rotation 필드 신설, 시험과목이 표준 NCS가 아니라 모집분야별 전공지식평가(재무관리/통계학/경영학/전산학)임을 2025년도 채용공고 원문으로 확인해 majorSubjects·examSubjects 전면 교체(BOK와 동일하게 ncs 필드 자체를 두지 않는 패턴 적용), recruitUrl을 ALIO에서 KIC 자체 채용페이지로 교체. 이후 사용자 요청으로 해외사무소를 `branches[]`에서 빼 `allBranches[]`(본사/해외사무소 2그룹)로만 옮겨 지도 마커·클릭 대상에서 제외(`845a33b7`), 해외사무소 6곳의 실주소도 반영(`6b006049`) — **이 패턴(해외사무소 등 마커 불필요한 지사는 allBranches에만 두고 branches에서 제외)은 향후 다른 기관에도 재사용 가능**.

**창업진흥원(KISED)**: `37557668` — 본사 주소는 기존 데이터가 이미 정확함을 확인(정정 불필요). branches 1→3개(세종 본원+대전사무소·서울사무소, 둘 다 TIPS타운) — 2026년 채용공고에 "세종/대전/서울 순환근무 할 수 있음"이 명시돼 있어 신입도 실제 발령 가능한 근무지임을 확인, 주소는 KISED 자체 페이지에 없어 TIPS 프로그램 자료 기준으로 별도 WebSearch 교차검증 후 반영. rotation(권역순환) 필드 신설. 기존 majorSubjects/examSubjects(경영학·경제학)는 근거를 못 찾아 삭제하고 실제로는 NCS 5개 모듈(의사소통·수리·문제해결·자원관리·정보능력)만 있고 전공 필기 자체가 없음을 확인해 ncs 확장 + examNote로 교체. welfare는 독립 검증 실패로 추측 기재하지 않고 기존 값 유지.

**교훈**: 조사 에이전트가 "확인 안됨"을 솔직히 보고한 항목(이번엔 welfare)은 추측으로 채우지 말고 기존 값을 유지하거나 비워두는 게 맞다 — 없는 근거를 지어내는 것보다 정직한 공백이 낫다. 또한 지사 주소가 기관 자체 "오시는길" 페이지에 없고 관련 프로그램(TIPS 등) 자료에서만 나올 경우, 반드시 최소 2개 이상 독립 출처로 교차검증할 것(이번엔 WebSearch 재검증으로 대전·서울 TIPS타운 주소 확인). 이후 사용자가 알리오 공시 PDF(창업진흥원_직원+평균보수.pdf)를 제공해 연봉 히스토리 4개년(2023~2026)을 추가(`217d42d3`) — 신입사원초임 "합계"·정규직(일반정규직) "1인당 평균 보수액" 행을 천원→만원(÷10, 절사)으로 환산했고, 2025·2026년 절사값이 기존 startingSalary(4682)·avgSalary(7291)와 정확히 일치해 추출 방식을 교차검증함.

**한국해양진흥공사(KOBC)**: `579cee85` — 본사 주소 오류 정정("부산 중구 중앙대로 39" → "부산광역시 해운대구 마린시티2로 38, 해운대아이파크") — 공식 사이트 오시는길 페이지 2회 조회+사람인 교차검증. branches 1→2개(본사+서울사무소, 은행로 11 일신빌딩) — 채용공고에 "일반전형 서울사무소" 모집분야가 별도 존재해 신입 배치 근무지로 확인. 런던지사·싱가포르지사는 조직상 존재는 확인되나 정확한 주소·신입 배치 여부를 공식 사이트+WebSearch 재검증까지 거쳐도 확인 못 해 `allBranches`에 "(해외)" placeholder로만 추가(KIC와 동일한 mappable 제외 패턴, §4 KIC 세션13 참고). 이후 사용자가 2026년 공식 채용공고 PDF(붙임1.채용공고.pdf, 2026.3.5 공고)를 제공해 시험과목을 원문 기준으로 재정정(`3b243c7d`) — 처음엔 2차 출처(합격후기·블라인드 커뮤니티)로 추정 기재했던 NCS("문제해결·정보·수리능력")가 부정확했음이 드러남, 실제로는 의사소통·조직이해·수리·자원관리·문제해결 5개(직업기초능력평가 30%)+직무수행능력평가 A(40%: 민법·상법·경영학원론·회계학·재무관리)+B(30%: 금융·경영·경제·시사상식) 구조. **교훈**: 채용 사이트 접수 페이지·합격후기 등 2차 출처로 추정한 시험과목은, 사용자가 원문 공고 PDF를 제공하면 반드시 그걸로 재검증·정정할 것 — 2차 출처는 종종 다른 연도·다른 직렬 정보와 섞여 있어 부정확할 수 있음. 이후 사용자가 알리오 공시 PDF(수정공시 포함)를 제공해 연봉 히스토리 4개년(2023~2026)을 추가(`1ef69af0`) — 2025·2026년 1인당 평균 보수액이 2026.6.11 수정공시로 소폭 상향됐으나(87,406/85,885천원), 기존 avgSalary(8738)는 수정 전 원 공시값(87,381천원)과 정확히 일치해 그래프 끝점 일관성을 위해 **수정 전 값**을 기준으로 반영 — ALIO 공시 PDF에 수정 이력이 있으면 항상 어느 버전이 사용자가 이미 입력한 headline 값과 일치하는지 먼저 확인하고 그 버전으로 히스토리를 통일할 것.

**한국여성과학기술인육성재단(WISET)**: `4d33d896` — 본사 주소 오류 정정("서울 마포구 월드컵북로 400" → "서울특별시 강남구 테헤란로7길 22, 한국과학기술회관 2관 6층") — 공식 사이트 오시는길+ALIO플러스 두 독립 출처 일치로 확인. 지역본부·지사 없음(본사 단일 조직)을 확인 — "지역 여성인재 양성" 사업은 WISET 소속 지사가 아니라 위탁대학(충남대·제주대·계명대·부경대) 권역사업단으로 운영되는 것이어서 신입 배치 대상 branches에 포함하지 않음. 조사 당시엔 시험과목을 수정하지 않고 기존 값 유지했는데(WISET 채용 사이트(incruit)가 JS 렌더링 구조라 동일 URL을 WebFetch로 3회 재조회했을 때마다 NCS 모듈명이 서로 다르게 나오는 신뢰불가 신호를 확인했기 때문), 이후 사용자가 실제 채용공고 원문 3건(2025년도 4차 정규직, 2026년도 2차 행정직·공무직, 2026년도 3차 행정직)을 이미지·텍스트로 직접 제공해 `8af046b8`에서 정확히 정정 — 필기전형이 표준 NCS 모듈이 아니라 4개 모듈(의사소통·문제해결·조직이해·정보능력)만 실시하며 별도 전공 필기시험 자체가 없는 구조임을 확인, 기존 majorSubjects/examSubjects(근거 없는 추정값이었음)를 examNote로 교체.

**교훈**: 채용 사이트가 JS로 콘텐츠를 렌더링하는 구조일 경우, WebFetch가 실제 페이지 내용 대신 매번 다른(사실상 환각에 가까운) 텍스트를 반환할 수 있다 — 동일 URL을 2~3회 재조회해서 답이 매번 바뀌면 그 자체가 "신뢰 불가" 신호이므로, 그 정보로 데이터를 덮어쓰지 말고 기존 값을 유지할 것. 다만 이런 경우도 사용자가 원문 공고(이미지·PDF·텍스트)를 직접 제공하면 최우선 근거로 즉시 반영할 것 — 2차 출처 신뢰불가 문제와 원문 확보는 별개이며, 원문이 생기면 곧바로 정정해야 함.

**한국관광공사(KTO)**: 사용자가 해외지사 좌표를 하나씩 직접 제공(`94ef702e` 후쿠오카, `be25010d` 오사카, `22662ef6` 베이징·선양, `1eec0cf6` 블라디보스토크) — 30개 해외지사 중 좌표가 확보된 곳만 개별적으로 `branches[]`에 lat/lng 직접 지정으로 추가해 지도 마커·클릭(📍) 대상으로 승격시키고, 나머지는 `allBranches[]`에만 남겨 목록 전용(비마커) 유지. **패턴**: branches[]와 allBranches[] 양쪽의 name+address를 정확히 일치시켜야 isMapped 매칭이 유지됨 — 주소 텍스트를 나중에 갱신할 땐(`b5603006`, 30개 해외지사 실주소 전면 반영) 이미 좌표가 붙은 지사(후쿠오카)의 branches[]/allBranches[] 주소도 함께 동기화해야 마커 연결이 깨지지 않음.

**중소기업기술정보진흥원(TIPA)**: `505ab01f` — 본사 주소 오류 정정("서울 강남구 논현로 432"(구 소재지) → "세종특별자치시 집현중앙로 79") — 2021년 5월 세종 이전 사실이 기존 데이터에 반영 안 돼 있었음, region도 수도권→충청권으로 동시 정정(주소만 바꾸고 region을 놓치기 쉬우니 항상 함께 확인할 것). branches는 본원 단일 유지, allBranches에 부설기관(스마트제조혁신추진단, 본원과 동일건물)과 수도권 부속실 3곳을 추가 — 채용공고에 "본원 및 부설기관 순환근무"가 명시돼 있어 rotation 필드로 반영했지만, 수도권 부속실 3곳은 신입 배치 근거를 못 찾아 목록 전용(비마커)으로만 추가. NCS가 직렬(일반직 4급 8영역 vs 연구지원직 7영역, 자원관리능력 유무 차이)별로 다름을 확인해 ncsOld로 세분화. 이후 사용자가 "지도에 추가 안된 얘들도 표시되게 해줘"라고 요청해(`32e0c402`) 신입 배치 불확실성과 무관하게 4곳 전부 branches[]로 승격, 알리오 공시 PDF로 연봉 히스토리 4개년도 추가(`e2e95837`).

**한국고용정보원(KEIS)**: `c1f4879a` — 본원 주소는 기존 데이터가 정확함을 재확인. branches의 기존 "서울청사"(은행로 30) 항목이 근거 없는 오기재였음을 확인해 제거 — 공식 오시는길 페이지·ALIOPLUS 사업장 목록·복수 채용공고 모두 서울 사업장을 언급하지 않아 다수 독립 출처로 부재 확인(WebSearch 한 건이 "문래동 서울청사"를 언급했으나 재검색 2회로 재현 안 돼 신뢰불가로 판단, 다른 기관과 혼동된 것으로 추정). 대신 실제 확인된 국가고용정보화개발센터·지역일자리지원센터(오송) 2곳을 공식 하위 페이지에서 직접 주소 인용해 추가. 시험과목은 첨부파일이 zip/이미지라 원문 확인 실패로 기존 값 유지.

**교훈**: "○○청사가 존재한다"는 WebSearch 요약 한 줄만으로 판단하지 말 것 — 검색 요약은 여러 기관이 섞인 결과를 뭉뚱그려 잘못 합성할 수 있다(이번엔 한국고용노동교육원·서울고용센터 등 유사 명칭 기관과 혼동 가능성). 존재를 주장하는 단서가 나오면 같은 질의를 다른 표현으로 2회 이상 재검색해 재현되는지 확인하고, 안 되면 공식 사이트의 명시적 목록(오시는길 탭, 조직도, ALIOPLUS 사업장 정보)을 최종 근거로 삼을 것. 또한 이번 세션에서 general-purpose 리서치 에이전트가 "조사해줘"라는 지시만 받고도 자체적으로 data-orgs.js를 수정하고 페이지까지 재생성한 사례가 있었음 — 결과물은 검증 결과 정확했지만, 순수 조사만 원할 땐 프롬프트에 "파일 수정 금지, 조사 결과만 보고"를 명시하는 게 안전함.

**건강보험심사평가원(HIRA)**: `6172515a` — branches의 기존 "서울지원"(효령로 267)·"부산지원"(센텀동로 99) 주소가 완전히 틀려있었음(서울은 2019년 송파구로 이미 이전). 본원+지역본부 12개(서울·부산·대구경북·전남광주·대전충청·경기남부·울산경남·경기북부·전북·인천·강원·제주) = 총 13개소로 전면 교체, allBranches도 5개 권역 그룹으로 정리.

**교훈 (중요, 재사용 가능)**: hira.or.kr의 "본부약도·층별안내도" 페이지처럼 **탭 클릭으로 하위 콘텐츠가 바뀌는 SPA形 페이지는 WebFetch로 조회하면 매번 다른(혹은 항상 기본 탭인) 내용을 반환하는 신뢰불가 현상이 발생**한다 — 이번엔 "강원본부" 주소를 물었는데 WebFetch가 실제로는 서울본부·부산본부·심지어 본원 주소를 뒤섞어 반환했다. 이런 사이트는 **Claude Browser 도구로 실제 페이지에 들어가 read_page로 tab 링크들의 ref를 찾고 하나씩 computer 클릭 → get_page_text로 확인**하는 방식이 유일하게 신뢰할 수 있는 방법. 서브에이전트가 WebFetch만으로 보고한 지역본부 12곳 주소도 이 방식으로 4곳을 직접 클릭 재검증해 전부 일치함을 확인한 뒤에야 반영했음 — 서브에이전트 보고를 그대로 믿지 않고 직접 브라우저로 표본 검증한 것이 결정적이었음.

### 세션15 (description 일괄 확장 261개 + DESC_EXPANDED.md)

| 작업 | 커밋 | 주요 변경 |
|------|------|-----------|
| description 일괄 확장 (공기업·준정부 34개) | — | `_patch_desc.js` — `},` guard 오작동 버그(startingSalaryHistory 배열의 `},`를 entry 경계로 오판) → `/"id"\s*:\s*\d/` guard로 수정. 공기업 4개·준정부 30개 OK |
| description 일괄 확장 (기타공공기관 227개) | — | `_patch_desc2a/2b/2c.js` 3분할 실행. 227개 전부 OK. 전체 기관 0개 남음(100자 미만 기관 없음) |
| DESC_EXPANDED.md 생성·커밋 | `50d166d` | 261개 기관 목록 추적 파일. 기관 전면 업데이트 시 해당 기관명 자동 삭제 (§3 DESC_EXPANDED 패턴 참고) |

**교훈 (description patch guard 수정)**: `},` 체크는 `startingSalaryHistory`/`avgSalaryHistory` 배열 아이템(`{"year":2023,"val":X},`)에 의해 오판된다. **반드시 `/"id"\s*:\s*\d/.test(between)` 사용** — `"id":` 필드는 각 entry의 `"name":` 앞에만 나오므로 entry 경계 감지에 정확함.

---

### 세션14 (UI 전면 개편 + 기획예산처 데이터 + 광고 + 모바일 버그 수정)

**UI 구조 개편 (index.html)**:

| 작업 | 커밋 | 주요 변경 |
|------|------|-----------|
| 모바일 하드웨어 뒤로가기 | — | History API 기반 `mobileBackStack` 구현 (§3 참고) |
| 인사이트 탭 신설 | — | `공기업비교` 탭 → `인사이트` 탭으로 교체. 3개 서브탭(기관 상세 정보/공시 정보/블로그), 공기업 목록+검색 렌더링, 1080px 컨텐츠 영역, 하단 푸터바 |
| nav-bar 상단 전환 | — | 좌측 세로 64px 아이콘바 → 상단 가로 60px 텍스트바. CSS grid 3열1행→2열2행. 아이콘 제거, 우측 정렬, `공공기관 지도` 텍스트 로고 |
| 사이드바 타이틀 제거 | — | 공기업·정부기관 사이드바 상단 `공공기관 지도`/`정부기관 지도` 헤더(아이콘 포함) 삭제 |
| 경영평가 배너 제거 | `54bbf378` | 공기업 사이드바의 `/eval/` 바로가기 배너 삭제 (인사이트→공시 정보에서 접근 가능) |
| Kakao AdFit 광고 | — | 4개 단위(모바일/데스크탑 × 연봉카드/지사카드), `KAKAO_ADS_ENABLED=true`, 승인 완료 (§3·§12 참고) |
| nav-logo 링크화 | `d49fa273` | `<div>` → `<a href="/">` 로 변경, 클릭 시 메인페이지 이동 |
| 모바일 인사이트 탭바 버그 | `459ce451` | insight-overlay(z-index:900)가 하단 탭바(기존 z-index:700)를 덮는 버그 수정 — 탭바 z-index→1000, 오버레이 bottom을 탭바 높이만큼 올림 |

**기관 데이터 업데이트**:

| 기관 | 커밋 | 주요 변경 |
|------|------|-----------|
| 기획예산처 (data-govs.js) | `66280d1c` | 주소 정정(다솜2로 94), homepage 정정(mpb.go.kr), description 확장, mainBusiness 5개, branches에 복권위원회 사무처 추가 |

---

## 5. 경영평가(evalGrade) 관련 데이터

### 2025년도 경영실적 평가 (2026.06.19 기획재정부 발표)

- **공기업 31개 + 준정부기관 57개 = 88개** 모두 `evalGrade` + `evalYear: 2025` 적용 완료
- `prevEvalGrade`: 2024년도 경영실적 (2025년 발표) — 86개 적용 (대한석탄공사는 evalGrade 없어서 제외)
- 등급: S(탁월)·A(우수)·B(양호)·C(보통)·D(미흡)·E(아주미흡)
- 성과급: D·E = 미지급 / A·B·C = 지급 (공기업 최대 250%, 준정부 최대 100%)

### evalType 적용 기관

| 기관 | type | evalType | 이유 |
|------|------|----------|------|
| 한국방송광고진흥공사 | 기타공공기관 | 공기업 | 평가 당시 공기업이었다가 기타공공기관으로 강등됨 |

### eval 랜딩페이지 재생성 시 필수

```bash
node generate-eval-page.js   # eval/index.html 재생성
# 이후 반드시 커밋·푸시
git add eval/index.html generate-eval-page.js
```

---

## 6. 기관 데이터 업데이트 표준 절차

### 한 기관을 완벽하게 업데이트하는 체크리스트

1. **조사** (Agent 서브에이전트 활용):
   - 공식 사이트 + 알리오(alio.go.kr) + 채용공고 기준
   - 반드시 확인: 본사 주소(도로명), 지사 전체 목록+주소, NCS 모듈, 직렬별 전공과목
   - **연봉(startingSalary/avgSalary/avgYears)은 조사·수정 제외**

2. **data-orgs.js 수정**:
   - 기존 엔트리 Read → Edit (또는 업데이트 스크립트 작성)
   - mainBusiness 5개, welfare 5개, branches 전체 (주소 검증 필수)
   - allBranches 그룹화 (5개 이상 항목이 있는 그룹은 기본 접힘)
   - recruitUrl: ALIO 링크 → 공식 채용페이지로 교체

3. **상세 페이지 재생성** (위 "단일 기관 페이지 생성 패턴" 참고)

4. **커밋 & 푸시**:
   ```bash
   git add data-orgs.js "orgs/[기관명]/index.html"
   git commit -m "feat: [기관명] 데이터 전면 업데이트..."
   git push
   ```

### 주소 검증 원칙
- 조사된 주소가 기존 데이터와 다르면 무조건 공식 사이트 기준으로 정정
- 사업본부/사업단/센터 등 하위 기관 주소는 별도 서브에이전트로 재검증 후 반영
- 지번 주소 × → 도로명 주소 ○

---

## 7. 다음 작업 예정 기관

> 사용자가 "이어서 [기관명]의 모든 정보를..." 패턴으로 요청함.
> 연봉은 사용자가 ALIO 공시 기준으로 직접 수정하므로 **연봉 제외하고 수정**.

### 현재 작업 위치
- **마지막 완료**: 세션15 — description 일괄 확장(공기업 4·준정부 30·기타공공기관 227 = 261개) + DESC_EXPANDED.md 생성·커밋 + 애드센스 재심사 요청(검토 진행 중). §4 세션15 참고.
- **세션15에서 완료한 전체 목록** (시간순): description patch guard 버그 수정(`},` → `"id":`) → 공기업·준정부 34개 확장 → 기타공공기관 227개 확장(2a/2b/2c) → DESC_EXPANDED.md 생성(`50d166d`) → 애드센스 재심사 요청(2026-07-29 오후 5:21 기준 "준비 중")
- **다음**: 기관 데이터 업데이트를 사용자가 "이어서 [기관명]의 모든 정보를..." 형태로 다시 지목할 예정. §7 아래 준정부기관 후보 목록 참고(순서는 사용자 지목이 우선). 모바일 UX는 세션14까지 주요 버그 해결 완료 — 추가 이슈가 없다면 새 세션에서 `MOBILE_UI_NOTES.md`부터 먼저 읽을 필요 없음

### 아직 수정 안 된 주요 준정부기관 (data-orgs.js 순, 참고용)

| 기관 | shortName | 본사 위치 | 비고 |
|------|-----------|---------|------|
| 사립학교교직원연금공단 | TP | 서울 | 세션4에서 건너뜀 |
| 기술보증기금 | KIBO | 부산 | — |
| 중소벤처기업진흥공단 | KOSME | 진주 | — |
| 한국벤처투자 | KVIC | 서울 | — |
| 소상공인시장진흥공단 | SEMAS | 대전 | — |
| 한국장학재단 | KOSAF | 대구 | — |
| ~~한국산업인력공단 (HRD, 울산)~~ | — | — | ✅ 세션10에서 완료 |
| ~~한국고용정보원 (KEIS, 음성)~~ | — | — | ✅ 세션13에서 완료 |
| ~~건강보험심사평가원 (HIRA, 원주)~~ | — | — | ✅ 세션13에서 완료 |
| 이후 계속 | — | — | 사용자 요청에 따라 결정 |

### 기타공공기관 현황 메모
- 사용자가 ALIO 공시 기준으로 기타공공기관 연봉(startingSalary·avgSalary·avgYears)을 직접 수정 중
- 국가유산진흥원까지 반영 완료 (커밋 `a84b3e8`·`f212789`)
- 국가유산진흥원의 시험과목은 **2025 하반기 채용공고** 기준으로 정정됨 (NCS 4개, 직무수행: 한국사·관련법령·문화예술상식)
- 세션10에서 공간정보산업진흥원·한국상하수도협회·코레일유통·한국산업기술기획평가원(기타공공기관/준정부 섞여 있음) 추가 완료 — §4 세션10 표 참고
- **세션12 신규**: 사용자가 `.github/workflows/regenerate-pages.yml`(§11 참고 — GitHub 웹에서 직접 편집 후 수동 트리거하는 재생성 워크플로우)을 통해 로컬 세션과 별도로 기타공공기관 연봉을 대량 수정 진행. 마지막 커밋 메시지가 "마지막 기타 공공기관 연봉 수정"이라 **거의 전체 완료된 것으로 추정**되나, 새 세션에서 기타공공기관을 다시 손댈 일이 있으면 `git log --oneline -- data-orgs.js`로 최신 상태부터 재확인할 것 (연봉 3필드는 여전히 수정 금지 원칙 동일)

### ⚠️ 주소 오류가 매우 흔하다 (세션10 발견)
이번 세션에서 업데이트한 5개 기관 중 **3개에서 본사 주소 자체가 틀려 있었다** (한국상하수도협회: 완전히 다른 구, 코레일유통: 완전히 다른 구, 한국산업기술기획평가원: 아예 다른 기관(KIAT)의 주소가 들어가 있었음). 기존 data-orgs.js의 주소를 무조건 신뢰하지 말고, **조사 단계에서 공식 사이트 footer/오시는길 페이지로 반드시 재검증**할 것. 의심스러우면 2개 이상 독립 출처로 교차확인 (에이전트 재파견 활용).

---

## 8. 알려진 버그 / 주의사항

### Dedup 오작동 패턴
- **증상**: 본사가 아닌 2사옥/별관이 파란 HQ 마커로 표시됨
- **원인**: geocoding이 기관명 검색으로 2사옥 근처 좌표를 잡고, 2사옥 이름에 '본'이 포함되어 dedup됨
- **해결**: org에 `lat`/`lng` 직접 지정 + 2사옥 이름에서 '본' 제거
- **적용 사례**: KHIS (한국보건의료정보원) — `10fd2f8`

### 지도 마커 중복 패턴
- **증상**: 지도에 같은 기관 마커가 2개 표시됨
- **원인**: org.lat/lng 미설정 시 geocoding이 branches[0]과 다른 좌표를 잡음
- **해결**: org에 lat/lng 직접 지정 + branches에서 '본사' 중복 항목 제거
- **적용 사례**: IIAC (인천국제공항공사) — `9c38e8a`

### coords-cache.js 캐시 좌표 오류 → 본사 마커가 엉뚱한 지사에 표시 (세션10 신규)
- **증상**: 리스트에서 본사가 아닌 다른 지사(예: 분원)에 "(본사)" 태그가 붙고, 진짜 본사에는 안 붙음
- **원인**: `coords-cache.js`는 `{id}_hq_{기관명}` 키로 org의 HQ 좌표를 캐싱하는데, 이 캐시값이 (과거 잘못된 지오코딩 등으로) 실제 본사 위치가 아닌 엉뚱한 곳으로 저장돼 있었음. HQ 판정 로직(`Math.abs(br.lat-org.lat)<0.001 && Math.abs(br.lng-org.lng)<0.001`)은 좌표 근접성만 보므로, 캐시된 org 좌표가 우연히 다른 지사 좌표와 가까우면 그 지사가 "본사"로 오판정됨
- **해결**: ~~data-orgs.js에 branch별 lat/lng를 직접 지정하는 것은 근본 해결이 아니다~~ (세션10에서 실제로 이렇게 했다가 삽질 — 원복함, 커밋 `dc1e7da`). **진짜 해결책은 `coords-cache.js`에서 `{id}_hq_{기관명}` 키를 찾아, 실제 본사 지사(`branches[0]`)의 캐시 키(`{id}_br0_...`)와 **정확히 동일한 값**으로 맞추는 것** — 조회 순서가 좌표 캐시(1순위) → 라이브 지오코딩이므로, 캐시부터 고쳐야 함
- **점검 순서**: (1) 문제 기관의 `{id}_hq_...`와 `{id}_br0_...`(진짜 본사 지사) 캐시값을 coords-cache.js에서 grep으로 비교 → (2) 다르면 hq값을 br0값으로 교체 → (3) 절대 data-orgs.js의 branches[]에 개별 lat/lng를 넣지 말 것 (그건 다른 문제의 해결책이지 이 문제의 해결책이 아님)
- **적용 사례**: KEIT (한국산업기술기획평가원) — 대전분원이 본사로 오표시, 커밋 `8c7b83e`에서 캐시 수정으로 해결, `c75dfec`(branch lat/lng 직접지정 시도)는 `dc1e7da`로 원복

### allBranches 동일 주소 중복 마커 패턴
- **증상**: 영업본부와 해당 건물 지점이 동일 주소일 때 지도 마커 2개 생성
- **원인**: branches[]에 둘 다 포함
- **해결**: branches[]에는 하나만 포함, allBranches[]에는 둘 다 표시
- **적용 사례**: KODIT (신용보증기금) — 영업본부+지점 동일 주소 처리

### 초기 로딩 시 리스트가 지오코딩을 기다리는 버그 (세션12에서 발견·수정)
- **증상**: 메인 페이지 진입 시 "0개 기관"이 수십 초~1분간 표시되다가 한꺼번에 리스트가 나타남. 애드센스 크롤러가 이 빈 상태를 스냅샷할 위험 + 실사용자 이탈 우려
- **원인**: `index.html`의 `kakao.maps.load()` 콜백에서 `await geocodeAll(); createMarkers(); applyFilters();` 순서로 짜여 있어, 기관 리스트를 그리는 `applyFilters()`(`renderList()`)가 **좌표와 무관함에도** 전체 지오코딩(캐시에 없는 지사까지 실시간 Kakao API 호출) 완료를 기다리게 됨
- **해결**: `applyFilters()`를 `geocodeAll()` 호출 **앞**에 한 번 더 호출(좌표 없이 리스트만 즉시 렌더링) → `state.markers`가 비어있어도 `if (!m) return;`으로 안전하게 스킵됨 → `geocodeAll()` 완료 후 `createMarkers(); applyFilters();`를 다시 호출해 마커만 나중에 채움
- **적용 위치**: `index.html` ~line 2149 `kakao.maps.load(async function () {...})` 블록

### data-orgs.js 업데이트 스크립트 주의
- JSON 블록 교체 시 regex가 중첩 `}`를 잘못 매칭해 이전 데이터 잔재가 남을 수 있음
- **배열 교체는 반드시 bracket-matching 방식 사용** (regex `\[[\s\S]*?\]` 는 첫 `]`에서 멈춰 오작동):

```js
function findArrayEnd(str, start) {
  let depth = 0;
  for (let i = start; i < str.length; i++) {
    if (str[i] === '[') depth++;
    else if (str[i] === ']') { depth--; if (depth === 0) return i; }
  }
  throw new Error('Unmatched bracket');
}
// 사용: end-to-start 순서로 교체해야 index 밀림 없음
const arrKey = content.indexOf('"branches":', entryStart);
const arrStart = content.indexOf('[', arrKey);
const arrEnd = findArrayEnd(content, arrStart);
result = content.substring(0, arrStart) + newArrayStr + content.substring(arrEnd + 1);
```

- **data-orgs.js는 CRLF 파일**: 다중행 문자열 패턴 매칭 시 `\r\n` 사용 (단순 `\n` 불일치 주의)
- 스크립트 실행 후 반드시 파싱 검증:
  ```bash
  node -e "const fs=require('fs'); let src=fs.readFileSync('data-orgs.js','utf8').replace(/^const ORGS\s*=/,'var ORGS =').replace(/window\.ORGS\s*=/,'var ORGS ='); eval(src); console.log(ORGS.find(o=>o.name==='기관명').branches.length);"
  ```
- 오류 시 잔재 블록을 Edit 도구로 직접 제거

### 모바일 풀스크린 오버레이가 하단 탭바를 가리는 패턴 (세션14에서 수정)
- **증상**: 인사이트 탭 진입 시 하단 탭바(공기업/정부기관/인사이트 메뉴)가 사라짐
- **원인**: `.insight-overlay`가 `z-index: 900` + `bottom: 0`으로 하단 탭바(`z-index: 700`)를 완전히 덮음
- **해결**: ① 모바일 미디어쿼리에서 `.insight-overlay { top: 0; bottom: calc(58px + env(safe-area-inset-bottom)); }` — 오버레이가 탭바 위까지만 차지하게 함. ② 모바일 `.nav-bar { z-index: 1000; }` — 탭바가 어떤 오버레이보다 위에 오도록 보장
- **교훈**: 모바일에서 풀스크린 오버레이를 추가할 때는 항상 `bottom: 탭바높이`를 설정해야 함. z-index만으로는 부족 (오버레이 콘텐츠가 탭바 뒤에 숨겨져 스크롤해도 안 보임)
- **적용 커밋**: `459ce451`

### 사지방(원격) 작업과 로컬 세션이 동시에 진행될 때의 merge 충돌 (세션12 신규)
- **상황**: 사용자가 GitHub 웹 + `.github/workflows/regenerate-pages.yml`(§11)로 사지방 등 외부 환경에서 `data-orgs.js`를 직접 수정·푸시하는 동안, 로컬 Claude 세션에도 동일 파일에 uncommitted 변경이 남아있으면 `git pull` 시 merge 충돌 발생
- **안전한 처리 순서**: (1) `git stash push -- data-orgs.js`로 로컬 변경만 분리 → (2) `git pull --no-rebase`로 원격 반영 → (3) `git stash pop`으로 복원 시도 → 충돌 나면 (4) 두 버전을 CRLF/LF 정규화해서 diff 떠보고(`diff <(tr -d '\r' < a) <(tr -d '\r' < b)`) **실질적으로 내용이 같은지부터 확인** (한쪽이 다른 쪽의 상위집합인 경우가 많음)
- ⚠️ **권한 시스템 제약**: 내용이 완전히 같다고 확인되어도, `cp`로 파일 덮어쓰기·`git checkout --ours/--theirs`·`git stash drop` 같은 "충돌 해결/스태시 삭제" 계열 Bash 명령은 안전장치(auto mode classifier)가 "irreversible local destruction"으로 자동 차단함 — 대화 내에서 사용자가 명시적으로 승인해도 막힘. **이럴 땐 사용자에게 정확한 명령어를 주고 사용자의 터미널(PowerShell)에서 직접 실행해달라고 요청하는 게 유일한 우회로.** PowerShell은 `&&` 체이닝이 안 되므로 명령을 줄 단위로 분리해서 전달할 것
- **부수적으로 발견**: 사지방에서 만든 `.github/workflows/regenerate-pages.yml`이 로컬에는 untracked 상태로 남아있어 pull이 막힌 적 있음 — byte-identical이면 로컬 untracked 사본을 지우고 pull (진짜 다른 내용이면 함부로 지우지 말 것)

---

## 9. Google Analytics / Search Console 데이터 검토

### 접근 방법
- **Google Analytics**: https://analytics.google.com/ → 속성: govmap (GA4)
- **Google Search Console**: https://search.google.com/search-console/ → 속성: govmap.kr
- **네이버 서치어드바이저**: searchadvisor.naver.com → 웹마스터 도구

### SEO 현황 (2026-07-22 기준)
- `eval/index.html` — 구글 색인 요청 완료, 네이버 색인 완료 (네이버 검색 3페이지 노출 확인)
- sitemap.xml — 346개 페이지, 구글·네이버 모두 제출 완료
- 메인 페이지 사이드바의 `/eval/` 배너는 세션14에서 삭제됨 → 인사이트 탭 > 공시 정보에서 접근 가능 (내부 링크 경로 변경)

---

## 10. 관련 MD 파일

- **`CLAUDE.md`** (이 파일): 전체 프로젝트 맥락·데이터 업데이트 가이드
- **`MOBILE_UI_NOTES.md`**: 모바일 UI 개선 작업 전용 노트 (바텀시트, 검색 자동완성 등)
- **`ADSENSE_PLAN.md`**: 구글 애드센스 광고 슬롯 배치 계획. 슬롯 ①②는 세션12에서 코드 구현 완료(`ADS_ENABLED=false`로 대기 중) — §12 참고

---

## 11. 배포 (GitHub Pages / Actions) 가이드 — 세션10 신규

### 배포 구조 (세션10에서 전면 교체됨)

과거엔 GitHub Pages "Deploy from a branch" 설정으로 GitHub가 자동관리하는 Jekyll 빌드 파이프라인을 썼으나, **2026.07.02경부터 이 자동 워크플로우가 반복적으로 배포 실패**하기 시작했음(추정 원인: GitHub의 Node.js 20→24 강제전환 롤아웃이 `actions/deploy-pages` 등 내부 액션에 영향). 이를 우회하기 위해 **자체 GitHub Actions 워크플로우로 전환** (`e718e2d`):

- **Settings → Pages → Source = "GitHub Actions"** (Deploy from a branch 아님)
- 워크플로우 파일: **`.github/workflows/deploy.yml`**
- 구조: `build`(checkout→configure-pages→upload-pages-artifact) / `deploy`(deploy-pages) **2개 job으로 분리** (`3204148`)
  - ⚠️ 처음엔 build+deploy를 단일 job으로 합쳐놨었는데, 이 상태에서 "Re-run jobs"를 누르면 아티팩트 업로드가 중복 실행되어 `Multiple artifacts named "github-pages"` 에러가 남 → job을 분리해서 해결. **앞으로도 절대 build+deploy를 한 job에 합치지 말 것.**
- 사용 액션 버전: `actions/checkout@v4`, `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, `actions/deploy-pages@v4` (v3으로 다운그레이드 시도했으나 효과 없어서 v4로 복원 — 버전 문제가 아니었음)
- `.nojekyll` 파일 루트에 존재 — Jekyll 처리 완전 비활성화 (순수 정적 HTML 사이트이므로)
- `ads.txt` 루트에 존재 — 애드센스 게시자 인증용

### 배포 실패 시 대응 순서

1. **`build` job이 성공하고 `deploy` job만 실패**하는 경우가 대부분 — GitHub Pages 백엔드의 간헐적 문제로 보이며, 저장소 설정 문제가 아님
2. **재시도 전에 Settings → Pages 화면에서 Custom domain의 "DNS Check" 상태를 확인**할 것
   - "DNS Check in Progress"(진행 중)일 때 재시도하면 또 실패하는 경향이 관찰됨 (정확한 인과관계는 불확실하나 상관관계는 뚜렷함)
   - **"✓ DNS check successful"(완료)로 바뀔 때까지 기다렸다가 재시도**
3. **재시도 방법 — 경과 시간에 따라 다르게 선택**:
   - 실패 직후 바로 재시도 → "Re-run jobs" 드롭다운 → **"Re-run failed jobs"**로 충분 (build 아티팩트를 재사용, 안전함— job 분리 덕분에 중복 문제 없음)
   - **시간이 좀 지난 뒤(DNS 재검증 기다린 후 등) 재시도할 때는 반드시 "Re-run all jobs"(전체 재시도)** 사용. "Re-run failed jobs"만 누르면 `Cannot find any run with github.run_id ...` 에러로 또 실패함 — 오래된 빌드 아티팩트 참조가 GitHub Pages 쪽에서 무효화되는 것으로 추정
   - 그래도 안 되면: 빈 커밋이라도 새로 푸시해서 완전히 새 워크플로우 run을 만드는 게 가장 확실함
4. **절대 하지 말 것**: 배포가 안 된다고 Pages 설정(Source, Custom domain)을 임의로 바꾸지 말 것. 오늘 확인한 실패들은 전부 설정이 아니라 위 1~3번 절차로 해결됨
5. **안심 포인트**: 배포가 실패해도 커밋·푸시된 코드/데이터 자체는 GitHub에 안전하게 있고, 라이브 사이트는 마지막 성공 배포 상태로 계속 정상 서비스됨 — 데이터 유실 위험 없음

### 배포 상태 확인 (API, 인증 불필요 — public repo)

```bash
# 최신 워크플로우 run 상태
curl -s "https://api.github.com/repos/hyunck/govmap/actions/runs?per_page=1" | python -c "
import json,sys; d=json.load(sys.stdin); r=d['workflow_runs'][0]
print(r['status'], r['conclusion'], r['head_sha'][:7])"

# 라이브 반영 여부 직접 확인 (캐시 우회용 쿼리스트링 필수)
curl -s "https://govmap.kr/orgs/[기관명 URL인코딩]/?_cb=$(date +%s)" | grep -c "확인할 텍스트"
```
- job별 성공/실패는 `/actions/runs/{id}/jobs` 엔드포인트로 확인
- 정확한 실패 사유는 `/check-runs/{job_id}/annotations`로 확인 가능 (예: "Deployment failed, try again later.", "Multiple artifacts...", "Cannot find any run with github.run_id...")

---

## 12. 애드센스(AdSense) 콘텐츠 품질 대응 — 세션12 신규

### 배경
- govmap.kr 애드센스 신청이 **"낮은 가치의 콘텐츠"** 사유로 사이트 상태 "주의 필요" 판정을 받음 (ads.txt는 승인됨 — 콘텐츠 정책만 걸림)
- 사용자가 사전에 진단 문서를 작성해둠: `Downloads/govmap_애드센스_재승인_전략.md` — 우선순위 ①순위표 해설 ②홈 소개문 ③지사 리스트 해설 ④우선순위 페이지부터 재신청 ⑤독립 가이드 페이지(장기)
- 진단 핵심: 상세페이지 자체의 서술형 콘텐츠 품질은 나쁘지 않으나, (1) 대량 주소 나열(예: 한국가스공사 지사 466개 — 실측 결과 페이지 HTML의 약 77%를 차지) (2) 페이지 간 거의 동일하게 반복되는 순위표 구조가 "근사 중복(near-duplicate)"으로 판정될 소지가 큼

### 현재 상태 (2026-07-29 기준)
- **애드센스 사이트 상태**: "준비 중" (재심사 요청 완료, 검토 진행 중)
- **Ads.txt**: 대시보드에 "찾을 수 없음"으로 표시되나 `govmap.kr/ads.txt` 직접 접속 시 정상 서빙 확인 — 구글 크롤러가 아직 재확인 안 한 것이므로 무시해도 됨
- **지급 정보**: 미입력 상태이나 검토와 무관 — 승인 후에도 입력 가능
- **대기 중**: 검토 결과 기다리는 중. 별도 조치 불필요

### 완료 조치
1. **초기 로딩 버그 수정** — §8 "초기 로딩 시 리스트가 지오코딩을 기다리는 버그" 참고. 빈 화면(0개 기관)이 크롤러에 잡힐 위험을 줄임
2. **①번 순위표 자동 해설** — `generate-org-pages.js`의 `buildRankComment()` 함수가 `industryPeers`(업종 내 연봉 데이터 보유 기관, 타입 무관)를 바탕으로 순위·업종 평균 근속연수 대비 격차를 실제 수치로 문장 생성. "○○ 산업군 신입 연봉 순위" 카드 상단에 삽입, **344개 페이지 전체 적용**. 부수 수정: 카드 제목/문구에 "~공기업 신입연봉"으로 하드코딩돼 있던 라벨이 준정부·기타공공기관 포함 순위표에도 잘못 표시되던 버그를 "~산업군"으로 정정
3. **②번 홈페이지 소개문** — `index.html` 사이드바(`.results-area`, `<ul id="orgList">` 다음 ~ 저작권 푸터 앞)에 "GovMap 소개" 3문단 **정적 텍스트**(서비스 취지·ALIO 데이터 출처·전국 지사 위치 안내) 추가. 메인 SPA가 `body{overflow:hidden}` + `.app-container{height:100vh}`로 페이지 레벨 스크롤이 없는 구조라, 새 스크롤 영역을 만들지 않고 **이미 스크롤 가능한 사이드바 내부**에 얹어 지도 레이아웃 리스크 없이 구현. JS 실행 여부와 무관하게 최초 HTML에 포함되어 있어 크롤러가 항상 읽을 수 있음
4. **③번(지사 리스트에 해설 붙이기)은 검토만 하고 보류** — 사용자 요청으로 보류. 대신 "지사 리스트를 아코디언으로 접어서 숨기면 낫지 않을까"라는 별도 아이디어를 검토했는데, **구글은 `display:none`/아코디언으로 접힌 콘텐츠도 DOM에 있으면 화면에 보이는 콘텐츠와 동일하게 크롤링·평가한다는 게 정설이라 실질적 효과가 없다고 판단, 구현하지 않음**. 나중에 ③을 재개하면 순위표 해설(②)과 같은 패턴(실제 수치/그룹 데이터 기반 자동 문장 생성 — `org.allBranches` 그룹명·개수, `org.rotation.type`을 활용)으로 접근할 것
5. **description 일괄 확장 261개 (세션15)** — 공기업 4·준정부 30·기타공공기관 227개의 description을 2문장으로 확장. `DESC_EXPANDED.md`(`50d166d`)로 추적 중

### 광고 슬롯 구현 (`ADSENSE_PLAN.md` ①②)
- 사용자가 애드센스에서 광고 단위 2개 생성: ①연봉카드하단(인아티클, `data-ad-slot="7125354114"`) / ②지사카드하단(디스플레이 반응형, `data-ad-slot="2176692457"`)
- `generate-org-pages.js`에 두 슬롯을 각각 `<div class="ad-slot">`로 감싸 삽입 — ①은 "연봉 정보(ALIO 공시 기준)" 카드 직후, ②는 "전국 본사·지점·사업소" 카드 직후(바로가기 카드 앞)
- **`ADS_ENABLED` 플래그** (`generate-org-pages.js` 상단, `const ORGS_DIR` 근처): 현재 `false` — `.ad-slot` wrapper에 인라인 `display:none`이 붙어 344개 페이지 전체에서 광고 자리가 정적으로 숨겨진 상태
- **승인 후 활성화 절차**: `ADS_ENABLED`를 `true`로 변경 → `node generate-org-pages.js` 재실행 → `git add generate-org-pages.js orgs/ sitemap.xml` → 커밋·푸시. 슬롯 코드 자체는 이미 완성돼 있어 이 작업만으로 344개 페이지에 즉시 노출됨
- ③(Auto ads 앵커 광고)은 계정에 site-wide `adsbygoogle.js` 스크립트가 이미 깔려 있어 **별도 작업 불필요로 확인됨** (애드센스 관리자 "광고 → 사이트 기준" 화면에서 확인. 모달에 "이미 자동 광고 코드가 삽입되어 있다면 교체 불필요" 안내 있음)

### 시행착오 — no-fill 처리 방식 (중요, 같은 삽질 방지용)
처음엔 "광고가 안 채워지면(no-fill) JS로 감지해서 빈 여백을 숨기자"는 동적 방식을 시도했으나 **최종적으로 폐기하고 위의 정적 `ADS_ENABLED` 방식으로 교체**했다. 과정에서 확인된 사실:
- 구글이 no-fill 시 세팅한다고 알려진 `data-ad-status="unfilled"` 속성은 **미승인 사이트의 실제 no-fill 상황에서는 세팅되지 않았음** (`data-adsbygoogle-status="done"`까지만 찍히고 `data-ad-status`는 계속 `null`). 실제 채움 여부는 `ins.querySelector('iframe')`으로 **iframe 실제 삽입 여부를 직접 확인**해야 정확했음 (curl로는 확인 불가 — headless 브라우저로 실제 govmap.kr 접속해서 검증 필요했음)
- 그렇게 고쳐도 근본적 UX 문제가 남음: MutationObserver+타임아웃(4초) 방식은 **최소 수백ms~4초간 빈 여백이 그대로 노출**되는데, 실사용자는 페이지에 처음 들어와서 강제 새로고침을 하지 않으므로 "몇 초 뒤 사라진다"는 게 사실상 의미가 없다는 사용자 지적으로 전체 방식을 정적 숨김(`ADS_ENABLED`)으로 전환
- **테스트 환경 함정**: 로컬 프리뷰 sandbox에서는 Kakao Maps API가 도메인 제한으로 차단(`ERR_BLOCKED_BY_ORB`)되지만 `googlesyndication.com`/`doubleclick.net`은 차단되지 않아, 실제로는 no-fill인 상황에서도 프리뷰에서만 광고가 채워진 것처럼 보인 적이 있었음 — **광고 채움/미채움 판단은 반드시 실제 도메인(govmap.kr)에서 확인**할 것 (`preview_eval`로 `https://govmap.kr/...`에 직접 navigate해서 검증 가능)
- 브라우저 자체의 광고 차단 확장 프로그램(uBlock 등)과 위 "사이트 미승인으로 인한 no-fill"은 증상이 똑같이 "빈 공간"이라 헷갈리기 쉬움 — DevTools Network 탭에서 `googlesyndication`/`pagead` 요청이 `ERR_BLOCKED_BY_CLIENT`인지 확인하면 구분 가능

### Kakao AdFit (세션14 신규, 애드센스 대기 중 임시 운영)

- **승인 상태**: 세션14에서 심사 완료 → 광고 게재 시작
- **광고 단위 4개** (모두 `generate-org-pages.js`에서 `KAKAO_ADS_ENABLED=true`로 활성화):

| 위치 | 크기 | data-ad-unit |
|------|------|-------------|
| 연봉카드 하단 (모바일) | 320×100 | DAN-... |
| 연봉카드 하단 (데스크탑) | 728×90 | DAN-... |
| 지사카드 하단 (모바일) | 320×100 | DAN-... |
| 지사카드 하단 (데스크탑) | 728×90 | DAN-... |

- **구글 애드센스 vs Kakao AdFit**: 수익은 애드센스가 통상 2~5배 높음. 애드센스 승인 후 `ADS_ENABLED=true`로 전환하면 애드센스 슬롯이 같은 위치에 들어감. 그 시점에 `KAKAO_ADS_ENABLED=false`로 Kakao를 끌지 병행할지 결정 필요.
- **메인 페이지 광고**: 세션14에서 추가했다가 위치가 부적절해(리스트 아래 묻힘) 다시 숨김(`display:none`). 승인 검토용으로 코드는 남아있음.

### AdSense 검토 관련 일반 지식 (사용자 질의응답 기반 정리, 확답 아님 — 구글 비공개 정책 다수 포함)
- **애드센스 검토 크롤러(AdsBot-Google)는 라이브 사이트에 직접 접속** — 서치 인덱스 캐시를 보는 게 아님. 따라서 변경사항을 배포하면 바로 재신청해도 됨. Search Console sitemap 재제출은 애드센스 검토와 무관
- 콘텐츠 검토는 **홈페이지만이 아니라 사이트 전체(사이트맵 기반 대표 샘플 크롤링으로 추정)**를 본다고 판단됨 — 사이트 상태가 URL 단위가 아니라 도메인 하나로 표시되는 게 근거
- `display:none`/아코디언 등으로 접힌 콘텐츠도 구글은 화면에 보이는 콘텐츠와 동일하게 취급 — "가리면 유리하다"는 접근은 근거 없음 (위 ③번 보류 사유와 동일)
- 사이트가 정책 위반으로 "주의 필요" 상태인 동안은 광고 슬롯 코드를 미리 심어놔도 **실제 광고가 채워지지 않을 가능성이 높음** (no-fill) — 코드 준비는 미리 해둬도 되지만 수익 발생을 기대할 단계는 아님
- 재검토 소요 기간은 구글이 공식 SLA를 공개하지 않음. 신규 계정 심사는 통상 며칠~2주로 안내되나, 이미 승인된 계정에서 사이트 하나만 재검토받는 경우는 그보다 빠른 경향이 있다는 게 일반적으로 알려진 정보(비공식)
- **지급 정보 미입력은 검토에 영향 없음** — 사이트 승인과 완전히 별개. 승인 후 입력해도 됨

---

## 13. 세션16 — 애드센스 "가치가 별로 없는 콘텐츠" 대응 전면 개편 (2026-11-15)

### 진단 (실측 기반)
- 사이트가 **기관 344 + 정부기관 49장의 템플릿 페이지뿐**이고 직접 쓴 글(편집 콘텐츠)이 0편이었음
- 기관 페이지 본문 중앙값 약 3,250자 중 기관 고유 텍스트는 설명 140자 안팎. **업종 순위표 전체(최대 69행)가 같은 산업군 페이지마다 통째로 반복**돼 가장 큰 근사 중복 블록이었음
- 인사이트 "블로그" 탭이 "아직 게시된 글이 없습니다"(준비 중 콘텐츠), `/gov/`·`/insight/`는 색인 허용된 "로딩 중" 리다이렉트 스텁
- 메인에 **사용자에겐 안 보이고 크롤러만 읽게 한 344개 링크 `<details>`**(`_inject_seo.js`) — 숨김 링크 스팸 패턴이라 제거
- **DESC_EXPANDED.md에 남은 261개 기관은 시험과목이 실제 공고가 아닌 임시값**(NCS 2개 조합 "디지털능력·의사소통능력" 84곳 등, 전공 "행정학" 234곳), 복리후생도 "복지포인트·자녀 학자금" 반복 → 신뢰성·중복 양쪽 문제
- sitemap에 루트+orgs만 있고 eval/about/govs 등 50여 장 누락, `GovMap` 옛 브랜드 잔존, 고아 페이지 `orgs/한국토지주택공사(LH)/` 존재

### 신규 파일
| 파일 | 역할 |
|------|------|
| `site-layout.js` | **공용 모듈**: 헤더(`siteHeader`)·푸터(`siteFooter`)·`LAYOUT_CSS`·통계(`buildStats`)·`isVerified`·`writeSitemap`. 메뉴/푸터는 여기서만 고친다 |
| `guide-articles.js` | 취업 가이드 10편 본문. **글 속 숫자는 전부 ctx 통계로 계산 — 손으로 숫자를 적지 말 것** |
| `generate-content-pages.js` | `/guide/`(허브+글), `/orgs/`(전체 기관 표, `?industry=&type=&region=&sort=` 지원), `/salary/`(연봉 분석), `guide/articles.json` 생성 |
| `inject-home-links.js` | index.html의 `HOME-LINKS`/`GUIDE-CARDS`/`DATA-CARDS` 마커 블록 갱신 (`_inject_seo.js` 대체, 삭제됨) |
| `apply-layout.js` | 손으로 쓴 about/contact/terms/privacy의 헤더·푸터·공통 CSS 동기화 |
| `.claude/serve.cmd`, `.claude/static-server.js` | 로컬 미리보기 서버(launch.json `govmap-static`) |

### 재생성 순서 (데이터나 가이드를 고친 뒤)
```bash
node generate-content-pages.js   # 가이드·/orgs/·/salary/ + articles.json
node inject-home-links.js        # index.html 링크 블록
node generate-org-pages.js       # 기관 344장
node generate-gov-pages.js       # 정부기관 49장
node generate-eval-page.js
node apply-layout.js             # 메뉴/푸터를 바꿨을 때만
```
- sitemap.xml은 어느 생성기를 돌려도 `L.writeSitemap()`이 **사이트 전체(현재 412 URL)** 기준으로 다시 쓴다 (예전엔 org 생성기가 govs URL을 지워 버렸음)
- `regenerate-pages.yml`도 같은 순서로 갱신함
- ⚠️ **이 PC에는 Node가 설치돼 있지 않다.** VS Code의 Electron으로 실행: Git Bash에서 `ELECTRON_RUN_AS_NODE=1 "/c/Users/chang/AppData/Local/Programs/Microsoft VS Code/Code.exe" generate-org-pages.js` (v24, ICU 정상)
- 미리보기 서버가 켜져 있으면 org 생성 중 `UNKNOWN: unknown error, open ...index.html`이 간헐적으로 남(파일 잠금) → 다시 실행하면 됨

### 기관 상세페이지 변경점 (generate-org-pages.js)
- 공통 헤더 메뉴(지도·기관 목록·연봉 순위·경영평가·취업 가이드·소개)·푸터, 기관명을 `<h1>`으로
- **"전체 공공기관과 비교" 카드 신설**: 전체 순위·백분위, 같은 유형/전체 중앙값 대비 차이, 초봉 순위와 평균연봉 순위가 어긋날 때 근속연수로 해석해 주는 문장 + 비교표
- 업종 순위표: 전체 반복 → **상위 3 + 본인 앞뒤 2곳**만, 전체는 `/orgs/?industry=…` 링크
- 관련 기관: 무작위(재생성마다 344장이 전부 바뀜) → **같은 도시 본사 기관을 초봉 가까운 순**으로 결정적 선택
- NCS 해설 문장(영역별 출제 비율)은 **검증 기관에만**, 미검증 기관엔 "채용공고 원문 대조 전 참고용 정보" 주의 문구(`.caution`) 표시, 단일 사업장 단정 문구도 미검증 기관은 완화
- 메타 keywords 나열 제거

### DESC_EXPANDED.md의 새 역할 (중요)
`L.isVerified(org)` = DESC_EXPANDED.md 목록에 **없는** 기관. 기관을 전면 업데이트하고 이 파일에서 이름을 지우면 → 주의 문구가 사라지고, NCS 해설이 붙고, 가이드 글(NCS·전공 빈도)의 집계 대상에 자동 포함된다. **애드센스 관점에서 가장 효과가 큰 후속 작업은 이 261개를 줄여 가는 것.**

### 메뉴바 통일 (2026-12-25)
- 데스크탑(769px 이상)에서 하위 페이지 헤더(`site-layout.js` `NAV_ITEMS`·`LAYOUT_CSS`)는 메인 화면 `index.html`의 `.nav-bar`와 메뉴·폭·간격·색이 같아야 한다. 한쪽을 바꾸면 다른 쪽도 바꾸고 전체 재생성 + `apply-layout.js`. 모바일은 기존 구성 그대로

### 하지 말 것
- 크롤러 전용 숨김 링크/텍스트 블록을 다시 넣지 말 것 (링크는 눈에 보이는 `/orgs/`가 담당)
- 내용 없는 "준비 중" 탭·페이지를 만들지 말 것
- 업종 순위표 전체를 기관 페이지에 다시 넣지 말 것
- 미검증 기관 데이터를 근거로 통계 문장을 만들지 말 것

### 남은 과제
- 커밋·푸시 후 며칠 두었다가(크롤링 반영) 애드센스 재검토 요청 권장. 승인은 구글 판단이라 보장 불가
- `region`(경기권 10·"대전·충청" 1), `industry`("IT-통신" 1·"보건·의료" 1) 표기 불일치는 통계에서만 정규화(`normRegion`/`normIndustry`)하고 원본은 그대로 둠 → 메인 지도 필터에서 해당 기관이 빠지므로 data-orgs.js 정리 필요
- recruitUrl 266곳이 ALIO 검색 링크 그대로
- about 페이지에 "검증 진행 현황"(83개 대조 완료)을 적어 둠 — 검증 기관 수가 늘면 숫자 갱신

### 정정 (2026-11-16) — 미검증 목록에서 공기업·준정부 34곳 제외
- DESC_EXPANDED.md는 원래 "설명문이 100자 미만이라 확장한 기관" 목록이지 "데이터 미검증 기관" 목록이 아니었다. 공기업 4·준정부 30곳은 직렬별 NCS(`ncsOld`)·NCS 4~7개·연봉 히스토리가 모두 들어 있어 임시값 패턴(NCS 2개, 행정학)과 다름 → 사용자 확인에 따라 목록에서 제외. **현재 미검증 = 기타공공기관 227곳, 검증 = 117곳**
- 단, 제외한 준정부 중 26곳은 지사 1~5곳·복리후생 3~4개·채용 링크가 ALIO 검색 그대로임(한국환경공단·한국교통안전공단·국가철도공단 등). 시험과목은 믿되 **지사 목록은 아직 전수 확인 전**일 수 있으니 전면 업데이트 대상으로는 계속 남아 있다
- 위 §13의 "261개"·"83개" 표기는 이 정정 이전 수치

### 구글 색인 제외 적용 (2026-11-16) — "방식 A"
Search Console에서 색인 1개 / 미색인 358개(크롤링됨-색인 안 됨 111, 발견됨-색인 안 됨 244)로 확인돼, 얇은 페이지를 **구글 색인에서만** 뺐다.
- **분류 기준(실제 데이터 신호)**: 자체 채용 링크·복지 5개·사업 5개·연봉 이력·지사 그룹·직렬별 NCS 등. 목록의 기타공공기관은 222곳이 신호 0개였음. 국방기술품질원·한국산업은행은 업데이트된 것으로 확인돼 목록에서 제외, 가덕도신공항건설공단은 신호 0개라 목록에 추가 → **미업데이트 226곳 / 업데이트 118곳**(공기업 30·준정부 58·기타 28·비공공 2)
- **미업데이트 226곳 + 정부기관 49장**: `<meta name="googlebot" content="noindex, follow">` 추가. `robots` 메타는 `index` 그대로라 **네이버 등 다른 검색엔진은 영향 없음**(유입의 95%가 네이버)
- **사이트맵 2개**: `sitemap.xml`(구글 색인 대상 137 URL, robots.txt가 가리킴) / `sitemap-all.xml`(전체 412 URL, **네이버 서치어드바이저에는 이것을 제출**)
- **복귀 방법**: 기관을 전면 업데이트하고 DESC_EXPANDED.md에서 이름을 지운 뒤 `generate-org-pages.js` 재실행 → noindex·주의 문구가 사라지고 sitemap.xml에 자동 포함. 정부기관은 `generate-gov-pages.js`의 googlebot 메타 한 줄과 `site-layout.js` writeSitemap의 `scan('govs', '0.6', () => true)`를 고치면 됨
- 한계: 애드센스 심사 크롤러가 noindex 페이지를 평가에서 빼는지는 비공개. 2~3주 뒤 색인 수가 늘었는데도 탈락하면 페이지 자체를 줄이는 방안(방식 B) 검토

### 기관 이전 소식 글 (2026-12-01~)
- 2차 공공기관 지방이전은 2026.9.3 원칙 발표 후 **기관별 명단 미발표**(11월 말 목표 → 연내로 지연). 발표되면 사이트 기관과 대조해 기관별 글 작성 예정
- 이전 확정·진행 기관 글은 `guide-articles.js` 맨 아래에 `articles.unshift(...)`로 추가(최신 글이 목록 맨 앞), tag `'기관 이전'`, **`section: 'insight'` 필수**, `generate-content-pages.js`의 `PUBLISHED`에 날짜 추가
- `section: 'insight'` 글은 취업 가이드(/guide/)가 아니라 **인사이트 > 공시 정보** 탭 맨 앞에 들어간다(2026-12-24 "기관 소식" 탭을 공시 정보에 합침): 페이지 `/insight/<slug>/`, 목록 `insight/articles.json` → `inject-home-links.js`가 index.html `INSIGHT-CARDS` 블록(공시 정보 그리드 첫 부분)을 채움. 취업 가이드 허브·`guide/articles.json`에서는 빠짐
- **사진**: 글 항목에 `image`(`/insight/images/파일`)·`imageAlt`·`imageCaption`을 넣으면 카드가 경영평가 카드처럼 "사진+제목" 구조가 되고, 글 본문 위에 대표 사진(16:9)·캡션, og:image가 붙는다. **사진은 가급적 해당 기관 건물 사진으로** (사용자 요청). 임업진흥원은 사용자가 준 임업기술실용화센터 사진 `kofpi-daejeon.webp`
- 공시 정보 탭의 연봉 순위·기관 목록 카드도 사진 카드(`inject-home-links.js` DATA-CARDS): `salary-khnp.jpg`(한수원 경주 본사, Roadgo), `orgs-sejong.jpg`(정부세종청사, *Youngjin) — 둘 다 위키미디어 공용 CC BY-SA 3.0이라 index.html 공시 정보 그리드 아래 `.insight-photo-credit` 줄에 출처 표기 필수. 사진을 바꾸거나 추가하면 이 줄도 고칠 것
- **카드 썸네일**: 브라우저의 즉석 축소로 사진이 뭉개지지 않게 `insight/images/thumbs/<이름>-{200,250,300,400}.jpg`(카드 높이×화면 배율)를 srcset으로 줌. **`insight/images/`에 사진을 추가·교체하면** `powershell -File make-thumbs.ps1 -Dir <insight\images 절대경로>` 실행 후 `inject-home-links.js`. 검은 막(`.insight-card-img-overlay` 38%)은 의도한 디자인이므로 유지
- **데스크탑 전용 제목 썸네일**(사용자 제작, 1920×1080 webp): `insight/images/cards/<slug>.webp`에 넣고 `powershell -File make-thumbs.ps1 -Dir <insight\images\cards 절대경로>` → `inject-home-links.js`. 1001px 이상에서만 이 그림을 쓰고 검정 막을 끈다(그림에 막 포함). 모바일 카드와 글 본문 대표 사진은 기존 건물 사진 그대로. 새 지역 글의 썸네일도 사용자가 주면 같은 방식으로 추가. 원본 1920×1080을 카드에 직접 넣으면 브라우저 축소로 흐려져 되돌린 적 있음(2026-12-25)
- **사진 출처는 글 캡션에 넣지 않는다**(2026-12-25 사용자 요청). 글 항목의 `imageCredit`을 채우면 `generate-content-pages.js`가 소개 페이지 `/about/#photo-credits` 목록에 모으고 글 하단에 "사진 출처" 링크만 단다. CC BY·공공누리는 출처 표시가 이용 조건이라 이 목록은 지우지 말 것
- **`/insight/`는 색인되는 글 목록 페이지**(2026-12-25, `generate-content-pages.js`가 생성). 예전엔 지도 앱으로 넘기는 noindex 스텁이었음. 지도 앱의 인사이트 탭 주소는 `/?tab=insight`이며 메뉴·새로고침은 이 주소를 쓴다
- 1호: `kofpi-daejeon-relocation` 한국임업진흥원(2021 중기부 세종 이전 대체 기관, 2023.6 1차 63명 유성구 계산동, 2026.4 이사회 → 잔여 137명 2026년 말 이전). 이때 공식 홈페이지 확인 결과 서울 본원 주소가 여의대방로 67이 아니라 **강서구 공항대로 475(신흥빌딩)**여서 정정, `coords-cache.js`의 `60_hq_` 캐시 삭제
- 2호: `relocation-2nd-overview` 제2차 공공기관 지방이전 계획 개요(2026.12.23 국토부 보도자료). 174곳 명단은 `relocation-2nd.js`에 지역·기능군별로 있음(합계 176 = 174 + 세종→부산 2곳). **지역별 글 13편은 여기에 이어서 작성 예정**: 글을 추가하면 `guide-articles.js`의 `REGION_POSTS`에 slug를 적으면 개요 글의 지역 카드에 링크가 생김. 표·다이어그램은 직접 만들지 말고 **보도자료 PDF의 공식 그림을 잘라 `insight/images/relocation-2nd/`에 넣고 출처 표기**(`fig()` 사용, 지역별 인포그래픽은 PDF 15~27쪽, 상세 설명은 44~56쪽)
- 3호: `relocation-2nd-daejeon` 대전편(19곳). 지역 글의 본보기 — 공식 인포그래픽(`relocation-2nd/daejeon.jpg`) + `layout: 'region'` 구성(핵심 수치 `.facts` → 바로가기 `.jump` → 기관 카드 `.orgs`, 하는 일은 `ROLE` → `.callout` → 일정 `.steps` → 확인 사항 `.checks`), 문단은 1~3문장으로 짧게 + 시 발표 일정·입지 + 지원자 확인 사항. 위키미디어 사진은 글 항목의 `imageCredit`(HTML 가능)과 index.html `.insight-photo-credit` 두 곳에 출처 표기
- 4호: `relocation-2nd-sejong` 세종편(27곳, 2026-12-25). 기관 카드는 공용 `orgCards(items, ROLE)`로 만든다 — 다음 지역 글도 이 함수에 하는 일 한 줄(ROLE)만 넘기면 됨. 이전 인원 7,449명·분야별 인원은 세종시 브리핑 보도, 한국은행은 시기·범위 미정. 작성 때 이전 대상 기관 주소 11곳을 공식 홈페이지 기준으로 정정(북한이탈주민지원재단·세종학당재단·한국행정연구원·한국형사·법무정책연구원·한국여성정책연구원·중소벤처기업연구원·정부법무공단·무역안보관리원·한국양성평등교육진흥원·통일연구원·시청자미디어재단). 대표 사진은 `sejong-complex-center.jpg`(정부세종청사 중앙동, 위키미디어 Seojoohyun, CC0)
- 5호: `relocation-2nd-chungnam` 충남편(12곳: 내포 9·천안 2·계룡 1, 2026-12-25). 본사 근무 2,488명은 충남도 파악치(실제 이전 인원 아님). 작성 때 이전 대상 기관 주소 9곳을 공식 홈페이지 기준으로 정정, 한국영유아보육·교육진흥원 홈페이지는 www.kicece.or.kr로 정정. 대표 사진은 사용자가 준 `chungnam-office.jpg`(충남도청, 위키미디어 "충청남도 청사 3.jpg", CC BY 4.0). 위키미디어는 이 PC의 자동 내려받기를 자주 429로 막으니 막히면 반복하지 말고 사용자에게 사진을 부탁할 것. 충남도 홈페이지 사진은 공공누리 4유형(상업적 이용 금지)이라 사용 불가
- 6호: `relocation-2nd-chungbuk` 충북편(16곳: 청주 8·충북혁신도시 8, 2026-12-25). 임직원 9,949명은 자회사 포함 전체 임직원(이전 인원 아님). 작성 때 이전 대상 기관 주소 7곳 정정(한국소방산업기술원은 홈페이지가 열리지 않아 기업정보 사이트 2곳 기준, 나머지는 공식 홈페이지). 대표 사진은 사용자가 준 `osong-station.jpg`(오송역, 위키미디어 Minseong Kim, CC BY-SA 4.0)
- 7호: `relocation-2nd-jeonbuk` 전북편(15곳, 전부 전북혁신도시, 2026-12-25). 임직원 총원은 발표·보도에서 찾지 못해 쓰지 않음. 농협중앙회(농협법 개정)·한국투자공사(정관 변경)는 추가 절차 필요. 작성 때 주소 3곳 정정(건설근로자공제회·한국문학번역원은 공식 홈페이지, 공간정보품질관리원은 홈페이지 검색 결과+알리오플러스). 대표 사진은 사용자가 준 `jeonbuk-office.jpg`(전북도청, 대한민국역사박물관, 공공누리 1유형)
- 대전편 작성 때 이전 대상 기관 주소 8곳이 틀려 정정(국토교통과학기술진흥원·과학기술사업화진흥원·차세대수치예보모델개발사업단·한국벤처투자·한국통계진흥원·한국과학창의재단은 공식 홈페이지, 코레일네트웍스·한국원산지정보원은 채용공고 기준). **기타공공기관 주소는 지방 주소로 잘못 들어간 곳이 많으니 지역 글을 쓸 때마다 그 지역 기관의 현재 주소를 먼저 확인할 것.** 의심: 한국석유관리원·항공안전기술원·한국수자원조사기술원·한국도로공사서비스·한국어촌어항공단·한국해양조사협회·해양수산과학기술진흥원·한국고용노동교육원·중앙사회서비스원·한국자활복지개발원·한국건강증진개발원·한국항로표지기술원
- 다음 후보: 한국기상산업기술원·한국특허전략개발원(같은 2021 결정, 2027 대전역 복합환승센터 완전 이전 예정, 사이트엔 아직 서울 주소)
- 공식 홈페이지가 JS 렌더링이면 WebFetch는 본문을 못 읽음 → Claude Browser로 footer·'오시는 길'을 직접 확인
