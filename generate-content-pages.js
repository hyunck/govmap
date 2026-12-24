// generate-content-pages.js
// 기관 상세페이지(orgs/*)를 묶어 주는 허브·분석·가이드 페이지를 생성한다.
//   /orgs/                 전체 기관 목록 (검색·필터·정렬)
//   /salary/               공공기관 연봉 순위·분석
//   /guide/                취업 가이드 목록
//   /guide/<slug>/         가이드 글 (본문은 guide-articles.js)
// 실행: node generate-content-pages.js
// data-orgs.js를 고친 뒤 다시 실행하면 모든 표·수치가 갱신된다.

const fs   = require('fs');
const path = require('path');
const L    = require('./site-layout.js');
const { BASE_URL, TODAY, ROOT, escHtml, fmt, man, orgUrl, typeLabel, locate, normRegion, normIndustry } = L;

const ORGS = L.loadOrgs();
const S    = L.buildStats(ORGS);
const ALL_POSTS = require('./guide-articles.js')({ ORGS, S, L });
// section: 'insight' 인 글(기관 이전 등 소식)은 취업 가이드가 아니라 /insight/<slug>/ 로 나간다
const articles = ALL_POSTS.filter(a => a.section !== 'insight');   // 취업 가이드
const news     = ALL_POSTS.filter(a => a.section === 'insight');   // 인사이트 > 기관 소식
const postHref = a => `/${a.section === 'insight' ? 'insight' : 'guide'}/${a.slug}/`;

// 글 최초 게시일. 새 글을 추가하면 여기에 날짜를 적는다(없으면 생성일).
const PUBLISHED = {
  'public-institution-types': '2026-11-15', 'alio-salary-disclosure': '2026-11-15',
  'management-evaluation': '2026-11-15', 'ncs-frequency': '2026-11-15',
  'major-exam-subjects': '2026-11-15', 'placement-and-rotation': '2026-11-15',
  'regional-headquarters': '2026-11-15', 'hiring-process': '2026-11-15',
  'how-to-choose': '2026-11-15', 'salary-by-industry': '2026-11-15',
  'kofpi-daejeon-relocation': '2026-12-01', 'relocation-2nd-overview': '2026-12-24', 'relocation-2nd-daejeon': '2026-12-24', 'relocation-2nd-sejong': '2026-12-25', 'relocation-2nd-chungnam': '2026-12-25', 'relocation-2nd-chungbuk': '2026-12-25', 'relocation-2nd-jeonbuk': '2026-12-25',
};
const dot = d => d.replace(/-/g, '.');

// ── 공통 페이지 셸 ────────────────────────────────────────────
const PAGE_CSS = `
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif;
           background: #f9fafb; color: #1f2937; line-height: 1.6; -webkit-text-size-adjust: 100%; }
    a { color: #047857; }
    ${L.LAYOUT_CSS}
    .container { max-width: 860px; margin: 28px auto 0; padding: 0 16px; }
    .container.wide { max-width: 1080px; }
    .breadcrumb { font-size: 13px; color: #6b7280; margin-bottom: 16px; }
    .breadcrumb a { color: #6b7280; text-decoration: none; }
    .breadcrumb a:hover { color: #047857; }
    h1 { font-size: 28px; font-weight: 800; line-height: 1.35; letter-spacing: -0.5px; margin-bottom: 10px; text-wrap: balance; }
    .lead { font-size: 16px; color: #4b5563; line-height: 1.7; margin-bottom: 8px; }
    .meta { font-size: 13px; color: #6b7280; margin-bottom: 24px; }
    .card { background: #fff; border: 1px solid #e5e7eb; border-radius: 16px; padding: 24px 28px; margin-bottom: 16px; }
    @media (max-width: 640px) { .card { padding: 20px 18px; border-radius: 12px; } h1 { font-size: 23px; } }
    .prose h2 { font-size: 20px; font-weight: 800; margin: 36px 0 12px; letter-spacing: -0.3px; line-height: 1.4; }
    .prose h2:first-child { margin-top: 0; }
    .prose h3 { font-size: 16px; font-weight: 700; margin: 24px 0 8px; }
    .prose p { font-size: 16px; line-height: 1.85; color: #374151; margin-bottom: 16px; }
    .prose ul, .prose ol { margin: 0 0 16px 22px; }
    .prose li { font-size: 16px; line-height: 1.8; color: #374151; margin-bottom: 6px; }
    .prose a { text-decoration: underline; text-underline-offset: 2px; }
    .prose .note { font-size: 13px; color: #6b7280; background: #f9fafb; border-radius: 8px; padding: 12px 14px; line-height: 1.7; }
    .tbl-wrap { overflow-x: auto; margin: 0 0 18px; border: 1px solid #e5e7eb; border-radius: 10px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
    th { font-size: 12px; font-weight: 700; color: #4b5563; background: #f9fafb; white-space: nowrap; }
    tr:last-child td { border-bottom: none; }
    td { font-variant-numeric: tabular-nums; }
    .tbl-wide td:last-child { min-width: 260px; }
    td a { text-decoration: none; }
    td a:hover { text-decoration: underline; }
    .num { text-align: right; white-space: nowrap; }
    .stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 16px; }
    @media (max-width: 640px) { .stat-grid { grid-template-columns: repeat(2, 1fr); } }
    .stat { background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 16px; }
    .stat b { display: block; font-size: 22px; font-weight: 800; color: #111827; font-variant-numeric: tabular-nums; }
    .stat span { font-size: 12px; color: #6b7280; }
    .tag { display: inline-block; font-size: 11px; font-weight: 700; color: #047857; background: #ecfdf5;
           padding: 3px 9px; border-radius: 20px; }
    .post-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
    @media (max-width: 640px) { .post-list { grid-template-columns: 1fr; } }
    .post { display: flex; flex-direction: column; background: #fff; border: 1px solid #e5e7eb; border-radius: 14px;
            padding: 20px; text-decoration: none; color: inherit; transition: border-color .15s, box-shadow .15s; }
    .post:hover { border-color: #03c75a; box-shadow: 0 4px 12px rgba(0,0,0,.06); }
    .post h2, .post h3 { font-size: 17px; font-weight: 800; line-height: 1.45; margin: 10px 0 8px; color: #111827; text-wrap: balance; }
    .post p { font-size: 14px; color: #4b5563; line-height: 1.65; }
    .post time { font-size: 12px; color: #6b7280; margin-top: auto; padding-top: 12px; }
    .more-links { display: flex; flex-wrap: wrap; gap: 8px; }
    .more-links a { font-size: 14px; font-weight: 600; background: #f3f4f6; color: #374151; padding: 8px 14px;
                    border-radius: 8px; text-decoration: none; }
    .more-links a:hover { background: #e5e7eb; }
    .section-title { font-size: 18px; font-weight: 800; margin: 32px 0 12px; }
    .hero { margin: 0 0 16px; }
    .hero img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 16px; background: #e5e7eb; }
    .hero figcaption { font-size: 13px; color: #6b7280; margin-top: 8px; line-height: 1.6; }
    @media (max-width: 640px) { .hero img { border-radius: 12px; } }
    .doc-fig { margin: 18px 0 22px; }
    .doc-fig img { display: block; width: 100%; height: auto; border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; }
    .doc-fig figcaption { font-size: 13px; color: #6b7280; margin-top: 8px; line-height: 1.6; }
    /* 지역별 이전 글 구성 요소: 핵심 수치 / 바로가기 / 기관 카드 / 강조 / 일정 / 확인 사항 */
    .prose h2[id], .prose h3[id] { scroll-margin-top: 80px; }
    .prose.region { word-break: keep-all; overflow-wrap: break-word; }
    .orgs .pay .at { display: block; }
    .prose.region h2 { font-size: 22px; margin: 48px 0 14px; padding-top: 32px; border-top: 1px solid #e5e7eb; }
    .prose.region h3 { font-size: 18px; margin: 32px 0 6px; }
    .prose.region h3 small { font-size: 14px; font-weight: 700; color: #047857; margin-left: 4px; }
    .facts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 4px 0 18px; }
    .facts div { background: #f0fdf4; border-radius: 12px; padding: 16px 14px; }
    .facts dt { font-size: 13px; color: #4b5563; }
    .facts dd { font-size: 20px; font-weight: 800; color: #065f46; line-height: 1.35; letter-spacing: -0.4px; margin: 2px 0; }
    .facts .sub { font-size: 13px; font-weight: 400; color: #4b5563; letter-spacing: 0; }
    .prose .jump { display: flex; flex-wrap: wrap; gap: 8px; }
    .prose .jump a { font-size: 14px; font-weight: 600; color: #374151; background: #f3f4f6; border-radius: 8px; padding: 7px 12px; text-decoration: none; }
    .prose .jump a:hover { background: #e5e7eb; }
    .prose .orgs { list-style: none; margin: 14px 0 18px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .prose .orgs li { margin: 0; border: 1px solid #e5e7eb; border-radius: 12px; padding: 14px 16px; line-height: 1.55; }
    .orgs .nm { display: block; font-size: 16px; font-weight: 700; color: #111827; }
    .prose .orgs a.nm { color: #047857; }
    .orgs .role { display: block; font-size: 14px; color: #4b5563; }
    .orgs .pay { display: block; font-size: 14px; color: #4b5563; margin-top: 8px; font-variant-numeric: tabular-nums; }
    .orgs .pay b { color: #111827; }
    .orgs .pay span { white-space: nowrap; margin-right: 10px; }
    .prose .regions { align-items: start; }
    .regions .nm em { font-style: normal; font-size: 14px; color: #047857; margin-left: 2px; }
    .regions summary { font-size: 14px; font-weight: 600; color: #374151; cursor: pointer; padding: 8px 0 2px; }
    .prose .regions details p { font-size: 14px; line-height: 1.75; margin: 8px 0 0; }
    .regions details b { display: block; color: #111827; }
    .regions .more { display: inline-block; font-size: 14px; font-weight: 700; margin-top: 8px; }
    .prose .callout { background: #fffbeb; border-radius: 12px; padding: 14px 16px; font-size: 15px; line-height: 1.75; }
    .callout b { display: block; color: #92400e; }
    .prose .steps { list-style: none; margin: 16px 0 20px; }
    .prose .steps li { position: relative; margin: 0; padding: 0 0 20px 26px; line-height: 1.65; }
    .steps li::before { content: ''; position: absolute; left: 0; top: 7px; width: 12px; height: 12px; border-radius: 50%; background: #047857; }
    .steps li::after { content: ''; position: absolute; left: 5px; top: 23px; bottom: -3px; width: 2px; background: #d1fae5; }
    .steps li:last-child { padding-bottom: 0; }
    .steps li:last-child::after { display: none; }
    .steps b { display: block; color: #111827; }
    .prose .checks { list-style: none; margin: 14px 0 18px; }
    .prose .checks li { margin: 0; padding: 16px 0; border-top: 1px solid #f3f4f6; line-height: 1.75; }
    .prose .checks li:first-child { border-top: 0; padding-top: 0; }
    .checks b { display: block; font-size: 17px; color: #111827; margin-bottom: 2px; }
    @media (max-width: 640px) {
      .facts { grid-template-columns: repeat(2, 1fr); } .facts dd { font-size: 18px; }
      .prose .orgs { grid-template-columns: 1fr; }
      .prose.region h2 { font-size: 20px; margin-top: 36px; padding-top: 28px; }
    }
`;

function shell({ title, desc, pathname, active, crumbs, body, jsonld, extraCss, wide, footerNote, script, image }) {
  const url = BASE_URL + pathname;
  const crumbLd = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [{ name: '공지도', href: '/' }].concat(crumbs).map((c, i) => ({
      '@type': 'ListItem', position: i + 1, name: c.name, item: BASE_URL + (c.href || pathname),
    })),
  };
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  ${L.headCommon()}
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(desc)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="공지도">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(desc)}">
  <meta property="og:locale" content="ko_KR">
  ${image ? `<meta property="og:image" content="${BASE_URL}${encodeURI(image)}">` : ''}
  <script type="application/ld+json">${JSON.stringify(crumbLd)}</script>
  ${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : ''}
  <style>${PAGE_CSS}${extraCss || ''}</style>
</head>
<body>
${L.siteHeader(active)}
<main>
<div class="container${wide ? ' wide' : ''}">
  <nav class="breadcrumb" aria-label="현재 위치">
    <a href="/">공지도</a>${crumbs.map(c => c.href ? ` &rsaquo; <a href="${c.href}">${escHtml(c.name)}</a>` : ` &rsaquo; ${escHtml(c.name)}`).join('')}
  </nav>
${body}
</div>
</main>
${L.siteFooter(footerNote)}
${script ? `<script>${script}</script>` : ''}
</body>
</html>`;
}

function write(rel, html) {
  const dir = path.join(ROOT, rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

const postCard = (a, h) => `<a class="post" href="${postHref(a)}">
      <div><span class="tag">${escHtml(a.tag)}</span></div>
      <${h}>${escHtml(a.title)}</${h}>
      <p>${escHtml(a.desc)}</p>
      <time datetime="${PUBLISHED[a.slug] || TODAY}">${dot(PUBLISHED[a.slug] || TODAY)}</time>
    </a>`;

// ══════════════════════════════════════════════════════════════
// 1. 가이드 글
// ══════════════════════════════════════════════════════════════
ALL_POSTS.forEach(a => {
  const isNews = a.section === 'insight';
  const list = isNews ? news : articles;
  const idx = list.indexOf(a);
  const published = PUBLISHED[a.slug] || TODAY;
  const textLen = a.body.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').length;
  const minutes = Math.max(3, Math.round(textLen / 500));
  // 이어서 읽기 3편: 같은 묶음의 다음 글(순환), 모자라면 취업 가이드로 채움
  const others = [];
  for (let k = 1; k < list.length && others.length < 3; k++) others.push(list[(idx + k) % list.length]);
  for (let k = 0; others.length < 3 && k < articles.length; k++) if (!others.includes(articles[k]) && articles[k] !== a) others.push(articles[k]);
  const href = postHref(a);
  const body = `
  <article>
    <span class="tag">${escHtml(a.tag)}</span>
    <h1 style="margin-top:10px">${escHtml(a.title)}</h1>
    <p class="lead">${escHtml(a.desc)}</p>
    <p class="meta">공지도 운영자 · 게시 <time datetime="${published}">${dot(published)}</time> · 데이터 갱신 <time datetime="${TODAY}">${dot(TODAY)}</time> · 읽는 데 약 ${minutes}분</p>
    ${a.image ? `<figure class="hero">
      <img src="${escHtml(a.image)}" alt="${escHtml(a.imageAlt || a.title)}">
      ${a.imageCaption ? `<figcaption>${escHtml(a.imageCaption)}</figcaption>` : ''}
    </figure>` : ''}
    <div class="card prose${a.layout ? ' ' + a.layout : ''}">
${a.body}
    </div>
  </article>
  <h2 class="section-title">이어서 읽기</h2>
  <div class="post-list">
    ${others.map(o => postCard(o, 'h3')).join('\n    ')}
  </div>
  <div class="card" style="margin-top:16px">
    <div class="more-links">
      ${isNews ? '<a href="/insight/">인사이트 전체 보기</a>' : '<a href="/guide/">가이드 전체 보기</a>'}
      <a href="/orgs/">${S.total}개 기관 목록</a>
      <a href="/salary/">연봉 순위</a>
      <a href="/">지도에서 찾기</a>${a.imageCredit ? '\n      <a href="/about/#photo-credits">사진 출처</a>' : ''}
    </div>
  </div>`;
  write(href.slice(1, -1), shell({
    title: `${a.title} | 공지도`,
    desc: a.desc,
    pathname: href,
    active: isNews ? 'insight' : 'guide',
    crumbs: [isNews ? { name: '인사이트', href: '/insight/' } : { name: '취업 가이드', href: '/guide/' }, { name: a.title }],
    body,
    image: a.image,
    jsonld: {
      '@context': 'https://schema.org', '@type': 'Article',
      headline: a.title, description: a.desc, inLanguage: 'ko',
      ...(a.image ? { image: BASE_URL + encodeURI(a.image) } : {}),
      datePublished: published, dateModified: TODAY,
      author: { '@type': 'Organization', name: '공지도', url: BASE_URL + '/about/' },
      publisher: { '@type': 'Organization', name: '공지도', url: BASE_URL },
      mainEntityOfPage: BASE_URL + href,
    },
  }));
});
// 사진 출처: 글에는 적지 않고 소개 페이지(/about/#photo-credits)에 모은다. CC BY·공공누리는 출처 표시가 이용 조건이라 지우면 안 된다.
{
  const f = path.join(ROOT, 'about', 'index.html');
  let h = fs.readFileSync(f, 'utf8');
  const eol = h.includes('\r\n') ? '\r\n' : '\n';
  const list = ALL_POSTS.filter(a => a.image && a.imageCredit)
    .map(a => `      <li>${escHtml(a.imageAlt || a.title)} — ${a.imageCredit.replace(/^사진: /, '')}</li>`).join('\n');
  const block = `<!-- PHOTO-CREDITS:START -->\n    <ul>\n${list}\n    </ul>\n    <!-- PHOTO-CREDITS:END -->`.replace(/\n/g, eol);
  const re = /<!-- PHOTO-CREDITS:START -->[\s\S]*?<!-- PHOTO-CREDITS:END -->/;
  if (!re.test(h)) throw new Error('about/index.html에 PHOTO-CREDITS 마커가 없습니다');
  h = h.replace(re, () => block);
  fs.writeFileSync(f, h, 'utf8');
}
// 섹션을 옮긴 글의 예전 경로가 남아 있으면 지운다 (예: /guide/kofpi-daejeon-relocation/ → /insight/…)
news.forEach(a => fs.rmSync(path.join(ROOT, 'guide', a.slug), { recursive: true, force: true }));

// ══════════════════════════════════════════════════════════════
// 2. 가이드 허브
// ══════════════════════════════════════════════════════════════
write('guide', shell({
  title: '공공기관 취업 가이드 — 연봉 공시·경영평가·NCS·발령지 | 공지도',
  desc: `공공기관 유형 구분, ALIO 연봉 공시 읽는 법, 경영평가와 성과급, NCS·전공 과목 출제 빈도, 발령지와 순환근무까지. ${S.total}개 기관 데이터를 바탕으로 쓴 취업 가이드 ${articles.length}편.`,
  pathname: '/guide/',
  active: 'guide',
  crumbs: [{ name: '취업 가이드' }],
  body: `
  <h1>공공기관 취업 가이드</h1>
  <p class="lead">공기업·준정부기관·기타공공기관을 준비하는 사람이 가장 먼저 부딪히는 질문들을 정리했습니다. 제도 설명에 그치지 않고, 공지도가 수집한 ${S.total}개 기관의 연봉 공시와 채용공고 데이터를 직접 집계해 근거로 삼았습니다.</p>
  <p class="meta">글 속의 표와 수치는 데이터가 갱신될 때마다 다시 계산됩니다 · 최근 갱신 ${dot(TODAY)}</p>
  <div class="post-list">
    ${articles.map(a => postCard(a, 'h2')).join('\n    ')}
  </div>
  <div class="card prose" style="margin-top:24px">
    <h2>이 가이드는 이렇게 만듭니다</h2>
    <p>연봉 수치는 공공기관 경영정보 공개시스템(ALIO)의 공시 자료를, 시험과목과 근무지는 각 기관의 채용공고와 공식 홈페이지를 기준으로 합니다. 합격 수기나 커뮤니티 글처럼 출처를 확인하기 어려운 정보는 쓰지 않습니다. 제도와 관련된 설명은 가능한 한 일반적인 원칙을 적었지만, 세부 기준은 기관과 채용 회차에 따라 다를 수 있으므로 지원 전에는 반드시 해당 공고문을 확인하시기 바랍니다.</p>
    <p>잘못된 내용이나 다뤄 주었으면 하는 주제가 있다면 <a href="/contact/">문의하기</a>로 알려 주세요. 데이터 수집과 검증 방법은 <a href="/about/">소개</a> 페이지에 자세히 적어 두었습니다.</p>
  </div>`,
  jsonld: {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: '공공기관 취업 가이드', inLanguage: 'ko',
    url: BASE_URL + '/guide/',
    hasPart: articles.map(a => ({ '@type': 'Article', headline: a.title, url: `${BASE_URL}/guide/${a.slug}/` })),
  },
}));

// ── 2-1. 인사이트 글 목록 /insight/ ───────────────────────────
// 색인되는 실제 페이지. 메뉴의 "인사이트"는 지도 앱의 탭(/?tab=insight)으로 간다.
{
  const has = p => fs.existsSync(path.join(ROOT, p));
  const photo = a => {
    const base = path.basename(a.image).replace(/\.\w+$/, '');
    const plain = `/insight/images/thumbs/${base}-400.jpg`, art = `/insight/images/cards/thumbs/${a.slug}-400.jpg`;
    const img = `<img src="${escHtml(has(plain) ? plain : a.image)}" alt="${escHtml(a.imageAlt || a.title)}" width="711" height="400" loading="lazy">`;
    return `<picture>${has(art) ? `<source media="(min-width: 641px)" srcset="${art}">` : ''}${img}</picture>`;
  };
  const count = news.filter(a => a.slug.startsWith('relocation-2nd-') && a.layout === 'region' && a.slug !== 'relocation-2nd-overview').length;
  write('insight', shell({
    title: '공공기관 인사이트 — 2차 지방이전 지역별 정리 | 공지도',
    desc: `제2차 공공기관 지방이전 계획의 전체 개요와 지역별 이전 기관, 일정, 지원자가 확인할 점을 정리한 글 ${news.length}편을 모았습니다.`,
    pathname: '/insight/',
    active: 'insight',
    crumbs: [{ name: '인사이트' }],
    image: news[0] && news[0].image,
    extraCss: `
    .post img { display: block; width: calc(100% + 40px); max-width: none; height: auto; aspect-ratio: 16/9; object-fit: cover; margin: -20px -20px 16px; border-radius: 13px 13px 0 0; }
    .post picture { display: contents; }`,
    body: `
  <h1>공공기관 인사이트</h1>
  <p class="lead">어떤 기관이 어디로 옮기는지는 근무지를 고를 때 꼭 확인해야 할 정보입니다. 2026년 12월 23일 발표된 제2차 공공기관 지방이전 계획을 전체 개요와 지역별 글 ${count}편으로 나눠 정리하고 있습니다.</p>
  <p class="meta">정부 보도자료와 기관 공식 자료를 기준으로 씁니다 · 최근 갱신 ${dot(TODAY)}</p>
  <div class="post-list">
    ${news.map(a => postCard(a, 'h2').replace('">', '">' + (a.image ? '\n      ' + photo(a) : ''))).join('\n    ')}
  </div>
  <div class="card" style="margin-top:24px">
    <h2>데이터로 비교하기</h2>
    <div class="more-links">
      <a href="/salary/">연봉 순위</a>
      <a href="/eval/">경영평가 결과</a>
      <a href="/orgs/">${S.total}개 기관 목록</a>
      <a href="/guide/">취업 가이드</a>
      <a href="/about/#photo-credits">사진 출처</a>
    </div>
  </div>`,
    jsonld: {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: '공공기관 인사이트', inLanguage: 'ko',
      url: BASE_URL + '/insight/',
      hasPart: news.map(a => ({ '@type': 'Article', headline: a.title, url: `${BASE_URL}/insight/${a.slug}/` })),
    },
  }));
}

// ══════════════════════════════════════════════════════════════
// 3. 전체 기관 목록 /orgs/
// ══════════════════════════════════════════════════════════════
{
  const TYPE_ORDER = ['공기업', '준정부', '기타공공기관', '비공공기관'];
  const rows = [...ORGS].sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(o => {
    const loc = locate(o.address);
    return { o, type: o.type, ind: normIndustry(o.industry), region: normRegion(o.region), city: loc.city || loc.sido };
  });
  const industries = [...new Set(rows.map(r => r.ind))].sort((a, b) => a.localeCompare(b, 'ko'));
  const regions = ['수도권', '충청권', '경상권', '전라권', '강원권', '제주권'].filter(r => rows.some(x => x.region === r));
  const typeCounts = TYPE_ORDER.map(t => [t, rows.filter(r => r.type === t).length]).filter(([, c]) => c);

  const body = `
  <h1>전국 공공기관 목록 — ${S.total}개 기관 초봉·평균연봉·본사 위치</h1>
  <p class="lead">공지도에 수록된 ${typeCounts.map(([t, c]) => `${typeLabel(t)} ${c}개`).join(', ')}을 한 표에 모았습니다. 기관명을 누르면 연봉 추이, 시험과목, 전국 지사 위치를 담은 상세페이지로 이동합니다.</p>
  <p class="meta">연봉은 ALIO 공시 기준(세전) · 초봉 중앙값 ${man(Math.round(S.medStart))} · 평균연봉 중앙값 ${man(Math.round(S.medAvg))} · 갱신 ${dot(TODAY)}</p>

  <div class="card filters">
    <input type="search" id="q" placeholder="기관명 검색" aria-label="기관명 검색">
    <select id="fType" aria-label="기관 유형"><option value="">유형 전체</option>${typeCounts.map(([t]) => `<option value="${escHtml(t)}">${escHtml(typeLabel(t))}</option>`).join('')}</select>
    <select id="fInd" aria-label="산업군"><option value="">산업군 전체</option>${industries.map(i => `<option value="${escHtml(i)}">${escHtml(i)}</option>`).join('')}</select>
    <select id="fReg" aria-label="지역"><option value="">지역 전체</option>${regions.map(r => `<option value="${escHtml(r)}">${escHtml(r)}</option>`).join('')}</select>
    <span id="cnt" class="cnt" aria-live="polite">${rows.length}개 기관</span>
  </div>

  <div class="tbl-wrap dir">
    <table id="dir">
      <thead><tr>
        <th><button type="button" data-sort="name">기관명</button></th>
        <th>유형</th>
        <th>산업군</th>
        <th>본사</th>
        <th class="num"><button type="button" data-sort="start">초봉</button></th>
        <th class="num"><button type="button" data-sort="avg">평균연봉</button></th>
        <th class="num"><button type="button" data-sort="years">근속</button></th>
      </tr></thead>
      <tbody>
${rows.map(r => `<tr data-t="${escHtml(r.type)}" data-i="${escHtml(r.ind)}" data-r="${escHtml(r.region)}" data-s="${r.o.startingSalary || 0}" data-a="${r.o.avgSalary || 0}" data-y="${r.o.avgYears || 0}"><td><a href="${orgUrl(r.o.name)}">${escHtml(r.o.name)}</a></td><td>${escHtml(typeLabel(r.type))}</td><td>${escHtml(r.ind)}</td><td>${escHtml(r.city)}</td><td class="num">${r.o.startingSalary > 0 ? fmt(r.o.startingSalary) : '-'}</td><td class="num">${r.o.avgSalary > 0 ? fmt(r.o.avgSalary) : '-'}</td><td class="num">${r.o.avgYears ? r.o.avgYears + '년' : '-'}</td></tr>`).join('\n')}
      </tbody>
    </table>
  </div>
  <p class="meta" style="margin-top:10px">단위: 만원. 초봉은 대졸 사무직 신입 기준 공시값이며, '-'는 공시 정보가 없는 경우입니다.</p>

  <div class="card prose">
    <h2>표를 읽을 때 참고할 점</h2>
    <p>평균연봉은 근속연수가 긴 기관일수록 높게 나옵니다. 두 기관을 비교할 때는 '근속' 열을 함께 보세요. 근속연수가 비슷한데 평균연봉이 다르다면 임금 수준의 차이이고, 근속연수 차이가 크다면 직원 구성의 차이일 가능성이 큽니다. 자세한 해석 방법은 <a href="/guide/alio-salary-disclosure/">ALIO 연봉 공시 읽는 법</a>에 정리했습니다.</p>
    <p>'본사' 열은 본사 소재 도시입니다. 지사가 있는 기관은 실제 근무지가 본사와 다를 수 있으므로, 상세페이지의 전국 근무지 목록이나 <a href="/">지도</a>에서 지사 위치를 확인하시기 바랍니다. 유형 구분이 낯설다면 <a href="/guide/public-institution-types/">공기업·준정부기관·기타공공기관의 차이</a>를 먼저 읽어 보세요.</p>
  </div>`;

  const script = `
(function(){
  var tb=document.querySelector('#dir tbody'), rows=[].slice.call(tb.rows);
  var q=document.getElementById('q'), fT=document.getElementById('fType'), fI=document.getElementById('fInd'), fR=document.getElementById('fReg'), cnt=document.getElementById('cnt');
  var sortKey='name', sortDir=1;
  function apply(){
    var kw=q.value.trim().toLowerCase(), n=0;
    rows.forEach(function(r){
      var ok=(!kw||r.cells[0].textContent.toLowerCase().indexOf(kw)>=0)&&(!fT.value||r.dataset.t===fT.value)&&(!fI.value||r.dataset.i===fI.value)&&(!fR.value||r.dataset.r===fR.value);
      r.hidden=!ok; if(ok)n++;
    });
    cnt.textContent=n+'개 기관';
  }
  function sort(){
    var k={start:'s',avg:'a',years:'y'}[sortKey];
    rows.sort(function(a,b){
      if(!k) return sortDir*a.cells[0].textContent.localeCompare(b.cells[0].textContent,'ko');
      return sortDir*(parseFloat(a.dataset[k])-parseFloat(b.dataset[k]));
    });
    rows.forEach(function(r){tb.appendChild(r);});
    [].forEach.call(document.querySelectorAll('#dir th button'),function(b){
      b.setAttribute('aria-sort', b.dataset.sort===sortKey?(sortDir>0?'ascending':'descending'):'none');
    });
  }
  [].forEach.call(document.querySelectorAll('#dir th button'),function(b){
    b.addEventListener('click',function(){
      if(sortKey===b.dataset.sort) sortDir=-sortDir; else { sortKey=b.dataset.sort; sortDir=sortKey==='name'?1:-1; }
      sort();
    });
  });
  [q,fT,fI,fR].forEach(function(el){el.addEventListener('input',apply);});
  // /orgs/?industry=금융&type=공기업&region=수도권&sort=start 로 진입하면 그 조건으로 열린다
  try{
    var p=new URLSearchParams(location.search);
    function set(sel,v){ if(v&&[].some.call(sel.options,function(o){return o.value===v;})) sel.value=v; }
    set(fT,p.get('type')); set(fI,p.get('industry')); set(fR,p.get('region'));
    if(p.get('industry')||p.get('sort')){ sortKey=p.get('sort')||'start'; sortDir=sortKey==='name'?1:-1; sort(); }
    apply();
  }catch(e){}
})();`;

  write('orgs', shell({
    title: `전국 공공기관 목록 ${S.total}곳 — 초봉·평균연봉·본사 위치 한눈에 | 공지도`,
    desc: `공기업·준정부기관·기타공공기관 ${S.total}곳의 초봉, 평균연봉, 근속연수, 본사 위치를 한 표에서 비교하세요. 유형·산업군·지역 필터와 연봉 정렬을 지원합니다.`,
    pathname: '/orgs/',
    active: 'orgs',
    crumbs: [{ name: '기관 목록' }],
    wide: true,
    body, script,
    extraCss: `
    .filters { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; padding: 14px 16px; position: sticky; top: 60px; z-index: 5; }
    @media (max-width: 640px) { .filters { position: static; } }
    .filters input, .filters select { font: inherit; font-size: 14px; padding: 8px 10px; border: 1px solid #d1d5db; border-radius: 8px; background: #fff; color: #1f2937; min-width: 0; }
    .filters input { flex: 1 1 180px; }
    .filters input:focus-visible, .filters select:focus-visible, #dir th button:focus-visible { outline: 2px solid #03c75a; outline-offset: 1px; }
    .cnt { font-size: 13px; font-weight: 700; color: #047857; margin-left: auto; }
    .dir { background: #fff; }
    #dir th button { font: inherit; font-weight: 700; color: #4b5563; background: none; border: 0; cursor: pointer; padding: 0; }
    #dir th button::after { content: ' ↕'; color: #9ca3af; }
    #dir th button[aria-sort="ascending"]::after { content: ' ↑'; color: #047857; }
    #dir th button[aria-sort="descending"]::after { content: ' ↓'; color: #047857; }
    #dir td:first-child { font-weight: 600; min-width: 180px; }
    #dir td:first-child a { color: #111827; }
    #dir td:first-child a:hover { color: #047857; }
    #dir tbody tr:hover { background: #f9fafb; }
    #dir td { white-space: nowrap; } #dir td:first-child { white-space: normal; }`,
    jsonld: {
      '@context': 'https://schema.org', '@type': 'CollectionPage', name: '전국 공공기관 목록', inLanguage: 'ko',
      url: BASE_URL + '/orgs/', numberOfItems: S.total,
    },
  }));
}

// ══════════════════════════════════════════════════════════════
// 4. 연봉 순위·분석 /salary/
// ══════════════════════════════════════════════════════════════
{
  const link = o => `<a href="${orgUrl(o.name)}">${escHtml(o.name)}</a>`;
  const tbl = (heads, rows, numFrom) => `<div class="tbl-wrap"><table>
<thead><tr>${heads.map((h, i) => `<th${i >= numFrom ? ' class="num"' : ''}>${h}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(r => `<tr>${r.map((c, i) => `<td${i >= numFrom ? ' class="num"' : ''}>${c}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;
  const TOP = 30;
  const TYPE_ORDER = ['공기업', '준정부', '기타공공기관'];
  const typeRows = TYPE_ORDER.map(t => S.byType.find(g => g.key === t));
  const indRows = [...S.byIndustry].sort((a, b) => b.medStart - a.medStart);
  const regRows = [...S.byRegion].sort((a, b) => b.medStart - a.medStart);
  const gapOrgs = ORGS.filter(o => o.startingSalary > 0 && o.avgSalary > 0)
    .map(o => ({ o, gap: (o.avgSalary - o.startingSalary) / o.startingSalary * 100 }))
    .sort((a, b) => b.gap - a.gap);
  const over5 = S.byStart.filter(o => o.startingSalary >= 5000).length;
  const over4 = S.byStart.filter(o => o.startingSalary >= 4000).length;
  const under35 = S.byStart.filter(o => o.startingSalary < 3500).length;
  const avgOver1 = S.byAvg.filter(o => o.avgSalary >= 10000).length;
  const topType = t => S.byStart.slice(0, TOP).filter(o => o.type === t).length;
  const best = S.byStart[0], bestAvg = S.byAvg[0];

  const body = `
  <h1>공공기관 연봉 순위 — ${S.total}개 기관 초봉·평균연봉 분석</h1>
  <p class="lead">ALIO에 공시된 신입 초임과 1인당 평균 보수액을 기준으로 ${S.total}개 공공기관의 연봉을 순위와 분포로 정리했습니다. 순위표와 함께, 숫자를 어떻게 읽어야 하는지도 덧붙였습니다.</p>
  <p class="meta">기준: ALIO 공시(세전, 만원) · 갱신 ${dot(TODAY)} · <a href="/orgs/?sort=start">전체 ${S.total}개 기관 표로 보기</a></p>

  <div class="stat-grid">
    <div class="stat"><b>${fmt(Math.round(S.medStart))}</b><span>초봉 중앙값 (만원)</span></div>
    <div class="stat"><b>${fmt(Math.round(S.medAvg))}</b><span>평균연봉 중앙값 (만원)</span></div>
    <div class="stat"><b>${S.medYears.toFixed(1)}년</b><span>평균 근속연수 중앙값</span></div>
    <div class="stat"><b>${over4}곳</b><span>초봉 4,000만원 이상</span></div>
  </div>

  <div class="card prose">
    <h2>한눈에 보는 요약</h2>
    <p>초봉이 공시된 ${S.withStart.length}개 기관의 초봉 중앙값은 ${man(Math.round(S.medStart))}, 산술평균은 ${man(Math.round(S.meanStart))}입니다. 초봉이 가장 높은 기관은 ${link(best)}(${man(best.startingSalary)})이고, 평균연봉이 가장 높은 기관은 ${link(bestAvg)}(${man(bestAvg.avgSalary)})입니다.</p>
    <p>초봉 5,000만 원 이상인 기관은 ${over5}곳(${Math.round(over5 / S.withStart.length * 100)}%)에 그치고, 4,000만 원 이상은 ${over4}곳(${Math.round(over4 / S.withStart.length * 100)}%)입니다. 반대로 3,500만 원에 못 미치는 기관도 ${under35}곳 있습니다. 평균연봉이 1억 원을 넘는 기관은 ${avgOver1}곳입니다. '공공기관 연봉'이라는 말로 묶기에는 기관 사이의 차이가 큽니다.</p>

    <h2>유형별 비교</h2>
    ${tbl(['유형', '기관 수', '초봉 중앙값', '평균연봉 중앙값', '근속연수 중앙값'],
      typeRows.map(g => [`<a href="/orgs/?type=${encodeURIComponent(g.key)}&sort=start">${escHtml(typeLabel(g.key))}</a>`, g.count + '개', fmt(Math.round(g.medStart)), fmt(Math.round(g.medAvg)), g.medYears.toFixed(1) + '년']), 1)}
    <p>초봉 상위 ${TOP}곳을 유형별로 나누면 공기업 ${topType('공기업')}곳, 준정부기관 ${topType('준정부')}곳, 기타공공기관 ${topType('기타공공기관')}곳입니다. 중앙값은 공기업이 가장 높지만 최상위권에는 국책은행과 정부출연 연구기관 같은 기타공공기관이 많이 들어 있습니다. 유형별 차이에 대한 설명은 <a href="/guide/public-institution-types/">공기업·준정부기관·기타공공기관의 차이</a>를 참고하세요.</p>

    <h2 id="industry">산업군별 비교</h2>
    ${tbl(['산업군', '기관 수', '초봉 중앙값', '평균연봉 중앙값', '초봉 1위 기관'],
      indRows.map(g => [`<a href="/orgs/?industry=${encodeURIComponent(g.key)}">${escHtml(g.key)}</a>`, g.count + '개', fmt(Math.round(g.medStart)), fmt(Math.round(g.medAvg)), g.topStart ? link(g.topStart) : '-']), 1)}
    <p>산업군 이름을 누르면 해당 산업군의 기관을 초봉 순으로 볼 수 있습니다. 산업군마다 연봉이 다른 이유는 <a href="/guide/salary-by-industry/">산업군별 공공기관 연봉 비교</a>에서 설명했습니다.</p>

    <h2>본사 지역별 비교</h2>
    ${tbl(['지역', '기관 수', '초봉 중앙값', '평균연봉 중앙값'],
      regRows.map(g => [`<a href="/orgs/?region=${encodeURIComponent(g.key)}&sort=start">${escHtml(g.key)}</a>`, g.count + '개', fmt(Math.round(g.medStart)), fmt(Math.round(g.medAvg))]), 1)}
    <p>수도권의 중앙값이 낮게 나오는 것은 서울에 규모가 작은 재단·협회형 기관이 많이 남아 있고, 연봉이 높은 대형 공기업 다수가 지방 혁신도시로 이전했기 때문입니다. 지역별 분포는 <a href="/guide/regional-headquarters/">지역별 공공기관 본사 분포</a>에서 더 자세히 볼 수 있습니다.</p>

    <h2 id="starting">초봉 순위 TOP ${TOP}</h2>
    ${tbl(['순위', '기관', '유형', '초봉', '평균연봉', '근속'],
      S.byStart.slice(0, TOP).map((o, i) => [i + 1, link(o), escHtml(typeLabel(o.type)), fmt(o.startingSalary), o.avgSalary ? fmt(o.avgSalary) : '-', o.avgYears ? o.avgYears + '년' : '-']), 3)}

    <h2 id="average">평균연봉 순위 TOP ${TOP}</h2>
    ${tbl(['순위', '기관', '유형', '평균연봉', '초봉', '근속'],
      S.byAvg.slice(0, TOP).map((o, i) => [i + 1, link(o), escHtml(typeLabel(o.type)), fmt(o.avgSalary), o.startingSalary > 0 ? fmt(o.startingSalary) : '-', o.avgYears ? o.avgYears + '년' : '-']), 3)}
    <p>평균연봉 상위 기관의 '근속' 열을 보면 대부분 근속연수가 전체 중앙값(${S.medYears.toFixed(1)}년)보다 깁니다. 평균연봉 순위는 임금 수준과 직원 구성이 함께 반영된 결과라는 점을 염두에 두어야 합니다.</p>

    <h2 id="gap">초봉 대비 평균연봉 격차가 큰 기관</h2>
    <p>초봉에 비해 평균연봉이 얼마나 높은지를 나타낸 비율입니다. 격차가 크다는 것은 연차가 쌓일수록 임금이 가파르게 오르거나, 장기 근속자가 많다는 뜻입니다.</p>
    ${tbl(['순위', '기관', '초봉', '평균연봉', '격차', '근속'],
      gapOrgs.slice(0, 15).map((g, i) => [i + 1, link(g.o), fmt(g.o.startingSalary), fmt(g.o.avgSalary), '+' + g.gap.toFixed(0) + '%', g.o.avgYears ? g.o.avgYears + '년' : '-']), 2)}

    <h2 id="years">평균 근속연수가 긴 기관</h2>
    ${tbl(['순위', '기관', '유형', '근속연수', '평균연봉'],
      S.byYears.slice(0, 15).map((o, i) => [i + 1, link(o), escHtml(typeLabel(o.type)), o.avgYears + '년', fmt(o.avgSalary)]), 3)}
    <p>근속연수는 '오래 다닐 만한 직장인가'를 보여 주는 간접 지표로 자주 쓰입니다. 다만 설립된 지 오래되지 않은 기관이나 최근 몇 년간 채용을 크게 늘린 기관은 근속연수가 짧게 나오므로, 숫자가 작다고 해서 이직이 잦다고 단정할 수는 없습니다.</p>

    <h2>이 순위를 볼 때 주의할 점</h2>
    <ul>
      <li>공시된 초임은 대졸 사무직 신입 기준입니다. 고졸·기술직·연구직·공무직은 보수 체계가 다를 수 있습니다.</li>
      <li>세전 금액이며 성과상여금이 포함되어 있습니다. 공기업·준정부기관은 <a href="/guide/management-evaluation/">경영평가 등급</a>에 따라 해마다 달라질 수 있습니다.</li>
      <li>당해 연도 수치는 예산 기준이어서 결산 이후 바뀔 수 있습니다.</li>
      <li>공지도에 수록된 ${S.total}개 기관 기준의 순위이며, 전체 공공기관을 빠짐없이 포함한 것은 아닙니다.</li>
    </ul>
    <p>공시 항목의 정확한 의미와 비교 방법은 <a href="/guide/alio-salary-disclosure/">ALIO 연봉 공시 읽는 법</a>에 정리해 두었습니다.</p>
  </div>`;

  write('salary', shell({
    title: `공공기관 연봉 순위 — 초봉·평균연봉 TOP ${TOP}과 유형·산업군별 비교 | 공지도`,
    desc: `${S.total}개 공공기관의 ALIO 공시 초봉·평균연봉 순위. 초봉 중앙값 ${fmt(Math.round(S.medStart))}만원, 평균연봉 중앙값 ${fmt(Math.round(S.medAvg))}만원. 유형·산업군·지역별 비교와 읽는 법까지 정리했습니다.`,
    pathname: '/salary/',
    active: 'salary',
    crumbs: [{ name: '연봉 순위' }],
    body,
    jsonld: {
      '@context': 'https://schema.org', '@type': 'Article', inLanguage: 'ko',
      headline: `공공기관 연봉 순위 — ${S.total}개 기관 초봉·평균연봉 분석`,
      dateModified: TODAY, datePublished: '2026-11-15',
      author: { '@type': 'Organization', name: '공지도', url: BASE_URL + '/about/' },
      publisher: { '@type': 'Organization', name: '공지도', url: BASE_URL },
      mainEntityOfPage: BASE_URL + '/salary/',
    },
  }));
}

// 다른 생성기·index.html이 가이드 목록을 쓸 수 있도록 메타만 따로 저장
fs.writeFileSync(path.join(ROOT, 'guide', 'articles.json'),
  JSON.stringify(articles.map(a => ({ slug: a.slug, title: a.title, desc: a.desc, tag: a.tag, published: PUBLISHED[a.slug] || TODAY })), null, 2), 'utf8');
fs.writeFileSync(path.join(ROOT, 'insight', 'articles.json'),
  JSON.stringify(news.map(a => ({ slug: a.slug, title: a.title, desc: a.desc, tag: a.tag, image: a.image || null, imageAlt: a.imageAlt || null, published: PUBLISHED[a.slug] || TODAY })), null, 2), 'utf8');

const n = L.writeSitemap();
console.log(`✅ 가이드 ${articles.length}편 + 인사이트 소식 ${news.length}편 + /guide/ + /orgs/ + /salary/ 생성`);
console.log(`🗺 sitemap.xml: ${n}개 URL`);
