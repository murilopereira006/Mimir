"""Phase 0, test 3: long pt-BR chapter, sentence vs block synthesis, and resource use.

eSpeak NG (GPL-3.0) is called as a separate command line program (LICENSE_AUDIT option B).
"""
import argparse
import json
import re
import resource
import subprocess
import time
import zipfile
from pathlib import Path

import numpy as np
import onnxruntime as rt
import soundfile as sf
from kokoro_onnx import Kokoro

RATE = 24_000
SENTENCE_PAUSE = np.zeros(int(0.25 * RATE), np.float32)
PARAGRAPH_PAUSE = np.zeros(int(0.5 * RATE), np.float32)
PUNCTUATION = re.compile(r"([;:,.!?—…]+)")


def phonemize(text: str) -> str:
    """Phonemes from the espeak-ng program, keeping punctuation for prosody."""
    parts = []
    for chunk in PUNCTUATION.split(text):
        if not chunk.strip():
            continue
        if PUNCTUATION.fullmatch(chunk.strip()):
            parts.append(chunk.strip())
            continue
        out = subprocess.run(
            ["espeak-ng", "-q", "--ipa", "-v", "pt-br", "--stdin"],
            input=chunk, capture_output=True, text=True, check=True,
        ).stdout
        parts.append(" " + " ".join(out.split()))
    return "".join(parts).strip()


def load_paragraphs(corpus: Path, member: str, chapter_words: int) -> list[list[str]]:
    with zipfile.ZipFile(corpus) as archive:
        raw = archive.read(member).decode("latin-1")
    # Start at the first chapter heading, skipping front matter.
    start = re.search(r"\n\s*(CAP[ÍI]TULO PRIMEIRO|CAP[ÍI]TULO I\b)", raw)
    body = raw[start.start():] if start else raw
    paragraphs, total = [], 0
    for block in re.split(r"\n\s*\n|\n(?=\s{3,}|—)", body):
        text = " ".join(block.split())
        if len(text.split()) < 4 or text.isupper():
            continue
        sentences = [s for s in re.split(r"(?<=[.!?…])\s+(?=[A-ZÀ-Ý—])", text) if s]
        paragraphs.append(sentences)
        total += len(text.split())
        if total >= chapter_words:
            break
    return paragraphs


def synthesize(kokoro: Kokoro, units: list[tuple[str, bool]], voice: str, path: Path) -> dict:
    pieces, sentences, offset = [], [], 0
    started = time.time()
    for text, ends_paragraph in units:
        audio, _, _ = kokoro.create_timed(
            phonemize(text), voice, lang="pt-br", is_phonemes=True,
            trim=False, sentence_pause=0, clause_pause=0,
        )
        sentences.append({"text": text, "t0": offset / RATE, "t1": (offset + len(audio)) / RATE})
        pause = PARAGRAPH_PAUSE if ends_paragraph else SENTENCE_PAUSE
        pieces += [audio, pause]
        offset += len(audio) + len(pause)
    elapsed = time.time() - started
    sf.write(path, np.concatenate(pieces), RATE)
    return {"audio_s": offset / RATE, "processing_s": elapsed, "sentences": sentences}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--voices", required=True)
    parser.add_argument("--corpus", required=True, type=Path)
    parser.add_argument("--member", default="machado/romance/marm08.txt")
    parser.add_argument("--voice", default="pf_dora")
    parser.add_argument("--words", type=int, default=3600)
    parser.add_argument("--threads", type=int, default=2)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    options = rt.SessionOptions()
    options.intra_op_num_threads = args.threads
    session = rt.InferenceSession(args.model, options, providers=["CPUExecutionProvider"])
    kokoro = Kokoro.from_session(session, args.voices)

    paragraphs = load_paragraphs(args.corpus, args.member, args.words)
    sentences = [(s, i == len(p) - 1) for p in paragraphs for i, s in enumerate(p)]
    print("first sentences:", [s for s, _ in sentences[:3]])
    chapter = synthesize(kokoro, sentences, args.voice, args.out / "chapter.wav")

    # Blind comparison: the same opening passage by sentence and in blocks of 3 sentences.
    sample = paragraphs[:8]
    by_sentence = [(s, i == len(p) - 1) for p in sample for i, s in enumerate(p)]
    by_block = [(" ".join(p[i:i + 3]), i + 3 >= len(p)) for p in sample for i in range(0, len(p), 3)]
    synthesize(kokoro, by_sentence, args.voice, args.out / "compare-sentence.wav")
    synthesize(kokoro, by_block, args.voice, args.out / "compare-block.wav")
    for voice in ("pf_dora", "pm_alex", "pm_santa"):
        synthesize(kokoro, by_sentence[:5], voice, args.out / f"voice-{voice}.wav")

    report = {
        "environment": "cloud development container",
        "voice": args.voice,
        "threads": args.threads,
        "source": args.member,
        "words": sum(len(s.split()) for s, _ in sentences),
        "sentence_count": len(sentences),
        "audio_minutes": round(chapter["audio_s"] / 60, 2),
        "processing_minutes": round(chapter["processing_s"] / 60, 2),
        "real_time_factor": round(chapter["processing_s"] / chapter["audio_s"], 3),
        "peak_rss_mb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024),
    }
    (args.out / "chapter.json").write_text(json.dumps(report, indent=1))
    (args.out / "sentences.json").write_text(json.dumps(chapter["sentences"], ensure_ascii=False))
    print(report)


if __name__ == "__main__":
    main()
