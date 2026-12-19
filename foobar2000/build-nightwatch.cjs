'use strict';
// Create an importable theme in the project. Never write to the player profile.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const cat = (...parts) => Buffer.concat(parts);
const hex = value => Buffer.from(value, 'hex');
const u32 = value => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(value);
  return b;
};
const sized = data => cat(u32(data.length), data);
const str = text => sized(Buffer.from(text, 'utf8'));
const checksum = data => crypto.createHash('md5').update(data).digest(); // Required by .fth.
const toolbarID = '4683954fd5b44c48aaca2eb6fe004a49';
const pageID = '511d69160b44554ea459f1afa3ebf343';
const webViewID = hex('e2e3bada1dd3aa4f88aef150d6803385');

function parseTheme(bytes) {
  assert(bytes.subarray(0, 16).equals(hex('98baa0add436164a8e14415f73b4cb21')), 'Invalid .fth header');
  const fields = new Map();
  let pos = 20;
  for (let n = bytes.readUInt32LE(16); n > 0; n--) {
    const key = bytes.subarray(pos, pos + 16).toString('hex');
    const size = bytes.readUInt32LE(pos + 16);
    const digest = bytes.subarray(pos + 20, pos + 36);
    pos += 36;
    const data = bytes.subarray(pos, pos + size);
    assert(!fields.has(key) && data.length === size && checksum(data).equals(digest),
      'Invalid .fth record ' + key);
    fields.set(key, data);
    pos += size;
  }
  assert.equal(pos, bytes.length, 'Unexpected trailing data in .fth');
  return fields;
}

function makeTheme(html, dataDir) {
  // Reuse the public status bar, colours and menu. Replace the complete Facet layout.
  const base = fs.readFileSync(path.join(__dirname, 'CD Library.fth'));
  const fields = parseTheme(base);
  const toolbar = fields.get(toolbarID);
  assert(toolbar && toolbar.readUInt32LE(4) === 5 && toolbar.readUInt32LE(32) === 0,
    'Unexpected CD Library toolbar format');
  fields.set(toolbarID, cat(u32(0), u32(1), toolbar.subarray(8, 36)));

  // foo_uie_webview configuration v7. Use a persistent profile for listening history.
  const alignment = Buffer.alloc(8);
  alignment.writeDoubleLE(0.25);
  const panel = cat(webViewID, u32(7), str(html), str('夜航 03'), str(dataDir),
    u32(100), u32(0), alignment, str('NightWatch03'), u32(0), Buffer.from([0]), u32(1));
  const labels = cat(u32(1), webViewID, str('WebView'));
  const page = fields.get(pageID);
  assert(page && page.readUInt32LE(0) === 2, 'Unexpected CD Library page format');
  fields.set(pageID, cat(page.subarray(0, 20), sized(panel),
    hex('0d15f89ce6f20c4285ee13256771d0dd'), sized(labels)));

  const theme = cat(base.subarray(0, 20), ...Array.from(fields, ([key, data]) =>
    cat(hex(key), u32(data.length), checksum(data), data)));
  assert.deepEqual(parseTheme(theme), fields);
  return theme;
}

function requireFile(file) {
  assert(fs.statSync(file, { throwIfNoEntry: false })?.isFile(), '缺少文件 ' + file);
}

function requireX64(file) {
  requireFile(file);
  const b = fs.readFileSync(file);
  const pe = b.length >= 64 ? b.readUInt32LE(60) : b.length;
  assert(pe + 6 <= b.length && b.readUInt16LE(0) === 0x5a4d &&
    b.readUInt32LE(pe) === 0x4550 && b.readUInt16LE(pe + 4) === 0x8664,
    '需要 Windows x64 版本 ' + file);
}

function main(args) {
  assert(args.length === 1 && args[0].trim(),
    '用法 node foobar2000/build-nightwatch.cjs "<便携版 foobar2000 目录>"');
  assert.equal(process.platform, 'win32', '请在使用此主题的 Windows 电脑上运行');
  const root = path.resolve(__dirname, '..');
  const player = path.resolve(args[0]);
  const profile = path.join(player, 'profile');
  const component = path.join(profile, 'user-components-x64', 'foo_uie_webview');
  requireFile(path.join(player, 'portable_mode_enabled'));
  requireX64(path.join(player, 'foobar2000.exe'));
  requireX64(path.join(component, 'foo_uie_webview.dll'));
  requireX64(path.join(component, 'WebView2Loader.dll'));
  const html = path.join(root, 'index.local.html');
  requireFile(html);
  requireFile(path.join(root, 'assets', 'collection.js'));

  const bytes = makeTheme(html, path.join(profile, 'foo_uie_webview'));
  const local = path.join(root, 'local');
  fs.mkdirSync(local, { recursive: true });
  const output = path.join(local, 'NightWatch03.fth');
  const temp = output + '.' + crypto.randomUUID() + '.tmp';
  fs.writeFileSync(temp, bytes, { flag: 'wx' });
  try {
    fs.renameSync(temp, output);
  } finally {
    if (fs.existsSync(temp)) fs.unlinkSync(temp);
  }
  console.log('已生成本机主题', output, '(' + bytes.length + ' bytes)');
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { makeTheme };
