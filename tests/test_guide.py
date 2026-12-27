"""Check the booklet independently of the mesh libraries."""

import json
import math
import unittest
from collections import Counter
from html.parser import HTMLParser
from unittest.mock import patch

from scripts import build_guide as guide


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.resources = []
        self.ids = []

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ("href", "src"):
                self.resources.append(value)
            elif key == "id":
                self.ids.append(value)


class GuideTests(unittest.TestCase):
    def test_reproducible_page(self):
        actual = guide.OUTPUT.read_text(encoding="utf-8")
        self.assertEqual(guide.render(guide.design()), actual)
        doc = Page()
        doc.feed(actual)
        self.assertEqual(len(doc.ids), len(set(doc.ids)))
        self.assertEqual(doc.resources, [])
        self.assertIn("design", doc.ids)

    def test_inventory_and_colour_split(self):
        design = guide.design()
        counts = Counter()
        for row in design["rows"]:
            counts[row["color"]] += row["quantity"]
        self.assertEqual(counts, {71: 25, 72: 38, 19: 2})
        self.assertEqual(len(design["rows"]), 8)
        self.assertEqual([len(s["pieces"]) for s in design["steps"]], [1] + [8] * 8)

    def test_grips_extend_two_rows_on_opposite_sides(self):
        data = guide.design()
        row = next(i for i, r in enumerate(data["rows"]) if r["part"] == "3035")
        grips = [p for p in data["steps"][7]["pieces"] if p["sku"] == row]
        self.assertEqual(len(grips), 2)
        self.assertEqual(
            {(p["x"], p["z"], p["w"], p["d"]) for p in grips},
            {(-4, -10, 8, 4), (-4, 6, 8, 4)},
        )

    def test_capacity_from_measured_cavity(self):
        cap = guide.design()["capacity"]
        expected = (96 * 96 * 70.4 - 144 * math.pi * 2.4**2 * 1.6) / 1000
        self.assertAlmostEqual(cap["conservative_capacity_ml"], expected)
        self.assertAlmostEqual(cap["fill_depth_for_500ml_mm"], 54.705862, places=5)

    def corrupt(self, filename, change, expected):
        read = guide.read

        def mutated(folder, name):
            obj = read(folder, name)
            if name == filename:
                change(obj)
            return obj

        with patch.object(guide, "read", mutated), self.assertRaisesRegex(ValueError, expected):
            guide.design()

    def test_mismatched_bom(self):
        self.corrupt("bom.json", lambda rows: rows[0].update(quantity=7), "bom.csv")

    def test_mismatched_colour(self):
        self.corrupt("assembly.json", lambda a: a["instances"][1].update(color=71), "color")

    def test_duplicate_id(self):
        self.corrupt("assembly.json", lambda a: a["instances"][1].update(id="base"), "Duplicate")

    def test_overlap(self):
        def overlap(a):
            a["instances"][1]["position"] = a["instances"][2]["position"]

        self.corrupt("assembly.json", overlap, "overlapping")

    def test_bad_grid(self):
        def move(a):
            a["instances"][1]["position"][0] += 1

        self.corrupt("assembly.json", move, "off-grid")

    def test_changed_order(self):
        self.corrupt("steps.json", lambda o: o["grouped_steps"].reverse(), "step order")

    def test_stale_physical_estimate(self):
        self.corrupt("capacity.json", lambda c: c.update(interior_mm=[96, 96, 80]), "dimensions")
        self.corrupt("capacity.json", lambda c: c.update(conservative_capacity_ml=999), "capacity")

    def test_failed_validation(self):
        self.corrupt("validation.json", lambda c: c.update(status="fail"), "geometry")

    def test_script_boundaries(self):
        encoded = guide.encode({"note": "</script><img src=x>"})
        self.assertNotIn("<", encoded)
        self.assertEqual(json.loads(encoded)["note"], "</script><img src=x>")


if __name__ == "__main__":
    unittest.main()
