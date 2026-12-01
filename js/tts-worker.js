/* JARVIS neural voice: Kokoro-82M running fully on the phone (free, offline after first download). */
import { KokoroTTS } from 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm';
let tts = null, loading = null;
function load() {
  if (!loading) loading = KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    dtype: 'q8', device: 'wasm',
    progress_callback: (p) => { if (p.status === 'progress' && p.file && /onnx$/.test(p.file)) postMessage({ type: 'progress', pct: Math.round(p.progress || 0) }); }
  }).then((t) => { tts = t; postMessage({ type: 'ready' }); return t; }, (e) => { loading = null; postMessage({ type: 'error', msg: String(e && e.message || e) }); throw e; });
  return loading;
}
onmessage = async (e) => {
  const d = e.data;
  if (d.type === 'load') { load().catch(() => {}); return; }
  if (d.type === 'gen') {
    try {
      await load();
      const a = await tts.generate(d.text, { voice: d.voice || 'bm_george', speed: d.speed || 1 });
      const pcm = a.audio;
      postMessage({ type: 'audio', id: d.id, pcm, sr: a.sampling_rate }, [pcm.buffer]);
    } catch (err) { postMessage({ type: 'genfail', id: d.id, msg: String(err && err.message || err) }); }
  }
};
