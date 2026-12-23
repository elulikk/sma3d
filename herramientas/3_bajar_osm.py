"""Todo lo de OpenStreetMap que vamos a usar (incluye edificios y árboles para las etapas que vienen)."""
import json, time, requests
from zona import *

o, s, e, n = caja_geo()
Q = f"""[out:json][timeout:60][bbox:{s},{o},{n},{e}];
(way[highway];way[waterway];way[natural];relation[natural];way[landuse];way[leisure];way[building];
relation[building];way[aerialway];way[barrier];node[natural~"tree|peak"];node[place];node[amenity];);
out geom;"""
S = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
     "https://maps.mail.ru/osm/tools/overpass/api/interpreter"]
for i in range(6):
    u = S[i % 3]
    try:
        r = requests.post(u, data={"data": Q}, headers={"User-Agent": "terrain-builder/1.0"}, timeout=70)
        d = r.json()
        if len(d["elements"]) > 500:
            break
        print(u, "pocos datos", len(d["elements"]))
    except Exception as ex:
        print(u, type(ex).__name__, str(ex)[:80], flush=True)
    time.sleep(3 * (i // 3 + 1))
else:
    raise SystemExit("ningún servidor de Overpass respondió")
(CRUDO / "osm.json").write_text(json.dumps(d), encoding="utf-8")
from collections import Counter
c = Counter(k for x in d["elements"] for k in x.get("tags", {}) if k in "highway waterway natural landuse building aerialway place".split())
print("osm", len(d["elements"]), c)
for x in d["elements"]:
    t = x.get("tags", {})
    if t.get("natural") == "water" or t.get("place") or "aerialway" in t:
        print(x["type"], x["id"], t.get("name"), t.get("place") or t.get("water") or t.get("aerialway"), x.get("lat"), x.get("lon"))
