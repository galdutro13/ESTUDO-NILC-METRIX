#!/usr/bin/env python3
"""
Extrai a tabela oficial `connectives` (171 entradas) diretamente do dump
PostgreSQL `pipeline/vendor/nilcmetrix/env/cohmetrix_pt_br` (fluxo zlib
em formato PGDMP, sem depender de PostgreSQL ou pg_restore) para
`src/content/generated/connectives.json`.

Fonte: nilc-nlp/nilcmetrix (GNU AGPL-3.0 / Coh-Metrix-Port — NILC/ICMC-USP).
"""

from __future__ import annotations

import json
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VENDOR = ROOT / "pipeline" / "vendor" / "nilcmetrix"
DUMP_PATH = VENDOR / "env" / "cohmetrix_pt_br"
MANIFEST_PATH = ROOT / "pipeline" / "oracles" / "upstream_manifest.json"
OUT_PATH = ROOT / "src" / "content" / "generated" / "connectives.json"

FLAG_NAMES = (
    "additive_pos",
    "additive_neg",
    "temporal_pos",
    "temporal_neg",
    "causal_pos",
    "causal_neg",
    "logic_pos",
    "logic_neg",
)


def extract_connectives_from_dump(dump_path: Path) -> list[dict]:
    data = dump_path.read_bytes()
    pos = 0
    rows: list[dict] = []

    while True:
        idx = data.find(b"\x78\x9c", pos)
        if idx == -1:
            break
        try:
            decompressed = zlib.decompress(data[idx : idx + 65536])
            text = decompressed.decode("utf-8", errors="strict")
            if (
                "contudo\t" in text
                and "entretanto\t" in text
                and "\t" in text
                and text.rstrip().endswith(r"\.")
            ):
                for line in text.splitlines():
                    stripped = line.strip()
                    if stripped == r"\.":
                        break
                    if not stripped:
                        continue
                    parts = line.split("\t")
                    if len(parts) != 10:
                        raise ValueError(
                            f"Linha inesperada na tabela connectives ({len(parts)} colunas): {line!r}"
                        )
                    conn_id = int(parts[0])
                    conn_text = parts[1].strip()
                    flags = [
                        flag
                        for flag, raw_val in zip(FLAG_NAMES, parts[2:])
                        if raw_val == "t"
                    ]
                    rows.append(
                        {
                            "id": conn_id,
                            "text": conn_text,
                            "tokens": conn_text.lower().split(" "),
                            "flags": flags,
                        }
                    )
                break
        except Exception:
            pass
        pos = idx + 2

    if not rows:
        raise RuntimeError(
            f"Tabela `connectives` não encontrada no dump {dump_path}."
        )

    rows.sort(key=lambda item: item["id"])
    return rows


def main() -> None:
    if not DUMP_PATH.exists():
        raise SystemExit(
            f"Dump oficial não encontrado em {DUMP_PATH}. "
            "Mantenha src/content/generated/connectives.json versionado ou clone nilc-nlp/nilcmetrix em pipeline/vendor/nilcmetrix."
        )

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    commit_sha = manifest["commitSha"]
    entries = extract_connectives_from_dump(DUMP_PATH)

    counts_by_flag = {
        flag: sum(1 for item in entries if flag in item["flags"])
        for flag in FLAG_NAMES
    }
    multiword_count = sum(1 for item in entries if len(item["tokens"]) > 1)

    payload = {
        "source": {
            "repository": "nilc-nlp/nilcmetrix",
            "commitSha": commit_sha,
            "dumpPath": "env/cohmetrix_pt_br",
            "table": "connectives",
            "license": "GNU AGPL-3.0 (NILC/ICMC-USP — Coh-Metrix-Port / NILC-Metrix)",
            "count": len(entries),
            "multiwordCount": multiword_count,
            "countsByFlag": counts_by_flag,
        },
        "entries": entries,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(
        f"connectives.json gerado: {len(entries)} conectivos oficiais "
        f"({multiword_count} multipalavra; add_neg={counts_by_flag['additive_neg']}; "
        f"tmp_pos={counts_by_flag['temporal_pos']}) em {OUT_PATH}."
    )


if __name__ == "__main__":
    main()
