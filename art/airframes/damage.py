"""Regenerate component boundaries after changing Blender airframe profiles."""
import json
from pathlib import Path
from profiles import jets, vintage

root = Path(__file__).resolve().parents[2]
out = root / "app/flight"
frames = json.loads((out / "airframes.json").read_text())
zones = {}
for spec in json.loads((Path(__file__).parent / "fleet.json").read_text()):
    name = spec["name"]
    length = spec["length"]
    if name in jets:
        nose, _, _, w, duct, _, offset, radius = jets[name][:8]
        height = w * (.8 if "stealth" in spec["layout"] else 1.06)
        y = -height * (.46 if duct == "tunnel" else .26)
        engines = [[x, y, length * .255, radius * 1.36, length * .27]
                   for x in ([-offset, offset] if offset else [0])]
        nose_end = length * (nose / 100 - .5)
    else:
        w = vintage[name][0]
        engines = [[x, y, z + .22, motor[2] * 1.08, 1.02]
                   for (x, y, z), motor in zip(frames[name]["engines"], spec["plan"]["motors"])]
        nose_end = -.34 * length
    zones[name] = dict(nose=round(nose_end, 3), body=w*1.35,
                       engines=[[round(a, 3) for a in e] for e in engines])
(out / "zones.json").write_text(json.dumps(zones, ensure_ascii=False, indent=2)+"\n")
