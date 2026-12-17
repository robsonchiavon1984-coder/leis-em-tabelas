"""Converte o HTML oficial de uma norma em linhas de tabela (uma por artigo).

Saída: lista de linhas
  {"t":"h","n":nivel,"x":"TÍTULO I — DAS PESSOAS"}           título/capítulo/seção
  {"t":"a","id":"4","r":"Art. 4º","h":"<p>…</p>","rv":0}     artigo
  {"t":"p","id":"preambulo","r":"Preâmbulo","h":"…"}          preâmbulo (só quando o texto tem)
  {"t":"x","id":"anexo-1","r":"Anexo I","h":"…"}               anexos
"""
import re, copy
from bs4 import BeautifulSoup, Comment, NavigableString, Tag

NIVEIS = [
    (re.compile(r'^PARTE\b', re.I), 1),
    (re.compile(r'^LIVRO\b', re.I), 2),
    (re.compile(r'^T[ÍI]TULO\b', re.I), 3),
    (re.compile(r'^CAP[ÍI]TULO\b', re.I), 4),
    (re.compile(r'^SE[ÇC][ÃA]O\b', re.I), 5),
    (re.compile(r'^SUBSE[ÇC][ÃA]O\b', re.I), 6),
]
RE_HEAD = re.compile(r'^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O)\b', re.I)
RE_SO_ROTULO = re.compile(r'^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O)\s+([IVXLCDM]+|[ÚU]NIC[OA]|\d+|[A-Z])(-[A-Z])?\s*$', re.I)
RE_ARTS_GRUPO = re.compile(r'^\s*Arts\.?\s*(\d[\d.]*)[ºo°]?(-[A-Z])?\.?\s*(?:,\s*\d[\d.]*[ºo°]?(?:-[A-Z])?\.?\s*)*(?:e|a|até)\s+\d[\d.]*[ºo°]?(?:-[A-Z])?\.?')
RE_TRACO = re.compile(r'^((?:PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O)\s+(?:[IVXLCDM]+|[ÚU]NIC[OA]|\d+)(?:-[A-Z])?)\s+(?![—–\-])(?=\S)', re.I)
RE_ART = re.compile(r'^\s*(?:Art|ART)(?:igo|IGO|\s*\.)?\s*(\d[\d.]*\d|\d)\s*([º°ªo](?![a-zà-ú]))?\.?((?:-[A-Z]{1,2}(?![a-zà-ú\w]))*)\s*[.\-–—]?\s*')
ORD = {'primeiro': 1, 'segundo': 2, 'terceiro': 3, 'quarto': 4, 'quinto': 5, 'sexto': 6, 'sétimo': 7, 'setimo': 7, 'oitavo': 8,
       'nono': 9, 'décimo': 10, 'decimo': 10, 'único': 1, 'unico': 1,
       'dez': 10, 'onze': 11, 'doze': 12, 'treze': 13, 'catorze': 14, 'quatorze': 14, 'quinze': 15, 'dezesseis': 16, 'dezessete': 17,
       'dezoito': 18, 'dezenove': 19, 'vinte': 20}
RE_ARTIGO_SO = re.compile(r'^\s*(?:Artigo|ARTIGO)\s+(\d+|[IVXLC]+|[A-Za-zÀ-ú]+(?:\s+[A-Za-zÀ-ú]+)?)\s*[º°o]?\s*[.:\-–]?\s*$')
ROM = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100}


def romano(x):
    t = 0
    for i, c in enumerate(x):
        v = ROM[c]
        t += -v if i + 1 < len(x) and ROM[x[i + 1]] > v else v
    return t


def artigo_so(txt):
    m = RE_ARTIGO_SO.match(txt)
    if not m:
        return None
    g = m.group(1)
    if g.isdigit():
        n = int(g)
    elif re.fullmatch(r'[IVXLC]+', g):
        n = romano(g)
    else:
        pal = g.lower().split()
        base = {'décimo': 10, 'decimo': 10, 'vigésimo': 20, 'vigesimo': 20, 'trigésimo': 30, 'trigesimo': 30}
        if pal[0] in base and len(pal) == 2 and pal[1] in ORD:
            n = base[pal[0]] + ORD[pal[1]]
        elif len(pal) == 1 and pal[0] in ORD:
            n = ORD[pal[0]]
        elif len(pal) == 1 and pal[0] in base:
            n = base[pal[0]]
        else:
            return None
    rot = norm_ws(txt).rstrip('.:-– ')
    if rot.startswith('ARTIGO'):
        rot = 'Artigo ' + rot.split(None, 1)[1]
    rot = re.sub(r'\s+([º°ª])', r'\1', rot)
    return n, rot


RE_ANEXO = re.compile(r'^\s*ANEXO\b', re.I)
NOTA_KW = (r'Reda[çc][ãa]o dada|Inclu[íi]d[oa]|Acrescid[oa]|Acrescentad[oa]|Revogad[oa]|Vide\b|Vig[êe]ncia|Regulamento|'
           r'Regulamenta[çc][ãa]o|Promulga[çc][ãa]o|Produ[çc][ãa]o de efeito|Renumerad[oa]|Vetad[oa]|VETAD[OA]|Suprimid[oa]|'
           r'Express[ãa]o|Execu[çc][ãa]o suspensa|Declarad[oa]|Restabelecid[oa]|Convertid[oa]|Transformad[oa]|Inclus[ãa]o|'
           r'Prorrogad[oa]|Revigorad[oa]|Mantid[oa]|Retificad[oa]|Republicad[oa]|Em vigor|Efic[áa]cia|Texto compilado|Alterad[oa]|'
           r'Vide ADI|ADI|ADC|ADPF|Partes? mantida|Promulgad[oa]|Sem efeito|Ressalvad[oa]')
RE_NOTA = re.compile(r'\((?:\s|&nbsp;)*(?:' + NOTA_KW + r')(?:[^()]|\([^()]*\))*\)')
RE_REVOGADO = re.compile(r'^[\s.;:,–-]*\(?\s*(Revogad[oa]s?|VETAD[OA]S?|Vetad[oa]s?|Suprimid[oa])\b', re.I)
FIM_CLASSES = {'data-assinatura', 'assinatura', 'referenda', 'dou', 'chefe'}

ALLOWED = {'p', 'b', 'i', 'u', 'sup', 'sub', 'br', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'span', 'ul', 'ol', 'li'}


def norm_ws(s):
    return re.sub(r'[ \t\r\n\xa0]+', ' ', s).strip()


def pre_html(html):
    # ordinais em sobrescrito: <sup><u>o</u></sup> -> º
    html = re.sub(r'<sup>\s*(?:<u>)?\s*o\s*(?:</u>)?\s*</sup>', 'º', html, flags=re.I)
    html = re.sub(r'<sup>\s*(?:<u>)?\s*a\s*(?:</u>)?\s*</sup>', 'ª', html, flags=re.I)
    html = html.replace('&nbsp;', ' ')
    return html


def nivel_de(txt):
    for rx, n in NIVEIS:
        if rx.search(txt):
            return n
    return 3


def limpa(el):
    """Devolve HTML limpo de um bloco (p, table, etc.)."""
    el = BeautifulSoup(str(el), 'lxml')
    for t in el.find_all(['s', 'strike', 'del', 'script', 'style', 'img', 'iframe', 'button', 'input']):
        t.decompose()
    for a in el.find_all('a'):
        cls = ' '.join(a.get('class') or [])
        if 'marca' in cls and not a.get_text(strip=True).strip('[]'):
            a.decompose()
        else:
            a.unwrap()
    for t in el.find_all(True):
        nome = t.name
        if nome in ('html', 'body'):
            continue
        if nome == 'strong':
            t.name = 'b'
        elif nome == 'em':
            t.name = 'i'
        if t.name not in ALLOWED:
            t.unwrap()
            continue
        cls = t.get('class') or []
        attrs = {}
        if t.name == 'span':
            if 'rotulo' in cls:
                attrs['class'] = 'r'
            else:
                t.unwrap()
                continue
        if t.name in ('td', 'th'):
            for k in ('colspan', 'rowspan'):
                if t.get(k):
                    attrs[k] = t.get(k)
        t.attrs = attrs
    body = el.body or el
    out = ''.join(str(c) for c in body.contents)
    out = re.sub(r'\s+', ' ', out)
    out = re.sub(r'<p>\s*</p>', '', out)
    out = re.sub(r'<b>\s*</b>', '', out)
    out = re.sub(r'<span class="r">\s*</span>', '', out)
    return out.strip()


def marca_notas(h):
    """Envolve notas de alteração em <span class="nt">."""
    partes = re.split(r'(<[^>]+>)', h)
    for i, p in enumerate(partes):
        if p.startswith('<'):
            continue
        partes[i] = RE_NOTA.sub(lambda m: '<span class="nt">' + m.group(0) + '</span>', p)
    return ''.join(partes)


def art_real(b):
    if not re.match(r'^art\d', b.get('id') or '') or b.find('span', class_='rotulo') is None:
        return False
    t = texto_de(b).replace('\xa0', ' ').lstrip()
    return bool(t) and t[0] not in '“"‘«' and bool(RE_ART.match(t))


def blocos(raiz):
    """Percorre o texto em ordem e devolve os blocos (p, h*, table, ...)."""
    for c in raiz.children:
        if isinstance(c, NavigableString):
            if norm_ws(str(c)):
                yield ('txt', c)
            continue
        if not isinstance(c, Tag):
            continue
        n = c.name
        if n == 'table' and sum(1 for p in c.find_all('p') if RE_ART.match(p.get_text('').replace('\xa0', ' '))) >= 2:
            for td in c.find_all(['td', 'th']):
                yield from blocos(td)
            continue
        if n in ('p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'blockquote', 'ul', 'ol', 'pre'):
            yield (n, c)
        elif n == 'div':
            cls = c.get('class') or []
            if 'alteracao' in cls and c.find_parent('div', class_='alteracao') is None:
                # texto que altera outra norma: fica dentro do artigo corrente
                # (salvo quando o Portal põe por engano um artigo verdadeiro dentro do bloco)
                real = False
                for kk, b in blocos(c):
                    if not real and kk == 'p' and art_real(b):
                        real = True
                    yield (kk if real else 'alt', b)
                continue
            if c.find('table') and not c.find(['p', 'h2', 'h3', 'h4'], recursive=False) and 'rolagem' in cls:
                yield ('table', c)
            else:
                yield from blocos(c)
        elif n in ('center', 'font', 'span', 'section', 'article', 'main', 'b', 'strong', 'i', 'em', 'u', 'small'):
            if c.find(['p', 'h2', 'h3', 'h4', 'table', 'div']):
                yield from blocos(c)
            else:
                yield ('p', c)
        elif n == 'br':
            continue
        else:
            yield ('p', c)


def texto_de(bl):
    out = []
    for x in bl.descendants:
        if isinstance(x, Comment):
            continue
        if isinstance(x, NavigableString):
            out.append(str(x))
        elif isinstance(x, Tag) and x.name == 'br':
            out.append(' ')
    return ''.join(out)


def rotulo_art(bl):
    """Se o bloco começa um artigo, devolve (id, rotulo_exibido, fim_no_texto)."""
    if not isinstance(bl, Tag):
        return None
    txt = bl.get_text('').replace('\xa0', ' ')
    t2 = txt.lstrip()
    if not t2 or t2[0] in '“"\'‘«':
        return None
    m = RE_ART.match(txt)
    if not m:
        return None
    num = m.group(1).replace('.', '')
    suf = re.sub(r'\s', '', m.group(3) or '').upper()
    ordn = m.group(2) or ''
    n_int = int(num)
    if n_int <= 9 and not suf:
        ordn = 'º'
    elif n_int <= 9 and suf:
        ordn = 'º'
    if n_int > 9:
        ordn = ''
    num_fmt = f'{n_int:,}'.replace(',', '.') if n_int >= 1000 else str(n_int)
    rot = f'Art. {num_fmt}{ordn}{suf}'
    aid = f'{n_int}{suf}'
    return aid, rot, m.end()


def corta_chars(bl, n):
    """Remove os n primeiros caracteres de texto do bloco (o rótulo do artigo)."""
    bl = copy.copy(bl)
    falta = n
    for tn in list(bl.find_all(string=True)):
        if isinstance(tn, Comment):
            continue
        if falta <= 0:
            break
        s = str(tn)
        if len(s) <= falta:
            falta -= len(s)
            tn.replace_with('')
        else:
            tn.replace_with(s[falta:].lstrip())
            falta = 0
    for sp in bl.find_all('span', class_='rotulo'):
        if not sp.get_text(strip=True):
            sp.decompose()
    return bl


def tira_rotulo(html_bloco, txt_len_rotulo):
    """Remove o rótulo do artigo do início do bloco limpo."""
    h = html_bloco
    h = re.sub(r'^(<p>)?\s*<span class="r">[^<]*</span>\s*', r'\1', h, count=1)
    # resto do rótulo que ficou fora do span (º, ., -A)
    h = re.sub(r'^(<p>)?\s*([ºª°o](?=[\s.\-]))?\s*(\.)?(-[A-Z]{1,2}(?![a-zà-ú]))?\s*[.\-–—]?\s*', r'\1', h, count=1)
    if not re.match(r'^(<p>)?\s*\S', h) or h.startswith('<p>Art'):
        pass
    # se o rótulo não estava em span, corta pelo texto
    m = re.match(r'^(<p>)?\s*Art(?:igo|\.)?\s*\d[\d.]*\s*([ºª°o](?![a-zà-ú]))?\.?(-[A-Z]{1,2}(?![a-zà-ú]))?\s*[.\-–—]?\s*', h, flags=re.I)
    if m:
        h = (m.group(1) or '') + h[m.end():]
    return h


def fecha_aspas(txt):
    t = txt.rstrip()
    return bool(re.search(r'[”"»]\s*(\((NR|AC)\))?\s*[;.,]?\s*(\([^()]*\))?\s*$', t)) or bool(re.search(r'\((NR|AC)\)\s*[;.,]?\s*(\([^()]*\))?\s*$', t))


def eh_rubrica(bl, txt):
    if len(txt) > 110 or len(txt) < 3 or RE_ART.match(txt) or bl.find('span', class_='rotulo') is not None:
        return False
    if RE_HEAD.match(txt) or txt.endswith(':') or re.match(r'^(§|[IVXLC]+\s*[-–]|[a-z]\))', txt):
        return False
    bs = ''.join(texto_de(b) for b in bl.find_all(['b', 'strong']))
    return len(norm_ws(bs)) >= len(txt) - 2


def parse(html, adct_auto=True, cnj=False, manter_del=False, centro_estilo=False):
    html = pre_html(html)
    soup = BeautifulSoup(html, 'lxml')
    if manter_del:
        # norma inteira riscada no Portal: mantém o texto para estudo
        for t in soup.find_all(['del', 's', 'strike']):
            t.unwrap()
        for t in soup.find_all(style=re.compile(r'line-through', re.I)):
            t.unwrap()
    # dispositivo revogado: o texto antigo vem riscado; fica só o rótulo e a nota de revogação
    for p in soup.find_all('p'):
        dels = p.find_all(['del', 's', 'strike'])
        if not dels:
            continue
        fora = norm_ws(''.join(str(x) for x in p.find_all(string=True) if not x.find_parent(['del', 's', 'strike'])))
        sp = dels[0].find('span', class_='rotulo')
        if sp is not None and re.search(r'Revogad|VETAD|Vetad|Suprimid', fora):
            dels[0].replace_with(sp)
    for t in soup.find_all(['del', 's', 'strike']):
        t.decompose()
    for t in soup.find_all(style=re.compile(r'line-through', re.I)):
        t.decompose()
    raiz = soup.body or soup
    linhas = []
    cur = None           # artigo corrente
    modo = 'pre'         # pre | corpo | fim | anexo
    adct = False
    pend_head = None     # rótulo de título esperando o nome
    ids = {}
    anexos = 0
    preambulo = None
    aspas = False
    n_aspas = 0
    pend_rub = None

    def novo_head(x, n, bruto=None):
        nonlocal cur, pend_head
        if bruto is not None and re.search(r'\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ] [A-ZÁÉÍÓÚÂÊÔÃÕÇ] [A-ZÁÉÍÓÚÂÊÔÃÕÇ]\b', bruto):
            b = re.sub(r'[ \t\r\n\xa0]{2,}', '|', bruto.strip())
            b = re.sub(r'(?<=[A-ZÁÉÍÓÚÂÊÔÃÕÇ]) (?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])', '', b)
            x = b.replace('|', ' ')
        x = norm_ws(RE_NOTA.sub('', x))
        x = RE_TRACO.sub(r'\1 — ', x, count=1)
        linhas.append({'t': 'h', 'n': n, 'x': x})
        cur = None

    for kind, bl in blocos(raiz):
        if kind == 'alt':
            if cur is not None and modo != 'fim':
                if isinstance(bl, NavigableString):
                    t = norm_ws(str(bl))
                    cur['h'] += '<p>' + t + '</p>' if t else ''
                elif bl.name in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6'):
                    t = limpa(bl)
                    cur['h'] += '<p><b>' + t + '</b></p>' if t else ''
                else:
                    cur['h'] += limpa(bl)
            aspas = False
            continue
        if kind == 'txt':
            txt = norm_ws(str(bl))
            if cur is not None and txt:
                cur['h'] += '<p>' + txt + '</p>'
            continue
        cls = set(bl.get('class') or [])
        txt = norm_ws(bl.get_text(' ') if kind == 'table' else texto_de(bl))
        if not txt and (kind != 'table' or not bl.find(['img', 'td'])):
            continue
        # fim do texto (assinaturas)
        if (cls & FIM_CLASSES or bl.find(class_=lambda c: c and ('data-assinatura' in c or 'referenda' in c)) is not None and len(txt) < 400) and not (kind == 'p' and rotulo_art(bl)):
            if modo != 'anexo':
                modo = 'fim'
                cur = None
            continue
        if re.match(r'^(Bras[íi]lia|Rio de Janeiro|Florian[óo]polis|Porto Alegre|Pal[áa]cio)\b.{0,80}\d{4}', txt) and len(txt) < 200 and kind == 'p':
            if modo != 'anexo':
                modo = 'fim'
                cur = None
            continue
        # texto entre aspas (alteração de outra norma): fica dentro do artigo corrente
        abre = bool(txt) and txt[0] in '“"‘«'
        if aspas:
            n_aspas += 1
            if (kind in ('h1', 'h2', 'h3', 'h4') and not abre) or n_aspas > 400:
                aspas = False
            else:
                if cur is not None:
                    cur['h'] += limpa(bl)
                if fecha_aspas(txt):
                    aspas = False
                continue
        if abre and cur is not None and cur['t'] == 'a':
            cur['h'] += limpa(bl)
            aspas = not fecha_aspas(txt)
            n_aspas = 0
            continue
        # rubrica (nome do artigo em negrito, antes dele)
        if kind == 'p' and modo == 'corpo' and eh_rubrica(bl, txt):
            if pend_rub and cur is not None:
                cur['h'] += '<p><b>' + pend_rub + '</b></p>'
            pend_rub = txt
            continue
        # "Artigo 1" sozinho na linha (tratados e convenções)
        aso = artigo_so(txt) if kind in ('p', 'h2', 'h3', 'h4', 'h5', 'h6') and len(txt) < 40 else None
        if aso and modo != 'pre' or aso and modo == 'pre' and anexos == 0 and aso[0] == 1:
            n, rot = aso
            base = (f'x{anexos}-' if anexos else 'c') + str(n)
            aid = base
            k = 2
            while aid in ids:
                aid = f'{base}~{k}'
                k += 1
            ids[aid] = 1
            cur = {'t': 'a', 'id': aid, 'r': rot, 'h': ''}
            linhas.append(cur)
            if modo in ('pre', 'fim'):
                modo = 'corpo'
            pend_head = None
            continue
        # cabeçalhos
        eh_head_tag = kind in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6')
        eh_central = kind == 'p' and ('centralizado' in cls or 'center' in str(bl.get('align', '')).lower() or (centro_estilo and re.search(r'text-align\s*:\s*center', str(bl.get('style', '')), re.I))) and len(txt) < 220 and not RE_ART.match(txt)
        up = txt.upper()
        if adct_auto and 'ATO DAS DISPOSI' in up and 'TRANSIT' in up and len(txt) < 120:
            adct = True
            modo = 'corpo'
            novo_head('ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS', 1)
            continue
        if up.strip(' .:') in ('PREÂMBULO', 'PREAMBULO'):
            preambulo = {'t': 'p', 'id': 'preambulo', 'r': 'Preâmbulo', 'h': ''}
            linhas.append(preambulo)
            cur = preambulo
            continue
        if RE_ANEXO.match(txt) and len(txt) < 200 and (eh_head_tag or eh_central or modo == 'fim' or txt == txt.upper()):
            anexos += 1
            modo = 'anexo'
            cur = {'t': 'x', 'id': f'anexo-{anexos}', 'r': txt[:60], 'h': ''}
            linhas.append(cur)
            continue
        if (eh_head_tag or eh_central or (kind == 'p' and RE_HEAD.match(txt) and len(txt) < 200 and not bl.find('span', class_='rotulo'))) and modo != 'anexo':
            if modo == 'fim' and not RE_HEAD.match(txt):
                continue
            if modo == 'pre' and not RE_HEAD.match(txt) and not eh_head_tag:
                continue
            modo = 'corpo' if modo != 'pre' or RE_HEAD.match(txt) or eh_head_tag else modo
            if linhas and linhas[-1]['t'] == 'h' and pend_head is not None and not RE_HEAD.match(txt):
                linhas[-1]['x'] = linhas[-1]['x'] + ' — ' + norm_ws(RE_NOTA.sub('', txt))
                pend_head = None
                continue
            if RE_HEAD.match(txt) or eh_head_tag:
                novo_head(txt, nivel_de(txt) if RE_HEAD.match(txt) else 3, bl.get_text())
                pend_head = True if RE_SO_ROTULO.match(txt) else None
            else:
                # linha centralizada qualquer (ex.: nome de capítulo sem rótulo)
                novo_head(txt, 4)
                pend_head = None
            continue
        # (fontes fora do Portal) nome do capítulo em parágrafo comum, logo depois do rótulo
        if centro_estilo and pend_head and kind == 'p' and linhas and linhas[-1]['t'] == 'h' and len(txt) < 160 and not RE_ART.match(txt) and not RE_HEAD.match(txt) and (txt == txt.upper() or eh_rubrica(bl, txt)):
            linhas[-1]['x'] = linhas[-1]['x'] + ' — ' + norm_ws(RE_NOTA.sub('', txt))
            pend_head = None
            continue
        pend_head = None
        # vários artigos revogados de uma vez ("Arts. 65 e 66 (Revogados...)")
        mg = RE_ARTS_GRUPO.match(txt) if kind == 'p' and modo != 'fim' else None
        if mg:
            n1 = int(mg.group(1).replace('.', ''))
            suf = (mg.group(2) or '').upper()
            aid = ('ADCT-' if adct else (f'x{anexos}-' if modo == 'anexo' else '')) + f'{n1}{suf}'
            base = aid; k = 2
            while aid in ids:
                aid = f'{base}~{k}'; k += 1
            ids[aid] = 1
            corpo = re.sub(r'(\d)\.(?!\d)', r'\1', re.sub(r'^\s*Arts\.?', '', mg.group(0)))
            rot = 'Arts. ' + re.sub(r'\s+', ' ', corpo).strip(' .')
            resto = re.sub(r'^[\s.;:,–\-]+', '', norm_ws(txt[mg.end():]))
            cur = {'t': 'a', 'id': aid, 'r': ('ADCT ' if adct else '') + rot, 'h': '<p>' + resto + '</p>' if resto else ''}
            linhas.append(cur)
            modo = 'corpo'
            continue
        # artigo?
        ra = rotulo_art(bl) if kind == 'p' else None
        if ra:
            aid, rot, _ = ra
            if modo == 'anexo':
                aid = f'x{anexos}-' + aid
            elif adct:
                aid = 'ADCT-' + aid
                rot = 'ADCT ' + rot
            base = aid
            k = 2
            while aid in ids:
                aid = f'{base}~{k}'
                k += 1
            ids[aid] = 1
            h = limpa(corta_chars(bl, ra[2]))
            cur = {'t': 'a', 'id': aid, 'r': rot, 'h': h}
            if pend_rub:
                cur['rb'] = pend_rub
                pend_rub = None
            linhas.append(cur)
            modo = 'corpo'
            continue
        if pend_rub and cur is not None:
            cur['h'] += '<p><b>' + pend_rub + '</b></p>'
        pend_rub = None
        if modo == 'fim':
            continue
        if cur is None:
            continue   # preâmbulo de promulgação e afins
        cur['h'] += limpa(bl)

    # pós-processamento
    out = []
    for l in linhas:
        if l['t'] == 'h':
            out.append(l)
            continue
        h = l['h']
        h = re.sub(r'^\s*<p>\s*(.*?)\s*</p>\s*$', lambda m: '<p>' + m.group(1) + '</p>', h)
        if not h.startswith('<'):
            h = '<p>' + h + '</p>' if h else ''
        h = marca_notas(h)
        l['h'] = h
        if l['t'] == 'a':
            semnota = re.sub(r'<span class="nt">.*?</span>', '', h)
            semrot = re.sub(r'<span class="r">.*?</span>', '', semnota)
            puro = norm_ws(re.sub(r'<[^>]+>', ' ', semnota))
            resto = re.sub(r'[\s.;:,–\-()]+', '', re.sub(r'<[^>]+>', ' ', semrot))
            l['rv'] = 1 if (not resto or re.fullmatch(r'(Revogad[oa]s?|VETAD[OA]S?|Vetad[oa]s?|Suprimid[oa])+', resto, re.I) or (RE_REVOGADO.match(puro) and len(puro) < 120)) else 0
        out.append(l)
    # remove cabeçalhos vazios em sequência no fim
    while out and out[-1]['t'] == 'h':
        out.pop()
    if not any(l['t'] in ('a', 'x', 'p') for l in out):
        txt = marca_notas(limpa(raiz))
        out = [{'t': 'x', 'id': 'texto', 'r': 'Texto', 'h': txt}]
    return out
