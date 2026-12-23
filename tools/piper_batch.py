"""Record many sentences with one loaded Piper voice (used by tools/gen-story-audio.mjs).

usage: python piper_batch.py MODEL.onnx JOBS.jsonl OUT_DIR FFMPEG [BITRATE]   (default 32k; the guide clips use 40k)
Each job line is {"key": "vi-1234abcd", "say": "..."}; writes OUT_DIR/<key>.mp3 (mono) and skips files that exist.
Needs: pip install piper-tts
"""
import json, os, subprocess, sys, tempfile, wave

try:
    from piper_tts import PiperVoice
except ImportError:
    from piper import PiperVoice


# Idle threads must not spin: with other programs running, spinning makes recording many times slower
import onnxruntime as ort

_Session = ort.InferenceSession


def _session(path, sess_options=None, **kw):
    o = sess_options or ort.SessionOptions()
    o.intra_op_num_threads = int(os.environ.get("PIPER_THREADS", "2"))
    o.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return _Session(path, sess_options=o, **kw)


ort.InferenceSession = _session


def main():
    model, jobs, out, ffmpeg = sys.argv[1:5]
    bitrate = sys.argv[5] if len(sys.argv) > 5 else "32k"
    voice = PiperVoice.load(model)
    todo = [json.loads(l) for l in open(jobs, encoding="utf-8") if l.strip()]
    os.makedirs(out, exist_ok=True)
    done = 0
    with tempfile.TemporaryDirectory() as tmp:
        wav, part = os.path.join(tmp, "a.wav"), os.path.join(tmp, "a.mp3")
        for job in todo:
            dst = os.path.join(out, job["key"] + ".mp3")
            if os.path.exists(dst):
                continue
            with wave.open(wav, "wb") as w:
                voice.synthesize_wav(job["say"], w)
            subprocess.run([ffmpeg, "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-ar", "22050", "-b:a", bitrate, part], check=True)
            with open(part, "rb") as f:
                data = f.read()
            with open(dst + ".tmp", "wb") as f:
                f.write(data)
            os.replace(dst + ".tmp", dst)
            done += 1
            if done % 50 == 0:
                print(f"{done}/{len(todo)}", flush=True)
    print(f"recorded {done}", flush=True)


main()
