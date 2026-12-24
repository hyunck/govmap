// inject-home-links.js
// index.html(메인 지도 앱) 안의 "정적 링크 블록"을 최신 상태로 다시 써 준다.
//   1) 사이드바 하단 "더 알아보기" 블록   (HOME-LINKS)
//   2) 인사이트 > 취업 가이드 탭의 글 카드 (GUIDE-CARDS)
//   3) 인사이트 > 공시 정보 탭의 분석 카드 (DATA-CARDS)
// 가이드 글을 추가·수정한 뒤:  node generate-content-pages.js && node inject-home-links.js
//
// 예전 _inject_seo.js는 344개 기관 링크를 거의 보이지 않는 <details> 안에 넣었는데,
// "사용자에게는 숨기고 크롤러에게만 보여 주는 링크"는 구글 스팸 정책(숨김 텍스트·링크)에
// 걸릴 수 있어 제거했다. 전체 기관 링크는 눈에 보이는 /orgs/ 페이지가 대신한다.

const fs = require('fs');
const path = require('path');
const L = require('./site-layout.js');

const file = path.join(__dirname, 'index.html');
let src = fs.readFileSync(file, 'utf8');
const EOL = src.includes('\r\n') ? '\r\n' : '\n';
const posts = JSON.parse(fs.readFileSync(path.join(__dirname, 'guide', 'articles.json'), 'utf8'));
const total = L.loadOrgs().length;
const esc = L.escHtml;
const dot = d => d.replace(/-/g, '.');

function setBlock(name, html, firstTime) {
  const start = `<!-- ${name}:START -->`, end = `<!-- ${name}:END -->`;
  const block = `${start}\n${html}\n${end}`.replace(/\n/g, EOL);
  const i = src.indexOf(start);
  if (i >= 0) {
    const j = src.indexOf(end, i);
    if (j < 0) throw new Error(`${name}: END 마커가 없습니다`);
    src = src.slice(0, i) + block + src.slice(j + end.length);
    return;
  }
  const ok = firstTime(block);
  if (!ok) throw new Error(`${name}: 삽입 위치를 찾지 못했습니다`);
}

// 카드 사진: 브라우저가 큰 원본을 즉석에서 줄이면 뭉개지므로, 카드 높이(200px)×화면 배율에 맞춘
// 썸네일(insight/images/thumbs/, make-thumbs.ps1로 생성)을 srcset으로 준다. 썸네일이 없으면 원본 그대로.
function cardImg(src, alt, name) {
  const base = name || path.basename(src).replace(/\.\w+$/, '');
  const t = h => `/insight/images/thumbs/${base}-${h}.jpg`;
  if (!fs.existsSync(path.join(__dirname, t(200)))) return `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy">`;
  return `<img src="${t(400)}" srcset="${t(200)} 1x, ${t(250)} 1.25x, ${t(300)} 1.5x, ${t(400)} 2x, ${esc(src)} 3x" alt="${esc(alt)}" loading="lazy">`;
}

// 제목이 들어간 데스크탑 전용 썸네일: insight/images/cards/<slug>.webp (+ cards/thumbs/)가 있으면
// 넓은 화면(1001px 이상)에서만 쓰고, 그림에 막이 이미 들어 있으므로 검정 막은 끈다. 모바일은 기존 사진+막 그대로.
// 1001px 미만에서는 카드가 좁아 그림 속 글자가 잘리므로 기존 사진을 쓴다. (index.html의 .has-card-art와 같은 값)
const CARD_ART_MEDIA = '(min-width: 1001px)';
function newsImg(p) {
  const img = cardImg(p.image, p.imageAlt || p.title);
  const t = h => `/insight/images/cards/thumbs/${p.slug}-${h}.jpg`;
  if (!fs.existsSync(path.join(__dirname, t(200)))) return { cls: '', img };
  const set = `${t(200)} 1x, ${t(250)} 1.25x, ${t(300)} 1.5x, ${t(400)} 2x, /insight/images/cards/${p.slug}.webp 3x`;
  return { cls: ' has-card-art', img: `<picture><source media="${CARD_ART_MEDIA}" srcset="${set}">${img}</picture>` };
}

// ── 1. 사이드바 "더 알아보기" ────────────────────────────────
const chip = 'display:inline-block;font-size:12px;font-weight:600;color:#047857;background:#ecfdf5;padding:6px 11px;border-radius:16px;text-decoration:none;';
const homeLinks = `                <div id="home-links" style="padding:14px 14px 10px;border-top:1px solid #f3f4f6;">
                  <p style="font-size:13px;font-weight:700;color:#1f2937;margin-bottom:8px;">더 알아보기</p>
                  <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px;">
                    <a href="/orgs/" style="${chip}">전체 기관 목록 ${total}곳</a>
                    <a href="/salary/" style="${chip}">연봉 순위</a>
                    <a href="/eval/" style="${chip}">경영평가 결과</a>
                    <a href="/guide/" style="${chip}">취업 가이드</a>
                    <a href="/insight/" style="${chip}">지방이전 소식</a>
                  </div>
                  <p style="font-size:12px;font-weight:700;color:#4b5563;margin-bottom:4px;">취업 가이드</p>
                  <ul style="list-style:none;margin:0;padding:0;">
${posts.slice(0, 5).map(p => `                    <li style="padding:5px 0;border-bottom:1px solid #f3f4f6;"><a href="/guide/${p.slug}/" style="font-size:12px;color:#374151;text-decoration:none;line-height:1.5;">${esc(p.title)}</a></li>`).join('\n')}
                  </ul>
                </div>`;
setBlock('HOME-LINKS', homeLinks, block => {
  // 최초 1회: 예전 숨김 <details> 블록을 통째로 교체
  const a = src.indexOf('<!-- SEO: 전체 기관 목록');
  if (a < 0) return false;
  const lineStart = src.lastIndexOf('\n', a) + 1;
  const b = src.indexOf('</details>', a);
  if (b < 0) return false;
  src = src.slice(0, lineStart) + '                ' + block + src.slice(b + '</details>'.length);
  return true;
});

// ── 2. 인사이트 > 취업 가이드 탭 ─────────────────────────────
const guideCards = posts.map(p => `                            <a class="insight-card" href="/guide/${p.slug}/">
                                <div class="insight-card-title">${esc(p.title)}</div>
                                <div class="insight-card-desc">${esc(p.desc)}</div>
                                <div class="insight-card-date" data-published="${p.published}">${dot(p.published)}</div>
                            </a>`).join('\n');
setBlock('GUIDE-CARDS', guideCards, block => {
  const re = /<div class="insight-card-grid" id="insightBlogGrid"><\/div>\s*<div class="insight-empty-state" id="insightBlogEmpty">[^<]*<\/div>/;
  if (!re.test(src)) return false;
  src = src.replace(re, () => `<div class="insight-card-grid" id="insightBlogGrid">${EOL}                            ${block}${EOL}                        </div>`);
  return true;
});

// ── 2-1. 인사이트 > 공시 정보 탭 맨 앞: 기관 소식 글 (insight/articles.json) ──
// 경영평가 카드와 같은 "사진 + 제목" 구조. 사진이 없는 글은 태그 칩으로 대신한다.
const news = JSON.parse(fs.readFileSync(path.join(__dirname, 'insight', 'articles.json'), 'utf8'));
const newsCards = news.map(p => `                            <a class="insight-card" href="/insight/${p.slug}/">
${p.image ? `                                <div class="insight-card-img-wrap${newsImg(p).cls}">
                                    ${newsImg(p).img}
                                    <div class="insight-card-img-overlay"></div>
                                </div>` : `                                <div class="insight-card-tag">${esc(p.tag)}</div>`}
                                <div class="insight-card-title">${esc(p.title)}</div>
                                <div class="insight-card-desc">${esc(p.desc)}</div>
                                <div class="insight-card-date" data-published="${p.published}">${dot(p.published)}</div>
                            </a>`).join('\n');
setBlock('INSIGHT-CARDS', newsCards, () => false);

// ── 3. 인사이트 > 공시 정보 탭 ───────────────────────────────
// 사진: 위키미디어 공용 CC BY-SA 3.0 — 출처는 아래 사진 출처 줄과 각 페이지 대표 사진 캡션에 표기
const dataCards = `                            <a class="insight-card" href="/salary/">
                                <div class="insight-card-img-wrap">
                                    ${cardImg('/insight/images/salary-khnp.jpg', '경주 한국수력원자력 본사 전경')}
                                    <div class="insight-card-img-overlay"></div>
                                </div>
                                <div class="insight-card-title">공공기관 연봉 순위·분석</div>
                                <div class="insight-card-desc">${total}개 기관 초봉·평균연봉 순위와 유형·산업군·지역별 중앙값 비교</div>
                            </a>
                            <a class="insight-card" href="/orgs/">
                                <div class="insight-card-img-wrap">
                                    ${cardImg('/insight/images/orgs-sejong.jpg', '정부세종청사 정문')}
                                    <div class="insight-card-img-overlay"></div>
                                </div>
                                <div class="insight-card-title">전국 공공기관 목록</div>
                                <div class="insight-card-desc">${total}개 기관을 한 표에서 검색·필터·정렬. 기관별 상세페이지로 이동</div>
                            </a>`;
setBlock('DATA-CARDS', dataCards, block => {
  // 경영평가 카드(</a>) 바로 뒤, 공시 정보 그리드가 닫히기 전에 삽입
  const p = src.indexOf('id="insightPanelDisclosure"');
  if (p < 0) return false;
  const closeA = src.indexOf('</a>', p);
  if (closeA < 0) return false;
  const at = closeA + '</a>'.length;
  src = src.slice(0, at) + EOL + '                            ' + block + src.slice(at);
  return true;
});

fs.writeFileSync(file, src, 'utf8');
console.log(`✅ index.html 링크 블록 갱신 (가이드 ${posts.length}편)`);
