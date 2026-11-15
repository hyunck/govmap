// apply-layout.js
// 손으로 작성한 정적 페이지(about / contact / terms / privacy)의 헤더·푸터·공통 CSS를
// site-layout.js의 최신 내용으로 맞춘다. 메뉴나 푸터 링크를 바꾼 뒤 한 번 실행하면 된다.
// (생성기로 만드는 페이지는 각 생성기를 다시 돌리면 자동 반영된다.)
// 실행: node apply-layout.js

const fs = require('fs');
const path = require('path');
const L = require('./site-layout.js');

const PAGES = [['about', 'about'], ['contact', ''], ['terms', ''], ['privacy', '']];
const CSS_MARK = '/* 사이트 공통 헤더·푸터 (site-layout.js) */';

function between(s, a, b, repl, f) {
  const i = s.indexOf(a), j = s.indexOf(b, i + 1);
  if (i < 0 || j < 0) throw new Error(`${f}: "${a}" 구간을 찾지 못했습니다`);
  return s.slice(0, i) + repl + s.slice(j + b.length);
}

for (const [dir, active] of PAGES) {
  const f = path.join(__dirname, dir, 'index.html');
  let s = fs.readFileSync(f, 'utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  s = s.replace(/\r\n/g, '\n');
  s = between(s, '<header class="site-header">', '</header>', L.siteHeader(active), f);
  s = between(s, '<footer class="site-footer">', '</footer>', L.siteFooter(), f);
  const end = s.indexOf('</style>');
  if (end < 0) throw new Error(`${f}: </style> 없음`);
  const mark = s.indexOf(CSS_MARK);
  const start = mark >= 0 && mark < end ? s.lastIndexOf('\n', mark) : end;
  s = s.slice(0, start) + `\n    ${CSS_MARK}${L.LAYOUT_CSS}  ` + s.slice(end);
  fs.writeFileSync(f, s.replace(/\n/g, eol), 'utf8');
}
console.log(`✅ 정적 페이지 ${PAGES.length}개 헤더·푸터 갱신`);
