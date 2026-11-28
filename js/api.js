// Adaptor data: "demo" (browser) atau "live" (Google Apps Script Web App via fetch).
const API = (() => {
  const CFG = window.KB_CONFIG || {};
  const canLive = !!CFG.API_URL;
  let mode = localStorage.getItem('kb-mode') || CFG.DEFAULT_MODE || 'demo';
  if (mode === 'live' && !canLive) mode = 'demo';
  async function remote(fn, args) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
    try {
      // text/plain = "simple request": tidak memicu preflight CORS, yang tidak didukung Apps Script.
      const res = await fetch(CFG.API_URL, {
        method: 'POST', signal: ctl.signal, redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn, args, key: localStorage.getItem('kb-key') || '', actor: localStorage.getItem('kb-actor') || '' })
      });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error || 'Server menolak permintaan.');
      return out.data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Permintaan ke server melewati batas waktu. Periksa koneksi lalu muat ulang data.');
      if (e instanceof TypeError) throw new Error('Tidak dapat menghubungi server. Periksa URL Web App dan koneksi internet.');
      throw e;
    } finally { clearTimeout(timer); }
  }
  return {
    get mode() { return mode; }, canLive,
    setMode(m) { mode = (m === 'live' && canLive) ? 'live' : 'demo'; localStorage.setItem('kb-mode', mode); },
    hasKey: () => !!localStorage.getItem('kb-key'),
    setKey(k) { localStorage.setItem('kb-key', k.trim()); },
    call: (fn, ...args) => mode === 'live' ? remote(fn, args) : Demo.call(fn, args),
    resetDemo: () => Demo.reset()
  };
})();
