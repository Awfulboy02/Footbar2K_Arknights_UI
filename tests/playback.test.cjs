'use strict'
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const vm = require('node:vm')
const lyrics = require('../lyrics.js')
const source = f => readFileSync(join(__dirname, '..', f), 'utf8')
const makeDeck = window => vm.runInNewContext(source('engine.js') + '\nmakeDeck',
  { window, setTimeout: () => {}, setInterval: () => {} })

test('public demo does not access foobar2000 or an audio element', async () => {
  const albums = vm.runInNewContext(source('assets/demo.js') + '\ncollection')
  let calls = 0
  const create = makeDeck({ get chrome() { calls++; throw Error('unexpected host access') } })
  const deck = create(albums, () => {}, () => {})
  deck.connect()
  await deck.start(0, 1)
  deck.volume(0)
  deck.mute()
  deck.seek(90)
  assert.equal(calls, 0)
  assert.equal(deck.state.demo, true)
  assert.equal(deck.state.online, false)
  assert.equal(deck.byId.size, 50)
  assert.doesNotMatch(source('index.html'), /<audio\b/i)
  assert.equal(lyrics.at(lyrics.parse(albums[0].songs[0].lrc), 68), 4)
})

test('parse offsets, duplicates and bilingual cues, including backward seeks', () => {
  const rows = lyrics.parse('[offset:+100]\n[00:02.00][00:06.00]sea\n[00:02.00]海\n[00:02.00]sea')
  assert.deepEqual(rows, [{time:1.9,lines:['sea','海']}, {time:5.9,lines:['sea']}])
  assert.equal(lyrics.at(rows, 6), 1)
  assert.equal(lyrics.at(rows, 1.9), 0)
  assert.equal(lyrics.at(rows, 1), -1)
  assert.equal(lyrics.at(lyrics.parse('no cues'), 20), -1)
})

test('follow native CUE location, reconnect and preserve volume without replay', () => {
  const songs = [1, 2].map(d => ({id:'song'+d, title:'Echo', track:1, disc:d,
    dur:90, cuePath:'disc'+d+'.cue', wavPath:'disc'+d+'.wav'}))
  const host = {
    componentVersionText:'test', isPlaying:true, isPaused:false, volume:-32, isMuted:false,
    position:35, length:0, canSeek:true,
    getFormattedText: () => 'file://disc2.cue|1|01|PCM||Echo'
  }
  const window = {}
  const deck = makeDeck(window)([{id:'album',songs}], () => {}, () => {})
  deck.connect()
  assert.equal(deck.state.online, false)
  window.chrome = {webview:{hostObjects:{sync:{foo_uie_webview:host}}}}
  deck.poll()
  assert.equal(deck.state.ref.song, songs[1])
  assert.equal(deck.state.position, 35)
  assert.equal(deck.state.duration, 90)
  assert.equal(deck.lookup('DISC1.CUE', 1).song, songs[0])
  assert.equal(deck.lookup('disc2.wav', 0).song, songs[1])
  host.getFormattedText = () => {throw Error('disconnected')}
  deck.poll()
  assert.equal(deck.state.online, false)
  host.getFormattedText = () => 'disc1.cue|1|01|PCM||Echo'
  host.isPaused = true
  deck.poll()
  assert.equal(deck.state.ref.song, songs[0])
  assert.equal(deck.state.playing, false)
  assert.equal(host.volume, -32)
})
