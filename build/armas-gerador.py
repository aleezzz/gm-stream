# Armas no estilo "realista ilustrado": contorno escuro grosso, aço com brilho, madeira com veios. viewBox 600x210, cano para a direita.
def grad(id, stops, vertical=True):
    x2, y2 = ('0', '1') if vertical else ('1', '0')
    return f'<linearGradient id="{id}" x1="0" y1="0" x2="{x2}" y2="{y2}">' + ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops) + '</linearGradient>'
OUT = 'stroke="#15181c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'
def part(d, fill, extra=''):
    return f'<path d="{d}" fill="{fill}" {OUT} {extra}/>'
def hl(d, w=3, op=.45):   # brilho
    return f'<path d="{d}" fill="none" stroke="#ffffff" stroke-opacity="{op}" stroke-width="{w}" stroke-linecap="round"/>'
def ln(d, c='#15181c', w=2, op=1):
    return f'<path d="{d}" fill="none" stroke="{c}" stroke-opacity="{op}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>'
def dots(x0, y0, x1, y1, step, r=1.6, c='#3a1d0b', skew=0):
    o = ''
    y = y0; row = 0
    while y <= y1:
        x = x0 + (row % 2) * step / 2 - skew * (y - y0)
        while x <= x1 - skew * (y - y0):
            o += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{c}" opacity=".55"/>'; x += step
        y += step * .8; row += 1
    return o

def steel(p, light='#c7ced7', mid='#7d8794', dark='#363e47'):
    return grad(p + 's', [(0, light), (.45, mid), (1, dark)])
def wood(p):
    return grad(p + 'w', [(0, '#d58a4f'), (.45, '#a5582a'), (1, '#6a3212')])
def blk(p):
    return grad(p + 'b', [(0, '#5b626b'), (.4, '#2c3137'), (1, '#121417')])

def ak():
    p = 'ak'; S = f'url(#{p}s)'; W = f'url(#{p}w)'; D = f'url(#{p}d)'
    o = '<defs>' + steel(p) + wood(p) + grad(p + 'd', [(0, '#9aa4b0'), (.5, '#58616c'), (1, '#262b31')]) + '</defs>'
    # coronha
    o += part('M168 64 24 82Q14 84 14 94L15 138Q16 148 26 146L160 100 168 94Z', W)
    o += ln('M154 72Q96 80 34 92M158 84Q100 96 34 112M150 94Q94 112 36 130M126 78Q84 88 44 100', '#5a2a0e', 2, .6)
    o += hl('M160 68 30 86', 3, .35)
    o += part('M14 94Q14 84 22 83L28 82 30 146 26 146Q16 148 15 138Z', '#3a1f0d')
    # carregador curvo
    o += part('M292 100H338Q344 148 382 186L348 208Q304 164 292 110Z', D)
    o += ln('M302 112Q314 150 352 194M314 110Q326 146 362 188', '#20252b', 2.2, .8)
    o += hl('M336 104Q342 146 376 182', 3, .5)
    # punho
    o += part('M206 100H232L214 162Q211 170 202 169L190 167Q182 165 185 156Z', W)
    o += dots(204, 114, 226, 158, 6, 1.5, '#3a1d0b', .36)
    o += hl('M210 104 194 156', 2.5, .3)
    # guarda-mato e gatilho
    o += ln('M232 102Q236 124 252 124H282Q290 124 292 104', '#15181c', 6) + ln('M232 102Q236 124 252 124H282Q290 124 292 104', '#7e8895', 2.5)
    o += ln('M258 106Q262 114 255 121', '#15181c', 4)
    # receptor
    o += part('M164 58H348V98L330 102H170Z', S)
    o += part('M166 58Q168 42 190 42L334 46 348 58Z', D)
    o += ''.join(ln(f'M{200+i*18} 47V56', '#2a3038', 2, .7) for i in range(7))
    o += hl('M190 46 332 49', 3, .55)
    o += hl('M168 62H344', 2.5, .5)
    o += part('M200 68H292L298 76H206Z', '#3b434c')   # alavanca de segurança
    o += hl('M204 69H290', 1.5, .5)
    o += ''.join(f'<circle cx="{x}" cy="{y}" r="3" fill="#2b3138"/>' for x, y in ((180, 86), (180, 72), (318, 86), (334, 86), (334, 72)))
    o += part('M300 92H322V100H300Z', '#3b434c')   # retém do carregador
    # alça de mira traseira
    o += part('M330 44H372V60H330Z', S) + part('M338 38 370 42 368 48 338 46Z', D)
    # guarda-mão inferior (madeira) e superior com tubo de gás
    o += part('M348 64H446V94L352 100Z', W)
    o += ln('M362 72Q398 70 438 72M360 84Q398 86 436 84', '#5a2a0e', 1.8, .55)
    o += ln('M376 96Q382 88 388 96M400 95Q406 87 412 95', '#3a1f0d', 2, .8)
    o += hl('M352 67H442', 2.5, .4)
    o += part('M352 40H468V54H352Z', D)
    o += part('M354 36H446V56H354Z', W)
    o += ln('M366 42Q400 40 440 42', '#5a2a0e', 1.8, .5) + hl('M358 39H442', 2.5, .4)
    o += ''.join(f'<circle cx="{x}" cy="47" r="3.2" fill="#2b1407"/>' for x in (420, 432))
    o += part('M446 38H478V72H446Z', S) + hl('M450 41H474', 2, .5)
    # cano, vareta, massa de mira, freio de boca
    o += part('M446 62H562V72H446Z', D) + hl('M450 64H558', 1.8, .5)
    o += ln('M452 80H546', '#15181c', 6) + ln('M452 80H546', '#9aa4b0', 2.5)
    o += part('M522 72 526 44H546L548 72Z', S)
    o += ln('M527 44Q536 26 545 44', '#15181c', 5) + ln('M527 44Q536 26 545 44', '#9aa4b0', 2)
    o += part('M534 30H538V44H534Z', '#2b3138')
    o += part('M558 58H584L592 76H558Z', D) + ln('M566 61 570 73M574 61 578 73', '#15181c', 2)
    return o

def m4():
    p = 'm4'; B = f'url(#{p}b)'; D = f'url(#{p}d)'
    o = '<defs>' + blk(p) + grad(p + 'd', [(0, '#6b737d'), (.5, '#353b42'), (1, '#16191c')]) + '</defs>'
    # coronha retrátil + tubo
    o += part('M134 60 132 104 112 110 42 122 26 130 16 128 12 70 18 60 40 58Z', B)
    o += ln('M50 70H120M50 84H122M50 98H118', '#0c0e10', 2.5, .8) + hl('M40 62 130 63', 2.5, .35)
    o += part('M12 66 26 62 28 128 14 130 10 124Z', '#1c1f23')
    o += part('M128 62H190V80H128Z', D) + hl('M132 65H186', 2, .45)
    o += part('M70 118 96 112 100 126 80 132Z', '#1c1f23')
    # carregador
    o += part('M294 98H332L344 186Q346 196 336 197L308 199Q300 200 299 191Z', D)
    o += ln('M306 110 316 190M318 110 328 188', '#0c0e10', 2, .7) + hl('M330 104 340 182', 2.5, .4)
    # receptor inferior e punho
    o += part('M186 70H334V98L312 101 306 110H252L240 101H190Z', B) + hl('M190 73H330', 2, .35)
    o += part('M212 100H244L232 170Q230 176 222 176H204Q196 176 196 168Z', B)
    o += ''.join(ln(f'M{214+i*6} {108} {202+i*6} {168}', '#0c0e10', 1.6, .7) for i in range(5))
    o += ln('M244 104Q246 126 262 126H286Q292 126 294 108', '#15181c', 6) + ln('M244 104Q246 126 262 126H286Q292 126 294 108', '#4a525b', 2.5)
    o += ln('M266 108Q268 116 262 122', '#15181c', 4)
    o += '<circle cx="214" cy="84" r="5" fill="#3b424a" stroke="#15181c" stroke-width="2"/>'
    # receptor superior
    o += part('M182 50H338V72H182Z', D) + hl('M186 53H334', 2.5, .5)
    o += part('M176 52H188V61H176Z', '#2a2f35')
    o += '<rect x="244" y="57" width="44" height="10" rx="2" fill="#0a0b0d"/>' + '<circle cx="318" cy="64" r="6" fill="#2a2f35" stroke="#15181c" stroke-width="2"/>'
    o += part('M192 51V24H226V31H304L312 24H332L338 51ZM232 38V48H306V38Z', B, 'fill-rule="evenodd"') + hl('M196 27H222M226 33H302M314 27H330', 2.5, .45)
    # guarda-mão com trilhos
    o += part('M338 46H350V94H338Z', D)
    o += part('M350 50H470V90H350Z', B) + hl('M354 53H466', 2, .35)
    o += ''.join(f'<rect x="{352+i*9}" y="42" width="6" height="8" fill="#3a4047" stroke="#15181c" stroke-width="1.5"/>' for i in range(13))
    o += ''.join(f'<rect x="{352+i*9}" y="90" width="6" height="7" fill="#3a4047" stroke="#15181c" stroke-width="1.5"/>' for i in range(13))
    o += ''.join(f'<rect x="{356+i*19}" y="60" width="12" height="20" rx="4" fill="#0b0c0e"/>' for i in range(6))
    # mira dianteira, cano, quebra-chamas
    o += part('M470 62H504V82H470Z', D)
    o += part('M474 62 486 18H496L502 62ZM487 30 491 52 495 30Z', B, 'fill-rule="evenodd"')
    o += part('M500 64H564V76H500Z', D) + hl('M504 66H560', 1.8, .5)
    o += part('M560 59H592V81H560Z', D) + ln('M567 62V78M575 62V78M583 62V78', '#0a0b0d', 3)
    return o

def usp():
    p = 'us'; B = f'url(#{p}b)'; D = f'url(#{p}d)'; C = f'url(#{p}c)'
    o = '<defs>' + blk(p) + grad(p + 'd', [(0, '#7d858f'), (.5, '#3d434a'), (1, '#181b1e')]) + grad(p + 'c', [(0, '#24282d'), (.3, '#6f7782'), (.55, '#30353b'), (1, '#0e1012')]) + '</defs>'
    o += part('M262 48H572Q582 48 582 58V78Q582 88 572 88H262Z', C)
    o += ''.join(ln(f'M{x} 51V85', '#0b0c0d', 2.5) for x in (300, 380, 460, 548)) + hl('M266 56H576', 3, .4)
    o += '<ellipse cx="582" cy="68" rx="4" ry="12" fill="#0b0c0d"/>'
    o += part('M254 56H268V80H254Z', D)
    o += part('M60 44H252L260 52V84H60L52 76V52Z', D) + hl('M62 47H250', 3, .5)
    o += ''.join(ln(f'M{68+i*7} 50V78', '#121417', 2.6) for i in range(6))
    o += '<rect x="150" y="50" width="48" height="12" rx="2" fill="#0a0b0d"/>'
    o += part('M60 44V36H80V44Z', B) + part('M238 44 242 38H250L250 44Z', B)
    o += part('M58 84H252V100L210 104H118L64 100Z', B)
    o += ''.join(f'<rect x="{214+i*8}" y="100" width="5" height="7" fill="#3a4047" stroke="#15181c" stroke-width="1.2"/>' for i in range(5))
    o += ln('M148 104 150 130H204Q212 130 212 122V104', '#15181c', 6) + ln('M148 104 150 130H204Q212 130 212 122V104', '#4a525b', 2.5)
    o += ln('M174 106Q176 114 170 122', '#15181c', 4)
    o += part('M150 88H186V94H150Z', '#2a2f35') + '<circle cx="86" cy="92" r="5" fill="#3b424a" stroke="#15181c" stroke-width="2"/>'
    o += part('M66 100H142L118 186Q116 192 108 192H60Q50 192 50 182Z', B)
    o += dots(70, 112, 128, 176, 7, 1.5, '#000', .26)
    o += part('M52 190H118L116 200H54Z', D)
    return o

for name, fn in (('m4', m4), ('ak', ak), ('usp', usp)):
    open(f'{name}.svg', 'w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 210">' + fn() + '</svg>')
