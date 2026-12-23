# Mitos SBT · voces originales de League of Legends para las cartas.
# v60: frase de selección (al bajar la carta) desde CommunityDragon, en español latino y si no, la original.
# v61: frases de ATAQUE y de MUERTE de cada campeón desde la wiki de LoL (wiki.leagueoflegends.com, en inglés: es lo
#      que la wiki tiene); la lista de archivos está en tools/lol/wiki_vo.json (armada desde la API de la wiki).
# Todo queda en sounds/lol/ en m4a (AAC: suena en iPhone y se guarda para jugar sin internet):
#   <id>.m4a (bajar) · <id>_atk_<n>.m4a (atacar) · <id>_muerte_<n>.m4a (morir)
# sounds/lol/index.json: {"<id>": {"i": 1, "a": 3, "d": 2}} (cuántas hay de cada una).
# La corre la GitHub Action .github/workflows/lol_vo.yml.
import glob, json, os, subprocess, sys, tempfile, time, urllib.request, urllib.error

CD = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) MitosSBT-fan-project/1.0 (github.com/sbtdevbot-ux)"}
OUT = "sounds/lol"


LAST = {"err": ""}


def get(url, tries=4, pause=2):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            LAST["err"] = f"HTTP {e.code}"
            if e.code in (403, 404): return None          # 403 = bloqueo: reintentar no sirve
            time.sleep(pause + i * 2)
        except Exception as e:
            LAST["err"] = type(e).__name__
            time.sleep(pause + i * 2)
    return None


def to_m4a(data, dest, maxs=8):
    with tempfile.NamedTemporaryFile(suffix=".ogg", delete=False) as f:
        f.write(data); tmp = f.name
    try:
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", tmp, "-t", str(maxs), "-ac", "1", "-ar", "44100",
               "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", dest]
        return subprocess.run(cmd).returncode == 0 and os.path.getsize(dest) > 1000
    finally:
        os.remove(tmp)


def have(p): return os.path.exists(p) and os.path.getsize(p) > 1000


def main():
    os.makedirs(OUT, exist_ok=True)
    for old in glob.glob(f"{OUT}/*_die.m4a"): os.remove(old)       # v60 usaba la frase de bloqueo al morir: ya no
    champs = json.loads(get(CD + "default/v1/champion-summary.json"))
    ids = sorted(c["id"] for c in champs if 0 < c.get("id", -1) < 10000)      # los de 60000+ no son campeones
    wiki = json.load(open("tools/lol/wiki_vo.json")) if os.path.exists("tools/lol/wiki_vo.json") else {}
    index, falta, wfail = {}, [], 0
    # prueba rápida: si la wiki no deja bajar desde aquí, no se pierde tiempo reintentando 800 archivos
    wiki_ok = True
    if wiki:
        probe = next(iter(wiki.values()))
        test = (probe.get("a") or probe.get("d") or [None])[0]
        wiki_ok = bool(test and get(test, tries=2))
        print(f"wiki: {'responde' if wiki_ok else 'NO responde (' + LAST['err'] + ')'}", flush=True)
    seguidas = 0
    for n_c, cid in enumerate(ids):
        if n_c % 20 == 0: print(f"… {n_c}/{len(ids)} campeones", flush=True)
        e = {}
        dest = f"{OUT}/{cid}.m4a"
        if not have(dest):
            for lang in ("es_mx", "default"):
                data = get(f"{CD}{lang}/v1/champion-choose-vo/{cid}.ogg")
                if data and len(data) > 2000 and to_m4a(data, dest): break
        if have(dest): e["i"] = 1
        else: falta.append(f"{cid}")
        w = wiki.get(str(cid), {})
        for key, kind in (("a", "atk"), ("d", "muerte")):
            n = 0
            for url in w.get(key, []):
                p = f"{OUT}/{cid}_{kind}_{n + 1}.m4a"
                if not have(p):
                    if not wiki_ok: continue            # v61: los que ya están en el repo (subidos a mano) se cuentan igual
                    data = get(url, tries=2)
                    if not (data and len(data) > 1500 and to_m4a(data, p, 5)):
                        wfail += 1; seguidas += 1
                        if seguidas >= 25: wiki_ok = False; print(f"wiki: 25 fallas seguidas ({LAST['err']}), se deja", flush=True)
                        continue
                    seguidas = 0
                n += 1
            if n: e[key] = n
        if e: index[str(cid)] = e
    with open(f"{OUT}/index.json", "w") as f:
        json.dump(index, f, separators=(",", ":"))
    na = sum(1 for v in index.values() if v.get("a")); nd = sum(1 for v in index.values() if v.get("d"))
    print(f"campeones: {len(ids)} · selección: {sum(1 for v in index.values() if v.get('i'))} · ataque: {na} · muerte: {nd} · fallas wiki: {wfail} · sin selección: {falta[:20]}")
    if sum(1 for v in index.values() if v.get("i")) < len(ids) * 0.8: sys.exit("faltan demasiadas voces de selección")
    if wiki and na < len(wiki) * 0.5: print("AVISO: la wiki no dejó bajar las voces de ataque/muerte (" + LAST["err"] + "); se guardan solo las de selección")


main()
