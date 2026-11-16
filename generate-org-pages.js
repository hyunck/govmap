// generate-org-pages.js
// data-orgs.js를 읽어 기관별 정적 HTML 페이지 생성 + sitemap.xml 업데이트
// 실행: node generate-org-pages.js

const fs   = require('fs');
const path = require('path');

// ── 데이터 로드 ───────────────────────────────────────────────
const filePath = path.join(__dirname, 'data-orgs.js');
const content  = fs.readFileSync(filePath, 'utf8');
eval(content.replace('const ORGS = ', 'global.ORGS = '));
const ORGS = global.ORGS;

// ── 출력 디렉터리 ─────────────────────────────────────────────
const ORGS_DIR  = path.join(__dirname, 'orgs');
const BASE_URL  = 'https://govmap.kr';
const TODAY     = new Date().toISOString().split('T')[0];

// 애드센스 사이트 승인 전까지는 광고 슬롯을 정적으로 숨김 (빈 여백 깜빡임 방지).
// 승인되면 true로 바꾸고 재실행하면 즉시 광고가 노출됨 — 코드 삭제 불필요.
const ADS_ENABLED = false;
// 애드센스 승인 대기가 길어져 임시로 카카오애드핏 배너를 병행 게재 (세션14).
// 애드센스가 나중에 승인되면 이 플래그를 false로 내리고 ADS_ENABLED를 true로 올리면 됨 —
// 두 네트워크를 동시에 켜지 않도록 주의(같은 자리에 광고가 두 번 뜨게 됨).
const KAKAO_ADS_ENABLED = true;

if (!fs.existsSync(ORGS_DIR)) fs.mkdirSync(ORGS_DIR);

// 헤더·푸터·통계·사이트맵은 site-layout.js 한 곳에서 관리 (가이드·연봉 페이지와 공용)
const L = require('./site-layout.js');
const STATS = L.buildStats(ORGS);
const rankOf = (list, org) => list.findIndex(o => o.id === org.id) + 1;

// ── 유틸 ─────────────────────────────────────────────────────
const regionLabel = {
  '수도권':'수도권', '경상권':'경상권', '충청권':'충청권',
  '전라권':'전라권', '강원권':'강원권', '제주권':'제주권'
};
const typeColor = {
  '공기업':   '#2563eb',
  '준정부':   '#7c3aed',
  '기타공공기관': '#059669',
  '비공공기관': '#6b7280'
};
const typeBadge = {
  '공기업':   '공기업',
  '준정부':   '준정부',
  '기타공공기관': '기타공공기관',
  '비공공기관': '비공공기관'
};

function escHtml(s) {
  return String(s || '')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;')
    .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function salary(n) { if (n === 0) return '공시 정보 없음'; return n ? n.toLocaleString('ko-KR') + '만원' : '-'; }

function cityFromAddress(addr) {
  if (!addr) return '';
  const metros = ['서울','부산','대구','인천','광주','대전','울산'];
  for (const m of metros) { if (addr.startsWith(m)) return m; }
  if (addr.startsWith('세종')) return '세종';
  const m2 = addr.match(/(?:도|특별자치도)\s+([가-힣]+(?:시|군))/);
  if (m2) return m2[1].replace(/[시군]$/, '');
  return '';
}

// ── 관련 기관 ───────────────────────────────────────────────
// 예전에는 같은 유형에서 무작위 6개를 뽑아, 재생성할 때마다 344개 페이지가 전부 바뀌고
// 기관과 무관한 링크가 걸렸다. 지금은 "본사가 같은 도시인 기관"을 초봉이 가까운 순으로
// 보여 주고, 모자라면 같은 산업군에서 채운다.
function getRelated(org) {
  const city = L.locate(org.address).city;
  const dist = o => Math.abs((o.startingSalary || 0) - (org.startingSalary || 0));
  const others = ORGS.filter(o => o.id !== org.id);
  const sameCity = others.filter(o => city && L.locate(o.address).city === city).sort((a, b) => dist(a) - dist(b));
  const picked = sameCity.slice(0, 6);
  if (picked.length < 6) {
    const ind = L.normIndustry(org.industry);
    others.filter(o => !picked.includes(o) && L.normIndustry(o.industry) === ind)
      .sort((a, b) => dist(a) - dist(b))
      .slice(0, 6 - picked.length).forEach(o => picked.push(o));
  }
  return { city, list: picked, sameCityCount: sameCity.length };
}

// ── HTML 생성 ─────────────────────────────────────────────────
function buildPage(org) {
  const color   = typeColor[org.type] || '#2563eb';
  const badge   = typeBadge[org.type] || org.type;
  const relatedInfo = getRelated(org);
  const related = relatedInfo.list;
  const verified = L.isVerified(org);

  // 같은 업종 신입연봉 순위 (연봉 데이터 있는 기관만)
  const industryPeers = ORGS
    .filter(o => o.industry === org.industry && o.startingSalary)
    .sort((a, b) => b.startingSalary - a.startingSalary);
  const industryRank = industryPeers.findIndex(o => o.id === org.id) + 1;

  // 업종 내 비교 코멘트 — 기관마다 실제 수치가 다르게 들어가는 자동 생성 해설 문장
  // (순위표가 344개 페이지에서 구조만 반복되는 근사 중복 콘텐츠로 보이는 것을 완화하기 위함)
  function buildRankComment() {
    if (industryPeers.length <= 1) return '';
    const total = industryPeers.length;
    const peersWithYears = industryPeers.filter(o => o.avgYears);
    const industryAvgYears = peersWithYears.length
      ? peersWithYears.reduce((s, o) => s + o.avgYears, 0) / peersWithYears.length
      : null;
    const yearsDiff = (org.avgYears && industryAvgYears) ? org.avgYears - industryAvgYears : null;

    const pct = industryRank / total;
    let rankPhrase;
    if (industryRank === 1) rankPhrase = `${escHtml(org.industry)} 산업군 ${total}개 기관 중 신입연봉 1위`;
    else if (pct <= 0.3) rankPhrase = `${escHtml(org.industry)} 산업군 ${total}개 기관 중 신입연봉 상위권(${industryRank}위)`;
    else if (pct >= 0.7) rankPhrase = `${escHtml(org.industry)} 산업군 ${total}개 기관 중 신입연봉 하위권(${industryRank}위)`;
    else rankPhrase = `${escHtml(org.industry)} 산업군 ${total}개 기관 중 신입연봉 중위권(${industryRank}위)`;

    let yearsPhrase;
    if (yearsDiff !== null && Math.abs(yearsDiff) >= 0.5) {
      yearsPhrase = yearsDiff > 0
        ? `, 평균 근속연수는 업종 평균(${industryAvgYears.toFixed(1)}년)보다 ${Math.abs(yearsDiff).toFixed(1)}년 길어 장기 재직자 비중이 높은 편입니다.`
        : `, 평균 근속연수는 업종 평균(${industryAvgYears.toFixed(1)}년)보다 ${Math.abs(yearsDiff).toFixed(1)}년 짧은 편입니다.`;
    } else {
      yearsPhrase = '입니다.';
    }

    return `<p style="font-size:13px;color:#6b7280;line-height:1.6;margin-bottom:14px;">${rankPhrase}${yearsPhrase}</p>`;
  }
  const rankComment = buildRankComment();
  // 같은 산업군 페이지 수십 장에 똑같은 표가 통째로 들어가던 것을 줄인다. 전체 순위는 /orgs/ 한 곳에서 제공.
  const rankRows = industryPeers
    .map((p, i) => ({ p, i }))
    .filter(({ i }) => i < 3 || Math.abs(i - (industryRank - 1)) <= 2);

  // 세로 막대 그래프용 히스토리 (나중에 org.startingSalaryHistory / avgSalaryHistory 필드 추가 예정)
  const CHART_PX = 100;
  const startHist = (org.startingSalaryHistory && org.startingSalaryHistory.length)
    ? org.startingSalaryHistory
    : (org.startingSalary ? [{ year: 2025, val: org.startingSalary }] : []);
  const avgHist = (org.avgSalaryHistory && org.avgSalaryHistory.length)
    ? org.avgSalaryHistory
    : (org.avgSalary ? [{ year: 2025, val: org.avgSalary }] : []);
  const startHistMax = startHist.length ? Math.max(...startHist.map(d => d.val)) : 1;
  const avgHistMax   = avgHist.length   ? Math.max(...avgHist.map(d => d.val))   : 1;
  const startBarsHtml = startHist.map(d =>
    `<div class="vc-col">
       <div class="vc-col-inner">
         <div class="vc-val-tag">${d.val.toLocaleString('ko-KR')}</div>
         <div class="vc-bar ${d.year === 2025 ? 'vc-bar-current-start' : 'vc-bar-start'}" style="height:${Math.round(d.val/startHistMax*CHART_PX)}px"></div>
       </div>
       <div class="vc-year-tag${d.year === 2025 ? ' vc-year-current' : ''}">${d.year}년</div>
     </div>`).join('');
  const avgBarsHtml = avgHist.map(d =>
    `<div class="vc-col">
       <div class="vc-col-inner">
         <div class="vc-val-tag">${d.val.toLocaleString('ko-KR')}</div>
         <div class="vc-bar ${d.year === 2025 ? 'vc-bar-current-avg' : 'vc-bar-avg'}" style="height:${Math.round(d.val/avgHistMax*CHART_PX)}px"></div>
       </div>
       <div class="vc-year-tag${d.year === 2025 ? ' vc-year-current' : ''}">${d.year}년</div>
     </div>`).join('');

  // 초봉↔평균연봉 격차 문장 — 342/344 기관에서 계산 가능한, 실제 수치 기반 통찰.
  // 임계값(61/80/101%)은 344개 기관 전체 격차%의 p25/p50/p75 실측값
  function buildSalaryGapComment() {
    if (!org.startingSalary || !org.avgSalary || org.startingSalary <= 0) return '';
    const gapPct = (org.avgSalary - org.startingSalary) / org.startingSalary * 100;
    const tier = gapPct >= 101 ? '매우 큰 편' : gapPct >= 80 ? '큰 편' : gapPct >= 61 ? '평균적인 수준' : '작은 편';
    return `평균연봉이 초봉보다 ${gapPct.toFixed(0)}% 높아, 연차가 쌓일수록 임금이 상승하는 폭이 ${tier}입니다.`;
  }
  const salaryGapComment = buildSalaryGapComment();

  // 초봉 4개년 추이(연평균 성장률) 문장 — 연봉 히스토리 있는 100/344 기관에서만 표시.
  // 임계값(3.6/0.3%)은 히스토리 보유 기관 CAGR의 p75 실측값 기준
  function buildSalaryTrendComment() {
    if (startHist.length < 2) return '';
    const first = startHist[0], last = startHist[startHist.length - 1];
    const years = last.year - first.year;
    if (years <= 0 || first.val <= 0) return '';
    const cagr = (Math.pow(last.val / first.val, 1 / years) - 1) * 100;
    if (cagr >= 3.6) return `최근 ${years}년간(${first.year}→${last.year}) 초봉이 연평균 ${cagr.toFixed(1)}%씩 상승해 증가세가 뚜렷합니다.`;
    if (cagr > 0.3) return `최근 ${years}년간(${first.year}→${last.year}) 초봉이 연평균 ${cagr.toFixed(1)}%씩 완만하게 상승했습니다.`;
    if (cagr >= -0.3) return `최근 ${years}년간(${first.year}→${last.year}) 초봉이 거의 변동 없이 유지되고 있습니다.`;
    return `최근 ${years}년간(${first.year}→${last.year}) 초봉이 연평균 ${Math.abs(cagr).toFixed(1)}%씩 감소하는 추세입니다.`;
  }
  const salaryTrendComment = buildSalaryTrendComment();
  const salaryInsightHtml = (salaryGapComment || salaryTrendComment)
    ? `<p class="vc-insight">${salaryGapComment}${salaryGapComment && salaryTrendComment ? ' ' : ''}${salaryTrendComment}</p>`
    : '';

  // 경영평가 등급 전년 대비 변동 문장 — evalGrade·prevEvalGrade 둘 다 있는 86/344 기관에서만 표시.
  // buildRankComment의 기존 S/A 전용 한 줄(우수 평가만 언급)을 상위호환하므로 그쪽 로직은 제거함
  function buildEvalTransitionComment() {
    if (!org.evalGrade || !org.prevEvalGrade) return '';
    const order = ['S', 'A', 'B', 'C', 'D', 'E'];
    const cur = order.indexOf(org.evalGrade), prev = order.indexOf(org.prevEvalGrade);
    const trend = cur < prev ? `전년(${org.prevEvalGrade}등급) 대비 등급이 상승했습니다`
      : cur > prev ? `전년(${org.prevEvalGrade}등급) 대비 등급이 하락했습니다`
      : `전년과 동일한 ${org.evalGrade}등급을 유지했습니다`;
    const bonusPhrase = (org.evalGrade === 'D' || org.evalGrade === 'E') ? '성과급은 미지급됩니다' : '성과급 지급 대상입니다';
    return `<p style="font-size:13px;color:#6b7280;line-height:1.6;margin-top:10px;">${org.evalYear || 2025}년도 경영평가에서 ${trend}, ${bonusPhrase}.</p>`;
  }
  const evalTransitionComment = buildEvalTransitionComment();

  // 전체 기관·같은 유형과의 비교. 업종 순위표만으로는 알 수 없는 "전체에서 어디쯤인가"를 보여 준다.
  function buildAnalysis() {
    if (!(org.startingSalary > 0) && !(org.avgSalary > 0)) return '';
    const typeG = STATS.byType.find(g => g.key === org.type);
    const tLabel = L.typeLabel(org.type);
    const sRank = org.startingSalary > 0 ? rankOf(STATS.byStart, org) : 0;
    const aRank = org.avgSalary > 0 ? rankOf(STATS.byAvg, org) : 0;
    const yRank = org.avgYears > 0 ? rankOf(STATS.byYears, org) : 0;
    const topPct = (rank, total) => { const p = Math.max(1, Math.round(rank / total * 100)); return p <= 50 ? '상위 ' + p + '%' : '하위 ' + Math.max(1, Math.round((total - rank + 1) / total * 100)) + '%'; };
    const diffStr = (v, base) => {
      const d = Math.round(v - base);
      if (Math.abs(d) < 30) return '거의 같은 수준';
      return d > 0 ? `${L.fmt(d)}만원 높고` : `${L.fmt(-d)}만원 낮고`;
    };
    const sent = [];
    if (sRank) {
      sent.push(`${escHtml(org.name)}의 신입 초봉 ${salary(org.startingSalary)}은 초봉이 공시된 ${STATS.byStart.length}개 공공기관 가운데 <strong>${sRank}위(${topPct(sRank, STATS.byStart.length)})</strong>입니다.`);
      const d = Math.round(org.startingSalary - STATS.medStart);
      const dt = typeG ? Math.round(org.startingSalary - typeG.medStart) : null;
      let cmp = `전체 중앙값(${salary(Math.round(STATS.medStart))})보다 ${Math.abs(d) < 30 ? '크게 다르지 않고' : d > 0 ? L.fmt(d) + '만원 높고' : L.fmt(-d) + '만원 낮고'}`;
      if (dt !== null && typeG.count >= 5) cmp += `, 같은 ${escHtml(tLabel)} ${typeG.count}곳의 중앙값(${salary(Math.round(typeG.medStart))})과 비교하면 ${Math.abs(dt) < 30 ? '비슷한 수준입니다' : dt > 0 ? L.fmt(dt) + '만원 높습니다' : L.fmt(-dt) + '만원 낮습니다'}.`;
      else cmp = cmp.replace(/고$/, '습니다.').replace('않습니다.', '않습니다.');
      sent.push(cmp);
    }
    if (aRank) {
      let t = `평균연봉은 ${STATS.byAvg.length}개 기관 중 <strong>${aRank}위</strong>`;
      if (yRank) {
        const yd = org.avgYears - STATS.medYears;
        t += `이고, 평균 근속연수 ${org.avgYears}년은 전체 중앙값(${STATS.medYears.toFixed(1)}년)보다 ${Math.abs(yd) < 0.5 ? '비슷합니다' : yd > 0 ? yd.toFixed(1) + '년 깁니다' : (-yd).toFixed(1) + '년 짧습니다'}.`;
        // 초봉 순위와 평균연봉 순위가 크게 어긋나면 그 이유를 근속연수로 풀어 준다
        if (sRank && Math.abs(sRank - aRank) >= 60) {
          if (aRank < sRank && yd > 1) t += ' 초봉 순위보다 평균연봉 순위가 높은 것은 장기 근속자가 많은 영향이 큽니다.';
          else if (aRank > sRank && yd < -1) t += ' 초봉 순위에 비해 평균연봉 순위가 낮은 것은 근속연수가 짧은 직원이 많기 때문으로, 임금 수준 자체가 낮다는 뜻은 아닙니다.';
          else if (aRank < sRank) t += ' 초봉에 비해 평균연봉 순위가 높아, 연차가 쌓일수록 임금이 가파르게 오르는 구조로 볼 수 있습니다.';
          else t += ' 초봉에 비해 평균연봉 순위가 낮아, 입사 후 임금 상승 폭은 상대적으로 완만한 편입니다.';
        }
      } else t += '입니다.';
      sent.push(t);
    }
    const row = (label, mine, type, all) => `<tr><td>${label}</td><td><strong>${mine}</strong></td><td>${type}</td><td>${all}</td></tr>`;
    const table = `<table style="margin-top:14px">
      <thead><tr><th>항목</th><th>${escHtml(org.shortName || '이 기관')}</th><th>${escHtml(tLabel)} 중앙값</th><th>전체 중앙값</th></tr></thead>
      <tbody>
        ${row('신입 초봉', salary(org.startingSalary), typeG ? salary(Math.round(typeG.medStart)) : '-', salary(Math.round(STATS.medStart)))}
        ${row('평균 연봉', salary(org.avgSalary), typeG ? salary(Math.round(typeG.medAvg)) : '-', salary(Math.round(STATS.medAvg)))}
        ${org.avgYears ? row('평균 근속연수', org.avgYears + '년', typeG ? typeG.medYears.toFixed(1) + '년' : '-', STATS.medYears.toFixed(1) + '년') : ''}
      </tbody>
    </table>`;
    return `<div class="card">
    <div class="card-title">전체 공공기관과 비교</div>
    <p style="font-size:14px;color:#374151;line-height:1.75;">${sent.join(' ')}</p>
    ${table}
    <p style="font-size:12px;color:#6b7280;line-height:1.6;margin-top:10px;">평균연봉은 근속연수의 영향을 크게 받습니다. 읽는 방법은 <a class="tl" href="/guide/alio-salary-disclosure/">ALIO 연봉 공시 읽는 법</a>, 전체 순위는 <a class="tl" href="/salary/">공공기관 연봉 순위</a>에서 확인하세요.</p>
  </div>`;
  }
  const analysisHtml = buildAnalysis();

  // NCS 영역 해설 — 채용공고 대조가 끝난 기관에만. 이 기관이 보는 영역이 다른 기관에서도
  // 흔한 영역인지(= 준비한 것을 다른 곳에도 쓸 수 있는지)를 실제 출제 비율로 알려 준다.
  function buildNcsComment() {
    if (!verified) return '';
    const mods = [...new Set(org.ncs || [])].filter(m => STATS.ncsFreq[m]);
    if (mods.length < 2) return '';
    const share = m => Math.round(STATS.ncsFreq[m] / STATS.ncsOrgs * 100);
    const sorted = [...mods].sort((a, b) => share(b) - share(a));
    const common = sorted.filter(m => share(m) >= 70), rare = sorted.filter(m => share(m) < 30);
    const parts = [`필기에서 ${mods.length}개 영역을 평가합니다.`];
    if (common.length) parts.push(`${common.map(m => `${escHtml(m)}(${share(m)}%)`).join(', ')}은 공고를 확인한 ${STATS.ncsOrgs}개 기관 대부분이 함께 평가하는 영역이어서 다른 기관 준비와 겹칩니다.`);
    if (rare.length) parts.push(`${rare.map(m => `${escHtml(m)}(${share(m)}%)`).join(', ')}은 평가하는 기관이 적은 영역이므로 이 기관을 목표로 할 때 따로 준비해야 합니다.`);
    else if (common.length === mods.length) parts.push('드물게 출제되는 영역이 없어, 공통 영역 위주로 준비한 지원자도 추가 부담 없이 응시할 수 있습니다.');
    return `<p style="font-size:13px;color:#4b5563;line-height:1.7;margin-top:14px;">${parts.join(' ')} <a class="tl" href="/guide/ncs-frequency/">NCS 영역별 출제 빈도 보기</a></p>`;
  }
  const ncsComment = buildNcsComment();

  // 시험과목을 아직 채용공고 원문과 대조하지 못한 기관에는 그 사실을 그대로 알린다
  const examCaution = verified ? '' : `<p class="caution">이 기관의 시험과목은 최근 채용공고 원문과의 대조를 아직 마치지 못한 참고용 정보입니다. 실제 평가 영역과 과목은 ${org.recruitUrl ? `<a class="tl" href="${escHtml(org.recruitUrl)}" target="_blank" rel="noopener">채용공고</a>` : '채용공고'}에서 반드시 확인하세요.</p>`;

  const ncsStr      = (org.ncs || []).join(', ');
  const examStr     = (org.examSubjects || []).join(', ');
  const majorDirs   = Object.keys(org.majorSubjects || {});
  const mainBiz     = (org.mainBusiness || []).join(' · ');
  const welStr      = (org.welfare || []).join(' · ');

  // NCS 직업기초능력 섹션: ncsOld(직렬별 구분) 우선, 없으면 ncs 단일 목록 — 본페이지(index.html)와 동일한 우선순위
  let ncsHtml = '';
  if (org.ncsOld && Object.keys(org.ncsOld).length > 0) {
    const sectorRows = Object.entries(org.ncsOld).map(([sector, items]) => `
      <div style="margin-bottom:10px;">
        <div style="font-size:13px;font-weight:700;color:#374151;margin-bottom:6px;">${escHtml(sector)}</div>
        <div class="tags">${items.map(n=>`<span class="tag tag-blue">${escHtml(n)}</span>`).join('')}</div>
      </div>`).join('');
    ncsHtml = `<div class="card">
    <div class="card-title">NCS 직업기초능력 시험과목 (직렬별)</div>
    ${sectorRows}
    ${examCaution}
  </div>`;
  } else if (ncsStr) {
    ncsHtml = `<div class="card">
    <div class="card-title">NCS 직업기초능력 시험과목</div>
    <div class="tags">
      ${(org.ncs||[]).map(n=>`<span class="tag tag-blue">${escHtml(n)}</span>`).join('')}
    </div>
    ${ncsComment}
    ${examCaution}
  </div>`;
  } else if (org.ncsNote) {
    ncsHtml = `<div class="card">
    <div class="card-title">필기전형</div>
    <p style="font-size:14px;color:#374151;line-height:1.6;">${escHtml(org.ncsNote)}</p>
  </div>`;
  }

  // totalBranchCount는 desc와 HTML 본문 모두에서 사용되므로 먼저 계산
  const totalBranchCount = (org.allBranches||[]).length > 0
    ? (org.allBranches||[]).reduce((s, g) => s + g.items.length, 0)
    : (org.branches || []).length;

  // 메타 description — 연봉/위치/발령지 각 검색 의도를 모두 커버하되 자연스럽게
  const city = cityFromAddress(org.address);
  const locationStr = city ? `${city}(${org.region})` : org.region;
  const branchSuffix = totalBranchCount > 1 ? ` 전국 ${totalBranchCount}개 지사·근무지를 지도로 확인.` : '';
  // 타이틀용 연봉 문자열 — "초봉"이 실제 최상위 검색 키워드이므로 숫자를 기관명 바로 뒤에 배치
  const fmtMan = n => n.toLocaleString('ko-KR');
  let titleSalary = '';
  if (org.startingSalary && org.avgSalary) titleSalary = ` 초봉 ${fmtMan(org.startingSalary)}·연봉 ${fmtMan(org.avgSalary)}만원 |`;
  else if (org.avgSalary) titleSalary = ` 연봉 ${fmtMan(org.avgSalary)}만원 |`;
  else if (org.startingSalary) titleSalary = ` 초봉 ${fmtMan(org.startingSalary)}만원 |`;
  const pageTitle = `${org.name}${titleSalary} 발령지·근무지 지도 - 공지도`;

  let desc;
  if (org.avgSalary) {
    desc = `${org.name}${org.startingSalary ? ` 초봉 ${salary(org.startingSalary)} ·` : ''} 평균연봉 ${salary(org.avgSalary)}`
      + (org.avgYears ? ` · 근속 ${org.avgYears}년` : '')
      + `. ${locationStr} 소재 ${org.type}.`
      + branchSuffix
      + ` 발령지·시험과목·NCS·채용 정보 한눈에.`;
  } else {
    desc = `${org.name}의 본사 위치 및${totalBranchCount > 1 ? ` 전국 ${totalBranchCount}개` : ''} 지사·근무지를 지도로 확인.`
      + ` ${locationStr} 소재 ${org.type}.`
      + (mainBiz ? ` ${(org.mainBusiness||[]).slice(0,2).join(', ')} 등 주요 사업.` : '')
      + ` 발령지·시험과목·채용 정보 한눈에.`;
  }

  // 직렬 + 전공 테이블 행
  const majorRows = majorDirs.map(dir =>
    `<tr><td>${escHtml(dir)}</td><td>${escHtml((org.majorSubjects||{})[dir])}</td></tr>`
  ).join('');

  // 지점 목록 (allBranches 그룹 우선, 없으면 branches flat)
  const allBranches = org.allBranches || [];
  const branchItems = (org.branches || []).map(b =>
    `<li><strong>${escHtml(b.name)}</strong> — ${escHtml(b.address)}</li>`
  ).join('');

  // 지사·사업소 그룹 구성 요약 문장 — 대량 주소 나열(예: 466개 사업소) 앞에 실제 그룹별
  // 개수를 바탕으로 한 서술 문장을 추가해, 페이지가 "표만 나열된 콘텐츠"로 보이는 것을
  // 완화하기 위함(업종 순위 코멘트=buildRankComment와 같은 취지). 그룹이 2개 미만이거나
  // 전부 1곳짜리 그룹이면(요약할 만한 분포가 없으면) 빈 문자열 반환
  function buildBranchSummary() {
    if (allBranches.length < 2) return '';
    const sorted = [...allBranches].sort((a, b) => b.items.length - a.items.length);
    const top = sorted.slice(0, 3).filter(g => g.items.length > 1);
    if (!top.length) return '';
    // 일부 groupName엔 이미 "(N개)"가 이름 자체에 포함돼 있어(예: "경기·인천 지사 (11개)")
    // 뒤에 개수를 또 붙이면 "(11개)(11곳)"처럼 중복돼 보임 — 끝의 괄호 표기를 지우고 통일된 형식으로 표시
    const cleanName = (name) => name.replace(/\s*\([^)]*\)\s*$/, '');
    const topStr = top.map(g => `${escHtml(cleanName(g.groupName))}(${g.items.length}곳)`).join(' · ');
    // top이 1개뿐이면 "순으로"(나열/순서 뉘앙스)가 어색해 다른 어미로 분기 — 조사 "에"는
    // 앞 명사에 바로 붙어야 하므로 공백 없이 이어붙임
    const tailPhrase = top.length > 1 ? ' 순으로 사업장이 많습니다.' : '에 사업장이 가장 많습니다.';
    return `<p style="font-size:13px;color:#6b7280;line-height:1.6;margin-bottom:12px;">전국 근무지는 <strong>${allBranches.length}개 그룹</strong>으로 나뉘며, 이 중 ${topStr}${tailPhrase}</p>`;
  }
  const branchSummary = buildBranchSummary();

  // 지사 현황 맥락 문단 — 규모·순환근무 정책·취업자 관점 시사점을 서술형 문장으로 제공해
  // 각 페이지가 "주소 나열"만이 아닌 실질적 정보를 담도록 함 (AdSense 콘텐츠 품질 개선 목적)
  function buildBranchContext() {
    const total = totalBranchCount;
    const rot = org.rotation;
    const groupCount = allBranches.length;
    const parts = [];

    // 규모 및 발령 시사점
    if (total <= 1) {
      parts.push(verified
        ? `본사 단일 사업장으로 운영되며, 별도 지방 발령 없이 본사 근무가 기본입니다.`
        : `현재 공지도에 등록된 사업장은 본사 한 곳입니다. 분원·지역사무소 유무는 아직 전수 확인 전이므로, 근무 예정지는 채용공고에서 확인하시기 바랍니다.`);
    } else if (total < 5) {
      // 소수 지사 — 총 개수는 이미 위 문장에 있으므로 추가 시사점만
      parts.push(`지사 수가 적어 발령 가능 근무지가 한정적이며, 지원 전 각 사업장 위치를 미리 확인하는 것을 권장합니다.`);
    } else if (total < 20) {
      parts.push(`전국 주요 지역에 사업장이 분포하며, 합격 후 발령지는 기관 사정에 따라 배정됩니다. 지원 전 각 근무지의 위치를 미리 확인하는 것이 좋습니다.`);
    } else if (total < 60) {
      parts.push(`전국 광역 단위로 사업장이 고르게 분포해, 합격 후 전국 어느 지역으로도 발령될 가능성이 있습니다. 거주지 이동 가능성을 입사 전에 미리 고려하는 것이 좋습니다.`);
    } else {
      parts.push(`전국 규모의 대형 기관으로, 합격 후 발령지는 기관 수요에 따라 전국 어느 지역이든 배정될 수 있습니다. 거주지 이동에 유연한 지원자에게 유리하며, 발령 희망 지역을 채용 과정에서 확인하는 것을 권장합니다.`);
    }

    // 순환근무 정책 (rotation 필드 있을 때만)
    if (rot) {
      if (rot.type === '전국순환') {
        parts.push(`인사 정책상 전국 순환 발령을 원칙으로 하며, 입사 후 수년 주기로 근무지가 변경됩니다.`);
      } else if (rot.type === '권역순환') {
        parts.push(`권역 내 순환 발령을 원칙으로 하며, 지원 희망 권역을 미리 검토하는 것이 좋습니다.`);
      } else if (rot.type === '비순환') {
        parts.push(`발령지 변경 없이 장기 근무하는 비순환 방식으로 운영되어, 생활 안정성을 중시하는 지원자에게 적합합니다.`);
      }
    }

    // 권역 그룹 구조 (rotation 없고 그룹이 충분할 때만 — rotation이 있으면 위 문장으로 충분)
    if (!rot && groupCount >= 4) {
      parts.push(`전국 근무지는 ${groupCount}개 권역·그룹으로 구분되어 운영됩니다.`);
    }

    if (!parts.length) return '';
    return `<p style="font-size:14px;color:#374151;line-height:1.7;margin-bottom:12px;">${parts.join(' ')}</p>`;
  }
  const branchContext = buildBranchContext();

  // 그룹화된 전국 근무지 HTML
  const allBranchesHtml = allBranches.length > 0 ? (() => {
    const totalItems = allBranches.reduce((s, g) => s + g.items.length, 0);
    return `
    <div class="branch-intro">
      💡 <strong>${escHtml(org.name)}</strong>의 전국 근무지 (총 <strong>${totalItems}곳</strong>)<br>
      📍 표시된 항목은 지도에서 위치 확인 가능, 그 외는 목록 참고용<br>
      ⚠️ 국가중요시설 및 기관 사정으로 지도에 표시되지 않거나 불명확하게 표시되는 사업장·지사가 있을 수 있어요.
    </div>
    ${allBranches.map(group => {
      const collapsible = group.items.length >= 5;
      return `
      <div class="${collapsible ? 'allbranch-group group-collapsible group-collapsed' : 'allbranch-group'}">
        <div class="allbranch-group-title"${collapsible ? ' onclick="toggleGroup(this)"' : ''}>
          <span>${escHtml(group.groupName)} <span class="allbranch-count">(${group.items.length})</span></span>
          ${collapsible ? '<span class="toggle-icon">▼</span>' : ''}
        </div>
        <ul class="allbranch-list">
          ${group.items.map(item => `
            <li class="allbranch-item">
              <div class="allbranch-name">${escHtml(item.name)}</div>
              ${item.address ? `<div class="allbranch-addr">${escHtml(item.address)}</div>` : ''}
            </li>`).join('')}
        </ul>
      </div>`;
    }).join('')}`;
  })() : '';

  // 관련 기관 카드
  const relatedCards = related.map(r =>
    `<a href="/orgs/${encodeURIComponent(r.name)}/" class="rel-card">
       <span class="rel-badge" style="background:${typeColor[r.type]||'#2563eb'}">${escHtml(typeBadge[r.type]||r.type)}</span>
       <span class="rel-name">${escHtml(r.name)}</span>
       <span class="rel-region">초봉 ${salary(r.startingSalary)}</span>
     </a>`
  ).join('');

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- Preconnect: 외부 리소스 연결 미리 수립 -->
  <link rel="preconnect" href="https://pagead2.googlesyndication.com" crossorigin>
  <link rel="preconnect" href="https://www.googletagmanager.com">
  <link rel="preconnect" href="https://www.google-analytics.com">
  <link rel="dns-prefetch" href="//t1.kakaocdn.net">
  <link rel="dns-prefetch" href="//pagead2.googlesyndication.com">
  <!-- Google AdSense -->
  <meta name="google-adsense-account" content="ca-pub-4864032615853020">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4864032615853020" crossorigin="anonymous"></script>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-5Y011TCG81"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-5Y011TCG81');
    var GA_ORG = '${escHtml(org.name).replace(/'/g, "\\'")}';
    function gaEv(n){ gtag('event', n, { org_name: GA_ORG }); }
  </script>
  <title>${escHtml(pageTitle)}</title>
  <meta name="description" content="${escHtml(desc)}">
  <meta name="robots" content="index, follow">
  ${verified ? '' : '<meta name="googlebot" content="noindex, follow">'}
  <link rel="canonical" href="${BASE_URL}/orgs/${encodeURIComponent(org.name)}/">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="공지도">
  <meta property="og:url" content="${BASE_URL}/orgs/${encodeURIComponent(org.name)}/">
  <meta property="og:title" content="${escHtml(pageTitle)}">
  <meta property="og:description" content="${escHtml(desc)}">
  <meta property="og:locale" content="ko_KR">
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "GovernmentOrganization",
    "name": "${escHtml(org.name)}",
    "url": "${escHtml(org.homepage||'')}",
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "${escHtml(org.address)}",
      "addressCountry": "KR"
    },
    "description": "${escHtml(org.description||'')}",
    "sameAs": "${escHtml(org.homepage||'')}"
  }
  </script>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "공지도",
        "item": "${BASE_URL}"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "${escHtml(org.type === '준정부' ? '준정부기관' : org.type)}",
        "item": "${BASE_URL}/orgs/?type=${encodeURIComponent(org.type)}"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": "${escHtml(org.name)}",
        "item": "${BASE_URL}/orgs/${encodeURIComponent(org.name)}/"
      }
    ]
  }
  </script>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Pretendard', -apple-system, 'Malgun Gothic', sans-serif;
           background: #f9fafb; color: #1f2937; line-height: 1.6; }
    a { color: inherit; text-decoration: none; }
    ${L.LAYOUT_CSS}
    .tl { color: #047857; text-decoration: underline; text-underline-offset: 2px; }
    .caution { font-size: 12px; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; border-radius: 8px;
               padding: 10px 12px; line-height: 1.6; margin-top: 14px; }
    .rank-gap td { text-align: center; color: #9ca3af; padding: 2px; }
    .guide-links { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    @media(max-width:540px){ .guide-links { grid-template-columns: 1fr; } }
    .guide-links a { display: block; font-size: 14px; font-weight: 600; color: #1f2937; background: #f9fafb;
                     border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; line-height: 1.45; }
    .guide-links a:hover { border-color: #03c75a; background: #fff; }
    .guide-links a span { display: block; font-size: 12px; font-weight: 400; color: #6b7280; margin-top: 2px; }
    /* 본문 */
    .container { max-width: 780px; margin: 32px auto; padding: 0 16px 80px; }
    /* 카카오애드핏 배너 — 모바일(320x100)/데스크탑(728x90) 두 유닛을 같이 넣고 화면 폭으로 전환.
       728px 배너가 컨테이너(실제 폭 748px)를 넘치지 않도록 800px를 기준으로 나눔 */
    .ad-desktop-unit { display: none; }
    .ad-mobile-unit { display: block; text-align: center; }
    @media (min-width: 800px) {
      .ad-desktop-unit { display: block; text-align: center; }
      .ad-mobile-unit { display: none; }
    }
    /* 브레드크럼 */
    .breadcrumb { font-size: 13px; color: #6b7280; margin-bottom: 20px; }
    .breadcrumb a { color: #6b7280; }
    .breadcrumb a:hover { color: #03c75a; }
    /* 타이틀 카드 */
    .title-card { background: #fff; border-radius: 16px; padding: 28px 28px 24px;
                  border: 1px solid #e5e7eb; margin-bottom: 16px; }
    .badge { display: inline-block; font-size: 11px; font-weight: 600;
             color: #fff; padding: 3px 10px; border-radius: 20px; margin-bottom: 10px; }
    .org-name { font-size: 26px; font-weight: 800; margin-bottom: 4px; }
    .org-short { font-size: 14px; color: #6b7280; margin-bottom: 16px; }
    .org-desc  { font-size: 14px; color: #374151; line-height: 1.7; margin-bottom: 20px; }
    .map-btn { display: inline-flex; align-items: center; gap: 6px;
               background: #03c75a; color: #fff; font-size: 14px; font-weight: 600;
               padding: 10px 22px; border-radius: 8px; transition: background .2s; }
    .map-btn:hover { background: #02b350; }
    /* 섹션 카드 */
    .card { background: #fff; border-radius: 16px; padding: 24px 28px;
            border: 1px solid #e5e7eb; margin-bottom: 16px; }
    .card-title { font-size: 13px; font-weight: 700; color: #6b7280;
                  text-transform: uppercase; letter-spacing: .5px; margin-bottom: 16px; }
    /* 정보 그리드 */
    .info-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    @media(max-width:500px){ .info-grid { grid-template-columns: 1fr; } }
    .info-item label { font-size: 12px; color: #6b7280; display: block; margin-bottom: 3px; }
    .info-item span  { font-size: 15px; font-weight: 600; color: #111827; }
    .info-item.full  { grid-column: 1 / -1; }
    /* 태그 */
    .tags { display: flex; flex-wrap: wrap; gap: 8px; }
    .tag { background: #f3f4f6; color: #374151; font-size: 13px;
           padding: 5px 12px; border-radius: 20px; }
    .tag-blue   { background: #eff6ff; color: #1d4ed8; }
    .tag-purple { background: #f5f3ff; color: #6d28d9; }
    .tag-green  { background: #ecfdf5; color: #065f46; }
    /* 경영평가 등급 뱃지 */
    .eval-badge { display:inline-block; font-size:13px; font-weight:700; padding:3px 12px; border-radius:6px; }
    .eval-S { background:#faf5ff; color:#7c3aed; border:1px solid #ddd6fe; }
    .eval-A { background:#f0fdf4; color:#15803d; border:1px solid #bbf7d0; }
    .eval-B { background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; }
    .eval-C { background:#f9fafb; color:#4b5563; border:1px solid #e5e7eb; }
    .eval-D { background:#fff7ed; color:#c2410c; border:1px solid #fed7aa; }
    .eval-E { background:#fef2f2; color:#dc2626; border:1px solid #fecaca; }
    /* 순환근무 뱃지 */
    .rot-badge { display:inline-block; font-size:12px; font-weight:700; padding:4px 14px; border-radius:20px; vertical-align:middle; }
    .rot-national { background:#fef2f2; color:#dc2626; border:1px solid #fecaca; }
    .rot-regional { background:#fffbeb; color:#d97706; border:1px solid #fde68a; }
    .rot-none     { background:#f0fdf4; color:#16a34a; border:1px solid #bbf7d0; }
    .rot-row { display:flex; align-items:baseline; gap:8px; margin-bottom:8px; font-size:14px; }
    .rot-label { color:#6b7280; font-size:12px; font-weight:600; min-width:60px; }
    /* 테이블 */
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid #f3f4f6; }
    th { font-size: 12px; color: #6b7280; font-weight: 600; background: #f9fafb; }
    tr:last-child td { border-bottom: none; }
    /* 지점 */
    .branch-list { list-style: none; }
    .branch-list li { padding: 9px 0; border-bottom: 1px solid #f3f4f6; font-size: 14px; }
    .branch-list li:last-child { border-bottom: none; }
    .branch-list strong { color: #111827; }
    /* allBranches 그룹 */
    .branch-intro { padding: 10px 12px; background: #f0fdf4; border-radius: 8px;
                    margin-bottom: 14px; font-size: 12px; color: #374151; line-height: 1.6; }
    .branch-intro strong { color: #03c75a; }
    .allbranch-group { margin-bottom: 14px; }
    .allbranch-group-title { font-size: 13px; font-weight: 700; color: #1f2937;
                             background: #f3f4f6; padding: 7px 12px; border-radius: 6px;
                             margin-bottom: 6px; }
    .allbranch-count { font-weight: 400; color: #6b7280; font-size: 12px; }
    .allbranch-list { list-style: none; margin: 0; padding: 0; }
    .allbranch-item { padding: 6px 8px; border-bottom: 1px solid #f3f4f6; font-size: 13px; }
    .allbranch-item:last-child { border-bottom: none; }
    .allbranch-name { color: #111827; font-weight: 500; }
    .allbranch-addr { color: #6b7280; font-size: 11px; margin-top: 2px; }
    /* 관련 기관 */
    .related-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    @media(max-width:540px){ .related-grid { grid-template-columns: repeat(2, 1fr); } }
    .rel-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px;
                padding: 12px; display: flex; flex-direction: column; gap: 4px;
                transition: box-shadow .15s; }
    .rel-card:hover { box-shadow: 0 2px 8px rgba(0,0,0,.08); background: #fff; }
    .rel-badge { font-size: 10px; font-weight: 700; color: #fff;
                 padding: 2px 8px; border-radius: 20px; width: fit-content; }
    .rel-name   { font-size: 13px; font-weight: 700; color: #111827; line-height: 1.3; }
    .rel-region { font-size: 11px; color: #6b7280; }
    /* 세로 막대 그래프 */
    .vchart { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 4px 0 8px; }
    @media(max-width:500px){ .vchart { grid-template-columns: 1fr; } }
    .vc-block { border: 1px solid #e5e7eb; border-radius: 10px; padding: 14px 12px 10px; }
    .vc-block-title { font-size: 13px; font-weight: 700; color: #111827;
                      border-left: 3px solid #1e3a5f; padding-left: 8px; margin-bottom: 24px; }
    .vc-block-title.avg-title { border-left-color: #2563eb; }
    .vc-bars-wrap { display: flex; align-items: flex-end; justify-content: center;
                    gap: 10px; height: 130px; }
    .vc-col { display: flex; flex-direction: column; align-items: center; flex: 1; max-width: 70px; }
    .vc-col-inner { flex: 1; display: flex; flex-direction: column;
                    align-items: center; justify-content: flex-end; width: 100%; }
    .vc-val-tag { font-size: 11px; font-weight: 700; color: #374151; margin-bottom: 4px; white-space: nowrap; }
    .vc-bar { width: 36px; border-radius: 4px 4px 0 0; }
    .vc-bar-start { background: #1a6b46; }
    .vc-bar-avg   { background: #1a346b; }
    .vc-bar-current-start { background: #2ab374; }
    .vc-bar-current-avg   { background: #2f5dbf; }
    .vc-year-tag  { font-size: 11px; color: #6b7280; margin-top: 6px; }
    .vc-year-current { color: #1d4ed8; font-weight: 700; }
    .vc-note { font-size: 11px; color: #6b7280; margin-top: 8px; }
    .vc-insight { margin-top: 10px; font-size: 13px; color: #374151; line-height: 1.6; }
    .vc-big { font-size: 20px; font-weight: 800; color: #1e3a5f; text-align: right;
              margin-top: 10px; padding-top: 8px; border-top: 1px solid #f3f4f6; }
    .vc-big.avg-big { color: #2563eb; }
    .vc-big span { font-size: 12px; font-weight: 400; color: #6b7280; }
    .sv-rank { margin-top: 12px; font-size: 13px; color: #374151;
               background: #eff6ff; border-radius: 8px; padding: 10px 14px; }
    /* 페이지네이션 */
    .rank-pager { margin-top: 12px; display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; }
    .rp-btn { border: 1px solid #e5e7eb; background: #fff; color: #374151;
              font-size: 12px; padding: 4px 9px; border-radius: 4px; cursor: pointer; }
    .rp-btn:hover { background: #f3f4f6; }
    .rp-active { background: #2563eb !important; color: #fff !important; border-color: #2563eb !important; }
    /* 접기/펼치기 */
    .allbranch-group-title { cursor: default; }
    .group-collapsible .allbranch-group-title { cursor: pointer; user-select: none;
      display: flex; align-items: center; justify-content: space-between; }
    .group-collapsible .allbranch-group-title:hover { background: #e9eaec; }
    .toggle-icon { font-size: 11px; color: #6b7280; }
    .group-collapsed .allbranch-list { display: none; }
    /* 업종 연봉 순위 */
    .rank-me td { background: #eff6ff; font-weight: 700; color: #1d4ed8; }
    .rank-table td:first-child { text-align: center; color: #6b7280; font-size: 13px; }
    .rank-me td:first-child { color: #1d4ed8; }
    .rank-table a { color: inherit; }
    .rank-table a:hover { color: #2563eb; text-decoration: underline; }
  </style>
</head>
<body>

${L.siteHeader('orgs')}

<main>
<div class="container">

  <!-- 브레드크럼 -->
  <nav class="breadcrumb">
    <a href="/">공지도</a> &rsaquo; <a href="/orgs/">기관 목록</a> &rsaquo; <a href="/orgs/?type=${encodeURIComponent(org.type)}">${escHtml(L.typeLabel(org.type))}</a> &rsaquo; ${escHtml(org.name)}
  </nav>

  <!-- 타이틀 카드 -->
  <div class="title-card">
    <span class="badge" style="background:${color}">${escHtml(badge)}</span>
    <h1 class="org-name">${escHtml(org.name)}${org.shortName ? ` <small style="font-size:16px;color:#6b7280">(${escHtml(org.shortName)})</small>` : ''}</h1>
    ${org.description ? `<p class="org-desc">${escHtml(org.description)}</p>` : ''}
    <a class="map-btn" href="${BASE_URL}" onclick="gaEv('map_click')">
      🗺 지도에서 위치 보기
    </a>
  </div>

  <!-- 기본 정보 -->
  <div class="card">
    <div class="card-title">기관 기본 정보</div>
    ${org.avgSalary
      ? `<p style="font-size:14px;color:#374151;line-height:1.7;margin-bottom:16px;">${escHtml(org.name)} 평균연봉은 <strong>${salary(org.avgSalary)}</strong>이며, 초봉 <strong>${salary(org.startingSalary)}</strong>${org.avgYears ? `, 평균 근속연수 <strong>${org.avgYears}년</strong>` : ''}입니다 (ALIO 공시 기준). ${escHtml(locationStr)} 소재 ${escHtml(org.type)}입니다.</p>`
      : `<p style="font-size:14px;color:#374151;line-height:1.7;margin-bottom:16px;">${escHtml(org.name)}은(는) ${escHtml(locationStr)} 소재 ${escHtml(org.type)}으로, ${escHtml(org.address)}에 위치합니다.${totalBranchCount > 1 ? ` 전국 ${totalBranchCount}개 지사·근무지를 지도로 확인할 수 있습니다.` : ''}</p>`
    }
    <div class="info-grid">
      <div class="info-item">
        <label>본사 주소</label>
        <span>${escHtml(org.address)}</span>
      </div>
      <div class="info-item">
        <label>지역</label>
        <span>${escHtml(org.region)}</span>
      </div>
      <div class="info-item">
        <label>초임 연봉</label>
        <span>${salary(org.startingSalary)}</span>
      </div>
      <div class="info-item">
        <label>평균 연봉</label>
        <span>${salary(org.avgSalary)}</span>
      </div>
      ${org.avgYears ? `<div class="info-item"><label>평균 근속연수</label><span>${org.avgYears}년</span></div>` : ''}
      ${org.industry ? `<div class="info-item"><label>산업 분야</label><span>${escHtml(org.industry)}</span></div>` : ''}
      ${org.evalGrade ? `<div class="info-item"><label>경영평가 등급</label><span><span class="eval-badge eval-${escHtml(org.evalGrade)}">${escHtml(org.evalGrade)}등급</span><span style="font-size:12px;color:#6b7280;margin-left:8px;">${{'S':'탁월','A':'우수','B':'양호','C':'보통','D':'미흡','E':'아주미흡'}[org.evalGrade]||''} · ${org.evalYear||2025}년도 실적 (${(org.evalYear||2025)+1}년 발표)</span></span></div>` : ''}
    </div>
    ${evalTransitionComment}
    ${org.evalGrade ? `<p style="font-size:13px;margin-top:8px;"><a class="tl" href="/guide/management-evaluation/">경영평가 등급과 성과급의 관계 알아보기</a> · <a class="tl" href="/eval/">${org.evalYear || 2025}년도 전체 결과</a></p>` : ''}
  </div>

  <!-- 전체 기관과 비교 -->
  ${analysisHtml}

  <!-- 연봉 시각화 (세로 막대) -->
  ${org.avgSalary ? `<div class="card">
    <div class="card-title">연봉 정보 (ALIO 공시 기준)</div>
    <div class="vchart">
      <div class="vc-block">
        <div class="vc-block-title">신입 초봉</div>
        <div class="vc-bars-wrap">${startBarsHtml}</div>
        <div class="vc-big">${salary(org.startingSalary)}<span> 단위: 만원</span></div>
      </div>
      <div class="vc-block">
        <div class="vc-block-title avg-title">평균 연봉</div>
        <div class="vc-bars-wrap">${avgBarsHtml}</div>
        <div class="vc-big avg-big">${salary(org.avgSalary)}<span> 단위: 만원</span></div>
      </div>
    </div>
    ${industryRank > 0 ? `<div class="sv-rank">📊 <strong>${escHtml(org.industry)}</strong> 산업군 신입연봉 <strong>${industryPeers.length}개 기관 중 ${industryRank}위</strong></div>` : ''}
    ${salaryInsightHtml}
    ${avgHist.some(d => d.year === 2026) ? `<p class="vc-note">* 2026년 평균 연봉은 경영평가 성과급이 미반영된 예산 기준으로, 실제 지급액과 차이가 있을 수 있습니다.</p>` : ''}
  </div>` : ''}

  <!-- 광고 슬롯 ① 연봉 정보 카드 직후 (인아티클) -->
  ${ADS_ENABLED ? `<div class="ad-slot" style="margin-bottom:16px;">
    <ins class="adsbygoogle"
         style="display:block; text-align:center;"
         data-ad-layout="in-article"
         data-ad-format="fluid"
         data-ad-client="ca-pub-4864032615853020"
         data-ad-slot="7125354114"></ins>
    <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
  </div>` : ''}
  ${KAKAO_ADS_ENABLED ? `<div class="ad-slot" style="margin-bottom:16px;">
    <div class="ad-mobile-unit">
      <ins class="kakao_ad_area" style="display:none;"
           data-ad-unit="DAN-Domil802jSBoBIR3"
           data-ad-width="320"
           data-ad-height="100"></ins>
      <script type="text/javascript" src="//t1.kakaocdn.net/kas/static/ba.min.js" async></script>
    </div>
    <div class="ad-desktop-unit">
      <ins class="kakao_ad_area" style="display:none;"
           data-ad-unit="DAN-Ec3zDvCrHyAvrOcS"
           data-ad-width="728"
           data-ad-height="90"></ins>
      <script type="text/javascript" src="//t1.kakaocdn.net/kas/static/ba.min.js" async></script>
    </div>
  </div>` : ''}

  <!-- 주요 사업 -->
  ${mainBiz ? `<div class="card">
    <div class="card-title">주요 사업</div>
    <div class="tags">
      ${(org.mainBusiness||[]).map(b=>`<span class="tag">${escHtml(b)}</span>`).join('')}
    </div>
  </div>` : ''}

  <!-- 복리후생 -->
  ${welStr ? `<div class="card">
    <div class="card-title">복리후생</div>
    <div class="tags">
      ${(org.welfare||[]).map(w=>`<span class="tag tag-green">${escHtml(w)}</span>`).join('')}
    </div>
  </div>` : ''}

  <!-- 순환근무 -->
  ${org.rotation ? `<div class="card">
    <div class="card-title">순환근무</div>
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:${org.rotation.note ? '8px' : '12px'};">
      <span class="rot-badge ${org.rotation.type === '전국순환' ? 'rot-national' : org.rotation.type === '권역순환' ? 'rot-regional' : 'rot-none'}">${escHtml(org.rotation.type)}</span>
      ${org.rotation.period ? `<span style="font-size:14px;color:#1f2937;">주기 <strong>${escHtml(org.rotation.period)}</strong></span>` : ''}
    </div>
    ${org.rotation.note ? `<p style="font-size:13px;color:#6b7280;line-height:1.6;margin-bottom:12px;">${(Array.isArray(org.rotation.note) ? org.rotation.note : [org.rotation.note]).map(escHtml).join('<br>')}</p>` : ''}
    <p style="font-size:12px;color:#6b7280;line-height:1.6;padding-top:10px;border-top:1px solid #f3f4f6;">
      출처: ${escHtml(org.rotation.source || '기관 공개자료')} &nbsp;·&nbsp; 내부 운영기준에 따라 변경될 수 있으며, 정확한 내용은 채용공고 또는 기관에 직접 문의하세요.
    </p>
  </div>` : ''}

  <!-- NCS 시험과목 -->
  ${ncsHtml}

  <!-- 직렬별 전공과목 -->
  ${majorDirs.length ? `<div class="card">
    <div class="card-title">직렬별 전공과목</div>
    <table>
      <thead><tr><th>직렬</th><th>관련 전공</th></tr></thead>
      <tbody>${majorRows}</tbody>
    </table>
    ${ncsHtml ? '' : examCaution}
  </div>` : ''}

  <!-- 전공 시험과목 -->
  ${examStr ? `<div class="card">
    <div class="card-title">전공 시험과목</div>
    <div class="tags">
      ${(org.examSubjects||[]).map(e=>`<span class="tag tag-purple">${escHtml(e)}</span>`).join('')}
    </div>
  </div>` : org.examNote ? `<div class="card">
    <div class="card-title">면접전형 평가방식</div>
    <p style="font-size:14px;color:#374151;line-height:1.6;">${escHtml(org.examNote)}</p>
  </div>` : ''}

  <!-- 전국 사업장·지점 -->
  ${(allBranchesHtml || branchItems) ? `<div class="card">
    <div class="card-title">전국 본사·지점·사업소</div>
    <p style="font-size:14px;color:#374151;line-height:1.7;margin-bottom:12px;">${escHtml(org.name)} 본사는 <strong>${escHtml(org.address)}</strong>에 위치합니다.${totalBranchCount > 1 ? ` 합격 후 발령 가능한 전국 근무지는 총 <strong>${totalBranchCount}개소</strong>이며, 지사·사업소별 위치를 지도에서 확인할 수 있습니다.` : ''}</p>
    ${branchContext}
    ${branchSummary}
    ${allBranchesHtml || `<div class="branch-intro">⚠️ 국가중요시설 및 기관 사정으로 지도에 표시되지 않거나 불명확하게 표시되는 사업장·지사가 있을 수 있어요.</div><ul class="branch-list">${branchItems}</ul>`}
  </div>` : ''}

  <!-- 광고 슬롯 ② 전국 지사·지점 카드 직후 (디스플레이) -->
  ${ADS_ENABLED ? `<div class="ad-slot" style="margin-bottom:16px;">
    <ins class="adsbygoogle"
         style="display:block"
         data-ad-client="ca-pub-4864032615853020"
         data-ad-slot="2176692457"
         data-ad-format="auto"
         data-full-width-responsive="true"></ins>
    <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
  </div>` : ''}
  ${KAKAO_ADS_ENABLED ? `<div class="ad-slot" style="margin-bottom:16px;">
    <div class="ad-mobile-unit">
      <ins class="kakao_ad_area" style="display:none;"
           data-ad-unit="DAN-5vt8vniePe3562pe"
           data-ad-width="320"
           data-ad-height="100"></ins>
      <script type="text/javascript" src="//t1.kakaocdn.net/kas/static/ba.min.js" async></script>
    </div>
    <div class="ad-desktop-unit">
      <ins class="kakao_ad_area" style="display:none;"
           data-ad-unit="DAN-2zgx2SfJueGQ7jS1"
           data-ad-width="728"
           data-ad-height="90"></ins>
      <script type="text/javascript" src="//t1.kakaocdn.net/kas/static/ba.min.js" async></script>
    </div>
  </div>` : ''}

  <!-- 링크 -->
  <div class="card">
    <div class="card-title">바로가기</div>
    <div class="tags">
      ${org.homepage ? `<a href="${escHtml(org.homepage)}" target="_blank" rel="noopener" class="tag" onclick="gaEv('homepage_click')">🏛 공식 홈페이지</a>` : ''}
      ${org.recruitUrl ? `<a href="${escHtml(org.recruitUrl)}" target="_blank" rel="noopener" class="tag" onclick="gaEv('recruit_click')">📋 채용공고</a>` : ''}
      <a href="${BASE_URL}" class="tag" onclick="gaEv('map_click')">🗺 공지도</a>
    </div>
  </div>

  <!-- 업종 연봉 순위 -->
  ${industryPeers.length > 1 ? `<div class="card">
    <div class="card-title">${escHtml(org.industry)} 산업군 신입 연봉 순위</div>
    ${rankComment}
    <table class="rank-table" id="rt-${org.id}">
      <thead><tr><th>순위</th><th>기관명</th><th>신입연봉</th><th>평균연봉</th></tr></thead>
      <tbody>
        ${rankRows.map(({ p, i }, k) => `${k > 0 && i - rankRows[k - 1].i > 1 ? '<tr class="rank-gap"><td colspan="4">⋯</td></tr>' : ''}
        <tr class="${p.id === org.id ? 'rank-me' : ''}">
          <td>${i + 1}</td>
          <td>${p.id === org.id ? `${escHtml(p.name)} <span style="font-size:11px">(현재)</span>` : `<a href="/orgs/${encodeURIComponent(p.name)}/">${escHtml(p.name)}</a>`}</td>
          <td>${salary(p.startingSalary)}</td>
          <td>${salary(p.avgSalary)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <p style="font-size:13px;margin-top:12px;"><a class="tl" href="/orgs/?industry=${encodeURIComponent(L.normIndustry(org.industry))}">${escHtml(L.normIndustry(org.industry))} 산업군 ${industryPeers.length}개 기관 전체 순위 보기 →</a></p>
  </div>` : ''}

  <!-- 준비에 도움이 되는 가이드 -->
  <div class="card">
    <div class="card-title">지원 전에 읽어 볼 가이드</div>
    <div class="guide-links">
      ${[
        totalBranchCount >= 5 || org.rotation
          ? ['/guide/placement-and-rotation/', '발령지와 순환근무 이해하기', '지사가 많은 기관의 근무지 배치 방식']
          : ['/guide/regional-headquarters/', '지역별 공공기관 본사 분포', '같은 지역에서 지원할 수 있는 기관 찾기'],
        org.type === '기타공공기관'
          ? ['/guide/public-institution-types/', '공기업·준정부기관·기타공공기관 차이', '유형에 따라 달라지는 것들']
          : ['/guide/management-evaluation/', '경영평가 등급과 성과급', '등급이 연봉에 미치는 영향'],
        majorDirs.length || examStr
          ? ['/guide/major-exam-subjects/', '전공 필기 과목 분석', '사무직·기술직 과목과 출제 방식']
          : ['/guide/hiring-process/', '공공기관 채용 절차', '서류부터 임용까지의 흐름'],
        ['/guide/how-to-choose/', '지원 기관을 고르는 다섯 가지 기준', '연봉·근무지·시험과목을 함께 보는 법'],
      ].map(g => `<a href="${g[0]}">${g[1]}<span>${g[2]}</span></a>`).join('')}
    </div>
  </div>

  <!-- 관련 기관 -->
  ${related.length ? `<div class="card">
    <div class="card-title">${relatedInfo.sameCityCount >= 3 ? `${escHtml(relatedInfo.city)}에 본사를 둔 다른 공공기관` : '함께 살펴볼 만한 기관'}</div>
    ${relatedInfo.sameCityCount >= 3 ? `<p style="font-size:13px;color:#6b7280;line-height:1.6;margin-bottom:12px;">${escHtml(relatedInfo.city)}에는 ${escHtml(org.name)} 외에 ${relatedInfo.sameCityCount}개 공공기관의 본사가 있습니다. 초봉이 비슷한 순으로 표시했습니다.</p>` : ''}
    <div class="related-grid">${relatedCards}</div>
  </div>` : ''}

</div>

<!-- 오류 신고 버튼 -->
<div style="text-align:center;padding:16px 0 8px;max-width:780px;margin:0 auto;">
  <button onclick="openReportModal()" style="background:#f3f4f6;border:1px solid #d1d5db;border-radius:8px;padding:10px 20px;font-size:13px;color:#6b7280;cursor:pointer;">
    ✏️ 오류 신고 · 정보 추가 요청
  </button>
</div>
</main>

${L.siteFooter('연봉은 ALIO 공시 기준이며, 시험과목·근무지는 채용 회차에 따라 달라질 수 있습니다. 지원 전 반드시 최신 채용공고를 확인하세요.')}

<!-- 신고 모달 -->
<div id="report-overlay" onclick="closeReportModal()" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.4);z-index:1000;"></div>
<div id="report-modal" style="display:none;position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border-radius:16px;padding:28px 24px;width:min(480px,92vw);z-index:1001;box-shadow:0 8px 32px rgba(0,0,0,0.18);">
  <h3 style="margin:0 0 6px;font-size:17px;color:#111827;">오류 신고 · 정보 추가 요청</h3>
  <p style="margin:0 0 18px;font-size:13px;color:#6b7280;">${escHtml(org.name)} 관련 내용을 남겨주시면 검토 후 반영합니다.</p>

  <div style="margin-bottom:14px;">
    <label style="font-size:13px;font-weight:600;color:#374151;display:block;margin-bottom:6px;">신고 유형</label>
    <div style="display:flex;gap:10px;">
      <label style="display:flex;align-items:center;gap:6px;font-size:14px;cursor:pointer;">
        <input type="radio" name="report-type" value="오류 신고" checked> 오류 신고
      </label>
      <label style="display:flex;align-items:center;gap:6px;font-size:14px;cursor:pointer;">
        <input type="radio" name="report-type" value="정보 추가 요청"> 정보 추가 요청
      </label>
    </div>
  </div>

  <div style="margin-bottom:20px;">
    <label style="font-size:13px;font-weight:600;color:#374151;display:block;margin-bottom:6px;">내용 <span style="color:#ef4444;">*</span></label>
    <textarea id="report-content" rows="5" placeholder="어떤 정보가 잘못되었거나 추가되면 좋을지 알려주세요." style="width:100%;box-sizing:border-box;border:1px solid #d1d5db;border-radius:8px;padding:10px 12px;font-size:14px;resize:vertical;font-family:inherit;outline:none;"></textarea>
    <p id="report-error" style="display:none;color:#ef4444;font-size:12px;margin:4px 0 0;">내용을 입력해주세요.</p>
  </div>

  <div style="display:flex;gap:10px;justify-content:flex-end;">
    <button onclick="closeReportModal()" style="padding:10px 18px;border:1px solid #d1d5db;background:#fff;border-radius:8px;font-size:14px;cursor:pointer;color:#374151;">취소</button>
    <button onclick="submitReport()" style="padding:10px 18px;background:#2563eb;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;font-weight:600;">접수하기</button>
  </div>
</div>

<!-- 완료 모달 -->
<div id="report-done" style="display:none;position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:#fff;border-radius:16px;padding:32px 28px;width:min(360px,88vw);z-index:1002;box-shadow:0 8px 32px rgba(0,0,0,0.18);text-align:center;">
  <div style="font-size:36px;margin-bottom:12px;">✅</div>
  <h3 style="margin:0 0 8px;font-size:17px;color:#111827;">접수 완료</h3>
  <p style="margin:0 0 20px;font-size:14px;color:#6b7280;">소중한 의견 감사합니다.<br>검토 후 반영하겠습니다.</p>
  <button onclick="closeDoneModal()" style="padding:10px 28px;background:#2563eb;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;font-weight:600;">확인</button>
</div>

<script>
function toggleGroup(el) {
  var group = el.parentElement;
  group.classList.toggle('group-collapsed');
  var icon = el.querySelector('.toggle-icon');
  if (icon) icon.textContent = group.classList.contains('group-collapsed') ? '▼' : '▲';
}

// ── 오류 신고 모달 ──
var REPORT_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfMsbC-vS8JdVa9CPVwo0LXrQ1Hl2uGvwG99KI-z0pPvEfWTw/formResponse';
var REPORT_ORG_NAME = '${escHtml(org.name).replace(/'/g, "\\'")}';

function openReportModal() {
  document.getElementById('report-overlay').style.display = '';
  document.getElementById('report-modal').style.display = '';
  document.getElementById('report-content').value = '';
  document.getElementById('report-error').style.display = 'none';
  document.querySelector('input[name="report-type"][value="오류 신고"]').checked = true;
}

function closeReportModal() {
  document.getElementById('report-overlay').style.display = 'none';
  document.getElementById('report-modal').style.display = 'none';
}

function closeDoneModal() {
  document.getElementById('report-overlay').style.display = 'none';
  document.getElementById('report-done').style.display = 'none';
}

function submitReport() {
  var content = document.getElementById('report-content').value.trim();
  if (!content) {
    document.getElementById('report-error').style.display = '';
    return;
  }
  var type = document.querySelector('input[name="report-type"]:checked').value;
  var body = new URLSearchParams();
  body.append('entry.762690459', REPORT_ORG_NAME);
  body.append('entry.211514498', type);
  body.append('entry.211514498_sentinel', '');
  body.append('entry.1534037353', content);
  fetch(REPORT_FORM_URL, { method: 'POST', mode: 'no-cors', body: body });
  gaEv('report_submit');
  document.getElementById('report-modal').style.display = 'none';
  document.getElementById('report-done').style.display = '';
}

</script>
</body>
</html>`;
}

// ── 페이지 생성 루프 ─────────────────────────────────────────
let created = 0;

for (const org of ORGS) {
  const dirName  = org.name;                              // 한글 폴더명
  const dirPath  = path.join(ORGS_DIR, dirName);
  const filePath = path.join(dirPath, 'index.html');

  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });

  fs.writeFileSync(filePath, buildPage(org), 'utf8');
  created++;

}

// ── sitemap.xml (사이트 전체 기준으로 재작성) ────────────────
const sitemapCount = L.writeSitemap();

console.log(`✅ 생성 완료: ${created}개 기관 페이지`);
console.log(`📍 경로: orgs/[기관명]/index.html`);
console.log(`🗺 sitemap.xml 업데이트: ${sitemapCount}개 URL`);
