"""Build the static Dale-Chall vocabulary from a restored NILC-Metrix database.

Pipe the output of QUERY (psql -At, UTF-8) into this script. The correlated
lookup mirrors get_delaf_word(word, pos=None).first() rather than accepting
any familiar lemma of an ambiguous word. See README for regeneration.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "src/content/generated/dalechall.json"
QUERY = """
SELECT json_build_array(w.word,
    (SELECT lemma FROM delaf_words d WHERE d.word = w.word LIMIT 1))
FROM (SELECT DISTINCT word FROM delaf_words) w;
"""


def main():
    if sys.argv[1:] == ["--sql"]:
        print(QUERY)
        return
    source = Path(sys.argv[1])
    simple = {line.split(",")[0].strip() for line in source.read_text(encoding="utf8").splitlines()}
    forms = set()
    count = 0
    for line in sys.stdin:
        word, lemma = json.loads(line)
        count += 1
        if word == word.lower() and lemma in simple:
            forms.add(word)
    # Guard against incomplete exports and changes in the pinned resources.
    if count != 836943 or len(simple) != 5694 or len(forms) != 62943:
        raise ValueError(f"Unexpected DELAF/Biderman counts: {count}, {len(simple)}, {len(forms)}")
    OUTPUT.write_text(json.dumps(sorted(forms), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
