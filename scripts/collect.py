"""Re-create a pinned release. Network access is optional with --cache."""
from pathlib import Path
import argparse
import hashlib
import json
import csv
import io
import re
from collections import defaultdict
import urllib.request

ROOT = Path(__file__).resolve().parents[1]


def read_source(item, cache):
    if cache:
        content = (cache / item['file']).read_bytes()
    else:
        with urllib.request.urlopen(item['url'], timeout=90) as response:
            content = response.read(50_000_000)
    if hashlib.sha256(content).hexdigest() != item['sha256']:
        raise ValueError(f"Changed source. Review the edition and checksum for {item['url']}")
    return content



def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    manifest = json.loads((ROOT / "sources.json").read_text())
    sources = manifest["sources"]
    if not sources or len({s["file"] for s in sources}) != len(sources):
        raise ValueError("Supply distinct releases")
    data, parts = prepare(sources, args.cache)
    data["edition"] = manifest["edition"]
    for name, part in parts.items():
        dump(args.output.parent / name, part)
    dump(args.output, data)


def requests(raw, item):
    from datetime import date
    data = csv.reader(io.StringIO(raw.decode("utf-8-sig"), newline=""), strict=True)
    columns = next(data)
    keys = ["Incentive Request Date", "Recipient Province/Territory", "Purchase or Lease",
            "Vehicle Make and Model", "Battery, Plug in Hybrid, or Fuel Cell EV",
            "Eligible Incentive Amount (dollars)"]
    if any(columns.count(key) != 1 for key in keys):
        raise ValueError("Review changed EVAP fields")
    indices = [columns.index(k) for k in keys]
    groups = defaultdict(list)
    first = last = None
    for number, row in enumerate(data, 2):
        if len(row) != len(columns):
            raise ValueError(f"Check record {number}")
        day, region, kind, model, power, amount = [row[i].strip() for i in indices]
        if (not region or not model or kind not in ("Purchase", "Lease")
                or power not in ("BEV", "PHEV", "FCEV")
                or not re.fullmatch(r"\$(?:[0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)", amount)):
            raise ValueError(f"Check request {number}")
        day = date.fromisoformat(day).isoformat()
        first, last = min(first or day, day), max(last or day, day)
        value = int(amount[1:].replace(",", ""))
        groups[region, kind, model, power, day[:7], value].append(number)
    if (sum(map(len, groups.values())), first, last) != (item["count"], item["start"], item["end"]):
        raise ValueError("Reconcile dates and request count")
    return [[*key, lines] for key, lines in groups.items()]


def prepare(items, cache):
    if len(items) != 1:
        raise ValueError("A cumulative EVAP edition replaces the earlier file")
    source = items[0]
    rows = requests(read_source(source, cache), source)
    return dict(rows=rows, count=source["count"], source=source), {}


if __name__ == "__main__":
    main()
