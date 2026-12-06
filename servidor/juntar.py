# Arma servidor/worker.js = cards.js + engine.js + sala.js (sin require/module para que Cloudflare lo empaquete)
import re, pathlib
base = pathlib.Path(__file__).resolve().parent
app = base.parent / "app-movil" if (base.parent / "app-movil").exists() else base.parent
def clean(t):
    t = t.replace('(typeof require !== "undefined" ? require("./cards.js") : null)', 'null')
    t = t.replace('if (typeof module !== "undefined" && module.exports) module.exports = api;\n  else ', '')
    assert 'require(' not in t and 'module.exports' not in t, "queda require/module"
    return t
out = ["/* Mitos SBT · servidor 1 vs 1 · generado por juntar.py (cards.js + engine.js + sala.js). No editar a mano. */\n"]
for f in ["cards.js", "engine.js"]:
    out.append(clean((app / f).read_text(encoding="utf-8")) + "\n")
out.append((base / "sala.js").read_text(encoding="utf-8"))
(base / "worker.js").write_text("".join(out), encoding="utf-8")
print("worker.js", sum(len(x.encode()) for x in out), "bytes")
