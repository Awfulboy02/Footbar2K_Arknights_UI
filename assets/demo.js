'use strict';

// Fictional shelf for the offline preview. No audio files or external artwork.
const collection = (() => {
  const repeat = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('');
  function cover(bg, ink, title, drawing, label) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
      <rect width="480" height="480" fill="${bg}"/>${drawing}
      <g fill="${ink}" font-family="Arial,sans-serif" font-weight="bold">
        <text x="23" y="55" font-size="44" letter-spacing="-1">${title}</text>
        <text x="26" y="454" font-size="15" letter-spacing="4">${label}</text>
      </g></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  const releases = [
    ['Night Watch', 'Dockside Ensemble', '夜航', 2024,
      'Deck 04|Haze Circuit|Late Departure|Portside Echo|Shift Report|Northern Lane|Glass Receiver|Aft Light|Distant Relay|Crossband|Engine Hum|Outer Pier|Deep Channel|Last Beacon|Midnight Radio',
      cover('#081832', '#effaff', 'NIGHT WATCH', `
        <defs><linearGradient id="ice" x2="0" y2="1">
          <stop stop-color="#fff"/><stop offset="1" stop-color="#63e6ff"/>
        </linearGradient></defs>
        <circle cx="240" cy="227" r="141" fill="url(#ice)"/>
        <path fill="#245887" d="M0 314L160 196L255 270L339 213L480 310V380H0Z"/>
        <path fill="#081832" d="M0 334L96 287L185 330L382 216L480 298V404H0Z"/>
        ${repeat(11, i => `<path d="M${177+i%3*16} ${341+7*i}h${125-7*i}" stroke="#71deff" stroke-width="3"/>`)}
        <path d="M394 102v44m-22-22h44" stroke="#fff" stroke-width="3"/> `, '01  /  DECK RECORDINGS')],
    ['Signal Flare', 'Echo District', '通讯', 2022,
      'Open Carrier|Lightwell|Watchtower Six|Wideband|Clear Skies',
      cover('#ff5d33', '#23190e', 'SIGNAL FLARE', `
        <g transform="translate(240 241) rotate(-25)">
          ${repeat(9, i => `<circle r="${20+i*20}" fill="none" stroke="#271818" stroke-width="${i+2}"/>`)}
          <path fill="#ffefc0" d="M-245 0L0 -38L0 38ZM245 0L0 -38L0 38Z"/>
          <circle r="22" fill="#271818"/>
        </g>`, '02  /  TRANSMISSIONS')],
    ['Polar Lines', 'Frame Meridian', '远征', 2023,
      'Frozen Buffer|Compass North|High Ridge|Snowglass|Ice Station',
      cover('#eff5eb', '#142c36', 'POLAR LINES', `
        <circle cx="336" cy="148" r="67" fill="#ff8859"/>
        ${repeat(19, i => `<path d="M0 ${150+i*14}L155 ${81+i*17}L254 ${220+i*10}L383 ${130+i*15}L480 ${200+i*12}" stroke="#11607c" stroke-width="${2+i*.32}" fill="none"/>`)}
        `, '03  /  FIELD ARCHIVE')],
    ['Static Bloom', 'Iris Array', '通讯', 2025,
      'Night Petals|Signal Garden|Wild Relay|Hollow Stem|Quartz Seed',
      cover('#25133f', '#ffe3fb', 'Static Bloom', `
        <g transform="translate(240 246)">
          ${repeat(16, i => `<ellipse cy="-86" rx="37" ry="94" transform="rotate(${i*22.5})" fill="#ff8ecb" stroke="#25133f" stroke-width="3"/>`)}
          <circle r="65" fill="#25133f"/><circle r="45" fill="#f6ff8d"/>
        </g>`, '04  /  FREQUENCY STUDY')],
    ['Dust Atlas', 'Frame Meridian', '远征', 2022,
      'Map Room|Ochre Cloud|Wind Gauge|Acoustic Survey|Return Route',
      cover('#ffe5b7', '#492316', 'DUST ATLAS', `
        <circle cx="175" cy="198" r="108" fill="#ff5427"/>
        <path fill="#e49148" d="M0 199Q130 375 480 137V412H0Z"/>
        <path fill="#b04a28" d="M0 352Q267 178 480 280V412H0Z"/>
        <path fill="#492316" d="M0 365Q276 422 480 260V412H0Z"/>
        <path d="M384 95v218m-32-181h64" stroke="#fff5de" stroke-width="5"/>`, '05  /  ROUTE SURVEY')],
    ['Blue Transit', 'Dockside Ensemble', '夜航', 2023,
      'Platform Nine|Clock Offset|Moving Glass|Line Transfer|Arrival Tone',
      cover('#1844d4', '#f0ffec', 'BLUE TRANSIT', `
        ${repeat(6, i => `<path d="M${-30+i*70} 395l125-151-125-151h44l125 151-125 151Z" fill="${i===3?'#dbfe59':'#e3fcfc'}"/>`)}
        `, '06  /  NIGHT SERVICE')],
    ['Afterimage', 'Iris Array', '光学', 2024,
      'Warm Prism|Faint Repeat|Color Shift|Soft Aperture|Flight of Light',
      cover('#160f19', '#fff3df', 'Afterimage', `
        ${repeat(14, i => `<ellipse cx="${89+23*i}" cy="243" rx="65" ry="157" fill="none" stroke="hsl(${315+i*6},96%,66%)" stroke-width="11" transform="rotate(18 ${89+23*i} 243)"/>`)}
        `, '07  /  OPTICAL SERIES')],
    ['Tidal Index', 'Echo District', '远征', 2025,
      'Water Chart|Low Tide Marker|Breakwater Echo|Marine Band|Harbor Sleep',
      cover('#a8efd6', '#11323e', 'TIDAL INDEX', `
        <circle cx="232" cy="194" r="122" fill="#faffed"/>
        ${repeat(10, i => `<path d="M-50 ${205+i*20}q72 -78 145 0t145 0t145 0t145 0" stroke="#11394d" stroke-width="12" fill="none"/>`)}
        `, '08  /  SOUNDINGS')]
  ];

  // A repeatable envelope and two meter readings per waveform bin.
  function profile(seed) {
    const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    const lr = [];
    const w = Array.from({length: 256}, (_, i) => {
      const fade = Math.min(1, (i + 1) / 10, (255 - i) / 20);
      const power = fade * (0.72 + 0.18 * Math.sin(i / 14) + 0.1 * Math.cos(i / 5)) * (0.5 + noise() / 2);
      const channel = () => Math.round(25 * Math.sqrt(power) * (0.83 + noise() * 0.17));
      lr.push(channel(), channel());
      return Math.round(100 * power);
    });
    return {w, lr};
  }

  // Short original bilingual cues for the first track. Drag the waveform to preview.
  const deckLyrics = `[00:00.00]今夜，甲板上的风很轻
[00:00.00]A light wind crosses the deck tonight
[00:12.00]两盏灯在远处交班
[00:12.00]Two lights change watch in the distance
[00:28.00]我把耳机分给你一半
[00:28.00]We share a pair of headphones
[00:47.00]听见山谷慢慢退到身后
[00:47.00]We hear the valley fade behind us
[01:05.00]窗沿积了一小片月光
[01:05.00]A little moonlight gathers on the sill
[01:23.00]等这首歌唱完
[01:23.00]When the song ends
[01:40.00]我们就把名字写进航海日志
[01:40.00]We'll sign our names in the ship's log
[02:03.00]下一班，天就亮了
[02:03.00]Daybreak comes with the next watch`;

  // These are labels only. The demo never supplies a playable file or network URL.
  return releases.map(([name, artist, series, year, titles, cover], index) => {
    const id = 'demo-' + name.toLowerCase().replaceAll(' ', '-');
    const folder = 'demo:///' + id + '/';
    return {
      demo: true, id, name, artist, series, year, cover, discs: 1,
      songs: titles.split('|').map((title, i) => {
        const track = i + 1;
        const number = String(track).padStart(2, '0');
        return {
          demo: true, id: id + '-d01-t' + number, disc: 1, track, title, artist,
          path: '', cuePath: folder + '01.cue', wavPath: folder + number + '.wav',
          format: {codec: 'PCM', rate: 44100, bits: 16, channels: 2, bitrate: 1411},
          lrcFile: folder + number + '.lrc',
          lrc: id === 'demo-night-watch' && track === 1 ? deckLyrics : '',
          dur: index === 0 && i === 14 ? 321 : 145 + (index * 41 + i * 23) % 180,
          ...profile(index * 100 + track)
        };
      })
    };
  });
})();
