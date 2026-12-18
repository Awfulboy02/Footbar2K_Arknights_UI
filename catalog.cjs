'use strict';
// Build a local, offline catalog. Nothing here modifies the WAVs or foobar2000.
const fs = require('node:fs');
const p = require('node:path');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

const [manifest, root] = process.argv.slice(2);
if (!manifest || !root) {
  console.error('Usage: node catalog.cjs <library.json> <cover-root>');
  process.exit(1);
}
const discs = JSON.parse(fs.readFileSync(manifest, 'utf8').replace(/^\uFEFF/, ''));
assert.ok(Array.isArray(discs) && discs.length, 'Expected at least one CD');
const albums = new Map();
for (const disc of discs) {
  assert.ok(disc.dest && disc.album && disc.artist && disc.tracks?.length, 'Missing CD metadata');
  if (!albums.has(disc.dest)) albums.set(disc.dest, []);
  albums.get(disc.dest).push(disc);
}

const buf = Buffer.alloc(4096);
const nbin = 256;
function profile(filename) {
  const handle = fs.openSync(filename, 'r');
  try {
    const size = fs.fstatSync(handle).size;
    const fail = () => { throw Error('Expected a 44.1 kHz, 16-bit stereo PCM WAV: ' + filename); };
    if (fs.readSync(handle, buf, 0, 12, 0) !== 12 ||
        buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') fail();
    let valid = false, start = 0, length = 0;
    for (let pos = 12; pos + 8 <= size;) {
      if (fs.readSync(handle, buf, 0, 8, pos) !== 8) fail();
      const id = buf.toString('ascii', 0, 4);
      const n = buf.readUInt32LE(4);
      pos += 8;
      if (pos + n > size) fail();
      if (id === 'fmt ') {
        if (n < 16 || fs.readSync(handle, buf, 0, 16, pos) !== 16) fail();
        valid = buf.readUInt16LE(0) === 1 && buf.readUInt16LE(2) === 2 &&
          buf.readUInt32LE(4) === 44100 && buf.readUInt16LE(12) === 4 && buf.readUInt16LE(14) === 16;
      }
      if (id === 'data') { start = pos; length = n; break; }
      pos += n + (n % 2);
    }
    if (!valid || length < 4 || length % 4) fail();

    // Sample both channels in 256 windows and convert RMS to 25 meter levels.
    const power = [], lr = [];
    const bytes = Math.min(length, buf.length);
    const samples = Math.ceil(bytes / 8);
    const level = sum => Math.max(0, Math.min(25,
      Math.round((20 * Math.log10(Math.max(1, Math.sqrt(sum / samples)) / 32768) + 48) * 25 / 48)));
    for (let i = 0; i < nbin; i++) {
      const pos = start + Math.floor(((i + .5) / nbin) * (length - bytes) / 4) * 4;
      if (fs.readSync(handle, buf, 0, bytes, pos) !== bytes) fail();
      let left = 0, right = 0;
      for (let j = 0; j < bytes; j += 8) {
        left += buf.readInt16LE(j) ** 2;
        right += buf.readInt16LE(j + 2) ** 2;
      }
      power.push(Math.sqrt((left + right) / (2 * samples)));
      lr.push(level(left), level(right));
    }
    const max = Math.max(500, ...power);
    const w = power.map(x => Math.min(100, Math.round(100 * Math.pow(x / max, .82))));
    return { w, lr, dur: Math.max(.001, +(length / 176400).toFixed(3)) };
  } finally {
    fs.closeSync(handle);
  }
}

const assets = p.join(__dirname, 'assets');
fs.mkdirSync(p.join(assets, 'covers'), {recursive: true});
const collection = Array.from(albums.values(), (group, i) => {
  group.sort((a,b) => a.disc - b.disc);
  const first = group[0];
  const coverFile = p.resolve(root, first.dest, first.coverName || 'cover.jpg');
  const relative = p.relative(p.resolve(root), coverFile);
  assert.ok(!p.isAbsolute(relative) && !relative.split(p.sep).includes('..'), 'Cover must be inside cover-root');
  const ext = p.extname(coverFile).toLowerCase();
  assert.match(ext, /^\.(png|jpe?g)$/);
  const cover = 'assets/covers/' + String(i+1).padStart(2,'0') + ext;
  fs.copyFileSync(coverFile, p.join(__dirname, cover));
  const songs = group.flatMap((d, k) => {
    assert.equal(d.disc, k + 1, 'Disc numbers must start at 1 and be consecutive');
    return d.tracks.map((t, n) => {
      assert.ok(typeof t.title === 'string' && t.title && /\.wav$/i.test(t.src), 'Missing title or WAV');
      const source = p.resolve(p.dirname(manifest), t.src);
      return {disc:d.disc, track:n+1, title:t.title, artist:t.performer || d.artist,
        path:pathToFileURL(source).href, ...profile(source)};
    });
  });
  return {name:first.album, artist:first.artist, series:first.series || '未分类',
    year:first.year || '', discs:group.length, cover, songs};
});

fs.writeFileSync(p.join(assets, 'collection.js'), 'const collection=' + JSON.stringify(collection) + ';');
const page = fs.readFileSync(p.join(__dirname, 'index.html'), 'utf8');
fs.writeFileSync(p.join(__dirname, 'index.local.html'), page.replace('assets/demo.js', 'assets/collection.js'));
console.log('index.local.html ready', {albums: collection.length, discs: discs.length,
  tracks: collection.reduce((total,d) => total + d.songs.length, 0)});
