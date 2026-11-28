// Adaptor data: "demo" (browser) atau "live" (Google Apps Script Web App via fetch).
const API = (() => {
  const CFG = window.KB_CONFIG || {};
  const rawUrl = String(CFG.API_URL || '').trim();
  const isValidApiUrl = u => {
    if (!u) return false;
    try {
      const parsed = new URL(u);
      return parsed.protocol === 'https:' || (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'));
    } catch {
      return false;
    }
  };
  const canLive = isValidApiUrl(rawUrl);
  const hasInvalidUrl = !!rawUrl && !canLive;
  let mode = localStorage.getItem('kb-mode') || CFG.DEFAULT_MODE || 'demo';
  if (mode === 'live' && !canLive) mode = 'demo';
  async function remote(fn, args) {
    if (!canLive) {
      throw new Error('URL Web App Apps Script (API_URL) di js/config.js tidak valid. Harus berupa URL lengkap (https://.../exec).');
    }
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
    try {
      // text/plain = "simple request": tidak memicu preflight CORS, yang tidak didukung Apps Script.
      const res = await fetch(rawUrl, {
        method: 'POST', signal: ctl.signal, redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ fn, args, key: localStorage.getItem('kb-key') || '', actor: localStorage.getItem('kb-actor') || '' })
      });
      const raw = await res.text();
      let out;
      try {
        out = JSON.parse(raw);
      } catch {
        const isHtml = /^\s*</.test(raw) || (res.headers.get('content-type') || '').includes('text/html');
        if (isHtml) {
          throw new Error(`Server mengembalikan halaman HTML (HTTP ${res.status}), bukan JSON. Pastikan API_URL di js/config.js adalah URL Web App Apps Script (/exec) yang benar dan akses deployment diset ke "Anyone".`);
        }
        throw new Error(`Respons server bukan JSON yang valid (HTTP ${res.status}).`);
      }
      if (!res.ok) throw new Error((out && out.error) || `Server mengembalikan status HTTP ${res.status}.`);
      if (!out.ok) throw new Error(out.error || 'Server menolak permintaan.');
      return out.data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Permintaan ke server melewati batas waktu. Periksa koneksi lalu muat ulang data.');
      if (e instanceof TypeError) throw new Error('Tidak dapat menghubungi server. Periksa URL Web App dan koneksi internet.');
      throw e;
    } finally { clearTimeout(timer); }
  }
  return {
    get mode() { return mode; }, canLive, hasInvalidUrl,
    setMode(m) { mode = (m === 'live' && canLive) ? 'live' : 'demo'; localStorage.setItem('kb-mode', mode); },
    hasKey: () => !!localStorage.getItem('kb-key'),
    setKey(k) { localStorage.setItem('kb-key', k.trim()); },
    call: (fn, ...args) => mode === 'live' ? remote(fn, args) : Demo.call(fn, args),
    resetDemo: () => Demo.reset()
  };
})();
