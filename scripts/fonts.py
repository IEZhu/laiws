"""Cuts the fonts of laiws.ai down to what its pages use and writes public/fonts/ and public/fonts.css.

Only needed when a text gets a letter the fonts do not hold yet: the check in tests/ names it.
  python3 -m venv venv && venv/bin/pip install fonttools brotli
  venv/bin/python scripts/fonts.py <folder with the source fonts>     (the list of files is in FACES)
The sources are IBM Plex, Noto and Nanum Myeongjo, all under the SIL Open Font License. The cut fonts carry
another name, because the licence reserves the names of the originals.
"""
import json
import sys
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public/fonts"
LATIN = "U+0000-024F,U+0250-02AF,U+02B0-036F,U+1E00-1EFF,U+2000-206F,U+20A0-20BF,U+2122,U+2190-2193,U+2212"
CYRILLIC = "U+0400-052F"
ARABIC = "U+0600-06FF,U+0750-077F,U+FB50-FDFF,U+FE70-FEFF"
SCRIPTS = {
    "latin": LATIN, "cyrillic": CYRILLIC, "arabic": ARABIC, "devanagari": "U+0900-097F,U+A8E0-A8FF", "bengali": "U+0980-09FF",
    "gurmukhi": "U+0A00-0A7F", "gujarati": "U+0A80-0AFF", "tamil": "U+0B80-0BFF", "telugu": "U+0C00-0C7F", "thai": "U+0E00-0E7F",
}
# family, script, weight, source file. A weight of two numbers is a variable font.
FACES = [
    ("sans", "latin", "400 700", "sans-latin.ttf"), ("sans", "cyrillic", "400 700", "sans-latin.ttf"),
    ("sans", "arabic", "400", "sans-arabic-400.ttf"), ("sans", "arabic", "700", "sans-arabic-700.ttf"),
    ("sans", "devanagari", "400", "sans-devanagari-400.ttf"), ("sans", "devanagari", "700", "sans-devanagari-700.ttf"),
    ("sans", "thai", "400", "sans-thai-400.ttf"), ("sans", "thai", "700", "sans-thai-700.ttf"),
    *(("sans", script, "400 700", f"sans-{script}.ttf") for script in ("bengali", "gurmukhi", "gujarati", "tamil", "telugu")),
    ("serif", "latin", "400", "serif-latin.ttf"), ("serif", "cyrillic", "400", "serif-latin.ttf"),
    *(("serif", script, "400", f"serif-{script}.ttf")
      for script in ("arabic", "devanagari", "bengali", "gurmukhi", "gujarati", "tamil", "telugu", "thai")),
    ("serif ur", "arabic", "400", "serif-urdu.ttf"),
    ("sans jp", "ja", "400", "sans-jp-400.ttf"), ("sans jp", "ja", "700", "sans-jp-700.ttf"),
    ("sans kr", "ko", "400", "sans-kr-400.ttf"), ("sans kr", "ko", "700", "sans-kr-700.ttf"), ("serif kr", "ko", "400", "serif-kr.ttf"),
    ("sans sc", "zh-hans", "400", "sans-sc-400.ttf"), ("sans sc", "zh-hans", "700", "sans-sc-700.ttf"),
]


def strings(value):
    if isinstance(value, str):
        return value
    return "".join(strings(item) for item in (value.values() if isinstance(value, dict) else value))


def points(ranges):
    return {n for part in ranges.split(",") for a, _, b in [part[2:].partition("-")] for n in range(int(a, 16), int(b or a, 16) + 1)}


def compact(numbers):
    runs = []
    for n in sorted(numbers):
        if runs and n == runs[-1][1] + 1:
            runs[-1][1] = n
        else:
            runs.append([n, n])
    return ",".join(f"U+{a:04X}" if a == b else f"U+{a:04X}-{b:04X}" for a, b in runs)


def rename(font, family):
    name = font["name"]
    keep = {record.nameID: record.toUnicode() for record in name.names if record.nameID in (0, 13, 14)}
    name.names = []
    for number, text in {**keep, 1: f"laiws {family}", 2: "Regular", 4: f"laiws {family}", 6: f"laiws-{family.replace(' ', '-')}"}.items():
        name.setName(text, number, 3, 1, 0x409)


def main(source):
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.woff2"):
        old.unlink()
    css = ["/* Written by scripts/fonts.py. */"]
    for family, script, weight, file in FACES:
        font = TTFont(source / file, recalcTimestamp=False)
        if "fvar" in font:
            axes = {axis.axisTag for axis in font["fvar"].axes}
            limits = {axis: 100 for axis in axes & {"wdth"}}
            limits["wght"] = (400, 700) if " " in weight else 400
            font = instancer.instantiateVariableFont(font, limits)
            cut = BytesIO()  # the cutter needs the tables as they are written, not as they were changed
            font.save(cut)
            font = TTFont(cut, recalcTimestamp=False)
        if script in SCRIPTS:
            wanted = points(SCRIPTS[script])
        else:  # a script of thousands of signs: the ones its page uses, and the whole of kana
            used = {ord(c) for c in strings(json.loads((ROOT / f"languages/{script}.json").read_text(encoding="utf-8")))}
            wanted = {n for n in used if n > 0x2E00 or n in (0x2018, 0x2019, 0x201C, 0x201D, 0x2026)} | set(range(0x3000, 0x3100))
        wanted &= set(font.getBestCmap())
        options = subset.Options(layout_features=["*"], flavor="woff2", notdef_outline=True, name_IDs=["*"], hinting=False, desubroutinize=True)
        cutter = subset.Subsetter(options)
        cutter.populate(unicodes=wanted | {0x20, 0x200C, 0x200D, 0x25CC})
        cutter.subset(font)
        rename(font, family)
        target = OUT / f"{family.replace(' ', '-')}-{script}-{weight.replace(' ', '-')}.woff2"
        font.flavor = "woff2"
        font.save(target)
        css.append(f'@font-face{{font-family:"laiws {family}";font-weight:{weight};font-display:swap;src:url(/fonts/{target.name}) format("woff2");'
                   f"unicode-range:{compact(wanted)}}}")
        print(f"{target.name} {target.stat().st_size // 1024} KB, {len(wanted)} signs")
    (ROOT / "public/fonts.css").write_text("\n".join(css) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
