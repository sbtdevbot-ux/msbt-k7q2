# Mitos SBT · voces originales de League of Legends para las cartas (v60).
# Baja de CommunityDragon, por campeón, la frase de selección (al bajar la carta) y la de bloqueo/baneo (al caer),
# en español latino y, si no está, la original; las deja en sounds/lol/<id>.m4a y sounds/lol/<id>_die.m4a (AAC, sirve en iPhone
# y queda guardada para jugar sin internet). sounds/lol/index.json dice qué hay: {"<id>": "id"} (i = bajar, d = caer).
# La corre la GitHub Action .github/workflows/lol_vo.yml; no hace falta correrla en el PC.
import json, os, subprocess, sys, tempfile, time, urllib.request

BASE = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/"
UA = {"User-Agent": "Mozilla/5.0 (MitosSBT fan project; github.com/sbtdevbot-ux)"}
OUT = "sounds/lol"
KINDS = {"": "champion-choose-vo", "_die": "champion-ban-vo"}


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            time.sleep(2 + i * 3)
        except Exception:
            time.sleep(2 + i * 3)
    return None


def to_m4a(data, dest):
    with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as f:
        f.write(data); tmp = f.name
    try:
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", tmp, "-t", "8", "-ac", "1", "-ar", "44100",
               "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", dest]
        return subprocess.run(cmd).returncode == 0 and os.path.getsize(dest) > 1000
    finally:
        os.remove(tmp)


def main():
    os.makedirs(OUT, exist_ok=True)
    champs = json.loads(get(BASE + "default/v1/champion-summary.json"))
    ids = sorted(c["id"] for c in champs if 0 < c.get("id", -1) < 10000)      # los de 60000+ no son campeones (modos especiales)
    index, falta = {}, []
    for cid in ids:
        got = ""
        for suf, folder in KINDS.items():
            dest = f"{OUT}/{cid}{suf}.m4a"
            ok = os.path.exists(dest) and os.path.getsize(dest) > 1000
            if not ok:
                for lang in ("es_mx", "default"):
                    data = get(f"{BASE}{lang}/v1/{folder}/{cid}.ogg")
                    if data and len(data) > 2000 and to_m4a(data, dest):
                        ok = True; break
            if ok: got += "i" if suf == "" else "d"
            else: falta.append(f"{cid}{suf}")
        if got: index[str(cid)] = got
    with open(f"{OUT}/index.json", "w") as f:
        json.dump(index, f, separators=(",", ":"))
    print(f"campeones: {len(ids)} · con voz: {len(index)} · faltan: {len(falta)} {falta[:20]}")
    if len(index) < len(ids) * 0.8: sys.exit("faltan demasiadas voces")


main()
