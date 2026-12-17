"""Monta dados/catalogo.json e dados/leis/<id>.json a partir das coletas oficiais."""
import json, gzip, re, os, sys, hashlib, glob
sys.path.insert(0, '/home/claude/lt')
from parser import parse

OUT = '/home/claude/leis-em-tabelas/dados'
os.makedirs(OUT + '/leis', exist_ok=True)

DISC = [  # chave, nome, grupo, nome no OpeLegis
    ('constitucional', 'Direito Constitucional', 'publico', 'Constitucional'),
    ('administrativo', 'Direito Administrativo', 'publico', 'Administrativo'),
    ('civil', 'Direito Civil', 'privado', 'Civil'),
    ('proccivil', 'Direito Processual Civil', 'privado', 'Processual Civil'),
    ('consumidor', 'Consumidor e Econômico', 'privado', 'Consumidor e Econômico'),
    ('eca', 'Criança e Adolescente', 'privado', 'Criança e Adolescente'),
    ('empresarial', 'Direito Empresarial', 'privado', 'Empresarial'),
    ('penal', 'Direito Penal', 'penal', 'Penal'),
    ('procpenal', 'Processo Penal e Execução', 'penal', 'Processual Penal e Execução'),
    ('eleitoral', 'Direito Eleitoral', 'publico', 'Eleitoral'),
    ('tributario', 'Tributário e Financeiro', 'publico', 'Tributário e Financeiro'),
    ('previdenciario', 'Direito Previdenciário', 'publico', 'Previdenciário'),
    ('ambiental', 'Direito Ambiental', 'publico', 'Ambiental'),
    ('internacional', 'Direito Internacional', 'publico', 'Internacional Público e Privado'),
    ('dh', 'Direitos Humanos', 'publico', 'Direitos Humanos'),
    ('humanistica', 'Magistratura e Formação Humanística', 'publico', 'Magistratura e Formação Humanística'),
    ('cnj', 'Resoluções e Provimentos do CNJ', 'publico', 'Resoluções e Provimentos do CNJ'),
    ('sc', 'Legislação Estadual de SC', 'publico', 'Legislação Estadual — SC'),
    ('rs', 'Legislação Estadual do RS', 'publico', 'Legislação Estadual — RS'),
]
OG2K = {d[3]: d[0] for d in DISC}
RADAR2K = {
    'Direito Civil': 'civil', 'Direito Processual Civil': 'proccivil', 'Direito do Consumidor': 'consumidor',
    'Direito Econômico e de Proteção ao Consumidor': 'consumidor', 'Direito da Criança e do Adolescente': 'eca',
    'Direito Penal': 'penal', 'Direito Processual Penal': 'procpenal', 'Direito Constitucional': 'constitucional',
    'Direito Eleitoral': 'eleitoral', 'Direito Empresarial': 'empresarial', 'Direito Tributário': 'tributario',
    'Direito Financeiro e Tributário': 'tributario', 'Direito Ambiental': 'ambiental', 'Direito Administrativo': 'administrativo',
    'Noções Gerais de Direito e Formação Humanística': 'humanistica', 'Direitos Humanos': 'dh',
    'Direito Previdenciário': 'previdenciario', 'Direito Internacional Público e Privado': 'internacional'}
ED2K = {'tjrs': 'R', 'tjsc': 'S', 'trf5': 'F'}


def stem(p):
    """chave canônica de um endereço do Planalto/Portal."""
    p = p.lower().split('#')[0].split('?')[0]
    p = re.sub(r'^.*?/ccivil_03/', '', p)
    p = re.sub(r'^/?ccivil_03/', '', p)
    f = p.rsplit('/', 1)[-1]
    f = re.sub(r'\.html?$', '', f)
    f = re.sub(r'(compilad[oa]|cons|orig)$', '', f)
    f = f.replace('.', '')
    pasta = p.rsplit('/', 1)[0] if '/' in p else ''
    return pasta.split('/')[0] + ':' + f


def lid(p):
    """id curto e estável da norma."""
    p = p.lower()
    if 'constituicao/constituicao' in p:
        return 'cf'
    f = re.sub(r'\.html?$', '', p.rsplit('/', 1)[-1])
    f = re.sub(r'(compilad[oa]|cons|orig)$', '', f).replace('.', '')
    m = re.match(r'^(l|lcp|del|d|emc|dpl|mpv)?0*(\d+)', f)
    if 'mpv/' in p:
        return 'mp' + re.sub(r'\D', '', f)
    if not m:
        return re.sub(r'[^a-z0-9]', '', f)
    pre, num = m.group(1) or '', m.group(2)
    if 'dpl' in f:
        return 'd' + num
    pre = {'l': 'l', 'lcp': 'lc', 'del': 'dl', 'd': 'd', 'emc': 'ec', '': 'd' if '/decreto' in p else 'l'}.get(pre, pre)
    if pre == 'l' and '/lcp/' in p:
        pre = 'lc'
    return pre + num


def main():
    portal = json.load(gzip.open('/mnt/user-data/uploads/Downloads/leis-portal-2026-12-17.json.gz', 'rt', encoding='utf-8'))
    col_portal = portal['coletadoEm'][:10]
    R = portal['res']
    por_stem = {}
    for k, v in R.items():
        por_stem.setdefault(stem(k), []).append((k, v))
    og = json.load(open('/home/claude/lt/legis_disc.json'))
    radar = json.load(open('/home/claude/radar_D.json'))

    itens = {}   # id -> registro

    def escolhe(st):
        cands = por_stem.get(st) or []
        melhor = None
        for k, v in cands:
            linhas = parse(v['html'], adct_auto=('constituicao/constituicao' in k))
            arts = [l for l in linhas if l['t'] == 'a']
            dups = sum('~' in a['id'] for a in arts)
            nota = (dups, 0 if re.search(r'compilad|cons', k) else 1, -len(arts))
            if melhor is None or nota < melhor[0]:
                melhor = (nota, k, v, linhas)
        return melhor

    def add(idn, nome, disc, ed, fonte_path, extra_disc=None):
        st = stem(fonte_path)
        if idn in itens:
            it = itens[idn]
            for e in ed:
                if e not in it['e']:
                    it['e'] += e
            if disc and disc != it['d'] and disc not in it['tb']:
                it['tb'].append(disc)
            return True
        m = escolhe(st)
        if not m:
            return False
        _, k, v, linhas = m
        arts = [l for l in linhas if l['t'] == 'a']
        aviso = ''
        if not arts:
            l2 = parse(v['html'], adct_auto=('constituicao/constituicao' in k), manter_del=True)
            if [l for l in l2 if l['t'] == 'a']:
                linhas = l2
                aviso = 'No Portal da Legislação, todo o texto desta norma aparece riscado, o que costuma indicar revogação. Conferir a vigência antes de estudar.'
                print('TEXTO RISCADO', idn, k)
            else:
                print('SEM ARTIGOS', idn, k)
        itens[idn] = {'id': idn, 'nome': nome, 'd': disc, 'tb': [], 'e': ''.join(sorted(set(ed), key='RSF'.index)),
                      'url': 'https://portaldalegislacao.presidencia.gov.br' + v['u'], 'col': col_portal,
                      'epi': v.get('epigrafe') or v.get('title') or '', 'ementa': v.get('ementa') or '',
                      '_linhas': linhas}
        if aviso:
            itens[idn]['aviso'] = aviso
        return True

    faltam = []
    for d in og:
        dk = OG2K[d['n']]
        for x in d['l']:
            if x['p'].startswith('http'):
                continue
            idn = lid(x['p'])
            nome = re.sub(r'\s*\((pesquisar|AL-RS)[^)]*\)\s*$', '', x['t'])
            if not add(idn, nome, dk, x['e'], '/ccivil_03/' + x['p']):
                faltam.append(('og', x['t'], x['p']))

    # normas do Radar que não estão no OpeLegis
    usos = {}
    for e in radar['editais']:
        if e['id'] not in ED2K:
            continue
        for dd in e['disc']:
            k2 = RADAR2K.get(dd['d'])
            for l in dd['leis']:
                usos.setdefault(l[0], []).append((ED2K[e['id']], k2))
    T = {'LEI': 'Lei', 'LC': 'LC', 'DL': 'DL', 'DEC': 'Decreto', 'MP': 'MP', 'EC': 'EC', 'CF': ''}
    for k, l in radar['leis'].items():
        if k not in usos or not l.get('url') or '/ccivil_03/' not in l['url']:
            continue
        p = re.search(r'/ccivil_03/[^?#]+', l['url']).group(0)
        if p.endswith('.doc'):
            p = p.replace('anexo/', '').replace('-consolidada.doc', '.htm')
        idn = lid(p)
        eds = ''.join(sorted({u[0] for u in usos[k]}, key='RSF'.index))
        discs = [u[1] for u in usos[k] if u[1]]
        if idn in itens:
            add(idn, None, discs[0] if discs else None, eds, p)
            for dk in discs:
                add(idn, None, dk, '', p)
            continue
        cont = {}
        for dk in discs:
            cont[dk] = cont.get(dk, 0) + 1
        dk = max(cont, key=cont.get) if cont else 'humanistica'
        num = f"{l['n']:,}".replace(',', '.') if isinstance(l.get('n'), int) and l['n'] >= 1000 else str(l.get('n') or '')
        nome = (f"{T.get(l['t'], l['t'])} {num}/{l.get('y')}" if l.get('n') else l['nome'])
        nome = nome + ' — ' + re.sub(r'\s*—\s*VERIFICAR$', '', l['nome']) if l.get('n') else nome
        if not add(idn, nome, dk, eds, p):
            faltam.append(('radar', l['nome'], p))
        else:
            for d2 in discs:
                add(idn, None, d2, '', p)

    # normas de outros sites (CNJ, ALESC, ANATEL, ANEEL, TSE) e do Portal recolhidas à parte
    import complementar
    complementar.adiciona(itens, usos)

    # grava
    cat = []
    for idn, it in itens.items():
        linhas = it.pop('_linhas')
        arts = [l for l in linhas if l['t'] == 'a']
        doc = {'id': idn, 'nome': it['nome'], 'epi': it['epi'], 'ementa': it['ementa'], 'url': it['url'], 'col': it['col'], 'linhas': linhas}
        if it.get('aviso'):
            doc['aviso'] = it['aviso']
        s = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
        open(f'{OUT}/leis/{idn}.json', 'w', encoding='utf-8').write(s)
        it['n'] = len(arts)
        it['h'] = hashlib.sha1(s.encode()).hexdigest()[:12]
        it['kb'] = round(len(s.encode()) / 1024)
        it['tb'] = [x for x in it['tb'] if x != it['d']]
        cat.append(it)
    ordem = {d[0]: i for i, d in enumerate(DISC)}
    cat.sort(key=lambda x: (ordem.get(x['d'], 99)))
    catalogo = {'versao': col_portal, 'disciplinas': [{'k': d[0], 'nome': d[1], 'g': d[2]} for d in DISC], 'leis': cat,
                'faltam': [{'origem': a, 'nome': b, 'url': c} for a, b, c in faltam]}
    json.dump(catalogo, open(f'{OUT}/catalogo.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('normas', len(cat), 'faltam', len(faltam))
    for f in faltam:
        print('  FALTA', f)


if __name__ == '__main__':
    main()
