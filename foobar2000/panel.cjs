// Independent serializer for Facet Browser v1.4.1, BrowserConfig v7.
// https://github.com/faljanubi/facet-browser/tree/v1.4.1/src
// config.cpp BrowserConfig::writePane + write, browser.cpp makeConfig.
// All panel configuration is assembled in memory.
const assert = require('node:assert/strict');
const guidLE = Buffer.from('916aaef32b883747b9442d787217af90', 'hex');
const namesZH = ['CD 系列', '专辑艺术家', '专辑'];

function makePanel(names = namesZH, options = {}) {
  assert.equal(names.length, 3);
  for (const key of names) assert.ok(typeof key === 'string' && key.length && !key.includes('\0'));
  const [series, artist, album] = names;
  const { scale = 108, weights = [1430, 1560, 7010], toolbarBottom = false } = options;
  assert.ok(Number.isInteger(scale) && scale >= 40 && scale <= 300);
  assert.equal(weights.length, 3);
  assert.ok(weights.every(n => Number.isInteger(n) && n > 0));
  const out = [];
  function u32(n) { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); out.push(b); }
  function bool(n) { out.push(Buffer.from([n ? 1 : 0])); }
  function text(s) { const b = Buffer.from(s, 'utf8'); u32(b.length); out.push(b); }
  function pane(columns, weight, art = false) {
    u32(columns.length); columns.forEach(text);
    u32(0);                             // no extra statistics
    u32(art ? 1 : 0); u32(0);          // ArtBottom or Columns, Front cover
    bool(!art); bool(false);            // All summary in lists only, OR
    u32(0); bool(false); u32(weight); u32(-1); // ascending, weight, no sort statistic
    u32(0);                             // auto-fit column widths
    u32(art ? scale : 100); text('');   // artScale, no custom-stat name
    bool(columns.length > 1); text(''); // multiColumns, sortKey
    text(art ? '%album artist%|%album%' : '');
    u32(0); text('');                   // no selection or remembered scroll position
  }
  u32(7); u32(3);
  pane([series], weights[0]);
  pane([artist], weights[1]);
  pane([album, artist], weights[2], true);
  u32(0); u32(0); bool(false);         // Media Library, no filters
  u32(0);                              // SendToSelectionKeepPlaying
  bool(true); bool(toolbarBottom); bool(true); // toolbar, position, run on selection
  u32(31); u32(-1); text('');          // all toolbar items, no middle action, blank search
  return Buffer.concat(out);
}

function parsePanel(buf) {
  let p = 0;
  function num() { const v = buf.readInt32LE(p); p += 4; return v; }
  function bool() { const v = buf.readUInt8(p++); assert.ok(v <= 1); return Boolean(v); }
  function text() {
    const n = num(); assert.ok(n >= 0 && p+n <= buf.length);
    const str = buf.toString('utf8', p, p+n); p += n; return str;
  }
  function list(read) {
    const n = num(); assert.ok(n >= 0 && n < 256);
    return Array.from({ length: n }, read);
  }
  assert.equal(num(), 7);
  const panes = list(() => ({
    columns:list(text), stats:list(num), display:num(), artType:num(),
    summary:bool(), andLogic:bool(), sortColumn:num(), sortDescending:bool(),
    weight:num(), sortStat:num(), widths:list(() => [text(),num()]),
    scale:num(), statName:text(), multi:bool(), sortKey:text(), sortPattern:text(),
    selected:list(text), topKey:text()
  }));
  const cfg = { panes, source:num(), filters:list(text), multiple:bool(), action:num(),
    toolbar:bool(), bottom:bool(), singleClick:bool(), items:num(), middle:num(), search:text() };
  assert.equal(p, buf.length);
  return cfg;
}

module.exports = { makePanel, parsePanel, guidLE, namesZH };
