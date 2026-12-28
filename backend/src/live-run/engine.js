// Voice Bot Tester engine v0.2. Runs in the page's MAIN world on *.sprinklr.com at document_start,
// so it can replace getUserMedia and watch WebRTC before the Sprinklr softphone starts.
(() => {
  if (window.__vbtEngine) return;
  const TAG = 'VBT_ENGINE';
  const PLATFORM = /(^|\.)kore\.ai$/i.test(location.hostname) ? 'kore' : /(^|\.)xcai\.io$/i.test(location.hostname) ? 'xcai' : /(^|\.)(mypurecloud\.[a-z.]+|pure\.cloud)$/i.test(location.hostname) ? 'genesys' : 'sprinklr';
  const SEL = {
    item: '[data-testid^="inboundChatConversationItem"],[data-testid="noteItem"]',
    keypadIcon: 'svg[data-icon-name="SolidKeypad"]',
    endCallIcon: 'svg[data-icon-name="SolidEndCall"]',
    startAgainText: /Start Call Again/i,
    recording: /encrypted-recording/
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const st = { enabled: null, ctx: null, dest: null, noise: null, gumCalls: 0, injectedCalls: 0, pcs: 0 };

  const LOG = []; let logId = 0;
  function ev(src, msg, data) { LOG.push({ id: ++logId, t: Date.now(), src, msg, data: data === undefined ? '' : data }); if (LOG.length > 6000) LOG.splice(0, 1500); }

  const cap = { on: false, chunks: [], rate: 48000, startedAt: 0 };
  function audio() {
    if (st.ctx) return st;
    const ctx = new AudioContext();
    const dest = ctx.createMediaStreamDestination();
    const mixDest = ctx.createMediaStreamDestination();
    const bus = ctx.createGain(); bus.connect(dest); bus.connect(mixDest);
    const osc = ctx.createOscillator(); const g = ctx.createGain(); g.gain.value = 0.0001;
    osc.connect(g); g.connect(bus); osc.start();
    const remoteSum = ctx.createGain(); remoteSum.connect(mixDest);
    const proc = ctx.createScriptProcessor(4096, 1, 1); const mute = ctx.createGain(); mute.gain.value = 0;
    remoteSum.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
    proc.onaudioprocess = (e) => { if (cap.on && cap.chunks.length < 3000) cap.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
    cap.rate = ctx.sampleRate;
    st.ctx = ctx; st.dest = dest; st.bus = bus; st.mixDest = mixDest; st.remoteSum = remoteSum;
    window.addEventListener('pointerdown', () => ctx.resume(), true);
    ev('audio', 'audio context created', ctx.state + ' ' + ctx.sampleRate + 'Hz');
    return st;
  }

  const md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (c) => {
      st.gumCalls++;
      for (let i = 0; i < 20 && st.enabled === null; i++) await sleep(50);
      if (st.enabled && c && c.audio) {
        audio(); st.injectedCalls++;
        ev('mic', 'microphone requested: injected stream given');
        const s = new MediaStream(st.dest.stream.getAudioTracks().map((t) => t.clone()));
        if (c.video) { const v = await orig({ video: c.video }); v.getVideoTracks().forEach((t) => s.addTrack(t)); }
        return s;
      }
      ev('mic', 'microphone requested: real microphone used (injection ' + (st.enabled ? 'on, no audio asked' : 'off') + ')');
      return orig(c);
    };
  }

  const vad = { have: false, speaking: false, lastStart: 0, lastEnd: 0, segs: 0, analysers: [] };
  function attachRemote(stream) {
    try {
      const { ctx } = audio();
      const src = ctx.createMediaStreamSource(stream);
      const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an); src.connect(st.remoteSum); st.botTrack = stream.getAudioTracks()[0] ? stream.getAudioTracks()[0].clone() : null;
      vad.analysers.push(an); vad.have = true;
      ev('vad', 'incoming call audio attached');
    } catch (e) { ev('vad', 'could not attach incoming audio', String(e)); }
  }
  const PC = window.RTCPeerConnection;
  if (PC) {
    const Wrapped = function (...a) {
      const pc = new PC(...a); st.pcs++;
      ev('webrtc', 'peer connection created');
      pc.addEventListener('track', (e) => { if (e.track && e.track.kind === 'audio') attachRemote(e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track])); });
      pc.addEventListener('connectionstatechange', () => ev('webrtc', 'connection ' + pc.connectionState));
      return pc;
    };
    Wrapped.prototype = PC.prototype; Object.setPrototypeOf(Wrapped, PC);
    window.RTCPeerConnection = Wrapped;
    if (window.webkitRTCPeerConnection) window.webkitRTCPeerConnection = Wrapped;
  }
  let floor = 0.003, above = 0, below = 0; const buf = new Float32Array(1024);
  setInterval(() => {
    if (!vad.analysers.length) return;
    let rms = 0;
    for (const an of vad.analysers) { an.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; rms = Math.max(rms, Math.sqrt(s / buf.length)); }
    if (!vad.speaking) floor = floor * 0.995 + Math.min(rms, 0.05) * 0.005;
    const th = Math.max(0.008, floor * 3);
    if (rms > th) { above += 50; below = 0; } else { below += 50; above = 0; }
    vad.quietMs = below; vad.level = rms;
    if (!vad.speaking && above >= 150) { vad.speaking = true; vad.lastStart = Date.now() - 150; ev('vad', 'bot/IVR speech start'); }
    if (vad.speaking && below >= 700) { vad.speaking = false; vad.lastEnd = Date.now() - 700; vad.segs++; ev('vad', 'bot/IVR speech end', ((vad.lastEnd - vad.lastStart) / 1000).toFixed(1) + 's'); }
  }, 50);

  function rows() {
    const items = [...document.querySelectorAll(SEL.item)];
    if (!items.length) return [];
    let el = items[items.length - 1];
    const has = (n) => n.querySelector(SEL.item);
    while (el.parentElement) {
      const p = el.parentElement;
      const kids = [...p.children].filter(has).length;
      if (p.querySelectorAll(SEL.item).length >= items.length && kids >= Math.min(items.length, 2)) break;
      el = p;
    }
    const list = el.parentElement || el;
    return [...list.children].map((r) => {
      const t = r.querySelector('[data-testid^="inboundChatConversationItem"]');
      const type = t ? t.getAttribute('data-testid').replace('inboundChatConversationItem', '') : (r.querySelector('[data-testid="noteItem"]') ? 'Note' : 'Other');
      const raw = (r.innerText || '').replace(/\s+/g, ' ').trim();
      let label = '', text = raw;
      const m = raw.match(/^(?:[A-Z]{1,2}\s)?(.*?)\s*(Bot Transcript|Call Recording|Call|Note)\s*•.*$/);
      if (m) { text = m[1].trim(); label = m[2]; }
      if (type === 'Note') text = text.replace(/^Today\s+/, '');
      if (/^[A-Z]$/.test(text)) text = '';
      return { type, label, text };
    }).filter((x) => x.type !== 'Other' || x.text);
  }
  function callRows() {
    const all = rows(); let i = -1;
    all.forEach((x, k) => { if (/Initiating inbound call/i.test(x.text)) i = k; });
    return all.slice(Math.max(0, i));
  }
  const initCount = () => rows().filter((x) => /Initiating inbound call/i.test(x.text)).length;
  const botCount = () => callRows().filter((x) => x.type === 'BrandMessage' && x.label === 'Bot Transcript' && x.text).length;

  let prevSig = [];
  setInterval(() => {
    const r = callRows(); const sig = r.map((x) => x.type + '|' + x.label + '|' + x.text);
    const restarted = sig.length && prevSig.length && sig[0] !== prevSig[0];
    sig.forEach((s, i) => { if (restarted || prevSig[i] !== s) { const x = r[i]; ev('screen', (prevSig[i] && !restarted ? 'updated ' : 'shown ') + (x.type === 'BrandMessage' ? 'bot' : x.type === 'FanMessage' ? 'customer' : x.type) + (x.label ? ' (' + x.label + ')' : ''), x.text || '(no text yet)'); } });
    prevSig = sig;
  }, 700);

  async function waitBot(base, timeout) {
    const t0 = Date.now(); let last = -1, since = 0;
    while (Date.now() - t0 < timeout) {
      const c = botCount();
      if (c > base) { if (c !== last) { last = c; since = Date.now(); } else if (Date.now() - since > 2500) return { ok: true, n: c - base }; }
      await sleep(400);
    }
    return { ok: false };
  }
  async function waitFor(pattern, timeout) {
    const re = new RegExp(pattern, 'i'); const t0 = Date.now();
    while (Date.now() - t0 < timeout) { if (callRows().some((x) => re.test(x.text))) return true; await sleep(500); }
    return false;
  }
  async function waitBotTurn(timeout, silenceMs, since) {
    if (!vad.have) { const w = Date.now(); while (!vad.have && Date.now() - w < Math.min(timeout, 20000)) await sleep(100); if (!vad.have) return { ok: false, reason: 'no incoming audio' }; }
    const t0 = since || Date.now();
    while (Date.now() - t0 < timeout) { if (vad.lastStart >= t0 - 200 || (vad.speaking && vad.lastStart >= t0 - 3000)) break; await sleep(100); }
    if (!(vad.lastStart >= t0 - 3000) && !vad.speaking) return { ok: false, reason: 'bot did not speak' };
    const startedAt = Math.max(vad.lastStart, t0);
    const cap = Date.now() + 120000;
    while (Date.now() < cap) { if (!vad.speaking && vad.lastEnd > startedAt && Date.now() - vad.lastEnd >= silenceMs) break; await sleep(100); }
    return { ok: true, latencyMs: Math.max(0, vad.lastStart - t0), speechMs: Math.max(0, vad.lastEnd - startedAt) };
  }

  const inCall = () => !!document.querySelector(SEL.keypadIcon)?.closest('button,[role=button]');
  function startCall() {
    const b = [...document.querySelectorAll('button')].find((x) => SEL.startAgainText.test(x.innerText || ''));
    if (!b) return false; b.click(); ev('control', 'Start Call Again clicked'); return true;
  }
  async function dtmf(d) {
    const kb = document.querySelector(SEL.keypadIcon)?.closest('button,[role=button]'); if (!kb) return 'no keypad';
    kb.click(); await sleep(800);
    const key = [...document.querySelectorAll('button,[role=button],div')]
      .filter((e) => (e.innerText || '').trim() === d && e.getBoundingClientRect().width > 30 && e.getBoundingClientRect().width < 200).pop();
    if (!key) { kb.click(); return 'key not found'; }
    key.click(); await sleep(600); kb.click(); ev('control', 'DTMF ' + d + ' pressed'); return 'ok';
  }
  function endCall() { const b = document.querySelector(SEL.endCallIcon)?.closest('button,[role=button]'); if (b) { b.click(); ev('control', 'End call clicked'); return true; } return false; }

  function b64ToBuf(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function bufToB64(buf) { const b = new Uint8Array(buf); let s = ''; for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode.apply(null, b.subarray(k, k + 32768)); return btoa(s); }

  async function play(b64, name) {
    const { ctx } = audio();
    if (ctx.state !== 'running') await ctx.resume();
    const buf = await ctx.decodeAudioData(b64ToBuf(b64));
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(st.bus);
    ev('inject', 'customer audio start', (name || '') + ' ' + buf.duration.toFixed(1) + 's');
    await new Promise((res) => { src.onended = res; src.start(); });
    ev('inject', 'customer audio end', name || '');
    return { duration: buf.duration, endedAt: Date.now() };
  }

  function captureStart() { audio(); cap.chunks = []; cap.on = true; cap.startedAt = Date.now(); return true; }
  function captureStop() {
    cap.on = false; const chunks = cap.chunks; cap.chunks = [];
    if (!chunks.length) return { b64: '', seconds: 0 };
    let n = 0; chunks.forEach((c) => { n += c.length; });
    const all = new Float32Array(n); let o = 0; chunks.forEach((c) => { all.set(c, o); o += c.length; });
    const outRate = 16000; const ratio = cap.rate / outRate; const len = Math.floor(all.length / ratio); const pcm = new Int16Array(len);
    for (let i = 0; i < len; i++) { const a = Math.floor(i * ratio), b2 = Math.min(all.length, Math.floor((i + 1) * ratio)); let v = 0; for (let k = a; k < b2; k++) v += all[k]; v /= Math.max(1, b2 - a); pcm[i] = Math.max(-1, Math.min(1, v)) * 0x7fff; }
    const wavBuf = new ArrayBuffer(44 + pcm.length * 2); const dv = new DataView(wavBuf);
    const w = (p, str) => { for (let i = 0; i < str.length; i++) dv.setUint8(p + i, str.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, outRate, true); dv.setUint32(28, outRate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
    new Int16Array(wavBuf, 44).set(pcm);
    return { b64: bufToB64(wavBuf), seconds: len / outRate };
  }

  const api = {
    setEnabled: ({ on }) => { st.enabled = !!on; return { enabled: st.enabled }; },
    status: () => ({ version: '0.8.0', platform: PLATFORM, enabled: st.enabled, gumCalls: st.gumCalls, injectedCalls: st.injectedCalls, incomingAudio: vad.have, inCall: inCall(), canRestart: !![...document.querySelectorAll('button')].find((x) => SEL.startAgainText.test(x.innerText || '')), host: location.host }),
    rows: () => callRows(),
    initCount: () => initCount(),
    botCount: () => botCount(),
    waitBot: ({ base, timeout }) => waitBot(base, timeout || 25000),
    waitFor: ({ pattern, timeout }) => waitFor(pattern, timeout || 20000),
    waitBotTurn: ({ timeout, silenceMs, since }) => waitBotTurn(timeout || 30000, silenceMs || 1500, since),
    botSpeaking: () => ({ speaking: vad.speaking, have: vad.have }),
    startCall: () => ({ ok: startCall() }),
    inCall: () => ({ inCall: inCall() }),
    dtmf: ({ digit }) => dtmf(String(digit)),
    endCall: () => ({ ok: endCall() }),
    waitEnded: async ({ timeout }) => { const t0 = Date.now(); while (Date.now() - t0 < (timeout || 45000)) { if (!inCall() && callRows().some((x) => /Call Ended/i.test(x.text))) return true; await sleep(500); } return false; },
    captureStart: () => captureStart(),
    captureStop: () => captureStop(),
    play: ({ b64, name }) => play(b64, name),
    logMark: () => ({ id: logId }),
    log: ({ since }) => LOG.filter((e) => e.id > (since || 0)),
    note: ({ msg }) => { ev('runner', msg); return true; },
  };

  window.addEventListener('message', async (e) => {
    if (e.source !== window || !e.data || e.data.tag !== TAG || e.data.dir !== 'req') return;
    const { id, cmd, args } = e.data;
    let result, error;
    try { if (!api[cmd]) throw new Error('unknown command ' + cmd); result = await api[cmd](args || {}); }
    catch (err) { error = String(err && err.message || err); }
    window.postMessage({ tag: TAG, dir: 'res', id, result, error }, '*');
  });

  window.__vbtEngine = { version: '0.8.0', platform: PLATFORM };
  ev('setup', 'engine loaded on ' + location.host + ' (' + PLATFORM + ')');
})();
