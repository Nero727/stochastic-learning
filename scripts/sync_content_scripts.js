// Writes one <script> tag per file in app/js/content/ into app/index.html (between the content markers).
// Run from the project root after adding or removing a level: node scripts/sync_content_scripts.js
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'app');
const indexFile = path.join(root, 'index.html');
const files = fs.readdirSync(path.join(root, 'js', 'content')).filter((f) => f.endsWith('.js')).sort();

const html = fs.readFileSync(indexFile, 'utf8');
const start = html.indexOf('<!-- content:start');
const end = html.indexOf('<!-- content:end -->');
if (start < 0 || end < 0) throw new Error('Content markers not found in app/index.html');

const startLineEnd = html.indexOf('\n', start) + 1;
const block = files.map((f) => '  <script defer src="js/content/' + f + '"></script>\n').join('');
fs.writeFileSync(indexFile, html.slice(0, startLineEnd) + block + '  ' + html.slice(end));
console.log('app/index.html: ' + files.length + ' content files');
