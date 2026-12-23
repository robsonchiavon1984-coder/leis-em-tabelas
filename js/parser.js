/* =====================================================================
   Leis em Tabelas — conversor do texto oficial em linhas de tabela
   Mesmo algoritmo usado para montar os dados do site (ferramentas/parser.py).
   Entrada: HTML do texto da norma (Portal da Legislação, Planalto, CNJ...).
   Saída: [{t:'h',n,x} | {t:'a',id,r,h,rv,rb} | {t:'p'|'x',id,r,h}]
   ===================================================================== */
(function (root) {
  'use strict';
  const NIVEIS = [[/^PARTE\b/i, 1], [/^LIVRO\b/i, 2], [/^T[ÍI]TULO\b/i, 3], [/^CAP[ÍI]TULO\b/i, 4], [/^SEC?[ÇC][ÃA]O\b/i, 5], [/^SUBSEC?[ÇC][ÃA]O\b/i, 6]];
  const RE_HEAD = /^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI][TL]ULO|SEC?[ÇC][ÃA]O|SUBSEC?[ÇC][ÃA]O)\b/i;
  const RE_SO_ROTULO = /^(PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI][TL]ULO|SEC?[ÇC][ÃA]O|SUBSEC?[ÇC][ÃA]O)\s+([IVXLCDM]+(?:\.\d+)?|[ÚU]NIC[OA]|\d+|[A-Z]|PRIMEIR[OA]|SEGUND[OA]|TERCEIR[OA]|QUART[OA]|QUINT[OA]|SEXT[OA]|S[ÉE]TIM[OA]|OITAV[OA]|NON[OA]|D[ÉE]CIM[OA])(-[A-Z])?\s*$/i;
  const RE_ARTS_GRUPO = /^\s*Arts\.?\s*(\d[\d.]*)[ºo°]?(-[A-Z])?\.?\s*(?:,\s*\d[\d.]*[ºo°]?(?:-[A-Z])?\.?\s*)*(?:e|a|até)\s+\d[\d.]*[ºo°]?(?:-[A-Z])?\.?/;
  const RE_TRACO = /^((?:PARTE|LIVRO|SUBT[ÍI]TULO|T[ÍI]TULO|CAP[ÍI]TULO|SEC?[ÇC][ÃA]O|SUBSEC?[ÇC][ÃA]O)\s+(?:[IVXLCDM]+|[ÚU]NIC[OA]|\d+)(?:-[A-Z])?)\s+(?![—–-])(?=\S)/i;
  const RE_ART = /^\s*(?:Art|ART)(?:igo|IGO|\s*\.)?\s*(\d[\d.]*\d|\d)\s*([º°ªo](?![a-zà-ú]))?\.?((?:-[A-Z]{1,2}(?![a-zà-ú\w]))+|[A-Z](?=\.\s)|)\s*[.\-–—]?\s*/;
  const RE_ARTIGO_SO = /^\s*(?:Artigo|ARTIGO)\s+(\d+|[IVXLC]+|[A-Za-zÀ-ú]+(?:\s+[A-Za-zÀ-ú]+)?)\s*[º°o]?\s*[.:\-–]?\s*$/;
  const RE_ANEXO = /^\s*ANEXO\b/i;
  const NOTA_KW = 'Reda[çc][ãa]o dada|Reda[çc][ãa]o da\\s+pel|Inclu[íi]d[oa]|Acrescid[oa]|Acrescentad[oa]|Revogad[oa]|Vide\\b|Vig[êe]ncia|Regulamento|Regulamenta[çc][ãa]o|Promulga[çc][ãa]o|Produ[çc][ãa]o de efeito|Renumerad[oa]|Vetad[oa]|VETAD[OA]|Suprimid[oa]|Express[ãa]o|Execu[çc][ãa]o suspensa|Declarad[oa]|Restabelecid[oa]|Convertid[oa]|Transformad[oa]|Inclus[ãa]o|Prorrogad[oa]|Revigorad[oa]|Mantid[oa]|Retificad[oa]|Republicad[oa]|Em vigor|Efic[áa]cia|Texto compilado|Alterad[oa]|Vide ADI|ADI|ADC|ADPF|Partes? mantida|Promulgad[oa]|Sem efeito|Ressalvad[oa]|' +
    // "(Rejeitada)" (medida provisória que revogou, Lei 12.965), "(Prorrogação de prazo)", "(Parte promulgada pelo Congresso Nacional)",
    // "(Artigo incluído pela Lei...)", "(Parágrafo Revogado pela LCP...)"
    'Rejeitad[oa]|Prorroga[çc][ãa]o de prazo|Partes? promulgada|(?:Artigo|Inciso|Par[áa]grafo|Al[íi]nea|Item|Caput)\\s+(?:[Ii]nclu[íi]d|[Rr]evogad|[Aa]crescid|[Rr]enumerad|[Aa]lterad)';
  const RE_NOTA = new RegExp('\\((?:\\s|&nbsp;)*(?:' + NOTA_KW + ')(?:[^()]|\\([^()]*\\))*\\)', 'g');
  const RE_NOTA_I = new RegExp(RE_NOTA.source, 'gi');
  /* nota em minúsculas nas normas de fora do Portal ("(redação dada pelo Provimento n. 180, de 16.8.2024)", CNJ) */
  const RE_NOTA_FORA = /\((?:\s|&nbsp;)*(?:reda[çc][ãa]o(?:(?:\s|&nbsp;)+[^()]{0,60}?)?(?:\s|&nbsp;)+(?:dada|revogad[oa]s?|inclu[íi]d[oa]s?)(?:\s|&nbsp;)*,?|inclu[íi]d[oa]s?|acrescid[oa]s?|acrescentad[oa]s?|revogad[oa]s?(?:(?:\s|&nbsp;)+tacitamente(?:\s|&nbsp;)*,?)?|renumerad[oa]s?|alterad[oa]s?)(?:\s|&nbsp;)+(?:pel[oa]s?|por)(?:\s|&nbsp;)(?:[^()]|\([^()]*\))*\)/gi;
  let notaFora = false;
  /* artigo que altera outra norma e abre o texto citado: "passa(m) a vigorar com a(s) seguinte(s) ...: “" */
  const RE_ALTERA_CITA = /(passa[m]?\s+a\s+vigorar|seguintes?\s+(reda[çc][ãa]o|altera[çc][õo]es|dispositivos?|acr[ée]scimos?))[^“"]{0,400}[“"]/i;
  /* título que termina numa preposição ou conjunção ("Do Sistema de Monitoramento de Ordens Judiciais e" + "Integridade do Ambiente de Crédito") */
  const RE_FIM_CONECTOR = /\s(e|ou|de|da|do|das|dos|pelo|pela|pelos|pelas|em|no|na|nos|nas|para|com|contra|sobre|entre|perante|por|sem|a|o|as|os|à|às|ao|aos)\s*$|,\s*$/i;
  /* (Portal) a linha de baixo, sem rótulo, continua o nome do título de cima: os dois em maiúsculas e a de baixo não começa um nome
     novo ("DOS CRIMES CONTRA A SEGURANÇA" + "EXTERNA DO PAÍS", CPM; "DAS ENTIDADES DE PREVIDÊNCIA COMPLEMENTAR" + "PATROCINADAS PELO
     PODER PÚBLICO...", LC 108), ou, em minúsculas, começa por adjetivo ("Do Reconhecimento e Execução de Sentenças" + "Arbitrais
     Estrangeiras", Lei 9.307) */
  function continuaNomePortal(ant, txt) {
    const i = ant.indexOf(' — '); const nome = i >= 0 ? ant.slice(i + 3) : '';
    if (!nome || txt.length >= 90 || /[.;:)]$/.test(nome) || /[.;:]$/.test(txt)) return false;
    if (txt === txt.toUpperCase() && nome === nome.toUpperCase())
      return !/^(D[AO]S?|DISPOSI[ÇC]|NORMAS?|PRINC[ÍI]PIOS?|PARTE|DEFINI[ÇC])(?![A-Za-zÀ-ú])/.test(txt);
    const m = txt.match(/^[A-ZÀ-Ú][a-zà-ú]+(?:árias|ários|ivas|ivos|ais|ares)(?![A-Za-zÀ-ú])/);
    return !!m && txt.includes(' ') && !nome.toLowerCase().includes(m[0].toLowerCase());
  }
  /* (fontes fora do Portal) a linha centralizada continua o nome do título de cima: este termina em preposição ou conjunção,
     ou a linha começa em minúscula ("de Operação e Situações...") ou, toda em maiúsculas, por adjetivo ("EXTRAJUDICIAIS") */
  const continuaTitulo = (ant, txt) => ant.includes('—') && (RE_FIM_CONECTOR.test(ant) || /^[a-zà-ú]/.test(txt)
    || (txt === txt.toUpperCase() && /^[A-ZÀ-Ú]+(ÁRIAS?|ÁRIOS?|IVAS?|IVOS?|ICAS?|ICOS?|AL|AIS)(?![A-Za-zÀ-ú])/.test(txt)));
  /* linha que é só uma nota, mesmo sem o parêntese de abertura ou com o nome do nível antes ("(Seção renumerada pelo Provimento n. 190...)") */
  const RE_SO_NOTA_FORA = /^\(?[^()]{0,40}\b(?:reda[çc][ãa]o\s+dada|inclu[íi]d[oa]s?|renumerad[oa]s?|revogad[oa]s?|acrescid[oa]s?|alterad[oa]s?)\s+pel[oa]s?\s[^()]*\)?\s*\.?$/i;
  /* rótulo no começo de um dispositivo todo riscado, nas normas de fora do Portal (sem o <span class="rotulo">) */
  // o parágrafo riscado inteiro (com os incisos) traz a nota no último inciso ("IV – ...</s> (Redação do § 12 revogada...)",
  // Constituição de SC, art. 120): o rótulo é o do parágrafo que a nota nomeia, não o do inciso
  function rotuloDaNota(rot, nota) {
    if (!/^(?:[IVXLCDM]+\s*[-–—]|[a-z]\))$/.test(rot) || /\b(?:incisos?|al[íi]neas?)\b/i.test(nota)) return rot;
    const m = /\bd[oa]\s+(§\s*\d+\s*[º°o]?|par[áa]grafo\s+[úu]nico)(?=[\s,)])/i.exec(nota);
    // "(Redação do art 21 e seus incisos revogada...)" no último inciso (Lei 17.492/SC): a nota é do artigo; o rótulo do inciso sai
    if (!m) return /\bd[oa]s?\s+art\.?\s*\d/i.test(nota) && !/\b(?:inciso|al[íi]nea)\s+(?:[IVXLCDM]+\b|[“"]?[a-z]\b)/i.test(nota) ? '' : rot;
    return /^par/i.test(m[1]) ? 'Parágrafo único.' : m[1].replace(/\s+/g, ' ');
  }
  const RE_ROT_RISCADO = /^(Art\.?\s*\d+(?:\.\d{3})*\s*[º°o]?(?:\s*-\s*[A-Z]{1,2})?\.?|§\s*\d+\s*\.?\s*[º°o]?|Par[áa]grafo\s+[úu]nico\.?|[IVXLCDM]+\s*[-–—]|[a-z]\))(?=\s|$)/;
  const RE_REVOGADO = /^[\s.;:,–-]*\(?\s*(Revogad[oa]s?|VETAD[OA]S?|Vetad[oa]s?|Suprimid[oa])\b/i;
  const FIM = ['data-assinatura', 'assinatura', 'referenda', 'dou', 'chefe'];
  const ALLOWED = new Set(['P', 'B', 'I', 'U', 'SUP', 'SUB', 'BR', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'SPAN', 'UL', 'OL', 'LI']);
  const ORD = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5, sexto: 6, 'sétimo': 7, setimo: 7, oitavo: 8, nono: 9, 'décimo': 10, decimo: 10, 'único': 1, unico: 1, dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20 };
  const BASE10 = { 'décimo': 10, decimo: 10, 'vigésimo': 20, vigesimo: 20, 'trigésimo': 30, trigesimo: 30 };
  const ROM = { I: 1, V: 5, X: 10, L: 50, C: 100 };

  const ws = s => String(s || '').replace(/[ \t\r\n\u00a0]+/g, ' ').trim();
  function romano(x) { let t = 0; for (let i = 0; i < x.length; i++) { const v = ROM[x[i]]; t += (i + 1 < x.length && ROM[x[i + 1]] > v) ? -v : v; } return t; }
  /* 'LIVRO I', 'Seção única', 'TÍTULO PRELIMINAR' são níveis da lei; 'Livro de Presença', 'Seção Judiciária' não */
  function nivelOk(txt) {
    const m = RE_HEAD.exec(txt); if (!m) return false;
    const resto = txt.slice(m[0].length);
    return /^\s*($|[—–.:]|-\s)/.test(resto) || txt === txt.toUpperCase() ||
      /^\s+([IVXLCDM]+\b|\d|[ÚU]NIC[OA]\b|GERAL\b|ESPECIAL\b|COMPLEMENTAR\b|PRELIMINAR\b|PRIMEIR|SEGUND|TERCEIR|QUART|QUINT|SEXT|S[ÉE]TIM|OITAV|NON[OA]\b|D[ÉE]CIM)/i.test(resto);
  }
  function nivel(t) { for (const [rx, n] of NIVEIS) if (rx.test(t)) return n; return 3; }
  const RE_NOTA_ABERTA = /(<a\b[^>]*>\s*\(\s*(?:(?:Reda[çc][ãa]o da(?:da)?|Inclu[íi]d[oa]s?|Acrescid[oa]s?|Revogad[oa]s?|Renumerad[oa]s?|Vide)\s[^()<>]*?(?:\b(?:de|em)\s+(?:\d{1,2}\.\d{1,2}\.)?\d{4})|Vig[êe]ncia|Produ[çc][ãa]o de efeitos?|Regulamento))(\s*<\/a>(?:\s|<\/(?:b|i|u|em|strong|span|del|strike|s|font|sup)>)*(?=<\/p|<\/h[1-6]|<br|<\/td|<\/li|<\/div|<a\b[^>]*>\s*\())/gi;
  function preHtml(h) {
    return String(h).replace(/<sup>\s*(?:<u>)?\s*o\s*(?:<\/u>)?\s*<\/sup>/gi, 'º').replace(/<sup>\s*(?:<u>)?\s*a\s*(?:<\/u>)?\s*<\/sup>/gi, 'ª').replace(/&nbsp;/g, ' ')
      // nota sem o ")" no fim do bloco ("(Redação dada pela Lei nº 13.986, de 2020</a></p>", Leis 11.076, 8.929, 8.112...): fecha
      .replace(RE_NOTA_ABERTA, '$1)$2')
      // artigos revogados numa linha só, separados por quebra ("Art. 3º (Revogado...)<br> Art. 4º (Revogado...)", DL 37): um parágrafo para cada
      .replace(/<br\s*\/?>(\s*)(?=Arts?\.?\s*\d+(?:[^<]|<(?:em|i|b|strong|u)\b[^>]*>|<\/(?:em|i|b|strong|u)>){0,80}?(?:<a[^>]*>)?\s*\(\s*(?:Revogad|Vetad|VETAD|Suprimid))/g, '</p><p>$1')
      // "At. 248.", "Ar. 337." (Código Eleitoral): erro de digitação no rótulo
      .replace(/(<p[^>]*>\s*)A[tr]\.(\s*\d)/g, '$1Art.$2')
      // "Art. 1.º" (Provimento CNJ 195): o ponto antes do ordinal
      .replace(/(Art\.\s*\d+)\.([º°])/g, '$1$2')
      // "Art. 397- C." (Código Nacional de Normas do CNJ): o espaço depois do hífen
      .replace(/(Art\.\s*\d+)-\s+([A-Z]{1,2})\.(?=\s)/g, '$1-$2.')
      // "5Art. 33." (Resolução CNJ 75): a chamada de nota de rodapé grudada no rótulo
      .replace(/(<p\b[^>]*>\s*)\d{1,2}(Art\.\s*\d)/g, '$1$2')
      // "rtigo 29" (CEDAW): o "A" caiu
      .replace(/(<p class="centralizado">\s*(?:<[^>]+>\s*)*)rtigo(\s+\d)/g, '$1Artigo$2')
      // rótulos que faltam ou se repetem no texto do Planalto: CEDAW art. 22; Convenção 81 da OIT arts. 25 e 32; Convenção 124 da OIT art. XII
      .replace(/(<p>\s*)(?=As Agências Especializadas terão direito a estar representadas)/g, '<p class="centralizado">Artigo 22</p> $1')
      .replace(/(<p class="centralizado">\s*III PARTE<\/p>\s*<p class="centralizado">\s*MEDIDAS DIVERSAS<\/p>)(?=\s*<p>\s*1\. Todo Membro da Organização Internacional do Trabalho que ratifica a presente convenção pode)/g, '$1 <p class="centralizado">Artigo 25</p>')
      .replace(/(<p class="centralizado">\s*IV PARTE<\/p>)(?=\s*<p>\s*As ratificações formais da presente convenção serão comunicadas)/g, '$1 <p class="centralizado">Artigo 32</p>')
      .replace(/(<p class="centralizado">\s*)Artigo XI\s*(<\/p>\s*<p>\s*1\. Caso a Conferência adote nova Convenção de revisão)/g, '$1Artigo XII$2')
      // dois títulos no mesmo parágrafo centralizado ("TÍTULO II<br> Da Organização...<br> CAPÍTULO I<br> Da Criação...", Lei 9.096): um parágrafo para cada
      .replace(/(<(p|h[1-6])\b[^>]*>)((?:(?!<\/\2>)[\s\S])*?)(<\/\2\s*>)/gi, (m, a, t, c, f) => t.toLowerCase() !== 'p' || /centralizado/.test(a) ? separaNiveis(a, c, f) : m)
      // "Art. 18</span> - A (VETADO)" com id "art18a" (LC 95): o rótulo é "Art. 18-A"
      .replace(/<p id="art(\d+)([a-z])">(\s*<span class="rotulo">[^<]*?Art\.?\s*\1)(\s*<\/span>)\s*-\s*([A-Za-z])(?=[\s(])/g, (m, n, l, a, b, L) => L.toLowerCase() === l ? a + '-' + L.toUpperCase() + b + ' ' : m);
  }
  const RE_MP_EM_CURSO = /^\s*\d+\s*(?:Artigos?|Par[áa]grafos?|Incisos?|Al[íi]neas?|Itens?)\b.{0,80}?(?:alterad|acrescentad|revogad|inclu[íi]d).{0,40}?pel[ao]\s+Medida\s+Provis[óo]ria/i;
  /* artigo que só tem rótulos e a nota de revogação ("Art. 122 (Revogado...) Parágrafo único. (Revogado...)") */
  function ehToco(l) {
    const t = l.h.replace(/<span class="nt">.*?<\/span>/g, '').replace(/<[^>]+>/g, ' ').replace(/Par[áa]grafo\s+[úu]nico|§\s*\d+\s*[º°o]?|\b[IVXLC]+\s*[-–]|\b[a-z]\)/g, ' ');
    // (também o vetado e o todo riscado, sem texto: "Art. 19 (VETADO)" e o art. 19 incluído depois, Lei 6.938; "Art. 61-D" riscado e a
    // redação nova, LC 123)
    return !t.replace(/[\s.;:,–\-()]+/g, '') && (l.h.includes('Revogad') || l.h.toUpperCase().includes('VETAD') || !l.h.replace(/<[^>]+>|\s/g, ''));
  }
  /* rótulo com "." ou marca do Portal no lugar do nome, tirada a nota ("CAPÍTULO III-A (Incluído...).", Lei 12.651;
     "CAPÍTULO II-A (Incluído...) Produção de efeitos", Lei 9.250): fica só o rótulo */
  const RE_ROT_MARCA = /^((?:PARTE|LIVRO|SUBT[ÍI]TULO|T[ÍI]TULO|CAP[ÍI][TL]ULO|SUBSEC?[ÇC][ÃA]O|SEC?[ÇC][ÃA]O)\s+\S+?)\s*(?:[.:;]|Vig[êe]ncia encerrada|Vig[êe]ncia|Produ[çc][ãa]o de efeitos?)\s*$/i;
  const tiraMarcaRotulo = x => x.replace(RE_ROT_MARCA, '$1');
  function arrumaTitulo(x) {
    x = x.normalize('NFC');   // "Sec\u0327a\u0303o IV-A" (Lei 11.101): letras compostas
    // letra separada do resto da palavra no Portal ("Do D ireito", "D o Direito à Cultura": Estatuto da Juventude; "Comp osição": Lei 13.675)
    x = x.replace(/(?<=[\s—–])D (?=[a-zà-ú])/g, 'D').replace('Comp osição', 'Composição');
    // link "Regulamento" no fim do título em maiúsculas (CF, Capítulo III do Título VII)
    if (x.endsWith(' Regulamento') && !/[a-zà-ú]/.test(x.slice(0, -12))) x = x.slice(0, -12).replace(/\s+$/, '');
    // fecho de aspas da lei que incluiu o título ("DAS MEDIDAS PROTETIVAS DE URGÊNCIA”", CPP; "...Outorga Florestal’", Lei 11.284)
    if (/[”’"]$/.test(x) && !/[“‘"]/.test(x.slice(0, -1))) x = x.slice(0, -1).replace(/\s+$/, '');
    // rubrica do artigo repetida no fim do nome ("Do Crime de Descumprimento de Medidas Protetivas de Urgência <br> Descumprimento de
    // Medidas Protetivas de Urgência", Lei 11.340)
    x = x.replace(/(?<=\s)(\S.{14,}?)\s+\1$/, '$1');
    return x;
  }
  const RE_ABRE_IN = /<(b|strong|i|em|u|span|font)\b[^>]*>/gi, RE_FECHA_IN = /<\/(b|strong|i|em|u|span|font)\s*>/gi;
  /* quebra o título antes de outro nível ("<br> CAPÍTULO I"), se nada de negrito/itálico ficar aberto antes da quebra */
  function separaNiveis(abre, cont, fecha) {
    const out = []; let ult = 0;
    for (const m of cont.matchAll(RE_BR_NIVEL)) {
      const pre = cont.slice(0, m.index);
      if ((pre.match(RE_ABRE_IN) || []).length !== (pre.match(RE_FECHA_IN) || []).length) continue;
      if (!cont.slice(ult, m.index).replace(/<[^>]+>|\s/g, '')) continue;
      out.push(cont.slice(ult, m.index)); ult = m.index + m[0].length;
    }
    out.push(cont.slice(ult));
    return abre + out.join(fecha + abre) + fecha;
  }
  const RE_BR_NIVEL = /<br\s*\/?>\s*(?=(?:<[^>]+>\s*)*(?:PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SEC?[ÇC][ÃA]O|SUBSEC?[ÇC][ÃA]O|Parte|Livro|T[íi]tulo|Cap[íi]tulo|Sec?[çc][ãa]o|Subse[çc][ãa]o)\s+(?:[IVXLCDM]+|[ÚU]NIC[OA]|[Úú]nic[oa]|GERAL|ESPECIAL|Geral|Especial)(?![A-Za-zÀ-ú]))/g;
  function temClasse(el, lista) { const c = (el.getAttribute && el.getAttribute('class')) || ''; return lista.some(x => (' ' + c + ' ').indexOf(' ' + x + ' ') >= 0); }

  function limpa(el) {
    const box = el.ownerDocument.createElement('div');
    box.appendChild(el.cloneNode(true));
    box.querySelectorAll('s,strike,del,script,style,img,iframe,button,input').forEach(x => x.remove());
    box.querySelectorAll('a').forEach(a => {
      const cls = a.getAttribute('class') || '';
      if (/marca/.test(cls) && !ws(a.textContent).replace(/[\[\]]/g, '')) a.remove(); else a.replaceWith(...a.childNodes);
    });
    for (const t of [...box.querySelectorAll('*')].reverse()) {
      const nome = t.tagName;
      if (nome === 'STRONG' || nome === 'EM') {
        const n = box.ownerDocument.createElement(nome === 'STRONG' ? 'b' : 'i');
        n.append(...t.childNodes); t.replaceWith(n); continue;
      }
      if (!ALLOWED.has(nome)) { t.replaceWith(...t.childNodes); continue; }
      const cls = t.getAttribute('class') || '';
      const keep = {};
      if (nome === 'SPAN') {
        if (/\brotulo\b/.test(cls)) keep['class'] = 'r'; else { t.replaceWith(...t.childNodes); continue; }
      }
      if (nome === 'TD' || nome === 'TH') ['colspan', 'rowspan'].forEach(k => { if (t.getAttribute(k)) keep[k] = t.getAttribute(k); });
      [...t.attributes].forEach(a => t.removeAttribute(a.name));
      Object.entries(keep).forEach(([k, v]) => t.setAttribute(k, v));
    }
    return box.innerHTML.replace(/\s+/g, ' ').replace(/<p>\s*<\/p>/g, '').replace(/<b>\s*<\/b>/g, '').replace(/<span class="r">\s*<\/span>/g, '').trim();
  }
  /* texto solto entre parágrafos (o Portal fecha o parágrafo antes de um link: Decreto 9.830, art. 14): volta ao parágrafo
     de antes; e o pedaço que continua a frase ("ou no art. 4º-A...", ", e com observância...") se junta a ele */
  function costura(h) {
    const partes = h.split(/(<p>[\s\S]*?<\/p>|<table\b[\s\S]*?<\/table>)/);
    const tx = x => ws(x.replace(/<[^>]+>/g, ' '));
    if (!partes.filter((x, i) => i % 2 === 0).map(tx).some(t => t && !RE_HEAD.test(t))) return h;
    const junta = (a, b) => { b = b.trim(); return a.slice(0, -4).replace(/\s+$/, '') + (/^(<[^>]+>)*[,.;:)]/.test(b) ? '' : ' ') + b + '</p>'; };
    const out = [];
    partes.forEach((x, i) => {
      if (i % 2) { out.push(x); return; }
      const t = tx(x); if (!t) return;
      if (RE_HEAD.test(t) || !out.length || !out[out.length - 1].startsWith('<p>')) out.push(x);
      else out[out.length - 1] = junta(out[out.length - 1], x);
    });
    const res = [];
    for (const x of out) {
      if (res.length && res[res.length - 1].startsWith('<p>') && x.startsWith('<p>')) {
        const t = tx(x.slice(3, -4)), ant = tx(res[res.length - 1].slice(3, -4));
        if ((/^[,.;:)]/.test(t) || (/^[a-zà-ú]/.test(t) && !/^[a-z]{1,2}\)/.test(t) && !/[.:;!?]$|[;:,]\s*(e|ou)$/.test(ant))) && !x.startsWith('<p> <span class="r">') && !x.startsWith('<p><span class="r">')) { res[res.length - 1] = junta(res[res.length - 1], x.slice(3, -4)); continue; }
      }
      res.push(x);
    }
    return res.join('');
  }
  const RE_MARCA_FIM = /(?:\s*(?:Vig[êe]ncia encerrada|Vig[êe]ncia|Produ[çc][ãa]o de efeitos?|Regulamento|Regulamenta[çc][ãa]o|Mensagem de veto|Texto compilado))+\s*$/;
  function marcaNotas(h) {
    const ps = h.split(/(<[^>]+>)/).map(p => p.startsWith('<') ? p : p.replace(RE_NOTA, m => '<span class="nt">' + m + '</span>')).join('').split(/(<[^>]+>)/);
    // links do Portal sem parênteses no fim do parágrafo ("...de suas atividades.   Vigência", "a filiação partidária; Regulamento",
    // "§ 4º  Produção de efeito"): são marcas de nota, não texto da lei
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.startsWith('<') || !['</p>', '<span class="nt">', ''].includes(i + 1 < ps.length ? ps[i + 1] : '')) continue;
      const m = RE_MARCA_FIM.exec(p);
      if (!m) continue;
      const pre = p.slice(0, m.index);
      if (pre.trim() && !/[.;:,)\]—–\-º°>]\s*$/.test(pre) && !/\s\s$/.test(pre)) continue;
      const g = m[0], ini = m.index + g.length - g.trimStart().length, fim = m.index + g.length - (g.length - g.trimEnd().length);
      ps[i] = p.slice(0, ini) + '<span class="nt">' + p.slice(ini, fim) + '</span>' + p.slice(fim);
    }
    h = ps.join('');
    if (notaFora) { let dentro = false; h = h.split(/(<[^>]+>)/).map(p => { if (p.startsWith('<')) { dentro = p === '<span class="nt">' || (dentro && p !== '</span>'); return p; } return dentro ? p : p.replace(RE_NOTA_FORA, m => '<span class="nt">' + m + '</span>'); }).join(''); }
    return h;
  }
  function artReal(b) {
    if (b.getAttribute('data-cit')) return false;   // artigo transcrito numa emenda constitucional
    if (!/^art\d/.test(b.getAttribute('id') || '') || !b.querySelector('span.rotulo')) return false;
    const t = textoBloco(b).replace(/\u00a0/g, ' ').replace(/^\s+/, '');
    return !!t && !'“"‘«'.includes(t[0]) && RE_ART.test(t);
  }
  /* recuo (blockquote) que só tem títulos (h1 a h6), sem texto citado entre aspas */
  function soTitulos(c) {
    const hs = [];
    for (const x of c.childNodes) {
      if (x.nodeType === 3) { if (ws(x.nodeValue)) return false; continue; }
      if (x.nodeType !== 1) continue;
      if (!/^H[1-6]$/.test(x.tagName)) {
        if (!ws(x.textContent) && !x.querySelector('img,table')) continue;   // "<b></b>" vazio antes do título
        return false;
      }
      hs.push(x);
    }
    return hs.length > 0 && !hs.some(h => /^[“"‘«]/.test(ws(h.textContent)));
  }
  /* bloco de texto alterado (div.alteracao, às vezes um dentro do outro) que só tem recuos com títulos */
  /* bloco de texto alterado que só tem, centralizados, o rótulo de um artigo de convenção ("Artigo 19") e o nome dele */
  function soRotuloArtigo(c) {
    const ps = [...c.querySelectorAll('p')];
    if (!ps.length || ps.length > 3 || ps.some(p => !/\bcentralizado\b/.test(p.getAttribute('class') || ''))) return false;
    if (c.textContent.replace(/\s+/g, '') !== ps.map(p => p.textContent).join('').replace(/\s+/g, '')) return false;
    return /^Artigo\s+\d+$/.test(ws(ps[0].textContent));
  }
  function soTitulosAlt(c) {
    const els = [...c.children];
    if (!els.length || [...c.childNodes].some(x => x.nodeType === 3 && ws(x.nodeValue))) return false;
    return els.every(x => (/^H[1-6]$/.test(x.tagName) && !/^[“"‘«]/.test(ws(x.textContent)))
      || (x.tagName === 'BLOCKQUOTE' && soTitulos(x)) || (x.tagName === 'DIV' && /\balteracao\b/.test(x.getAttribute('class') || '') && soTitulosAlt(x)));
  }
  function* blocos(raiz) {
    for (const c of [...raiz.childNodes]) {
      if (c.nodeType === 3) { if (ws(c.nodeValue)) yield ['txt', c]; continue; }
      if (c.nodeType !== 1) continue;
      const n = c.tagName.toLowerCase();
      if (n === 'table' && [...c.querySelectorAll('p')].filter(p => RE_ART.test(p.textContent.replace(/\u00a0/g, ' '))).length >= 2) {
        for (const td of c.querySelectorAll('td,th')) yield* blocos(td);
        continue;
      }
      // títulos da própria lei dentro de um recuo (Código Penal, antes do art. 32: "TÍTULO V — DAS PENAS"): são títulos
      if (n === 'blockquote' && soTitulos(c)) { yield* blocos(c); continue; }
      if (['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'blockquote', 'ul', 'ol', 'pre'].includes(n)) { yield [n, c]; continue; }
      if (n === 'div') {
        const cls = c.getAttribute('class') || '';
        // o rótulo "Artigo 19" e o nome do artigo que o Portal pôs num bloco de texto alterado (Convenção de Mérida): são da própria norma
        if (/\balteracao\b/.test(cls) && !(c.parentElement && c.parentElement.closest('div.alteracao')) && soRotuloArtigo(c)) { for (const p of c.querySelectorAll('p')) yield ['p', p]; continue; }
        if (/\balteracao\b/.test(cls) && !(c.parentElement && c.parentElement.closest('div.alteracao'))) {
          // texto que altera outra norma: fica dentro do artigo corrente (salvo artigo verdadeiro posto ali por engano)
          let real = false;
          // só títulos num recuo (Código Civil, antes do art. 1.728: "TÍTULO IV — Da Tutela..."): decide-se no artigo corrente
          const soH = soTitulosAlt(c);
          for (const [kk, b] of blocos(c)) { if (!real && kk === 'p' && artReal(b)) real = true; yield [real ? kk : (soH ? 'alth' : 'alt'), b]; }
          continue;
        }
        if (c.querySelector('table') && !c.querySelector(':scope>p,:scope>h2,:scope>h3,:scope>h4') && /\brolagem\b/.test(cls)) yield ['table', c];
        else yield* blocos(c);
        continue;
      }
      if (['center', 'font', 'span', 'section', 'article', 'main', 'b', 'strong', 'i', 'em', 'u', 'small', 'dl', 'dd', 'dt'].includes(n)) {
        if (c.querySelector('p,h2,h3,h4,table,div')) yield* blocos(c); else yield ['p', c];
        continue;
      }
      if (n === 'br') continue;
      yield ['p', c];
    }
  }
  function rotuloArt(bl) {
    const txt = bl.textContent.replace(/\u00a0/g, ' ');
    const t2 = txt.replace(/^\s+/, '');
    if (!t2 || '“"\'‘«'.includes(t2[0])) return null;
    const m = RE_ART.exec(txt);
    if (!m) return null;
    if (/^\s*,\s*art/i.test(txt.slice(m[0].length))) return null;   // "Art. 1º, art. 2º e art. 4º ao art. 71 da Lei nº 12.973" (nome de capítulo no RIR): citação, não artigo
    return Object.assign(rotuloDe(m), { fim: m[0].length });
  }
  /* "Penas restritivas de direitos   Art. 43. As penas..." (Código Penal): a rubrica e o artigo no mesmo parágrafo, sem a marca do rótulo */
  const RE_RUB_ART = /^(\s*([A-ZÀ-Ú][^.;:“"”§\n]{2,80}?)\s+)(?=Art\.\s*\d)/;
  function rubricaEArtigo(bl) {
    if (!bl.querySelector || bl.querySelector('span.rotulo')) return null;
    const txt = bl.textContent.replace(/\u00a0/g, ' ');
    const m = RE_RUB_ART.exec(txt);
    if (!m || /passa|vigorar|acrescid|seguinte/i.test(m[2])) return null;
    // ("III – (Revogado pelo Art. 85 da Lei 20.139", ALESC: o inciso revogado, não um nome e um artigo)
    if (/[()]|^\s*[IVXLC]+\s*[-–—]|\b(pel[oa]s?|d[oa]s?|n[oa]s?)$/.test(m[2])) return null;
    const r = RE_ART.exec(txt.slice(m[1].length));
    if (!r) return null;
    return [ws(m[2]), Object.assign(rotuloDe(r), { fim: m[1].length + r[0].length })];
  }
  function rotuloDe(m) {
    const n = parseInt(m[1].replace(/\./g, ''), 10);
    let suf = (m[3] || '').replace(/\s/g, '').toUpperCase(); if (suf && suf[0] !== '-') suf = '-' + suf;   // "Art. 10A." (letra sem hífen)
    const ordn = n <= 9 ? 'º' : '';
    const fmt = n >= 1000 ? n.toLocaleString('pt-BR') : String(n);
    return { id: n + suf, r: 'Art. ' + fmt + ordn + suf };
  }
  function cortaChars(bl, n) {
    const c = bl.cloneNode(true);
    let falta = n;
    const w = c.ownerDocument.createTreeWalker(c, 4);
    const nos = []; let x; while ((x = w.nextNode())) nos.push(x);
    for (const tn of nos) {
      if (falta <= 0) break;
      const s = tn.nodeValue;
      if (s.length <= falta) { falta -= s.length; tn.nodeValue = ''; }
      else { tn.nodeValue = s.slice(falta).replace(/^\s+/, ''); falta = 0; }
    }
    c.querySelectorAll('span.rotulo').forEach(sp => { if (!ws(sp.textContent)) sp.remove(); });
    return c;
  }
  function artigoSo(txt) {
    txt = txt.replace(/^(\s*(?:Artigo|ARTIGO))(?=\d)/, '$1 ');   // "Artigo5"
    const m = RE_ARTIGO_SO.exec(txt);
    if (!m) return null;
    const g = m[1]; let n;
    if (/^\d+$/.test(g)) n = +g;
    else if (/^[IVXLC]+$/.test(g)) n = romano(g);
    else {
      const p = g.toLowerCase().split(/\s+/);
      if (p.length === 2 && BASE10[p[0]] && ORD[p[1]]) n = BASE10[p[0]] + ORD[p[1]];
      else if (p.length === 1 && ORD[p[0]]) n = ORD[p[0]];
      else if (p.length === 1 && BASE10[p[0]]) n = BASE10[p[0]];
      else return null;
    }
    let rot = ws(txt).replace(/[.:\-– ]+$/, '');
    if (/^ARTIGO/.test(rot)) rot = 'Artigo ' + rot.split(/\s+/).slice(1).join(' ');
    rot = rot.replace(/\s+([º°ª])/g, '$1');
    return [n, rot];
  }
  /* o artigo corrente altera outra norma (o texto entre aspas que vem depois é da outra norma) */
  const RE_ALTERA = /passa(m)? a vigorar|acrescid[oa]s?\b|acrescentad[oa]s?\b|com a seguinte reda|nova reda[çc]|seguintes altera|fica(m)? inserid|fica(m)? substitu[íi]d/i;
  /* '"Quorum" de Instalação', '" e art. 96 ... letra " e "': começa com um termo entre aspas, não com texto citado de outra norma */
  function termoEntreAspas(txt) {
    const m = /^[“"‘«]([^”"’»“‘«]{1,40})[”"’»]\s*\S/.exec(txt);
    return !!m && !/^\s*(Art|§|[IVXLC]+\s*[-–]|[a-z]\)|Sec?[çc][ãa]o|Subse|Cap[íi]tulo|T[íi]tulo|Livro|Parte|Par[áa]grafo)/i.test(m[1]);
  }
  /* '“Art. 90.' com aspas por engano no Portal: é o artigo seguinte da própria norma (o anterior não altera outra norma) */
  function artComAspas(bl, cur) {
    if (!cur || cur.t !== 'a' || !bl.tagName || bl.tagName !== 'P') return false;
    // sem o id e o rótulo do Portal (Código Nacional de Normas do CNJ: "“Art. 110-B." depois do art. 110-A): o artigo
    // seguinte pelo número (N + 1, ou o mesmo N com a letra seguinte)
    const portal = /^art\d/.test(bl.getAttribute('id') || '') && !!bl.querySelector('span.rotulo');
    if (!portal && (bl.getAttribute('id') || bl.querySelector('span.rotulo'))) return false;
    const t = bl.textContent.replace(/\u00a0/g, ' ').replace(/^\s+/, '');
    if (!t || !'“"'.includes(t[0])) return false;
    const m = RE_ART.exec(t.slice(1)), mc = /^(\d+)(?:-([A-Z]{1,2}))?/.exec(cur.id);
    if (!m || !mc) return false;
    const n = parseInt(m[1].replace(/\./g, ''), 10), nc = parseInt(mc[1], 10);
    if (portal) { if (n !== nc + 1) return false; }
    else {
      const suf = (m[3] || '').replace(/-/g, ''), sc = mc[2] || '';
      const prox = !sc ? 'A' : sc.slice(-1) < 'Z' ? sc.slice(0, -1) + String.fromCharCode(sc.charCodeAt(sc.length - 1) + 1) : '';
      if (!((n === nc + 1 && !suf) || (n === nc && suf && suf === prox))) return false;
    }
    return !RE_ALTERA.test(cur.h.replace(/<[^>]+>/g, ' '));
  }
  function tiraAspaInicial(bl) {
    const w = bl.ownerDocument.createTreeWalker(bl, 4); let x;
    while ((x = w.nextNode())) {
      const v = x.nodeValue; if (!v.trim()) continue;
      const i = v.length - v.replace(/^\s+/, '').length; x.nodeValue = v.slice(0, i) + v.slice(i + 1); return;
    }
  }
  /* linha centralizada logo depois de "Artigo 9" (tratados): o nome do artigo vira a rubrica (às vezes em duas linhas,
     ou com o texto depois de uma quebra); frase de texto ("Para os efeitos desta Convenção:", "Todo Estado tem...") é texto */
  function rubricaDeTratado(cur, bl, txt) {
    const corpo = t => /[.;:]$/.test(t);
    const d = bl.ownerDocument.createElement('div');
    const partes = bl.innerHTML.split(/<br\s*\/?>/i).map(x => { d.innerHTML = x; return ws(d.textContent); }).filter(Boolean);
    const esc = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (cur.rb) {
      if (corpo(txt) || txt.length > 110) cur.h += limpa(bl); else cur.rb = cur.rb + ' ' + ws(txt.replace(RE_NOTA, ''));
    } else if (partes.length > 1 && corpo(partes[partes.length - 1]) && !corpo(partes[0])) {
      cur.rb = ws(partes[0].replace(RE_NOTA, '')); cur.h += partes.slice(1).map(x => '<p>' + esc(x) + '</p>').join('');
    } else if (corpo(txt) || txt.length > 160) cur.h += limpa(bl);
    else cur.rb = ws(txt.replace(RE_NOTA, ''));
  }
  /* 'Aborto provocado por terceiro' (Código Penal): o nome do artigo seguinte, em parágrafo comum, logo antes dele */
  function pareceRubrica(txt) {
    const t = ws(txt.replace(RE_NOTA, ''));
    if (t.length < 3 || t.length > 110 || /[.;:,]$/.test(t) || RE_ART.test(t) || RE_HEAD.test(t)) return false;
    if (/^(§|Par[áa]grafo|Arts?\.\s*\d|[IVXLC]+\s*[-–—.)]|[a-z]\)|\d+\s*[.)\-–]|Pena\b|[(“"'‘«]|Vig[êe]ncia$|Produ[çc][ãa]o de efeitos|Mensagem de veto|Regulamento$|Convers[ãa]o d)/.test(t)) return false;
    if (/Vig[êe]ncia encerrada|Sem efic[áa]cia|Produ[çc][ãa]o de efeitos|\b(Lei|Decreto|Medida Provis[óo]ria)\s+n[º°o.]/i.test(t)) return false;
    if (t === t.toUpperCase() && /^(D[AOE]S?\s|DISPOSI)/.test(t)) return false;   // nome de título ("DISPOSIÇÕES GERAIS", "DA CONTRIBUIÇÃO...")
    // (ALESC) a multa do artigo ("MULTA de R$ 3.000,00 (três mil reais). (NR)") e o aviso de ação de controle ("Ver ADI STF 5558/2016 -
    // Prejudicada", "ADI TJSC 5056930-70.2024.8.24.0000 - Art. 46...") são do artigo de cima
    if (/^(MULTA\b|Multa\s+de\b|(Vide\s+|Ver\s+)?(ADI|ADIN|ADC|ADO|ADPF)\b)/.test(t) || /\((NR|AC)\)\s*$|\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/.test(t)) return false;
    return /^[A-ZÀ-Ú]/.test(t);
  }
  function fechaAspas(txt) {
    const t = txt.replace(/\s+$/, '');
    return /[”"»]\s*(\((NR|AC)\))?\s*[;.,]?\s*(\([^()]*\))?\s*$/.test(t) || /\((NR|AC)\)\s*[;.,]?\s*(\([^()]*\))?\s*$/.test(t);
  }
  /* texto do bloco: elementos em linha sem separador; <br> vira espaço (tabelas: tudo separado por espaço) */
  function textoBloco(bl, tabela) {
    const out = []; const w = bl.ownerDocument.createTreeWalker(bl, 5); let x;
    while ((x = w.nextNode())) { if (x.nodeType === 3) out.push(x.nodeValue); else if (x.nodeName === 'BR') out.push(' '); }
    return out.join(tabela ? ' ' : '');
  }
  /* (fontes fora do Portal, ALESC) artigo todo riscado dentro de <div class="artigo">, sem versão em vigor: fica o rótulo com as notas
     de fora do riscado; sem nota, "(texto riscado na fonte, sem nota de revogação)" — antes, o artigo sumia e a nota ia para o de cima */
  /* nota solta entre parênteses, nas fontes de fora do Portal ("(Redação do art. 90 dada Lei 6.901, de 1986)", "(Art. 53 revogado pela Lei 18.721)",
     "(Valor da multa fixado em 20% (vinte por cento) pela Lei 3.985...)", "(NR)") */
  const RE_NOTA_SOLTA = /\((?:[^()]|\([^()]*\))*?\b(?:reda[çc][ãa]o|revogad[oa]s?|inclu[íi]d[oa]s?|acrescid[oa]s?|vetad[oa]s?|veto|ADI|ADC|ADPF|valor|NR|AC)\b(?:[^()]|\([^()]*\))*\)/gi;
  function artigoRiscado(doc) {
    const riscado = x => { for (let pa = x.parentNode; pa && pa.nodeType === 1; pa = pa.parentNode) if (/^(DEL|S|STRIKE)$/.test(pa.tagName) || /line-through/i.test(pa.getAttribute('style') || '')) return true; return false; };
    const textos = (p, dentro) => { const w = doc.createTreeWalker(p, 4); let t = '', n; while ((n = w.nextNode())) if (riscado(n) === dentro) t += n.nodeValue; return ws(t); };
    const divs = [...doc.querySelectorAll('div.artigo')];
    // rótulos em vigor de cada <div> (a versão em vigor fica ao lado da riscada; longe, é outro artigo com o mesmo número: ADCT)
    const vivosDiv = divs.map(dv => { const vv = new Set(); dv.querySelectorAll('p').forEach(p => { const m = /^Art\.?\s*(\d+(?:\.\d{3})*)\s*[º°o]?(?:\s*-\s*([A-Z]{1,2}))?/.exec(textos(p, false)); if (m) vv.add(m[1].replace(/\./g, '') + '|' + (m[2] || '')); }); return vv; });
    divs.forEach((dv, i) => {
      const vivos = new Set(vivosDiv.slice(Math.max(0, i - 3), i + 4).flatMap(v => [...v]));
      const ps = [...dv.querySelectorAll('p')];
      if (!ps.length) return;
      let notas = [], primeiro = null, vivo = false;
      for (const p of ps) {
        const dentro = textos(p, true), fora = textos(p, false);
        if (primeiro === null && dentro) primeiro = dentro;
        const f = fora.replace(/^[\s.;:,)]+/, '');
        if (!f) continue;
        // aviso de ação de controle ou comentário sobre a revogação ("EC/38, de 2004. Ante julgamentos de mérito, do STF, ... revoga o art. 185")
        if (/^\(?\s*(Ver|Vide)?\s*AD(I|IN|C|O|PF)\b/.test(f) || /revog|inconstitucional|suspens/i.test(f) && !RE_ART.test(f)) { notas.push(f); continue; }
        const ns = f.match(RE_NOTA_SOLTA) || [];
        if (f.replace(RE_NOTA_SOLTA, '').replace(/[\s.;:,–\-]/g, '')) { vivo = true; break; }
        notas = notas.concat(ns.filter(n => !/^\((NR|AC)\)$/.test(n)));
      }
      if (!primeiro) return;
      const m = /^(Art\.?\s*(\d+(?:\.\d{3})*)\s*[º°o]?(?:\s*-\s*([A-Z]{1,2}))?\.?)/.exec(primeiro);
      if (!m || vivos.has(m[2].replace(/\./g, '') + '|' + (m[3] || ''))) return;
      // caput riscado, parágrafos em vigor ("Art. 21" riscado e o § 2º não, Lei 17.492/SC): fica o rótulo, e o resto segue
      if (vivo) { const np = doc.createElement('p'); np.textContent = m[1]; dv.insertBefore(np, dv.firstChild); return; }
      dv.textContent = '';
      const np = doc.createElement('p');
      np.textContent = m[1] + ' ' + (notas.length ? [...new Set(notas)].join(' ') : '(texto riscado na fonte, sem nota de revogação)');
      dv.appendChild(np);
    });
  }
  function ehRubrica(bl, txt) {
    if (txt.length > 110 || txt.length < 3 || RE_ART.test(txt) || bl.querySelector('span.rotulo')) return false;
    if (RE_HEAD.test(txt) || /:$/.test(txt) || /^(§|[IVXLC]+\s*[-–]|[a-z]\)|Arts?\.\s*\d)/.test(txt)) return false;   // "Arts. 71 a 73 (Revogados...)" em negrito não é rubrica
    // aviso de ação de controle ("ADI TJSC 5056930-70.2024.8.24.0000 - Art. 46, caput e §3º - julgada improcedente", ALESC): fica no artigo
    if (/^(Vide\s+)?(ADI|ADIN|ADC|ADO|ADPF)\b/.test(txt) || /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/.test(txt)) return false;
    const bs = [...bl.querySelectorAll('b,strong')].map(b => textoBloco(b)).join('');
    return ws(bs).length >= txt.length - 2;
  }

  /* emenda constitucional: quais "Art. N" são dela (1, 2, 3... na ordem, e o artigo com letra incluído depois, "Art. 6º-A" da EC 41) e
     quais são dos dispositivos que ela muda, transcritos com ou sem aspas ("Art. 72.", ECR 1; "Art. 156", EC 3). Os transcritos ficam
     no artigo da emenda; o "Artigo único" vira linha própria (id "unico") */
  const RE_ART_UNICO = /^\s*Art(?:igo|\.)?\s+[úu]nico\s*[.:\-–]?\s*/i;
  function preparaEmenda(doc) {
    const cands = [];
    doc.querySelectorAll('p:not(.lt-antigo)').forEach(p => {
      const t = textoBloco(p).replace(/\u00a0/g, ' ').replace(/^\s+/, '');
      if (!t || '“"‘«\''.includes(t[0])) return;
      const m = RE_ART.exec(t); if (!m) return;
      const r = rotuloDe(m); cands.push({ p, id: r.id, n: parseInt(r.id, 10), suf: /-/.test(r.id), alt: !!p.closest('div.alteracao') });
    });
    // o texto da própria emenda dentro de um bloco de "texto alterado" (a página toda, na EC 4): não é transcrição
    const doTexto = p => { for (let d = p.closest('div.alteracao'); d; d = d.parentElement && d.parentElement.closest('div.alteracao')) d.classList.remove('alteracao'); };
    const un = cands.length && cands[0].n === 1 ? null : [...doc.querySelectorAll('p')].find(p => RE_ART_UNICO.test(p.textContent.replace(/\u00a0/g, ' ')));
    if (un) doTexto(un);
    let ult = 0; const donos = new Set();
    cands.forEach((c, i) => {
      if (c.suf ? !(c.n === ult && !c.alt) : c.n !== ult + 1) return;
      if (c.alt && cands.slice(i + 1).some(d => d.id === c.id && !d.alt)) return;   // transcrito com o número que a emenda ainda vai usar
      donos.add(c); if (!c.suf) ult = c.n;
    });
    cands.forEach(c => {
      if (donos.has(c)) { c.p.setAttribute('id', 'art' + c.n); doTexto(c.p); return; }
      c.p.removeAttribute('id'); c.p.setAttribute('data-cit', '1');
    });
  }

  /* rótulos partidos nas emendas: "§ 3.</span>º" (EC 3, ECR 1), "X-</span>A –" (EC 142 e 143) */
  const rotulosEmenda = h => h.replace(/<span class="r">([^<]*?§\s*\d+)\.?<\/span>\s*[º°]\.?/g, '<span class="r">$1º</span>')
    .replace(/<span class="r">([^<]*?\b[IVXLC]+-)<\/span>([A-Z])\s*([-–])/g, '<span class="r">$1$2 $3</span>');

  function parse(html, opt) {
    opt = opt || {};
    notaFora = !!opt.centroEstilo;
    const adctAuto = opt.adct !== false && !opt.emenda;
    const doc = new DOMParser().parseFromString('<!DOCTYPE html><html><body>' + preHtml(html) + '</body></html>', 'text/html');
    if (opt.manterDel) { doc.querySelectorAll('del,s,strike').forEach(x => x.replaceWith(...x.childNodes)); doc.querySelectorAll('[style]').forEach(x => { if (/line-through/i.test(x.getAttribute('style'))) x.replaceWith(...x.childNodes); }); }
    if (opt.centroEstilo) artigoRiscado(doc);
    // (emendas) o texto riscado — revogado ou com redação posterior — fica guardado, para entrar recolhido no fim do artigo
    if (opt.emenda) doc.querySelectorAll('p').forEach(p => {
      const ds = [...p.querySelectorAll('del')].filter(d => ws(d.textContent).length > 3); if (!ds.length) return;
      const q = doc.createElement('p'); q.className = 'lt-antigo'; ds.forEach(d => { const c = doc.createElement('span'); c.innerHTML = d.innerHTML; q.append(...c.childNodes, doc.createTextNode(' ')); });
      p.before(q);
    });
    // dispositivo revogado: o texto antigo vem riscado; fica só o rótulo e a nota
    doc.querySelectorAll('p').forEach(p => {
      const dels = p.querySelectorAll('del,s,strike');
      if (!dels.length) return;
      let fora = '';
      const w = doc.createTreeWalker(p, 4); let x;
      while ((x = w.nextNode())) if (!x.parentElement.closest('del,s,strike')) fora += x.nodeValue;
      // o primeiro riscado pode ser só espaço ("<del>&nbsp;</del><del>Art. 130 - ...</del> (Revogado...)", LOMAN): vale o primeiro com texto
      const d0 = [...dels].find(d => d.textContent.trim()) || dels[0];
      const sp = d0.querySelector('span.rotulo');
      if (sp && /Revogad|VETAD|Vetad|Suprimid|Execu[çc][ãa]o suspensa|Declarad[oa]s?\s+inconstitucion/.test(fora)) d0.replaceWith(sp);
      else if (!sp && !p.querySelector('span.rotulo') && /^art\d/.test(p.getAttribute('id') || '') && /Revogad|VETAD|Vetad|Suprimid/.test(fora)) {
        // rótulo partido entre texto riscado e não riscado ("A<del>rt. 232. ...</del> (Revogado...)"): refaz o rótulo
        const m = ws(p.textContent).match(/^(Art\.\s*\d+(?:[º°o]|\.\d+)?(?:-[A-Z]+)?)\s*[.º°]?/);
        const notas = ws(fora).match(RE_NOTA);
        if (m && notas) { p.textContent = ''; const n = doc.createElement('span'); n.className = 'rotulo'; n.textContent = m[1] + '.'; p.appendChild(n); p.appendChild(doc.createTextNode(' ' + notas.join(' '))); }
      }
      else if (opt.centroEstilo && !sp && !p.querySelector('span.rotulo') && !p.getAttribute('id')) {
        // dispositivo revogado nas normas de fora do Portal ("<s>Art. 209. ...</s> (revogado pelo Provimento n. 180...)", Código
        // Nacional de Normas do CNJ): sem o rótulo marcado, ele vem do começo do texto riscado; fica o rótulo e a nota
        const notas = ws(fora).match(RE_NOTA_I) || ws(fora).match(RE_NOTA_FORA), m = RE_ROT_RISCADO.exec(ws(d0.textContent));
        if (m && notas && !ws(fora).replace(RE_NOTA_I, '').replace(RE_NOTA_FORA, '').replace(/[\s.;:,–\-]/g, '') && /revogad|vetad|suprimid/i.test(notas.join(' '))) p.textContent = (rotuloDaNota(m[1], notas.join(' ')) + ' ' + notas.join(' ')).trim();
      }
    });
    // (emendas) o parágrafo todo riscado e a nota de revogação sozinha no de baixo ("§ 4º ..." + "(Revogado pela ECR nº 1)", EC 3, art. 2º)
    if (opt.emenda) doc.querySelectorAll('p').forEach(p => {
      const d = p.querySelector('del'), sp = d && d.querySelector('span.rotulo'), nx = p.nextElementSibling;
      if (!sp || !nx || nx.tagName !== 'P' || nx.querySelector('span.rotulo') || !/^\(Revogad[oa][^()]*\)$/.test(ws(nx.textContent))) return;
      let fora = ''; const w = doc.createTreeWalker(p, 4); let x; while ((x = w.nextNode())) if (!x.parentElement.closest('del')) fora += x.nodeValue;
      if (ws(fora)) return;
      const n = sp.cloneNode(true); n.textContent = ws(n.textContent).replace(/\.$/, '') + (/^\s*[º°]/.test(d.textContent.slice(d.textContent.indexOf(sp.textContent) + sp.textContent.length)) ? 'º' : '');
      nx.prepend(n, doc.createTextNode(' '));
    });
    // artigo inteiro riscado, com a nota de revogação ou de suspensão também riscada
    // (Lei 8.112, art. 23: "Execução suspensa pela RSF nº 46"): fica o rótulo e a nota
    const rotTx = sp => sp.textContent.replace(/\s+/g, '').replace(/\.$/, '');
    const vivos = new Set([...doc.querySelectorAll('span.rotulo')].filter(sp => !sp.closest('del,s,strike')).map(rotTx));
    doc.querySelectorAll('p').forEach(p => {
      const dels = p.querySelectorAll('del,s,strike');
      if (!dels.length || !/^art\d/.test(p.getAttribute('id') || '')) return;
      let fora = '';
      const w = doc.createTreeWalker(p, 4); let x;
      while ((x = w.nextNode())) if (!x.parentElement.closest('del,s,strike')) fora += x.nodeValue;
      if (ws(fora)) return;
      const sp = dels[0].querySelector('span.rotulo');
      if (!sp || !/^\s*Art/.test(sp.textContent) || vivos.has(rotTx(sp))) return;
      const dentro = ws([...dels].map(d => d.textContent).join(' '));
      const m = dentro.match(/\((?:Revogad|Execu[çc][ãa]o suspensa|Vetad|VETAD|Suprimid)[^()]*\)/);
      if (!m) return;
      p.textContent = ''; p.appendChild(sp); p.appendChild(doc.createTextNode(' ' + m[0]));
    });
    doc.querySelectorAll('del,s,strike').forEach(x => x.remove());
    doc.querySelectorAll('[style]').forEach(x => { if (/line-through/i.test(x.getAttribute('style'))) x.remove(); });
    if (opt.emenda) preparaEmenda(doc);
    const raiz = doc.body;
    const linhas = []; let cur = null, modo = 'pre', adct = false, pend = null, anexos = 0, aspas = false, nAspas = 0, pendRub = null;
    const ids = {};
    const novoHead = (x, n, bruto) => {
      if (bruto != null && /\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ] [A-ZÁÉÍÓÚÂÊÔÃÕÇ] [A-ZÁÉÍÓÚÂÊÔÃÕÇ]\b/.test(bruto)) {
        x = bruto.trim().replace(/[ \t\r\n\u00a0]{2,}/g, '|').replace(/([A-ZÁÉÍÓÚÂÊÔÃÕÇ]) (?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ])/g, '$1').replace(/\|/g, ' ');
      }
      // "CAPÍTULO IIIDA PROTEÇÃO..." (Lei 11.428): número e nome colados
      let xh = tiraMarcaRotulo(ws(x.normalize('NFC').replace(RE_NOTA, ''))).replace(/^((?:PARTE|LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SEC?[ÇC][ÃA]O|SUBSEC?[ÇC][ÃA]O)\s+[IVXLC]+)(?=(?:D[AOE]S?|DISPOSI)[A-ZÀ-Ú ])/, '$1 ').replace(RE_TRACO, '$1 — ');
      xh = arrumaTitulo(xh);
      // parágrafo centralizado só com a nota ("(Redação dada pela Emenda Constitucional nº 18, de 1998)", CF): não é título
      if (xh && /[\p{L}\p{N}_]/u.test(xh)) linhas.push({ t: 'h', n, x: xh });   // (título só com "." — CPP, Capítulo V do Título IX: não é título)
      cur = null;
    };
    const unico = base => { let id = base, k = 2; while (ids[id]) id = base + '~' + (k++); ids[id] = 1; return id; };
    let rubCand = null, antigos = [];
    const bls = [...blocos(raiz)];
    /* título no meio de texto citado de outra norma: o fecho das aspas vem antes do próximo artigo da própria norma */
    // (fontes fora do Portal, curN: o próximo artigo, se não é o seguinte do próprio ato, também é do texto citado)
    const citadoAdiante = (ib, curN) => {
      for (let j = ib + 1; j < Math.min(bls.length, ib + 400); j++) {
        const [k2, b2] = bls[j];
        const t2 = b2.nodeType === 3 ? ws(b2.nodeValue) : ws(textoBloco(b2, k2 === 'table'));
        if (k2 === 'p' && t2 && !'“"‘«'.includes(t2[0]) && (artReal(b2) || RE_ART.test(t2))) { const ma = RE_ART.exec(t2); return curN != null && !!ma && ![curN, curN + 1].includes(parseInt(ma[1].replace(/\./g, ''), 10)); }
        if (t2 && fechaAspas(t2)) return true;
      }
      return false;
    };
    for (let ib = 0; ib < bls.length; ib++) {
      let [kind, bl] = bls[ib];
      const candAnt = rubCand; rubCand = null;
      while (antigos.length && cur && antigos[0][0] === cur.id) (cur.ant = cur.ant || []).push(antigos.shift()[1]);
      if (opt.emenda && bl.nodeType === 1 && /\blt-antigo\b/.test(bl.getAttribute('class') || '')) {
        const m = RE_ART.exec(bl.textContent.replace(/\u00a0/g, ' ')), id = m ? rotuloDe(m).id : null, h = limpa(bl);
        if (id && !(cur && cur.id === id)) antigos.push([id, h]); else if (antigos.length) antigos.push([antigos[antigos.length - 1][0], h]); else if (cur) (cur.ant = cur.ant || []).push(h);
        continue;
      }
      if (modo === 'veto') continue;   // partes vetadas promulgadas depois, coladas no fim da página: o texto já está nos artigos da lei
      // títulos que o Portal pôs no bloco de texto alterado: são da própria lei, salvo se o artigo corrente altera outra norma
      if (kind === 'alth') kind = cur && RE_ALTERA.test(cur.h.replace(/<[^>]+>/g, ' ')) ? 'alt' : bl.tagName.toLowerCase();
      if (kind === 'alt' && adctAuto && !adct && bl.nodeType === 1) {
        const up = ws(bl.textContent || '').toUpperCase();
        /* título do ADCT que o Portal pôs num bloco de texto alterado, depois das assinaturas: os artigos seguem com id "N~2" */
        if (up.includes('ATO DAS DISPOSI') && up.includes('TRANSIT') && up.length < 120) { novoHead('ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS', 1); modo = 'corpo'; continue; }
      }
      if (kind === 'alt') {
        if (cur && modo !== 'fim') {
          if (bl.nodeType === 3) { const t = ws(bl.nodeValue); if (t) cur.h += '<p>' + t + '</p>'; }
          else if (/^H[1-6]$/.test(bl.tagName)) { const t = limpa(bl); if (t) cur.h += '<p><b>' + t + '</b></p>'; }
          else cur.h += limpa(bl);
        }
        aspas = false; continue;
      }
      if (kind === 'txt') { const t = ws(bl.nodeValue); if (cur && t) cur.h += '<p>' + t + '</p>'; continue; }
      let txt = ws(textoBloco(bl, kind === 'table'));
      if (opt.emenda && /^Mesa\s+(?:da\s+C[âa]mara\s+dos\s+Deputado|do\s+(?:Senado|Congresso))/i.test(txt)) { modo = 'fim'; cur = null; continue; }   // assinaturas sem "Brasília, em..." antes (EC 43, 44, 55, 98, 99)
      txt = txt.replace(/^S (?=(?:e|ubse)[çc][ãa]o\b)/, 'S');   // "S eção IV", "S ubseção II" (Leis 13.140 e 12.462)
      txt = txt.replace(/(?<=[A-Za-zÀ-ú])(f[il]) (?=[a-zà-ú]{3,})/g, '$1');   // ligadura partida: "Confi dencialidade" (Lei 13.140)
      if (!txt && (kind !== 'table' || !bl.querySelector('img,td'))) continue;
      if (modo === 'fim' && /\bpromulgo\b/i.test(txt) && /\bvet[oa]|\bvetad|\bmantev|\bmantid/i.test(txt)) { modo = 'veto'; cur = null; continue; }
      // notas de rodapé depois da assinatura com o texto de medida provisória "em curso" (Lei 8.212): não são da lei
      if (modo === 'fim' && RE_MP_EM_CURSO.test(txt)) { modo = 'veto'; cur = null; continue; }
      if ((temClasse(bl, FIM) || (bl.querySelector('.data-assinatura,.referenda') && txt.length < 400)) && !(kind === 'p' && rotuloArt(bl))) { if (modo !== 'anexo') { modo = 'fim'; cur = null; } continue; }
      if (kind === 'p' && txt.length < 200 && /^(Bras[íi]lia|Rio de Janeiro|Florian[óo]polis|Porto Alegre|Pal[áa]cio)\b.{0,80}\d{4}/.test(txt)) { if (modo !== 'anexo') { modo = 'fim'; cur = null; } continue; }
      // (fontes fora do Portal) texto recuado depois do artigo que altera outra norma (Provimento CNJ 195: "passa a vigorar com as
      // seguintes alterações:" e o texto do Código Nacional de Normas com margem à esquerda, com ou sem aspas): é desse artigo
      // (não o artigo seguinte do próprio ato, também recuado: "Art. 677. Ficam revogados", depois do art. 676 que altera, ANEEL 1.000)
      if (opt.centroEstilo && kind === 'p' && cur && cur.t === 'a' && /margin-left\s*:\s*[1-9]/.test(bl.getAttribute('style') || '')
        && RE_ALTERA.test(cur.h.replace(/<[^>]+>/g, ' ').replace(RE_NOTA, '').replace(RE_NOTA_FORA, ''))
        && !((m => m && /^\d+/.test(cur.id) && parseInt(m[1].replace(/\./g, ''), 10) === parseInt(cur.id, 10) + 1)(RE_ART.exec(txt)))) { if (txt) cur.h += limpa(bl); continue; }
      let abre = !!txt && '“"‘«'.includes(txt[0]) && !termoEntreAspas(txt);
      if (abre && !aspas && artComAspas(bl, cur)) { tiraAspaInicial(bl); txt = ws(textoBloco(bl, kind === 'table')); abre = false; }
      if (aspas) {
        nAspas++;
        if ((/^h[1-4]$/.test(kind) && !abre) || nAspas > 400) aspas = false;
        else { if (cur) cur.h += limpa(bl); if (fechaAspas(txt)) aspas = false; continue; }
      }
      if (abre && cur && cur.t === 'a') { cur.h += limpa(bl); aspas = !fechaAspas(txt); nAspas = 0; continue; }
      // emenda constitucional: título, nome de seção e artigo dentro do texto são do que ela transcreve
      if (opt.emenda && modo !== 'fim') {
        const un = kind === 'p' && modo === 'pre' ? RE_ART_UNICO.exec(bl.textContent.replace(/\u00a0/g, ' ')) : null;
        if (un) { cur = { t: 'a', id: unico('unico'), r: 'Artigo único', h: limpa(cortaChars(bl, un[0].length)) }; linhas.push(cur); modo = 'corpo'; continue; }
        if (cur && modo === 'corpo' && !(kind === 'p' && !bl.getAttribute('data-cit') && rotuloArt(bl))) {
          const t = limpa(bl); if (t) cur.h += /^h[1-6]$/.test(kind) ? '<p><b>' + t + '</b></p>' : t; continue;
        }
      }
      // (fontes fora do Portal: o nome da seção em negrito, logo depois de "Seção I", é o nome dela, não rubrica do artigo)
      // (Portal: o nome centralizado em negrito, logo depois de "Seção I" e da nota no lugar do nome, também é o nome da seção: Lei 11.343)
      // (e o nome em negrito logo depois do rótulo sozinho num parágrafo: "<b>Seção II</b>" + "<b>Da Empresa e do Empregador Doméstico</b>", Lei 8.212)
      if (kind === 'p' && modo === 'corpo' && ehRubrica(bl, txt) && !(pend && linhas.length && linhas[linhas.length - 1].t === 'h') && !(opt.centroEstilo && RE_ANEXO.test(txt) && txt.length < 60)
        && !(opt.centroEstilo && linhas.length && linhas[linhas.length - 1].t === 'h' && continuaTitulo(linhas[linhas.length - 1].x, txt) && /text-align\s*:\s*center/i.test(bl.getAttribute('style') || ''))) { if (pendRub && cur) cur.h += '<p><b>' + pendRub + '</b></p>'; pendRub = txt; continue; }
      const aso = (['p', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(kind) && txt.length < 40) ? artigoSo(txt) : null;
      if (aso && (modo !== 'pre' || (anexos === 0 && aso[0] === 1))) {
        const id = unico((anexos ? 'x' + anexos + '-' : 'c') + aso[0]);
        cur = { t: 'a', id, r: aso[1], h: '' }; linhas.push(cur);
        if (modo === 'pre' || modo === 'fim') modo = 'corpo';
        pend = null; continue;
      }
      const ehTag = /^h[1-6]$/.test(kind);
      const cls = bl.getAttribute('class') || '';
      const ehCentro = kind === 'p' && (/\bcentralizado\b/.test(cls) || /center/i.test(bl.getAttribute('align') || '') || (opt.centroEstilo && /text-align\s*:\s*center/i.test(bl.getAttribute('style') || ''))) && txt.length < 220 && !RE_ART.test(txt);
      // título no meio do texto citado (LC 227, art. 174: "“LIVRO III ... TÍTULO I ..." da LC 214): fica no artigo que altera
      if ((ehTag || ehCentro || (kind === 'p' && RE_HEAD.test(txt))) && cur && cur.t === 'a' && modo === 'corpo' && RE_ALTERA.test(cur.h.replace(/<[^>]+>/g, ' ')) && citadoAdiante(ib, opt.centroEstilo && /^\d+$/.test(cur.id) ? parseInt(cur.id, 10) : null)) {
        const t = limpa(bl);
        cur.h += ehTag ? (t ? '<p><b>' + t + '</b></p>' : '') : t;
        aspas = true; nAspas = 0; continue;
      }
      const up = txt.toUpperCase();
      if (adctAuto && up.includes('ATO DAS DISPOSI') && up.includes('TRANSIT') && txt.length < 120) { adct = true; modo = 'corpo'; novoHead('ATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS', 1); continue; }
      if (/^PRE[ÂA]MBULO$/.test(up.replace(/[ .:]+$/, ''))) { cur = { t: 'p', id: 'preambulo', r: 'Preâmbulo', h: '' }; linhas.push(cur); continue; }
      if (RE_ANEXO.test(txt) && txt.length < 200 && (ehTag || ehCentro || modo === 'fim' || txt === txt.toUpperCase())) {
        anexos++; modo = 'anexo'; cur = { t: 'x', id: 'anexo-' + anexos, r: txt.slice(0, 60), h: '' }; linhas.push(cur); continue;
      }
      // (fontes fora do Portal) nota centralizada sozinha, debaixo do título ("(incluído pelo Provimento CN n. 211, de 28.1.2026)"): não é título
      if (opt.centroEstilo && ehCentro && modo !== 'anexo' && (!txt.replace(RE_NOTA, '').replace(RE_NOTA_FORA, '').replace(/^[\s.;:\-—–]+|[\s.;:\-—–]+$/g, '') || RE_SO_NOTA_FORA.test(txt))) continue;
      // (fontes fora do Portal) assinatura centralizada ("Ministro CEZAR PELUSO", Resolução CNJ 125): não é título
      // (o texto que vem depois, sem rótulo de artigo, não é do último artigo: formulário, anexo sem título)
      if (opt.centroEstilo && ehCentro && txt.length < 80 && /^(Ministr[oa]|Conselheir[oa]|Desembargador[a]?)\s+(?:[A-ZÀ-Ú][A-ZÀ-Ú\s.]+|[A-ZÀ-Ú][\wÀ-ú.]*(?:\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú][\wÀ-ú.]*){1,5})$/.test(txt)) { cur = null; continue; }
      if ((ehTag || ehCentro || (kind === 'p' && RE_HEAD.test(txt) && txt.length < 200 && !bl.querySelector('span.rotulo'))) && modo !== 'anexo') {
        if (modo === 'fim' && !RE_HEAD.test(txt)) continue;
        if (modo === 'pre' && !RE_HEAD.test(txt) && !ehTag) continue;
        if (modo !== 'pre' || RE_HEAD.test(txt) || ehTag) modo = 'corpo';
        // ((fontes fora do Portal) "Capítulo I" + "Seção Judiciária": a palavra de nível sem número é o nome, LC 339/SC)
        if (linhas.length && linhas[linhas.length - 1].t === 'h' && pend && (!RE_HEAD.test(txt) || opt.centroEstilo && !/^\S+\s+([IVXLCDM]+(\.\d+)?|\d+[º°]?|[ÚU]NIC[OA]|[A-Z])(?![A-Za-zÀ-ú])/.test(txt))) {
          const nome = ws(txt.replace(RE_NOTA, ''));
          // "Seção V" + "(Redação dada pela Emenda Constitucional nº 92, de 2016)" no lugar do nome (CF): o nome vem na linha
          // centralizada de baixo; antes, ficava "Seção V — " e o nome virava outro título (ou rubrica do artigo)
          if (!nome.replace(/Vig[êe]ncia encerrada|Vig[êe]ncia|Produ[çc][ãa]o de efeitos?/g, '').replace(/^[\s.;:\-—–]+|[\s.;:\-—–]+$/g, '')) continue;   // (ou "Produção de efeitos", ".": Leis 9.250 e 12.651)
          linhas[linhas.length - 1].x = arrumaTitulo(linhas[linhas.length - 1].x + ' — ' + nome); pend = null; continue;
        }
        // nome partido em duas linhas (Portal), a de baixo em minúscula, depois de conjunção ou preposição, ou começando por uma
        // ("Do Tribunal Superior do Trabalho, dos Tribunais Regionais" + "do Trabalho e dos Juízes do Trabalho", CF; "DOS CRIMES CONTRA A
        // SEGURANÇA" + "EXTERNA DO PAÍS", CPM; "... DOS CRIMES" + "DE RESPONSABILIDADE DOS FUNCIONÁRIOS PÚBLICOS", CPP; "(SANDBOX REGULATÓRIO)")
        if (!opt.centroEstilo && (ehTag || ehCentro) && !nivelOk(txt) && linhas.length && linhas[linhas.length - 1].t === 'h' && linhas[linhas.length - 1].x.includes(' — ')
          && (continuaTitulo(linhas[linhas.length - 1].x, txt) || txt === txt.toUpperCase() && /^(DE|DA|DO|DAS|DOS|E|OU|EM|NO|NA|NOS|NAS|POR|PARA|COM|CONTRA|SOBRE|ENTRE|À|ÀS|AO|AOS)\s/.test(txt)
            || !new RegExp(RE_NOTA.source).test(txt) && continuaNomePortal(linhas[linhas.length - 1].x, txt)
            || /^\([^()]+\)$/.test(txt) && !new RegExp(RE_NOTA.source).test(txt))) {
          linhas[linhas.length - 1].x = arrumaTitulo(linhas[linhas.length - 1].x + ' ' + ws(txt.replace(RE_NOTA, ''))); continue;
        }
        if (!nivelOk(txt) && cur && cur.t === 'a' && cur.r.startsWith('Artigo') && !cur.h) { rubricaDeTratado(cur, bl, txt); continue; }
        if (nivelOk(txt) || ehTag) { novoHead(txt, nivelOk(txt) ? nivel(txt) : 3, bl.textContent); pend = RE_SO_ROTULO.test(tiraMarcaRotulo(ws(txt.replace(RE_NOTA, '')).normalize('NFC'))) ? true : null; }   // ("Sec\u0327a\u0303o IV-A", Lei 11.101: letras compostas)
        // (fontes fora do Portal) nome do capítulo partido em duas linhas, a de baixo começando por adjetivo
        // ("DA VISITA TÉCNICA NAS ÁREAS OBJETO DE CONFLITOS" + "FUNDIÁRIOS COLETIVOS", Resolução CNJ 510)
        else if (opt.centroEstilo && linhas.length && linhas[linhas.length - 1].t === 'h' && continuaTitulo(linhas[linhas.length - 1].x, txt)) linhas[linhas.length - 1].x = arrumaTitulo(linhas[linhas.length - 1].x + ' ' + ws(txt));
        else { novoHead(txt, 4); pend = null; }
        continue;
      }
      // (fontes fora do Portal) nome do capítulo em parágrafo comum, logo depois do rótulo
      // (Portal também: "<b>CAPÍTULO II</b>" + "<b>DA SAÚDE</b>", Lei 8.212 — antes, o nome virava rubrica do artigo)
      if (pend && kind === 'p' && linhas.length && linhas[linhas.length - 1].t === 'h' && txt.length < 160 && !RE_ART.test(txt) && !RE_HEAD.test(txt) && (txt === txt.toUpperCase() && opt.centroEstilo || ehRubrica(bl, txt)
        || opt.centroEstilo && /^(D[aeo]s?\s|Disposi[çc])/.test(txt) && !/[.;:,]$/.test(txt))) {   // ("Seção I" + "Do Poder de Polícia", em parágrafos comuns: Res. TSE 23.610)
        linhas[linhas.length - 1].x = arrumaTitulo(linhas[linhas.length - 1].x + ' — ' + ws(txt.replace(RE_NOTA, ''))); pend = null; continue;
      }
      pend = null;
      // vários artigos revogados de uma vez ("Arts. 65 e 66 (Revogados...)")
      const mg = kind === 'p' && modo !== 'fim' ? RE_ARTS_GRUPO.exec(txt) : null;
      if (mg) {
        const n1 = parseInt(mg[1].replace(/\./g, ''), 10); const suf = (mg[2] || '').toUpperCase();
        const id = unico((adct ? 'ADCT-' : (modo === 'anexo' ? 'x' + anexos + '-' : '')) + n1 + suf);
        const corpo = mg[0].replace(/^\s*Arts\.?/, '').replace(/(\d)\.(?!\d)/g, '$1');
        const rot = 'Arts. ' + corpo.replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '');
        const resto = ws(txt.slice(mg[0].length)).replace(/^[\s.;:,–-]+/, '');
        cur = { t: 'a', id, r: (adct ? 'ADCT ' : '') + rot, h: resto ? '<p>' + resto + '</p>' : '' }; linhas.push(cur);
        modo = 'corpo'; continue;
      }
      let ra = kind === 'p' ? rotuloArt(bl) : null;
      if (!ra && kind === 'p' && modo === 'corpo') { const rr = rubricaEArtigo(bl); if (rr) { pendRub = rr[0]; ra = rr[1]; } }
      /* o último parágrafo do artigo anterior era o nome deste */
      if (ra && !pendRub && candAnt && candAnt[0].h.endsWith(candAnt[1]) && modo === 'corpo') { candAnt[0].h = candAnt[0].h.slice(0, -candAnt[1].length); pendRub = ws(candAnt[2].replace(RE_NOTA, '')); }
      // (fontes fora do Portal) lei que altera outra (ALESC: "O Título IV da Lei nº 14.675 passa a vigorar acrescido ...: “CAPÍTULO IV-A ...
      // Art. 114-A ..."): artigo que não é o seguinte do próprio ato (N + 1, ou o mesmo N com letra) é do texto citado
      // (só com a frase de alteração e as aspas abertas: "passa a vigorar ... com a seguinte redação: “...")
      if (ra && opt.centroEstilo && modo === 'corpo' && cur && cur.t === 'a' && /^\d+$/.test(cur.id)
        && RE_ALTERA_CITA.test(cur.h.replace(/<[^>]+>/g, ' ').replace(RE_NOTA, '').replace(RE_NOTA_FORA, ''))
        && /^\d+/.test(ra.id) && ![parseInt(cur.id, 10), parseInt(cur.id, 10) + 1].includes(parseInt(ra.id, 10))) { cur.h += limpa(bl); continue; }
      if (ra) {
        let id = ra.id, r = ra.r;
        if (modo === 'anexo') id = 'x' + anexos + '-' + id;
        else if (adct) { id = 'ADCT-' + id; r = 'ADCT ' + r; }
        id = unico(id);
        cur = { t: 'a', id, r, h: limpa(cortaChars(bl, ra.fim)) };
        if (pendRub) { cur.rb = pendRub; pendRub = null; }
        linhas.push(cur); modo = 'corpo'; continue;
      }
      if (pendRub && cur) cur.h += '<p><b>' + pendRub + '</b></p>';
      pendRub = null;
      if (modo === 'fim') continue;
      if (!cur) {   // preâmbulo de promulgação e afins; o nome do primeiro artigo logo depois do título ("Furto") fica para ele
        if (kind === 'p' && modo === 'corpo' && linhas.length && linhas[linhas.length - 1].t === 'h' && pareceRubrica(txt)) pendRub = ws(txt.replace(RE_NOTA, ''));
        continue;
      }
      const frag = limpa(bl); cur.h += frag;
      if (kind === 'p' && modo === 'corpo' && cur.t === 'a' && frag && pareceRubrica(txt)) rubCand = [cur, frag, txt];
    }
    antigos.forEach(([id, h]) => { const l = linhas.find(x => x.id === id); if (l) (l.ant = l.ant || []).push(h); });
    const out = [], vistos = new Map();
    for (const l of linhas) {
      if (l.t === 'h') { out.push(l); continue; }
      let h = l.h;
      if (h && !h.startsWith('<')) h = '<p>' + h + '</p>';
      if (l.t === 'a') h = costura(h);
      if (opt.emenda) h = rotulosEmenda(h).replace(/^(<p>)\s*[º°]\s*/, '$1');   // ("Art. 1.</span>º Os dispositivos", EC 3)
      h = marcaNotas(h);
      // "Art. 1º a Art. 8º (Revogado...)", "Art. 561 e Art. 562": o rótulo é dos dois (ou de todos)
      const mr = l.t === 'a' && String(l.r || '').startsWith('Art. ') ? h.match(/^<p>\s*(a|e)\s+Art(?:igo|\.)?\s*(\d{1,3}(?:\.\d{3})+|\d+)\s*([º°o])?(-[A-Z]{1,2})?\s*\.?\s*(?=<span class="nt">|<\/p>)/) : null;
      if (mr) { l.r = 'Arts. ' + l.r.slice(5) + ' ' + mr[1] + ' ' + mr[2] + (mr[3] || '') + (mr[4] || ''); h = '<p>' + h.slice(mr[0].length); }
      l.h = h;
      if (l.t === 'a') {
        const semNota = h.replace(/<span class="nt">.*?<\/span>/g, '');
        const semRot = semNota.replace(/<span class="r">.*?<\/span>/g, '');
        const puro = ws(semNota.replace(/<[^>]+>/g, ' '));
        const resto = semRot.replace(/<[^>]+>/g, ' ').replace(/[\s.;:,–\-()]+/g, '');
        l.rv = (!resto || /^(Revogad[oa]s?|VETAD[OA]S?|Vetad[oa]s?|Suprimid[oa])+$/i.test(resto) || (RE_REVOGADO.test(puro) && puro.length < 120)) ? 1 : 0;
        // o mesmo artigo repetido, palavra por palavra, na página do Portal (Lei 9.636, art. 16): fica um só
        // (emendas) artigo todo revogado: a nota uma vez só, e não em cada inciso
        if (opt.emenda && l.rv && l.ant) { const ns = [...new Set((h.match(/<span class="nt">[^<]*<\/span>/g) || []).map(ws))]; if (ns.length === 1) h = '<p>' + ns[0] + '</p>'; }
        if (l.ant) { l.h = h += '<details class="rec"><summary>Redação anterior</summary>' + rotulosEmenda(l.ant.join('')) + '</details>'; delete l.ant; }
        const chave = h.replace(/[ \t\r\n\u00a0]+/g, ''), base = l.id.split('~')[0];
        if (l.id.includes('~') && vistos.get(base) === chave) continue;
        if (!vistos.has(l.id)) vistos.set(l.id, chave);
      }
      out.push(l);
    }
    // artigo revogado e depois restabelecido com outro texto (Lei 8.213, art. 122): o Portal mostra os dois; fica o vigente, com o id do artigo
    const pos = new Map(); out.forEach((l, i) => { if (l.t === 'a') pos.set(l.id, i); });
    out.forEach(l => {
      if (l && l.t === 'a' && l.id.endsWith('~2')) {
        const j = pos.get(l.id.slice(0, -2));
        if (j !== undefined && out[j] && ehToco(out[j]) && !ehToco(l)) { out[j] = null; l.id = l.id.slice(0, -2); }
      }
    });
    for (let i = out.length - 1; i >= 0; i--) if (!out[i]) out.splice(i, 1);
    // o mesmo título duas vezes, um logo depois do outro: o primeiro é a redação antiga que a fonte não riscou ("CAPÍTULO II — DAS
    // ATIVIDADES DE ATENÇÃO..." e "CAPÍTULO II — DAS ATIVIDADES DE PREVENÇÃO...", Lei 11.343; "Subseção IV" e "Subseção IV — Do
    // Auxílio-Moradia", Lei 8.112): fica o de baixo
    const rotT = x => { const m = /^((?:PARTE|LIVRO|SUBT[ÍI]TULO|T[ÍI]TULO|CAP[ÍI]TULO|SUBSEC?[ÇC][ÃA]O|SEC?[ÇC][ÃA]O)\s+[^\s—]+)/i.exec(x); return m ? m[1].toUpperCase() : null; };
    for (let i = out.length - 2; i >= 0; i--) if (out[i] && out[i].t === 'h' && out[i + 1] && out[i + 1].t === 'h' && out[i + 1].n === out[i].n && rotT(out[i].x) && rotT(out[i].x) === rotT(out[i + 1].x)) out.splice(i, 1);
    while (out.length && out[out.length - 1].t === 'h') out.pop();
    if (!out.some(l => l.t !== 'h')) out.splice(0, out.length, { t: 'x', id: 'texto', r: 'Texto', h: marcaNotas(limpa(raiz)) });
    return out;
  }
  /* texto puro de uma célula (para busca e voz) */
  function textoDe(html) {
    const d = document.createElement('div'); d.innerHTML = html || ''; return ws(d.textContent);
  }
  root.Parser = { parse, textoDe, ws };
})(typeof window !== 'undefined' ? window : globalThis);
