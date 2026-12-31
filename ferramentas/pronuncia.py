"""Pronúncia: transforma o texto escrito no texto que a voz deve FALAR. A legenda continua com o escrito.
  CNPJ -> cê êni pê jóta | A-320 -> á trezentos e vinte | 7,5 cm -> sete vírgula cinco centímetros | século XX -> século vinte
Dicionários, do mais forte para o mais fraco: projetos/<nome>/pronuncia.json, canais/<id>/pronuncia.json, guias/pronuncia.json.
  { "laser": "lêizer", "a forma de concreto": "a fôrma de concreto", "drone": "=" }     "=" quer dizer: a voz já fala certo
Vale palavra ou expressão. O acento manda na sílaba forte: use á é í ó ú para som aberto e ê ô para fechado.
prepara(texto, dic) devolve (grupos, duvidas, avisos); grupos = [(quantas palavras escritas, texto falado), ...]."""
import json, re
from pathlib import Path
LETRA = dict(zip('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'á|bê|cê|dê|é|éfi|gê|agá|í|jóta|cá|éli|êmi|êni|ó|pê|quê|érri|éssi|tê|u|vê|dábliu|xis|ípsilon|zê'.split('|')))
soletra = lambda s: ' '.join(LETRA[c] for c in s.upper() if c in LETRA)
U = 'zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split()
D = '_ _ vinte trinta quarenta cinquenta sessenta setenta oitenta noventa'.split(); H = '_ cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos'.split()
def _cent(n):
    if n == 100: return 'cem'
    p = [H[n // 100]] if n >= 100 else []; n %= 100
    if n >= 20: p.append(D[n // 10]); n %= 10
    if n: p.append(U[n])
    return ' e '.join(p)
def numero(n, fem=False):
    if n == 0: return 'zero'
    if n >= 10 ** 12: return ' '.join(U[int(c)] for c in str(n))
    p = []
    for v, um, mais in ((10 ** 9, 'bilhão', 'bilhões'), (10 ** 6, 'milhão', 'milhões')):
        if n >= v: q = n // v; p.append(f'{_cent(q)} {um if q == 1 else mais}'); n %= v
    if n >= 1000: q = n // 1000; p.append('mil' if q == 1 else _cent(q) + ' mil'); n %= 1000
    if n: p.append(('e ' if p and (n < 100 or n % 100 == 0) else '') + _cent(n))
    r = ' '.join(p)
    if fem: r = re.sub(r'\bum\b(?! mil)', 'uma', re.sub(r'\bdois\b', 'duas', re.sub(r'(duz|trez|quatroc|quinh|seisc|setec|oitoc|novec)entos', r'\1entas', r)))
    return r
def decimal(s, fem=False):
    s = re.sub(r'\.(?=\d{3}(\D|$))', '', s); i, _, d = s.replace('.', ',').partition(',')
    if len(i) > 1 and i[0] == '0' and not d: return ' '.join(U[int(c)] for c in i)  # 007
    if not d: return numero(int(i), fem)
    return numero(int(i)) + ' vírgula ' + ' '.join(['zero'] * (len(d) - len(d.lstrip('0')))) + (' ' if d[0] == '0' and d.strip('0') else '') + (numero(int(d)) if d.strip('0') else '')
ORD = ['', 'primeir', 'segund', 'terceir', 'quart', 'quint', 'sext', 'sétim', 'oitav', 'non', 'décim']
UNID = {'km/h': ('quilômetro por hora', 'quilômetros por hora'), 'm/s': ('metro por segundo', 'metros por segundo'), 'km': ('quilômetro', 'quilômetros'), 'm': ('metro', 'metros'), 'cm': ('centímetro', 'centímetros'), 'mm': ('milímetro', 'milímetros'), 'kg': ('quilo', 'quilos'), 'g': ('grama', 'gramas'), 't': ('tonelada', 'toneladas'), 'm²': ('metro quadrado', 'metros quadrados'), 'm³': ('metro cúbico', 'metros cúbicos'), '%': ('por cento',) * 2, '°c': ('grau célsius', 'graus célsius'), 'ºc': ('grau célsius', 'graus célsius'), '°': ('grau', 'graus'), 'h': ('hora', 'horas'), 'min': ('minuto', 'minutos'), 's': ('segundo', 'segundos'), 'l': ('litro', 'litros'), 'kw': ('quilowatt', 'quilowatts'), 'hp': ('agá pê',) * 2, 'cv': ('cavalo', 'cavalos'), 'hz': ('rértz',) * 2}
FEM = {'tonelada', 'toneladas', 'hora', 'horas', 'mil'} - {'mil'}
MASC_A = re.compile(r'(gramas?|emas?|omas?|imas?|metas|dias?|mapas?|planetas?|pilotas?|guardas?)$')
feminina = lambda p: p in FEM or (re.search(r'(as?|ções|ção|dades?|agens?|agem)$', p) is not None and not MASC_A.search(p) and p not in ('da', 'das', 'a', 'as', 'para', 'cada', 'mas'))
ROM = re.compile(r'^(?=[IVX])(X{0,3})(IX|IV|V?I{0,3})$'); _v = dict(I=1, V=5, X=10); roma = lambda s: sum(_v[c] if _v[c] >= _v.get(s[i + 1:i + 2], 0) else -_v[c] for i, c in enumerate(s))
ANTES_ROM = {'século', 'séculos', 'capítulo', 'mark', 'tipo', 'fase', 'parte', 'dom', 'papa', 'rei', 'guerra', 'classe'}
# sons que não existem na escrita do português: a voz tentaria ler com as nossas regras
FORA = re.compile(r"[wkyäöüßñåøæœ]|sh|th|ph|ck|ee(?!m$)|oo[dfklmt]s?$|(?<!^)(bb|dd|ff|gg|ll|mm|nn|pp|tt|zz)|^s[bcdfghjklmnpqtv]|(?<!^so)(?<!^su)[bcdfghjpqtv]$|[^aeiouáéíóúâêôãõà]s?ch$|tsch", re.I)
DUPLO = {'sede': 'sêde (vontade de água) ou séde (lugar)', 'forma': 'fórma (jeito) ou fôrma (molde)', 'formas': 'fórmas (jeitos) ou fôrmas (moldes)', 'molho': 'môlho (comida) ou mólho (de chaves)', 'colher': 'colhér (talher) ou colhêr (a planta)', 'cor': 'côr ou de cór'}
# sem acento, a palavra sozinha na frase pode virar outra: "Duvida?" sai "Dúvida?". No meio de uma frase o contexto resolve
SOLTA = {p: q for p, q in (x.split(':') for x in 'duvida:dúvida pratica:prática publico:público fabrica:fábrica analise:análise critica:crítica numero:número transito:trânsito valido:válido termino:término inicio:início influencia:influência noticia:notícia negocio:negócio copia:cópia vicio:vício magoa:mágoa sabia:sabiá secretaria:secretária historia:história seria:séria contrario:contrário calculo:cálculo circulo:círculo deposito:depósito pacifico:pacífico medico:médico'.split())}
VOGAL = 'AEIOU'
def dicionario(*arqs):
    d = {}
    for a in arqs:  # do mais fraco para o mais forte
        a = Path(a)
        if not a.exists(): continue
        try: j = json.loads(a.read_text('utf-8-sig'))
        except ValueError as e: raise ValueError(f'{a.name} tem erro de escrita: {e}')
        for k, v in j.items():
            if not isinstance(v, str) or not v.strip(): raise ValueError(f'{a.name}: a pronúncia de "{k}" está vazia')
            d[' '.join(k.split()).casefold()] = v.strip()
    return d
_borda = re.compile(r'^([^\w$%°+&=]*)(.*?)([^\w%°²³ºª$]*)$', re.S)
def prepara(texto, dic, pt=True):
    T = texto.split(); P = [_borda.match(x).groups() for x in T]; G, duv, av, i = [], [], [], 0
    def poe(n, fala, ini, fim): G.append((n, ini + fala + fim))
    while i < len(T):
        a, m, z = P[i]; achou = False
        for n in range(min(6, len(T) - i), 0, -1):  # expressão mais comprida primeiro
            if any(P[i + k][2] for k in range(n - 1)) or any(P[i + k][0] for k in range(1, n)): continue
            k = ' '.join(P[i + q][1] for q in range(n)).casefold()
            if k in dic:
                v = dic[k]
                if v == '=':
                    for q in range(n): G.append((1, T[i + q]))
                else: poe(n, v, a, P[i + n - 1][2])
                i += n; achou = True; break
        if achou: continue
        if not m:  # travessão ou sinal solto: gruda no vizinho
            if G: G[-1] = (G[-1][0] + 1, G[-1][1] + ('' if G[-1][1][-1:] in ',.;:?!' else ','))
            elif i + 1 < len(T): P[i + 1] = (P[i + 1][0], P[i + 1][1], P[i + 1][2]); T[i + 1] = T[i + 1]; G.append((1, ''))
            i += 1; continue
        if not pt: poe(1, m, a, z); i += 1; continue
        prox = P[i + 1][1] if i + 1 < len(T) and not z else ''; ant = P[i - 1][1].casefold() if i else ''
        if m in ('R$', 'US$', '$', '€') and re.fullmatch(r'\d[\d.,]*', prox):
            nx = P[i + 1]; moeda = {'R$': ('real', 'reais'), '€': ('euro', 'euros')}.get(m, ('dólar', 'dólares')); q = 2; mult = P[i + 2][1].casefold() if i + 2 < len(T) and not nx[2] else ''
            if mult in ('milhão', 'milhões', 'bilhão', 'bilhões', 'mil'): poe(3, f'{decimal(prox)} {mult}{" " if mult == "mil" else " de "}{moeda[1]}', a, P[i + 2][2]); i += 3
            else: poe(2, f'{decimal(prox)} {moeda[prox != "1"]}', a, nx[2]); i += 2
            continue
        if x := re.fullmatch(r'(\d{1,2})[:h](\d{2})h?', m): poe(1, f'{numero(int(x[1]), True)} {"hora" if int(x[1]) == 1 else "horas"}' + (f' e {numero(int(x[2]))}' if int(x[2]) else ''), a, z); i += 1; continue
        if x := re.fullmatch(r'(\d{1,2})([ºª])', m):
            n, g = int(x[1]), 'oa'['ºª'.index(x[2])]; poe(1, ' '.join(([ORD[10] + g] if n > 10 else []) + [ORD[n - 10 if n > 10 else n] + g]) if 0 < n < 20 else numero(n), a, z); i += 1; continue
        if x := re.fullmatch(r'(\d[\d.,]*)[-–](\d[\d.,]*)', m): poe(1, f'{decimal(x[1])} a {decimal(x[2])}', a, z); i += 1; continue
        if x := re.fullmatch(r'([+-]?)(\d+(?:[.,]\d+)*)(\D*)', m):
            u = x[3].casefold(); sinal = {'-': 'menos ', '+': 'mais '}.get(x[1], ''); um = x[2] == '1'
            if u in UNID: w = UNID[u][not um]; poe(1, f'{sinal}{decimal(x[2], feminina(w.split()[0]))} {w}', a, z); i += 1; continue
            if not u:
                if prox.casefold() in UNID and (prox.casefold() not in ('g', 's', 'h', 'l') or prox.islower()): w = UNID[prox.casefold()][not um]; poe(2, f'{sinal}{decimal(x[2], feminina(w.split()[0]))} {w}', a, P[i + 1][2]); i += 2; continue
                poe(1, sinal + decimal(x[2], feminina(prox.casefold())), a, z); i += 1; continue
        if m in ('&', '+', '=', '%', '°'): poe(1, {'&': 'e', '+': 'mais', '=': 'igual a', '%': 'por cento', '°': 'graus'}[m], a, z); i += 1; continue
        if m.isupper() and ROM.match(m) and (ant in ANTES_ROM): n = roma(m); poe(1, numero(n), a, z); i += 1; continue
        if re.search(r'\d', m) and re.fullmatch(r'[\w-]+', m) and re.search(r'[A-Za-z]', m):  # A-320, PS5
            r = []
            for p in re.findall(r'[^\W\d_]+|\d+', m):
                if p.isdigit(): r.append(decimal(p) if len(p) < 5 else ' '.join(U[int(c)] for c in p))
                elif p.casefold() in dic: r.append(p if dic[p.casefold()] == '=' else dic[p.casefold()])
                elif p.isupper() and (len(p) <= 3 or not any(c in VOGAL for c in p)): r.append(soletra(p))
                elif len(p) <= 2: r.append(p)
                else:
                    r.append(p)
                    if FORA.search(p) or p.isupper(): duv.append((m, 'nome com letras e números'))
            poe(1, ' '.join(r), a, z); i += 1; continue
        s = m.replace('.', '')
        if len(s) > 1 and s.isupper() and s.isalpha():
            plano = re.sub('[ÁÂÃÀ]', 'A', re.sub('[ÉÊ]', 'E', re.sub('[ÓÔÕ]', 'O', s.replace('Í', 'I').replace('Ú', 'U'))))
            if plano != s: poe(1, s.lower(), a, z)  # tem acento: é palavra gritada, não sigla
            elif not any(c in VOGAL for c in s) or re.search(r'[^AEIOU]{4}|^[^AEIOU]{3}|[^AEIOU]{3}$|^[AEIOU][^AEIOU]{2,}$', s) and len(s) <= 6: poe(1, soletra(s), a, z)
            else: duv.append((m, f'sigla ou palavra? soletrada fica "{soletra(s)}"; como palavra, "{s.lower()}"')); poe(1, m, a, z)
            i += 1; continue
        if x := re.fullmatch(r'([A-Z]{2,})s', m): poe(1, soletra(x[1]) + 's', a, z); i += 1; continue  # GPSs, PCs
        partes = [p for p in re.split(r'[-/]', m) if p]; ruins = [p for p in partes if p.casefold() not in dic and FORA.search(p)]
        inicio = i == 0 or re.search(r'[.?!…]["”)]*$', T[i - 1]) is not None
        if ruins: duv.append((m, 'parece palavra de outra língua'))
        elif m[:1].isupper() and not inicio and not m.isupper(): duv.append((m, 'nome próprio ou estrangeiro: confirme como se fala'))
        elif any(p.casefold() in dic and dic[p.casefold()] != '=' for p in partes) and len(partes) > 1: poe(1, ' '.join(p if dic.get(p.casefold(), '=') == '=' else dic[p.casefold()] for p in partes), a, z); i += 1; continue
        if m.casefold() in DUPLO: av.append((m, DUPLO[m.casefold()]))
        poe(1, m, a, z); i += 1
    if len(G) > 1 and not G[0][1]: G[1] = (G[1][0] + G[0][0], G[1][1]); G.pop(0)
    return G, list(dict.fromkeys(duv)), list(dict.fromkeys(av))
def sozinha(texto, dic):
    """(palavra, com que ela se confunde) se o texto tem uma frase de uma palavra só que a voz pode acentuar errado"""
    for f in re.split(r'(?<=[.?!…])\s+', texto):
        p = re.sub(r'[^\w-]', '', f).casefold()
        if p in SOLTA and p not in dic and len(f.split()) == 1: return p.capitalize(), SOLTA[p]
    return None
falado = lambda G: ' '.join(f for _, f in G)
def tempos(texto, G, w):
    """tempos das palavras faladas -> tempos das palavras escritas. Um grupo falado cobre uma ou mais palavras da legenda."""
    T = texto.split(); ditas = falado(G).split(); peso = lambda k: len(k) + 2 * sum(c.isdigit() for c in k)
    if len(w) != len(ditas):  # a voz juntou ou separou palavras: acha cada instante pela posição da letra
        c = [0]; [c.append(c[-1] + max(1, len(x[0]))) for x in w]; tot = sum(map(len, ditas)); s = 0; nov = []
        def inst(q, fim):
            for k, x in enumerate(w):
                if q < c[k + 1] or (fim and q <= c[k + 1]): return x[1] + (x[2] - x[1]) * (q - c[k]) / (c[k + 1] - c[k])
            return w[-1][2]
        for d in ditas: nov.append([d, inst(s / tot * c[-1], False), inst((s + len(d)) / tot * c[-1], True)]); s += len(d)
        w = nov
    r, i, j = [], 0, 0
    for n, f in G:
        k = max(1, len(f.split())); a, z = w[min(j, len(w) - 1)][1], w[min(j + k, len(w)) - 1][2]; q = T[i:i + n]; s = sum(map(peso, q)) or 1
        for p in q: b = a + (z - a) * peso(p) / s if len(q) > 1 else z; r.append([p, a, b]); a = b; s -= peso(p)
        i += n; j += len(f.split())
    return r
