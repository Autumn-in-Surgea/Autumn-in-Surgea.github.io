"""Build the offline Source Han Serif subset. Run from the repository root.

Install fonttools[woff]. Pass Adobe's SourceHanSerifCN-VF.ttf from
https://github.com/adobe-fonts/source-han-serif/tree/release/Variable/TTF/Subset
The official font used for the distributed subset is version 2.003 (SIL OFL 1.1).
https://github.com/adobe-fonts/source-han-serif/releases/tag/2.003R
Input SHA-256: 8e052cbcdbd0f03496c9ad05da7d57901549286d5efd30f3caf66a393f6c389b
Run e.g. python agent/scripts/subset-serif.py SourceHanSerifCN-VF.ttf
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def game_chars():
    # Keep user-entered names usable in addition to the titles, maps and story.
    chars = {chr(code) for code in range(32, 0x250)}
    chars.update(chr(code) for code in range(0x2000, 0x2070))
    chars.update("→←↑↓−")
    for row in range(0xA1, 0xF8):
        for col in range(0xA1, 0xFF):
            chars.update(bytes([row, col]).decode("gb2312", "ignore"))
    for path in [Path("index.html"), *Path("src").rglob("*")]:
        if path.suffix in (".html", ".ts", ".tsx", ".css", ".json"):
            chars.update(path.read_text(encoding="utf8"))
    return {ord(c) for c in chars if c.isprintable() or c == "　"}


def subset_serif(source, destination):
    font = TTFont(source, recalcTimestamp=False)
    options = subset.Options()
    options.drop_tables.extend(["BASE", "vhea", "vmtx"])
    options.name_IDs = ["*"]
    subsetter = subset.Subsetter(options)
    available = game_chars().intersection(font.getBestCmap())
    subsetter.populate(unicodes=available)
    subsetter.subset(font)
    instantiateVariableFont(font, {"wght": (400, 400, 700)}, inplace=True)
    # Renamed derivative. Preserve the original copyright, credits and OFL.
    family = "Surgea Serif SC"
    names = {
        1: family, 2: "Regular", 3: "2.003;Surgea;SurgeaSerifSC-Regular",
        4: family, 6: "SurgeaSerifSC-Regular", 16: family, 17: "Regular",
        25: "SurgeaSerifSC",
    }
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID]
        elif record.toUnicode().startswith("SourceHanSerif"):
            record.string = "SurgeaSerifSC-" + record.toUnicode().split("-")[-1]
    font.flavor = "woff2"
    font.save(destination)
    assert available.issubset(TTFont(destination).getBestCmap())
    print(f"{len(available)} characters in {destination} ({destination.stat().st_size:,} bytes)")


if __name__ == "__main__":
    target = Path("src/assets/fonts/source-han-serif-sc.woff2")
    subset_serif(sys.argv[1], target if len(sys.argv) < 3 else Path(sys.argv[2]))
