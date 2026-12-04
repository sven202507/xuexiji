/*
 * 用无头 Chrome 把网页工具导出成 PDF
 *   npm install playwright      （第一次）
 *   node tools/export-pdf.js [输出文件] [chrome 路径]
 */
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const out = process.argv[2] || 'dist/学习闯关板-全套卡片.pdf';
  const exe = process.argv[3] || process.env.CHROME_PATH;
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const page = await browser.newPage();
  const url = 'file://' + path.resolve(__dirname, '..', 'print.html') + '?all=1&print=1';
  await page.goto(url);
  await page.waitForSelector('body[data-ready="1"]');
  await page.waitForTimeout(300);
  const overflow = await page.$$eval('.card.overflow', els => els.map(e => e.dataset.id));
  if (overflow.length) console.warn('这些卡片内容放不下：', overflow.join(', '));
  await page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  console.log('已导出', out, '共', await page.$$eval('.page', p => p.length), '页');
  await browser.close();
})();
