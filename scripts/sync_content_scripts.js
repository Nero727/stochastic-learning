// Writes one tag per level, interview, feature and style file into app/index.html, between the markers
// of each kind. Run from the project root after adding or removing a file:
//   node scripts/sync_content_scripts.js           rewrites app/index.html if it is out of date
//   node scripts/sync_content_scripts.js --check   only reports; exit code 1 if it is out of date
'use strict';

const fs = require('fs');
const path = require('path');

const APP = path.join(__dirname, '..', 'app');
const INDEX = path.join(APP, 'index.html');

const script = (folder) => (file) => '<script defer src="' + folder + '/' + file + '"></script>';

// One block per folder. Where its markers stand in index.html fixes the load order: styles after
// styles.css; levels, then interview problems, after course.js; features after levels.js and
// tutor-panel.js and before app.js. Inside a block the files load in alphabetical order.
const BLOCKS = [
  { name: 'css', folder: 'css', ext: '.css', tag: (file) => '<link rel="stylesheet" href="css/' + file + '">' },
  { name: 'content', folder: 'js/content', ext: '.js', tag: script('js/content') },
  { name: 'interview', folder: 'js/interview', ext: '.js', tag: script('js/interview') },
  { name: 'features', folder: 'js/features', ext: '.js', tag: script('js/features') }
];

// The files of a block: only its own type, so .gitkeep, notes and editor backups are passed over.
function listFiles(block) {
  const dir = path.join(APP, block.folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(block.ext) && !f.startsWith('.')).sort();
}

// index.html with every block rebuilt from its folder; line endings stay as they are in the file.
function render(html) {
  const eol = html.includes('\r\n') ? '\r\n' : '\n';
  let out = html;
  for (const block of BLOCKS) {
    const start = out.indexOf('<!-- ' + block.name + ':start');
    const end = out.indexOf('<!-- ' + block.name + ':end -->');
    if (start < 0 || end < start) throw new Error('Markers for "' + block.name + '" not found in app/index.html');
    const startLineEnd = out.indexOf('\n', start) + 1;
    const lines = listFiles(block).map((file) => '  ' + block.tag(file) + eol).join('');
    out = out.slice(0, startLineEnd) + lines + '  ' + out.slice(end);
  }
  return out;
}

function sync(options) {
  const html = fs.readFileSync(INDEX, 'utf8');
  const next = render(html);
  const changed = next !== html;
  if (changed && !(options && options.check)) fs.writeFileSync(INDEX, next);
  return { changed, counts: BLOCKS.map((block) => listFiles(block).length + ' ' + block.name).join(', ') };
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const result = sync({ check });
  if (check && result.changed) {
    console.error('app/index.html is out of date (' + result.counts + '). Run: node scripts/sync_content_scripts.js');
    process.exit(1);
  }
  console.log('app/index.html: ' + result.counts + (result.changed ? ' – updated' : ' – already up to date'));
}

module.exports = { BLOCKS, listFiles, render, sync };
