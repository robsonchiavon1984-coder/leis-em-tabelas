"""Normas que não estão no Portal da Legislação (CNJ, ALESC, ANATEL, ANEEL, TSE)
e algumas do Portal recolhidas à parte. Entram no catálogo pelo build.py."""
import json, gzip, re, os
from parser import parse

ARQ = '/home/claude/col/leis-complementar-2026-12-17.json.gz'

# (coleção, chave na coleção, id, nome, disciplina, editais, chave no Radar, outras disciplinas)
NORMAS = [
    ('cnj', 100, 'rescnj75', 'Resolução CNJ 75/2009 — Concursos da magistratura', 'cnj', 'RSF', None, []),
    ('cnj', 156, 'rescnj125', 'Resolução CNJ 125/2010 — Tratamento adequado de conflitos', 'cnj', 'RSF', None, []),
    ('cnj', 4986, 'rescnj492', 'Resolução CNJ 492/2023 — Julgamento com perspectiva de gênero', 'cnj', 'RSF', 'rescnj492', []),
    ('cnj', 5860, 'rescnj598', 'Resolução CNJ 598/2024 — Julgamento com perspectiva racial', 'cnj', 'RSF', 'rescnj598', []),
    ('cnj', 2234, 'rescnj213', 'Resolução CNJ 213/2015 — Audiência de custódia', 'cnj', 'SF', 'rescnj213', ['procpenal']),
    ('cnj', 3015, 'rescnj295', 'Resolução CNJ 295/2019 — Autorização de viagem de crianças e adolescentes', 'cnj', 'S', 'rescnj295', ['eca']),
    ('cnj', 4503, 'rescnj452', 'Resolução CNJ 452/2022 — Altera a Res. 35/2007 (atos notariais extrajudiciais)', 'cnj', 'RS', 'rescnj452', []),
    ('cnj', 179, 'rescnj35', 'Resolução CNJ 35/2007 — Inventário, partilha, separação e divórcio extrajudiciais', 'cnj', 'RS', None, ['civil']),
    ('cnj', 5172, 'rescnj510', 'Resolução CNJ 510/2023 — Comissões de soluções fundiárias', 'cnj', 'R', 'rescnj510', []),
    ('cnj', 5243, 'provcnj149', 'Provimento CNJ 149/2023 — Código Nacional de Normas (foro extrajudicial)', 'cnj', 'RS', 'provcnj149', []),
    ('cnj', 6151, 'provcnj195', 'Provimento CNJ 195/2025 — Altera o Código Nacional de Normas', 'cnj', 'R', 'provcnj195', []),
    ('cnj', 1640, 'rescnj165', 'Resolução CNJ 165/2012 — Atendimento ao adolescente em conflito com a lei', 'cnj', '', 'rescnj165', ['eca']),
    ('cnj', 4883, 'rescnj484', 'Resolução CNJ 484/2022 — Reconhecimento de pessoas', 'cnj', '', 'rescnj484', ['procpenal']),
    ('cnj', 6001, 'rescnj615', 'Resolução CNJ 615/2025 — Inteligência artificial no Judiciário', 'cnj', '', 'rescnj615', []),
    ('cnj', 4190, 'rescnj427', 'Resolução CNJ 427/2021', 'cnj', '', 'rescnj427', []),
    ('cnj', 4740, 'reccnj134', 'Recomendação CNJ 134/2022 — Precedentes', 'cnj', '', 'reccnj134', ['proccivil']),
    ('cnj', 3949, 'reccnj98', 'Recomendação CNJ 98/2021', 'cnj', '', 'reccnj98', []),
    ('cnj', 127, 'rescnj60', 'Resolução CNJ 60/2008 — Código de Ética da Magistratura Nacional', 'humanistica', 'RSF', 'rescnj60', ['cnj']),
    ('alesc', 52785, 'cesc', 'Constituição do Estado de Santa Catarina', 'sc', 'S', 'cesc', []),
    ('alesc', 15496, 'sclc339', 'LC SC 339/2006 — Divisão e Organização Judiciárias', 'sc', 'S', 'sclc339', []),
    ('alesc', 15714, 'sclc367', 'LC SC 367/2006 — Estatuto da Magistratura de SC', 'sc', 'S', 'sclc367', []),
    ('alesc', 16360, 'sclc413', 'LC SC 413/2008 — Cargos da Magistratura de SC', 'sc', 'S', 'sclc413', []),
    ('alesc', 7963, 'sc6745', 'Lei SC 6.745/1985 — Estatuto dos Servidores Públicos Civis de SC', 'sc', 'S', 'sc6745', []),
    ('alesc', 16358, 'sclc412', 'LC SC 412/2008 — Regime Próprio de Previdência de SC', 'sc', 'S', 'sclc412', []),
    ('alesc', 17152, 'sclc491', 'LC SC 491/2010 — Processo administrativo disciplinar', 'sc', 'S', 'sclc491', []),
    ('alesc', 16949, 'sclc465', 'LC SC 465/2009 — Tribunal Administrativo Tributário', 'sc', 'S', 'sclc465', []),
    ('alesc', 11810, 'sc10297', 'Lei SC 10.297/1996 — ICMS', 'sc', 'S', 'sc10297', ['tributario']),
    ('alesc', 5049, 'sc3938', 'Lei SC 3.938/1966 — Normas de administração tributária', 'sc', 'S', 'sc3938', ['tributario']),
    ('alesc', 14818, 'sc13136', 'Lei SC 13.136/2004 — ITCMD', 'sc', 'S', 'sc13136', ['tributario']),
    ('alesc', 16618, 'sc14675', 'Lei SC 14.675/2009 — Código Estadual do Meio Ambiente', 'sc', 'S', 'sc14675', ['ambiental']),
    ('alesc', 18811, 'sc16342', 'Lei SC 16.342/2014 — Altera o Código Estadual do Meio Ambiente', 'sc', 'S', 'sc16342', ['ambiental']),
    ('alesc', 20141, 'sc17492', 'Lei SC 17.492/2018 — Parcelamento do solo', 'sc', 'S', 'sc17492', []),
    ('anatel', 'anatel765', 'resanatel765', 'Resolução ANATEL 765/2023 — Regulamento Geral de Direitos do Consumidor de Telecomunicações', 'consumidor', 'RS', 'resanatel765', []),
    ('anatel', 'anatel632', 'resanatel632', 'Resolução ANATEL 632/2014 — RGC anterior (revogada pela 765/2023)', 'consumidor', 'S', 'resanatel632', []),
    ('aneel', 'aneel1000', 'resaneel1000', 'Resolução Normativa ANEEL 1.000/2021 — Distribuição de energia elétrica', 'consumidor', 'RS', 'resaneel1000', []),
    ('tse', 'tse23610', 'restse23610', 'Resolução TSE 23.610/2019 — Propaganda eleitoral', 'eleitoral', '', 'restse23610', []),
]

RE_ORD_S = re.compile(r'<(s|strike)\b[^>]*>\s*([º°ªo])\s*</\1>', re.I)


def prepara(html, colec=''):
    # no texto da ALESC o ordinal vem marcado como riscado: <s>º</s>
    html = RE_ORD_S.sub(lambda m: 'º' if m.group(2) in 'º°o' else 'ª', html)
    if colec == 'alesc':
        # títulos da ALESC: <div class="capitulo"><p>CAPÍTULO I</p><p>DISPOSIÇÕES GERAIS</p></div>
        from bs4 import BeautifulSoup
        sp = BeautifulSoup(html, 'lxml')
        for dv in sp.find_all('div'):
            cls = ' '.join(dv.get('class') or []).strip().lower()
            if cls in ('parte', 'livro', 'titulo', 'capitulo', 'secao', 'subsecao', 'título', 'capítulo', 'seção', 'subseção'):
                partes = [re.sub(r'\s+', ' ', p.get_text(' ')).strip() for p in dv.find_all('p')]
                partes = [x for x in partes if x]
                if partes:
                    h = sp.new_tag('h3')
                    h.string = ' — '.join(partes)
                    dv.replace_with(h)
        html = str(sp.body or sp)
    return html


def limpa_vazios(linhas):
    """Redação antiga riscada deixa um artigo vazio antes da redação atual (Art. 25 / Art. 25~2)."""
    txt = lambda h: re.sub(r'<span class="nt">.*?</span>', '', h or '')
    vazio = lambda l: not re.sub(r'<[^>]+>|\s|[.;:,–\-]', '', re.sub(r'<span class="r">.*?</span>', '', txt(l.get('h'))))
    por_id = {l['id']: l for l in linhas if l['t'] == 'a'}
    fora = set()
    for l in linhas:
        if l['t'] == 'a' and l['id'].endswith('~2'):
            base = l['id'][:-2]
            b = por_id.get(base)
            if b is not None and vazio(b):
                fora.add(id(b))
                l['id'] = base
    out = [l for l in linhas if id(l) not in fora]
    return out


def anexos_sem_titulo(linhas):
    """Numeração que recomeça (anexo sem título reconhecível): ids 'bN-' e um título antes."""
    out = []
    for l in linhas:
        m = re.match(r'^(.*)~(\d+)$', l['id']) if l['t'] == 'a' else None
        if m:
            n = int(m.group(2)) - 1
            if m.group(1) == '1':
                out.append({'t': 'h', 'n': 2, 'x': 'Anexo (numeração própria)'})
            l['id'] = f'b{n}-{m.group(1)}'
        out.append(l)
    return out


def reinicio(linhas):
    """Ato que aprova um código ou regulamento com numeração própria (ex.: Código de Ética da
    Magistratura): os artigos do ato viram "Res. Art. N" e os do código ficam com a numeração dele."""
    arts = [l for l in linhas if l['t'] == 'a']
    ids = [a['id'] for a in arts]
    if '1~2' not in ids:
        return linhas
    k = ids.index('1~2')
    if any('~' in i and not i.endswith('~2') for i in ids[k:]) or any('~' in i for i in ids[:k]) or k > len(ids) - k:
        return linhas
    for a in arts[:k]:
        a['id'] = 'res-' + a['id']
        a['r'] = 'Res. ' + a['r']
    for a in arts[k:]:
        a['id'] = a['id'].replace('~2', '')
    return linhas


def unicos(linhas):
    linhas = [l for l in linhas if l['t'] != 'h' or (l.get('x') or '').strip(' —-.')]
    vistos = {}
    for l in linhas:
        if l['t'] == 'h':
            continue
        b = l['id']
        if b in vistos:
            vistos[b] += 1
            l['id'] = f'{b}~{vistos[b]}'
        else:
            vistos[b] = 1
    return linhas


ANEXOS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'anexos')
AVISO_ANEXO = {'d57663': 'O Anexo I (Lei Uniforme), o Anexo II (reservas) e a Convenção sobre conflitos de leis não estão em texto no Portal da Legislação, só no PDF digitalizado do DOU de 31/1/1966. Foram incluídos a partir de transcrição, conferida por leitura óptica com esse PDF: o conteúdo coincide; a grafia está atualizada (ex.: “têrmo” → “termo”, “um ano” → “1 (um) ano”). A Convenção relativa ao imposto do selo não foi incluída.'}


def anexos_fixos(itens):
    """Acrescenta anexos que o Portal só publica em PDF (linhas marcadas com fx: a atualização pelo Portal as mantém)."""
    for idn, aviso in AVISO_ANEXO.items():
        arq = os.path.join(ANEXOS, idn + '.json')
        if idn not in itens or not os.path.exists(arq):
            print('anexos: faltando', idn)
            continue
        extra = json.load(open(arq))['linhas']
        lin = [l for l in itens[idn]['_linhas'] if not l.get('fx')]
        ids = {l['id'] for l in lin if l['t'] != 'h'}
        assert not ids & {l['id'] for l in extra if l['t'] != 'h'}, 'anexo com id repetido'
        itens[idn]['_linhas'] = lin + extra
        itens[idn]['aviso'] = aviso


def adiciona(itens, usos, ed_ordem='RSF'):
    anexos_fixos(itens)
    if not os.path.exists(ARQ):
        print('complementar: arquivo não encontrado')
        return
    dados = json.load(gzip.open(ARQ, 'rt', encoding='utf-8'))
    col = dados['coletadoEm'][:10]
    C = dados['col']
    por = {}
    for k, lista in C.items():
        if isinstance(lista, dict):
            for kk, v in lista.items():
                por[(k, kk)] = v
        else:
            for v in lista:
                por[(k, v['id'])] = v
    for colec, chave, idn, nome, d, eds, rk, tb in NORMAS:
        v = por.get((colec, chave))
        if not v:
            print('complementar: falta', idn)
            continue
        html = prepara(v.get('html') or v.get('doc') or '', colec)
        linhas = parse(html, adct_auto=(idn == 'cesc'), centro_estilo=True)
        aviso = ''
        if not any(l['t'] == 'a' for l in linhas):
            l2 = parse(html, adct_auto=(idn == 'cesc'), centro_estilo=True, manter_del=True)
            if any(l['t'] == 'a' for l in l2):
                linhas = l2
                aviso = 'Todo o texto desta norma aparece riscado no site oficial (norma revogada). Mantido para estudo.'
        linhas = unicos(anexos_sem_titulo(reinicio(limpa_vazios(linhas))))
        e = set(eds)
        tbs = list(tb)
        for ed, dk in usos.get(rk, []) if rk else []:
            e.add(ed)
            if dk and dk != d and dk not in tbs:
                tbs.append(dk)
        url = v.get('u') or ''
        if colec == 'portal':
            url = 'https://portaldalegislacao.presidencia.gov.br' + url
        epi = v.get('epigrafe') or v.get('ident') or v.get('titulo') or v.get('title') or ''
        epi = re.sub(r'\s*[—-]\s*(Presidência da República|Tribunal Superior Eleitoral)$', '', epi)
        epi = re.sub(r'^Anatel - ', '', epi)
        ementa = v.get('ementa') or ''
        if colec == 'cnj' and v.get('situacao'):
            ementa = (ementa + ' (Situação no CNJ: ' + v['situacao'] + '.)').strip()
        arts = [l for l in linhas if l['t'] == 'a']
        dups = sum('~' in a['id'] for a in arts)
        print(f'complementar: {idn:14} {len(arts):4} artigos, {dups} repetidos — {nome[:60]}')
        itens[idn] = {'id': idn, 'nome': nome, 'd': d, 'tb': tbs, 'e': ''.join(sorted(e, key=ed_ordem.index)), 'url': url, 'col': col,
                      'epi': epi, 'ementa': ementa, '_linhas': linhas}
        if aviso:
            itens[idn]['aviso'] = aviso
