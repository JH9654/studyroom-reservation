// docs/report.md → docs/report.pdf
// 1) marked 로 HTML 변환 (mermaid 코드 블록은 다이어그램으로 그림)
// 2) 설치된 Chrome/Edge 를 headless 로 실행해 PDF 로 인쇄
// 사용: npm run report  (다이어그램 렌더링에 인터넷 연결 필요: mermaid CDN)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { Marked } = require('marked');

const DOCS = path.join(__dirname, '..', 'docs');
const SRC = path.join(DOCS, 'report.md');
const HTML = path.join(DOCS, 'report.html');
const PDF = path.join(DOCS, 'report.pdf');

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const marked = new Marked({
  renderer: {
    code({ text, lang }) {
      if (lang === 'mermaid') return `<pre class="mermaid">${text}</pre>`;
      return false; // 나머지는 기본 렌더러
    },
    image({ href, text }) {
      // 이미지 + 바로 다음 줄의 *설명* 을 figure 로 묶기 위해 alt 를 data 속성에 남긴다
      return `<img src="${href}" alt="${text}">`;
    },
  },
});

const CSS = `
@page { size: A4; margin: 18mm 16mm; }
body { font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; font-size: 10.5pt; line-height: 1.6; color: #1f2430; }
h1 { font-size: 22pt; margin: 0 0 4px; }
h2 { font-size: 15pt; border-bottom: 2px solid #3156d3; padding-bottom: 4px; margin-top: 28px; break-before: page; }
h1 + p + table + hr + h2, h2:first-of-type { break-before: auto; }
h3 { font-size: 12pt; margin: 18px 0 6px; color: #2a3d8f; }
table { border-collapse: collapse; width: 100%; margin: 8px 0 12px; font-size: 9.5pt; break-inside: auto; }
tr { break-inside: avoid; }
th, td { border: 1px solid #d6dae3; padding: 5px 7px; vertical-align: top; text-align: left; }
th { background: #eef1f8; }
code { background: #f1f3f7; padding: 1px 4px; border-radius: 3px; font-size: 9pt; }
pre:not(.mermaid) { background: #f6f7fa; border: 1px solid #e3e6ee; padding: 10px; font-size: 9pt; white-space: pre-wrap; break-inside: avoid; }
pre code { background: none; padding: 0; }
pre.mermaid { text-align: center; background: none; border: 0; break-inside: avoid; }
blockquote { margin: 8px 0; padding: 6px 12px; border-left: 4px solid #3156d3; background: #f4f6fc; }
hr { border: 0; border-top: 1px solid #d6dae3; margin: 18px 0; }
p:has(> img) { margin: 14px 0 2px; text-align: center; break-inside: avoid; break-after: avoid; }
img { max-width: 100%; max-height: 105mm; border: 1px solid #d6dae3; border-radius: 4px; }
p:has(> img) + p { text-align: center; color: #5b6272; font-size: 9pt; margin-top: 4px; break-before: avoid; }
`;

function findBrowser() {
  const found = BROWSERS.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Chrome 또는 Edge 를 찾을 수 없습니다. CHROME_PATH 환경변수로 지정하세요.');
  return found;
}

function main() {
  const body = marked.parse(fs.readFileSync(SRC, 'utf8'));
  const html = `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><title>학과 스터디룸 예약 서비스 - 보고서</title>
<style>${CSS}</style></head>
<body>${body}
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  mermaid.initialize({ startOnLoad: false, theme: 'neutral', fontFamily: 'Malgun Gothic' });
  await mermaid.run();
</script>
</body></html>`;
  fs.writeFileSync(HTML, html);

  const browser = findBrowser();
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--no-pdf-header-footer',
    '--run-all-compositor-stages-before-draw',
    '--virtual-time-budget=15000',
    `--print-to-pdf=${PDF}`,
    `file:///${HTML.replace(/\\/g, '/')}`,
  ], { stdio: 'ignore' });
  if (!process.env.KEEP_HTML) fs.unlinkSync(HTML);

  const kb = Math.round(fs.statSync(PDF).size / 1024);
  console.log(`[report] ${path.relative(process.cwd(), PDF)} 생성 (${kb} KB)`);
}

main();
