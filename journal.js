/* 罗德岛 · 夜航 03 — only the player's reported progress feeds the log.
   Durations are integer milliseconds, indexed by local calendar day. */
(() => {
  'use strict';
  const key = 'ri.journal.v3', backupType = 'RI-NIGHTWATCH-03', historyLimit = 100;
  const blank = () => ({days:{}, tracks:[], albums:[], recent:[]});
  const pad = n => String(n).padStart(2, '0');
  const day = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const stamp = date => day(date).slice(5).replace('-', '/');
  const asTime = ms => {
    const sec = Math.floor(ms / 1000);
    return [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60].map(pad).join(':');
  };
  const esc = text => String(text ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  const moveDate = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  function validate(record) {
    const id = s => typeof s === 'string' && s.length > 0 && s.length < 200;
    const ids = list => Array.isArray(list) && list.length <= 50000 &&
      list.every(id) && new Set(list).size === list.length;
    const validDays = record?.days && typeof record.days === 'object' &&
      !Array.isArray(record.days) && Object.entries(record.days).every(([date, ms]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(date) && day(new Date(date + 'T12:00:00')) === date &&
        Number.isSafeInteger(ms) && ms >= 0 && ms <= 172800000);
    if (!validDays || !ids(record.tracks) || !ids(record.albums) ||
        !Array.isArray(record.recent) || record.recent.length > historyLimit ||
        !record.recent.every(r => id(r?.id) && Number.isSafeInteger(r.at) &&
          r.at > 0 && r.at <= 8640000000000000) ||
        !ids(record.recent.map(r => r.id))) throw new Error('档案格式错误');
    return {days:record.days, tracks:record.tracks, albums:record.albums, recent:record.recent};
  }
  function parseBackup(raw) {
    if (raw.length > 10 * 1024 * 1024) throw new Error('文件过大');
    const backup = JSON.parse(raw, (k, v) => {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype')
        throw new Error('无效字段');
      return v;
    });
    if (backup?.format !== backupType || !backup.extras ||
        typeof backup.extras !== 'object' || Array.isArray(backup.extras))
      throw new Error('备份版本不匹配');
    return {journal:validate(backup.journal), extras:backup.extras};
  }

  let config, dialog, data = blank(), previous = null, dirty = false;
  let savedAt = 0, warning = '', blocked = false, view = 'recent', week = 0;
  let listChanged = false, lastDisplay = 0, lastDate = '', weekTime = 0;
  const byTrack = new Map(), byAlbum = new Map();
  const $ = selector => dialog.querySelector(selector);
  const trackId = (a, k) => config?.collection[a]?.songs[k]?.id;
  const albumId = a => config?.collection[a]?.id;
  const hasTrack = (a, k) => data.tracks.includes(trackId(a, k));
  const hasAlbum = a => data.albums.includes(albumId(a));
  function status() {
    const line = $('.rj-status');
    line.classList.toggle('rj-warn', !!warning);
    line.textContent = warning || '仅保存在本机 · 按实际播放进度计时';
  }
  function load() {
    let raw;
    try { raw = localStorage.getItem(key); }
    catch { warning = '存储不可用，请在退出前导出档案'; return; }
    try {
      data = raw === null ? blank() : validate(JSON.parse(raw));
      warning = ''; blocked = dirty = false;
    } catch {
      blocked = true;
      warning = '本地记录损坏，已暂停写入，请恢复备份或清空';
    }
  }
  function flush() {
    if (!dirty || blocked) return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
      dirty = false; warning = '';
    } catch { warning = '本地写入失败，请在退出前导出档案'; }
    savedAt = performance.now();
    if (dialog.open) status();
  }
  function toggle(type, id) {
    if (!id) return false;
    const list = data[type], index = list.indexOf(id);
    if (index === -1) list.unshift(id);
    else list.splice(index, 1);
    dirty = true; flush();
    if (dialog.open) display();
    config.change?.();
    return index === -1;
  }
  function record(id, now, duration) {
    // Midnight can fall inside a throttled background timer interval.
    for (let start = now - duration; start < now;) {
      const d = new Date(start), date = day(d);
      const end = Math.min(now, +moveDate(d, 1));
      data.days[date] = (data.days[date] || 0) + end - start;
      start = end;
    }
    if (data.recent[0]?.id !== id) {
      data.recent = [{id, at:now}, ...data.recent.filter(item => item.id !== id)]
        .slice(0, historyLimit);
      listChanged = true;
    } else data.recent[0].at = now;
    dirty = true;
  }
  function tick(a, k, seconds, playing) {
    if (!dialog) return;
    const id = trackId(a, k), now = Date.now(), clock = performance.now();
    const running = playing && id && Number.isFinite(seconds) && seconds >= 0;
    const pos = Math.round(seconds * 1000);
    const last = previous;
    previous = running ? {id, pos, clock, credit:0} : null;
    if (last && running && last.id === id && clock >= last.clock) {
      const delta = pos - last.pos;
      // Let coarse one-second position reports catch up, never carry a stall
      // forward as listening time. A discontinuity establishes a new baseline.
      const elapsed = Math.round(clock) - Math.round(last.clock) + last.credit;
      if (delta >= 0 && delta <= elapsed + 1100) {
        const duration = Math.min(delta, elapsed);
        previous.credit = Math.min(1100, elapsed - duration);
        if (duration > 0) record(id, now, duration);
      }
    }
    if (!running || !last || last.id !== id || listChanged || clock - savedAt >= 3000) flush();
    if (dialog.open) {
      if (listChanged || last?.id !== previous?.id || lastDate !== day(new Date(now))) display();
      else if (now - lastDisplay >= 1000) summary();
    }
    listChanged = false;
  }

  const paths = {
    close:'M5 5l14 14M5 19L19 5',
    prev:'M15 5l-7 7 7 7', next:'M9 5l7 7-7 7',
    export:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    import:'M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5',
    heart:'M12 21 3.7 12.4a5.7 5.7 0 0 1 8.3-7.8 5.7 5.7 0 0 1 8.3 7.8Z',
    play:'M7 4l12 8-12 8Z', record:'M3 10v4M7.5 5v14M12 7v10M16.5 3v18M21 9v6',
    album:'M3 3h18v18H3ZM7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 11v2',
    clear:'M3 6h18m-12 0V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + paths[name] + '"/></svg>';
  const template = `
    <div class="rj-page">
      <div class="rj-banner">
        <div class="rj-code">RI　//　05　　LISTENING RECORD</div>
        <h2 id="rj-title">聆听档案</h2>
        <button data-rj="close" aria-label="关闭聆听档案" title="关闭 · Esc">${icon('close')}</button>
      </div>
      <div class="rj-body">
        <div class="rj-stats">
          <div class="rj-today"><span>今日聆听</span><span class="rj-date"></span></div>
          <strong class="rj-counter"></strong>
          <div class="rj-totals">
            <div>本周聆听<b class="rj-week"></b></div>
            <div>累计聆听<b class="rj-total"></b></div>
          </div>
          <div class="rj-calendar">
            <div class="rj-period">
              <button data-rj="prev" aria-label="上一周">${icon('prev')}</button>
              <b class="rj-range"></b>
              <button data-rj="next" aria-label="下一周">${icon('next')}</button>
            </div>
            <div class="rj-chart" role="group" aria-label="按日统计"></div>
            <div class="rj-detail"></div>
          </div>
        </div>
        <div class="rj-files">
          <div class="rj-views" role="group" aria-label="档案分类">
            <button data-rj="recent">最近播放<b></b></button>
            <button data-rj="tracks">喜爱曲目<b></b></button>
            <button data-rj="albums">喜爱专辑<b></b></button>
          </div>
          <div class="rj-list"></div>
        </div>
      </div>
      <div class="rj-footer">
        <span class="rj-status" role="status"></span>
        <button data-rj="export">${icon('export')} 导出</button>
        <button data-rj="import">${icon('import')} 恢复</button>
        <button data-rj="clear">${icon('clear')} 清空</button>
      </div>
    </div>
    <div class="rj-shade" hidden>
      <div class="rj-confirm" role="group" aria-labelledby="rj-prompt">
        <h3 id="rj-prompt"></h3><p class="rj-help"></p>
        <input type="file" accept=".json,application/json" aria-label="选择档案备份">
        <textarea aria-label="档案备份内容" spellcheck="false" placeholder="也可以在这里粘贴 JSON 备份"></textarea>
        <div class="rj-err" role="alert"></div>
        <div class="rj-confirm-actions">
          <button data-rj="cancel">取消</button>
          <button data-rj="apply"></button>
        </div>
      </div>
    </div>`;
  function summary() {
    lastDisplay = Date.now();
    const now = new Date(lastDisplay), today = day(now), monday = moveDate(now, -((now.getDay()+6)%7));
    lastDate = today;
    const weekDays = index => Array.from({length:7}, (_, i) => moveDate(monday, 7*index+i));
    const total = dates => dates.reduce((sum, d) => sum + (data.days[day(d)] || 0), 0);
    $('.rj-counter').textContent = asTime(data.days[today] || 0);
    $('.rj-date').textContent = today.replaceAll('-', ' · ');
    $('.rj-week').textContent = asTime(total(weekDays(0)));
    $('.rj-total').textContent = asTime(Object.values(data.days).reduce((a,b) => a+b, 0));
    const days = weekDays(week), first = days[0], last = days[6];
    const times = days.map(d => data.days[day(d)] || 0), max = Math.max(...times, 1000);
    weekTime = times.reduce((sum,ms) => sum + ms, 0);
    $('.rj-range').textContent = first.getFullYear() + '　' + stamp(first) + ' — ' + stamp(last);
    $('[data-rj=next]').disabled = week >= 0;
    $('[data-rj=prev]').disabled = !Object.keys(data.days).some(date => date < day(first));
    const bars = [...$('.rj-chart').children];
    bars.forEach((bar, i) => {
      const date = day(days[i]), label = date + ' · ' + asTime(times[i]);
      bar.classList.toggle('rj-current', date === today);
      bar.classList.toggle('rj-future', date > today);
      bar.title = label; bar.setAttribute('aria-label', label);
      bar.style.setProperty('--rj-level', times[i] ? Math.max(1.5, 100 * times[i] / max) + '%' : '0%');
    });
    dayDetails();
  }
  function dayDetails() {
    const highlighted = $('.rj-chart button:hover') || $('.rj-chart button:focus-visible') ||
      $('.rj-chart button[aria-pressed=true]');
    $('.rj-detail').textContent = highlighted?.title || '该周合计　' + asTime(weekTime);
  }
  function heart(a, k, liked) {
    const album = k == null;
    const label = (liked ? '取消喜爱' : '喜爱') + (album ? '专辑' : '曲目');
    return `<button class="rj-heart" title="${label}" aria-label="${label}" aria-pressed="${liked}"
      data-rj="${album ? 'likeAlbum' : 'likeTrack'}" data-a="${a}" data-k="${k ?? ''}">${icon('heart')}</button>`;
  }
  function albumCard(id) {
    const a = byAlbum.get(id), album = config.collection[a];
    const name = esc(album.name), artist = esc(album.artist);
    return `<div class="rj-card">
      <button data-rj="album" data-a="${a}" title="${name} · ${artist}">
        <img alt="" loading="lazy" src="${esc(album.cover)}"><b>${name}</b><small>${artist}</small>
      </button>${heart(a, null, true)}</div>`;
  }
  function trackRow({id, at}) {
    const [a,k] = byTrack.get(id), album = config.collection[a], song = album.songs[k];
    const title = esc(song.title), name = esc(album.name), artist = esc(song.artist);
    const pos = 'D' + pad(song.disc) + ' / ' + pad(song.track);
    const date = new Date(at), live = id === previous?.id;
    const clock = at ? (day(date) === lastDate ? '今天' : stamp(date)) +
      ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) :
      asTime(Math.round(song.dur)*1000).replace(/^00:/,'');
    return `<div class="rj-row${live ? ' rj-live' : ''}">
      <button class="rj-play" data-rj="play" data-a="${a}" data-k="${k}"
        title="播放 ${title} · ${artist}　/　${name}　${pos}">
        <span class="rj-art"><img loading="lazy" alt="" src="${esc(album.cover)}">${icon('play')}</span>
        <span class="rj-label"><b>${title}</b><small>${artist}　/　${name}</small></span>
        <span class="rj-disc">${pos}</span>
        <span class="rj-clock">${live ? '播放中' : clock}</span>
      </button>${heart(a, k, hasTrack(a,k))}</div>`;
  }
  function empty() {
    const [symbol, title, help] = {
      recent:['record','等待首次播放','开始听歌后，这里会保留最近播放的 100 首曲目。'],
      albums:['album','还没有喜爱的专辑','在专辑页点亮爱心，即可将整张唱片加入档案。'],
      tracks:['heart','还没有喜爱的曲目','点亮曲目旁的爱心，随时从这里重听。']
    }[view];
    return `<div class="rj-empty">${icon(symbol)}<b>${title}</b><span>${help}</span></div>`;
  }
  function display() {
    summary(); status();
    const items = {
      recent:data.recent.filter(item => byTrack.has(item.id)),
      tracks:data.tracks.filter(id => byTrack.has(id)).map(id => ({id})),
      albums:data.albums.filter(id => byAlbum.has(id))
    };
    for (const [name,list] of Object.entries(items)) {
      const tab = $('[data-rj=' + name + ']');
      tab.setAttribute('aria-pressed', String(view === name));
      tab.querySelector('b').textContent = list.length;
    }
    const rows = items[view], list = $('.rj-list');
    const restore = list.contains(document.activeElement) ? document.activeElement.dataset : null;
    list.classList.toggle('rj-cards', view === 'albums' && rows.length > 0);
    list.innerHTML = rows.length ? rows.map(view === 'albums' ? albumCard : trackRow).join('') : empty();
    if (restore) {
      const target = [...list.querySelectorAll('button')].find(b =>
        ['rj','a','k'].every(k => b.dataset[k] === restore[k]));
      (target || $('[data-rj=' + view + ']')).focus({preventScroll:true});
    }
  }

  let action = '', trigger;
  function cancel() {
    action = ''; $('.rj-shade').hidden = true; $('.rj-page').inert = false;
    $('textarea').value = ''; $('input').value = '';
    trigger?.focus();
  }
  function request(name) {
    flush();
    const exporting = name === 'export', clearing = name === 'clear';
    const [heading, hint, proceed] = {
      export:['导出本机档案','备份包含收藏、听歌记录及个人设置。若无法下载，请复制下方内容并存为 JSON。','下载 JSON'],
      import:['恢复本机档案','选择或粘贴夜航 03 备份。确认恢复会覆盖当前收藏、听歌记录及个人设置。','确认恢复'],
      clear:['清空本机档案','将清空收藏、听歌记录及个人设置，包括导入的歌词。原始唱片文件会保留。','确认清空']
    }[name];
    action = name; trigger = document.activeElement;
    $('.rj-shade').hidden = false; $('.rj-page').inert = true;
    $('#rj-prompt').textContent = heading; $('.rj-help').textContent = hint;
    $('.rj-err').textContent = '';
    const text = $('textarea'), apply = $('[data-rj=apply]');
    apply.textContent = proceed; apply.disabled = false;
    apply.classList.toggle('rj-danger', clearing);
    $('input').hidden = name !== 'import';
    text.hidden = clearing; text.readOnly = exporting;
    if (exporting) {
      try { text.value = JSON.stringify({format:backupType, savedAt:new Date().toISOString(),
        journal:data, extras:config.extras?.read?.() || {}}); }
      catch { $('.rj-err').textContent = '无法读取本机设置，未生成备份。'; apply.disabled = true; }
      text.focus(); text.select();
    } else $('[data-rj=cancel]').focus();
  }
  function apply() {
    if (action === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([$('textarea').value], {type:'application/json'}));
      a.download = 'RI-03-' + day(new Date()) + '.json';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      return;
    }
    if (action !== 'clear' && action !== 'import') return;
    const clearing = action === 'clear';
    let incoming;
    try { incoming = clearing ? {journal:blank()} : parseBackup($('textarea').value); }
    catch { $('.rj-err').textContent = '备份内容无效，原记录已保留。'; return; }
    flush();
    let old;
    try {
      old = config.extras?.read?.() || {};
      if (clearing) config.extras?.reset?.();
      else config.extras?.write?.(incoming.extras);
      localStorage.setItem(key, JSON.stringify(incoming.journal));
    } catch {
      let failed = false;
      try { if (old) config.extras?.write?.(old); } catch { failed = true; }
      $('.rj-err').textContent = failed ? '写入失败，请检查本机设置。' : '写入失败，请检查备份和存储空间。';
      return;
    }
    previous = null; data = incoming.journal; week = 0;
    blocked = dirty = false; warning = '';
    cancel(); display(); config.change?.();
    $('.rj-status').textContent = clearing ? '已清空本机档案' : '本机档案已恢复';
  }
  function onClick(event) {
    const button = event.target.closest('button');
    if (!button) {
      if (event.target === dialog && !action) close();
      return;
    }
    const {rj:name,a,k} = button.dataset;
    switch (name) {
      case 'close': close(); break;
      case 'play': close(); config.play(+a, +k); break;
      case 'album': close(); config.album(+a); break;
      case 'likeTrack': toggle('tracks', trackId(+a,+k)); break;
      case 'likeAlbum': toggle('albums', albumId(+a)); break;
      case 'recent': case 'albums': case 'tracks':
        view = name; $('.rj-list').scrollTop = 0; display(); break;
      case 'prev': case 'next':
        week += name === 'prev' ? -1 : 1;
        $('.rj-chart [aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
        summary(); break;
      case 'day':
        for (const b of $('.rj-chart').children)
          b.setAttribute('aria-pressed', String(b === button && b.getAttribute('aria-pressed') !== 'true'));
        dayDetails(); break;
      case 'export': case 'import': case 'clear': request(name); break;
      case 'apply': apply(); break;
      case 'cancel': cancel(); break;
    }
  }
  function close() {
    if (action) cancel();
    dialog?.close();
  }
  function show() {
    if (!dialog) return;
    $('.rj-chart [aria-pressed=true]')?.setAttribute('aria-pressed','false');
    week = 0; view = 'recent'; display(); $('.rj-list').scrollTop = 0;
    if (!dialog.open) dialog.showModal();
  }
  function init(options) {
    config = options; byAlbum.clear(); byTrack.clear();
    options.collection.forEach((album, a) => {
      byAlbum.set(album.id, a);
      album.songs.forEach((song, k) => byTrack.set(song.id,[a,k]));
    });
    if (dialog) return;
    load();
    dialog = document.createElement('dialog');
    dialog.id = 'ri-journal'; dialog.setAttribute('aria-labelledby','rj-title');
    dialog.innerHTML = template;
    document.body.append(dialog);
    const chart = $('.rj-chart');
    chart.innerHTML = [...'一二三四五六日'].map(s =>
      '<button data-rj="day" aria-pressed="false"><span></span>' + s + '</button>').join('');
    for (const name of ['mouseover','mouseleave','focusin','focusout'])
      chart.addEventListener(name, dayDetails);
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape' && action) {
        event.preventDefault(); event.stopPropagation(); cancel();
      }
    });
    $('input').addEventListener('change', async event => {
      const file = event.target.files?.[0];
      if (!file) return;
      const apply = $('[data-rj=apply]');
      apply.disabled = true; $('.rj-err').textContent = ''; $('textarea').value = '';
      try {
        if (file.size > 10 * 1024 * 1024) throw new Error('文件过大');
        const raw = await file.text();
        if (action === 'import' && event.target.files?.[0] === file) $('textarea').value = raw;
      } catch { $('.rj-err').textContent = '无法读取备份，请选择不超过 10 MB 的 JSON 文件。'; }
      finally { apply.disabled = false; }
    });
    window.addEventListener('pagehide', () => { previous = null; flush(); });
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('storage', e => {
      if (e.key !== key || dirty) return;
      load(); previous = null;
      if (dialog.open) display();
      config.change?.();
    });
  }
  window.Journal = Object.freeze({
    init, show, close, isOpen:() => !!dialog?.open,
    toggleTrack:(a,k) => toggle('tracks', trackId(a,k)),
    toggleAlbum:a => toggle('albums', albumId(a)),
    hasTrack, hasAlbum, tick
  });
})();
