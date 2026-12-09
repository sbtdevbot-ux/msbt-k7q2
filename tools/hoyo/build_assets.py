"""Baja y prepara las imágenes y voces de Genshin Impact y Honkai: Star Rail para Mitos SBT.

Corre en GitHub Actions (.github/workflows/hoyo.yml), que sí tiene internet.
Fuente: Project Amber / Yatta (gi.yatta.moe y sr.yatta.moe), que sirve los recursos de los juegos.
Uso de fans, no comercial, según las pautas de contenido de fans de HoYoverse.

Salida:
  art/gi/<n>.webp, art/hsr/<id>.webp        carta 360x504 (recorte vertical del arte de gacha)
  sounds/gi/<n>.m4a, sounds/gi/<n>_atk.m4a   voz japonesa al bajar (estallido elemental) y al atacar (habilidad)
  sounds/hsr/<id>.m4a                       voz japonesa al bajar ("Primer encuentro")
  tools/hoyo/resultado.json                 qué se logró bajar
"""
import io
import json
import os
import subprocess
import sys
import time
import urllib.request

from PIL import Image

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LISTA = json.load(open(os.path.join(RAIZ, "tools", "hoyo", "lista.json"), encoding="utf-8"))
UA = {"User-Agent": "Mozilla/5.0 (MitosSBT fan project; github.com/sbtdevbot-ux)"}
GI = "https://gi.yatta.moe"
SR = "https://sr.yatta.moe"
W, H = 360, 504


def get(url, tries=3):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            print("  reintento", i + 1, url, e, flush=True)
            time.sleep(2 + i * 3)
    return None


def carta(png_bytes, destino, foco_y=0.38):
    """Recorte vertical 5:7 centrado en el personaje (el arte de gacha es ancho)."""
    im = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    fondo = Image.new("RGBA", im.size, (14, 10, 26, 255))
    fondo.alpha_composite(im)
    im = fondo.convert("RGB")
    w, h = im.size
    ch = h
    cw = int(ch * 5 / 7)
    if cw > w:
        cw = w
        ch = int(cw * 7 / 5)
    x0 = max(0, (w - cw) // 2)
    y0 = max(0, min(h - ch, int(h * foco_y - ch * foco_y)))
    im = im.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, H), Image.LANCZOS)
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    im.save(destino, "WEBP", quality=78, method=6)


def audio(ogg_bytes, destino, maximo=6.0):
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    tmp = destino + ".ogg"
    open(tmp, "wb").write(ogg_bytes)
    cmd = ["ffmpeg", "-v", "error", "-y", "-i", tmp, "-t", str(maximo), "-ac", "1", "-ar", "44100",
           "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "64k", destino]
    ok = subprocess.run(cmd).returncode == 0
    os.remove(tmp)
    return ok


def genshin(res):
    for row in LISTA["gi"]:
        cid, name, icon = row[0], row[1], row[8]
        n = cid - 7000000
        gid = 10000000 + n
        r = res.setdefault(str(cid), {"name": name})
        img = os.path.join(RAIZ, "art", "gi", f"{n}.webp")
        if not os.path.exists(img):
            b = get(f"{GI}/assets/UI/UI_Gacha_AvatarImg_{icon}.png")
            if b:
                carta(b, img, foco_y=0.30)
        r["img"] = os.path.exists(img)
        voz = os.path.join(RAIZ, "sounds", "gi", f"{n}.m4a")
        atk = os.path.join(RAIZ, "sounds", "gi", f"{n}_atk.m4a")
        if not (os.path.exists(voz) and os.path.exists(atk)):
            q = get(f"{GI}/api/v2/jp/avatarFetter/{gid}")
            quotes = []
            if q:
                try:
                    quotes = list(json.loads(q)["data"]["quotes"].values())
                except Exception:  # noqa: BLE001
                    quotes = []
            ids = [str(x.get("audio")) for x in quotes]
            burst = next((i for i in ids if i.startswith("2000")), None)
            skill = next((i for i in ids if i.startswith("1000") and len(i) == 6), None)
            if burst and not os.path.exists(voz):
                b = get(f"{GI}/assets/Audio/JP/{gid}/{burst}.ogg")
                if b:
                    audio(b, voz)
            if skill and not os.path.exists(atk):
                b = get(f"{GI}/assets/Audio/JP/{gid}/{skill}.ogg")
                if b:
                    audio(b, atk, maximo=3.0)
        r["voz"] = os.path.exists(voz)
        r["atk"] = os.path.exists(atk)
        print("gi", n, name, r, flush=True)


def starrail(res):
    for row in LISTA["hsr"]:
        cid, name = row[0], row[1]
        i = cid - 8000000
        r = res.setdefault(str(cid), {"name": name})
        img = os.path.join(RAIZ, "art", "hsr", f"{i}.webp")
        if not os.path.exists(img):
            b = get(f"{SR}/hsr/assets/UI/avatar/large/{i}.png")
            if b:
                carta(b, img, foco_y=0.35)
        r["img"] = os.path.exists(img)
        voz = os.path.join(RAIZ, "sounds", "hsr", f"{i}.m4a")
        if not os.path.exists(voz):
            d = get(f"{SR}/api/v2/jp/avatar/{i}")
            vid = None
            if d:
                try:
                    voces = json.loads(d)["data"]["script"]["voice"]
                    vid = next((v["audio"] for v in voces if v.get("audio")), None)
                except Exception:  # noqa: BLE001
                    vid = None
            if vid:
                b = get(f"{SR}/hsr/assets/Audio/JP/{i}/{vid}.ogg")
                if b:
                    audio(b, voz)
        r["voz"] = os.path.exists(voz)
        print("hsr", i, name, r, flush=True)


if __name__ == "__main__":
    res = {}
    genshin(res)
    starrail(res)
    json.dump(res, open(os.path.join(RAIZ, "tools", "hoyo", "resultado.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    faltan = [v["name"] for v in res.values() if not v.get("img")]
    print("sin imagen:", faltan)
    sys.exit(0)
