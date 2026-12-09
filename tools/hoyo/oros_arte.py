# Mitos SBT · pinturas de los oros 164-167: Painterly Spell Icons de J. W. Bjerk (CC-BY 3.0, opengameart.org)
import io, os, sys, zipfile, urllib.request
from PIL import Image
PICK = {164: "leaf-jade-3.png", 165: "fire-arrows-magenta-3.png", 166: "air-burst-air-3.png", 167: "ice-blue-3.png"}
want = {v: k for k, v in PICK.items()}
os.makedirs("art", exist_ok=True)
done = set()
for n in (1, 2, 3, 4):
    url = f"https://opengameart.org/sites/default/files/painterly-spell-icons-{n}.zip"
    data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 mitos-sbt"}), timeout=120).read()
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        for name in z.namelist():
            base = name.split("/")[-1]
            if "MACOSX" in name or base not in want or want[base] in done: continue
            im = Image.open(io.BytesIO(z.read(name))).convert("RGB").resize((256, 256), Image.LANCZOS)
            im.save(f"art/oro_{want[base]}.jpg", quality=90)
            done.add(want[base]); print("ok", want[base], name)
missing = set(PICK) - done
if missing: sys.exit(f"faltan {sorted(missing)}")
