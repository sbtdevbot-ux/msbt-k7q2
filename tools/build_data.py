"""Genera app/data/cards_data.js a partir de los datos del bot (LoL y Cosmere).
El anime se trae en el teléfono desde AniList (API pública)."""
import json, random, sys, unicodedata
from pathlib import Path
src, out = Path(sys.argv[1]), Path(sys.argv[2])

def norm(t):
    t = unicodedata.normalize("NFKD", t.lower()); return "".join(c for c in t if c.isalnum())

champs = {norm(k): v for k, v in json.loads((src/"lol_champions.json").read_text(encoding="utf-8")).items()}
def lol_role(info):
    pos = info.get("positions") or []; melee = info.get("range") == "Melee"
    if "Support" in pos and "Mid" not in pos and "Bot" not in pos:
        return "TANQUE" if melee else "SOPORTE"
    if "Mid" in pos or "Bot" in pos: return "DAÑO"
    return "TANQUE" if melee else "DAÑO"

TIER = {"COMÚN": "comun", "RARO": "raro", "ÉPICO": "epico", "LEGENDARIO": "legendario"}
ROLE = {"DAÑO": "dano", "TANQUE": "tanque", "SOPORTE": "soporte"}
lol = []
for s in json.loads((src/"lol_skins_v2.json").read_text(encoding="utf-8")):
    info = champs.get(norm(s["champ"]), {})
    lol.append([s["id"], s["name"], s["champ"], info.get("region") or "Runaterra",
                TIER[s["tier"]], s["value"], ROLE[lol_role(info)] if info else "dano",
                s["image"].replace("https://ddragon.leagueoflegends.com/cdn/img/champion/splash/", "")])
TV = {"COMÚN": (30, 44), "RARO": (50, 88), "ÉPICO": (110, 240), "LEGENDARIO": (320, 460)}
cos = []
for e in json.loads((src/"cosmere.json").read_text(encoding="utf-8")):
    cid = 5_000_000 + e["n"]; lo, hi = TV[e["tier"]]
    name = f"{e['name']} ({e['version']})" if e.get("version") else e["name"]
    cos.append([cid, name, e["world"], e.get("book") or "", TIER[e["tier"]], random.Random(cid).randint(lo, hi),
                ROLE[e["role"]], e["image"], e.get("artist") or "", bool(e.get("official"))])
data = {"lol_fields": ["id","name","champ","region","tier","value","role","splash"],
        "lol_splash_base": "https://ddragon.leagueoflegends.com/cdn/img/champion/splash/",
        "lol": lol,
        "cosmere_fields": ["id","name","world","book","tier","value","role","image","artist","official"],
        "cosmere": cos}
out.write_text("/* Generado por tools/build_data.py desde los datos del bot. No editar a mano. */\n"
               "(function(r){var d=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) +
               ";if(typeof module!=='undefined'&&module.exports)module.exports=d;else r.SBT_DATA=d;})"
               "(typeof window!=='undefined'?window:globalThis);\n", encoding="utf-8")
print(len(lol), len(cos), out.stat().st_size)
