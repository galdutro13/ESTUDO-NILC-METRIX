#!/usr/bin/env python3
"""
Gerador de scaffold (Fase 4 — Expansão escalável das ~200 métricas).

Uso:
  python3 pipeline/scripts/scaffold_metric.py honore

Pré-preenche `content/metrics/<slug>/definition.yaml` a partir do manifesto oficial
`pipeline/oracles/upstream_manifest.json` sem exigir nenhuma alteração de código React.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
MANIFEST_PATH = ROOT / "pipeline" / "oracles" / "upstream_manifest.json"
CATEGORIES_PATH = ROOT / "content" / "taxonomy" / "categories.yaml"
METRICS_DIR = ROOT / "content" / "metrics"

CATEGORY_DEFAULT_FAMILY = {
    "medidas-descritivas": "token-lens",
    "simplicidade-textual": "token-lens",
    "coesao-referencial": "cohesion-arc-viewer",
    "coesao-semantica": "semantic-space-explorer",
    "medidas-psicolinguisticas": "lexicon-profile-bar",
    "diversidade-lexical": "formula-lab",
    "conectivos": "token-lens",
    "lexico-temporal": "token-lens",
    "complexidade-sintatica": "syntax-tree-explorer",
    "densidade-padroes-sintaticos": "syntax-tree-explorer",
    "informacoes-morfossintaticas": "token-lens",
    "informacoes-semanticas": "lexicon-profile-bar",
    "frequencia-palavras": "lexicon-profile-bar",
    "indices-leiturabilidade": "formula-lab",
}


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("Uso: python3 pipeline/scripts/scaffold_metric.py <slug_oficial>")

    slug = sys.argv[1].strip()
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    cats = yaml.safe_load(CATEGORIES_PATH.read_text(encoding="utf-8"))["categories"]
    cat_to_axis = {c["id"]: c["axisId"] for c in cats}

    entry = next((m for m in manifest["metrics"] if m["slug"] == slug), None)
    if not entry:
        raise SystemExit(f"Slug '{slug}' não encontrado em upstream_manifest.json (200 métricas).")

    target_dir = METRICS_DIR / slug
    target_file = target_dir / "definition.yaml"
    if target_file.exists():
        raise SystemExit(f"O arquivo {target_file} já existe.")

    impl = entry.get("implementation", {})
    cat_id = entry["officialCategoryId"]
    scaffold = {
        "id": slug,
        "status": "planned",
        "difficulty": "intermediate",
        "scaleDirection": "contextual",
        "tags": [cat_id],
        "audit": {
            "officialSlug": slug,
            "officialNameEn": impl.get("symbolName", slug),
            "officialNamePt": entry["officialDescriptionPt"][:72],
            "officialCategoryId": cat_id,
            "axisId": cat_to_axis[cat_id],
            "repoRef": {
                "repository": manifest["repository"],
                "commitSha": manifest["commitSha"],
                "filePath": impl.get("filePath", "text_metrics/metrics/TODO.py"),
                "symbolName": impl.get("symbolName", "TODO"),
                "lineRange": [impl.get("classStartLine", 1), impl.get("columnLine", 1)],
            },
            "paperCitation": "Leal et al. (2023)",
            "nlpDependencies": ["surface-tokenizer"],
            "oracleValidation": {
                "oracleSource": "nilcmetrix-source-port",
                "validatedAt": "TODO",
            },
        },
        "intuition": {
            "oneLinerPt": entry["officialDescriptionPt"],
            "bodyMarkdownPt": "TODO: completar intuição linguística.",
            "cognitiveMechanismPt": "TODO: descrever mecanismo cognitivo.",
            "interpretationBands": [],
        },
        "formalDefinition": {
            "latexFormula": "\\text{TODO}",
            "variables": [],
            "algorithmSteps": [],
        },
        "contrastingExamples": {
            "themePt": "TODO",
            "controlNotePt": "TODO",
            "samples": [],
        },
        "visualization": {
            "primaryFamily": CATEGORY_DEFAULT_FAMILY.get(cat_id, "token-lens"),
            "interactivePreset": "generic",
            "controls": [],
            "guidedExperimentPt": "TODO",
        },
        "practicalImplications": {
            "useCasesPt": [],
            "pitfalls": [],
            "whenNotToUsePt": "TODO",
        },
        "relations": [],
        "benchmarkIds": ["pau_brasil", "nobel_circadiano"],
    }

    target_dir.mkdir(parents=True, exist_ok=True)
    target_file.write_text(
        yaml.safe_dump(scaffold, allow_unicode=True, sort_keys=False), encoding="utf-8"
    )
    print(f"Scaffold criado em {target_file}")


if __name__ == "__main__":
    main()
