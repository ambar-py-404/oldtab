import { readFile, rename, rm, stat } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const docs = resolve(root, 'docs');
const source = resolve(docs, 'codex-evidence-pack.md');
const output = resolve(docs, 'OldTab-Codex-Evidence-Pack.pdf');
const temporary = output + '.tmp';
const markdown = await readFile(source, 'utf8');
const escape = value => value.replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const id = value => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const assetId = target => 'asset-' + id(decodeURI(target));
const linkPattern = /(!?)\[([^\]]+)\]\(([^\s)]+)\)/g;
const links = [...markdown.matchAll(linkPattern)];
const gallery = new Map();
const artifactLinks = new Set();

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('**/*', request => request.abort());
  for (const [, image, label, target] of links) {
    if (/^https:\/\//.test(target) || target.startsWith('#')) continue;
    const pathname = resolve(docs, decodeURI(target));
    const local = relative(root, pathname);
    if (local === '..' || local.startsWith('..' + sep)) throw Error('Link leaves repository');
    await stat(pathname);
    if (!image) {
      if (target.startsWith('evidence/')) artifactLinks.add(target);
      continue;
    }
    if (!target.startsWith('evidence/') || !/\.png$/i.test(target)) throw Error('Invalid screenshot link');
    const encoded = (await readFile(pathname)).toString('base64');
    const jpeg = await page.evaluate(async png => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + png;
      await image.decode();
      const scale = Math.min(1, 880 / image.width, 1080 / image.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', .87);
    }, encoded);
    gallery.set(target, '<figure id="' + assetId(target) + '"><img alt="' + escape(label) +
      '" src="' + jpeg + '"><figcaption>' + escape(label) + '</figcaption></figure>');
  }

  function format(value) {
    const tokens = /(!?)\[([^\]]+)\]\(([^\s)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g;
    let html = '';
    let offset = 0;
    for (const match of value.matchAll(tokens)) {
      html += escape(value.slice(offset, match.index));
      const [whole, image, label, target, code, bold] = match;
      if (image) html += gallery.get(target);
      else if (target) {
        const href = target.startsWith('#') || target.startsWith('https://') ? target
          : gallery.has(target) || artifactLinks.has(target) ? '#' + assetId(target) : '';
        html += href ? '<a href="' + escape(href) + '">' + escape(label) + '</a>'
          : '<span class="source" title="' + escape(target) + '">' + escape(label) + '</span>';
      } else html += code ? '<code>' + escape(code) + '</code>' : '<strong>' + escape(bold) + '</strong>';
      offset = match.index + whole.length;
    }
    return html + escape(value.slice(offset));
  }

  function render(md) {
    const lines = md.split(/\r?\n/);
    const sections = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const heading = /^(#{1,4}) (.+)$/.exec(line);
      if (heading) {
        const level = heading[1].length;
        sections.push('<h' + level + ' id="' + id(heading[2]) + '">' + format(heading[2]) + '</h' + level + '>');
      } else if (line.startsWith('```')) {
        const code = [];
        while (++i < lines.length && !lines[i].startsWith('```')) code.push(lines[i]);
        sections.push('<pre>' + escape(code.join('\n')) + '</pre>');
      } else if (line.startsWith('|') && /^\|[\s:|-]+\|$/.test(lines[i+1] ?? '')) {
        const row = (value, tag) => '<tr>' + value.slice(1,-1).split('|')
          .map(cell => {
            const value = cell.trim();
            const cls = /^(?:[\d,]+|Input|Output|Reasoning|Total|Cached input|Elapsed|Turns|[0-9]{2,}:[0-9]{2}:[0-9]{2})$/.test(value) ? ' class="number"' : '';
            return '<' + tag + cls + '>' + format(value) + '</' + tag + '>';
          }).join('') + '</tr>';
        let table = '<table><thead>' + row(line,'th') + '</thead><tbody>';
        i += 2;
        while (lines[i]?.startsWith('|')) table += row(lines[i++],'td');
        i--;
        sections.push(table + '</tbody></table>');
      } else if (line.startsWith('- ')) {
        let list = '<ul>';
        while (lines[i]?.startsWith('- ')) list += '<li>' + format(lines[i++].slice(2)) + '</li>';
        i--;
        sections.push(list + '</ul>');
      } else if (line.startsWith('![')) {
        let images = '<div class="gallery">';
        while (lines[i]?.startsWith('![')) images += format(lines[i++]);
        i--;
        sections.push(images + '</div>');
      } else {
        sections.push('<p>' + format(line) + '</p>');
      }
    }
    return sections.join('\n');
  }

  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><title>Old Tab · Codex Evidence Pack</title>
    <style>
      @page { size:A4; margin:16mm 15mm 17mm; }
      * { box-sizing:border-box; }
      body { margin:0; font:10pt/1.44 "Segoe UI",sans-serif; color:#243035; }
      h1,h2,h3,h4 { color:#14181b; break-after:avoid; margin:1em 0 .48em; line-height:1.14; }
      h1 { font-size:34pt; margin:.45em 0; letter-spacing:-1.1pt; padding-bottom:12pt; border-bottom:4pt solid #e8b04a; }
      h2 { font-size:21pt; padding-bottom:5pt; border-bottom:1pt solid #d5d9d8; }
      h3 { font-size:14pt; } h4 { font-size:11pt; }
      p,ul { margin:0 0 8pt; orphans:3; widows:3; }
      table { width:100%; border-collapse:collapse; margin:8pt 0 15pt; font-size:8.5pt; }
      th,td { padding:5pt 6pt; text-align:left; vertical-align:top; border-bottom:1px solid #dcdedb; overflow-wrap:anywhere; }
      th { color:#faf8f3; background:#253137; }
      tbody tr:nth-child(even) { background:#f0f2ef; }
      .number { white-space:nowrap; font-variant-numeric:tabular-nums; }
      tr,figure,pre { break-inside:avoid; }
      thead { display:table-header-group; }
      code,pre { font-family:Consolas,monospace; overflow-wrap:anywhere; }
      pre { border-left:3px solid #e8b04a; background:#f0f2ef; padding:9pt; white-space:pre-wrap; font-size:8pt; }
      a,.source { color:#34594f; } a { text-decoration:underline; }
      .gallery { display:block; font-size:0; }
      figure { margin:0 2% 10pt 0; width:48%; vertical-align:top; display:inline-block; border:1px solid #d5d9d8; }
      img { width:100%; display:block; } figcaption { font:9pt/1.3 "Segoe UI",sans-serif; padding:6pt; }
      .artifact-list { columns:2; overflow-wrap:anywhere; }
    </style><body>${render(markdown)}
    <h3>Repository artifact paths</h3><p>These paths are relative to the repository’s docs directory.</p>
    <ul class="artifact-list">${[...artifactLinks].map(path => '<li id="' + assetId(path) + '">' + escape(decodeURI(path)) + '</li>').join('')}</ul>
    </body></html>`, { waitUntil: 'load' });
  const embedded = await page.locator('figure img').evaluateAll(images => images.every(img => img.complete && img.naturalWidth > 0));
  if (!embedded || !gallery.size) throw Error('Missing screenshot');
  const pdf = await page.pdf({
    path: temporary, printBackground: true, preferCSSPageSize: true, tagged: true, outline: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;padding:0 15mm;font:8pt Arial;color:#465558;display:flex;justify-content:space-between"><span>OLD TAB · CODEX EVIDENCE PACK</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
  });
  if (!pdf.length || pdf.length >= 10_000_000) throw Error('PDF must be under 10 MB');
  await rename(temporary, output);
  console.log('docs/OldTab-Codex-Evidence-Pack.pdf', pdf.length, 'bytes');
} finally {
  await browser.close();
  await rm(temporary, { force: true });
}
