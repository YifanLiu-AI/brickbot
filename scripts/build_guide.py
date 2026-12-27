"""Build or verify the offline water-tool booklet. Python standard library only."""

import argparse
import csv
import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODEL = ROOT / "reference" / "water-tool"
GUIDE = ROOT / "guide"
OUTPUT = ROOT / "examples" / "WaterTool.html"

COLORS = {19: "米色", 71: "浅灰", 72: "深灰"}
COURSES = [
    ("放好底板", "找到 16 × 16 的浅灰板，凸点朝上。四边各留两排给杯壁，中间的 12 × 12 格是杯底。"),
    ("围出第一圈", "先在前后两边各排两块 2 × 8 深灰砖，左右空隙各用两块 2 × 6 补齐。"),
    ("让四角咬合", "换浅灰砖。这回长砖在左右两侧，短砖放前后。检查四个角的接缝是否错开。"),
    ("交替加高", "再用深灰砖，长砖放回前后两侧。让每个角的长砖盖住下层的短砖。"),
    ("搭第四圈", "浅灰长砖放左右，短砖放前后。轻压四边，检查内壁有没有凸出的砖。"),
    ("搭第五圈", "深灰长砖放前后，短砖放左右。杯壁仍是两排凸点宽。"),
    ("准备安装握持耳", "用浅灰砖围第六圈，长砖放左右。确认杯口四边齐平，留出上层的安装位置。"),
    ("夹入两个握持耳", "在前后两边正中各放一块米色 4 × 8 板，向外露两排凸点。用四块短板填两头，两块长板补左右。"),
    ("压住握持耳", "深灰长砖放左右，短砖放前后，均匀压住下层。检查两侧各露出两排米色凸点。"),
]


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(folder, name):
    return json.loads((folder / name).read_text(encoding="utf-8"))


def inventory(folder):
    parts = read(folder, "bom.json")
    with (folder / "bom.csv").open("r", encoding="utf-8", newline="") as stream:
        csv_rows = list(csv.DictReader(stream))
    columns = ("part", "color", "quantity", "name")
    require(
        csv_rows == [{k: str(p[k]) for k in columns} for p in parts],
        "bom.csv and bom.json disagree",
    )
    rows, index = [], {}
    for part in parts:
        number, color, qty = part["part"], part["color"], part["quantity"]
        key = number, color
        require(isinstance(number, str) and re.fullmatch(r"[0-9]+", number), "Invalid part")
        require(type(qty) is int and qty > 0, f"Invalid quantity for {key}")
        require(type(color) is int and color in COLORS, f"Unexpected colour for {key}")
        require(key not in index, f"Duplicate inventory row for {key}")
        match = re.match(r"^(Brick|Plate)\s+(\d+)\s+x\s+(\d+)\b", part["name"])
        require(match, f"Unsupported rectangular part {number}")
        kind, a, b = match.groups()
        short, long = sorted([int(a), int(b)])
        require(0 < short <= long <= 16, f"Unexpected footprint for {number}")
        label = f"{short} × {long} " + ("砖" if kind == "Brick" else "板")
        index[key] = len(rows)
        rows.append(
            dict(
                part=number, color=color, quantity=qty, label=label, tone=COLORS[color],
                width=long, depth=short, height=24 if kind == "Brick" else 8,
            )
        )
    return rows, index


def footprint(instance, row, sku, height, bottom):
    # These six rectangular reference parts use the long axis along local X.
    uid = instance["id"]
    angle = instance["rotation"]
    require(angle in (0, 90, 180, 270), f"{uid}: unexpected rotation")
    w, d = row["width"], row["depth"]
    if angle in (90, 270):
        w, d = d, w
    x, y, z = instance["position"]
    require(-y == height and height - bottom == row["height"], f"{uid}: wrong layer")
    # Coordinates describe grid edges rather than stud centres.
    x, z = x / 20 - w / 2, z / 20 - d / 2
    require(x.is_integer() and z.is_integer(), f"{uid}: off-grid placement")
    return dict(sku=sku, x=int(x), z=int(z), w=w, d=d)


def check_course(number, pieces):
    occupied = set()
    for piece in pieces:
        x, z, w, d = (piece[k] for k in ("x", "z", "w", "d"))
        for i in range(x, x + w):
            for j in range(z, z + d):
                require((i, j) not in occupied, f"Step {number}: overlapping footprints")
                occupied.add((i, j))

    expected = {(x, z) for x in range(-8, 8) for z in range(-8, 8)}
    if number > 1:
        expected -= {(x, z) for x in range(-6, 6) for z in range(-6, 6)}
    if number == 8:
        expected |= {(x, z) for x in range(-4, 4) for z in (-10, -9, 8, 9)}
    require(occupied == expected, f"Step {number}: unexpected outline or cavity")


def capacity_check(cap, rim):
    require(cap["status"] == "pass" and cap["target_ml"] == 500, "Unexpected target")
    width = length = 12 * 8  # 12 exposed stud pitches along both interior axes.
    height = rim * 0.4
    require(cap["interior_mm"] == [width, length, height], "Interior dimensions changed")
    gross = width * length * height / 1000
    displaced = 12 * 12 * math.pi * 2.4**2 * 1.6 / 1000
    depth = (500 + displaced) * 1000 / (width * length)
    expected = dict(
        base_stud_count=144,
        gross_ml=gross,
        base_studs_displacement_ml=displaced,
        conservative_capacity_ml=gross - displaced,
        fill_depth_for_500ml_mm=depth,
    )
    for key, value in expected.items():
        require(math.isclose(cap[key], value, abs_tol=1e-8), f"capacity.json: {key} changed")
    return dict(interior_mm=cap["interior_mm"], target_ml=500, **expected)


def design(folder=MODEL):
    rows, index = inventory(folder)
    assembly = read(folder, "assembly.json")
    order = read(folder, "steps.json")
    report = read(folder, "validation.json")
    require(report["status"] == report["geometry"]["status"] == "pass", "Check geometry")
    require(order["status"] == "pass" and order == report["order"], "Check step order")
    require(assembly["connections"] == report["connections"], "Check connections")
    require(assembly["ground_y"] == 8, "Unexpected base thickness")
    for check in ["load_capacity", "watertightness"]:
        require(report[check]["status"] == "unknown", f"Review physical check: {check}")
    objects = {x["id"]: x for x in assembly["instances"]}
    require(len(objects) == len(assembly["instances"]), "Duplicate assembly ID")
    groups = order["grouped_steps"]
    require(len(groups) == len(COURSES), "Update instructions for new step count")

    counted = Counter()
    layers, steps = {}, []
    bottom = -assembly["ground_y"]
    for n, (group, description) in enumerate(zip(groups, COURSES), start=1):
        items = group["new_parts"]
        require(group["step"] == n and group["count"] == len(items), f"Step {n}: bad count")
        require(group["add"] == [p["id"] for p in items], f"Step {n}: mismatched IDs")
        height = group["height_ldu"]
        pieces = []
        for entry in items:
            uid = entry["id"]
            require(uid in objects and uid not in layers, f"Missing or duplicate piece {uid}")
            instance = objects[uid]
            for field in ["part", "color", "structure"]:
                require(instance[field] == entry[field], f"{uid}: mismatched {field}")
            key = instance["part"], instance["color"]
            require(key in index, f"{uid}: missing inventory row")
            sku = index[key]
            pieces.append(footprint(instance, rows[sku], sku, height, bottom))
            counted[sku] += 1
            layers[uid] = n
        check_course(n, pieces)
        title, note = description
        steps.append(dict(title=title, note=note, height=height, pieces=pieces))
        bottom = height

    require(layers.keys() == objects.keys(), "Unassigned piece")
    require(all(counted[i] == r["quantity"] for i, r in enumerate(rows)), "Wrong BOM totals")
    require(set(layers) == {s["add"] for s in order["steps"]}, "Part order incomplete")
    for entry in order["steps"]:
        for before in entry["depends_on"]:
            require(layers[before] < layers[entry["add"]], "Out-of-order dependency")
    for link in report["connections"]:
        require(layers[link["lower"]] < layers[link["upper"]], "Out-of-order connection")

    capacity = capacity_check(read(folder, "capacity.json"), bottom)
    result = dict(rows=rows, steps=steps, capacity=capacity)
    result["revision"] = hashlib.sha256(encode(result).encode("utf-8")).hexdigest()[:12]
    return result


def encode(data):
    # Keep all data inside the inert JSON script element.
    return json.dumps(
        data, ensure_ascii=False, separators=(",", ":"), sort_keys=True, allow_nan=False
    ).replace("<", r"\u003c")


def render(data):
    html = (GUIDE / "page.html").read_text(encoding="utf-8")
    for token, name in [
        ("BRICK_STYLES", "style.css"),
        ("BRICK_CORE", "core.js"),
        ("BRICK_DRAW", "draw.js"),
        ("BRICK_APP", "app.js"),
    ]:
        marker = f"/* {token} */"
        require(html.count(marker) == 1, f"Expected one {marker}")
        html = html.replace(marker, (GUIDE / name).read_text(encoding="utf-8").strip())
    require(html.count("BRICK_DATA") == 1, "Expected one data slot")
    return html.replace("BRICK_DATA", encode(data))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Verify without changing anything")
    args = parser.parse_args()
    try:
        data = design()
        page = render(data)
        if args.check:
            require(
                OUTPUT.is_file() and OUTPUT.read_text(encoding="utf-8") == page,
                "WaterTool.html is stale. Run python scripts/build_guide.py",
            )
        else:
            OUTPUT.parent.mkdir(parents=True, exist_ok=True)
            OUTPUT.write_bytes(page.encode("utf-8"))
    except (OSError, ValueError, TypeError, KeyError) as exc:
        parser.exit(1, f"Guide check failed: {exc}\n")
    total = sum(row["quantity"] for row in data["rows"])
    volume = data["capacity"]["conservative_capacity_ml"]
    print(f"WaterTool.html OK · {total} pieces · {len(data['steps'])} steps · {volume:.3f} mL")


if __name__ == "__main__":
    main()
