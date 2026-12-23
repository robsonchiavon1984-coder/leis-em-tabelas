"""Emendas constitucionais: monta dados/leis/ec*.json e ecr*.json, inclui as normas no catálogo e gera dados/emendas.json
(data e assunto de cada emenda e, artigo por artigo, o que ela altera, acrescenta ou revoga na Constituição, no ADCT ou em outra emenda).

O texto é convertido pelo mesmo js/parser.js da página (opção "emenda"), para a atualização pelo Portal dar o mesmo resultado.
Uso: python3 ferramentas/emendas.py emendas-portal-AAAA-MM-DD.json [navegador]
"""
import asyncio, hashlib, json, re, sys
from pathlib import Path
from playwright.async_api import async_playwright

RAIZ = Path(__file__).resolve().parent.parent
PORTAL = 'https://portaldalegislacao.presidencia.gov.br'
MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split()

# assunto curto de cada emenda (o nome que aparece nas listas)
ASSUNTO = {
 'ec1': 'Remuneração de Deputados Estaduais e Vereadores', 'ec2': 'Antecipação do plebiscito de 1993',
 'ec3': 'Ação declaratória de constitucionalidade, IPMF e tributos', 'ec4': 'Anterioridade eleitoral', 'ec5': 'Gás canalizado',
 'ec6': 'Empresa de pequeno porte e recursos minerais', 'ec7': 'Transporte aéreo, aquático e terrestre', 'ec8': 'Telecomunicações e radiodifusão',
 'ec9': 'Monopólio do petróleo', 'ec10': 'Fundo Social de Emergência (prorrogação até 1997)', 'ec11': 'Professores estrangeiros nas universidades',
 'ec12': 'CPMF', 'ec13': 'Resseguro', 'ec14': 'Ensino fundamental e Fundef', 'ec15': 'Criação de Municípios', 'ec16': 'Reeleição para o Executivo',
 'ec17': 'Fundo Social de Emergência (prorrogação até 1999)', 'ec18': 'Regime constitucional dos militares', 'ec19': 'Reforma Administrativa',
 'ec20': 'Reforma da Previdência de 1998', 'ec21': 'Prorrogação da CPMF (1999)', 'ec22': 'Juizados especiais federais e habeas corpus no STF e no STJ',
 'ec23': 'Ministério da Defesa', 'ec24': 'Fim da representação classista na Justiça do Trabalho', 'ec25': 'Limites de despesa do Legislativo municipal',
 'ec26': 'Moradia como direito social', 'ec27': 'Desvinculação de receitas da União (2000 a 2003)', 'ec28': 'Prescrição trabalhista urbana e rural',
 'ec29': 'Recursos mínimos para a saúde', 'ec30': 'Precatórios (parcelamento em dez anos)', 'ec31': 'Fundo de Combate e Erradicação da Pobreza',
 'ec32': 'Medidas provisórias', 'ec33': 'Contribuições, ICMS e Cide-combustíveis', 'ec34': 'Acumulação de cargos na saúde', 'ec35': 'Imunidade parlamentar',
 'ec36': 'Capital das empresas jornalísticas', 'ec37': 'CPMF, precatórios de pequeno valor e ISS', 'ec38': 'Policiais militares do ex-Território de Rondônia',
 'ec39': 'Contribuição de iluminação pública', 'ec40': 'Sistema financeiro nacional', 'ec41': 'Reforma da Previdência de 2003', 'ec42': 'Reforma tributária de 2003',
 'ec43': 'Recursos para irrigação (prorrogação de 2004)', 'ec44': 'Repasse da Cide-combustíveis aos Estados', 'ec45': 'Reforma do Judiciário',
 'ec46': 'Ilhas com sede de Município', 'ec47': 'Previdência: regras complementares à EC 41', 'ec48': 'Plano Nacional de Cultura',
 'ec49': 'Radioisótopos de meia-vida curta', 'ec50': 'Sessão legislativa e convocação extraordinária', 'ec51': 'Agentes comunitários de saúde: processo seletivo',
 'ec52': 'Coligações eleitorais', 'ec53': 'Fundeb', 'ec54': 'Nacionalidade dos nascidos no estrangeiro', 'ec55': 'Fundo de Participação dos Municípios (dezembro)',
 'ec56': 'Desvinculação de receitas da União (até 2011)', 'ec57': 'Convalidação da criação de Municípios', 'ec58': 'Número de Vereadores e despesa das Câmaras',
 'ec59': 'Ensino obrigatório dos quatro aos dezessete anos', 'ec60': 'Servidores do ex-Território de Rondônia', 'ec61': 'Composição do CNJ',
 'ec62': 'Regime especial de precatórios de 2009', 'ec63': 'Piso e carreira dos agentes comunitários de saúde', 'ec64': 'Alimentação como direito social',
 'ec65': 'Direitos da juventude', 'ec66': 'Divórcio direto', 'ec67': 'Fundo da Pobreza por tempo indeterminado', 'ec68': 'Desvinculação de receitas da União (até 2015)',
 'ec69': 'Defensoria Pública do Distrito Federal', 'ec70': 'Aposentadoria por invalidez do servidor', 'ec71': 'Sistema Nacional de Cultura',
 'ec72': 'Trabalhadores domésticos', 'ec73': 'Tribunais Regionais Federais da 6ª à 9ª Região', 'ec74': 'Autonomia das Defensorias da União e do Distrito Federal',
 'ec75': 'Imunidade tributária da música brasileira', 'ec76': 'Fim do voto secreto na cassação e no veto', 'ec77': 'Acumulação de cargos por militares da saúde',
 'ec78': 'Indenização aos seringueiros', 'ec79': 'Servidores do Amapá e de Roraima (2014)', 'ec80': 'Defensoria Pública', 'ec81': 'Expropriação por trabalho escravo',
 'ec82': 'Segurança viária', 'ec83': 'Zona Franca de Manaus (mais cinquenta anos)', 'ec84': 'Fundo de Participação dos Municípios (julho)',
 'ec85': 'Ciência, tecnologia e inovação', 'ec86': 'Emendas individuais impositivas', 'ec87': 'ICMS nas operações interestaduais', 'ec88': 'Aposentadoria compulsória aos 75 anos',
 'ec89': 'Recursos para irrigação (prorrogação de 2015)', 'ec90': 'Transporte como direito social', 'ec91': 'Janela de desfiliação partidária',
 'ec92': 'Tribunal Superior do Trabalho', 'ec93': 'Desvinculação de receitas (até 2023)', 'ec94': 'Regime especial de precatórios de 2016',
 'ec95': 'Novo Regime Fiscal (teto de gastos)', 'ec96': 'Práticas desportivas com animais', 'ec97': 'Fim das coligações proporcionais e cláusula de desempenho',
 'ec98': 'Servidores do Amapá e de Roraima (2017)', 'ec99': 'Regime especial de precatórios de 2017', 'ec100': 'Emendas de bancada impositivas',
 'ec101': 'Acumulação de cargos por militares estaduais', 'ec102': 'Exploração de petróleo, orçamento e teto de gastos', 'ec103': 'Reforma da Previdência',
 'ec104': 'Polícias penais', 'ec105': 'Transferências especiais por emendas individuais', 'ec106': 'Regime fiscal extraordinário da pandemia',
 'ec107': 'Adiamento das eleições municipais de 2020', 'ec108': 'Fundeb permanente', 'ec109': 'Ajuste fiscal e auxílio emergencial', 'ec110': 'Convalidação de atos administrativos no Tocantins',
 'ec111': 'Reforma eleitoral de 2021', 'ec112': 'Fundo de Participação dos Municípios (setembro)', 'ec113': 'Precatórios e Novo Regime Fiscal', 'ec114': 'Limite de pagamento de precatórios',
 'ec115': 'Proteção de dados pessoais', 'ec116': 'IPTU de templos em imóveis alugados', 'ec117': 'Participação política das mulheres', 'ec118': 'Radioisótopos para pesquisa e uso médicos',
 'ec119': 'Mínimo da educação em 2020 e 2021', 'ec120': 'Agentes de saúde e de combate às endemias: vencimentos', 'ec121': 'Incentivos à tecnologia da informação e aos semicondutores',
 'ec122': 'Idade máxima para nomeação em tribunais', 'ec123': 'Estado de emergência dos combustíveis e auxílios', 'ec124': 'Piso salarial da enfermagem',
 'ec125': 'Relevância da questão federal no recurso especial', 'ec126': 'Transição de governo e orçamento de 2023', 'ec127': 'Custeio do piso da enfermagem',
 'ec128': 'Vedação de encargo sem fonte de custeio', 'ec129': 'Permissões lotéricas', 'ec130': 'Permuta entre juízes de tribunais diferentes', 'ec131': 'Perda da nacionalidade brasileira',
 'ec132': 'Reforma Tributária', 'ec133': 'Candidaturas de pessoas pretas e pardas e débitos partidários', 'ec134': 'Eleição nos Tribunais de Justiça', 'ec135': 'Ajuste fiscal de 2024',
 'ec136': 'Precatórios e previdência de Estados e Municípios', 'ec137': 'Imunidade de IPVA para veículos antigos', 'ec138': 'Acumulação de cargo de professor',
 'ec139': 'Tribunais de Contas como órgãos permanentes', 'ec140': 'Aposentadoria dos agentes de saúde e de combate às endemias', 'ec141': 'Jornada de 40 horas e dois dias de repouso',
 'ec142': 'Segurança pública', 'ec143': 'Transparência remuneratória, precatórios e governança fiscal',
 'ecr1': 'Fundo Social de Emergência', 'ecr2': 'Convocação de titulares de órgãos pelo Congresso', 'ecr3': 'Nacionalidade', 'ecr4': 'Inelegibilidades: probidade e moralidade',
 'ecr5': 'Mandato presidencial de quatro anos', 'ecr6': 'Renúncia de parlamentar em processo de cassação'}


# epígrafe do Portal com data errada: a EC 110 traz a data da EC 109; a assinatura ("Brasília, em 12 de julho de 2021"), o DOU (13.7.2021) e
# o quadro do próprio Portal dizem 12/7/2021
EPIGRAFE = {'ec110': 'EMENDA CONSTITUCIONAL Nº 110, DE 12 DE JULHO DE 2021'}


def ident(p):
    m = re.match(r'(emc|ecr)0*(\d+)\.htm$', p.rsplit('/', 1)[1])
    return ('ec' if m[1] == 'emc' else 'ecr') + m[2]


def data_de(epi, quadro):
    """data da emenda: da epígrafe ou, quando a página não a traz (EC 11 a 15), do quadro do Portal ("11, de 30.4.1996")"""
    m = re.search(r'DE\s+(\d{1,2})\s*[º°]?\s+DE\s+([A-ZÇ]+)\s+DE\s+(\d{4})', epi.upper())
    if m:
        return f'{m[3]}-{MESES.index(m[2].lower()) + 1:02d}-{int(m[1]):02d}'
    m = re.search(r'(\d{1,2})\s*[º°]?\.(\d{1,2})\.(\d{4})', quadro)
    return f'{m[3]}-{int(m[2]):02d}-{int(m[1]):02d}'


async def converte(res, navegador):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=navegador, args=['--no-sandbox', '--proxy-server=http://127.0.0.1:9'])
        pg = await b.new_page()
        await pg.add_script_tag(path=str(RAIZ / 'js/parser.js'))
        await pg.add_script_tag(path=str(RAIZ / 'js/emendas-mapa.js'))
        linhas = {ident(k): await pg.evaluate('h => Parser.parse(h, { emenda: true })', v['html']) for k, v in res.items()}
        muda = await pg.evaluate('L => Object.fromEntries(Object.entries(L).map(([i, ls]) => [i, ls.map(l => [l.id, EmendasMapa.muda(l.h).map(x => [x.doc, x.art, x.rv ? 1 : 0])])]))', linhas)
        await b.close()
    return linhas, muda


def main():
    fonte = json.load(open(sys.argv[1], encoding='utf-8'))
    navegador = sys.argv[2] if len(sys.argv) > 2 else '/usr/bin/google-chrome'
    res, col = fonte['res'], fonte['coletadoEm'][:10]
    quadro = {q[0]: q for q in fonte['quadro']}
    linhas, muda = asyncio.run(converte(res, navegador))
    cat = json.load(open(RAIZ / 'dados/catalogo.json', encoding='utf-8'))
    atual = {l['id']: l for l in cat['leis']}

    # artigos da Constituição e do ADCT, com o id da linha em cf.json ("97~2")
    ids, adct, notas = {'cf': {}, 'adct': {}}, False, []
    for l in json.load(open(RAIZ / 'dados/leis/cf.json', encoding='utf-8'))['linhas']:
        if l['t'] == 'h' and 'ATO DAS DISPOSI' in l['x'].upper():
            adct = True
        if l['t'] == 'a':
            a = re.sub(r'~\d+$|^ADCT-', '', l['id'])
            ids['adct' if adct else 'cf'][a] = l['id']
            for nt in re.findall(r'<span class="nt">(.*?)</span>', l['h']):
                for m in re.finditer(r'(Vide\s+)?Emendas?\s+Constituciona(?:l|is)\s+(de\s+Revis[ãa]o\s+)?n?\s*[º°o.]*\s*(\d+)', nt, re.I):
                    notas.append((('ecr' if m[2] else 'ec') + m[3], 'adct' if adct else 'cf', a, bool(m[1])))

    # rubrica dos artigos com regra própria (os que alteram, revogam ou tratam da vigência têm rubrica automática, em js/emendas.js)
    rub = {}
    for x in open(RAIZ / 'ferramentas/emendas-rubricas.txt', encoding='utf-8'):
        if x.strip() and not x.startswith('#'):
            e, a, r = x.rstrip('\n').split(' ', 2)
            rub.setdefault(e, {})[a] = r
    for e, rs in rub.items():
        for a in rs:
            if not any(l['t'] == 'a' and l['id'] == a for l in linhas.get(e, [])):
                print('RUBRICA SEM ARTIGO', e, a)

    novos, mapa = [], {}
    for k, v in res.items():
        i = ident(k)
        q = quadro.get(k.rsplit('/', 1)[1], ['', '', ''])
        epi = EPIGRAFE.get(i) or v.get('epigrafe') or ''
        dt = data_de(epi, q[1])
        rev = i.startswith('ecr')
        n = re.sub(r'\D', '', i)
        if not epi:
            a, m, d = dt.split('-')
            epi = f'EMENDA CONSTITUCIONAL Nº {n}, DE {int(d)}{"º" if d == "01" else ""} DE {MESES[int(m) - 1].upper()} DE {a}'
        nome = f'{"ECR" if rev else "EC"} {n}/{dt[:4]} — {ASSUNTO[i]}'
        ementa = re.sub(r'\s+', ' ', v['ementa']).strip()
        # o que muda: "cf:40", "adct:97", "ec20:9"; "*" revoga
        mp = {}
        for aid, xs in muda[i]:
            if xs:
                for d, a, rv in xs:
                    if d in ids and a not in ids[d]:
                        print('NÃO EXISTE NA CONSTITUIÇÃO', i, aid, d, a)
                mp[aid] = [f'{d}:{a}' + ('*' if rv else '') for d, a, rv in xs]
        todos = {x.rstrip('*') for xs in mp.values() for x in xs}
        # notas da Constituição "(Vide Emenda...)": a emenda trata do artigo sem mudar o texto ("~")
        for e, d, a, vide in notas:
            ch = f'{d}:{a}'
            if e == i and ch not in todos:
                todos.add(ch)
                txt = [(l['id'], re.sub(r'<[^>]+>', '', l['h'])) for l in linhas[i] if l['t'] == 'a']
                rx = rf'\bart(?:s|igos?)?\.?\s*(?:\d+[º°]?(?:-[A-Z])?\s*(?:,|e|a)\s*)*{re.escape(a)}(?![\d-])'
                onde = next((x for x, t in txt if re.search(rx + (r'[^.;]{0,60}(?:Ato das|ADCT)' if d == 'adct' else r'[^.;]{0,60}Constitui'), t)), None) \
                    or next((x for x, t in txt if re.search(rx, t)), txt[0][0])
                mp.setdefault(onde, []).append(ch + '~')
                if not vide:
                    print('NOTA SEM CORRESPONDÊNCIA NO TEXTO DA EMENDA', i, ch)
        mapa[i] = {'d': dt, 'm': mp}
        if i in rub:
            mapa[i]['r'] = rub[i]
        if i in atual:      # já estava no acervo (EC 103 e EC 132): o texto fica como está
            l = atual[i]
            if l['d'] != 'constitucional' and 'constitucional' not in l['tb']:
                l['tb'].append('constitucional')
            if l['url'].endswith(k):
                doc = json.load(open(RAIZ / f'dados/leis/{i}.json', encoding='utf-8'))
                if doc['col'] < col and not l.get('ec'):
                    continue
        doc = {'id': i, 'nome': nome, 'epi': epi, 'ementa': ementa, 'url': PORTAL + v['u'], 'col': col, 'linhas': linhas[i]}
        s = json.dumps(doc, ensure_ascii=False, separators=(',', ':'))
        (RAIZ / f'dados/leis/{i}.json').write_text(s, encoding='utf-8')
        novos.append({'id': i, 'nome': nome, 'd': 'constitucional', 'tb': [], 'e': '', 'url': doc['url'], 'col': col, 'epi': epi, 'ementa': ementa,
                      'n': sum(l['t'] == 'a' for l in linhas[i]), 'h': hashlib.sha1(s.encode()).hexdigest()[:12], 'kb': round(len(s.encode()) / 1024), 'ec': 1})
    ordem = lambda l: (l['id'].startswith('ecr'), int(re.sub(r'\D', '', l['id'])))
    novos.sort(key=ordem)
    tira = {l['id'] for l in novos}
    leis = [l for l in cat['leis'] if l['id'] not in tira]
    fim = max(i for i, l in enumerate(leis) if l['d'] == 'constitucional') + 1
    cat['leis'] = leis[:fim] + novos + leis[fim:]
    (RAIZ / 'dados/catalogo.json').write_text(json.dumps(cat, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    mapa = dict(sorted(mapa.items(), key=lambda x: ordem({'id': x[0]})))
    (RAIZ / 'dados/emendas.json').write_text(json.dumps({'col': col, 'ec': mapa}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('normas no catálogo', len(cat['leis']), '| emendas novas', len(novos), '| emendas no quadro', len(mapa), '| artigos', sum(l['n'] for l in novos))


if __name__ == '__main__':
    main()
