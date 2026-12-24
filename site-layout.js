// site-layout.js
// 정적 페이지 생성기(generate-org-pages.js / generate-gov-pages.js / generate-content-pages.js)가
// 공통으로 쓰는 헤더·푸터·통계·사이트맵 모듈.
// 사이트 전체가 같은 내비게이션과 푸터를 갖도록 여기 한 곳에서만 정의한다.

const fs   = require('fs');
const path = require('path');

const BASE_URL = 'https://govmap.kr';
const TODAY    = new Date().toISOString().split('T')[0];
const ROOT     = __dirname;

// ── 데이터 로드 ───────────────────────────────────────────────
function loadOrgs() {
  const src = fs.readFileSync(path.join(ROOT, 'data-orgs.js'), 'utf8');
  eval(src.replace('const ORGS = ', 'global.ORGS = '));
  return global.ORGS;
}

// DESC_EXPANDED.md에 남아 있는 기관 = 설명문만 보강됐고 주소·지사·시험과목은 아직
// 채용공고 원문과 대조하지 못한 기관. 이 기관들의 시험과목·지사 수는 통계와 분석 문장의
// 근거로 쓰지 않는다(전면 업데이트 후 목록에서 지우면 자동으로 '검증 완료'로 바뀐다).
let _unverified = null;
function unverifiedNames() {
  if (_unverified) return _unverified;
  const p = path.join(ROOT, 'DESC_EXPANDED.md');
  _unverified = new Set();
  if (fs.existsSync(p)) {
    fs.readFileSync(p, 'utf8').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*-\s+(.+?)\s*$/);
      if (m) _unverified.add(m[1]);
    });
  }
  return _unverified;
}
const isVerified = o => !unverifiedNames().has(o.name);

// ── 유틸 ─────────────────────────────────────────────────────
function escHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const fmt = n => Number(n).toLocaleString('ko-KR');
const man = n => (n ? fmt(n) + '만원' : '-');
const orgUrl = name => `/orgs/${encodeURIComponent(name)}/`;
const typeLabel = t => (t === '준정부' ? '준정부기관' : t);

function median(arr) {
  const a = arr.filter(v => typeof v === 'number' && v > 0).sort((x, y) => x - y);
  if (!a.length) return 0;
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
function mean(arr) {
  const a = arr.filter(v => typeof v === 'number' && v > 0);
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
}

// data-orgs.js에 표기가 섞여 있는 값(경기권·대전·충청, IT-통신 등)을 통계용으로만 정규화한다.
// 원본 데이터는 건드리지 않는다.
function normRegion(r) {
  if (r === '경기권') return '수도권';
  if (r === '대전·충청') return '충청권';
  return r || '기타';
}
function normIndustry(i) {
  if (i === 'IT-통신') return 'IT·통신';
  if (i === '보건·의료') return '복지·보건';
  return i || '기타';
}

// 주소 → 시도 / 시군
const SIDO_MAP = {
  '서울특별시': '서울', '부산광역시': '부산', '대구광역시': '대구', '인천광역시': '인천',
  '광주광역시': '광주', '대전광역시': '대전', '울산광역시': '울산', '세종특별자치시': '세종',
  '경기도': '경기', '강원도': '강원', '강원특별자치도': '강원', '충청북도': '충북', '충청남도': '충남',
  '전라북도': '전북', '전북특별자치도': '전북', '전라남도': '전남', '경상북도': '경북', '경상남도': '경남',
  '제주도': '제주', '제주특별자치도': '제주', '세종시': '세종', '서울시': '서울', '부산시': '부산',
  '대구시': '대구', '인천시': '인천', '광주시': '광주', '대전시': '대전', '울산시': '울산',
};
const SIDO_SET = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종',
  '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주']);
const METRO = new Set(['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종']);

function locate(addr) {
  const tok = String(addr || '').trim().split(/\s+/);
  let sido = SIDO_MAP[tok[0]] || tok[0] || '';
  if (!SIDO_SET.has(sido)) return { sido: '', city: '' };
  if (METRO.has(sido)) return { sido, city: sido };
  const second = (tok[1] || '').replace(/(특례시|시|군)$/, '');
  return { sido, city: second || sido };
}

// ── 사이트 전체 통계 ──────────────────────────────────────────
function buildStats(ORGS) {
  const withStart = ORGS.filter(o => o.startingSalary > 0);
  const withAvg   = ORGS.filter(o => o.avgSalary > 0);
  const withYears = ORGS.filter(o => o.avgYears > 0);
  const byStart = [...withStart].sort((a, b) => b.startingSalary - a.startingSalary);
  const byAvg   = [...withAvg].sort((a, b) => b.avgSalary - a.avgSalary);
  const byYears = [...withYears].sort((a, b) => b.avgYears - a.avgYears);

  function groupBy(keyFn) {
    const m = new Map();
    ORGS.forEach(o => { const k = keyFn(o); if (!m.has(k)) m.set(k, []); m.get(k).push(o); });
    return [...m.entries()].map(([key, list]) => ({
      key, list, count: list.length,
      medStart: median(list.map(o => o.startingSalary)),
      medAvg:   median(list.map(o => o.avgSalary)),
      medYears: median(list.map(o => o.avgYears)),
      topStart: [...list].filter(o => o.startingSalary > 0).sort((a, b) => b.startingSalary - a.startingSalary)[0],
    }));
  }

  // 시험과목 통계는 채용공고 대조가 끝난 기관만으로 낸다
  const verified = ORGS.filter(isVerified);
  const ncsFreq = {};
  let ncsOrgs = 0;
  verified.forEach(o => {
    const set = new Set(o.ncs || []);
    if (set.size) ncsOrgs++;
    set.forEach(n => { ncsFreq[n] = (ncsFreq[n] || 0) + 1; });
  });

  const branchCount = o => (o.allBranches && o.allBranches.length
    ? o.allBranches.reduce((s, g) => s + g.items.length, 0)
    : (o.branches || []).length);

  return {
    total: ORGS.length,
    withStart, withAvg, withYears, byStart, byAvg, byYears,
    medStart: median(ORGS.map(o => o.startingSalary)),
    medAvg:   median(ORGS.map(o => o.avgSalary)),
    medYears: median(ORGS.map(o => o.avgYears)),
    meanStart: mean(ORGS.map(o => o.startingSalary)),
    meanAvg:   mean(ORGS.map(o => o.avgSalary)),
    byType:     groupBy(o => o.type),
    byIndustry: groupBy(o => normIndustry(o.industry)),
    byRegion:   groupBy(o => normRegion(o.region)),
    bySido:     groupBy(o => locate(o.address).sido || '기타'),
    byCity:     groupBy(o => locate(o.address).city || '기타'),
    ncsFreq, ncsOrgs, branchCount, verified,
  };
}

// ── 공통 CSS ─────────────────────────────────────────────────
// 데스크탑은 메인 화면(index.html .nav-bar)과 같은 메뉴를 같은 위치에 보여 준다. 한쪽을 바꾸면 다른 쪽도 바꿀 것.
// only: 'pc'는 데스크탑 전용, 'm'은 모바일 전용
const NAV_ITEMS = [
  { key: 'map',     label: '지도',       href: '/', only: 'm' },
  { key: 'company', label: '공기업',     href: '/', only: 'pc' },
  { key: 'gov',     label: '정부기관',   href: '/gov/', only: 'pc' },
  { key: 'insight', label: '인사이트',   href: '/?tab=insight', only: 'pc', sepAfter: true },
  { key: 'orgs',   label: '기관 목록',   href: '/orgs/' },
  { key: 'salary', label: '연봉 순위',   href: '/salary/' },
  { key: 'eval',   label: '경영평가',    href: '/eval/' },
  { key: 'guide',  label: '취업 가이드', href: '/guide/' },
  { key: 'about',  label: '소개',        href: '/about/' },
];

// 헤더(로고+메뉴)와 푸터 스타일. 각 생성기의 <style> 안에 그대로 붙여 쓴다.
const LAYOUT_CSS = `
    .site-header { background: #fff; border-bottom: 1px solid #e5e7eb; position: sticky; top: 0; z-index: 10;
                   display: block; height: auto; padding: 0; }
    .site-header-inner { max-width: 1080px; margin: 0 auto; padding: 0 16px; min-height: 60px;
                         display: flex; align-items: center; gap: 20px; }
    .logo { font-size: 17px; font-weight: 800; color: #03c75a; letter-spacing: -0.3px; flex-shrink: 0; text-decoration: none; }
    .logo span { color: #1f2937; }
    .site-nav { display: flex; gap: 4px; overflow-x: auto; -webkit-overflow-scrolling: touch;
                scrollbar-width: none; margin-left: auto; }
    .site-nav::-webkit-scrollbar { display: none; }
    .site-nav a { font-size: 14px; font-weight: 600; color: #4b5563; padding: 8px 12px; border-radius: 8px;
                  white-space: nowrap; text-decoration: none; }
    .site-nav a:hover { background: #f3f4f6; color: #111827; }
    .site-nav a.on { color: #047857; background: #ecfdf5; }
    .site-nav .pc, .site-nav .sep { display: none; }
    @media (min-width: 769px) {
      /* 메인 화면 메뉴바와 같은 폭·간격. 100vw = 스크롤바가 있어도 메뉴 위치가 밀리지 않게 */
      .site-header { overflow: hidden; }
      .site-header-inner { width: 100vw; max-width: none; height: 60px; padding: 0 24px; gap: 4px; }
      .site-header .logo { font-size: 17px; font-weight: 800; line-height: normal; }
      .site-nav { align-items: center; overflow: visible; }
      .site-nav a { color: #6b7280; line-height: normal; }
      .site-nav a.pc { display: block; padding: 8px 14px; }
      .site-nav a.m { display: none; }
      .site-nav .sep { display: block; width: 1px; height: 18px; background: #e5e7eb; margin: 0 8px; flex-shrink: 0; }
      .site-nav a:hover { color: #1f2937; }
      .site-nav a.on { color: #03c75a; background: #f0fdf4; }
    }
    @media (min-width: 769px) and (max-width: 1100px) {
      .site-nav a:not(.pc) { padding: 8px; font-size: 13px; }
      .site-nav .sep { margin: 0 4px; }
    }
    @media (max-width: 640px) {
      .site-header { position: static; }
      .site-header-inner { flex-wrap: wrap; gap: 0; padding: 0 12px; }
      .logo { height: 48px; display: flex; align-items: center; }
      .site-nav { width: 100%; margin-left: -6px; padding-bottom: 8px; }
      .site-nav a { font-size: 13px; padding: 6px 10px; }
    }
    .site-footer { text-align: center; font-size: 12px; color: #6b7280; line-height: 1.8;
                   padding: 32px 16px 40px; border-top: 1px solid #e5e7eb; margin-top: 40px; background: #fff; }
    .site-footer a { color: #047857; text-decoration: none; }
    .site-footer a:hover { text-decoration: underline; }
    .site-footer .ft-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 14px; margin-bottom: 10px; font-size: 13px; }
`;

function siteHeader(active) {
  return `<header class="site-header">
  <div class="site-header-inner">
    <a class="logo" href="/">공<span>지도</span></a>
    <nav class="site-nav" aria-label="사이트 메뉴">
      ${NAV_ITEMS.map(n => {
        const on = n.key === active || (n.key === 'map' && active === 'gov');
        const cls = [n.only, on && 'on'].filter(Boolean).join(' ');
        return `<a href="${n.href}"${cls ? ` class="${cls}"` : ''}${on ? ' aria-current="page"' : ''}>${n.label}</a>${n.sepAfter ? '\n      <span class="sep" aria-hidden="true"></span>' : ''}`;
      }).join('\n      ')}
    </nav>
  </div>
</header>`;
}

function siteFooter(note) {
  return `<footer class="site-footer">
  <div class="ft-links">
    <a href="/">공공기관 지도</a>
    <a href="/orgs/">기관 목록</a>
    <a href="/salary/">연봉 순위</a>
    <a href="/eval/">경영평가</a>
    <a href="/guide/">취업 가이드</a>
    <a href="/about/">소개</a>
    <a href="/contact/">문의하기</a>
    <a href="/privacy/">개인정보처리방침</a>
    <a href="/terms/">이용약관</a>
  </div>
  <p>© 2026 공지도 — 공기업·공무원 취업 준비생을 위한 기관 정보 서비스</p>
  <p>${note || '연봉은 ALIO 공시, 시험과목은 각 기관 채용공고 기준입니다. 지원 전 반드시 최신 공고를 확인하세요.'}</p>
  <p>문의: <a href="mailto:acala8282@gmail.com">acala8282@gmail.com</a></p>
</footer>`;
}

// <head> 공통부 (애드센스 인증·GA)
function headCommon() {
  return `<meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link rel="preconnect" href="https://pagead2.googlesyndication.com" crossorigin>
  <link rel="preconnect" href="https://www.googletagmanager.com">
  <meta name="google-adsense-account" content="ca-pub-4864032615853020">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4864032615853020" crossorigin="anonymous"></script>
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-5Y011TCG81"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-5Y011TCG81');
  </script>`;
}

// ── sitemap.xml ──────────────────────────────────────────────
// 어느 생성기를 돌리든 항상 전체 사이트 기준으로 다시 쓴다(생성기끼리 서로 덮어쓰던 문제 방지).
function writeSitemap() {
  // sitemap.xml      = 구글에 색인시키려는 페이지만 (미업데이트 기관·정부기관 제외)
  // sitemap-all.xml  = 사이트 전체 (네이버 서치어드바이저 제출용)
  const urls = [];
  const add = (loc, priority, changefreq, thin) => urls.push({ loc, priority, changefreq, thin: !!thin });
  const skip = unverifiedNames();
  add('', '1.0', 'weekly');
  [['orgs/', '0.9'], ['salary/', '0.9'], ['guide/', '0.9'], ['insight/', '0.9'], ['eval/', '0.9'], ['about/', '0.5'],
   ['contact/', '0.3'], ['privacy/', '0.3'], ['terms/', '0.3']].forEach(([p, pr]) => {
    if (fs.existsSync(path.join(ROOT, p, 'index.html'))) add('/' + p, pr, 'monthly');
  });
  const scan = (dir, priority, isThin) => {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) return;
    fs.readdirSync(abs, { withFileTypes: true })
      .filter(d => d.isDirectory() && fs.existsSync(path.join(abs, d.name, 'index.html')))
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
      .forEach(d => add(`/${dir}/${encodeURIComponent(d.name)}/`, priority, 'monthly', isThin && isThin(d.name)));
  };
  scan('guide', '0.8');
  scan('insight', '0.8');   // 인사이트 글 (목록 페이지 /insight/는 위에서 추가)
  scan('orgs', '0.7', name => skip.has(name));
  scan('govs', '0.6', () => true);

  const render = list => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${list.map(u => `  <url>
    <loc>${BASE_URL}${u.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>\n`;
  const main = urls.filter(u => !u.thin);
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), render(main), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'sitemap-all.xml'), render(urls), 'utf8');
  return main.length;
}

module.exports = {
  BASE_URL, TODAY, ROOT, loadOrgs, escHtml, fmt, man, orgUrl, typeLabel, median, mean,
  normRegion, normIndustry, locate, buildStats, isVerified, unverifiedNames, NAV_ITEMS, LAYOUT_CSS, siteHeader, siteFooter,
  headCommon, writeSitemap,
};
