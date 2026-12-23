/* =====================================================================
   Leis em Tabelas — remissões entre artigos
   Acha, no texto oficial de um artigo, as referências a outros artigos
   ("nos prazos a que aludem os arts. 205 e 206", "o disposto no artigo
   antecedente", "art. 1.046 do Código de Processo Civil") e devolve:
   o texto com cada referência em link, as remissões que saem de cada
   artigo e, na mesma lei, os artigos que são citados por outros.
   Não muda o texto guardado: os links são postos só na hora de mostrar.
   Fica de fora o texto entre aspas (alterações que uma lei faz em
   outra) e as notas do Portal ("Redação dada pela Lei...").
   Funciona no navegador e no Node (para gerar o índice entre leis).
   ===================================================================== */
'use strict';
(function (raiz) {
  /* leis em que as remissões já foram conferidas (vão por partes) */
  const LEIS = ['l10406', 'dl4657', 'l13874', 'l14905', 'd22626', 'l8245', 'l4591', 'l10931', 'l9514', 'dl911', 'l14382', 'l14010', 'l13058', 'l12318', 'l8009',
    'l9610', 'l13709', 'l12965', 'l6766', 'l13465', 'l6015', 'l8935', 'l9492', 'l11441', 'd9176', 'd3413', 'l15040', 'l14711', 'l8971', 'l4504', 'd59566', 'l4380',
    /* Processo Civil */
    'l13105', 'l9099', 'l10259', 'l12153', 'l7347', 'l6830', 'l8437', 'l9494', 'l11419', 'l14063', 'l13140', 'l9307', 'l1060', 'l5478', 'l11804', 'l8560',
    'l6515', 'l9278', 'dl4597', 'l13655', 'l8397', 'l10522', 'l6383', 'lc76',
    /* Consumidor e Econômico */
    'l8078', 'd2181', 'd7962', 'l14181', 'l12414', 'd9936', 'l9656', 'l12529', 'd11034', 'resanatel765', 'resanatel632', 'resaneel1000',
    /* Criança e Adolescente */
    'l8069', 'l12594', 'l13431', 'd9603', 'l14344', 'l15211', 'l15240', 'l13257', 'l8742', 'l10216', 'd3087', 'd12880', 'l12435',
  /* Empresarial */
  'l11101', 'l6404', 'lc123', 'l9279', 'l8934', 'd57663', 'l7357', 'l5474', 'l11076', 'l4886', 'l14193', 'lc182', 'l5764', 'd2044',
  'l13775', 'dl167', 'dl413', 'l6840', 'l8929', 'l6099', 'l6729', 'l13966', 'l4595', 'l6024', 'l9456', 'mp2200', 'l14430', 'l12865',
  /* Penal */
  'dl2848', 'dl3688', 'l8072', 'l11343', 'l12850', 'l12694', 'l13869', 'l10826', 'l9613', 'l11340', 'l9455', 'l7716', 'l9503', 'l9605',
  'l8137', 'l8176', 'l1521', 'dl201', 'l14597', 'l10671', 'l12984', 'l9263', 'l9029', 'l9609', 'l11105', 'l9434', 'l6001', 'l13260',
  'l7492', 'l6385', 'l4729', 'l2889', 'l14197', 'l12737', 'l13344', 'l9472', 'l6538', 'dl1001', 'l12683', 'l9459', 'l3924', 'd5016', 'd5017', 'd5941',
  /* Processo Penal e Execução */
  'dl3689', 'l7210', 'l13964', 'l9296', 'l7960', 'l9807', 'l12037', 'l12654', 'l11671', 'l13445', 'dl3240', 'l15358', 'l12830',
  /* Direito Administrativo */
  'l9784', 'l14133', 'l8429', 'l8987', 'l11079', 'l13303', 'l12846', 'dl3365', 'l4132', 'dl200', 'l13460', 'l13848', 'l9637', 'l9790', 'l13019',
  'l8112', 'l9873', 'd20910', 'd9830', 'l10257', 'lc101', 'l7783', 'l9074', 'l14230', 'd11129', 'dl25', 'dl9760', 'l9636', 'l8142', 'l9782',
  'l5868', 'l14620', 'l14129', 'l12462', 'l14981',
  /* Tributário e Financeiro */
  'l5172', 'ec132', 'lc214', 'lc87', 'lc116', 'lc24', 'l13988', 'l4320', 'lc105', 'l9430', 'd70235', 'lc225', 'lc200', 'lc227', 'l7713',
  'l9250', 'l15270', 'd9580', 'l9393', 'l8894', 'l7689', 'lc70', 'l10637', 'l10833', 'l10336', 'l9424', 'dl37',
  /* Direito Ambiental */
  'l6938', 'l12651', 'l9985', 'lc140', 'l9433', 'l12305', 'l11428', 'l11445', 'l12187', 'l14904', 'l15190', 'l15300', 'l12608', 'l9795',
  'l9966', 'l11284', 'l13123', 'l14119', 'd6514', 'dl227', 'l13089', 'l12334', 'l14785', 'l7661', 'l15042', 'l6803', 'd4297',
  /* Direito Constitucional */
  'cf', 'l9868', 'l9882', 'l12016', 'l9507', 'l13300', 'l4717', 'l11417', 'l1079', 'l8038', 'l11107', 'l9096', 'l14701', 'l12527', 'lc95',
  'l12562', 'l1579', 'lc80', 'l8625', 'lc75', 'lc73', 'l8906', 'l9709', 'l13675', 'l8629', 'l12852',
  /* Direito Eleitoral */
  'l4737', 'l9504', 'lc64', 'l6091', 'l6996', 'lc86', 'lc135', 'restse23610',
  /* Direito Previdenciário */
  'l8213', 'l8212', 'd3048', 'ec103', 'lc142', 'l9717', 'lc108', 'lc109', 'l12618', 'l9796', 'l8080',
  /* Direito Internacional */
  'l9474', 'd7030', 'd4388', 'd5015', 'd5687', 'd11491', 'd154', 'd56435', 'd61078', 'd19841', 'd8660', 'd4311', 'd50215', 'd4246',
  'd678', 'd592', 'd591', 'd6949', 'd99710', 'd4377', 'd1973', 'd10932', 'd40', 'd10088', 'l12288', 'l13146', 'l10741', 'd3321', 'd98386', 'd6085', 'l12847', 'd65810', 'd6177',
  /* Magistratura e Formação Humanística */
  'lc35', 'l5010', 'l14478', 'l13608', 'l14540', 'l15142', 'l14611', 'rescnj60',
  /* Resoluções e Provimentos do CNJ */
  'rescnj75', 'rescnj125', 'rescnj492', 'rescnj598', 'rescnj213', 'rescnj295', 'rescnj452', 'rescnj35', 'rescnj510', 'provcnj149', 'provcnj195',
  'rescnj165', 'rescnj484', 'rescnj615', 'rescnj427', 'reccnj134', 'reccnj98',
  /* Legislação Estadual de SC */
  'cesc', 'sclc339', 'sclc367', 'sclc413', 'sc6745', 'sclc412', 'sclc491', 'sclc465', 'sc10297', 'sc3938', 'sc13136', 'sc14675', 'sc16342', 'sc17492'];
  /* Emendas constitucionais (a 103 e a 132 já estão acima); ao incluir uma nova no acervo, aumentar o número */
  for (let i = 1; i <= 143; i++) if (i !== 103 && i !== 132) LEIS.push('ec' + i);
  for (let i = 1; i <= 6; i++) LEIS.push('ecr' + i);
  const NUM = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)(?:(?:\s?[º°]|o)(?![a-zà-ú]))?(?:\s*-\s*([A-Z]{1,2})(?![A-Za-zà-úÀ-Ú]))?`;
  const RE_REF = new RegExp(String.raw`\b([Aa]rts?\.(?=\s*\d)|[Aa]rtigos?(?=\s+\d))\s*` + NUM + String.raw`((?:(?:\s*,\s*(?:§\s*\d+\s?[º°o]?|[IVXLC]+)(?=\s*,))?\s*(?:,|\be\b|\bou\b|\ba\b|\baté\b)\s*` + NUM + String.raw`(?!\d)(?!\s*(?:\(|dias|mes|anos?\b|horas|por cento|%|vezes)))*)`, 'g');
  const RE_NUM = new RegExp(NUM, 'g');
  const RE_REL = /\b(artigo)\s+(antecedente|anterior|precedente|seguinte|subsequente|subseqüente)\b/gi;
  /* depois da referência: parágrafo, inciso, alínea... */
  const RE_PARTES = /^(?:\s*(?:,|\be\b|\bou\b)?\s*(?:caput|§+\s*\d+\s?(?:\.(?=\s?[º°]))?\s?[º°o]?(?:\s*-\s*[A-Z])?|[Pp]ar[áa]grafo\s+[úu]nico|[Pp]ar[áa]grafos?\s+\d+\s?[º°o]?(?![\d.])(?:\s*(?:,|e|ou)\s*\d+\s?[º°o]?(?![\d.]))*|[Ii]ncisos?\s+[IVXLCDM]+(?:\s*-\s*[A-Z])?(?:\s*(?:,|e|a|ou)\s*[IVXLCDM]+)*|[Aa]l[íi]neas?\s+["“]?[a-zA-Z](?![a-zà-ú])["”]?(?:\s*(?:,|e|a|ou)\s*["“]?[a-zA-Z](?![a-zà-ú])["”]?)*|[Ii]te(?:m|ns)\s+\d+[º°o]?|[Ii]te(?:m|ns)\s+[IVXLCDM]+(?![A-Za-zÀ-ú])|[Ll]etras?\s+["“]?[a-z]["”]?(?![a-zà-ú])|a(?=\s*,)|n[º°o]s?\s*(?:\d+|[IVXLCDM]+\b)(?:\s*(?:,|e|a)\s*\d+)*|[º°](?![a-zà-ú])|["“‘]\s*[a-z]\s*["”’](?=[\s,;.)]|$)|(?:e\s+)?(?:n[oa]\s+)?(?:seu|sua)\s+§+\s*\d+\s?(?:\.(?=\s?[º°]))?\s?[º°o]?|[IVXLCDM]+(?![A-Za-zÀ-ú])|(?:primeira|segunda|terceira|[úu]ltima)\s+parte|(?:e\s+)?(?:seus|suas|os|as|respectiv[oa]s)\s+(?:par[áa]grafos|incisos|al[íi]neas)|(?:e\s+)?(?:seu|sua|o|respectivo)\s+par[áa]grafo\s+[úu]nico|a\s+e\s+[b-z](?![a-zà-ú])|[b-df-np-z](?![a-zà-ú\d])|[Ii]ncisos|[Pp]ar[áa]grafos|e\s+seguintes|e\s+ss\.|in\s+fine|in\s+limine))*/;
  /* outra referência ligada à primeira ("art. 1º, do parágrafo único do art. 170 e do caput do art. 174 da Constituição"): a lei vem no fim */
  const RE_ENCADEIA = new RegExp(String.raw`^(?:[ \t,]|\be\b|\bou\b|\bos?\b|\bas?\b|\bn[oa]s?\b|\bd[oa]s?\b|\bao\b|\baos\b|\bpel[oa]s?\b|caput|§+\s*\d+\s?(?:\.(?=\s?[º°]))?\s?[º°o]?|[Pp]ar[áa]grafo\s+[úu]nico|[Ii]ncisos?\s+[IVXLCDM]+(?:\s*-\s*[A-Z])?|[Aa]l[íi]neas?\s+["“]?[a-z](?![a-zà-ú])["”]?|\d+\s?[º°o](?![a-zà-ú]))*?(?:(?:[Aa]rts?\.|[Aa]rtigos?)\s+` + NUM + String.raw`(?:\s*(?:,|\be\b|\bou\b|\ba\b|\baté\b)\s*` + NUM + ')*|' + NUM + String.raw`(?=\s*,?\s*(?:[Ii]ncisos?\s|§|caput|[Aa]l[íi]neas?\s|[Pp]ar[áa]grafo\s|d[oa]s?\s|n[oa]s?\s|(?:primeira|segunda|terceira|[úu]ltima)\s+parte|e\s+\d|[IVXLCDM]+\s*,\s*(?:["“][a-z]["”]\s*,\s*)?(?:d[oa]s?|n[oa]s?)\s)))`);
  /* texto perdido: "o inciso II do art. 167 e o  da Lei" */
  const RE_VAZIO = /^\s*(?:,|\be\b)\s*(?:o|os)\s+(?=d[oa]s?\s)/;
  const RE_ALTERA = /\b(Ficam?\s+revogad|Revogam-se|passa(?:m)?\s+a\s+vigorar|Passa(?:m)?\s+a\s+ter\s+a\s+seguinte|fica(?:m)?\s+acrescid|com\s+a\s+seguinte\s+reda[çc][ãa]o|com\s+as\s+seguintes\s+altera)/i;
  /* parte nomeada do mesmo documento: "do Anexo II", "do citado Anexo II", "da Lei Uniforme" (o decreto que promulga a convenção e seus anexos) */
  const RE_PARTE_DOC = /^\s*,?\s*(?:(?:ambos|ambas|todos|todas)\s+)?(?:d[oa]s?|n[oa]s?)\s+(?:(?:presente|citad[oa]|referid[oa]|mencionad[oa]|mesm[oa])\s+)?(Anexo\s+(?:[IVXL]+\b|\d+|[ÚU]nico)|Lei\s+Uniforme)/i;
  const chavesParte = t => { const s = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); const m = s.match(/\bANEXO\s+([IVXL]+\b|\d+|UNICO)/); return (m ? ['ANEXO ' + m[1]] : []).concat(/\bLEI\s+UNIFORME\b/.test(s) ? ['LEI UNIFORME'] : []); };
  /* a lei vem logo antes do artigo: "(Código de Processo Penal, art. 10)", "; e Lei nº 9.250, de 1995, art. 4º" — a última lei citada antes da vírgula */
  const RE_PREFIXO = /^[\s\S]*(?<![-\wÀ-ú])((?:C[óo]digo|Lei|Decreto|Decreto-Lei|Medida\s+Provis[óo]ria|Constitui[çc][ãa]o)(?:(?![Aa]rt|;)[^()])*?)\s*,\s*$/;
  /* dentro de parênteses aberto por uma lei: "( Lei nº 9.430, de 1996, art. 51 e art. 70, § 3º )" — todos os artigos são dessa lei (a última citada) */
  const RE_LEI_NOME = /(?<![-\wÀ-ú])(?:(?:Lei\s+Complementar|Decreto-Lei|Decreto|Lei|Medida\s+Provis[óo]ria)\s*(?:n\s*[º°o.]*\s*)?\d[\d.\-]*|C[óo]digo\s+(?:Civil|Penal|Tribut[áa]rio\s+Nacional|de\s+Processo\s+(?:Civil|Penal)|de\s+Defesa\s+do\s+Consumidor)|Constitui[çc][ãa]o(?:\s+Federal)?)/g;
  function leiDoParentese(T, ini) {
    const a = T.lastIndexOf('(', ini - 1); if (a < 0 || ini - a > 250 || T.slice(a, ini).includes(')')) return undefined;
    const c = T.slice(a + 1, ini);
    if (!/^\s*(?:Lei|Decreto|Medida\s+Provis|C[óo]digo|Constitui)/i.test(c)) return undefined;
    const ms = c.match(RE_LEI_NOME); return ms ? ms[ms.length - 1] : '';
  }
  /* a lei vem logo antes do parêntese que abre com o artigo: "Constituição - Emenda Constitucional n. 16, (artigos 2º e 7º)" (Lei 5.010) */
  /* (só a lei com número, seguida de vírgula: "neste Código (arts. 1.297...)" e "desta Lei e do estatuto social (artigos 166 a 174)" são a própria) */
  const RE_ANTES_PAR = /^[\s\S]*(?<![-\wÀ-ú])((?:Lei(?:\s+Complementar)?|Decreto(?:-Lei)?|Medida\s+Provis[óo]ria|Emenda\s+Constitucional|Ato\s+Institucional)\s*(?:n\s*[º°o.]*\s*)?\d[\d.\/]*(?:\s*,\s*de\s+\d{1,2}\s+de\s+\w+\s+de\s+\d{4})?)\s*,\s*\(\s*$/i;
  /* lei citada logo depois, sem preposição: "art. 245, § 3º, Código Eleitoral"; "art. 148, § 1º Lei nº 4.737" */
  const RE_OUTRA_DIRETO = /^\s*,?\s*((?:C[óo]digo\s+(?:Eleitoral|Civil|Penal|de\s+Processo|Tribut[áa]rio|de\s+Defesa|Florestal|Brasileiro|de\s+Tr[âa]nsito)|Lei\s+(?:Complementar\s+)?n[º°o.]|Decreto(?:-Lei)?\s+n[º°o.]|Constitui[çc][ãa]o\s+Federal)[\s\S]{0,140})/;
  /* "art. 1º e às sanções dos arts. 4º e 7º do Decreto-lei nº 368": o primeiro, sem dizer de que lei, é da lei citada logo depois */
  const RE_SEGUE_OUTRA = /^\s*,?\s*(?:e|ou)\s+(?:(?!d[eê]st[ae]\b)[^.;:\n]){0,45}?\b(?:[Aa]rts?\.|[Aa]rtigos?)\s*\d(?:(?!d[eê]st[ae]\b|\b[Aa]rt)[^.;:\n]){0,45}?\b(?:d[oa]s?|n[oa]s?)\s+((?:(?:Lei\s+Complementar|Decreto-[Ll]ei|Decreto|Lei)\s*(?:n\s*[º°o.]*\s*)?\d|C[óo]digo|Constitui|Consolida|CLT|Estatuto|Medida)[\s\S]{0,140})/;
  const RE_MESMA = /^\s*,?\s*(?:(?:ambos|ambas|todos|todas)\s+)?(?:deste|desta)\s+(?:C[óo]digo|Lei|Decreto|Estatuto|Conven[çc][ãa]o|Regulamento|Consolida[çc][ãa]o|Resolu[çc][ãa]o|Provimento|Medida|Protocolo)\b/i;
  const RE_OUTRA = /^\s*(?:,|\.(?=\s*d[oa]s?\s))?\s*(?:(?:ambos|ambas|todos|todas)\s+)?(?:d[oa]s?|n[oa]s?|pel[oa]s?|à|ao|de\s+suas?)\s+(?:(?:referid[oa]|mencionad[oa]|citad[oa])\s+)?((?:Disposi[çc][õo]es\s+(?:Constitucionais\s+)?Transit|Lei|Decreto|C[óo]digo|Constitui|Consolida|Estatuto|Medida|Ato\s+das|Ato\s+Institucional|ADCT|Marco\s+Civil|LGPD|LOMAN|LC(?=\s*(?:n|\d))|EC(?=\s*(?:\/|n[º°o.]|\d))|CPP|CRFB|CF\s*\/|CNN\/|LRP|Novo\s+C[óo]digo|Introdu[çc][ãa]o\s+(?:a[os]?|d[oa]|às)\s+(?:C[óo]digo|Normas)|Regimento|Conven|Resolu|Emenda|Regulamento|Tratado|Protocolo|Carta|CLT|CPC|CDC|CTN|ECA|LINDB|Provimento|Instru[çc][ãa]o|Portaria|Circular|Regimento|S[úu]mula|legisla[çc][ãa]o)[\s\S]{0,140})/i;
  const anoDe = nome => { const m = String(nome || '').match(/\/(\d{4})\b/) || String(nome || '').match(/\b(1[89]\d\d|20\d\d)\b/); return m ? +m[1] : 0; };
  /* a outra lei citada: o id no catálogo, ou nada (código revogado, lei que não está no catálogo, citação que não dá para saber) */
  /* o ato que está sendo lido: num ato do CNJ, "Resolução n. 35" e "Provimento n. 149" são do CNJ */
  let leiAtual = '', anoLei = () => 0;
  function outraLei(q, ano, tem, antes) {
    const s = q.replace(/\s+/g, ' ');
    /* "de suas Disposições Transitórias", logo depois de citar a Constituição: o ADCT */
    if (/^Disposi[çc][õo]es\s+(Constitucionais\s+)?Transit/i.test(s) && /^(sc|cesc)/.test(leiAtual)) {
      const ult = [...String(antes || '').slice(-260).matchAll(/Constitui[çc][ãa]o\s+(?:(do\s+Estado|Estadual|Catarinense)|Federal|da\s+Rep[úu]blica)/gi)].pop();
      return ult ? (ult[1] ? 'cesc' : 'cf') : leiAtual === 'cesc' ? 'cesc' : null;
    }
    if (/^Disposi[çc][õo]es\s+(Constitucionais\s+)?Transit/i.test(s)) return /Constitui[çc][ãa]o/.test(String(antes || '').slice(-260)) && (!ano || ano >= 1988) && tem('cf') ? 'cf' : null;
    const nr = re => { const m = s.match(re); return m ? m[1].replace(/\./g, '').replace(/^0+/, '') : null; };
    let id = null, m;
    /* nas normas de SC, "Lei nº 14.675" e "Lei Complementar nº 412" são leis do Estado; as federais vêm com "federal"
       ("Lei federal nº 11.428", "Lei Complementar federal nº 192"); "Lei Estadual" fora delas não se sabe de que Estado */
    const sc = /^(sc|cesc)/.test(leiAtual), fed = /^(?:Lei|Decreto)(?:\s+Complementar)?\s+Federal\b/i.test(s), est = /^(?:Lei|Decreto)(?:\s+Complementar)?\s+Estadual\b/i.test(s);
    /* sem dizer, a lei citada numa norma de SC é do Estado, salvo se não há lei de SC com o número no acervo e há a federal do mesmo número
       e do ano citado ("Lei nº 9.099, de 26 de setembro de 1995") */
    const anoCit = (s.match(/^[^,(;]*?\d[\d.]*\s*(?:\/\s*(\d{4})|,\s*(?:de\s+\d{1,2}\s*[º°o]?\s+de\s+[a-zç]+\s+)?de\s+(\d{4}))/i) || []).slice(1).find(Boolean);
    const daSC = (pre, n, fd) => tem(pre + n) ? pre + n : anoCit && +anoCit === anoLei(fd + n) ? fd + n : null;
    if ((m = nr(/^(?:Lei\s+Complementar|LC)\s*(?:(?:Federal|Estadual)\s+)?(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i))) id = est ? (sc ? 'sclc' + m : null) : sc && !fed ? daSC('sclc', m, 'lc') : 'lc' + m;
    else if ((m = nr(/^Decreto-Lei\s*(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i))) id = 'dl' + m;
    else if ((m = nr(/^Decreto\s*(?:(?:Federal|Estadual)\s+)?(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i))) id = est || sc && !fed ? null : 'd' + m;
    else if ((m = nr(/^Lei\s*(?:(?:Federal|Estadual)\s+)?(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i))) id = est ? (sc ? 'sc' + m : null) : sc && !fed ? daSC('sc', m, 'l') : 'l' + m;
    /* "Emenda Constitucional nº 103", "Emenda à Constituição da República nº 103": a emenda à CF, quando está no acervo; nas normas de SC,
       só a que diz ser da República ou federal (as de SC são "Emenda à Constituição do Estado", "EC/38") */
    else if ((m = nr(/^Emenda\s+(?:Constitucional|[àa]\s+Constitui[çc][ãa]o(?:\s+(?:Federal|da\s+Rep[úu]blica))?)\s*(?:n\s*[º°o.]*\s*)?(\d+)/i))) id = !sc || /^Emenda\s+(?:Constitucional\s+Federal|[àa]\s+Constitui[çc][ãa]o\s+(?:Federal|da\s+Rep[úu]blica))/i.test(s) ? 'ec' + m : null;
    /* "da EC/38", "da EC nº 132": nas normas de SC, a emenda à Constituição do Estado (fora do acervo) */
    else if ((m = nr(/^EC\s*(?:\/|n\s*[º°o.]*)?\s*(\d+)/i))) id = sc ? null : 'ec' + m;
    /* "Constituição do Estado", "Constituição Estadual": a de SC, nas normas de SC; nelas, "Constituição" sem mais não se sabe qual é */
    else if (/^Constitui[çc][ãa]o\s+(?:do\s+Estado|Estadual|Catarinense)\b/i.test(s)) id = sc ? 'cesc' : null;
    else if (sc && /^Constitui[çc][ãa]o\b(?!\s+(?:Federal|da\s+Rep[úu]blica)\b)/i.test(s)) id = null;
    /* "do Ato das Disposições Constitucionais Transitórias, da Constituição do Estado": o ADCT de SC; sem dizer de qual, a Constituição
       citada logo antes ("(Constituição do Estado de Santa Catarina, art. 21, § 2º, do Ato das ...)") ou, na própria Constituição de SC, o dela */
    else if (sc && /^(Ato\s+das\s+Disposi[çc][õo]es\s+Constitucionais|ADCT)\b/i.test(s)) {
      const de = s.replace(/^(?:Ato\s+das\s+Disposi[çc][õo]es\s+Constitucionais\s+Transit[óo]rias|ADCT)\s*,?\s*/i, '');
      const ult = [...String(antes || '').slice(-140).matchAll(/Constitui[çc][ãa]o\s+(?:(do\s+Estado|Estadual|Catarinense)|Federal|da\s+Rep[úu]blica)/gi)].pop();
      if (/^d[ae]\s+Constitui[çc][ãa]o\s+(?:do\s+Estado|Estadual|Catarinense)/i.test(de)) id = 'cesc';
      else if (/^d[ae]\s+Constitui[çc][ãa]o\s+(?:Federal|da\s+Rep[úu]blica)/i.test(de)) id = 'cf';
      else if (ult) id = ult[1] ? 'cesc' : 'cf';
      else id = leiAtual === 'cesc' ? 'cesc' : null;
    }
    /* "Constituição de 1967", "Constituição Federal de 1946": outra Constituição */
    /* "Constituição da Organização Internacional do Trabalho", "Constituição Internacional do Trabalho", "Constituição da OIT": não é a CF */
    else if (/^Constitui[çc][ãa]o\s+(?:d[ao]s?\s+)?(?:Organiza[çc][ãa]o|Internacional|OIT|OMS|UNESCO|FAO)\b/i.test(s)) id = null;
    /* "Constituição da República Oriental do Uruguai": a de outro país */
    else if (/^Constitui[çc][ãa]o\s+da\s+Rep[úu]blica\s+(?!Federativa\b|dos\s+Estados\s+Unidos\s+do\s+Brasil\b)[A-ZÀ-Ú]/.test(s)) id = null;
    else if (/^Constitui[çc][ãa]o(?:\s+Federal)?(?:\s+da\s+Rep[úu]blica(?:\s+Federativa)?\s+d[oa]s?\s+(?:Estados\s+Unidos\s+do\s+)?Brasil)?\s*,?\s*de\s+(?:\d+\s+de\s+\w+\s+de\s+)?(?!1988)\d{4}\b/i.test(s)) id = null;
    else if (/^(Constitui[çc][ãa]o(\s+Federal|\s+da\s+Rep[úu]blica)?|Ato\s+das\s+Disposi[çc][õo]es\s+Constitucionais|ADCT)\b/i.test(s)) id = !ano || ano >= 1988 ? 'cf' : null;
    else if (/^(CRFB|CF)\s*\/\s*(19)?88\b|^CRFB\b/.test(s)) id = 'cf';
    else if (/^C[óo]digo\s+Civil\b/i.test(s)) id = ano >= 2002 && !/^C[óo]digo\s+Civil\s*(anterior|de\s+1916|revogado)/i.test(s) ? 'l10406' : null;
    /* "Novo Código de Processo Civil", "Código de Processo Civil de 2015", "CPC/2015": o de 2015, ainda que o texto seja de antes */
    else if (/^(Novo\s+)?(C[óo]digo\s+de\s+Processo\s+Civil|CPC)\b/i.test(s)) id = (ano >= 2015 || /^Novo\b/i.test(s) || /^(C[óo]digo\s+de\s+Processo\s+Civil|CPC)\s*(?:,?\s*de\s+2015|\/\s*2015)\b/i.test(s)) && !/^(C[óo]digo\s+de\s+Processo\s+Civil|CPC)\s*(anterior|,?\s*de\s+1973|\/\s*1973|revogado)/i.test(s) ? 'l13105' : null;
    else if (/^C[óo]digo\s+de\s+Processo\s+Penal\s+Militar\b/i.test(s)) id = 'dl1002';
    else if (/^(C[óo]digo\s+de\s+Processo\s+Penal|CPP)\b/i.test(s)) id = 'dl3689';
    else if (/^C[óo]digo\s+Penal\s+Militar\b/i.test(s)) id = 'dl1001';
    else if (/^C[óo]digo\s+Penal\b/i.test(s)) id = 'dl2848';
    else if (/^(C[óo]digo\s+de\s+Defesa\s+do\s+Consumidor|CDC)\b/i.test(s)) id = 'l8078';
    else if (/^(C[óo]digo\s+Tribut[áa]rio\s+Nacional|CTN)\b/i.test(s)) id = 'l5172';
    else if (/^(Estatuto\s+da\s+Crian[çc]a|ECA)\b/i.test(s)) id = 'l8069';
    else if (/^(Consolida[çc][ãa]o\s+das\s+Leis\s+do\s+Trabalho|CLT)\b/i.test(s)) id = 'dl5452';
    else if (/^LINDB\b/i.test(s)) id = 'dl4657';
    /* "Lei de Introdução ao Código Civil" (a de 1942); antes dela, a Introdução do Código Civil de 1916 */
    else if (/^(Lei\s+de\s+)?Introdu[çc][ãa]o\s+(a[os]?|d[oa]|às)\s+(C[óo]digo\s+Civ[íi]l|Normas)/i.test(s)) id = ano >= 1942 ? 'dl4657' : null;
    /* leis citadas pelo nome */
    else if (/^Estatuto\s+da\s+Terra\b/i.test(s)) id = 'l4504';
    else if (/^Estatuto\s+da\s+Cidade\b/i.test(s)) id = 'l10257';
    else if (/^Estatuto\s+d[ao]\s+(Pessoa\s+)?Idos[ao]\b/i.test(s)) id = 'l10741';
    else if (/^Estatuto\s+do\s+Desarmamento\b/i.test(s)) id = 'l10826';
    else if (/^Estatuto\s+da\s+Pessoa\s+com\s+Defici[êe]ncia\b/i.test(s)) id = 'l13146';
    else if (/^Estatuto\s+do\s+[ÍI]ndio\b/i.test(s)) id = 'l6001';
    else if (/^(Lei\s+de\s+Execu[çc][ãa]o\s+Penal|LEP)\b/i.test(s)) id = 'l7210';
    else if (/^Lei\s+Maria\s+da\s+Penha\b/i.test(s)) id = 'l11340';
    else if (/^C[óo]digo\s+Eleitoral\b/i.test(s)) id = 'l4737';
    else if (/^C[óo]digo\s+(de\s+Tr[âa]nsito\s+Brasileiro|Nacional\s+de\s+Tr[âa]nsito)\b/i.test(s)) id = ano >= 1997 ? 'l9503' : null;
    else if (/^C[óo]digo\s+Florestal\b/i.test(s)) id = ano >= 2012 ? 'l12651' : null;
    else if (/^C[óo]digo\s+Brasileiro\s+de\s+Aeron[áa]utica\b/i.test(s)) id = 'l7565';
    else if (/^Lei\s+das\s+Elei[çc][õo]es\b/i.test(s)) id = ano >= 1997 ? 'l9504' : null;
    else if (/^Lei\s+(?:Org[âa]nica\s+)?dos\s+Partidos\s+Pol[íi]ticos\b/i.test(s)) id = ano >= 1995 ? 'l9096' : null;
    else if (/^Lei\s+(?:Complementar\s+)?(?:das|de)\s+Inelegibilidades?\b/i.test(s)) id = ano >= 1990 ? 'lc64' : null;
    else if (/^Lei\s+da\s+Ficha\s+Limpa\b/i.test(s)) id = 'lc135';
    else if (/^(Lei\s+Org[âa]nica\s+da\s+Magistratura(\s+Nacional)?|LOMAN)\b/i.test(s)) id = ano >= 1979 || !ano ? 'lc35' : null;
    else if (/^(Lei\s+Geral\s+de\s+Prote[çc][ãa]o\s+de\s+Dados(\s+Pessoais)?|LGPD)\b/i.test(s)) id = 'l13709';
    else if (/^Marco\s+Civil\s+da\s+Internet\b/i.test(s)) id = 'l12965';
    else if (/^(Lei\s+(?:de|dos)\s+Registros\s+P[úu]blicos|LRP)\b/i.test(s)) id = 'l6015';
    else if (/^Carta\s+d[aeo]s?\s+Na[çc][õo]es\s+Unidas\b/i.test(s)) id = 'd19841';
    /* atos do CNJ: "Resolução CNJ n. 35/2007", "Resolução n. 35, de 24 de abril de 2007" (citada num ato do CNJ), "Provimento n. 149", "Código Nacional de Normas" */
    else if (/^C[óo]digo\s+Nacional\s+de\s+Normas\b|^CNN\/CN\/CNJ-Extra\b/i.test(s)) id = 'provcnj149';
    else if ((m = nr(/^Resolu[çc][ãa]o\s+(?:CNJ\s*)?(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i)) && (/^Resolu[çc][ãa]o\s+CNJ\b/i.test(s) || /^(res|prov|rec)cnj/.test(leiAtual))) id = 'rescnj' + m;
    else if ((m = nr(/^Provimento\s+(?:(?:CN|CNJ|da\s+Corregedoria\s+Nacional\s+de\s+Justi[çc]a)\s*)?(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i)) && (/^Provimento\s+(CN|CNJ|da\s+Corregedoria\s+Nacional)\b/i.test(s) || /^(res|prov|rec)cnj/.test(leiAtual))) id = 'provcnj' + m;
    else if ((m = nr(/^Recomenda[çc][ãa]o\s+(?:CNJ\s*)?(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/i)) && (/^Recomenda[çc][ãa]o\s+CNJ\b/i.test(s) || /^(res|prov|rec)cnj/.test(leiAtual))) id = 'reccnj' + m;
    /* citada pela descrição, na lei que ela mesma alterou (2026) */
    else if (/^lei\s+que\s+institui\s+o\s+marco\s+legal\s+do\s+combate\s+ao\s+crime\s+organizado/i.test(s)) id = 'l15358';
    return id && tem(id) ? id : null;
  }
  const idArt = (n, suf) => String(parseInt(String(n).replace(/\./g, ''), 10)) + (suf ? '-' + suf.toUpperCase() : '');
  /* o texto do artigo sem as tags, com o lugar de cada pedaço no HTML; notas do Portal ficam de fora */
  function textoDe(html) {
    const seg = [], notas = ['']; let T = '', i = 0, pula = 0; const re = /<[^>]*>/g; let m;
    const poe = (a, b) => { if (b > a && !pula) { seg.push([T.length, a]); T += html.slice(a, b); } else if (b > a) notas[notas.length - 1] += html.slice(a, b); };
    while ((m = re.exec(html))) {
      poe(i, m.index);
      const tag = m[0];
      if (/^<span\b[^>]*class="[^"]*\bnt\b/i.test(tag)) pula++;
      else if (pula && /^<span\b/i.test(tag)) pula++;
      else if (pula && /^<\/span>/i.test(tag)) pula--;
      else if (/^<\/p>|^<br/i.test(tag)) { if (!pula) { T += '\n'; notas.push(''); } }
      i = m.index + tag.length;
    }
    poe(i, html.length);
    return { T, seg, notas };
  }
  /* ano do parágrafo: a nota "(Redação dada pela Lei nº 13.142, de 2015)" diz de quando é o texto (para saber de que Constituição ou Código fala) */
  const RE_ANO_NOTA = /\b(?:Reda[çc][ãa]o|Inclu[íi]d|Acrescid|Acrescentad|Renumerad|Alterad)[^)]*?\b((?:19|20)\d\d)\b/gi;
  const anoNota = t => { let a = 0, m; RE_ANO_NOTA.lastIndex = 0; while ((m = RE_ANO_NOTA.exec(t))) a = Math.max(a, +m[1]); return a; };
  /* lei citada por último antes da lista ("todos tipificados no Decreto-Lei nº 2.848 ... Código Penal, consumados ou tentados:") */
  const RE_MENCAO = /\b(?:(?:Lei\s+Complementar|Decreto-Lei|Decreto|Lei)\s*(?:n\s*[º°o.]*\s*)?\d[\d.]*|C[óo]digo\s+(?:Penal|Civil|de\s+Processo\s+(?:Penal|Civil)|Tribut[áa]rio\s+Nacional|de\s+Defesa\s+do\s+Consumidor)|Constitui[çc][ãa]o\s+Federal|Consolida[çc][ãa]o\s+das\s+Leis\s+do\s+Trabalho|Estatuto\s+da\s+Crian[çc]a)/g;
  /* posição no HTML de um trecho [a, b) do texto, se estiver num pedaço só */
  function noHTML(tx, a, b, rel) {
    for (let j = tx.seg.length - 1; j >= 0; j--) {
      const [t0, h0] = tx.seg[j];
      if (t0 <= a) {
        /* o fim do pedaço (o "º" pode vir noutra tag: "art. 2<u>º</u>"): o link fica no que está neste pedaço, se tiver o número */
        let fim = j + 1 < tx.seg.length ? tx.seg[j + 1][0] : tx.T.length; const nl = tx.T.indexOf('\n', a); if (nl >= 0 && nl < fim) fim = nl;
        const b2 = Math.min(b, fim);
        if (rel) return b <= fim ? [h0 + a - t0, h0 + b - t0] : null;   // "artigo antecedente": inteiro, num pedaço só
        return b2 > a && /\d/.test(tx.T.slice(a, b2)) ? [h0 + a - t0, h0 + b2 - t0] : null;
      }
    }
    return null;
  }
  /* trechos entre aspas: o texto de outra lei que esta altera ("Art. 1.583. ...", "§ 3º ...") vai até fechar as aspas,
     mesmo em vários parágrafos; aspas comuns (um termo, uma expressão) não passam do fim do parágrafo */
  const RE_CITA = /^\s*(Art\.|§|[IVXLC]+\s*[-–]|[a-z]\)|Par[áa]grafo|CAP[ÍI]TULO|T[ÍI]TULO|SE[ÇC][ÃA]O|Se[çc][ãa]o|Subse[çc][ãa]o|LIVRO)/;
  function aspas(T) {
    const m = new Uint8Array(T.length); let d = 0, multi = false, r = 0, rmulti = false;
    for (let i = 0; i < T.length; i++) {
      const c = T[i];
      if (c === '\n') { if (!multi) d = 0; if (!rmulti) r = 0; }
      if (c === '“') { if (!d) multi = RE_CITA.test(T.slice(i + 1, i + 24)); d++; }
      if (c === '"') {
        /* aspas retas que fecham logo, na mesma linha ("a", "caput", um termo): só o termo; a aspa de fora continua */
        const j = T.indexOf('"', i + 1), nl = T.indexOf('\n', i + 1);
        if (j > i && j - i <= 80 && (nl < 0 || j < nl) && !RE_CITA.test(T.slice(i + 1, i + 24))) { for (let k = i; k <= j; k++) m[k] = 1; i = j; continue; }
        if (!r) rmulti = RE_CITA.test(T.slice(i + 1, i + 24)); r ^= 1;
      }
      m[i] = d > 0 || r ? 1 : 0;
      if (c === '”' && d > 0) { d--; if (!d) multi = false; }
      if (c === '"' && !r) rmulti = false;
    }
    return m;
  }
  /* análise de uma lei inteira */
  function analisa(leiId, linhas, opts) {
    leiAtual = leiId;
    opts = opts || {};
    anoLei = opts.anoLei || (() => 0);
    const tem = opts.tem || (() => true), ano = opts.ano || 0;
    const arts = (linhas || []).filter(l => l.t === 'a');
    const ids = new Set(arts.map(l => String(l.id)));
    const pos = new Map(arts.map((l, i) => [String(l.id), i]));
    const out = { html: {}, sai: {}, entra: {} };
    /* a numeração pode recomeçar no mesmo documento (o decreto e a convenção que ele promulga; a resolução e o anexo):
       cada trecho é uma sequência; a referência vai ao artigo do mesmo trecho, se houver */
    const seg = new Map(), porNum = new Map(), segParte = new Map(); let sg = 0, ant = 0, titulo = [];
    /* o título que vem antes do trecho ("ANEXO II — RESERVAS", "ANEXO I — LEI UNIFORME...") dá nome ao trecho */
    const tituloAntes = new Map(); (linhas || []).forEach(l => { if (l.t === 'h' || l.t === 'x') { const k = chavesParte(l.t === 'x' ? l.r || l.x : l.x); if (k.length) titulo = k; } else if (l.t === 'a') { tituloAntes.set(String(l.id), titulo); titulo = ''; } });
    arts.forEach(l => {
      /* rótulo sem número ("Artigo Primeiro"): o número vem do id (c1, r3) */
      const m = String(l.r || '').match(/(\d{1,3}(?:\.\d{3})+|\d+)\s*[º°o]?\s*(?:-\s*([A-Z]{1,2})\b)?/) || (/^Art/i.test(l.r || '') ? String(l.id).match(/(\d+)(?:-([A-Z]{1,2}))?(?:~\d+)?$/) : null);
      const n = m ? parseInt(m[1].replace(/\./g, ''), 10) : 0;
      if (n && ant && n < ant) sg++;
      if (n) ant = n;
      seg.set(String(l.id), sg);
      (tituloAntes.get(String(l.id)) || []).forEach(k => { if (!segParte.has(k)) segParte.set(k, sg); });
      const sx = (m && m[2]) || (String(l.id).match(/-([A-Z]{1,2})$/) || [])[1];
      if (n) { const k = idArt(n, sx); (porNum.get(k) || porNum.set(k, []).get(k)).push([String(l.id), sg]); }
    });
    /* na CF o ADCT recomeça a numeração (ids "N~2"): o texto permanente é o primeiro trecho, o ADCT o do "1~2" */
    const segPerm = arts.length ? seg.get(String(arts[0].id)) : 0, segAdct = leiId === 'cf' ? seg.get('1~2') : undefined;
    const temPar = (id, p) => { const x = arts[pos.get(id)]; return !!x && new RegExp('<span class="r">\\s*§\\s*' + p[0] + '\\s*[º°o]?' + (p[1] ? '\\s*-\\s*' + p[1] : '') + '\\s*\\.?\\s*</span>').test(String(x.h || '')); };
    const acha = (n, suf, s0) => {
      const k = idArt(n, suf), c = porNum.get(k) || [];
      const mesmo = c.find(x => x[1] === s0); if (mesmo) return mesmo[0];
      return ids.has(k) ? k : (c[0] ? c[0][0] : null);
    };
    for (const l of arts) {
      const h = String(l.h || ''); if (!/\bart/i.test(h)) continue;
      const tx = textoDe(h), T = tx.T, q = aspas(T);
      const anoPar = tx.notas.map(anoNota), nl = []; for (let k = T.indexOf('\n'); k >= 0; k = T.indexOf('\n', k + 1)) nl.push(k);
      const anoEm = pos => { let k = 0; while (k < nl.length && nl[k] < pos) k++; return Math.max(ano, anoPar[k] || 0); };
      /* menções de lei que abrem uma lista: logo depois vem ":" (no mesmo parágrafo e antes de outra menção) */
      const abreLista = []; { RE_MENCAO.lastIndex = 0; const ms = []; let x; while ((x = RE_MENCAO.exec(T))) ms.push(x);
        ms.forEach((x, k) => { const fim = x.index + x[0].length, c = T.indexOf(':', fim), n = T.indexOf('\n', fim), prox = ms[k + 1] ? ms[k + 1].index : Infinity;
          if (c >= 0 && c - fim < 160 && (n < 0 || c < n) && c < prox) abreLista.push([x.index, x[0]]); }); }
      /* artigo que altera ou revoga outra lei: só a referência que diz de que lei é ("desta Lei", "da Lei nº ...") */
      const altera = leiId !== 'cf' && RE_ALTERA.test(T);   /* a CF não altera leis ("Ficam revogados...", ADCT, art. 25) */
      const links = [];   // [a, b, lei, art]
      const poe = (a, b, lei, art, rel) => {
        if (!art || (lei === leiId && art === String(l.id))) return;
        links.push([a, b, lei, art, rel]);
        const sai = out.sai[l.id] = out.sai[l.id] || [];
        if (!sai.some(x => x[0] === lei && x[1] === art)) sai.push([lei, art]);
        if (lei === leiId) { const e = out.entra[art] = out.entra[art] || []; if (!e.includes(String(l.id))) e.push(String(l.id)); }
      };
      RE_REF.lastIndex = 0; let m;
      while ((m = RE_REF.exec(T))) {
        const ini = m.index, fim = ini + m[0].length;
        if (q[ini]) continue;                                   // dentro de aspas
        /* "em seu art. 6º": a lei citada antes; mas "a presente Convenção, e as infrações enunciadas nos seus Artigos 5, 8 e 23": a própria */
        const anexoAntes = () => segParte.size && seg.get(String(l.id)) === segPerm ? [...T.slice(0, ini).matchAll(/(?:constantes?\s+(?:d[oa]s?|n[oa]s?)\s+|(?:^|\n)\s*[IVXLC]+\s*[-–—]\s*)(Anexo\s+[IVXL]+)\b/gi)].pop() : null;
        /* ("XLI - Anexo XLI - Convenção nº 152 ... tendo entrado em vigor na forma de seu art. 45", Decreto 10.088: a do anexo) */
        if (/\b(seus?|suas?)\s*$/i.test(T.slice(Math.max(0, ini - 12), ini)) && !anexoAntes() && !/(?:presente|dest[ae])\s+(?:Conven|Lei|Estatuto|Protocolo|C[óo]digo|Decreto|Tratado|Carta|Regulamento|Acordo|Resolu)[^.;]*$/i.test(T.slice(Math.max(0, ini - 160), ini))) continue;
        const resto = T.slice(fim, fim + 220).replace(/^[^\S\n]+/, ' ');
        if (/^Art/.test(m[1]) && /(^|\n)[\s"“']*$/.test(T.slice(Math.max(0, ini - 6), ini))) continue;   // "Art. 1.583." no começo da linha: texto de outra lei citado
        const partes = (resto.match(RE_PARTES) || [''])[0];
        let depois = resto.slice(partes.length);
        if (!RE_MESMA.test(depois)) for (let k = 0; k < 8; k++) {
          const mm = depois.match(RE_ENCADEIA) || depois.match(RE_VAZIO); if (!mm) break;
          depois = depois.slice(mm[0].length); depois = depois.slice((depois.match(RE_PARTES) || [''])[0].length);
        }
        let lei = leiId, adct = false, sgAlvo = seg.get(String(l.id)), cfAuto = false;
        let pd = depois.match(RE_PARTE_DOC);
        /* no decreto que consolida convenções (Decreto 10.088), o artigo sem dizer de que lei, ou dito "da Convenção", é do anexo citado antes
           no mesmo artigo: "XLI - Anexo XLI - Convenção nº ... de conformidade com o artigo 8"; "constante do Anexo XXXII, ... do item 1 do Artigo 2" */
        if (!pd && !RE_MESMA.test(depois)) {
          const mo = depois.match(RE_OUTRA);
          if (!mo || /^Conven[çc][ãa]o\b(?!\s+(?:de|sobre|relativa|para|contra|Americana|Interamericana|Internacional)\b)/i.test(mo[1])) {
            const ax = anexoAntes(); if (ax) pd = ax;
          }
        }
        if (pd) { const k = chavesParte(pd[1])[0]; if (!segParte.has(k)) continue; sgAlvo = segParte.get(k); }
        else if (!RE_MESMA.test(depois)) {
          const mo = depois.match(RE_OUTRA);
          if (mo) {
            let q2 = mo[1];
            /* "da referida Lei": a última lei citada antes, no mesmo artigo */
            if (/^(?:referid|mencionad|citad)/i.test(depois.replace(/^\s*,?\s*(?:d[oa]s?|n[oa]s?|pel[oa]s?)\s+/, ''))) {
              const ant = [...T.slice(0, ini).matchAll(/\b(Lei\s+Complementar|Decreto-Lei|Decreto|Lei)\s*(?:n\s*[º°o.]*\s*)?(\d[\d.]*)/g)].pop();
              q2 = ant ? ant[0] : '';
            }
            /* "art. 53 da Resolução", numa resolução: a própria */
            if (/^res/.test(leiId) && /^Resolu[çc][ãa]o(?!\s*(?:n[º°o.]|\d|CNJ|TSE|Conjunta|d[oa]s?\s|que\s))/i.test(q2)) lei = leiId;
            else { lei = q2 ? outraLei(q2, anoEm(ini), tem, T.slice(0, ini)) : null; if (!lei) continue; }
            if ((lei === 'cf' || lei === 'cesc') && /^(Ato\s+das\s+Disposi|ADCT|Disposi[çc][õo]es\s+(Constitucionais\s+)?Transit)/i.test(q2)) adct = true;
          }
          else {
            /* a lei vem antes, entre parênteses: "(Código de Processo Penal, art. 10, § 1º)" */
            /* "(VER CF/88 art. 41 - ...)": a CF, citada logo antes */
            if (/(?<![\w/])(?:CF|CRFB)(?:\s*\/\s*(?:19)?88)?\s*,?\s*$/.test(T.slice(Math.max(0, ini - 16), ini))) { if (!tem('cf') || leiId === 'cf') continue; lei = 'cf'; }
            else {
            const pre = T.slice(Math.max(0, ini - 100), ini).match(RE_PREFIXO);
            const pl = pre ? undefined : leiDoParentese(T, ini);
            if (pre) { const x = outraLei(pre[1], anoEm(ini), tem, T.slice(0, ini)); if (!x) continue; lei = x; }
            else if (pl !== undefined) { const x = pl ? outraLei(pl, anoEm(ini), tem, T.slice(0, ini)) : null; if (!x) continue; lei = x; }
            else if (RE_ANTES_PAR.test(T.slice(Math.max(0, ini - 100), ini))) { const x = outraLei(T.slice(Math.max(0, ini - 100), ini).match(RE_ANTES_PAR)[1], anoEm(ini), tem, T.slice(0, ini)); if (!x) continue; lei = x; }
            else if (RE_OUTRA_DIRETO.test(depois)) { const x = outraLei(depois.match(RE_OUTRA_DIRETO)[1], anoEm(ini), tem, T.slice(0, ini)); if (!x) continue; lei = x; }
            else if (RE_SEGUE_OUTRA.test(depois)) { const x = outraLei(depois.match(RE_SEGUE_OUTRA)[1], anoEm(ini), tem, T.slice(0, ini)); if (!x) continue; lei = x; }
            else if (altera) continue;
            }
          }
        }
        /* na CF: "da Constituição" vai ao texto permanente; "deste Ato", "do ADCT", "- ADCT" ao ADCT; sem dizer, do ADCT vai ao texto
           permanente, salvo se o artigo só existe no ADCT ou se o § citado não existe no do texto permanente ("§ 6º-B do art. 107") */
        if (leiId === 'cf' && lei === 'cf' && !pd && segAdct !== undefined) {
          /* o que vem logo depois, até a próxima menção de artigo (", II, "b", deste Ato"; " da Constituição Federal e o art. 78 deste Ato") */
          const jan = depois.slice(0, 70).split(/\bart(?:igo)?s?\.?\s*\d/i)[0];
          if (/Constitui[çc][ãa]o(?:\s+Federal)?\s*,?\s+de\s+(?!1988)\d{4}/i.test(jan)) continue;   // "art. 23, § 6º, da Constituição de 1967"
          if (adct || /^[^.;\n]*?\b(?:deste|desse|do|no)\s+(?:Ato\s+das\s+Disposi|ADCT)|^\s*[-–]\s*ADCT\b/i.test(jan)) sgAlvo = segAdct;
          else if (/^[^.;\n]*?\b(?:d[ae]s?|n[ao]s?|dest[ae])\s+Constitui[çc][ãa]o/i.test(jan)) sgAlvo = segPerm;
          else if (sgAlvo === segAdct) {
            /* "art. 6º, "caput" e § 1º, da Lei nº 5.107"; "amparadas pelo art. 43 e nas condições do art. 45 da Lei nº 2.004": de outra lei */
            if (/\b(?:d[ao]s?|n[ao]s?)\s+(?:Lei|Decreto|C[óo]digo|Emenda|Medida)\b/.test(jan)
              || /^[^.;]{0,40}?\bart(?:igo)?s?\.?\s*\d+[^.;]{0,25}?\b(?:d[ao]s?|n[ao]s?)\s+(?:Lei|Decreto|C[óo]digo|Emenda|Medida)\b/.test(depois.slice(0, 120))) continue;
            cfAuto = true;
          }
          adct = false;
        }
        /* do ADCT, sem dizer de onde: o § citado decide ("§ 6º-B do art. 107": só o do ADCT tem); sem §, o artigo próximo do ADCT
           ("a contribuição de que trata o art. 74", no art. 75 do ADCT) é do ADCT; o resto, do texto permanente */
        const atual = parseInt(String(l.id), 10);
        const achaCF = (n, suf, fimN, prim) => {
          const c = porNum.get(idArt(n, suf)) || [], p = c.find(x => x[1] === segPerm), a = c.find(x => x[1] === segAdct);
          if (!p || !a) return (p || a || [null])[0];
          const pa = (prim && T.slice(Math.max(0, ini - 40), ini).match(/§\s*(\d+)\s*[º°o]?(?:\s*-\s*([A-Z]))?\s+(?:d[oa]|n[oa])\s+(?:caput\s+d[oa]\s+)?$/))
            || T.slice(fimN, fimN + 30).match(/^\s*,\s*§\s*(\d+)\s*[º°o]?(?:\s*-\s*([A-Z])(?![A-Za-zà-ú]))?/);
          if (pa) {
            const tp = temPar(p[0], [pa[1], pa[2]]), ta = temPar(a[0], [pa[1], pa[2]]) || /Revogad/i.test(String(arts[pos.get(a[0])].h || ''));
            if (tp !== ta) return ta ? a[0] : p[0];
          }
          return Math.abs(parseInt(n, 10) - atual) <= 10 ? a[0] : p[0];
        };
        /* "(art. 121)" numa lista aberta por "...tipificados no Decreto-Lei nº 2.848 ... Código Penal, consumados ou tentados:",
           quando o artigo não existe nesta lei: é o artigo da lei que abriu a lista */
        RE_NUM.lastIndex = 0; const lista = m[0]; let mn, primeiro = true;
        const base = m[1].length;
        if (lei === leiId && !pd && !RE_MESMA.test(depois) && /\(\s*$/.test(T.slice(Math.max(0, ini - 3), ini))) {
          const m1 = RE_NUM.exec(lista.slice(base)); RE_NUM.lastIndex = 0;
          if (m1 && !acha(m1[1], m1[2], sgAlvo)) {
            const ab = abreLista.filter(x => x[0] < ini).pop();
            const outra = ab ? outraLei(ab[1], anoEm(ab[0]), tem, T.slice(0, ab[0])) : null;
            if (outra && outra !== leiId) lei = outra;
          }
        }
        /* "Com as penas do art. 121, § 2º, do Código Penal...; Com as penas do art. 129, § 2º...": o artigo que não existe nesta lei
           continua na lei do link anterior, logo antes */
        if (lei === leiId && !pd && !RE_MESMA.test(depois)) {
          const m1 = RE_NUM.exec(lista.slice(base)); RE_NUM.lastIndex = 0;
          const ant = links.filter(x => x[0] < ini).sort((x, y) => x[0] - y[0]).pop();
          if (m1 && !acha(m1[1], m1[2], sgAlvo) && ant && ant[2] !== leiId && ini - ant[1] < 300) {
            /* a lei citada logo depois, na mesma oração, decide: "art. 78-A combinado com o art. 78-I da Lei nº 10.233" (Decreto 11.129),
               "§ 1º do art. 18-A observado ainda o disposto nos §§ 4º e 4º-B do referido artigo da Lei Complementar nº 123" (LC 214),
               "art. 476-A do Anexo ao Decreto nº 5.452" (Decreto 9.580) — não a do link anterior */
            const dep = depois.match(/^(?:[^.;,\n]|(?<=\b[Aa]rts?)\.){0,90}?\b(?:d[oa]s?|n[oa]s?|ao)\s+((?:Lei|Decreto|C[óo]digo|Medida\s+Provis|Constitui|Emenda|Consolida)[\s\S]{0,140})/);
            if (dep) { const x = outraLei(dep[1], anoEm(ini), tem, T.slice(0, ini)); if (!x) continue; lei = x; }
            else {
            /* sem outra lei citada no meio (a do próprio link anterior, logo depois dele, não conta) */
            const meio = T.slice(ant[1], ini); let outraNoMeio = false, x; RE_MENCAO.lastIndex = 0;
            while ((x = RE_MENCAO.exec(meio))) if (x.index > 90) outraNoMeio = true;
            if (!outraNoMeio) lei = ant[2];
            }
          }
        }
        while ((mn = RE_NUM.exec(lista))) {
          if (mn.index < base) continue;
          if (/§\s*$/.test(lista.slice(0, mn.index))) continue;   /* "arts. 83, 84, § 1º, 86 e 96": o § do meio não é artigo */
          const a = primeiro ? ini : ini + mn.index, b = ini + mn.index + mn[0].length;
          const art = lei === leiId && !(adct && lei === 'cesc') ? (pd ? (porNum.get(idArt(mn[1], mn[2])) || []).filter(x => x[1] === sgAlvo).map(x => x[0])[0] : cfAuto ? achaCF(mn[1], mn[2], ini + mn.index + mn[0].length, primeiro) : acha(mn[1], mn[2], sgAlvo))
            /* Carta da ONU (Decreto 19.841): os arts. 1º e 2º do decreto vêm antes, e os da Carta ficam "1~2" e "2~2" */
            : lei === 'd19841' && !mn[2] && +mn[1] <= 2 ? idArt(mn[1]) + '~2' : (adct ? 'ADCT-' : '') + idArt(mn[1], mn[2]);
          if (art) poe(a, b, lei, art);
          primeiro = false;
        }
      }
      RE_REL.lastIndex = 0;
      while ((m = RE_REL.exec(T))) {
        if (q[m.index]) continue;
        const i = pos.get(String(l.id)), d = /^(antecedente|anterior|precedente)$/i.test(m[2]) ? -1 : 1;
        const alvo = arts[i + d]; if (alvo) poe(m.index, m.index + m[0].length, leiId, String(alvo.id), 1);
      }
      if (!links.length) continue;
      /* links no HTML, do fim para o começo */
      let nh = h;
      links.sort((x, y) => y[0] - x[0]).forEach(([a, b, lei, art, rel]) => {
        const p = noHTML(tx, a, b, rel); if (!p) return;
        nh = nh.slice(0, p[0]) + `<a class="rem" href="#/lei/${lei}/${encodeURIComponent(art)}">` + nh.slice(p[0], p[1]) + '</a>' + nh.slice(p[1]);
      });
      if (nh !== h) out.html[l.id] = nh;
    }
    return out;
  }
  const api = { LEIS: new Set(LEIS), analisa, anoDe, textoDe, outraLei };
  raiz.Remissoes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
