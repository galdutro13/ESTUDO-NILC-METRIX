#!/usr/bin/env python3
"""
Extrai o manifesto oficial de 200 métricas e os 12 golden snapshots
diretamente do clone local de auditoria `pipeline/vendor/nilcmetrix`.
"""

from __future__ import annotations

import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VENDOR = ROOT / "pipeline" / "vendor" / "nilcmetrix"
ORACLES_DIR = ROOT / "pipeline" / "oracles"

CATEGORY_NORMALIZATION = {
    "coesão referencial": ("coesao-referencial", "Coesão Referencial"),
    "coesão semântica": ("coesao-semantica", "Coesão Semântica"),
    "complexidade sintática": ("complexidade-sintatica", "Complexidade Sintática"),
    "conectivos": ("conectivos", "Conectivos"),
    "densidade de padrões sintáticos": (
        "densidade-padroes-sintaticos",
        "Densidade de Padrões Sintáticos",
    ),
    "diversidade lexical": ("diversidade-lexical", "Diversidade Lexical"),
    "frequência de palavras": ("frequencia-palavras", "Frequência de Palavras"),
    "informações morfossintáticas de palavras": (
        "informacoes-morfossintaticas",
        "Informações Morfossintáticas de Palavras",
    ),
    "informações semânticas de palavras": (
        "informacoes-semanticas",
        "Informações Semânticas de Palavras",
    ),
    "léxico temporal": ("lexico-temporal", "Léxico Temporal"),
    "medidas descritivas": ("medidas-descritivas", "Medidas Descritivas"),
    "medidas psicolinguísticas": (
        "medidas-psicolinguisticas",
        "Medidas Psicolinguísticas",
    ),
    "simplicidade textual": ("simplicidade-textual", "Simplicidade Textual"),
    "índices de leiturabilidade": (
        "indices-leiturabilidade",
        "Índices de Leiturabilidade",
    ),
}

GOLDEN_LABELS = {
    "menino_colou": ("Frase curta didática", "Exemplo curto (1 sentença)"),
    "dialogo_travessao": ("Diálogo com travessão", "Narrativa dialogada"),
    "macacos_rapel": ("Macacos-prego em Ilhabela", "Divulgação científica"),
    "bone_uniforme": ("Boné no uniforme escolar", "Jornalismo político"),
    "pau_brasil": ("Pau-brasil (descrição botânica)", "Divulgação botânica"),
    "pau_brasil_urbano": ("Pau-brasil em áreas urbanas", "Ecologia urbana"),
    "nobel_circadiano": ("Nobel do ciclo circadiano", "Jornalismo científico"),
    "trump_guantanamo": ("Ataque e prisão de Guantánamo", "Jornalismo internacional"),
    "trump_saipov": ("Declaração sobre atentado em NY", "Jornalismo internacional"),
    "cartomante_enredo": ("Enredo de A Cartomante", "Resumo literário"),
    "alienista_enredo": ("Enredo de O Alienista", "Resumo literário extenso"),
    "memorias_postumas_cap1": ("Memórias Póstumas (Cap. I)", "Literatura clássica (1881)"),
}


def get_commit_sha() -> str:
    return (
        subprocess.check_output(
            ["git", "-C", str(VENDOR), "rev-parse", "HEAD"], text=True
        ).strip()
    )


def extract_metrics_directory() -> list[dict]:
    html_path = VENDOR / "templates" / "metrixdoc.html"
    html = html_path.read_text(encoding="utf-8")
    pattern = re.compile(
        r"<tr>\s*"
        r"<td><a[^>]*>(\d+)</a></td>\s*"
        r"<td>([^<]+)</td>\s*"
        r"<td><a[^>]*>([^<]+)</a></td>\s*"
        r"<td[^>]*><a[^>]*>([^<]+)</a></td>",
        re.MULTILINE,
    )
    rows = pattern.findall(html)
    directory = []
    for doc_id, raw_cat, raw_slug, raw_desc in rows:
        key = raw_cat.strip().lower()
        cat_id, cat_name = CATEGORY_NORMALIZATION[key]
        directory.append(
            {
                "docIndex": int(doc_id),
                "slug": raw_slug.strip(),
                "officialCategoryId": cat_id,
                "officialCategoryNamePt": cat_name,
                "officialDescriptionPt": re.sub(r"\s+", " ", raw_desc.strip()),
            }
        )
    return directory


def index_python_implementations() -> dict[str, dict]:
    """Localiza `column_name = '...'` nos módulos oficiais de `text_metrics/metrics`."""
    mapping: dict[str, dict] = {}
    metrics_dir = VENDOR / "text_metrics" / "metrics"
    col_re = re.compile(r"^\s*column_name\s*=\s*['\"]([a-zA-Z0-9_]+)['\"]")
    class_re = re.compile(r"^class\s+([A-Za-z0-9_]+)\s*\(")

    for py_file in sorted(metrics_dir.glob("*.py")):
        if py_file.name in ("manual.py", "manual_print.py"):
            continue
        lines = py_file.read_text(encoding="utf-8", errors="replace").splitlines()
        current_class = None
        current_class_line = 1
        for idx, line in enumerate(lines, start=1):
            m_cls = class_re.match(line)
            if m_cls:
                current_class = m_cls.group(1)
                current_class_line = idx
            m_col = col_re.match(line)
            if m_col and current_class:
                slug = m_col.group(1)
                mapping[slug] = {
                    "filePath": str(py_file.relative_to(VENDOR)),
                    "symbolName": current_class,
                    "classStartLine": current_class_line,
                    "columnLine": idx,
                }
    return mapping


def extract_golden_snapshots(commit_sha: str) -> dict:
    inputs_dir = VENDOR / "tests" / "inputs"
    goldens_dir = VENDOR / "tests" / "goldens"
    snapshots = []
    focus_metrics = [
        "words",
        "sentences",
        "words_per_sentence",
        "sentence_length_standard_deviation",
        "flesch",
        "ttr",
        "brunet",
        "honore",
        "content_density",
        "conn_ratio",
        "dep_distance",
        "yngve",
        "frazier",
        "adj_arg_ovl",
        "lsa_adj_mean",
        "concretude_mean",
        # Onda 1 (fechamento das 14 categorias)
        "simple_word_ratio",
        "first_person_pronouns",
        "mean_noun_phrase",
        "max_noun_phrase",
        "cw_freq_brwac",
        "min_cw_freq_brwac",
        "cw_freq",
        "content_words_ambiguity",
        "tmp_pos_conn_ratio",
        "tmp_neg_conn_ratio",
        # Onda 2 (grandes pares dialéticos)
        "dalechall_adapted",
        "gunning_fox",
        "adj_stem_ovl",
        "arg_ovl",
        "lsa_givenness_mean",
        "lsa_all_mean",
        "cross_entropy",
        "idade_aquisicao_mean",
        "familiaridade_mean",
        "logic_operators",
        "add_neg_conn_ratio",
        "anaphoric_refs",
        # Onda 3 (novos recursos de PLN e fronteiras estatísticas)
        "adjacent_refs",
        "hypernyms_verbs",
        "positive_words",
        "negative_words",
        "long_sentence_ratio",
        "short_sentence_ratio",
        "medium_short_sentence_ratio",
        "medium_long_sentence_ratio",
    ]
    for txt_path in sorted(inputs_dir.glob("*.txt")):
        sample_id = txt_path.stem
        golden_path = goldens_dir / f"{sample_id}.json"
        if not golden_path.exists():
            continue
        raw_text = txt_path.read_text(encoding="utf-8").strip()
        metrics_data = json.loads(golden_path.read_text(encoding="utf-8"))
        title, genre = GOLDEN_LABELS.get(sample_id, (sample_id, "Texto de referência"))
        snapshots.append(
            {
                "id": sample_id,
                "titlePt": title,
                "genrePt": genre,
                "sourceInputPath": f"tests/inputs/{sample_id}.txt",
                "sourceGoldenPath": f"tests/goldens/{sample_id}.json",
                "excerptPt": raw_text[:260] + ("…" if len(raw_text) > 260 else ""),
                "wordCount": metrics_data.get("words"),
                "sentenceCount": metrics_data.get("sentences"),
                "metrics": {k: metrics_data.get(k) for k in focus_metrics if k in metrics_data},
            }
        )
    return {
        "repository": "nilc-nlp/nilcmetrix",
        "commitSha": commit_sha,
        "snapshotCount": len(snapshots),
        "snapshots": snapshots,
    }


def main() -> None:
    if not VENDOR.exists():
        raise SystemExit(
            f"Clone de auditoria não encontrado em {VENDOR}. "
            "Execute git clone https://github.com/nilc-nlp/nilcmetrix.git pipeline/vendor/nilcmetrix"
        )

    ORACLES_DIR.mkdir(parents=True, exist_ok=True)
    commit_sha = get_commit_sha()
    directory = extract_metrics_directory()
    impl_index = index_python_implementations()

    for item in directory:
        impl = impl_index.get(item["slug"])
        if impl:
            item["implementation"] = impl

    manifest = {
        "repository": "nilc-nlp/nilcmetrix",
        "commitSha": commit_sha,
        "officialDocSource": "templates/metrixdoc.html",
        "totalDocumentedMetrics": len(directory),
        "metrics": directory,
    }

    (ORACLES_DIR / "upstream_manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    goldens = extract_golden_snapshots(commit_sha)
    (ORACLES_DIR / "golden_snapshots.json").write_text(
        json.dumps(goldens, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(
        f"Manifesto oficial extraído: {len(directory)} métricas "
        f"({sum(1 for m in directory if 'implementation' in m)} mapeadas a classes Python) "
        f"e {goldens['snapshotCount']} golden snapshots no commit {commit_sha[:10]}."
    )


if __name__ == "__main__":
    main()
