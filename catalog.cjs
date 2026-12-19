'use strict';
// Offline catalog builder. Source audio, supplied CUE sheets and sidecars are read-only.
const assert = require('node:assert/strict');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const Lyrics = require('./lyrics.js');

const pad = n => String(n).padStart(2, '0');
const key = name => path.resolve(name).toLowerCase();
const invalid = /[\x00-\x1f\x7f\u0085\u2028\u2029]/;
function text(value, field) {
  assert(typeof value === 'string' && value.trim() && !invalid.test(value), 'Invalid ' + field);
  return value;
}
function relative(value, field) {
  const parts = text(value, field).split(/[\\/]/);
  assert(parts.every(s => s && !/[<>:"|?*]|[. ]$/.test(s)), 'Invalid relative path for ' + field);
  return parts.join('/');
}
function inside(base, file) {
  const rel = path.relative(fs.realpathSync(base), fs.realpathSync(file));
  assert(!path.isAbsolute(rel) && rel.split(path.sep)[0] !== '..', 'Path escapes its root: ' + file);
}
function input(base, value, extension) {
  const file = path.resolve(base, text(value, extension + ' path'));
  const local = !/^[\\/]{2}/.test(value) && !value.replace(/^[A-Za-z]:[\\/]/, '').includes(':');
  assert(local && !invalid.test(file) && !file.includes('"') && path.extname(file).toLowerCase() === extension,
    'Expected a local ' + extension + ' file: ' + file);
  assert(fs.statSync(file).isFile(), 'Expected a file: ' + file);
  return file;
}

// Only generated, fixed-format names are passed here. Replace the directory entry
// rather than truncating an existing hard link to someone's original recording.
function write(file, data) {
  let dir = __dirname;
  for (const part of path.relative(dir, path.dirname(file)).split(path.sep).filter(Boolean)) {
    dir = path.join(dir, part);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);
    assert(fs.lstatSync(dir).isDirectory(), 'Refusing linked output directory: ' + dir);
  }
  const tmp = file + '.' + randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx' });
    fs.renameSync(tmp, file);
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}

// Scan RIFF chunks with word padding. The audio need not start at byte 44.
const buf = Buffer.alloc(4096);
function profile(file) {
  const fd = fs.openSync(file, 'r');
  try {
    function read(pos, size) {
      assert.equal(fs.readSync(fd, buf, 0, size, pos), size, 'Truncated WAV: ' + file);
      return buf;
    }
    const header = read(0, 12);
    assert(header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WAVE', file);
    const end = header.readUInt32LE(4) + 8;
    assert(end <= fs.fstatSync(fd).size, 'Truncated RIFF: ' + file);
    let format, start, length;
    for (let pos = 12; pos + 8 <= end; ) {
      const chunk = read(pos, 8);
      const id = chunk.toString('ascii', 0, 4), bytes = chunk.readUInt32LE(4);
      pos += 8;
      assert(pos + bytes <= end, 'Invalid RIFF chunk: ' + file);
      if (id === 'fmt ') {
        assert(!format && bytes >= 16, 'Invalid fmt chunk: ' + file);
        const fmt = read(pos, 16);
        const channels = fmt.readUInt16LE(2), rate = fmt.readUInt32LE(4), bits = fmt.readUInt16LE(14);
        const speed = fmt.readUInt32LE(8);
        assert(fmt.readUInt16LE(0) === 1 && channels === 2 && rate === 44100 && bits === 16 &&
          fmt.readUInt16LE(12) === 4 && speed === rate * 4, 'Expected 44.1 kHz 16-bit stereo PCM: ' + file);
        format = { codec: 'PCM', rate, bits, channels, bitrate: Math.round(speed * 8 / 1000) };
      } else if (id === 'data') {
        assert(start === undefined, 'Multiple data chunks: ' + file);
        start = pos;
        length = bytes;
      }
      pos += bytes + (bytes % 2);
    }
    assert(format && length >= 4 && length % 4 === 0, 'Invalid WAV: ' + file);
    const power = [], lr = [];
    const bytes = Math.min(length, buf.length), samples = Math.ceil(bytes / 8);
    const level = sum => Math.max(0, Math.min(25, Math.round(
      (20 * Math.log10(Math.max(1, Math.sqrt(sum / samples)) / 32768) + 48) * 25 / 48)));
    for (let i = 0; i < 256; i++) {
      const pos = start + Math.floor((i + .5) / 256 * (length - bytes) / 4) * 4;
      read(pos, bytes);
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
    return { format, dur: Math.max(.001, +(length / (format.rate * 4)).toFixed(3)), w, lr };
  } finally { fs.closeSync(fd); }
}

function sidecar(dest, disc, track, id) {
  const preferred = 'local/lyrics/' + dest + '/Disc ' + pad(disc) + '/' + pad(track) + '.lrc';
  for (const lrcFile of [preferred, 'local/lyrics/' + id + '.lrc']) {
    const file = path.join(__dirname, lrcFile);
    if (!fs.existsSync(file)) continue;
    inside(path.join(__dirname, 'local', 'lyrics'), file);
    const stat = fs.statSync(file);
    assert(stat.isFile() && stat.size <= 1024 * 1024, 'Expected LRC up to 1 MiB: ' + file);
    const lrc = Lyrics.decode(fs.readFileSync(file));
    assert(Lyrics.parse(lrc).length > 0, 'Missing LRC timestamps: ' + file);
    return { lrcFile, lrc };
  }
  return { lrcFile: preferred };
}

function makeCue(album, songs) {
  const quote = s => '"' + s.replaceAll('"', '＂') + '"';
  const lines = ['REM ALBUMARTIST ' + quote(album.artist), 'REM SERIES ' + quote(album.series),
    'REM DISCNUMBER ' + songs[0].disc, 'REM TOTALDISCS ' + album.discs];
  if (album.year) lines.push('REM DATE ' + album.year);
  lines.push('PERFORMER ' + quote(album.artist), 'TITLE ' + quote(album.name));
  for (const t of songs) {
    lines.push('FILE "' + t.wavPath + '" WAVE', '  TRACK ' + pad(t.track) + ' AUDIO',
      '    TITLE ' + quote(t.title), '    PERFORMER ' + quote(t.artist), '    INDEX 01 00:00:00');
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// Only accept one WAV per track with no index offset. Otherwise the displayed
// duration, lyrics and waveform could describe a different region of the disc.
function verifyCue(file, songs) {
  const lines = new TextDecoder('utf-8', {fatal:true}).decode(fs.readFileSync(file)).split(/\r\n?|\n/);
  const directives = lines.map(s => s.trim()).filter(s => /^(FILE|TRACK|INDEX|PREGAP|POSTGAP)\b/i.test(s));
  assert.equal(directives.length, songs.length * 3, 'Unexpected CUE layout: ' + file);
  for (const [i, song] of songs.entries()) {
    const entry = /^FILE\s+"([^"]+)"\s+WAVE$/i.exec(directives[3 * i]);
    const track = /^TRACK\s+(\d+)\s+AUDIO$/i.exec(directives[3 * i + 1]);
    assert(entry && key(path.resolve(path.dirname(file), entry[1])) === key(song.wavPath) &&
      Number(track?.[1]) === song.track && /^INDEX\s+01\s+00:00:00$/i.test(directives[3 * i + 2]),
      'CUE mismatch at track ' + song.track + ': ' + file);
  }
}

function build(manifest, root) {
  const discs = JSON.parse(fs.readFileSync(manifest, 'utf8').replace(/^\uFEFF/, ''));
  assert(Array.isArray(discs) && discs.length, 'Expected at least one CD');
  const base = path.dirname(path.resolve(manifest));
  const groups = new Map(), ids = new Set(), cueFiles = new Set(), layouts = new Map();
  const output = path.join(__dirname, 'local', 'nightwatch-cues');
  const covers = new Map();
  for (const d of discs) {
    const dest = relative(d.dest, 'dest');
    assert(Number.isSafeInteger(d.disc) && d.disc > 0 && Array.isArray(d.tracks) &&
      d.tracks.length && d.tracks.length <= 99, 'Invalid CD: ' + dest);
    if (!groups.has(dest)) groups.set(dest, []);
    groups.get(dest).push(d);
  }

  const collection = Array.from(groups, ([dest, parts]) => {
    parts.sort((a, b) => a.disc - b.disc);
    const first = parts[0];
    // Stable across reordering and moving the library root. Explicit releaseId
    // also keeps favorites intact if the album directory itself gets renamed.
    const identity = text(first.releaseId ?? dest, 'releaseId');
    const id = 'ri-' + createHash('sha256').update(identity).digest('hex').slice(0, 20);
    assert(!ids.has(id), 'Duplicate releaseId: ' + identity);
    ids.add(id);
    const img = path.resolve(root, dest, relative(first.coverName ?? 'cover.jpg', 'coverName'));
    inside(root, img);
    const ext = path.extname(img).toLowerCase();
    assert(/^\.(png|jpe?g)$/.test(ext) && fs.statSync(img).isFile(), 'Expected a JPG or PNG cover: ' + img);
    const cover = 'assets/covers/' + id + ext;
    covers.set(path.join(__dirname, cover), img);
    const album = { id, name: text(first.album, 'album'), artist: text(first.artist, 'artist'),
      series: text(first.series ?? '未分类', 'series'), year: first.year ?? '', discs: parts.length, cover };
    assert(/^(?:\d{4})?$/.test(String(album.year)) && ['string', 'number'].includes(typeof album.year), 'Invalid year');
    const songs = parts.flatMap((d, i) => {
      assert.equal(d.disc, i + 1, 'Disc numbers must start at 1 and be consecutive');
      assert.equal(d.releaseId ?? dest, identity, 'Inconsistent releaseId: ' + dest);
      const discId = id + '-d' + pad(d.disc);
      const cuePath = d.cuePath === undefined ? path.join(output, discId + '.cue') : input(base, d.cuePath, '.cue');
      assert(!cueFiles.has(key(cuePath)), 'Duplicate CUE: ' + cuePath);
      cueFiles.add(key(cuePath));
      const rows = d.tracks.map((t, j) => {
        const track = j + 1, songId = discId + '-t' + pad(track);
        const wavPath = input(base, t.src, '.wav');
        return { id: songId, disc: d.disc, track, title: text(t.title, 'title'),
          artist: text(t.performer ?? d.artist ?? album.artist, 'performer'),
          path: pathToFileURL(wavPath).href, wavPath, cuePath, ...profile(wavPath),
          ...sidecar(dest, d.disc, track, songId) };
      });
      if (d.cuePath === undefined) layouts.set(cuePath, makeCue(album, rows));
      else verifyCue(cuePath, rows);
      return rows;
    });
    return { ...album, songs };
  });

  // Validate all source files before replacing any previous output.
  const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  assert(page.includes('assets/demo.js'), 'Expected the public index.html template');
  for (const [file, src] of covers) if (key(file) !== key(src)) write(file, fs.readFileSync(src));
  for (const [file, cue] of layouts) write(file, cue);
  write(path.join(__dirname, 'assets', 'collection.js'), 'const collection=' + JSON.stringify(collection) + ';');
  write(path.join(__dirname, 'index.local.html'), page.replace('assets/demo.js', 'assets/collection.js'));
  const tracks = collection.flatMap(a => a.songs);
  console.log('index.local.html ready', {albums: collection.length, discs: discs.length, tracks: tracks.length,
    generatedCues: layouts.size, lyrics: tracks.filter(t => t.lrc).length});
}

const [manifest, root] = process.argv.slice(2);
if (!manifest || !root) {
  console.error('Usage: node catalog.cjs <library.json> <cover-root>');
  process.exitCode = 1;
} else {
  build(manifest, root);
}
