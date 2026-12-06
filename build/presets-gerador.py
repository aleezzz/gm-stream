# Gera as imagens prontas dos alertas do GM (src/overlay/presets/*.svg).
# Estilo: objeto de "recompensa de jogo" com volume: luz vindo de cima à esquerda, metal com várias paradas
# de gradiente, brilho especular, sombra suave embaixo e um reflexo que passa pelo objeto de tempos em tempos.
# Tudo desenhado aqui (sem arte de terceiros). Rodar: python3 build/presets-gerador.py
import math, random, os

OUT = os.path.join(os.path.dirname(__file__), '..', 'src', 'overlay', 'presets')
random.seed(7)

def f(v):
    return ('%.1f' % v).rstrip('0').rstrip('.')

def pts(p):
    return ' '.join(f'{f(x)},{f(y)}' for x, y in p)

# ---------- peças comuns ----------
GOLD = '''<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7c7"/><stop offset=".28" stop-color="#ffd84a"/><stop offset=".6" stop-color="#f0a417"/><stop offset="1" stop-color="#9a5704"/></linearGradient>
<linearGradient id="goldV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8620a"/><stop offset=".18" stop-color="#ffd23f"/><stop offset=".34" stop-color="#fff6c2"/><stop offset=".55" stop-color="#f6b524"/><stop offset=".85" stop-color="#c47a08"/><stop offset="1" stop-color="#7d4502"/></linearGradient>
<linearGradient id="goldEdge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe98a"/><stop offset="1" stop-color="#7a4300"/></linearGradient>'''
SHADOW = '<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter><filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>'
SHINE_G = '<linearGradient id="shineG" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
BASE_CSS = ('.shine{animation:shine 3.6s ease-in-out infinite}@keyframes shine{0%,55%{transform:translateX(-260px) skewX(-20deg)}85%,100%{transform:translateX(330px) skewX(-20deg)}}'
            '.sp{animation:tw 1.8s ease-in-out infinite;opacity:0;transform-box:fill-box;transform-origin:center}@keyframes tw{0%,100%{opacity:0;transform:scale(.2) rotate(0)}50%{opacity:1;transform:scale(1) rotate(45deg)}}')

def sparkle(x, y, r, delay, color='#fff8d6'):
    d = f'M{f(x)} {f(y-r)}Q{f(x)} {f(y)} {f(x+r)} {f(y)}Q{f(x)} {f(y)} {f(x)} {f(y+r)}Q{f(x)} {f(y)} {f(x-r)} {f(y)}Q{f(x)} {f(y)} {f(x)} {f(y-r)}Z'
    return f'<path class="sp" style="animation-delay:{delay:.2f}s" fill="{color}" d="{d}"/>'

def sparkles(n, box, rr=(7, 14), color='#fff8d6', avoid=None):
    out = []
    x0, y0, x1, y1 = box
    while len(out) < n:
        x, y = random.uniform(x0, x1), random.uniform(y0, y1)
        if avoid and avoid(x, y):
            continue
        out.append(sparkle(x, y, random.uniform(*rr), random.uniform(0, 1.8), color))
    return ''.join(out)

def ground(cx=200, cy=360, rx=110, ry=14, op=.45):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="#000" opacity="{op}" filter="url(#sh)"/>'

def halo(cx, cy, r, color, op=.55):
    return (f'<radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{color}" stop-opacity="{op}"/>'
            f'<stop offset="1" stop-color="{color}" stop-opacity="0"/></radialGradient>'), f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#halo)"/>'

def shine(clip_id):
    return f'<g clip-path="url(#{clip_id})"><rect class="shine" x="-60" y="0" width="70" height="400" fill="url(#shineG)" opacity=".9"/></g>'

def svg(name, css, defs, body):
    s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">'
         f'<style>{BASE_CSS}{css}</style><defs>{SHADOW}{SHINE_G}{defs}</defs>{body}</svg>')
    open(os.path.join(OUT, name + '.svg'), 'w').write(s)
    print(name, len(s))

def star_pts(cx, cy, R, r, n=5, rot=-90):
    p = []
    for i in range(n * 2):
        a = math.radians(rot + i * 180 / n)
        rad = R if i % 2 == 0 else r
        p.append((cx + rad * math.cos(a), cy + rad * math.sin(a)))
    return p

def faceted_star(cx, cy, R, r, light, dark, edge, n=5):
    # estrela com relevo: cada ponta tem uma face clara e uma escura (luz de cima à esquerda)
    p = star_pts(cx, cy, R, r, n)
    out = []
    for i in range(n * 2):
        a, b = p[i], p[(i + 1) % (n * 2)]
        mx, my = (a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy
        lit = (-mx * .7 - my * .7) > 0
        out.append(f'<polygon points="{pts([(cx, cy), a, b])}" fill="{light if lit else dark}"/>')
    out.append(f'<polygon points="{pts(p)}" fill="none" stroke="{edge}" stroke-width="5" stroke-linejoin="round"/>')
    return ''.join(out), p

# ---------- coração ----------
def coracao():
    hd, hb = halo(200, 190, 175, '#ff4f8b', .5)
    H = 'M200 330C200 330 70 250 70 160C70 112 106 82 146 82C172 82 190 96 200 116C210 96 228 82 254 82C294 82 330 112 330 160C330 250 200 330 200 330Z'
    defs = hd + f'''<radialGradient id="hg" cx=".34" cy=".3" r=".8"><stop offset="0" stop-color="#ffc2d6"/><stop offset=".25" stop-color="#ff5c8e"/><stop offset=".7" stop-color="#e0124f"/><stop offset="1" stop-color="#7a0028"/></radialGradient>
<linearGradient id="hl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<clipPath id="hc"><path d="{H}"/></clipPath>'''
    minis = ''
    for i, (x, s, d) in enumerate([(92, .16, 0), (318, .13, 1.1), (130, .1, 2.0), (285, .12, .6)]):
        minis += f'<g class="mini" style="animation-delay:{d}s"><path transform="translate({x} 300) scale({s}) translate(-200 -200)" d="{H}" fill="#ff7aa6" opacity=".85"/></g>'
    css = ('.hb{transform-origin:200px 210px;animation:beat 1.4s ease-in-out infinite}@keyframes beat{0%,40%,100%{transform:scale(1)}12%{transform:scale(1.09)}24%{transform:scale(1.02)}32%{transform:scale(1.07)}}'
           '.mini{animation:up 2.8s ease-in infinite;opacity:0}@keyframes up{0%{opacity:0;transform:translateY(0)}20%{opacity:1}100%{opacity:0;transform:translateY(-240px)}}')
    body = (hb + ground(200, 352, 90, 12) + minis +
            f'<g class="hb"><path d="{H}" fill="#5e001f" transform="translate(0 7)"/><path d="{H}" fill="url(#hg)"/>'
            f'<path d="{H}" fill="none" stroke="#ffd0de" stroke-opacity=".55" stroke-width="4"/>'
            '<path d="M104 150C104 122 124 104 148 104C164 104 176 112 182 124C164 118 140 124 128 146C120 162 120 178 124 190C112 180 104 166 104 150Z" fill="url(#hl)" opacity=".9"/>'
            '<ellipse cx="270" cy="128" rx="14" ry="8" fill="#fff" opacity=".7" transform="rotate(30 270 128)"/>'
            '<path d="M200 312C230 292 290 246 310 190" fill="none" stroke="#ff9cbc" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>'
            f'{shine("hc")}</g>' + sparkles(6, (60, 60, 340, 320), avoid=lambda x, y: 90 < x < 310 and 90 < y < 300))
    svg('coracao', css, defs, body)

# ---------- estrela ----------
def estrela():
    hd, hb = halo(200, 195, 180, '#ffd23f', .55)
    facets, p = faceted_star(200, 195, 128, 56, '#ffe56b', '#e59a0c', '#fff3b0')
    rays = ''.join(f'<rect x="196" y="18" width="8" height="40" rx="4" fill="#ffe27a" opacity=".55" transform="rotate({i*30} 200 195)"/>' for i in range(12))
    defs = hd + GOLD + f'<clipPath id="sc"><polygon points="{pts(p)}"/></clipPath>'
    css = ('.st{transform-origin:200px 195px;animation:sw 2.6s ease-in-out infinite}@keyframes sw{0%,100%{transform:rotate(-6deg) scale(1)}50%{transform:rotate(6deg) scale(1.06)}}'
           '.rays{transform-origin:200px 195px;animation:spin 14s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}')
    body = (hb + f'<g class="rays">{rays}</g>' + ground(200, 360, 85, 11) +
            f'<g class="st"><polygon points="{pts(p)}" fill="#8a4c00" transform="translate(0 8)"/>{facets}'
            '<ellipse cx="160" cy="150" rx="20" ry="9" fill="#fff" opacity=".6" transform="rotate(-35 160 150)"/>'
            f'{shine("sc")}</g>' + sparkles(8, (40, 40, 360, 350), avoid=lambda x, y: math.hypot(x - 200, y - 195) < 140))
    svg('estrela', css, defs, body)

# ---------- coroa ----------
def gem(cx, cy, r, c1, c2, c3, gid):
    d = (f'<radialGradient id="{gid}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="{c1}"/><stop offset=".45" stop-color="{c2}"/><stop offset="1" stop-color="{c3}"/></radialGradient>')
    b = (f'<circle cx="{cx}" cy="{cy}" r="{r+4}" fill="url(#goldEdge)"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{gid})"/>'
         f'<polygon points="{pts([(cx, cy-r*.62), (cx+r*.6, cy), (cx, cy+r*.62), (cx-r*.6, cy)])}" fill="#fff" opacity=".18"/>'
         f'<ellipse cx="{f(cx-r*.35)}" cy="{f(cy-r*.4)}" rx="{f(r*.32)}" ry="{f(r*.18)}" fill="#fff" opacity=".85" transform="rotate(-30 {f(cx-r*.35)} {f(cy-r*.4)})"/>')
    return d, b

def coroa():
    hd, hb = halo(200, 200, 175, '#ffc93c', .5)
    body_pts = [(92, 262), (78, 128), (142, 190), (200, 96), (258, 190), (322, 128), (308, 262)]
    gd = ''
    gems = ''
    for (x, y, r, a, b, c, i) in [(200, 232, 19, '#ffd1dc', '#ff2d55', '#7a0016', 'g1'), (140, 236, 13, '#c9f1ff', '#2f8cff', '#0a2a7a', 'g2'), (260, 236, 13, '#c9ffe0', '#19c46b', '#035c2c', 'g3')]:
        d1, b1 = gem(x, y, r, a, b, c, i); gd += d1; gems += b1
    pearls = ''
    for (x, y) in [(78, 124), (200, 90), (322, 124)]:
        pearls += f'<circle cx="{x}" cy="{y}" r="15" fill="url(#pearl)"/><ellipse cx="{x-5}" cy="{y-6}" rx="5" ry="3" fill="#fff"/>'
    defs = hd + GOLD + gd + '<radialGradient id="pearl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#f1e6ff"/><stop offset="1" stop-color="#a593c9"/></radialGradient>' \
        + f'<clipPath id="cc"><polygon points="{pts(body_pts)}"/><rect x="84" y="250" width="232" height="52" rx="10"/></clipPath>'
    facets = (f'<polygon points="{pts(body_pts)}" fill="url(#gold)"/>'
              f'<polygon points="{pts([(78,128),(142,190),(118,262),(92,262)])}" fill="#fff3a6" opacity=".35"/>'
              f'<polygon points="{pts([(200,96),(258,190),(236,262),(200,262)])}" fill="#7a4300" opacity=".22"/>'
              f'<polygon points="{pts([(322,128),(308,262),(282,262),(258,190)])}" fill="#7a4300" opacity=".3"/>'
              f'<polygon points="{pts(body_pts)}" fill="none" stroke="#fff0a8" stroke-width="4" stroke-linejoin="round"/>')
    band = ('<rect x="84" y="250" width="232" height="52" rx="10" fill="url(#goldV)"/>'
            '<rect x="84" y="250" width="232" height="10" rx="5" fill="#fff6c8" opacity=".55"/>'
            '<rect x="84" y="290" width="232" height="12" rx="6" fill="#7d4502" opacity=".45"/>')
    css = '.cr{transform-origin:200px 290px;animation:tl 3s ease-in-out infinite}@keyframes tl{0%,100%{transform:rotate(-4deg) translateY(0)}50%{transform:rotate(4deg) translateY(-8px)}}'
    body = (hb + ground(200, 352, 120, 13) +
            f'<g class="cr"><g transform="translate(0 8)" opacity=".55"><polygon points="{pts(body_pts)}" fill="#5a3000"/><rect x="84" y="250" width="232" height="52" rx="10" fill="#5a3000"/></g>'
            f'{facets}{band}{gems}{pearls}{shine("cc")}</g>' + sparkles(7, (40, 40, 360, 340), avoid=lambda x, y: 70 < x < 330 and 80 < y < 310))
    svg('coroa', css, defs, body)

# ---------- presente ----------
def presente():
    hd, hb = halo(200, 210, 170, '#a46bff', .5)
    defs = hd + '''<linearGradient id="bxF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9d6bff"/><stop offset="1" stop-color="#5a26c9"/></linearGradient>
<linearGradient id="bxS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b38d8"/><stop offset="1" stop-color="#3a1590"/></linearGradient>
<linearGradient id="lidF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3a2ff"/><stop offset="1" stop-color="#7b47ec"/></linearGradient>
<linearGradient id="rib" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d48a00"/><stop offset=".35" stop-color="#ffe680"/><stop offset=".65" stop-color="#ffc21a"/><stop offset="1" stop-color="#b56f00"/></linearGradient>
<radialGradient id="bow" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#fff1a6"/><stop offset=".5" stop-color="#ffc21a"/><stop offset="1" stop-color="#b56f00"/></radialGradient>
<linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe680" stop-opacity=".8"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></linearGradient><clipPath id="pc"><path d="M100 196H272V340H100Z M272 196L318 172V312L272 340Z"/></clipPath>'''
    box = ('<path d="M100 196H272V340H100Z" fill="url(#bxF)"/>'
           '<path d="M272 196L318 172V312L272 340Z" fill="url(#bxS)"/>'
           '<path d="M100 196H272V206H100Z" fill="#2a0c70" opacity=".35"/>'
           '<rect x="170" y="196" width="34" height="144" fill="url(#rib)"/>'
           '<path d="M287 188L303 180V320L287 330Z" fill="#c98200"/>'
           '<path d="M104 200V336" stroke="#c7a8ff" stroke-width="4" opacity=".5"/>')
    lid = ('<g class="lid"><path d="M88 160H284V202H88Z" fill="url(#lidF)"/>'
           '<path d="M284 160L330 138V178L284 202Z" fill="#6a36d6"/>'
           '<path d="M88 160L134 138H330L284 160Z" fill="#d7c2ff"/>'
           '<rect x="168" y="160" width="38" height="42" fill="url(#rib)"/>'
           '<path d="M168 160L214 138H252L206 160Z" fill="#ffe27a"/>'
           '<path d="M284 172L330 150V160L284 182Z" fill="#c98200" opacity=".9"/>'
           '<path d="M210 150C170 92 120 104 132 136C140 158 180 156 210 150Z" fill="url(#bow)" stroke="#a86400" stroke-width="3"/>'
           '<path d="M210 150C250 92 304 104 290 138C282 158 242 156 210 150Z" fill="url(#bow)" stroke="#a86400" stroke-width="3"/>'
           '<path d="M150 124C160 114 176 116 188 130" fill="none" stroke="#fff6c8" stroke-width="5" stroke-linecap="round" opacity=".8"/>'
           '<ellipse cx="210" cy="150" rx="17" ry="13" fill="url(#bow)" stroke="#a86400" stroke-width="3"/>'
           '<ellipse cx="205" cy="145" rx="6" ry="4" fill="#fff" opacity=".8"/></g>')
    css = ('.lid{animation:hop 2.4s cubic-bezier(.3,1.6,.5,1) infinite}@keyframes hop{0%,55%,100%{transform:translateY(0) rotate(0)}68%{transform:translateY(-34px) rotate(-5deg)}80%{transform:translateY(0) rotate(0)}}'
           '.gl{animation:gl 2.4s ease-out infinite;opacity:0;transform-origin:205px 190px}@keyframes gl{0%,58%{opacity:0;transform:scaleY(.2)}70%{opacity:.9;transform:scaleY(1)}90%,100%{opacity:0;transform:scaleY(1.2)}}'
           '.bx{transform-origin:200px 340px;animation:sq 2.4s ease-in-out infinite}@keyframes sq{0%,52%,100%{transform:scale(1)}60%{transform:scale(1.04,.95)}72%{transform:scale(.98,1.03)}}')
    body = (hb + ground(210, 352, 125, 13) + '<path class="gl" d="M160 190L118 30H302L252 190Z" fill="url(#beam)" filter="url(#soft)"/>'
            f'<g class="bx">{box}{shine("pc")}</g>{lid}' + sparkles(7, (40, 40, 360, 330), avoid=lambda x, y: 80 < x < 335 and 90 < y < 345))
    svg('presente', css, defs, body)

# ---------- diamante ----------
def diamante():
    hd, hb = halo(200, 190, 170, '#5ad7ff', .5)
    top = [(110, 150), (150, 100), (250, 100), (290, 150)]
    tip = (200, 330)
    defs = hd + f'<clipPath id="dc"><polygon points="{pts(top + [tip])}"/></clipPath>'
    cols = ['#e8fbff', '#9fe9ff', '#5cc8ff', '#c7f3ff', '#3aa6f0', '#8ad9ff', '#e3f8ff', '#2b84d6']
    crown = [((110, 150), (150, 100), (165, 150)), ((150, 100), (200, 100), (165, 150)), ((200, 100), (165, 150), (235, 150)),
             ((200, 100), (250, 100), (235, 150)), ((250, 100), (290, 150), (235, 150))]
    pav = [((110, 150), (165, 150), tip), ((165, 150), (200, 150), tip), ((200, 150), (235, 150), tip), ((235, 150), (290, 150), tip)]
    fac = ''
    for i, tri in enumerate(crown + pav):
        fac += f'<polygon class="fc" style="animation-delay:{i*0.22:.2f}s" points="{pts(tri)}" fill="{cols[i % len(cols)]}"/>'
    css = ('.dm{transform-origin:200px 210px;animation:fl 3s ease-in-out infinite}@keyframes fl{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}'
           '.fc{animation:fc 2.6s ease-in-out infinite}@keyframes fc{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}'
           '.ray{transform-origin:200px 190px;animation:spin 18s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}')
    rays = ''.join(f'<polygon points="200,190 {f(200+200*math.cos(math.radians(a-4)))},{f(190+200*math.sin(math.radians(a-4)))} {f(200+200*math.cos(math.radians(a+4)))},{f(190+200*math.sin(math.radians(a+4)))}" fill="#bff1ff" opacity=".07"/>' for a in range(0, 360, 45))
    body = (hb + ground(200, 360, 70, 10) +
            f'<g class="dm"><polygon points="{pts(top + [tip])}" fill="#0f4f8f" transform="translate(0 8)" opacity=".6"/>{fac}'
            f'<polygon points="{pts(top + [tip])}" fill="none" stroke="#eafcff" stroke-width="4" stroke-linejoin="round"/>'
            '<path d="M110 150H290" stroke="#eafcff" stroke-width="3" opacity=".8"/>'
            '<polygon points="150,108 172,108 152,140" fill="#fff" opacity=".8"/>'
            f'{shine("dc")}</g>' + sparkles(9, (40, 40, 360, 350), color='#e6fbff', avoid=lambda x, y: 100 < x < 300 and 90 < y < 335))
    svg('diamante', css, defs, body)

# ---------- foguete ----------
def foguete():
    defs = '''<linearGradient id="hull" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8b93a7"/><stop offset=".25" stop-color="#ffffff"/><stop offset=".55" stop-color="#e3e8f2"/><stop offset="1" stop-color="#7b8398"/></linearGradient>
<linearGradient id="red" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8f0f1f"/><stop offset=".35" stop-color="#ff5a5f"/><stop offset="1" stop-color="#a3142a"/></linearGradient>
<radialGradient id="glass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#d9fbff"/><stop offset=".5" stop-color="#3cc4ff"/><stop offset="1" stop-color="#08386e"/></radialGradient>
<linearGradient id="fl1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".35" stop-color="#ffd23f"/><stop offset=".75" stop-color="#ff6a00"/><stop offset="1" stop-color="#ff2d00" stop-opacity="0"/></linearGradient>
<clipPath id="rc"><path d="M200 40C238 72 252 130 252 190V262H148V190C148 130 162 72 200 40Z"/></clipPath>'''
    smoke = ''.join(f'<circle class="pf" style="animation-delay:{d}s" cx="{x}" cy="335" r="{r}" fill="#eef1f8"/>' for x, r, d in [(170, 20, 0), (230, 24, .4), (200, 28, .8), (150, 16, 1.2), (250, 18, 1.5)])
    css = ('.rk{animation:sh .18s linear infinite alternate}@keyframes sh{from{transform:translate(-1px,0)}to{transform:translate(1px,-1px)}}'
           '.fl{transform-origin:200px 262px;animation:fl .22s ease-in-out infinite alternate}@keyframes fl{from{transform:scaleY(.85) scaleX(.95)}to{transform:scaleY(1.15) scaleX(1.05)}}'
           '.pf{opacity:0;transform-box:fill-box;transform-origin:center;animation:pf 1.8s ease-out infinite}@keyframes pf{0%{opacity:.45;transform:translateY(0) scale(.4)}100%{opacity:0;transform:translateY(50px) scale(1.6)}}'
           '.line{animation:ln .7s linear infinite}@keyframes ln{from{transform:translateY(-60px)}to{transform:translateY(420px)}}')
    lines = ''.join(f'<rect class="line" style="animation-delay:{random.uniform(0,.7):.2f}s" x="{x}" y="0" width="3" height="{random.randint(30,70)}" rx="1.5" fill="#fff" opacity=".35"/>' for x in [60, 95, 120, 290, 315, 345, 75, 330])
    body = (lines + smoke +
            '<g class="fl"><path d="M162 258C162 300 200 360 200 360C200 360 238 300 238 258Z" fill="url(#fl1)"/><path d="M180 258C180 290 200 325 200 325C200 325 220 290 220 258Z" fill="#fffbe0"/></g>'
            '<g class="rk">'
            '<path d="M148 200L104 262L112 284L148 262Z" fill="url(#red)"/><path d="M252 200L296 262L288 284L252 262Z" fill="url(#red)"/>'
            '<path d="M200 40C238 72 252 130 252 190V262H148V190C148 130 162 72 200 40Z" fill="url(#hull)"/>'
            '<path d="M200 40C222 58 236 84 244 112H156C164 84 178 58 200 40Z" fill="url(#red)"/>'
            '<rect x="148" y="250" width="104" height="16" rx="3" fill="#555c70"/>'
            '<path d="M190 200V262H210V200Z" fill="url(#red)"/>'
            '<circle cx="200" cy="160" r="27" fill="#5a6278"/><circle cx="200" cy="160" r="21" fill="url(#glass)"/>'
            '<ellipse cx="192" cy="152" rx="8" ry="5" fill="#fff" opacity=".85" transform="rotate(-30 192 152)"/>'
            '<path d="M166 120C164 150 164 190 166 240" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>'
            f'{shine("rc")}</g>')
    svg('foguete', css, defs, body)

# ---------- moedas ----------
def coin(gid_face='coinF'):
    return ('<g><ellipse cx="0" cy="4" rx="30" ry="30" fill="#8a4b00"/><circle r="30" fill="url(#coinF)"/>'
            '<circle r="23" fill="none" stroke="#a65f00" stroke-width="3" opacity=".6"/>'
            f'<polygon points="{pts(star_pts(0, 1, 15, 6.5))}" fill="#c27800"/><polygon points="{pts(star_pts(-1, -1, 15, 6.5))}" fill="#ffe680"/>'
            '<ellipse cx="-11" cy="-13" rx="9" ry="5" fill="#fff" opacity=".7" transform="rotate(-35 -11 -13)"/></g>')

def moedas():
    defs = '<radialGradient id="coinF" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6c2"/><stop offset=".4" stop-color="#ffd23f"/><stop offset=".85" stop-color="#e09400"/><stop offset="1" stop-color="#9a5704"/></radialGradient>'
    css = ('.fall{animation:fall linear infinite}@keyframes fall{from{transform:translateY(-80px)}to{transform:translateY(470px)}}'
           '.spin{animation:spinc .9s linear infinite}@keyframes spinc{0%{transform:scaleX(1)}25%{transform:scaleX(.08)}50%{transform:scaleX(-1)}75%{transform:scaleX(.08)}100%{transform:scaleX(1)}}')
    body = ''
    for i in range(14):
        x = 30 + (i * 27.5) % 340
        s = random.uniform(.55, 1.05)
        dur = random.uniform(2.2, 3.6)
        delay = -random.uniform(0, dur)
        sd = random.uniform(.6, 1.2)
        body += (f'<g class="fall" style="animation-duration:{dur:.2f}s;animation-delay:{delay:.2f}s"><g transform="translate({f(x)} 0) scale({s:.2f})">'
                 f'<g class="spin" style="animation-duration:{sd:.2f}s;animation-delay:{-random.uniform(0,sd):.2f}s">{coin()}</g></g></g>')
    body += sparkles(8, (20, 20, 380, 380))
    svg('moedas', css, defs, body)

# ---------- confete ----------
def confete():
    pal = ['#ff4d6d', '#ffd23f', '#3ddc97', '#4cc9f0', '#b388ff', '#ff9f1c', '#ffffff']
    css = ('.cf{animation:cf linear infinite}@keyframes cf{from{transform:translate(0,-40px)}to{transform:translate(var(--dx),440px)}}'
           '.flip{animation:flip .8s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}@keyframes flip{from{transform:rotate(0) scaleY(1)}to{transform:rotate(200deg) scaleY(-1)}}'
           '.wave{animation:wv 1.2s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}@keyframes wv{from{transform:rotate(-25deg)}to{transform:rotate(25deg)}}')
    body = ''
    for i in range(46):
        x = random.uniform(0, 400)
        c = random.choice(pal)
        dur = random.uniform(2.4, 4.4)
        delay = -random.uniform(0, dur)
        dx = random.uniform(-60, 60)
        kind = random.random()
        if kind < .55:
            w, h = random.uniform(10, 16), random.uniform(5, 8)
            shape = f'<rect class="flip" style="animation-duration:{random.uniform(.4,.9):.2f}s" x="{f(x)}" y="0" width="{f(w)}" height="{f(h)}" rx="1.5" fill="{c}"/>'
        elif kind < .8:
            shape = f'<path class="wave" d="M{f(x)} 0q6 8 0 16t0 16t0 16" fill="none" stroke="{c}" stroke-width="4" stroke-linecap="round"/>'
        else:
            shape = f'<circle class="flip" cx="{f(x)}" cy="0" r="{f(random.uniform(4,6))}" fill="{c}"/>'
        body += f'<g class="cf" style="--dx:{f(dx)}px;animation-duration:{dur:.2f}s;animation-delay:{delay:.2f}s">{shape}</g>'
    svg('confete', css, '', body)

# ---------- raio ----------
def raio():
    hd, hb = halo(200, 200, 185, '#ffe14d', .55)
    B = [(232, 34), (110, 220), (188, 220), (160, 366), (296, 160), (214, 160), (262, 34)]
    defs = hd + f'''<linearGradient id="bl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe14d"/><stop offset="1" stop-color="#ff9d00"/></linearGradient>
<clipPath id="lc"><polygon points="{pts(B)}"/></clipPath>'''
    arcs = ''
    for i in range(5):
        a = math.radians(i * 72 + 20)
        x1, y1 = 200 + 120 * math.cos(a), 200 + 120 * math.sin(a)
        x2, y2 = 200 + 170 * math.cos(a + .25), 200 + 170 * math.sin(a + .25)
        mx, my = (x1 + x2) / 2 + 18 * math.cos(a + 1.6), (y1 + y2) / 2 + 18 * math.sin(a + 1.6)
        arcs += f'<polyline class="arc" style="animation-delay:{i*0.31:.2f}s" points="{pts([(x1,y1),(mx,my),(x2,y2)])}" fill="none" stroke="#fff6b0" stroke-width="4" stroke-linejoin="round"/>'
    css = ('.zap{animation:zap 1.6s steps(1) infinite}@keyframes zap{0%,100%{opacity:1}46%{opacity:.55}50%{opacity:1}54%{opacity:.7}58%{opacity:1}}'
           '.pulse{transform-origin:200px 200px;animation:pl 1.6s ease-in-out infinite}@keyframes pl{0%,100%{transform:scale(.9);opacity:.6}50%{transform:scale(1.08);opacity:1}}'
           '.arc{opacity:0;animation:arc 1.55s steps(1) infinite}@keyframes arc{0%,8%{opacity:1}16%,100%{opacity:0}}')
    body = (f'<g class="pulse">{hb}</g>' + arcs + f'<polygon points="{pts(B)}" fill="#ffe14d" filter="url(#glow)" opacity=".8"/>'
            f'<g class="zap"><polygon points="{pts(B)}" fill="#a35a00" transform="translate(6 8)"/><polygon points="{pts(B)}" fill="url(#bl)"/>'
            f'<polygon points="{pts([(232,34),(110,220),(150,220),(250,34)])}" fill="#fffbe6" opacity=".55"/>'
            f'<polygon points="{pts([(188,220),(160,366),(214,190)])}" fill="#e07a00" opacity=".45"/>'
            f'<polygon points="{pts(B)}" fill="none" stroke="#fffbe0" stroke-width="5" stroke-linejoin="round"/>{shine("lc")}</g>')
    svg('raio', css, defs, body)

# ---------- fogos ----------
def fogos():
    css = ('.bu{opacity:0;transform-box:view-box;animation:bu 2.4s ease-out infinite}@keyframes bu{0%{opacity:0;transform:scale(.1)}8%{opacity:1}60%{opacity:1}100%{opacity:0;transform:scale(1.15) translateY(14px)}}'
           '.tr{opacity:0;animation:tr 2.4s ease-in infinite}@keyframes tr{0%{opacity:1;stroke-dashoffset:120}20%{opacity:1;stroke-dashoffset:0}26%,100%{opacity:0;stroke-dashoffset:0}}')
    defs = ''
    body = ''
    bursts = [(140, 130, 78, '#ff4d6d', '#ffd1dc', 0), (270, 110, 68, '#ffd23f', '#fff6c2', .7), (250, 250, 74, '#4cc9f0', '#d6f6ff', 1.3), (120, 270, 56, '#b388ff', '#efe3ff', 1.8)]
    for i, (cx, cy, r, c, c2, d) in enumerate(bursts):
        defs += f'<radialGradient id="bg{i}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="{c2}" stop-opacity=".9"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>'
        body += f'<path class="tr" style="animation-delay:{d}s" d="M{cx} 400L{cx} {cy}" stroke="{c2}" stroke-width="3" stroke-dasharray="120 400" fill="none"/>'
        g = f'<circle cx="{cx}" cy="{cy}" r="{r*.55}" fill="url(#bg{i})"/>'
        for k in range(18):
            a = math.radians(k * 20 + random.uniform(-4, 4))
            r1, r2 = r * .25, r * random.uniform(.85, 1)
            x1, y1, x2, y2 = cx + r1 * math.cos(a), cy + r1 * math.sin(a), cx + r2 * math.cos(a), cy + r2 * math.sin(a)
            g += f'<line x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}" stroke="{c}" stroke-width="4" stroke-linecap="round"/>'
            g += f'<circle cx="{f(x2 + 6*math.cos(a))}" cy="{f(y2 + 6*math.sin(a))}" r="3.4" fill="{c2}"/>'
        body += f'<g class="bu" style="animation-delay:{d+.45:.2f}s;transform-origin:{cx}px {cy}px">{g}</g>'
    body = f'<g filter="url(#soft)" opacity=".6">{body}</g>' + body
    svg('fogos', css, defs, body)

# ---------- troféu ----------
def trofeu():
    hd, hb = halo(200, 180, 175, '#ffd23f', .5)
    CUP = 'M120 62H280V128C280 196 244 232 200 232C156 232 120 196 120 128Z'
    defs = hd + GOLD + f'''<linearGradient id="base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3a6e"/><stop offset="1" stop-color="#1c1430"/></linearGradient>
<linearGradient id="baseS" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1f44"/><stop offset=".3" stop-color="#6a5896"/><stop offset="1" stop-color="#1c1430"/></linearGradient>
<clipPath id="tc"><path d="{CUP}"/><rect x="186" y="228" width="28" height="44"/><path d="M150 270H250L262 296H138Z"/></clipPath>'''
    star, sp = faceted_star(200, 136, 34, 15, '#fff6c2', '#e5a10e', '#fff6c2')
    css = '.tr{transform-origin:200px 330px;animation:tr 2.8s ease-in-out infinite}@keyframes tr{0%,100%{transform:translateY(0) rotate(0)}30%{transform:translateY(-10px) rotate(-3deg)}70%{transform:translateY(-6px) rotate(3deg)}}'
    body = (hb + ground(200, 362, 115, 13) +
            '<g class="tr">'
            '<path d="M124 82C64 74 58 168 148 190" fill="none" stroke="#8a4c00" stroke-width="20" stroke-linecap="round" transform="translate(0 4)"/>'
            '<path d="M276 82C336 74 342 168 252 190" fill="none" stroke="#8a4c00" stroke-width="20" stroke-linecap="round" transform="translate(0 4)"/>'
            '<path d="M124 82C64 74 58 168 148 190" fill="none" stroke="url(#goldV)" stroke-width="16" stroke-linecap="round"/>'
            '<path d="M276 82C336 74 342 168 252 190" fill="none" stroke="url(#goldV)" stroke-width="16" stroke-linecap="round"/>'
            f'<path d="{CUP}" fill="url(#goldV)"/>'
            '<ellipse cx="200" cy="62" rx="80" ry="12" fill="#ffe57a"/><ellipse cx="200" cy="64" rx="70" ry="8" fill="#9a5704" opacity=".7"/>'
            '<path d="M144 82C142 130 152 180 182 214" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".55"/>'
            f'{star}'
            '<rect x="186" y="228" width="28" height="44" fill="url(#goldV)"/>'
            '<ellipse cx="200" cy="232" rx="22" ry="6" fill="#9a5704" opacity=".6"/>'
            '<path d="M150 270H250L262 296H138Z" fill="url(#goldV)"/>'
            '<path d="M124 296H276V344H124Z" fill="url(#baseS)"/><path d="M124 296H276V304H124Z" fill="#8a76c0" opacity=".7"/>'
            '<rect x="162" y="312" width="76" height="18" rx="3" fill="url(#gold)"/>'
            f'{shine("tc")}</g>' + sparkles(8, (40, 30, 360, 350), avoid=lambda x, y: 60 < x < 340 and 40 < y < 350))
    svg('trofeu', css, defs, body)

for fn in [coracao, estrela, coroa, presente, diamante, foguete, moedas, confete, raio, fogos, trofeu]:
    fn()
