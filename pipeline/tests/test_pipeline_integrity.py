import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG_PATH = ROOT / "src" / "content" / "generated" / "catalog.json"
MANIFEST_PATH = ROOT / "pipeline" / "oracles" / "upstream_manifest.json"
GOLDENS_PATH = ROOT / "pipeline" / "oracles" / "golden_snapshots.json"
AUDIT_REPORT_PATH = ROOT / "pipeline" / "oracles" / "audit_report.json"
CONNECTIVES_PATH = ROOT / "src" / "content" / "generated" / "connectives.json"
VENDOR_DUMP_PATH = ROOT / "pipeline" / "vendor" / "nilcmetrix" / "env" / "cohmetrix_pt_br"


class TestPipelineIntegrity(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
        cls.manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        cls.goldens = json.loads(GOLDENS_PATH.read_text(encoding="utf-8"))
        cls.audit = json.loads(AUDIT_REPORT_PATH.read_text(encoding="utf-8"))
        cls.connectives = json.loads(CONNECTIVES_PATH.read_text(encoding="utf-8"))

    def test_official_taxonomy_covers_200_metrics_across_14_categories(self) -> None:
        self.assertEqual(len(self.catalog["categories"]), 14)
        self.assertEqual(self.manifest["totalDocumentedMetrics"], 200)
        total_from_cats = sum(c["officialMetricCount"] for c in self.catalog["categories"])
        self.assertEqual(total_from_cats, 200)

    def test_onda3_has_34_metrics_covering_14_categories_5_axes_and_6_families(self) -> None:
        metrics = self.catalog["metrics"]
        self.assertEqual(len(metrics), 34)
        families = {m["visualization"]["primaryFamily"] for m in metrics}
        self.assertEqual(
            families,
            {
                "token-lens",
                "formula-lab",
                "syntax-tree-explorer",
                "cohesion-arc-viewer",
                "semantic-space-explorer",
                "lexicon-profile-bar",
            },
        )
        # Cada família visual deve atender >= 2 métricas na Onda 3
        for fam in families:
            count = sum(1 for m in metrics if m["visualization"]["primaryFamily"] == fam)
            self.assertGreaterEqual(count, 2, f"Família visual '{fam}' precisa ter >= 2 métricas")

        # Cada eixo pedagógico deve ter >= 2 métricas (ao menos 1 par dialético)
        for axis in self.catalog["axes"]:
            axis_count = sum(1 for m in metrics if m["audit"]["axisId"] == axis["id"])
            self.assertGreaterEqual(
                axis_count, 2, f"Eixo '{axis['namePt']}' precisa ter >= 2 métricas"
            )

        for cat in self.catalog["categories"]:
            self.assertGreaterEqual(
                len(cat["publishedMetricIds"]),
                1,
                f"Categoria oficial '{cat['officialNamePt']}' precisa ter ao menos 1 métrica publicada",
            )

        # Categoria #14 (Índices de Leiturabilidade) fecha 5/5 (100%) na Onda 3
        readability_cat = next(
            c for c in self.catalog["categories"] if c["id"] == "indices-leiturabilidade"
        )
        self.assertEqual(len(readability_cat["publishedMetricIds"]), 5)
        self.assertEqual(readability_cat["officialMetricCount"], 5)

        # 6 trilhas guiadas cobrindo integralmente 34/34 métricas
        self.assertEqual(len(self.catalog["tracks"]), 6)
        tracked_ids = {mid for t in self.catalog["tracks"] for mid in t["metricIds"]}
        self.assertEqual(len(tracked_ids), 34)

    def test_all_source_refs_verified_when_vendor_present(self) -> None:
        for entry in self.audit["entries"]:
            if entry["vendorAvailable"]:
                self.assertTrue(
                    entry["verified"],
                    f"Referência de código-fonte não verificada para {entry['id']}",
                )

    def test_relations_point_to_existing_metrics(self) -> None:
        ids = {m["id"] for m in self.catalog["metrics"]}
        for m in self.catalog["metrics"]:
            for rel in m["relations"]:
                self.assertIn(rel["targetMetricId"], ids)

    def test_every_metric_has_two_contrasting_samples_and_official_benchmarks(self) -> None:
        for m in self.catalog["metrics"]:
            samples = m["contrastingExamples"]["samples"]
            self.assertEqual(len(samples), 2, f"{m['id']} deve ter 2 textos contrastantes")
            if m["audit"]["oracleValidation"]["oracleSource"] != "nilcmetrix-palavras-doc":
                self.assertGreaterEqual(
                    len(m["officialBenchmarks"]),
                    3,
                    f"{m['id']} deve citar pelo menos 3 golden benchmarks oficiais",
                )
            self.assertNotEqual(
                samples[0]["oracleScore"],
                samples[1]["oracleScore"],
                f"Textos contrastantes de {m['id']} devem apresentar valores distintos",
            )

    def test_connectives_resource_integrity(self) -> None:
        source = self.connectives["source"]
        entries = self.connectives["entries"]
        self.assertEqual(source["count"], 171)
        self.assertEqual(len(entries), 171)
        self.assertEqual(source["countsByFlag"]["additive_neg"], 10)
        self.assertEqual(source["countsByFlag"]["temporal_pos"], 54)
        self.assertGreaterEqual(source["multiwordCount"], 100)
        for item in entries:
            self.assertTrue(item["text"].strip())
            self.assertEqual(item["tokens"], item["text"].lower().split(" "))
            self.assertIsInstance(item["flags"], list)

        if VENDOR_DUMP_PATH.exists():
            from pipeline.scripts.extract_connectives import extract_connectives_from_dump

            fresh = extract_connectives_from_dump(VENDOR_DUMP_PATH)
            self.assertEqual(entries, fresh)


if __name__ == "__main__":
    unittest.main()
