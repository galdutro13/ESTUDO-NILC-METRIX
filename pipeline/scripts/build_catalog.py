#!/usr/bin/env python3
"""
Estágio 1 — Pipeline Offline de Auditoria & Compilação do Catálogo NILC-Metrix.

Lê:
  - content/taxonomy/{axes,categories}.yaml
  - content/tracks/study-tracks.yaml
  - content/metrics/*/definition.yaml
  - pipeline/oracles/{upstream_manifest,golden_snapshots}.json
  - (opcional) pipeline/vendor/nilcmetrix para auditoria de arquivos/símbolos e CECI

Gera:
  - src/content/generated/catalog.json
  - pipeline/oracles/audit_report.json
"""

from __future__ import annotations

import importlib.util
import json
import math
import re
from pathlib import Path
from typing import Any

import yaml

ROOT = Path(__file__).resolve().parents[2]
CONTENT_DIR = ROOT / "content"
ORACLES_DIR = ROOT / "pipeline" / "oracles"
VENDOR_DIR = ROOT / "pipeline" / "vendor" / "nilcmetrix"
GENERATED_DIR = ROOT / "src" / "content" / "generated"

WORD_RE = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]+(?:-[A-Za-zÀ-ÖØ-öø-ÿ]+)*")
SENT_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")

VOWELS = set("aáàâãeéêiíoóôõuúü")
DIPHTHONGS = {
    "ai", "au", "ei", "eu", "éu", "oi", "ói", "ou", "ui",
    "ão", "ãe", "õe", "ia", "ie", "io", "ua", "ue", "uo",
}


def load_ceci_separator():
    """Carrega CECISyllableSeparator do clone de auditoria sem acionar imports pesados."""
    ceci_path = VENDOR_DIR / "text_metrics" / "tools" / "syllable" / "ceci.py"
    api_path = VENDOR_DIR / "text_metrics" / "tools" / "syllable" / "api.py"
    if not ceci_path.exists() or not api_path.exists():
        return None
    import sys
    import types

    pkg = types.ModuleType("_audit_syllable")
    pkg.__path__ = [str(ceci_path.parent)]
    sys.modules["_audit_syllable"] = pkg

    spec_api = importlib.util.spec_from_file_location("_audit_syllable.api", api_path)
    mod_api = importlib.util.module_from_spec(spec_api)
    sys.modules["_audit_syllable.api"] = mod_api
    spec_api.loader.exec_module(mod_api)

    spec_ceci = importlib.util.spec_from_file_location("_audit_syllable.ceci", ceci_path)
    mod_ceci = importlib.util.module_from_spec(spec_ceci)
    sys.modules["_audit_syllable.ceci"] = mod_ceci
    spec_ceci.loader.exec_module(mod_ceci)
    return mod_ceci.CECISyllableSeparator()


def fallback_syllabify_pt(word: str) -> list[str]:
    """Fallback limpo em Python caso o clone de auditoria não esteja presente."""
    clean = word.lower()
    if "-" in clean:
        parts: list[str] = []
        for sub in clean.split("-"):
            if sub:
                parts.extend(fallback_syllabify_pt(sub))
        return parts or [word]
    groups = re.findall(r"[^aáàâãeéêiíoóôõuúü]*[aáàâãeéêiíoóôõuúü]+[^aáàâãeéêiíoóôõuúü]*", clean)
    if not groups:
        return [word]
    syllables: list[str] = []
    for g in groups:
        # Quebra hiatos óbvios quando há vogal tônica acentuada (ex.: sa-ú-de, pa-ís)
        m = re.search(r"([aeo])([íú])", g)
        if m:
            idx = m.start(2)
            syllables.append(g[:idx])
            syllables.append(g[idx:])
        else:
            syllables.append(g)
    return syllables


def split_sentences(text: str) -> list[str]:
    return [s.strip() for s in SENT_SPLIT_RE.split(text.strip()) if s.strip()]


def tokenize_words(sentence: str) -> list[str]:
    return WORD_RE.findall(sentence)


def compute_mattr(tokens: list[str], window: int = 100) -> float:
    n = len(tokens)
    if n == 0:
        return 0.0
    w = min(window, n)
    freq: dict[str, int] = {}
    for i in range(w):
        tok = tokens[i]
        freq[tok] = freq.get(tok, 0) + 1
    ratios = [len(freq) / w]
    for p in range(1, n - w + 1):
        out_tok = tokens[p - 1]
        if freq[out_tok] == 1:
            del freq[out_tok]
        else:
            freq[out_tok] -= 1
        in_tok = tokens[p + w - 1]
        freq[in_tok] = freq.get(in_tok, 0) + 1
        ratios.append(len(freq) / w)
    return sum(ratios) / len(ratios)


def compute_brunet(tokens: list[str]) -> float:
    n = len(tokens)
    v = len(set(t.lower() for t in tokens))
    if n == 0 or v == 0:
        return 0.0
    return float(n ** (v ** -0.165))


def compute_honore(tokens: list[str]) -> tuple[float, int, int, int, bool]:
    """
    Replica exatamente `HoroneStatistic` (`text_metrics/metrics/tokens.py:292-306`):
    usa log10(N) e fixa `divisor = 0.1` quando V1 == V para evitar divisão por zero.
    """
    low = [t.lower() for t in tokens]
    n = len(low)
    if n == 0:
        return 0.0, 0, 0, 0, False
    freq: dict[str, int] = {}
    for w in low:
        freq[w] = freq.get(w, 0) + 1
    v = len(freq)
    v1 = sum(1 for c in freq.values() if c == 1)
    divisor = 1.0 - (v1 / v) if v else 0.1
    guard_triggered = False
    if divisor == 0:
        divisor = 0.1
        guard_triggered = True
    score = 100.0 * math.log10(n) / divisor
    return score, n, v, v1, guard_triggered


def compute_frazier_tree(node: dict[str, Any]) -> tuple[float, list[dict[str, Any]], dict[str, Any]]:
    """
    Replica exatamente `FrazierComplexity` (`text_metrics/metrics/syntax.py:153-191`):
    sobe a partir de cada folha enquanto o nó for o filho mais à esquerda (índice 0),
    somando +1.5 para nós sentenciais ('S') e +1.0 para os demais; agrega pelo
    máximo da soma de trigramas contíguos na sentença (ou soma total se < 3 folhas).
    """
    root = node
    if root.get("label") == "ROOT" and root.get("children"):
        root = root["children"][0]

    leaves: list[dict[str, Any]] = []

    def walk(curr: dict[str, Any], ancestors: list[tuple[str, int]]) -> None:
        children = curr.get("children")
        if not children:
            score = 0.0
            path_labels: list[str] = []
            for parent_label, child_idx in reversed(ancestors):
                if child_idx != 0:
                    break
                inc = 1.5 if parent_label in ("S", "SBAR") else 1.0
                score += inc
                path_labels.append(parent_label)
            leaves.append(
                {
                    "word": curr.get("word", ""),
                    "label": curr.get("label", ""),
                    "pathLabels": path_labels,
                    "score": round(score, 2),
                }
            )
            return
        for idx, child in enumerate(children):
            walk(child, ancestors + [(curr.get("label", ""), idx)])

    walk(root, [])
    scores = [leaf["score"] for leaf in leaves]
    if len(scores) < 3:
        sent_score = sum(scores)
        best_tri = {"startIndex": 0, "endIndex": max(0, len(scores) - 1), "sum": round(sent_score, 2)}
    else:
        best_sum = -1.0
        best_start = 0
        for i in range(len(scores) - 2):
            tri_sum = scores[i] + scores[i + 1] + scores[i + 2]
            if tri_sum > best_sum:
                best_sum = tri_sum
                best_start = i
        sent_score = best_sum
        best_tri = {"startIndex": best_start, "endIndex": best_start + 2, "sum": round(best_sum, 2)}
    return sent_score, leaves, best_tri


def compute_yngve_tree(node: dict[str, Any]) -> tuple[float, list[dict[str, Any]]]:
    """
    Replica exatamente `YngveComplexity` (`text_metrics/metrics/syntax.py:81-99`):
    filho mais à direita recebe peso 0, penúltimo 1, antepenúltimo 2, etc.
    """
    leaves: list[dict[str, Any]] = []

    def walk(curr: dict[str, Any], path_weights: list[int]) -> None:
        children = curr.get("children")
        if not children:
            leaves.append(
                {
                    "word": curr.get("word", ""),
                    "label": curr.get("label", ""),
                    "pathWeights": path_weights,
                    "score": sum(path_weights),
                }
            )
            return
        total = len(children)
        for idx, child in enumerate(children):
            weight = (total - 1) - idx  # 0 para o filho mais à direita
            walk(child, path_weights + [weight])

    walk(node, [])
    mean_score = sum(leaf["score"] for leaf in leaves) / len(leaves) if leaves else 0.0
    return mean_score, leaves


def cosine(v1: list[float], v2: list[float]) -> float:
    dot = sum(a * b for a, b in zip(v1, v2))
    n1 = math.sqrt(sum(a * a for a in v1))
    n2 = math.sqrt(sum(b * b for b in v2))
    return dot / (n1 * n2) if n1 and n2 else 0.0


def audit_repo_ref(repo_ref: dict[str, Any]) -> dict[str, Any]:
    """Audita arquivo e símbolo no clone local `pipeline/vendor/nilcmetrix`."""
    result = {
        "verified": False,
        "vendorAvailable": VENDOR_DIR.exists(),
        "fileExists": False,
        "symbolFound": False,
    }
    if not VENDOR_DIR.exists():
        return result
    target = VENDOR_DIR / repo_ref["filePath"]
    result["fileExists"] = target.exists()
    if target.exists():
        content = target.read_text(encoding="utf-8", errors="replace")
        sym = repo_ref["symbolName"]
        result["symbolFound"] = bool(
            re.search(rf"^\s*(class|def)\s+{re.escape(sym)}\b", content, re.MULTILINE)
        )
    result["verified"] = result["fileExists"] and result["symbolFound"]
    return result


def enrich_sample(
    metric_id: str, sample: dict[str, Any], ceci_sep: Any
) -> dict[str, Any]:
    raw_text = sample["rawText"]
    annotations = sample.get("annotations") or {}

    if "sentences" not in annotations or not annotations["sentences"]:
        sents = split_sentences(raw_text)
        built_sents = []
        tok_counter = 1
        seen_types: set[str] = set()
        for s_idx, sent in enumerate(sents):
            words = tokenize_words(sent)
            toks = []
            for w in words:
                low = w.lower()
                is_first = low not in seen_types
                seen_types.add(low)
                syls = (
                    ceci_sep.separate(w)
                    if ceci_sep is not None
                    else fallback_syllabify_pt(w)
                )
                toks.append(
                    {
                        "id": tok_counter,
                        "text": w,
                        "lemma": low,
                        "syllables": syls,
                        "highlightTag": "new-type" if is_first else "repeated",
                    }
                )
                tok_counter += 1
            built_sents.append({"index": s_idx, "text": sent, "tokens": toks})
        annotations["sentences"] = built_sents
    else:
        # Garante sílabas ou tokens preenchidos quando vazios (ex.: lsa_adj_mean)
        tok_counter = 1
        for sent in annotations["sentences"]:
            if not sent.get("tokens"):
                words = tokenize_words(sent["text"])
                sent["tokens"] = [
                    {
                        "id": tok_counter + i,
                        "text": w,
                        "lemma": w.lower(),
                    }
                    for i, w in enumerate(words)
                ]
                tok_counter += len(words)

    sentences = annotations["sentences"]
    all_tokens = [tok for s in sentences for tok in s["tokens"]]
    all_words_lower = [tok["text"].lower() for tok in all_tokens]

    computed_metrics: dict[str, float] = {}

    if metric_id == "flesch":
        w_count = len(all_tokens)
        s_count = len(sentences)
        syl_count = sum(len(tok.get("syllables") or [tok["text"]]) for tok in all_tokens)
        asl = w_count / s_count
        asw = syl_count / w_count
        score = 248.835 - 1.015 * asl - 84.6 * asw
        computed_metrics = {
            "words": float(w_count),
            "sentences": float(s_count),
            "syllables": float(syl_count),
            "asl": round(asl, 4),
            "asw": round(asw, 4),
        }
        oracle_score = round(score, 3)
        didactic_score = round(score, 3)

    elif metric_id == "ttr":
        n = len(all_words_lower)
        v = len(set(all_words_lower))
        classic_ttr = v / n if n else 0.0
        mattr_100 = compute_mattr(all_words_lower, 100)
        computed_metrics = {
            "tokens": float(n),
            "types": float(v),
            "classicTtr": round(classic_ttr, 5),
            "mattr100": round(mattr_100, 5),
        }
        oracle_score = round(mattr_100, 5)
        didactic_score = round(classic_ttr, 5)

    elif metric_id == "brunet":
        n = len(all_words_lower)
        v = len(set(all_words_lower))
        w_val = compute_brunet(all_words_lower)
        computed_metrics = {
            "tokens": float(n),
            "types": float(v),
            "classicTtr": round(v / n, 5) if n else 0.0,
        }
        oracle_score = round(w_val, 5)
        didactic_score = round(w_val, 5)

    elif metric_id == "content_density":
        cw = sum(1 for tok in all_tokens if tok.get("isContentWord") is True)
        fw = sum(1 for tok in all_tokens if tok.get("isContentWord") is False)
        ratio = cw / fw if fw else 0.0
        computed_metrics = {
            "contentWords": float(cw),
            "functionWords": float(fw),
            "totalWords": float(len(all_tokens)),
        }
        oracle_score = round(ratio, 5)
        didactic_score = round(ratio, 5)

    elif metric_id == "conn_ratio":
        conn_count = sum(
            1 for tok in all_tokens if str(tok.get("highlightTag", "")).startswith("conn")
        )
        total_w = len(all_tokens)
        ratio = conn_count / total_w if total_w else 0.0
        computed_metrics = {
            "connectives": float(conn_count),
            "totalWords": float(total_w),
        }
        oracle_score = round(ratio, 5)
        didactic_score = round(ratio, 5)

    elif metric_id == "dep_distance":
        sent_sums = []
        total_edges = 0
        for sent in sentences:
            s_sum = 0
            for tok in sent["tokens"]:
                rel = tok.get("depRel")
                head = tok.get("headId", 0)
                if rel not in ("TOP", "ROOT", "p", "root", "punct", None) and head:
                    s_sum += abs(tok["id"] - head)
                    total_edges += 1
            sent_sums.append(s_sum)
        mean_sum = sum(sent_sums) / len(sent_sums) if sent_sums else 0.0
        mdd = sum(sent_sums) / total_edges if total_edges else 0.0
        computed_metrics = {
            "sentenceCount": float(len(sentences)),
            "edgeCount": float(total_edges),
            "meanSentenceSum": round(mean_sum, 4),
            "meanDependencyDistance": round(mdd, 4),
        }
        oracle_score = round(mean_sum, 4)
        didactic_score = round(mean_sum, 4)

    elif metric_id == "yngve":
        sent_scores = []
        for sent in sentences:
            tree = sent.get("constituencyTree")
            if tree:
                s_score, leaves = compute_yngve_tree(tree)
                sent_scores.append(s_score)
                sent["yngveLeaves"] = leaves
        score = sum(sent_scores) / len(sent_scores) if sent_scores else 0.0
        computed_metrics = {
            "sentenceCount": float(len(sentences)),
            "leafCount": float(len(all_tokens)),
        }
        oracle_score = round(score, 4)
        didactic_score = round(score, 4)

    elif metric_id == "adj_arg_ovl":
        # Replica exata de coref.py:62-75, 100-108
        links = []
        adj_matches = 0
        all_matches = 0
        arg_sents = [
            [tok for tok in s["tokens"] if tok.get("highlightTag") == "arg"]
            for s in sentences
        ]
        for i in range(len(arg_sents)):
            for j in range(i + 1, len(arg_sents)):
                kind = "adjacent" if j == i + 1 else "global"
                for t1 in arg_sents[i]:
                    for t2 in arg_sents[j]:
                        if t1["text"].lower() == t2["text"].lower():
                            all_matches += 1
                            if kind == "adjacent":
                                adj_matches += 1
                            links.append(
                                {
                                    "fromSentence": i,
                                    "toSentence": j,
                                    "fromTokenId": t1["id"],
                                    "toTokenId": t2["id"],
                                    "sharedLemma": t1["text"].lower(),
                                    "kind": kind,
                                }
                            )
        adj_pairs = max(len(sentences) - 1, 0)
        all_pairs = len(sentences) * (len(sentences) - 1) // 2
        adj_score = adj_matches / adj_pairs if adj_pairs else 0.0
        all_score = all_matches / all_pairs if all_pairs else 0.0
        annotations["cohesionLinks"] = links
        computed_metrics = {
            "adjacentMatches": float(adj_matches),
            "adjacentPairs": float(adj_pairs),
            "allPairsOverlap": round(all_score, 4),
        }
        oracle_score = round(adj_score, 4)
        didactic_score = round(adj_score, 4)

    elif metric_id == "lsa_adj_mean":
        sem = annotations["semanticMatrix"]
        vecs = sem["topicVectors"]
        n_s = len(vecs)
        matrix = [
            [round(cosine(vecs[i], vecs[j]), 4) for j in range(n_s)]
            for i in range(n_s)
        ]
        adj_sims = [matrix[i][i + 1] for i in range(n_s - 1)]
        all_sims = [
            matrix[i][j] for i in range(n_s) for j in range(i + 1, n_s)
        ]
        mean_adj = sum(adj_sims) / len(adj_sims) if adj_sims else 0.0
        mean_all = sum(all_sims) / len(all_sims) if all_sims else 0.0
        sem["cosineMatrix"] = matrix
        computed_metrics = {
            "adjacentPairs": float(len(adj_sims)),
            "lsaAllMean": round(mean_all, 4),
        }
        oracle_score = round(mean_adj, 4)
        didactic_score = round(mean_adj, 4)

    elif metric_id == "concretude_mean":
        cw_tokens = [tok for tok in all_tokens if tok.get("isContentWord") is True]
        covered = [
            tok["lexiconScore"]
            for tok in cw_tokens
            if tok.get("lexiconScore") is not None
        ]
        oov_count = len(cw_tokens) - len(covered)
        mean_val = sum(covered) / len(covered) if covered else 0.0
        coverage_rate = len(covered) / len(cw_tokens) if cw_tokens else 0.0
        computed_metrics = {
            "totalContentWords": float(len(cw_tokens)),
            "coveredWords": float(len(covered)),
            "oovWords": float(oov_count),
            "coverageRate": round(coverage_rate, 4),
        }
        oracle_score = round(mean_val, 4)
        didactic_score = round(mean_val, 4)

    elif metric_id == "words_per_sentence":
        lengths = [len(s["tokens"]) for s in sentences]
        s_count = len(lengths)
        w_count = sum(lengths)
        mean_len = w_count / s_count if s_count else 0.0
        sorted_l = sorted(lengths)
        mid = s_count // 2
        median_len = (
            (sorted_l[mid - 1] + sorted_l[mid]) / 2.0
            if s_count and s_count % 2 == 0
            else (float(sorted_l[mid]) if s_count else 0.0)
        )
        var = sum((x - mean_len) ** 2 for x in lengths) / s_count if s_count else 0.0
        computed_metrics = {
            "words": float(w_count),
            "sentences": float(s_count),
            "median": round(median_len, 2),
            "std": round(math.sqrt(var), 3),
            "maxSentenceLen": float(max(lengths) if lengths else 0),
        }
        oracle_score = round(mean_len, 4)
        didactic_score = round(mean_len, 4)

    elif metric_id == "simple_word_ratio":
        cw_tokens = [tok for tok in all_tokens if tok.get("isContentWord") is True]
        simple_tokens = [tok for tok in cw_tokens if tok.get("highlightTag") == "simple"]
        ratio = len(simple_tokens) / len(cw_tokens) if cw_tokens else 0.0
        computed_metrics = {
            "simpleContentWords": float(len(simple_tokens)),
            "totalContentWords": float(len(cw_tokens)),
            "complexOrOovWords": float(len(cw_tokens) - len(simple_tokens)),
        }
        oracle_score = round(ratio, 5)
        didactic_score = round(ratio, 5)

    elif metric_id == "first_person_pronouns":
        first_set = {"eu", "nós"}
        all_pers = {"eu", "tu", "você", "vocês", "ele", "ela", "nós", "vós", "eles", "elas"}
        first_c = sum(1 for w in all_words_lower if w in first_set)
        total_pers = sum(1 for w in all_words_lower if w in all_pers)
        pro_drop = sum(1 for tok in all_tokens if tok.get("highlightTag") == "pro-drop")
        a_gente = sum(1 for tok in all_tokens if tok.get("highlightTag") == "a-gente")
        ratio = first_c / total_pers if total_pers else 0.0
        computed_metrics = {
            "firstPersonExplicit": float(first_c),
            "totalPersonalPronouns": float(total_pers),
            "proDropVerbs": float(pro_drop),
            "aGenteCount": float(a_gente),
        }
        oracle_score = round(ratio, 5)
        didactic_score = round(ratio, 5)

    elif metric_id == "mean_noun_phrase":
        # Réplica exata de guten.py:5470-5472: média das médias de NPs de alto nível por sentença
        sent_means = []
        all_np_sizes = []
        for s in sentences:
            groups: dict[int, int] = {}
            for tok in s["tokens"]:
                gid = tok.get("npGroupId")
                if gid is not None:
                    groups[gid] = groups.get(gid, 0) + 1
            if groups:
                sizes = list(groups.values())
                all_np_sizes.extend(sizes)
                sent_means.append(sum(sizes) / len(sizes))
            else:
                sent_means.append(0.0)
        mean_of_means = sum(sent_means) / len(sent_means) if sent_means else 0.0
        global_mean = sum(all_np_sizes) / len(all_np_sizes) if all_np_sizes else 0.0
        computed_metrics = {
            "sentenceCount": float(len(sentences)),
            "topLevelNpCount": float(len(all_np_sizes)),
            "maxNpSize": float(max(all_np_sizes) if all_np_sizes else 0),
            "globalNpMean": round(global_mean, 4),
        }
        oracle_score = round(mean_of_means, 4)
        didactic_score = round(mean_of_means, 4)

    elif metric_id == "cw_freq_brwac":
        # Réplica exata de resource_pool.py:517 + freq.py:157-160: OOV recebe 0 e fica no denominador!
        cw_tokens = [tok for tok in all_tokens if tok.get("isContentWord") is True]
        zipf_with_oov = [
            float(tok["lexiconScore"]) if tok.get("lexiconScore") is not None else 0.0
            for tok in cw_tokens
        ]
        covered = [float(tok["lexiconScore"]) for tok in cw_tokens if tok.get("lexiconScore") is not None]
        raw_freqs = [float(tok.get("rawFreq", 0.0)) for tok in cw_tokens]
        mean_official = sum(zipf_with_oov) / len(zipf_with_oov) if zipf_with_oov else 0.0
        mean_covered = sum(covered) / len(covered) if covered else 0.0
        oov_count = len(cw_tokens) - len(covered)
        computed_metrics = {
            "totalContentWords": float(len(cw_tokens)),
            "coveredWords": float(len(covered)),
            "oovWords": float(oov_count),
            "coveredZipfMean": round(mean_covered, 4),
            "minZipf": round(min(zipf_with_oov) if zipf_with_oov else 0.0, 3),
            "linearRawMean": round(sum(raw_freqs) / len(raw_freqs) if raw_freqs else 0.0, 1),
        }
        oracle_score = round(mean_official, 4)
        didactic_score = round(mean_official, 4)

    elif metric_id == "content_words_ambiguity":
        # ambiguity.py:67-77 descarta lemas ausentes, mas a consulta ao TeP pode retornar zero.
        cw_tokens = [tok for tok in all_tokens if tok.get("isContentWord") is True and tok.get("pos") != "PDEN"]
        senses = [float(tok.get("lexiconScore") or 0) for tok in cw_tokens if tok.get("lemma") is not None]
        mean_senses = sum(senses) / len(senses) if senses else 0.0
        computed_metrics = {
            "totalContentWords": float(len(cw_tokens)),
            "coveredInTep": float(len(senses) - senses.count(0)),
            "oovInTep": float(senses.count(0)),
            "totalSenses": float(sum(senses)),
        }
        oracle_score = round(mean_senses, 4)
        didactic_score = round(mean_senses, 4)

    elif metric_id == "tmp_pos_conn_ratio":
        tmp_count = sum(1 for tok in all_tokens if tok.get("highlightTag") == "conn-tmp")
        total_w = len(all_tokens)
        ratio = tmp_count / total_w if total_w else 0.0
        computed_metrics = {
            "temporalConnectives": float(tmp_count),
            "totalWords": float(total_w),
        }
        oracle_score = round(ratio, 5)
        didactic_score = round(ratio, 5)

    elif metric_id == "verbal_time_moods_diversity":
        # Réplica exata de guten_palavras.py:3355-3405: contagem binária (0..10) de tempos-modos finitos
        valid_codes = {
            "PR_IND", "IMPF_IND", "PS_IND", "MQP_IND", "FUT_IND", "COND",
            "PR_SUBJ", "IMPF_SUBJ", "FUT_SUBJ", "IMP",
        }
        found = {tok.get("tenseMood") for tok in all_tokens if tok.get("tenseMood") in valid_codes}
        finite_verbs = sum(1 for tok in all_tokens if tok.get("tenseMood") in valid_codes)
        computed_metrics = {
            "distinctTenseMoods": float(len(found)),
            "maxPossibleSlots": 10.0,
            "finiteVerbs": float(finite_verbs),
        }
        oracle_score = float(len(found))
        didactic_score = float(len(found))

    elif metric_id == "honore":
        score, n, v, v1, guard_triggered = compute_honore(all_words_lower)
        computed_metrics = {
            "tokens": float(n),
            "types": float(v),
            "hapaxV1": float(v1),
            "hapaxRatio": round(v1 / v, 4) if v else 0.0,
            "guardTriggered": 1.0 if guard_triggered else 0.0,
        }
        oracle_score = round(score, 4)
        didactic_score = round(score, 4)

    elif metric_id == "dalechall_adapted":
        # Réplica exata de guten.py:5139-5152: checa TODAS as palavras (inclusive funcionais)
        w_count = len(all_tokens)
        s_count = len(sentences)
        unfamiliar = sum(1 for tok in all_tokens if tok.get("highlightTag") != "simple")
        pdw = (unfamiliar / w_count) * 100.0 if w_count else 0.0
        asl = w_count / s_count if s_count else 0.0
        dc = (0.1579 * pdw) + (0.0496 * asl) + (3.6365 if pdw > 5.0 else 0.0)
        syl_count = sum(len(tok.get("syllables") or (ceci_sep.separate(tok["text"]) if ceci_sep else fallback_syllabify_pt(tok["text"]))) for tok in all_tokens)
        asw = syl_count / w_count if w_count else 0.0
        flesch_val = 248.835 - 1.015 * asl - 84.6 * asw
        computed_metrics = {
            "words": float(w_count),
            "sentences": float(s_count),
            "unfamiliarWords": float(unfamiliar),
            "pdwPercent": round(pdw, 2),
            "asl": round(asl, 2),
            "fleschContrast": round(flesch_val, 2),
        }
        oracle_score = round(dc, 4)
        didactic_score = round(dc, 4)

    elif metric_id == "frazier":
        sent_scores = []
        yngve_scores = []
        for sent in sentences:
            tree = sent.get("constituencyTree")
            if tree:
                f_score, f_leaves, best_tri = compute_frazier_tree(tree)
                y_score, y_leaves = compute_yngve_tree(tree)
                sent_scores.append(f_score)
                yngve_scores.append(y_score)
                sent["frazierLeaves"] = f_leaves
                sent["frazierMaxTrigram"] = best_tri
                sent["yngveLeaves"] = y_leaves
        score = sum(sent_scores) / len(sent_scores) if sent_scores else 0.0
        yngve_mean = sum(yngve_scores) / len(yngve_scores) if yngve_scores else 0.0
        computed_metrics = {
            "sentenceCount": float(len(sentences)),
            "leafCount": float(len(all_tokens)),
            "yngveContrast": round(yngve_mean, 4),
        }
        oracle_score = round(score, 4)
        didactic_score = round(score, 4)

    elif metric_id == "adj_stem_ovl":
        # Réplica exata de coref.py:213-267 + resource_pool.py:403-427: lemas de palavras de conteúdo / (S - 1)
        links = []
        adj_matches = 0
        exact_adj_matches = 0
        cw_sents = [
            [tok for tok in s["tokens"] if tok.get("isContentWord") is True]
            for s in sentences
        ]
        for i in range(len(cw_sents)):
            for j in range(i + 1, len(cw_sents)):
                kind = "adjacent" if j == i + 1 else "global"
                for t1 in cw_sents[i]:
                    l1 = (t1.get("lemma") or t1["text"]).lower()
                    for t2 in cw_sents[j]:
                        l2 = (t2.get("lemma") or t2["text"]).lower()
                        if l1 == l2:
                            if kind == "adjacent":
                                adj_matches += 1
                                if t1["text"].lower() == t2["text"].lower():
                                    exact_adj_matches += 1
                            links.append(
                                {
                                    "fromSentence": i,
                                    "toSentence": j,
                                    "fromTokenId": t1["id"],
                                    "toTokenId": t2["id"],
                                    "sharedLemma": l1,
                                    "kind": kind,
                                }
                            )
        adj_pairs = max(len(sentences) - 1, 0)
        adj_score = adj_matches / adj_pairs if adj_pairs else 0.0
        exact_score = exact_adj_matches / adj_pairs if adj_pairs else 0.0
        annotations["cohesionLinks"] = links
        computed_metrics = {
            "adjacentLemmaMatches": float(adj_matches),
            "adjacentExactMatches": float(exact_adj_matches),
            "adjacentPairs": float(adj_pairs),
            "exactOnlyScore": round(exact_score, 4),
        }
        oracle_score = round(adj_score, 4)
        didactic_score = round(adj_score, 4)

    elif metric_id == "lsa_givenness_mean":
        # Réplica exata de lsa.py:259-302: cosseno entre S_i e soma acumulada de S_0..S_{i-1}
        sem = annotations["semanticMatrix"]
        vecs = sem["topicVectors"]
        n_s = len(vecs)
        matrix = [
            [round(cosine(vecs[i], vecs[j]), 4) for j in range(n_s)]
            for i in range(n_s)
        ]
        sem["cosineMatrix"] = matrix
        givenness_vals = []
        adj_vals = []
        if n_s >= 2:
            dim = len(vecs[0])
            cum = list(vecs[0])
            for i in range(1, n_s):
                givenness_vals.append(cosine(vecs[i], cum))
                adj_vals.append(cosine(vecs[i], vecs[i - 1]))
                cum = [cum[d] + vecs[i][d] for d in range(dim)]
        mean_giv = sum(givenness_vals) / len(givenness_vals) if givenness_vals else 0.0
        mean_adj = sum(adj_vals) / len(adj_vals) if adj_vals else 0.0
        computed_metrics = {
            "evaluatedSentences": float(len(givenness_vals)),
            "lsaAdjContrast": round(mean_adj, 4),
            "minGivenness": round(min(givenness_vals) if givenness_vals else 0.0, 4),
            "maxGivenness": round(max(givenness_vals) if givenness_vals else 0.0, 4),
        }
        oracle_score = round(mean_giv, 4)
        didactic_score = round(mean_giv, 4)

    elif metric_id == "idade_aquisicao_mean":
        # Réplica exata de guten.py:1701-1712: média sobre palavras de conteúdo presentes no repositório (exclui OOV)
        cw_tokens = [tok for tok in all_tokens if tok.get("isContentWord") is True]
        covered = [
            float(tok["lexiconScore"])
            for tok in cw_tokens
            if tok.get("lexiconScore") is not None
        ]
        conc_vals = [
            float(tok["altScore"])
            for tok in cw_tokens
            if tok.get("altScore") is not None
        ]
        mean_aoa = sum(covered) / len(covered) if covered else 0.0
        mean_conc = sum(conc_vals) / len(conc_vals) if conc_vals else 0.0
        computed_metrics = {
            "totalContentWords": float(len(cw_tokens)),
            "coveredWords": float(len(covered)),
            "oovWords": float(len(cw_tokens) - len(covered)),
            "concretenessContrast": round(mean_conc, 3),
        }
        oracle_score = round(mean_aoa, 4)
        didactic_score = round(mean_aoa, 4)

    elif metric_id == "logic_operators":
        # Réplica exata de logic_ops.py:60-66 com ignore_pos=False (apenas tags válidas em macmorpho.py:91-115)
        op_count = sum(1 for tok in all_tokens if tok.get("highlightTag") == "logic-op")
        bug_missed = sum(1 for tok in all_tokens if tok.get("highlightTag") == "logic-op-bug-missed")
        pos_filtered = sum(1 for tok in all_tokens if tok.get("highlightTag") == "pos-filtered")
        total_w = len(all_tokens)
        ratio = op_count / total_w if total_w else 0.0
        computed_metrics = {
            "logicOperators": float(op_count),
            "totalWords": float(total_w),
            "bugMissedCount": float(bug_missed),
            "posFilteredFalsePositives": float(pos_filtered),
        }
        oracle_score = round(ratio, 5)
        didactic_score = round(ratio, 5)

    elif metric_id == "min_cw_freq_brwac":
        # Réplica exata de freq.py:168-172 + resource_pool.py:517: OOV=0 antes de min(f) por sentença!
        sent_mins_official = []
        sent_mins_no_oov = []
        all_cw_official = []
        oov_total = 0
        for s in sentences:
            cws = [tok for tok in s["tokens"] if tok.get("isContentWord") is True]
            if not cws:
                continue
            vals_off = [float(t["lexiconScore"]) if t.get("lexiconScore") is not None else 0.0 for t in cws]
            vals_cov = [float(t["lexiconScore"]) for t in cws if t.get("lexiconScore") is not None]
            oov_total += len(vals_off) - len(vals_cov)
            all_cw_official.extend(vals_off)
            sent_mins_official.append(min(vals_off))
            if vals_cov:
                sent_mins_no_oov.append(min(vals_cov))
        mean_min = sum(sent_mins_official) / len(sent_mins_official) if sent_mins_official else 0.0
        mean_min_cov = sum(sent_mins_no_oov) / len(sent_mins_no_oov) if sent_mins_no_oov else 0.0
        cw_mean = sum(all_cw_official) / len(all_cw_official) if all_cw_official else 0.0
        computed_metrics = {
            "sentenceCount": float(len(sent_mins_official)),
            "oovWords": float(oov_total),
            "cwFreqBrwacMean": round(cw_mean, 4),
            "minExcludingOov": round(mean_min_cov, 4),
        }
        oracle_score = round(mean_min, 4)
        didactic_score = round(mean_min, 4)

    elif metric_id == "cross_entropy":
        # Réplica exata de syntax.py:258-282: -1 / len(sent) * lm.score(sent) (divide por caracteres!)
        char_entropies = []
        token_entropies = []
        for s in sentences:
            log_p = float(s.get("kenlmLogProb", -35.0))
            char_len = int(s.get("charLength") or len(s["text"].strip()))
            tok_len = max(len(s["tokens"]), 1)
            if char_len > 0:
                char_entropies.append(-log_p / char_len)
            token_entropies.append(-log_p / tok_len)
        mean_char = sum(char_entropies) / len(char_entropies) if char_entropies else 0.0
        mean_tok = sum(token_entropies) / len(token_entropies) if token_entropies else 0.0
        computed_metrics = {
            "sentenceCount": float(len(sentences)),
            "totalChars": float(sum(int(s.get("charLength") or len(s["text"].strip())) for s in sentences)),
            "totalWords": float(len(all_tokens)),
            "perTokenEntropy": round(mean_tok, 4),
            "approxPerplexity": round(10.0 ** mean_tok, 1),
        }
        oracle_score = round(mean_char, 4)
        didactic_score = round(mean_char, 4)

    elif metric_id == "anaphoric_refs":
        # Réplica exata de anaphoras.py:26-123, 267-318 (janela 5 frases, sem deduplicação!)
        def match_gn(noun_gn: str | None, pron_gn: str | None) -> bool:
            if not noun_gn or not pron_gn:
                return False
            if pron_gn == "ap":
                return noun_gn in ("mp", "fp")
            if pron_gn == "as":
                return noun_gn in ("ms", "fs")
            return noun_gn == pron_gn

        total_cands_5 = 0
        total_dedup_5 = 0
        total_cands_1 = 0
        n_pronouns = 0
        links = []
        for i in range(1, len(sentences)):
            for tok in sentences[i]["tokens"]:
                if tok.get("highlightTag") != "anaphor":
                    continue
                n_pronouns += 1
                cat = tok.get("genderNumber")
                seen_forms: set[str] = set()
                for prev_idx in range(max(i - 5, 0), i):
                    for cand in sentences[prev_idx]["tokens"]:
                        if cand.get("pos") in ("N", "NPROP") and match_gn(cand.get("genderNumber"), cat):
                            total_cands_5 += 1
                            if prev_idx == i - 1:
                                total_cands_1 += 1
                            low = cand["text"].lower()
                            if low not in seen_forms:
                                seen_forms.add(low)
                                total_dedup_5 += 1
                            links.append(
                                {
                                    "fromSentence": prev_idx,
                                    "toSentence": i,
                                    "fromTokenId": cand["id"],
                                    "toTokenId": tok["id"],
                                    "sharedLemma": f"{cand['text'].lower()}→{tok['text'].lower()}",
                                    "kind": "adjacent" if prev_idx == i - 1 else "global",
                                }
                            )
        score_5 = total_cands_5 / n_pronouns if n_pronouns else 0.0
        dedup_5 = total_dedup_5 / n_pronouns if n_pronouns else 0.0
        adj_1 = total_cands_1 / n_pronouns if n_pronouns else 0.0
        annotations["cohesionLinks"] = links
        computed_metrics = {
            "pronounCount": float(n_pronouns),
            "totalCandidates5": float(total_cands_5),
            "dedupedCandidates5": float(total_dedup_5),
            "dedupedScore": round(dedup_5, 4),
            "adjacentRefsScore": round(adj_1, 4),
        }
        oracle_score = round(score_5, 4)
        didactic_score = round(score_5, 4)

    elif metric_id == "hypernyms_verbs":
        # hypernyms.py:66-74 seleciona V e PCP. O modelo distribuído marca auxiliares como V.
        verb_tokens = [
            tok for tok in all_tokens
            if tok.get("pos") in ("V", "PCP")
        ]
        covered_all = [
            float(tok["lexiconScore"])
            for tok in verb_tokens
            if tok.get("lexiconScore") is not None
        ]
        covered_no_aux = [
            float(tok["lexiconScore"])
            for tok in verb_tokens
            if tok.get("lexiconScore") is not None and tok.get("highlightTag") != "verb-aux"
        ]
        aux_count = sum(1 for tok in verb_tokens if tok.get("highlightTag") == "verb-aux")
        oov_count = len(verb_tokens) - len(covered_all)
        mean_all = sum(covered_all) / len(covered_all) if covered_all else 0.0
        mean_no_aux = sum(covered_no_aux) / len(covered_no_aux) if covered_no_aux else 0.0
        computed_metrics = {
            "totalVerbs": float(len(verb_tokens)),
            "coveredVerbs": float(len(covered_all)),
            "oovVerbs": float(oov_count),
            "auxiliaryVerbs": float(aux_count),
            "excludingAuxMean": round(mean_no_aux, 4),
        }
        oracle_score = round(mean_all, 4)
        didactic_score = round(mean_all, 4)

    elif metric_id == "positive_words":
        # liwc.py:26-45 soma os resultados de cada regex, inclusive na mesma palavra.
        cw_tokens = [tok for tok in all_tokens if tok.get("isContentWord") is True]
        official_hits = sum(len(tok.get("liwcPositiveMatches", [])) for tok in cw_tokens)
        true_neg = sum(len(tok.get("liwcNegativeMatches", [])) for tok in cw_tokens)
        full_pos = [tok for tok in cw_tokens if tok["text"] in tok.get("liwcPositiveMatches", [])]
        negated_pos = sum(1 for tok in full_pos if tok.get("highlightTag") == "liwc-pos-negated")
        true_pos = len(full_pos) - negated_pos
        bug_pos = official_hits - len(full_pos)
        cw_count = len(cw_tokens)
        total_w = len(all_tokens)
        ratio_official = official_hits / cw_count if cw_count else 0.0
        ratio_neg_official = true_neg / cw_count if cw_count else 0.0
        ratio_all_words = official_hits / total_w if total_w else 0.0
        computed_metrics = {
            "contentWords": float(cw_count),
            "totalWords": float(total_w),
            "truePositives": float(true_pos),
            "negatedPositives": float(negated_pos),
            "substringBugHits": float(bug_pos),
            "negativeWordsHits": float(true_neg),
            "negativeWordsRatio": round(ratio_neg_official, 4),
            "divideByAllWordsRatio": round(ratio_all_words, 4),
        }
        oracle_score = round(ratio_official, 4)
        didactic_score = round(ratio_official, 4)

    elif metric_id == "sentence_length_standard_deviation":
        # Réplica exata de guten.py:3512-3514: np.std(lengths) (populacional ddof=0!)
        lengths = [len(s["tokens"]) for s in sentences]
        s_count = len(lengths)
        mean_len = sum(lengths) / s_count if s_count else 0.0
        ss = sum((x - mean_len) ** 2 for x in lengths)
        std_pop = math.sqrt(ss / s_count) if s_count else 0.0
        std_sample = math.sqrt(ss / (s_count - 1)) if s_count > 1 else 0.0
        computed_metrics = {
            "words": float(sum(lengths)),
            "sentences": float(s_count),
            "mean": round(mean_len, 4),
            "stdPop": round(std_pop, 4),
            "stdSample": round(std_sample, 4),
            "minLen": float(min(lengths) if lengths else 0),
            "maxLen": float(max(lengths) if lengths else 0),
        }
        oracle_score = round(std_pop, 4)
        didactic_score = round(std_pop, 4)

    elif metric_id == "gunning_fox":
        # Réplica exata de guten.py:5194-5201: 0.4 * (ASL + 100 * complex(>=3 sílabas) / N)
        for s in sentences:
            for tok in s["tokens"]:
                if not tok.get("syllables"):
                    tok["syllables"] = (
                        ceci_sep.separate(tok["text"])
                        if ceci_sep is not None
                        else fallback_syllabify_pt(tok["text"])
                    )
        w_count = len(all_tokens)
        s_count = len(sentences)
        syl_counts = [len(tok["syllables"]) for tok in all_tokens]
        complex_3 = sum(1 for c in syl_counts if c >= 3)
        complex_4 = sum(1 for c in syl_counts if c >= 4)
        asl = w_count / s_count if s_count else 0.0
        asw = sum(syl_counts) / w_count if w_count else 0.0
        pct_3 = (100.0 * complex_3 / w_count) if w_count else 0.0
        pct_4 = (100.0 * complex_4 / w_count) if w_count else 0.0
        fog_3 = 0.4 * (asl + pct_3)
        fog_4 = 0.4 * (asl + pct_4)
        flesch_val = 248.835 - 1.015 * asl - 84.6 * asw
        computed_metrics = {
            "words": float(w_count),
            "sentences": float(s_count),
            "asl": round(asl, 4),
            "complexWords3": float(complex_3),
            "complexPct3": round(pct_3, 2),
            "fog4Syllables": round(fog_4, 4),
            "fleschContrast": round(flesch_val, 2),
        }
        oracle_score = round(fog_3, 4)
        didactic_score = round(fog_3, 4)

    elif metric_id == "add_neg_conn_ratio":
        # Réplica exata de connectives.py:257-264 com ignore_pos=True
        true_conn = sum(1 for tok in all_tokens if tok.get("highlightTag") == "conn-add-neg")
        trap_conn = sum(1 for tok in all_tokens if tok.get("highlightTag") == "conn-trap")
        total_w = len(all_tokens)
        official_hits = true_conn + trap_conn
        ratio_official = official_hits / total_w if total_w else 0.0
        ratio_filtered = true_conn / total_w if total_w else 0.0
        computed_metrics = {
            "trueAdversatives": float(true_conn),
            "ignorePosTraps": float(trap_conn),
            "totalWords": float(total_w),
            "contextFilteredRatio": round(ratio_filtered, 5),
        }
        oracle_score = round(ratio_official, 5)
        didactic_score = round(ratio_official, 5)

    elif metric_id == "long_sentence_ratio":
        # Réplica exata de guten.py:3355-3375 (VeryLongSentencesRate: 11.763 / 13.027 / 15.908)
        CURTA, MEDIA, LONGA = 11.763, 13.027, 15.908
        lengths = [len(s["tokens"]) for s in sentences]
        s_count = len(lengths)
        c_short = sum(1 for l in lengths if l < CURTA)
        c_med_short = sum(1 for l in lengths if CURTA <= l < MEDIA)
        c_med_long = sum(1 for l in lengths if MEDIA <= l < LONGA)
        c_very_long = sum(1 for l in lengths if l >= LONGA)
        very_long_ratio = c_very_long / s_count if s_count else 0.0
        computed_metrics = {
            "sentences": float(s_count),
            "meanLen": round(sum(lengths) / s_count, 2) if s_count else 0.0,
            "shortRatio": round(c_short / s_count, 4) if s_count else 0.0,
            "mediumShortRatio": round(c_med_short / s_count, 4) if s_count else 0.0,
            "mediumLongRatio": round(c_med_long / s_count, 4) if s_count else 0.0,
            "veryLongCount": float(c_very_long),
        }
        oracle_score = round(very_long_ratio, 4)
        didactic_score = round(very_long_ratio, 4)

    else:
        oracle_score = float(sample.get("oracleScore", 0.0))
        didactic_score = float(sample.get("didacticScore", oracle_score))

    return {
        "id": sample["id"],
        "labelPt": sample["labelPt"],
        "domainPt": sample["domainPt"],
        "rawText": raw_text,
        "oracleScore": oracle_score,
        "didacticScore": didactic_score,
        "deltaNotePt": sample.get("deltaNotePt", ""),
        "computedMetrics": computed_metrics,
        "annotations": annotations,
    }


def main() -> None:
    axes_data = yaml.safe_load((CONTENT_DIR / "taxonomy" / "axes.yaml").read_text(encoding="utf-8"))
    cats_data = yaml.safe_load((CONTENT_DIR / "taxonomy" / "categories.yaml").read_text(encoding="utf-8"))
    tracks_data = yaml.safe_load((CONTENT_DIR / "tracks" / "study-tracks.yaml").read_text(encoding="utf-8"))
    manifest = json.loads((ORACLES_DIR / "upstream_manifest.json").read_text(encoding="utf-8"))
    goldens = json.loads((ORACLES_DIR / "golden_snapshots.json").read_text(encoding="utf-8"))

    golden_by_id = {snap["id"]: snap for snap in goldens["snapshots"]}
    ceci_sep = load_ceci_separator()

    metrics_list = []
    audit_entries = []
    metric_files = sorted((CONTENT_DIR / "metrics").glob("*/definition.yaml"))

    for mf in metric_files:
        raw = yaml.safe_load(mf.read_text(encoding="utf-8"))
        metric_id = raw["id"]
        repo_audit = audit_repo_ref(raw["audit"]["repoRef"])
        audit_entries.append({"id": metric_id, **repo_audit})

        if repo_audit["vendorAvailable"] and not repo_audit["verified"]:
            raise RuntimeError(
                f"Falha de auditoria de código-fonte para '{metric_id}': {repo_audit}"
            )

        enriched_samples = [
            enrich_sample(metric_id, s, ceci_sep)
            for s in raw["contrastingExamples"]["samples"]
        ]

        # Anexa benchmarks oficiais reais do NILC-Metrix (tests/goldens/)
        benchmark_ids = raw.get("benchmarkIds", [])
        benchmarks = []
        for bid in benchmark_ids:
            snap = golden_by_id.get(bid)
            if snap and metric_id in snap["metrics"]:
                benchmarks.append(
                    {
                        "id": snap["id"],
                        "titlePt": snap["titlePt"],
                        "genrePt": snap["genrePt"],
                        "wordCount": snap["wordCount"],
                        "sentenceCount": snap["sentenceCount"],
                        "officialValue": snap["metrics"][metric_id],
                        "sourceGoldenPath": snap["sourceGoldenPath"],
                    }
                )

        metric_record = {
            **{k: v for k, v in raw.items() if k != "benchmarkIds"},
            "contrastingExamples": {
                **raw["contrastingExamples"],
                "samples": enriched_samples,
            },
            "officialBenchmarks": benchmarks,
        }
        metrics_list.append(metric_record)

    # Ordena métricas conforme ordem dos 5 eixos mantendo pares dialéticos adjacentes
    preferred_order = [
        # Eixo 01 — Superfície, Descritivas & Leiturabilidade (7)
        "words_per_sentence",
        "sentence_length_standard_deviation",
        "long_sentence_ratio",
        "simple_word_ratio",
        "flesch",
        "dalechall_adapted",
        "gunning_fox",
        # Eixo 02 — Léxico, Diversidade, Frequência & Semântica Lexical (8)
        "ttr",
        "brunet",
        "honore",
        "cw_freq_brwac",
        "min_cw_freq_brwac",
        "content_words_ambiguity",
        "hypernyms_verbs",
        "positive_words",
        # Eixo 03 — Morfossintaxe & Complexidade Sintática (6)
        "content_density",
        "first_person_pronouns",
        "mean_noun_phrase",
        "dep_distance",
        "yngve",
        "frazier",
        # Eixo 04 — Coesão, Conectivos, Anáfora & Surpresa (11)
        "conn_ratio",
        "add_neg_conn_ratio",
        "logic_operators",
        "tmp_pos_conn_ratio",
        "verbal_time_moods_diversity",
        "adj_arg_ovl",
        "adj_stem_ovl",
        "anaphoric_refs",
        "lsa_adj_mean",
        "lsa_givenness_mean",
        "cross_entropy",
        # Eixo 05 — Cognição & Psicolinguística (2)
        "concretude_mean",
        "idade_aquisicao_mean",
    ]
    metrics_list.sort(
        key=lambda m: preferred_order.index(m["id"])
        if m["id"] in preferred_order
        else 999
    )

    published_ids = {m["id"] for m in metrics_list}
    # Enriquece cada uma das 14 categorias com contagem de métricas ativas e índice oficial resumido
    upstream_by_cat: dict[str, list[dict]] = {}
    for entry in manifest["metrics"]:
        upstream_by_cat.setdefault(entry["officialCategoryId"], []).append(
            {
                "slug": entry["slug"],
                "descriptionPt": entry["officialDescriptionPt"],
                "published": entry["slug"] in published_ids,
            }
        )

    categories_enriched = []
    for cat in cats_data["categories"]:
        cat_upstream = upstream_by_cat.get(cat["id"], [])
        cat_published = [m["id"] for m in metrics_list if m["audit"]["officialCategoryId"] == cat["id"]]
        categories_enriched.append(
            {
                **cat,
                "publishedMetricIds": cat_published,
                "upstreamSlugs": cat_upstream,
            }
        )

    catalog = {
        "generatedFrom": {
            "repository": manifest["repository"],
            "commitSha": manifest["commitSha"],
            "totalDocumentedMetrics": manifest["totalDocumentedMetrics"],
            "publishedMvpCount": len(metrics_list),
            "officialGoldenCount": goldens["snapshotCount"],
            "syllabifierUsed": "CECISyllableSeparator (nilc-nlp/nilcmetrix)"
            if ceci_sep
            else "Fallback PT-BR",
        },
        "axes": axes_data["axes"],
        "categories": categories_enriched,
        "tracks": tracks_data["tracks"],
        "metrics": metrics_list,
        "goldenSnapshots": goldens["snapshots"],
    }

    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    (GENERATED_DIR / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (ORACLES_DIR / "audit_report.json").write_text(
        json.dumps(
            {
                "commitSha": manifest["commitSha"],
                "verifiedCount": sum(1 for a in audit_entries if a["verified"]),
                "entries": audit_entries,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )

    print(
        f"Catálogo gerado com sucesso: {len(metrics_list)} métricas MVP publicadas, "
        f"{len(categories_enriched)} categorias oficiais ({manifest['totalDocumentedMetrics']} métricas catalogadas) "
        f"e {goldens['snapshotCount']} golden snapshots."
    )


if __name__ == "__main__":
    main()
