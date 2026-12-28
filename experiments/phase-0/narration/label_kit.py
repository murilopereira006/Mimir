"""Phase 0, test 4: builds a blind hand-labelling page (one HTML file per set) and the hidden model times."""
import argparse
import base64
import json
import random
import re
import subprocess
import tempfile
import zipfile
from pathlib import Path

import numpy as np
import onnxruntime as rt
import soundfile as sf
from kokoro_onnx import Kokoro

from chapter import RATE, load_paragraphs

VOICES = {"pt-br": "pf_dora", "en-us": "af_heart"}
SPECIAL = [
    "Em 2026, o IBGE contou 213 milhões de habitantes.", "A reunião é às 14h30, na sala 12.",
    "O Dr. Silva mora na Av. Paulista, nº 1578.", "Ela pagou R$ 45,90 pelo e-book no site da Amazon.",
    "O STF julgou o caso em 3 de maio de 1998.", "Faça o download do app e o login com o seu e-mail.",
    "A ONU, a OMS e a UNESCO assinaram o acordo.", "Leia o cap. 4, p. ex., antes da pág. 92.",
    "O feedback do workshop foi 100% positivo.", "Dom Pedro II reinou durante 49 anos no século XIX.",
    "A TV anunciou que o PIB cresceu 2,5% no 3º trimestre.", "O CEO da startup mostrou o smartphone e o QR code.",
    "Ligue para (11) 4002-8922 até 31/12.",
]
SPECIAL_WORD = re.compile(r"\d|^[A-Z]{2,}|^(Dr|Av|nº|cap|p|ex|pág)\.?,?$|download|app|login|e-mail|e-book|site|feedback|workshop|Amazon|XIX|II|TV|PIB|CEO|startup|smartphone|QR|code|\(11\)")


def phonemes(word_or_text: str, lang: str) -> str:
    out = subprocess.run(["espeak-ng", "-q", "--ipa", "-v", lang, "--stdin"], input=word_or_text,
                         capture_output=True, text=True, check=True).stdout
    return " ".join(out.split())


def strip(text: str) -> str:
    return re.sub(r"[ˈˌː\s.,;:!?—–…\"“”()\-]", "", text)


def align(sentence: str, timings, lang: str) -> list[float | None]:
    """Start time of each displayed word, by edit-distance alignment of per-word and spoken phonemes."""
    words = sentence.split()
    spoken = [(t.phoneme, t.start) for t in timings if strip(t.phoneme)]
    wanted = [(c, i) for i, w in enumerate(words) for c in strip(phonemes(w, lang))]
    m, n = len(wanted), len(spoken)
    d = np.zeros((m + 1, n + 1))
    d[:, 0], d[0] = range(m + 1), range(n + 1)
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            d[i, j] = min(d[i - 1, j] + 1, d[i, j - 1] + 1, d[i - 1, j - 1] + (wanted[i - 1][0] != spoken[j - 1][0]))
    i, j, owner = m, n, [None] * n
    while i and j:
        if d[i, j] == d[i - 1, j - 1] + (wanted[i - 1][0] != spoken[j - 1][0]):
            owner[j - 1] = wanted[i - 1][1]
            i, j = i - 1, j - 1
        elif d[i, j] == d[i - 1, j] + 1:
            i -= 1
        else:
            owner[j - 1] = wanted[i - 1][1]
            j -= 1
    return [next((spoken[k][1] for k in range(n) if owner[k] == w), None) for w in range(len(words))]


def build(name: str, lang: str, sentences: list[str], pick, count: int, kokoro: Kokoro, out: Path) -> None:
    rng = random.Random(20261228)
    pool = [(s, i) for s, text in enumerate(sentences) for i, w in enumerate(text.split()) if pick(w)]
    chosen = sorted(rng.sample(pool, min(count, len(pool))))
    items, hidden, cache = [], [], {}
    with tempfile.TemporaryDirectory() as tmp:
        for number, (s, i) in enumerate(chosen):
            if s not in cache:
                audio, _, timings = kokoro.create_timed(phonemes_keep(sentences[s], lang), VOICES[lang], lang=lang,
                                                        is_phonemes=True, trim=False, sentence_pause=0, clause_pause=0)
                sf.write(f"{tmp}/s.wav", audio, RATE)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"{tmp}/s.wav", "-c:a", "aac", "-b:a", "64k", f"{tmp}/s.m4a"], check=True)
                cache[s] = (base64.b64encode(Path(f"{tmp}/s.m4a").read_bytes()).decode(), align(sentences[s], timings, lang))
            _, starts = cache[s]
            if starts[i] is None:
                continue
            items.append({"id": number, "sentence": s, "word": i, "words": sentences[s].split()})
            hidden.append({"id": number, "word": sentences[s].split()[i], "start": round(float(starts[i]), 3)})
    page = (Path(__file__).parent / "label_template.html").read_text()
    data = {"set": name, "items": items, "audio": {s: a for s, (a, _) in cache.items()}}
    (out / f"marcar-{name}.html").write_text(page.replace("/*DATA*/null", json.dumps(data, ensure_ascii=False)))
    (out / f"tempos-{name}.json").write_text(json.dumps(hidden, ensure_ascii=False))
    print(name, "words", len(items), "sentences", len(cache))


def phonemes_keep(text: str, lang: str) -> str:
    parts = []
    for chunk in re.split(r"([;:,.!?—…]+(?=\s|$))", text):
        if not chunk.strip():
            continue
        parts.append(chunk.strip() if re.fullmatch(r"[;:,.!?—…]+", chunk.strip()) else " " + phonemes(chunk, lang))
    return "".join(parts).strip()


def main() -> None:
    parser = argparse.ArgumentParser()
    for name in ("model", "voices", "corpus-pt", "corpus-en", "out"):
        parser.add_argument(f"--{name}", required=True, type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    options = rt.SessionOptions()
    options.intra_op_num_threads = 2
    kokoro = Kokoro.from_session(rt.InferenceSession(args.model, options, providers=["CPUExecutionProvider"]), str(args.voices))

    pt = [s for p in load_paragraphs(args.corpus_pt, "machado/romance/marm08.txt", 2500) for s in p if 5 <= len(s.split()) <= 30]
    with zipfile.ZipFile(args.corpus_en) as archive:
        raw = archive.read("gutenberg/austen-persuasion.txt").decode("latin-1")
    body = " ".join(raw[raw.index("Sir Walter Elliot,"):][:20000].split())
    en = [s for s in re.split(r"(?<=[.!?])\s+(?=[A-Z])", body) if 5 <= len(s.split()) <= 30]
    plain = lambda w: len(strip(w)) > 1
    build("portugues", "pt-br", pt, plain, 100, kokoro, args.out)
    build("ingles", "en-us", en, plain, 100, kokoro, args.out)
    build("casos-especiais", "pt-br", SPECIAL, lambda w: bool(SPECIAL_WORD.search(w)), 40, kokoro, args.out)


if __name__ == "__main__":
    main()
