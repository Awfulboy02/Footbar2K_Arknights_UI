'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

function wav() {
  // One second, left-only, with an odd-sized metadata chunk and padding.
  const data = Buffer.alloc(54 + 176400);
  data.write('RIFF');
  data.writeUInt32LE(data.length - 8, 4);
  data.write('WAVEJUNK', 8);
  data.writeUInt32LE(1, 16);
  data.write('fmt ', 22);
  data.writeUInt32LE(16, 26);
  data.writeUInt16LE(1, 30);
  data.writeUInt16LE(2, 32);
  data.writeUInt32LE(44100, 34);
  data.writeUInt32LE(176400, 38);
  data.writeUInt16LE(4, 42);
  data.writeUInt16LE(16, 44);
  data.write('data', 46);
  data.writeUInt32LE(176400, 50);
  for (let n = 54; n < data.length; n += 4) data.writeInt16LE(8192, n);
  return data;
}

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nightwatch-catalog-'));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const file = (...parts) => path.join(root, ...parts);
  for (const name of ['catalog.cjs', 'lyrics.js', 'index.html']) {
    fs.copyFileSync(path.join(__dirname, '..', name), file(name));
  }
  const source = wav();
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK+kAAAAASUVORK5CYII=', 'base64');
  const discs = ['same', 'same', 'other'].map((dest, i) => {
    fs.mkdirSync(file('local', 'covers', dest), {recursive:true});
    fs.writeFileSync(file('local', 'covers', dest, 'cover.png'), image);
    const src = '音轨 ' + i + '.wav';
    fs.writeFileSync(file('local', src), source);
    return {dest, album:'Album', artist:'Ensemble', year:2026, disc:i === 1 ? 2 : 1,
      coverName:'cover.png', tracks:[{title:'Track "1"', src}]};
  });
  function run(valid = true) {
    fs.writeFileSync(file('local', 'library.json'), JSON.stringify(discs));
    const result = spawnSync(process.execPath, ['catalog.cjs', 'local/library.json', 'local/covers'],
      { cwd:root, encoding:'utf8', windowsHide:true });
    assert.equal(result.status === 0, valid, result.stderr);
    if (!valid) return;
    const script = fs.readFileSync(file('assets','collection.js'), 'utf8');
    return JSON.parse(script.slice('const collection='.length, -1));
  }
  return { root, file, discs, run, source };
}

test('multi-disc WAV, CUE, sidecars, identity and original audio', t => {
  const { file, discs, run, source } = fixture(t);
  const dir = file('local','lyrics','same','Disc 02');
  fs.mkdirSync(dir, {recursive:true});
  fs.writeFileSync(path.join(dir, '01.lrc'), '[00:00.25]Sample\n[00:00.25]示例');
  const [album, other] = run();
  const songs = [...album.songs, ...other.songs];
  assert.equal(new Set(songs.map(s => s.id)).size, 3);
  assert.equal(new Set(songs.map(s => s.cuePath)).size, 3);
  assert.deepEqual(songs.map(s => [s.disc,s.track]), [[1,1],[2,1],[1,1]]);
  assert.deepEqual(songs.map(s => !!s.lrc), [false,true,false]);
  for (const row of songs) {
    assert.deepEqual(row.format, {codec:'PCM', rate:44100, bits:16, channels:2, bitrate:1411});
    assert.equal(row.dur, 1);
    assert.equal(row.w.length, 256);
    assert.equal(row.lr.length, 512);
    assert(row.lr[0] > 0 && row.lr[1] === 0);
    assert(fs.readFileSync(row.wavPath).equals(source));
    const cue = fs.readFileSync(row.cuePath, 'utf8');
    assert(cue.includes('FILE "' + row.wavPath + '" WAVE'));
    assert(cue.includes('TITLE "Track ＂1＂"'));
  }
  assert(fs.readFileSync(file('index.local.html'), 'utf8').includes('assets/collection.js'));
  fs.writeFileSync(file('local','lyrics',other.songs[0].id+'.lrc'), '[00:00]Test');
  discs.reverse();
  const [again, multi] = run();
  assert.equal(again.id, other.id);
  assert.equal(again.songs[0].lrc, '[00:00]Test');
  assert.deepEqual(multi, album);
});

test('a supplied CUE is validated and never rewritten', t => {
  const { file, discs, run } = fixture(t);
  const cue = file('local', 'existing.cue');
  const original = 'FILE "音轨 0.wav" WAVE\n TRACK 01 AUDIO\n INDEX 01 00:00:00\n';
  fs.writeFileSync(cue, original);
  discs[0].cuePath = 'existing.cue';
  assert.equal(run()[0].songs[0].cuePath, cue);
  assert.equal(fs.readFileSync(cue, 'utf8'), original);
  fs.writeFileSync(cue, original.replace('00:00:00','00:01:00'));
  run(false);
});

test('one generated CUE per disc with separate files and consecutive track numbers', t => {
  const { file, discs, run, source } = fixture(t);
  fs.writeFileSync(file('local', 'extra.wav'), source);
  discs[0].tracks.push({title:'Second', performer:'Solo', src:'extra.wav'});
  const [first, second, nextDisc] = run()[0].songs;
  assert.equal(first.cuePath, second.cuePath);
  assert.notEqual(first.cuePath, nextDisc.cuePath);
  assert.equal(second.track, 2);
  assert.equal(nextDisc.track, 1);
  const cue = fs.readFileSync(second.cuePath, 'utf8');
  assert.equal(cue.match(/^FILE /gm).length, 2);
  assert(cue.includes('FILE "' + second.wavPath + '" WAVE\r\n  TRACK 02 AUDIO'));
  assert(cue.includes('PERFORMER "Solo"'));
});

test('invalid data, path traversal and injected CUE directives leave previous index intact', t => {
  const { file, discs, run } = fixture(t);
  run();
  const index = file('assets','collection.js');
  const saved = fs.readFileSync(index);
  const original = structuredClone(discs);
  for (const mutate of [
    d => { d[2].tracks[0].title = 'bad"\nFILE "other.wav" WAVE'; },
    d => { d[2].coverName = '../same/cover.png'; },
    d => { d[2].dest = 'other/../same'; },
    d => { d[1].disc = 3; },
    d => { d[2].tracks[0].src = 'file:///remote.wav'; }
  ]) {
    discs.splice(0, discs.length, ...structuredClone(original));
    mutate(discs);
    run(false);
    assert(fs.readFileSync(index).equals(saved));
  }
});
