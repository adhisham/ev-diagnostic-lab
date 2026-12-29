"""Local search over the simulator catalog and an optional text PDF."""
import json
import logging
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANUAL = ROOT / "data/manuals.pdf"
CATALOG = json.loads((ROOT / "frontend/src/codes.json").read_text(encoding="utf8"))
OBD = json.loads(Path(__file__).with_name("obdex.json").read_text(encoding="utf8"))
CODE = re.compile(
    r"\b(?:[pbcu][ -]?[0-3][0-9a-f]{3}(?:[-:][0-9a-f]{2})?|"
    r"[a-z]{1,15}[_-](?=[a-z0-9_-]*\d)[a-z0-9_-]{1,24}|"
    r"(?:enc|bms|inv|mot|saf|can|chg|vcu|obc|mcu|hvil|abs) +\d{1,8}|"
    r"[a-z]{1,12}\d[a-z0-9]{0,15}|0x[0-9a-f]+)\b", re.I)
STOP = set("a an and are can could do does error ev fault for how i in is it me my of on or please the this to what why with code dtc vehicle help explain".split())


def terms(text):
    words = set(re.findall(r"[a-z0-9_]+", text.lower())) - STOP
    if "CAN" in text.split() or "can bus" in text.lower():
        words.add("can")
    if words & {"charger", "charging", "charge", "charged"}:
        words.add("charging")
    if words & {"heat", "overheating", "overheated", "overtemperature"}:
        words.add("temperature")
    return words


def codes(text):
    found = []
    for raw in CODE.findall(text.upper()):
        if re.fullmatch(r"[PBCU][ -]?[0-3][0-9A-F]{3}(?:[-:][0-9A-F]{2})?", raw):
            raw = re.sub(r"^([PBCU])[ -]", r"\1", raw)
        else:
            raw = re.sub(r"^(ENC|BMS|INV|MOT|SAF|CAN|CHG|VCU|OBC|MCU|HVIL|ABS)[ _-]?(\d+)$", r"\1_\2", raw)
        found.append(raw)
    if not found and re.fullmatch(r"[0-9]{2,12}", text.strip()):
        found.append(text.strip())
    return list(dict.fromkeys(found))


def catalog_search(query):
    requested = codes(query)
    if requested:
        return [item for item in CATALOG if item["id"] in requested]
    keywords = terms(query)
    def score(item):
        title = terms(item["prefix"] + " " + item["system"] + " " + item["title"])
        return 2 * len(keywords & title) + len(keywords & terms(item["cause"]))
    best = max(map(score, CATALOG))
    return [item for item in CATALOG if best and score(item) == best][:3]


class ManualIndex:
    """Rank text passages by cosine similarity, keeping exact code matches mandatory."""
    def __init__(self, passages):
        import faiss
        self.passages = passages
        tokens = [terms(text) for _, text in passages]
        vocabulary = sorted(set().union(*tokens))
        # Bound dense index memory for long manuals. Code search uses original passages.
        width = min(8192, max(1, 16_000_000 // max(len(tokens), 1)))
        self.vocab = {word: i % width for i, word in enumerate(vocabulary)}
        if not self.vocab:
            raise ValueError("No searchable text")
        self.index = faiss.IndexFlatIP(min(width, len(self.vocab)))
        for words in tokens:
            vector = self.vector(words)
            faiss.normalize_L2(vector)
            self.index.add(vector)

    def vector(self, words):
        import numpy as np
        vector = np.zeros((1, self.index.d), dtype="float32")
        for word in words:
            if word in self.vocab:
                vector[0, self.vocab[word]] = 1
        return vector

    def search(self, query, k):
        requested = set(codes(query))
        if requested:
            return [(page, body) for page, body in self.passages if requested.intersection(codes(body))][:k]
        scores, ids = self.index.search(self.vector(terms(query)), k)
        keywords = terms(query)
        return [
            self.passages[i] for score, i in zip(scores[0], ids[0])
            if i >= 0 and score > 0 and keywords.intersection(terms(self.passages[i][1]))
        ]


def load_manual(path=MANUAL):
    if not path.is_file() or not path.stat().st_size:
        return None
    try:
        from pypdf import PdfReader
        passages = []
        for number, page in enumerate(PdfReader(path).pages, 1):
            text = (page.extract_text() or "").strip()
            passages.extend((number, text[i:i+1200]) for i in range(0, len(text), 1050))
        return ManualIndex(passages)
    except Exception as exc:
        logging.warning("Manual unavailable (%s)", type(exc).__name__)
        return None


HINTS = {
    "ENC": ("motor encoder or position feedback", "Compare the recorded motor speed and position signals with the requested speed. Note missing readings or abrupt jumps, and any motor controller alerts."),
    "BMS": ("battery management", "Record pack temperature, state of charge and cell imbalance at the time of the alert."),
    "CHG": ("charging", "Record AC or DC mode, station message and when the session stopped."),
    "INV": ("inverter", "Compare logged current and temperature with the time of the alert."),
    "MOT": ("motor", "Record motor speed, temperature and whether the alert coincided with acceleration."),
    "CAN": ("vehicle network", "Record which modules stopped reporting and any communication codes logged together."),
    "SAF": ("safety system", "Record any isolation, impact or interlock warnings shown alongside this code."),
    "OBC": ("onboard charger", "Record the AC charging status and accompanying station message."),
    "VCU": ("vehicle control unit", "Record which modules logged alerts at the same time."),
    "ABS": ("anti-lock braking system", "Record any other brake or wheel speed warnings."),
}


def guidance(code):
    prefix = re.split(r"[^A-Z]", code)[0]
    detail = ""
    if prefix in HINTS:
        topic, note = HINTS[prefix]
        detail = f"Possible subsystem based on the prefix: {topic}.\n{note}\n"
    elif re.fullmatch(r"[PBCU][0-3][0-9A-F]{3}", code):
        category = {"P": "powertrain", "B": "body", "C": "chassis", "U": "network"}[code[0]]
        detail = f"OBD-II family: {category}. Record any accompanying codes and freeze-frame data.\n"
    return (f"{code} · Exact meaning unverified\n{detail}"
            "Confirm the vehicle make, model, year, reporting controller and full scan-tool message "
            "against the manufacturer's fault table. The code alone does not identify a failed part.")


def lookup(query, manual, k):
    requested = codes(query)
    hits = manual.search(query, k) if manual else []
    results = [(f"manuals.pdf (Page {page})", body) for page, body in hits]
    if not requested and hits:
        return results, True
    if not requested:
        matches = catalog_search(query)
        return [(f"Simulator · {row['id']}", f"{row['id']} · {row['title']}\n{row['cause']}") for row in matches], False

    covered = {code for _, body in hits for code in codes(body)}
    catalog = {row["id"]: row for row in CATALOG}
    for code in requested:
        if code in covered:
            continue
        if code in catalog:
            item = catalog[code]
            results.append((f"Simulator · {code}", f"{code} · {item['title']}\n{item['cause']}"))
        elif code[:5] in OBD and (len(code) == 5 or code[5] in ":-"):
            item = OBD[code[:5]]
            lines = [f"{code} · {item['title']}", f"Generic OBD-II · {item['category']}"]
            if len(code) > 5:
                lines.append(f"Base definition for {code[:5]} only. Confirm the suffix with the manufacturer.")
            if item["causes"]:
                lines.append("Possible causes\n• " + "\n• ".join(item["causes"]))
            if item["symptoms"]:
                lines.append("Reported symptoms\n• " + "\n• ".join(item["symptoms"]))
            lines.append("Confirm with the vehicle's service information and freeze-frame data before deciding on repairs.")
            results.append((f"OBDex · {code[:5]}", "\n\n".join(lines)))
        else:
            results.append(("", guidance(code)))
    return results, bool(hits)
