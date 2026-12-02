"use client";

/** Convert any browser-recorded audio blob into a 16 kHz mono 16-bit WAV (small + universally accepted by the AI). */
export async function blobToWav(blob: Blob, rate = 16000): Promise<{ wav: Blob; duration: number }> {
  const buf = await blob.arrayBuffer();
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  let audio: AudioBuffer;
  try {
    audio = await ctx.decodeAudioData(buf);
  } finally {
    void ctx.close();
  }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * rate)), rate);
  const src = off.createBufferSource();
  src.buffer = audio;
  src.connect(off.destination);
  src.start();
  const rendered = await off.startRendering();
  const pcm = rendered.getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + pcm.length * 2));
  const w = (o: number, s: string) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF");
  out.setUint32(4, 36 + pcm.length * 2, true);
  w(8, "WAVE");
  w(12, "fmt ");
  out.setUint32(16, 16, true);
  out.setUint16(20, 1, true);
  out.setUint16(22, 1, true);
  out.setUint32(24, rate, true);
  out.setUint32(28, rate * 2, true);
  out.setUint16(32, 2, true);
  out.setUint16(34, 16, true);
  w(36, "data");
  out.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) {
    const s = Math.max(-1, Math.min(1, pcm[i]));
    out.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return { wav: new Blob([out], { type: "audio/wav" }), duration: audio.duration };
}

export interface RecorderHandle {
  /** Stops recording and resolves with the WAV. */
  stop: () => Promise<{ wav: Blob; duration: number } | null>;
  /** Called with RMS level 0..1 ~10x/second. */
  cancel: () => void;
}

export interface RecorderOptions {
  onLevel?: (rms: number) => void;
  /** Fires once when speech has been detected and then followed by `silenceMs` of quiet. */
  onSilence?: () => void;
  silenceMs?: number;
  /** Fires if no speech at all is heard within this period. */
  noSpeechMs?: number;
  onNoSpeech?: () => void;
  threshold?: number;
}

export async function getMic(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot access a microphone (use Chrome or Edge on localhost).");
  return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
}

export async function startRecording(stream: MediaStream, opts: RecorderOptions = {}): Promise<RecorderHandle> {
  const chunks: BlobPart[] = [];
  const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(250);

  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Float32Array(analyser.fftSize);
  const startedAt = Date.now();
  let speechAt = 0;
  let lastLoud = 0;
  let fired = false;
  const threshold = opts.threshold ?? 0.018;
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += v * v;
    const rms = Math.sqrt(sum / data.length);
    opts.onLevel?.(rms);
    const now = Date.now();
    if (rms > threshold) {
      speechAt ||= now;
      lastLoud = now;
    }
    if (!fired) {
      if (speechAt && opts.onSilence && now - lastLoud > (opts.silenceMs ?? 2500) && now - speechAt > 1200) {
        fired = true;
        opts.onSilence();
      } else if (!speechAt && opts.onNoSpeech && now - startedAt > (opts.noSpeechMs ?? 12000)) {
        fired = true;
        opts.onNoSpeech();
      }
    }
  }, 100);

  const cleanup = () => {
    clearInterval(timer);
    if (ctx.state !== "closed") ctx.close().catch(() => {});
  };
  return {
    cancel: () => {
      cleanup();
      if (rec.state !== "inactive") rec.stop();
    },
    stop: () =>
      new Promise((resolve) => {
        cleanup();
        rec.onstop = async () => {
          try {
            const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
            if (blob.size < 1000) return resolve(null);
            resolve(await blobToWav(blob));
          } catch {
            resolve(null);
          }
        };
        if (rec.state !== "inactive") rec.stop();
        else rec.onstop?.(new Event("stop"));
      }),
  };
}

/** Speak text with a British English voice when available. Resolves when finished. */
export function speak(text: string, opts: { rate?: number } = {}): { done: Promise<void>; cancel: () => void } {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return { done: new Promise((r) => setTimeout(r, Math.min(4000, text.length * 60))), cancel: () => {} };
  const synth = window.speechSynthesis;
  const u = new SpeechSynthesisUtterance(text);
  const voices = synth.getVoices();
  const v =
    voices.find((x) => /en-GB/i.test(x.lang) && /(female|libby|sonia|hazel|susan|kate|serena|google uk english female)/i.test(x.name)) ??
    voices.find((x) => /en-GB/i.test(x.lang)) ??
    voices.find((x) => /^en/i.test(x.lang));
  if (v) u.voice = v;
  u.lang = v?.lang ?? "en-GB";
  u.rate = opts.rate ?? 0.95;
  let finish: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    finish = resolve;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.cancel();
    synth.speak(u);
    // Safety net: some browsers never fire onend when no voice is installed.
    setTimeout(resolve, 2500 + text.length * 95);
  });
  return {
    done,
    cancel: () => {
      synth.cancel();
      finish();
    },
  };
}

/** A short sine tone for the sound check. */
export function playTestTone() {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 440;
  gain.gain.value = 0.15;
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  setTimeout(() => {
    osc.stop();
    void ctx.close();
  }, 900);
}
