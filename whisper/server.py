"""
Local speech-to-text service for the IELTS Mock app (faster-whisper = OpenAI Whisper on CTranslate2).

Run by the Next.js server automatically on first Speaking marking, or manually:
    whisper\\.venv\\Scripts\\python whisper\\server.py

Config (env vars or the project's .env):
    WHISPER_MODEL         large-v3-turbo (default) | distil-large-v3 | medium.en | small.en | base.en ...
    WHISPER_DEVICE        cuda | cpu | auto
    WHISPER_COMPUTE_TYPE  float16 | int8_float16 | int8
    WHISPER_PORT          8765
"""
import io
import json
import os
import sys
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent.parent


def load_dotenv():
    env = ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def add_cuda_dlls():
    """pip's nvidia-cublas-cu12 / nvidia-cudnn-cu12 wheels ship the DLLs CTranslate2 needs on Windows."""
    if sys.platform != "win32":
        return
    site = Path(sys.prefix) / "Lib" / "site-packages" / "nvidia"
    if not site.exists():
        return
    for sub in site.glob("*/bin"):
        os.environ["PATH"] = str(sub) + os.pathsep + os.environ.get("PATH", "")
        try:
            os.add_dll_directory(str(sub))
        except Exception:
            pass


os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
load_dotenv()
add_cuda_dlls()

from faster_whisper import WhisperModel  # noqa: E402

MODEL_NAME = os.environ.get("WHISPER_MODEL", "large-v3-turbo")
DEVICE = os.environ.get("WHISPER_DEVICE", "cuda")
COMPUTE = os.environ.get("WHISPER_COMPUTE_TYPE", "float16")
PORT = int(os.environ.get("WHISPER_PORT", "8765"))

# Whisper tends to "clean up" speech. A prompt full of disfluencies nudges it to keep fillers,
# repetitions and false starts, which the fluency assessment needs.
VERBATIM_PROMPT = "Umm, well, I think, uh, it's like... you know, I mean, er, yeah. So, so basically, um, I-I was going to say..."

state = {"model": None, "device": None, "compute": None, "error": None, "loading": True, "loaded_in": None}


def load_model():
    t0 = time.time()
    attempts = [(DEVICE, COMPUTE)]
    if DEVICE != "cpu":
        attempts += [(DEVICE, "int8_float16"), ("cpu", "int8")]
    last = None
    for dev, comp in attempts:
        try:
            m = WhisperModel(MODEL_NAME, device=dev, compute_type=comp)
            # warm-up also verifies the CUDA libraries are really loadable
            import numpy as np

            list(m.transcribe(np.zeros(16000, dtype="float32"), language="en")[0])
            state.update(model=m, device=dev, compute=comp, error=None, loading=False, loaded_in=round(time.time() - t0, 1))
            print(f"[whisper] loaded {MODEL_NAME} on {dev}/{comp} in {state['loaded_in']}s", flush=True)
            return
        except Exception as e:  # noqa: BLE001
            last = f"{dev}/{comp}: {e}"
            print(f"[whisper] failed {last}", flush=True)
    state.update(error=last, loading=False)


def decode_wav(data: bytes):
    """Decode PCM WAV with the stdlib (no PyAV needed); returns 16 kHz mono float32, or None if not a PCM WAV."""
    import wave

    import numpy as np

    try:
        with wave.open(io.BytesIO(data)) as w:
            if w.getsampwidth() != 2:
                return None
            rate, ch = w.getframerate(), w.getnchannels()
            a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype("float32") / 32768.0
    except Exception:  # noqa: BLE001
        return None
    if ch > 1:
        a = a.reshape(-1, ch).mean(axis=1)
    if rate != 16000:
        a = np.interp(np.linspace(0, len(a) - 1, int(len(a) * 16000 / rate)), np.arange(len(a)), a).astype("float32")
    return a


def transcribe(audio_bytes: bytes, language: str = "en"):
    t0 = time.time()
    audio = decode_wav(audio_bytes)
    segments, info = state["model"].transcribe(
        audio if audio is not None else io.BytesIO(audio_bytes),
        language=language,
        beam_size=5,
        word_timestamps=True,
        vad_filter=False,  # keep real pauses; they are evidence for fluency
        condition_on_previous_text=False,
        initial_prompt=VERBATIM_PROMPT,
        hallucination_silence_threshold=2.0,
        no_speech_threshold=0.6,
        temperature=[0.0, 0.2, 0.4],
    )
    words, parts = [], []
    for seg in segments:
        if seg.no_speech_prob > 0.85 and seg.avg_logprob < -1.0:
            continue  # silence / noise hallucination
        parts.append(seg.text.strip())
        for w in seg.words or []:
            words.append({"w": w.word.strip(), "s": round(w.start, 2), "e": round(w.end, 2), "p": round(w.probability, 2)})
    return {
        "text": " ".join(parts).strip(),
        "words": words,
        "duration": round(info.duration, 2),
        "language": info.language,
        "language_probability": round(info.language_probability, 3),
        "elapsed": round(time.time() - t0, 2),
        "model": MODEL_NAME,
        "device": state["device"],
    }


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # quiet
        pass

    def _send(self, code, obj):
        body = json.dumps(obj).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlparse(self.path).path == "/health":
            self._send(
                200,
                {
                    "ok": state["model"] is not None,
                    "loading": state["loading"],
                    "error": state["error"],
                    "model": MODEL_NAME,
                    "device": state["device"],
                    "compute": state["compute"],
                    "loaded_in": state["loaded_in"],
                },
            )
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/transcribe":
            return self._send(404, {"error": "not found"})
        if state["model"] is None:
            return self._send(503, {"error": state["error"] or "model still loading"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            data = self.rfile.read(n)
            lang = parse_qs(url.query).get("language", ["en"])[0]
            self._send(200, transcribe(data, lang))
        except Exception as e:  # noqa: BLE001
            traceback.print_exc()
            self._send(500, {"error": str(e)})


if __name__ == "__main__":
    import threading

    threading.Thread(target=load_model, daemon=True).start()
    print(f"[whisper] listening on 127.0.0.1:{PORT} (model {MODEL_NAME}, {DEVICE}/{COMPUTE})", flush=True)
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
