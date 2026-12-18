// Rebuild the CD Library layout without reading the foobar2000 installation.
// All 16-byte identifiers below are in .fth byte order.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const panel = require('./panel.cjs');

const cat = (...parts) => Buffer.concat(parts);
const id = s => {
  assert.match(s, /^[0-9a-f]{32}$/);
  return Buffer.from(s, 'hex');
};
function u(n) {
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(n >>> 0);
  return buf;
}
const sized = b => cat(u(b.length), b);
const str = s => sized(Buffer.from(s, 'utf8'));
const md5 = b => crypto.createHash('md5').update(b).digest(); // .fth record checksum

const topBottom = id('908e892e6878e14cab77b48648f9330d');
const leftRight = id('866e6c6a9836b74fbe37647b885db626');
const viewer = id('5ce8849dbf6fa24f898c3b7112cfb8ca');
const tabs = id('3b857f80baec56478dc5edd2c41cb34c');
const list = id('29c6c1b0f9a95447ac3085e2cab50727');

function split(direction, first, second, share) {
  // Each child starts with its component ID. The splitter stores both IDs first.
  return cat(direction, first.subarray(0, 16), second.subarray(0, 16),
    u(first.length - 16), u(second.length - 16), u(share),
    first.subarray(16), second.subarray(16), u(96), u(-1), u(-1));
}

function playlist() {
  const columns = [
    ['碟 · 轨', '$ifgreater(%totaldiscs%,1,%discnumber% · ,)%tracknumber%', 70],
    ['曲名', '%title%', 405],
    ['艺术家', '%artist%', 255],
    ['专辑', '%album%', 420],
    ['发行年份', '[%date%]', 95],
    ['时长', '%length%', 86],
  ];
  const custom = columns.map(([name, pattern, width]) =>
    cat(u(1), Buffer.alloc(16), str(name), str(pattern), u(width), u(96)));
  return cat(tabs, list, u(1 + custom.length), u(0),
    id('debe4dbe6ffcee48ab9cbed6522974c7'), u(0), u(0), u(49), u(96),
    ...custom, Buffer.alloc(16));
}

function page() {
  const payload = panel.makePanel();
  const { panes, search, singleClick } = panel.parsePanel(payload);
  const [series, artist, album] = panel.namesZH;
  assert.deepEqual(panes.map(p => p.columns), [[series], [artist], [album, artist]]);
  assert.ok(panes[2].multi && panes[2].display === 1 && singleClick);
  assert.equal(search, '');
  const cover = cat(viewer, u(1), id('4e6fe6f109fe944b91a367c23ed1445e'));
  const main = split(topBottom, cat(panel.guidLE, payload),
    split(leftRight, cover, playlist(), 1480), 7120);
  const elements = [
    [topBottom, 'Splitter (top/bottom)'], [leftRight, 'Splitter (left/right)'],
    [panel.guidLE, 'Facet Browser'], [viewer, 'Album Art Viewer'],
    [tabs, 'Playlist Tabs'], [list, 'Playlist View'],
  ];
  const labels = cat(u(elements.length), ...elements.map(([key, name]) => cat(key, str(name))));
  return cat(u(2), id('fdca726804f71f4a9223b1249c4ee2f5'), sized(main),
    id('0d15f89ce6f20c4285ee13256771d0dd'), sized(labels));
}

function toolbar() {
  const buttons = [
    '288037c35f167443966c2fa2e0fcd3a8', '153bf8d3afd486458bd04ea415e31fe1',
    '6252effca57f2e45a527c14e0cb582de', '66459c050847bf4e81396a8ea5a9dfc8',
    'a09588e5f0a2b64587991440e4db7284', '65a7bd42a830fa40bfa46a4e2f2b2ce9',
  ];
  const controls = cat(u(buttons.length), ...buttons.map(b => cat(id(b), u(4), id(b))));
  const items = [
    ['e074c0076f12c8409ddee9f94c51f439', 379],
    ['103aa1e924b5ca4f95fe188b6af4fde6', 186, controls],
    ['7cf177df77f0be45801c673cfd08d1eb', 150],
    ['4d7bbc74869d7d40a2d97a7f58cc0d5f', 120],
    ['199c60774564bb49bc9997e3bdf20dbc', 300],
  ];
  return cat(u(0), u(items.length), ...items.map(([key, width, data = Buffer.alloc(0)]) =>
    cat(id(key), u(width), u(0), sized(data))));
}

function theme() {
  const status = '$if(%isplaying%,[%artist%  ·  ]%title%     |     ,)%codec%  ·  $info(bitspersample) bit  ·  %samplerate% Hz  ·  %channels%     |     %playback_time%[ / %length%]';
  const colors = cat(u(4),
    id('e78bd35d8aff6f41882da48e318785b2'), u(0x80000000),
    id('c140fc16ba1c8543933be9327f6e351f'), u(0x80ffffff),
    id('4280f9d26a3e3a42b8666501fea97593'), u(0x80cc6600),
    id('6ba3e1eb0a7e9a468ec5cf03129040b5'), u(0x80d47800));
  const records = [
    ['2dc67036c82c624797a02440abe8518d', cat(u(1), u(0), str(status))],
    ['4683954fd5b44c48aaca2eb6fe004a49', toolbar()],
    ['511d69160b44554ea459f1afa3ebf343', page()],
    ['57859e77112f9940a04d527d1b61742a', u(0)],
    ['8cee8c598d8a8d48aa95ca5bda02622d', colors],
  ];
  return cat(id('98baa0add436164a8e14415f73b4cb21'), u(records.length),
    ...records.map(([key, data]) => cat(id(key), u(data.length), md5(data), data)));
}

if (require.main === module) {
  const args = process.argv.slice(2);
  assert.ok(!args.length || (args.length === 1 && args[0] === '--write'),
    'Usage: node build-theme.cjs [--write]');
  const file = path.join(__dirname, 'CD Library.fth');
  const expected = theme();
  if (args[0] === '--write') fs.writeFileSync(file, expected);
  assert.ok(fs.readFileSync(file).equals(expected), 'CD Library.fth differs from the generated layout');
  console.log('CD Library.fth OK', expected.length, 'bytes',
    crypto.createHash('sha256').update(expected).digest('hex'));
}
