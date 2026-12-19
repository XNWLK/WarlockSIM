// Builds index.html (the new layout, "layout M"; new.html until round 370, when it became the front page and the classic
// page moved to classic.html) from its partials in app/new/html/ (round 322).
//
//   node tools/build-new-html.js           writes index.html
//   node tools/build-new-html.js --check   writes nothing; exit code 1 when index.html is not what the partials make,
//                                          or when a partial is missing, included twice or not included at all
//
// The page frame is app/new/html/00-shell.html. A directive <!--#include NAME.html--> is replaced by that partial (a partial
// may include partials). Every partial in the folder must be included exactly once. Each included part is framed by the
// comments <!-- partial: NAME.html --> and <!-- /partial: NAME.html --> so you can see in index.html where it comes from, and
// the page gets a header comment saying that it is generated. index.html is committed and served as it is (no build at run
// time). tests/test-new-layout.js repeats this build (in the browser too) and fails when index.html is out of date.
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIR = path.join(ROOT, 'app', 'new', 'html');
const SHELL = '00-shell.html';
const OUT = path.join(ROOT, 'index.html');
const BANNER = '<!-- GENERATED FILE: tools/build-new-html.js makes index.html from app/new/html/*.html. Do not edit index.html by hand:\n' +
  '     edit the partials, then run  node tools/build-new-html.js  (with --check it only tests that index.html is up to date). -->\n';

// read(name) -> the partial's text, or null when there is no such file. Returns { html, used: { name: times } }.
function build(read) {
  const used = {};
  function expand(name, stack) {
    if (stack.indexOf(name) >= 0) throw new Error('include loop: ' + stack.concat(name).join(' > '));
    const text = read(name);
    if (text == null) throw new Error('missing partial: ' + name + (stack.length ? ' (included by ' + stack[stack.length - 1] + ')' : ''));
    used[name] = (used[name] || 0) + 1;
    return text.replace(/\r\n/g, '\n').replace(/<!--#include\s+([\w.-]+)\s*-->/g, function (m, inc) {
      return '<!-- partial: ' + inc + ' -->\n' + expand(inc, stack.concat(name)).replace(/\n$/, '') + '\n<!-- /partial: ' + inc + ' -->';
    });
  }
  let html = expand(SHELL, []);
  const dt = /^<!DOCTYPE html>\n/i.exec(html);
  html = dt ? dt[0] + BANNER + html.slice(dt[0].length) : BANNER + html;
  return { html: html, used: used };
}

function partials() { return fs.readdirSync(DIR).filter(function (f) { return /\.html$/.test(f); }).sort(); }
function readPartial(name) { const p = path.join(DIR, name); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; }

function main() {
  const check = process.argv.indexOf('--check') >= 0, problems = [];
  let res;
  try { res = build(readPartial); } catch (e) { console.log('build-new-html: ' + e.message); process.exit(1); }
  partials().forEach(function (f) {
    if (!res.used[f]) problems.push(f + ' is not included anywhere (its markup would be missing from index.html)');
    else if (res.used[f] > 1) problems.push(f + ' is included ' + res.used[f] + ' times (its ids would be doubled)');
  });
  if (!check) {
    if (problems.length) { problems.forEach(function (p) { console.log('build-new-html: ' + p); }); process.exit(1); }
    // written to a temporary file first, then renamed: several builders may run at once and a reader never sees half a file
    const tmp = OUT + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, res.html);
    try { fs.renameSync(tmp, OUT); } catch (e) { fs.copyFileSync(tmp, OUT); fs.unlinkSync(tmp); }
    console.log('build-new-html: wrote index.html (' + res.html.length + ' characters from ' + Object.keys(res.used).length + ' partials)');
    return;
  }
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : null;
  if (have == null) problems.push('index.html does not exist: run node tools/build-new-html.js');
  else if (have !== res.html) {
    const a = have.split('\n'), b = res.html.split('\n');
    let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    problems.push('index.html is out of date (first difference at line ' + (i + 1) + '): run node tools/build-new-html.js' +
      '\n  index.html:      ' + JSON.stringify((a[i] || '').slice(0, 120)) + '\n  the partials:  ' + JSON.stringify((b[i] || '').slice(0, 120)));
  }
  if (problems.length) { problems.forEach(function (p) { console.log('build-new-html --check: ' + p); }); process.exit(1); }
  console.log('build-new-html --check: index.html is up to date (' + Object.keys(res.used).length + ' partials)');
}

if (require.main === module) main();
else module.exports = { build: build, BANNER: BANNER, SHELL: SHELL };
