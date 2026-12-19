/* =====================================================================
   Leis em Tabelas — precedentes: buscar no STJ os temas repetitivos
   novos ou que mudaram de situação e incorporá-los à tabela.
   O navegador não deixa um site ler outro; por isso a leitura sai do
   próprio site do STJ, por um favorito (como na atualização das leis).
   ===================================================================== */
'use strict';
const Prec = {};
const STJ_ORIG = 'https://processo.stj.jus.br';
const STJ_URL = STJ_ORIG + '/repetitivos/temas_repetitivos/';
Prec.PEND = { 'Relevância reconhecida': '⏱\ufe0e RELEVÂNCIA RECONHECIDA, SEM TESE', 'Afetado': '⏱\ufe0e AFETADO, SEM TESE', 'Em Julgamento': '⏱\ufe0e EM JULGAMENTO', 'Mérito Julgado': '⏱\ufe0e JULGADO, AGUARDA ACÓRDÃO', 'Sobrestado': '⏸\ufe0e SOBRESTADO, SEM TESE', 'Sem Processo Vinculado': 'SEM PROCESSO VINCULADO' };
Prec.ORG = { 'CORTE ESPECIAL': 'Corte Especial', 'PRIMEIRA SEÇÃO': '1ª Seção', 'SEGUNDA SEÇÃO': '2ª Seção', 'TERCEIRA SEÇÃO': '3ª Seção' };
Prec.RAMO = {
  'DIREITO PROCESSUAL CIVIL E DO TRABALHO': 'Direito processual civil', 'DIREITO TRIBUTÁRIO': 'Direito tributário', 'DIREITO ADMINISTRATIVO': 'Direito administrativo',
  'DIREITO CIVIL': 'Direito civil', 'DIREITO PREVIDENCIÁRIO': 'Direito previdenciário', 'DIREITO PENAL': 'Direito penal', 'DIREITO PROCESSUAL PENAL': 'Direito processual penal',
  'DIREITO DO CONSUMIDOR': 'Direito do consumidor', 'DIREITO AMBIENTAL': 'Direito ambiental', 'DIREITO COMERCIAL': 'Direito empresarial',
  'DIREITO DO TRABALHO E PROCESSUAL TRABALHISTA': 'Direito processual civil', 'DIREITO PROCESSUAL PENAL MILITAR': 'Direito processual penal'
};
const STF_ORIG = 'https://portal.stf.jus.br';
const STF_URL = STF_ORIG + '/jurisprudenciaRepercussao/todostemas.asp';
Prec.PEND_STF = { 'Acórdão de Repercussão Geral publicado': '⏱\ufe0e RG RECONHECIDA, MÉRITO PENDENTE', 'Analisada Preliminar de Repercussão Geral': '⏱\ufe0e RG EM ANÁLISE',
  'Em julgamento': '⏱\ufe0e EM JULGAMENTO', 'Mérito julgado': '⏱\ufe0e JULGADO, TESE A PUBLICAR', 'Acórdão de mérito publicado': '⏱\ufe0e JULGADO, TESE NÃO DIVULGADA',
  'Trânsito em Julgado': '⏱\ufe0e JULGADO, TESE NÃO DIVULGADA' };
Prec.RAMO_STF = {
  'DIREITO ADMINISTRATIVO E OUTRAS MATÉRIAS DE DIREITO PÚBLICO': 'Direito administrativo', 'DIREITO TRIBUTÁRIO': 'Direito tributário', 'DIREITO PROCESSUAL CIVIL E DO TRABALHO': 'Direito processual civil',
  'DIREITO PREVIDENCIÁRIO': 'Direito previdenciário', 'DIREITO DO TRABALHO': 'Direito do trabalho e processual do trabalho', 'DIREITO CIVIL': 'Direito civil',
  'DIREITO PROCESSUAL PENAL': 'Direito processual penal', 'DIREITO PENAL': 'Direito penal', 'DIREITO DO CONSUMIDOR': 'Direito do consumidor', 'DIREITO ELEITORAL': 'Direito eleitoral',
  'DIREITO ELEITORAL E PROCESSO ELEITORAL DO STF': 'Direito eleitoral', 'DIREITO ASSISTENCIAL': 'Direito previdenciário', 'DIREITO AMBIENTAL': 'Direito ambiental',
  'DIREITO À EDUCAÇÃO': 'Direito constitucional', 'DIREITO INTERNACIONAL': 'Direito internacional', 'DIREITO DA SAÚDE': 'Direito constitucional',
  'DIREITO PROCESSUAL PENAL MILITAR': 'Direito penal e processual penal militar', 'DIREITO PENAL MILITAR': 'Direito penal e processual penal militar', 'REGISTROS PÚBLICOS': 'Direito notarial e registral'
};
/* tabelas de precedentes com busca de temas novos: recursos repetitivos (STJ) e repercussão geral (STF, com e sem RG) */
Prec.ehTabela = lei => !!(lei && ['stj-repetitivos', 'stj-rqf', 'stf-rg', 'stf-rg-sem', 'stf-sv', 'stf-sumulas', 'stj-sumulas', 'tjsc-sumulas', 'tjsc-irdr', 'tjsc-iac'].includes(lei.fonte));
Prec.ehRQF = lei => !!(lei && lei.fonte === 'stj-rqf');
Prec.ehSV = lei => !!(lei && lei.fonte === 'stf-sv');
Prec.trib = lei => lei && /^stf-/.test(lei.fonte || '') ? 'STF' : 'STJ';
/* números da linha: "Tema 701", "Temas 1 e 2", "Súmula 13" */
Prec.temasDa = r => /^\s*(Temas?|S[úu]mulas?|Enunciados?)\b/i.test(String(r || '')) ? (String(r).replace(/(\d)\.(\d{3})/g, '$1$2').match(/\d+/g) || []).map(Number) : [];
/* nomes da unidade da tabela (tema ou súmula), para os textos da tela */
Prec.uni = lei => (lei && lei.rotulo === 'enunciados')
  ? { s: 'enunciado', p: 'enunciados', P: 'Enunciado', um: 'um enunciado', este: 'este enunciado', ele: 'ele', o: 'o' }
  : (lei && lei.rotulo === 'súmulas')
  ? { s: 'súmula', p: 'súmulas', P: 'Súmula', um: 'uma súmula', este: 'esta súmula', ele: 'ela', o: 'a' }
  : { s: 'tema', p: 'temas', P: 'Tema', um: 'um tema', este: 'este tema', ele: 'ele', o: 'o' };
/* ---------- ordem da tabela: assuntos em ordem alfabética e, dentro de cada um, temas em ordem numérica ---------- */
Prec.ordenavel = d => !!(d && (d.ordem === 'num' || Prec.ehTabela(d)));
const semAc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
Prec.cmpRot = (a, b) => {
  const ta = Prec.temasDa(a.r), tb = Prec.temasDa(b.r);
  if (ta.length && tb.length) return ta[0] - tb[0] || ta.length - tb.length;
  if (ta.length !== tb.length) return ta.length ? -1 : 1; // linhas sem número de tema (julgado identificado pelo recurso) vão depois
  return semAc(a.r).localeCompare(semAc(b.r), 'pt', { numeric: true });
};
Prec.cmpTit = (a, b) => semAc(a).localeCompare(semAc(b), 'pt', { numeric: true });
/* reordena doc.linhas; devolve true se a ordem mudou. Títulos iguais no mesmo nível se juntam. */
Prec.ordena = function (doc) {
  const L = doc.linhas || [];
  const assin = L.map(l => l.t === 'h' ? 'h' + l.n + ':' + l.x : l.id).join('\u0001');
  const raiz = { n: 0, rows: [], kids: [] }, pilha = [raiz];
  for (const l of L) {
    if (l.t === 'h') {
      while (pilha.length > 1 && pilha[pilha.length - 1].n >= l.n) pilha.pop();
      const pai = pilha[pilha.length - 1];
      let no = pai.kids.find(k => k.h.n === l.n && semAc(k.h.x) === semAc(l.x));
      if (!no) { no = { n: l.n, h: l, rows: [], kids: [] }; pai.kids.push(no); }
      pilha.push(no);
    } else pilha[pilha.length - 1].rows.push(l);
  }
  const out = [];
  const emite = (no, cam) => {
    if (no.h) out.push(no.h);
    no.rows.sort(Prec.cmpRot).forEach(l => { if (l.add || l.mov) l.grp = cam; out.push(l); });
    no.kids.sort((a, b) => Prec.cmpTit(a.h.x, b.h.x)).forEach(k => { if (temLinha(k)) emite(k, cam.concat([[k.h.n, k.h.x]])); });
  };
  const temLinha = no => no.rows.length > 0 || no.kids.some(temLinha);  // assunto que ficou vazio some
  emite(raiz, []);
  doc.linhas = out;
  return out.map(l => l.t === 'h' ? 'h' + l.n + ':' + l.x : l.id).join('\u0001') !== assin;
};
/* põe a linha no grupo (caminho de títulos [[nível, título], ...]), criando os títulos que faltarem */
Prec.poeNoGrupo = function (doc, linha, cam) {
  const L = doc.linhas; let ini = 0, fim = L.length;
  for (const [n, x] of (cam || [])) {
    let i = -1;
    for (let j = ini; j < fim; j++) if (L[j].t === 'h' && L[j].n === n && semAc(L[j].x) === semAc(x)) { i = j; break; }
    if (i < 0) { L.splice(fim, 0, { t: 'h', n, x }); i = fim; }
    ini = i + 1; let f = L.findIndex((l, j) => j > i && l.t === 'h' && l.n <= n); fim = f < 0 ? L.length : f;
  }
  // antes do primeiro subtítulo do grupo (as linhas do grupo vêm antes dos subgrupos)
  let pos = L.findIndex((l, j) => j >= ini && j < fim && l.t === 'h'); if (pos < 0) pos = fim;
  L.splice(pos, 0, linha);
};
const escP = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- o que o favorito faz, já no site do STJ ---------- */
Prec.codigoMarcador = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber-stj', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:380px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    if (location.origin !== 'https://processo.stj.jus.br') { fala('abra a página de precedentes do STJ (processo.stj.jus.br) e clique de novo.'); return; }
    fala('aguardando a lista de temas…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false, iv = setInterval(function () { envia({ lt: 'stj-pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o Leis em Tabelas não respondeu. Abra a tabela de repetitivos e use “Temas novos do STJ”.'); }, 30000);
    var parse = function (h) {
      var d = new DOMParser().parseFromString(h, 'text/html'), out = [];
      d.querySelectorAll('.containerDocumento').forEach(function (c) {
        var o = { c: {} };
        c.querySelectorAll('.titulo_campo, .titulo_campo_processo').forEach(function (lb) {
          var k = lb.textContent.replace(/\s+/g, ' ').trim(); if (!k || /^Tema (Repetitivo|de Relev)/.test(k)) return;
          var vs = [], s = lb.nextElementSibling;
          while (s && !s.matches('.titulo_campo, .titulo_campo_processo')) { if (s.matches('.dados_campo, .dados_campo_processo')) vs.push(s.textContent.replace(/[ \t\r]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()); s = s.nextElementSibling; }
          var v = vs.join('\n'); o.c[k] = o.c[k] ? o.c[k] + '\n§\n' + v : v;
        });
        var a = c.querySelector('.col-6.tituloDocumento'); o.a = a ? a.textContent.replace(/\s+/g, ' ').replace(/^Assuntos\s*/, '').trim() : '';
        var m = c.textContent.replace(/\s+/g, ' ').match(/Tema (Repetitivo|de Relevância)\s+(\d+)/); o.t = m ? +m[2] : null; o.tipo = m ? m[1] : '';
        if (o.t) out.push(o);
      });
      return out;
    };
    var tipo = 'T';
    var pega = async function (a, b) {
      var fd = new URLSearchParams({ p: 'true', novaConsulta: 'true', quantidadeResultadosPorPagina: '50', i: '1', pesquisa_livre: '', operadorPadrao: 'e', tipo_pesquisa: tipo, cod_tema_inicial: String(a), cod_tema_final: String(b), ordenacao: '' });
      var r = await fetch('/repetitivos/temas_repetitivos/pesquisa.jsp', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return parse(new TextDecoder('iso-8859-1').decode(await r.arrayBuffer()));
    };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'stj-faixas' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source; tipo = e.data.tipo === 'E' ? 'E' : 'T';
      var lotes = [];
      e.data.faixas.forEach(function (fx) { for (var a = fx[0]; a <= fx[1]; a += 50) lotes.push([a, Math.min(fx[1], a + 49)]); });
      var n = 0;
      for (var i = 0; i < lotes.length; i++) {
        fala('lendo ' + (i + 1) + ' de ' + lotes.length + ' (' + n + ' temas)…');
        var ok = false;
        for (var k = 0; k < 3 && !ok; k++) {
          try { var x = await pega(lotes[i][0], lotes[i][1]); n += x.length; envia({ lt: 'stj-temas', temas: x }); ok = true; }
          catch (er) { if (k === 2) envia({ lt: 'stj-erro', faixa: lotes[i], erro: String(er) }); await new Promise(function (r) { setTimeout(r, 2500); }); }
        }
        envia({ lt: 'stj-prog', feitos: i + 1, total: lotes.length, n: n });
        await new Promise(function (r) { setTimeout(r, 500); });
      }
      envia({ lt: 'stj-fim', n: n }); fala('pronto: ' + n + ' tema(s) enviados. Volte para a aba do Leis em Tabelas.');
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__APP__', appUrl).replace('__ORIG__', orig) + ')()';
};

/* ---------- o que o favorito faz, já no portal do STF: lê a lista de todos os temas e as teses (3 consultas) ---------- */
Prec.codigoMarcadorSTF = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber-stf', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:380px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    if (location.origin !== 'https://portal.stf.jus.br') { fala('abra o portal do STF (portal.stf.jus.br) e clique de novo.'); return; }
    fala('aguardando o Leis em Tabelas…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false, iv = setInterval(function () { envia({ lt: 'stf-pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o Leis em Tabelas não respondeu. Abra a tabela de repercussão geral e use “Temas novos do STF”.'); }, 30000);
    var tx = function (e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    var teses = function (tipo) {
      return fetch('/repercussaogeral/retornartesesrepercussaogeral.asp', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: 'tipo=' + tipo })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'stf-ir' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
      try {
        fala('lendo a lista de todos os temas…'); envia({ lt: 'stf-prog', passo: 1 });
        var r = await fetch('/jurisprudenciaRepercussao/todostemas.asp'); if (!r.ok) throw new Error('HTTP ' + r.status);
        var d = new DOMParser().parseFromString(await r.text(), 'text/html'), out = [];
        Array.prototype.slice.call(d.querySelectorAll('table tr'), 1).forEach(function (tr) {
          var td = tr.querySelectorAll('td'); if (td.length < 6) return;
          var a0 = td[0].querySelector('a'), href = a0 ? a0.getAttribute('href') || '' : '';
          var q = function (k) { var m = href.match(new RegExp(k + '=([^&]+)')); return m ? m[1] : ''; };
          var dica = function (rx) { var a = Array.prototype.find.call(td[1].querySelectorAll('a'), function (x) { return rx.test(x.textContent); }); return a ? (a.getAttribute('data-bs-original-title') || a.getAttribute('title') || '') : ''; };
          var sp = td[4].querySelector('span');
          var t = parseInt(tx(a0), 10); if (!t) return;
          out.push({ tema: t, titulo: tx(td[1].querySelector('a')), descricao: dica(/Descri/), assuntos: dica(/Assunto/), classe: q('classeProcesso'), numero: q('numeroProcesso'),
            leading: tx(td[2].querySelector('a')), relator: tx(td[3]), rg: tx(td[4].querySelector('p')), situacao: tx(sp), situacaoTxt: tx(td[4]), dataTese: tx(td[5]) });
        });
        if (!out.length) throw new Error('a lista de temas veio vazia');
        fala('lendo as teses…'); envia({ lt: 'stf-prog', passo: 2, n: out.length });
        var com = await teses('com'), sem = await teses('sem'), T = {};
        com.concat(sem).forEach(function (x) { if (!T[+x.numeroTema]) T[+x.numeroTema] = x; });
        out.forEach(function (o) { var x = T[o.tema]; if (x) { o.tese = x.descricaoTese; o.teseData = x.dataAndamento; } });
        for (var i = 0; i < out.length; i += 200) envia({ lt: 'stf-temas', temas: out.slice(i, i + 200) });
        envia({ lt: 'stf-fim', n: out.length }); fala('pronto: ' + out.length + ' temas enviados. Volte para a aba do Leis em Tabelas.');
      } catch (er) { envia({ lt: 'stf-erro', erro: String(er) }); fala('não consegui ler o portal do STF (' + er + '). Tente de novo.'); }
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__APP__', appUrl).replace('__ORIG__', orig) + ')()';
};

/* ---------- leitura dos campos ---------- */
Prec.campos = o => {
  const c = o.c || {};
  const sit = (c['Situação'] || '').split('\n')[0].trim();
  let tese = (c['Tese Firmada'] || '').trim(); if (tese.length <= 10 || /^\*|^Aguard/.test(tese)) tese = '';
  const ramo = (c['Ramo do direito'] || '').split('\n')[0].trim();
  const cods = (String(o.a || '').match(/\((\d+)\)/g) || []).map(x => x.replace(/\D/g, '')).slice(0, 6);
  return { t: o.t, sit, tese, ramo, cods, questao: (c['Questão submetida a julgamento'] || '').trim(), inf: (c['Informações Complementares'] || '').trim(), c, rqf: o.tipo === 'de Relevância' };
};
const RE_ENUM = /(?<=[.;:])\s*(?=\((?:[ivxIVX]+(?:\s*\.\s*[a-z])?|[a-z]|\d{1,2})\)\s*[A-ZÁÉÍÓÚÂÊÔÃÕÇa-z])|(?<=[.;:])\s+(?=(?:[a-z]|[ivx]{1,4}|\d{1,2})\)\s|\d{1,2}\s*[.-]\s+[A-ZÁÉÍÓÚ]|[IVX]{1,4}\s*[-–.]\s+[A-ZÁÉÍÓÚ])/;
Prec.paras = v => String(v || '').replace(/\(([ivxIVX]+)\.\s+([a-z])\)/g, '($1.$2)').replace(/;(?=(?:\d{1,2}|[ivx]{1,4})\)\s)/g, '; ').split('\n').map(l => l.trim()).filter(Boolean)
  .flatMap(l => l.split(RE_ENUM).map(x => x.trim()).filter(Boolean)).map(x => '<p>' + escP(x) + '</p>').join('');
const nomeMin = n => n.split(/\s+/).map(w => /^(de|da|do|dos|das|e)$/i.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
const dataCurta = d => d ? d.replace(/^0/, '').replace(/\/0/, '/') : '';
Prec.citacao = (f, afetacao) => {
  const c = f.c; const procs = Object.keys(c).filter(k => /^(REsp|AREsp|EREsp|EAREsp|Pet|ProAfR|RMS|CC|MS)\s+\d+\/[A-Z]{2}$/.test(k));
  if (!procs.length) return '';
  const lista = k => String(c[k] || '').split('§').map(x => x.trim());
  const rel = lista('Relator'), jul = lista('Julgado em'), afe = lista('Afetação');
  const fmt = k => { const m = k.match(/^(\S+)\s+(\d+)\/([A-Z]{2})$/); return `${m[1]} ${Number(m[2]).toLocaleString('pt-BR')}/${m[3]}`; };
  const org = Prec.ORG[(c['Órgão julgador'] || '').trim()] || (c['Órgão julgador'] || '').trim();
  let idx = afetacao ? procs.map((_, i) => i) : jul.map((j, i) => /^\d{2}\/\d{2}\/\d{4}/.test(j) ? i : -1).filter(i => i >= 0);
  if (!idx.length) idx = [0];
  const ps = idx.filter(i => i < procs.length).map(i => fmt(procs[i]));
  const r0 = rel[idx[0]] && rel[idx[0]] !== '-' ? `, Rel. Min. ${nomeMin(rel[idx[0]])}` : '';
  const quando = afetacao ? (afe.map(x => (x.match(/\d{2}\/\d{2}\/\d{4}/) || [''])[0]).find(Boolean) || '') : (jul[idx[0]] && jul[idx[0]] !== '-' ? jul[idx[0]] : '');
  return `STJ. ${org}. ${ps.join(' e ')}${r0}${quando ? (afetacao ? (f.rqf ? ', relevância reconhecida em ' : ', afetado em ') : ', julgado em ') + dataCurta(quando) : ''} (${f.rqf ? 'Relevância da Questão Federal' : 'Recurso Repetitivo'} – Tema ${f.t}).`;
};
Prec.dataDe = (f, afetacao) => {
  const ks = afetacao ? ['Afetação'] : ['Julgado em', 'Acórdão publicado em'];
  for (const k of ks) { const m = String(f.c[k] || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${+m[1]}/${+m[2]}/${m[3]}`; }
  return '';
};
/* relevância da questão federal: marca da situação de um tema com tese */
const chipRQF = sit => /^Relevância reconhecida com reafirmação/i.test(sit) ? '<p><span class="sb sb-info">↻ REAFIRMAÇÃO DE JURISPRUDÊNCIA</span></p>'
  : /^Não cabimento/i.test(sit) ? '<p><span class="sb sb-superado">⊘ NÃO CABIMENTO DO RECURSO ESPECIAL (TESE NEGATIVA)</span></p>'
  : /aus[êe]ncia de relev|relev[âa]ncia (?:não reconhecida|rejeitada)/i.test(sit) ? '<p><span class="sb sb-superado">⊘ SEM RELEVÂNCIA</span></p>' : '';
const chipPend = (sit, stf) => `<span class="sb sb-prazo">${escP((stf ? Prec.PEND_STF : Prec.PEND)[sit] || ('⏱\ufe0e ' + String(sit).toUpperCase()))}</span>`;
Prec.camposSTF = o => {
  const ass = String(o.assuntos || '').split(/<br\s*\/?>/i).map(x => x.trim()).filter(Boolean);
  const cods = ass.map(x => x.split('-')[0].trim()).filter(x => /^\d+$/.test(x)).slice(0, 6);
  const ramo = ass.length ? ass[0].replace(/^\d+-/, '').split('|')[0].trim() : '';
  let tese = String(o.tese || '').trim(); if (tese.length < 12) tese = '';
  return { t: +o.tema, sit: String(o.situacao || '').trim(), tese, ramo, cods, questao: String(o.descricao || '').trim(), titulo: String(o.titulo || '').trim(),
    rg: String(o.rg || '').trim(), c: o, stf: true };
};
Prec.semRG = f => /^Não há repercussão geral/i.test(f.rg || '');
const RE_ITEM_STF = /(?<=[.;:])\s*(?=(?:\d{1,2}\s*[.)–-]\s*|[IVX]{1,4}\s*[-–.)]\s+)[A-ZÁÉÍÓÚÂÊÔÃÕÇ(“"]|\(\s*(?:\d{1,2}|[a-z]|[ivx]{1,4})\s*\)\s*[A-Za-zÀ-ú(“"]|[a-z]\)\s+[A-Za-zÀ-ú])/;
Prec.parasSTF = v => String(v || '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean)
  .flatMap(l => l.split(RE_ITEM_STF).map(x => x.trim()).filter(Boolean)).map(x => '<p>' + escP(x) + '</p>').join('');
const dataSTF = s => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${+m[1]}/${+m[2]}/${m[3]}` : ''; };
Prec.dataSTF = (f, pend) => pend ? (dataSTF(f.c.dataTese) || dataSTF(f.c.situacaoTxt)) : (dataSTF(f.c.dataTese) || dataSTF(f.c.teseData));
Prec.citacaoSTF = (f, pend) => {
  const m = String(f.c.leading || '').replace(/\s+/g, ' ').trim().match(/^([A-Z]+)\s*(\d+)$/);
  const pr = m ? `${m[1]} ${Number(m[2]).toLocaleString('pt-BR')}` : String(f.c.leading || '');
  const rel = nomeMin(String(f.c.relator || '').replace(/^MIN\.\s*/i, '').replace(/\s*Plen[áa]rio Virtual.*$/i, '').trim());
  const d = dataCurta(Prec.dataSTF(f, pend));
  if (pend && !dataSTF(f.c.dataTese)) return `STF. ${pr}${rel ? ', Rel. Min. ' + rel : ''}${d ? ', repercussão geral reconhecida em ' + d : ''} (Repercussão Geral – Tema ${f.t.toLocaleString('pt-BR')}).`;
  if (Prec.semRG(f)) return `STF. ${pr}${rel ? ', Rel. Min. ' + rel : ''}${d ? ', julgado em ' + d : ''} (Tema ${f.t.toLocaleString('pt-BR')} – sem repercussão geral).`;
  return `STF. Plenário. ${pr}${rel ? ', Rel. Min. ' + rel : ''}${d ? ', julgado em ' + d : ''} (Repercussão Geral – Tema ${f.t.toLocaleString('pt-BR')}).`;
};
const CHIP_CANC_STF = '<p><span class="sb sb-superado">⊘ TEMA CANCELADO</span> Consta como cancelado na lista oficial do STF.</p>';
const CHIP_SEM = '<span class="sb sb-superado">⊘ SEM REPERCUSSÃO GERAL</span>';
const CHIP_CANC = '<p><span class="sb sb-superado">⊘ TEMA CANCELADO</span> Consta como cancelado na lista oficial do STJ.</p>';
const CHIP_REV = '<p><span class="sb sb-atencao">⚠\ufe0e TESE REVISADA</span> Consta como revisado na lista oficial do STJ. Tese atual:</p>';
const normT = x => String(x || '').replace(/<[^>]+>/g, ' ').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const aData = s => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; };

/* ---------- comparação com a tabela ---------- */
Prec.compara = function (doc, recebidos) {
  const stf = Prec.trib(doc) === 'STF';
  // STJ: a tabela de relevância só recebe temas de relevância, e a de repetitivos, os outros
  if (!stf) { const rqf = Prec.ehRQF(doc); recebidos = recebidos.filter(o => rqf ? o.tipo === 'de Relevância' : o.tipo !== 'de Relevância'); }
  const porTema = new Map();
  doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(t => { if (!porTema.has(t)) porTema.set(t, []); porTema.get(t).push(l); }); });
  const novos = [], mudou = [];
  const vistos = new Set();
  recebidos.forEach(o => {
    const f = stf ? Prec.camposSTF(o) : Prec.campos(o);
    if (!f.t || vistos.has(f.t)) return; vistos.add(f.t);
    const ls = porTema.get(f.t);
    // repercussão geral: o tema sem RG vai para a tabela dos temas sem repercussão geral, e o com RG, para a principal
    if (stf && !ls && Prec.semRG(f) !== (doc.fonte === 'stf-rg-sem')) return;
    if (!ls) { if (f.sit !== 'Cancelado' && f.sit) novos.push(f); return; }
    ls.forEach(l => {
      const m = l.stj || {};
      if (m.pend && f.tese) mudou.push({ l, f, tipo: 'tese' });
      else if (m.pend && !f.tese && f.sit && m.sit !== f.sit && f.sit !== 'Cancelado') mudou.push({ l, f, tipo: 'situacao' });
      else if (f.sit === 'Cancelado' && !/TEMA CANCELADO/.test(l.h)) mudou.push({ l, f, tipo: 'cancelado' });
      else if (f.sit === 'Revisado' && !/TESE REVISADA/.test(l.h) && f.tese) mudou.push({ l, f, tipo: 'revisado' });
    });
  });
  novos.sort((a, b) => a.t - b.t);
  return { novos, mudou };
};

/* lugar de um tema novo: o assunto onde estão os temas com os mesmos assuntos do STJ, dentro da mesma matéria */
Prec.lugar = function (doc, f) {
  const n3 = Prec.RAMO[f.ramo] || 'Direito processual civil';
  const voto = {};
  let a3 = null, a4 = null;
  doc.linhas.forEach(l => {
    if (l.t === 'h') { if (l.n === 3) { a3 = l.x; a4 = null; } else if (l.n === 4) a4 = l.x; return; }
    const cs = (l.stj && l.stj.cods) || [];
    cs.forEach((c, k) => { const ch = a3 + '\u0001' + (a4 || ''); voto[c] = voto[c] || {}; voto[c][ch] = (voto[c][ch] || 0) + (k === 0 ? 3 : 1); });
  });
  for (const c of f.cods) {
    const v = voto[c]; if (!v) continue;
    const cands = Object.entries(v).filter(([k]) => k.split('\u0001')[0] === n3);
    if (cands.length) { const [k] = cands.sort((a, b) => b[1] - a[1])[0]; const [x3, x4] = k.split('\u0001'); return [x3, x4 || null]; }
  }
  return [n3, 'Outros temas'];
};
/* repercussão geral: caminho de títulos (matéria › assunto › subassunto) onde estão os temas com os mesmos assuntos do STF */
Prec.lugarSTF = function (doc, f) {
  const voto = {}; const cam = [];
  doc.linhas.forEach(l => {
    if (l.t === 'h') { while (cam.length && cam[cam.length - 1][0] >= l.n) cam.pop(); cam.push([l.n, l.x]); return; }
    const k = JSON.stringify(cam);
    ((l.stj && l.stj.cods) || []).forEach((c, i) => { voto[c] = voto[c] || {}; voto[c][k] = (voto[c][k] || 0) + (i === 0 ? 3 : 1); });
  });
  for (const c of f.cods) { const v = voto[c]; if (v) return JSON.parse(Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]); }
  return [[3, Prec.RAMO_STF[f.ramo] || 'Direito constitucional'], [4, 'Outros temas']];
};
Prec.linhaNovaSTF = function (f, doc) {
  const sem = doc.fonte === 'stf-rg-sem';
  const pend = !f.tese && f.sit !== 'Cancelado' && !sem;
  let h;
  if (f.tese) h = Prec.parasSTF(f.tese);
  else if (sem) h = `<p>${CHIP_SEM} ${escP(f.titulo)}</p>`;
  else h = '<p>' + chipPend(f.sit, true) + '</p>' + (f.questao ? '<p>Questão submetida a julgamento:</p>' + Prec.parasSTF(f.questao) : '<p>' + escP(f.titulo) + '</p>');
  return { t: 'a', id: 'g' + f.t, r: 'Tema ' + f.t, rb: Prec.dataSTF(f, pend), h, add: hoje(), stj: { sit: f.sit, rg: f.rg, cods: f.cods, pend } };
};
Prec.linhaNova = function (f) {
  const pend = !f.tese;
  const h = pend ? '<p>' + chipPend(f.sit) + '</p>' + (f.questao ? '<p>Questão submetida a julgamento:</p>' + Prec.paras(f.questao) : '')
    : (f.sit === 'Revisado' ? CHIP_REV.replace(' Tese atual:', '') : '') + (f.rqf ? chipRQF(f.sit) : '') + Prec.paras(f.tese);
  return { t: 'a', id: 's' + f.t, r: 'Tema ' + f.t, rb: Prec.dataDe(f, pend), h, add: hoje(), stj: Object.assign({ sit: f.sit, cods: f.cods, pend }, f.rqf ? { rqf: true } : {}) };
};
Prec.insere = function (doc, linha, lugar) {
  const [n3, n4] = lugar;
  linha.grp = [[3, n3]].concat(n4 ? [[4, n4]] : []);
  Prec.poeNoGrupo(doc, linha, linha.grp);
  Prec.ordena(doc);
};

/* ---------- aplica na tabela (e nos dados do usuário) ---------- */
Prec.incorpora = async function (docId, res, escolha) {
  const c = await DB.get('leis', docId); const doc = c.doc;
  const ud = (APP.lei && APP.lei.id === docId && APP.ud) ? APP.ud : await APP.udDe(docId);
  const feito = { novos: [], tese: [], outros: [] };
  const stf = Prec.trib(doc) === 'STF';
  const canc = stf ? CHIP_CANC_STF : CHIP_CANC;
  for (const f of res.novos) {
    if (escolha && !escolha.has('n' + f.t)) continue;
    if (stf) {
      const linha = Prec.linhaNovaSTF(f, doc);
      if (doc.linhas.some(l => l.id === linha.id)) continue;
      linha.grp = Prec.lugarSTF(doc, f); Prec.poeNoGrupo(doc, linha, linha.grp); Prec.ordena(doc);
      const cel = ud.c[linha.id] = ud.c[linha.id] || {};
      if (f.titulo || f.questao) cel.an = (cel.an || '') + (linha.stj.pend || !f.questao ? `<p>${escP(f.titulo)}</p>` : `<details class="rec"><summary>${escP(f.titulo || 'Questão submetida a julgamento')}</summary><p>Questão submetida a julgamento:</p>${Prec.parasSTF(f.questao)}</details>`);
      cel.jur = (cel.jur || '') + '<p>' + escP(Prec.citacaoSTF(f, linha.stj.pend)) + '</p>';
      ud.alt[linha.id] = hoje(); feito.novos.push(linha);
      continue;
    }
    const linha = Prec.linhaNova(f);
    if (doc.linhas.some(l => l.id === linha.id)) continue;
    Prec.insere(doc, linha, Prec.lugar(doc, f));
    const cel = ud.c[linha.id] = ud.c[linha.id] || {};
    if (!linha.stj.pend && f.questao) cel.an = (cel.an || '') + `<details class="rec"><summary>Questão submetida a julgamento</summary>${Prec.paras(f.questao)}</details>`;
    if (linha.stj.pend && f.inf) cel.an = (cel.an || '') + `<details class="rec"><summary>Informações complementares (suspensão de processos)</summary>${Prec.paras(f.inf)}</details>`;
    const cit = Prec.citacao(f, linha.stj.pend); if (cit) cel.jur = (cel.jur || '') + '<p>' + escP(cit) + '</p>';
    ud.alt[linha.id] = hoje();
    feito.novos.push(linha);
  }
  for (const m of res.mudou) {
    if (escolha && !escolha.has('m' + m.f.t + m.l.id)) continue;
    const l = doc.linhas.find(x => x.id === m.l.id); if (!l) continue;
    const f = m.f;
    const celU = ud.c[l.id];
    if (celU && celU.txt != null) {
      // texto que você editou: com tese nova, vale a tese oficial; nas outras mudanças, o aviso entra também no seu texto
      if (m.tipo === 'tese') delete celU.txt;
      else if (m.tipo === 'cancelado') celU.txt = canc + celU.txt;
      else if (m.tipo === 'revisado') celU.txt = CHIP_REV + Prec.paras(f.tese) + '<p><u>Tese original</u></p>' + celU.txt;
      else if (m.tipo === 'situacao') celU.txt = celU.txt.replace(/<span class="sb sb-prazo">[^<]*<\/span>/, chipPend(f.sit, stf));
    }
    if (m.tipo === 'tese' && stf) {
      l.h = Prec.parasSTF(f.tese);
      const d = Prec.dataSTF(f, false); if (d) l.rb = d;
      const cel = ud.c[l.id] = ud.c[l.id] || {};
      const cit = Prec.citacaoSTF(f, false); if (!(cel.jur || '').includes(cit)) cel.jur = (cel.jur || '') + '<p>' + escP(cit) + '</p>';
      feito.tese.push(l);
    } else if (m.tipo === 'tese') {
      l.h = (f.sit === 'Revisado' ? CHIP_REV.replace(' Tese atual:', '') : '') + (f.rqf ? chipRQF(f.sit) : '') + Prec.paras(f.tese);
      const d = Prec.dataDe(f, false); if (d) l.rb = d;
      const cel = ud.c[l.id] = ud.c[l.id] || {};
      if (f.questao && !/Questão submetida a julgamento/.test(cel.an || '')) cel.an = `<details class="rec"><summary>Questão submetida a julgamento</summary>${Prec.paras(f.questao)}</details>` + (cel.an || '');
      const cit = Prec.citacao(f, false); if (cit && !(cel.jur || '').includes(cit)) cel.jur = (cel.jur || '') + '<p>' + escP(cit) + '</p>';
      feito.tese.push(l);
    } else if (m.tipo === 'situacao') {
      l.h = l.h.replace(/<span class="sb sb-prazo">[^<]*<\/span>/, chipPend(f.sit, stf)); feito.outros.push(l);
    } else if (m.tipo === 'cancelado') { l.h = canc + l.h; feito.outros.push(l); }
    else if (m.tipo === 'revisado') {
      l.h = (normT(l.h).includes(normT(f.tese).slice(0, 80)) ? '<p><span class="sb sb-atencao">⚠\ufe0e TESE REVISADA</span> Consta como revisado na lista oficial do STJ.</p>' : CHIP_REV + Prec.paras(f.tese) + '<p><u>Tese original</u></p>') + l.h;
      feito.outros.push(l);
    }
    l.stj = Object.assign({}, l.stj || {}, { sit: f.sit, pend: stf ? (!f.tese && f.sit !== 'Cancelado' && !Prec.semRG(f)) : (!f.tese && !!Prec.PEND[f.sit]), cods: (l.stj && l.stj.cods && l.stj.cods.length) ? l.stj.cods : f.cods }, stf ? { rg: f.rg } : {});
    l.upd = hoje(); ud.alt[l.id] = hoje();
  }
  doc.col = hoje(); doc.stjEm = hoje(); Prec.ordena(doc);
  Prec.fecha(doc, ud, feito.novos);
  await DB.put('leis', docId, Object.assign({}, c, { doc, local: true }));
  const reg = (CFG.custom || []).find(x => x.id === docId); if (reg) reg.n = doc.linhas.filter(l => l.t === 'a').length;
  ud.t = Date.now(); await DB.put('ud', docId, ud); await Prec.indexaEtq(docId, ud, feito.novos); marcaMudanca(); APP.montaLeis();
  if (APP.lei && APP.lei.id === docId) { APP.lei = Object.assign({}, doc, { id: docId }); APP.ud = ud; APP.redesenhaMantendo(); }
  if (window.Vinc) Vinc.reconstroi();
  return feito;
};

/* ---------- conversa com a aba do STJ ---------- */
let recSTJ = null;
Prec.faixas = function (doc, modo) {
  const ts = []; doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(t => ts.push(t)); });
  const max = Math.max(0, ...ts);
  if (modo === 'tudo' || Prec.ehRQF(doc)) return [[1, max + 300]];
  const pend = [...new Set(doc.linhas.filter(l => l.t === 'a' && l.stj && l.stj.pend).flatMap(l => Prec.temasDa(l.r)))].sort((a, b) => a - b);
  const fx = [];
  pend.forEach(t => { const u = fx[fx.length - 1]; if (u && t - u[1] <= 25) u[1] = t; else fx.push([t, t]); });
  fx.push([max + 1, max + 300]);
  return fx;
};
Prec.abre = async function (docId) {
  docId = docId || (APP.lei && APP.lei.id);
  const doc = await APP.docDe(docId);
  if (Prec.ehSV(doc)) return Prec.abreSV(docId, doc);
  if (Prec.ehSumSTF(doc)) return Prec.abreSSTF(docId, doc);
  if (Prec.ehSumSTJ(doc)) return Prec.abreSSTJ(docId, doc);
  if (Prec.ehTJSC(doc)) return Prec.abreTJSC(docId, doc);
  if (Prec.trib(doc) === 'STF') return Prec.abreSTF(docId, doc);
  const modoSalvo = CFG.stjModo || 'rapido';
  const rqf = Prec.ehRQF(doc);
  recSTJ = { docId, temas: [], erros: [], prog: null, enviada: false, tipo: rqf ? 'E' : 'T' };
  const nPend = doc.linhas.filter(l => l.t === 'a' && l.stj && l.stj.pend).length;
  Dlg.abre('Temas novos do STJ', `
    <p>Vou ler a lista oficial ${rqf ? 'de temas de relevância da questão federal' : 'de recursos repetitivos'} do STJ e comparar com esta tabela: temas que ainda não estão nela, temas que ganharam tese ou mudaram de situação e temas cancelados ou revisados. Nada muda antes de você escolher.${rqf ? ' Leva cerca de 1 minuto.' : ''}</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai do próprio site do STJ, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcador())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Temas do STJ → Leis em Tabelas</a></li>
    <li>Escolha o que conferir e clique em <b>Abrir o STJ</b>. Na aba do STJ, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    ${rqf ? '' : `<label class="lin"><input type="radio" name="stjModo" value="rapido" ${modoSalvo !== 'tudo' ? 'checked' : ''}> Rápido: temas novos e os ${nPend} temas ainda sem tese (cerca de 2 minutos)</label>
    <label class="lin"><input type="radio" name="stjModo" value="tudo" ${modoSalvo === 'tudo' ? 'checked' : ''}> Completo: confere a situação de todos os temas (cerca de 5 a 6 minutos)</label>`}
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o STJ…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o STJ', pri: true, fica: true, fn: () => {
      const modo = rqf ? 'tudo' : ((document.querySelector('input[name=stjModo]:checked') || {}).value || 'rapido');
      if (!rqf) { CFG.stjModo = modo; salvaCfg(); }
      recSTJ.faixas = Prec.faixas(doc, modo);
      recSTJ.janela = window.open(STJ_URL, 'lt-stj');
    } }]);
};
Prec.abreSTF = function (docId, doc) {
  recSTJ = { docId, temas: [], erros: [], enviada: false, trib: 'STF' };
  const sem = doc.fonte === 'stf-rg-sem';
  const nPend = doc.linhas.filter(l => l.t === 'a' && l.stj && l.stj.pend).length;
  Dlg.abre('Temas novos do STF', `
    <p>Vou ler a lista oficial de temas de repercussão geral do STF e comparar com esta tabela: temas que ainda não estão nela${sem ? ' (só os temas sem repercussão geral)' : `, os ${nPend} temas ainda sem tese que ganharam tese e os que mudaram de situação ou foram cancelados`}. Nada muda antes de você escolher. Leva menos de 1 minuto.</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai do próprio portal do STF, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcadorSTF())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Temas do STF → Leis em Tabelas</a></li>
    <li>Clique em <b>Abrir o STF</b>. Na aba do STF, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o STF…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o STF', pri: true, fica: true, fn: () => { recSTJ.janela = window.open(STF_URL, 'lt-stf'); } }]);
};
Prec.receber = function (trib) {
  if (trib === 'TJSC') {
    /* a aba do TJSC não sabe qual tabela pediu: abre a que estava aberta por último, ou a de súmulas */
    const ult = (CFG.ultTJSC && APP.leis[CFG.ultTJSC]) ? CFG.ultTJSC : ['ts-sumulas-tjsc', 'ts-irdr-tjsc', 'ts-iac-tjsc'].find(id => APP.leis[id]);
    if (!ult) { aviso('Importe antes o pacote de súmulas e precedentes do TJSC.', 'aviso'); return; }
    return Prec.abre(ult);
  }
  if (trib === 'SSTF' || trib === 'SSTJ') {
    const alvo = trib === 'SSTF' ? 'ts-sumulas-stf' : 'ts-sumulas-stj';
    const r = (CFG.custom || []).find(x => APP.leis[x.id] && x.id === alvo);
    if (!r) { aviso(`Importe antes o pacote de súmulas do ${trib === 'SSTF' ? 'STF' : 'STJ'}.`, 'aviso'); return; }
    return Prec.abre(r.id);
  }
  if (trib === 'SV') {
    const r = (CFG.custom || []).find(x => APP.leis[x.id] && x.id === 'ts-sumulas-vinculantes-stf');
    if (!r) { aviso('Importe antes o pacote de súmulas vinculantes.', 'aviso'); return; }
    return Prec.abre(r.id);
  }
  if (trib === 'STF') {
    const r = (CFG.custom || []).find(x => APP.leis[x.id] && x.id === 'ts-teses-de-repercuss-o-geral-stf' && x.pk === 'repercussao-geral-stf');
    if (!r) { aviso('Importe antes o pacote de repercussão geral.', 'aviso'); return; }
    return Prec.abre(r.id);
  }
  const reg = (CFG.custom || []).find(x => APP.leis[x.id] && x.pk === 'repetitivos-stj') || (CFG.custom || []).find(x => x.id === 'ts-teses-de-recursos-repetitivos-stj');
  if (!reg) { aviso('Importe antes o pacote de recursos repetitivos.', 'aviso'); return; }
  Prec.abre(reg.id);
};
const stjSt = t => { const s = document.getElementById('stjSt'); if (s) s.textContent = t; };
window.addEventListener('message', async e => {
  if (e.origin === STF_ORIG && e.data && /^sv-/.test(e.data.lt || '')) {
    const m = e.data;
    if (!recSTJ || recSTJ.trib !== 'SV') return;
    if (m.lt === 'sv-pronto') { if (recSTJ.enviada) return; recSTJ.enviada = true; e.source.postMessage({ lt: 'sv-ir' }, STF_ORIG); stjSt('STF conectado. Lendo a lista de súmulas vinculantes…'); return; }
    if (m.lt === 'sv-lista' && Array.isArray(m.lista)) { recSTJ.lista = m.lista; return; }
    if (m.lt === 'sv-item' && m.item) { recSTJ.itens.push(m.item); return; }
    if (m.lt === 'sv-falha') { recSTJ.falhas.push(m.n); return; }
    if (m.lt === 'sv-prog') { stjSt(m.passo === 1 ? 'Lendo no STF a lista de súmulas vinculantes…' : `Lendo no STF: súmula ${m.feitos} de ${m.total}…`); return; }
    if (m.lt === 'sv-erro') { stjSt('Não deu para ler o portal do STF: ' + m.erro + '. Tente de novo.'); recSTJ.enviada = false; return; }
    if (m.lt === 'sv-fim') {
      const r = recSTJ; recSTJ = null;
      const doc = await APP.docDe(r.docId);
      Prec.mostraSV(r.docId, Prec.comparaSV(doc, r), r, doc);
    }
    return;
  }
  if (e.origin === STF_ORIG && e.data && /^stf-/.test(e.data.lt || '')) {
    const m = e.data;
    if (!recSTJ || recSTJ.trib !== 'STF') return;
    if (m.lt === 'stf-pronto') { if (recSTJ.enviada) return; recSTJ.enviada = true; e.source.postMessage({ lt: 'stf-ir' }, STF_ORIG); stjSt('STF conectado. Lendo a lista de temas…'); return; }
    if (m.lt === 'stf-prog') { stjSt(m.passo === 1 ? 'Lendo no STF a lista de todos os temas…' : `Lendo no STF as teses (${m.n} temas na lista)…`); return; }
    if (m.lt === 'stf-temas' && Array.isArray(m.temas)) { recSTJ.temas.push(...m.temas); return; }
    if (m.lt === 'stf-erro') { stjSt('Não deu para ler o portal do STF: ' + m.erro + '. Tente de novo.'); recSTJ.enviada = false; return; }
    if (m.lt === 'stf-fim') {
      const r = recSTJ; recSTJ = null;
      const doc = await APP.docDe(r.docId);
      Prec.mostra(r.docId, Prec.compara(doc, r.temas), r);
    }
    return;
  }
  if (e.origin !== STJ_ORIG || !e.data || !e.data.lt || !/^stj-/.test(e.data.lt)) return;
  const m = e.data;
  if (!recSTJ || recSTJ.trib === 'STF') return;
  if (m.lt === 'stj-pronto') {
    if (recSTJ.enviada) return;
    if (!recSTJ.faixas) { const doc = await APP.docDe(recSTJ.docId); recSTJ.faixas = Prec.faixas(doc, CFG.stjModo || 'rapido'); }
    recSTJ.enviada = true;
    e.source.postMessage({ lt: 'stj-faixas', faixas: recSTJ.faixas, tipo: recSTJ.tipo || 'T' }, STJ_ORIG);
    stjSt('STJ conectado. Lendo os temas…');
    return;
  }
  if (m.lt === 'stj-temas' && Array.isArray(m.temas)) { recSTJ.temas.push(...m.temas); return; }
  if (m.lt === 'stj-erro') { recSTJ.erros.push(m.faixa); return; }
  if (m.lt === 'stj-prog') { stjSt(`Lendo no STJ: ${m.feitos} de ${m.total} consultas, ${m.n} temas…`); return; }
  if (m.lt === 'stj-fim') {
    const r = recSTJ; recSTJ = null;
    const doc = await APP.docDe(r.docId);
    // favorito de versão anterior (não sabe ler os temas de relevância)
    r.velho = r.tipo === 'E' && r.temas.length > 0 && r.temas.every(o => !('tipo' in o));
    const res = Prec.compara(doc, r.temas);
    Prec.mostra(r.docId, res, r);
  }
});
Prec.mostra = function (docId, res, r) {
  const T = r.trib === 'STF' ? 'STF' : 'STJ', PD = T === 'STF' ? Prec.PEND_STF : Prec.PEND, RM = T === 'STF' ? Prec.RAMO_STF : Prec.RAMO;
  const itemN = f => { const tx = f.tese || f.titulo || f.questao || ''; return `<label class="lin stj-it"><input type="checkbox" data-k="n${f.t}" checked> <b>Tema ${f.t}</b> <span class="mini">${escP(RM[f.ramo] || f.ramo || '')} · ${f.tese ? 'tese firmada' : escP((PD[f.sit] || f.sit).replace(/^\W+\s*/, '').toLowerCase())}</span> — ${escP(tx.slice(0, 160))}${tx.length > 160 ? '…' : ''}</label>`; };
  const TIPO = { tese: 'ganhou tese', situacao: 'mudou de situação', cancelado: 'foi cancelado', revisado: 'teve a tese revisada' };
  const itemM = m => `<label class="lin stj-it"><input type="checkbox" data-k="m${m.f.t}${escP(m.l.id)}" checked> <b>${escP(m.l.r)}</b> <span class="mini">${TIPO[m.tipo]}${m.tipo === 'situacao' ? ': ' + escP(m.f.sit.toLowerCase()) : ''}</span>${m.f.tese && m.tipo !== 'cancelado' ? ' — ' + escP(m.f.tese.slice(0, 140)) + (m.f.tese.length > 140 ? '…' : '') : ''}</label>`;
  const nada = !res.novos.length && !res.mudou.length;
  if (r.velho) { Dlg.abre('Temas do STJ: atualize o favorito', '<p>O favorito “Temas do STJ → Leis em Tabelas” da sua barra é de uma versão anterior e não lê os temas de relevância. Abra de novo “⟳ Temas novos do STJ”, arraste o botão para a barra de favoritos (substituindo o antigo) e repita.</p>', [{ t: 'Fechar' }]); return; }
  Dlg.abre(`Temas do ${T}: resultado`, `
    <p>${r.temas.length} tema(s) lidos no ${T} em ${dataBR(hoje())}.${r.erros.length ? ` Algumas consultas falharam (${r.erros.length}); se faltar algo, tente de novo.` : ''}</p>
    ${nada ? '<p>A tabela já está em dia: nenhum tema novo e nenhuma mudança de situação.</p>' : ''}
    ${res.novos.length ? `<section><h4>Temas que não estão na tabela (${res.novos.length})</h4><div class="stj-lista">${res.novos.map(itemN).join('')}</div></section>` : ''}
    ${res.mudou.length ? `<section><h4>Temas da tabela que mudaram (${res.mudou.length})</h4><div class="stj-lista">${res.mudou.map(itemM).join('')}</div></section>` : ''}
    ${nada ? '' : `<p class="mini">Os novos entram no assunto onde estão os temas com os mesmos assuntos no ${T}, na ordem numérica. Ficam marcados como “texto alterado”, como nas leis, até você marcar como visto.</p>`}`,
    nada ? [{ t: 'Fechar' }] : [{ t: 'Agora não' }, { t: 'Incorporar os marcados', pri: true, fn: async () => {
      const escolha = new Set([...document.querySelectorAll('#dlg .stj-it input:checked')].map(x => x.dataset.k));
      const feito = await Prec.incorpora(docId, res, escolha);
      aviso(`Tabela atualizada: ${feito.novos.length} tema(s) novo(s), ${feito.tese.length} com tese nova, ${feito.outros.length} com outra mudança.`, 'ok', 8000);
    } }]);
};

/* =====================================================================
   Súmulas vinculantes do STF: o favorito lê, no portal do STF, a lista
   e a página de cada súmula; a tabela recebe as novas (com o precedente
   representativo, as teses ligadas, a jurisprudência e as observações)
   e marca as canceladas, as publicadas e as de redação revista.
   ===================================================================== */
const STF_SV_URL = STF_ORIG + '/jurisprudencia/sumariosumulas.asp?base=26';
const RG_DOC = 'ts-teses-de-repercuss-o-geral-stf';
const CHIP_CANC_SV = '<p><span class="sb sb-superado">⊘ SÚMULA CANCELADA</span> Consta como cancelada no portal do STF.</p>';
const CHIP_REV_SV = '<p><span class="sb sb-atencao">⚠\ufe0e REDAÇÃO REVISTA</span> Redação atual no portal do STF:</p>';
Prec.codigoMarcadorSV = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber-sv', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:380px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    if (location.origin !== 'https://portal.stf.jus.br') { fala('abra o portal do STF (portal.stf.jus.br) e clique de novo.'); return; }
    fala('aguardando o Leis em Tabelas…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false, iv = setInterval(function () { envia({ lt: 'sv-pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o Leis em Tabelas não respondeu. Abra a tabela de súmulas vinculantes e use “Súmulas novas do STF”.'); }, 30000);
    var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var pagina = function (h) {
      var d = new DOMParser().parseFromString(h, 'text/html');
      var m = d.querySelector('main, #conteudo') || d.body;
      var tits = Array.prototype.slice.call(m.querySelectorAll('div.titulo'));
      var out = { secoes: {} };
      tits.forEach(function (ti, k) {
        var r = d.createRange(); r.setStartAfter(ti);
        if (tits[k + 1]) r.setEndBefore(tits[k + 1]); else r.setEndAfter(m.lastChild);
        var div = d.createElement('div'); div.appendChild(r.cloneContents());
        div.querySelectorAll('script,style,noscript').forEach(function (x) { x.remove(); });
        div.querySelectorAll('br').forEach(function (b) { b.replaceWith('\n'); });
        div.querySelectorAll('p,div,li').forEach(function (b) { b.append('\n'); });
        var tx = div.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
        tx = tx.replace(/\n(?:Para informações adicionais|Para pesquisar menções|Mapa do Site)[\s\S]*$/, '').trim();
        var nome = ti.textContent.replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim();
        if (/^S[úu]mula Vinculante \d+/i.test(nome)) out.enunciado = tx.split(/\nMapa do Site/)[0]; else if (tx) out.secoes[nome] = tx;
      });
      return out;
    };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'sv-ir' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
      try {
        fala('lendo a lista de súmulas vinculantes…'); envia({ lt: 'sv-prog', passo: 1 });
        var r = await fetch('/jurisprudencia/sumariosumulas.asp?base=26'); if (!r.ok) throw new Error('HTTP ' + r.status);
        var d = new DOMParser().parseFromString(await r.text(), 'text/html'), lista = [], visto = {};
        d.querySelectorAll('a[href]').forEach(function (a) {
          var t = a.textContent.replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim(), mm = t.match(/^S[úu]mula Vinculante (\d+)\b/i), h = a.getAttribute('href') || '';
          if (!mm || !/sumula=\d+/.test(h) || visto[mm[1]]) return;
          visto[mm[1]] = 1; lista.push({ n: +mm[1], canc: /cancelad/i.test(t), href: h });
        });
        if (!lista.length) throw new Error('a lista de súmulas veio vazia');
        envia({ lt: 'sv-lista', lista: lista.map(function (x) { return { n: x.n, canc: x.canc }; }) });
        for (var i = 0; i < lista.length; i++) {
          fala('lendo a súmula vinculante ' + lista[i].n + ' (' + (i + 1) + ' de ' + lista.length + ')…');
          var ok = false;
          for (var k = 0; k < 3 && !ok; k++) {
            try {
              var rr = await fetch(new URL(lista[i].href, location.origin + '/jurisprudencia/').href); if (!rr.ok) throw new Error('HTTP ' + rr.status);
              var o = pagina(await rr.text()); o.n = lista[i].n; o.canc = lista[i].canc;
              envia({ lt: 'sv-item', item: o }); ok = true;
            } catch (er) { if (k === 2) envia({ lt: 'sv-falha', n: lista[i].n, erro: String(er) }); else await espera(1500); }
          }
          envia({ lt: 'sv-prog', passo: 2, feitos: i + 1, total: lista.length });
          await espera(150);
        }
        envia({ lt: 'sv-fim', n: lista.length }); fala('pronto: ' + lista.length + ' súmulas vinculantes lidas. Volte para a aba do Leis em Tabelas.');
      } catch (er) { envia({ lt: 'sv-erro', erro: String(er) }); fala('não consegui ler o portal do STF (' + er + '). Tente de novo.'); }
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__APP__', appUrl).replace('__ORIG__', orig) + ')()';
};
Prec.abreSV = function (docId, doc) {
  recSTJ = { docId, itens: [], lista: null, falhas: [], enviada: false, trib: 'SV' };
  const n = doc.linhas.filter(l => l.t === 'a').length;
  Dlg.abre('Súmulas novas do STF', `
    <p>Vou ler, no portal do STF, a lista das súmulas vinculantes e a página de cada uma, e comparar com esta tabela (${n} súmulas): súmulas que ainda não estão nela, súmulas canceladas, a pendente de publicação que tiver sido publicada e enunciados com a redação revista. Nada muda antes de você escolher. Leva cerca de 1 minuto.</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai do próprio portal do STF, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcadorSV())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Súmulas vinculantes do STF → Leis em Tabelas</a></li>
    <li>Clique em <b>Abrir o STF</b>. Na aba do STF, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o STF…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o STF', pri: true, fica: true, fn: () => { recSTJ.janela = window.open(STF_SV_URL, 'lt-stf'); } }]);
};
const milhar = n => Number(n).toLocaleString('pt-BR');
const datasBR = s => String(s || '').replace(/\b(\d{1,2}º?)-(\d{1,2})-(\d{4})\b/g, (x, d, m, a) => `${/º/.test(d) ? d : +d}/${+m}/${a}`);
const ehCitSV = l => /^\[[^\[\]]{5,}\]\.?$/.test(l);
Prec.enunciadoSV = o => String((o && o.enunciado) || '').split(/\n(?:Mapa do Site|Para informações adicionais)/)[0].replace(/\s+/g, ' ').trim();
Prec.corpoSV = function (txt, subtit) {
  const ls = datasBR(txt).split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  let ncit = 0;
  const h = ls.map((l, k) => {
    if (ehCitSV(l)) ncit++;
    const prox = ls[k + 1] || '';
    if (subtit && (k === 0 || ehCitSV(ls[k - 1])) && prox && !ehCitSV(prox) && !ehCitSV(l) && l.length <= 260 && !/[.;:,]$/.test(l) && !/^[(“"\[●]/.test(l)) return '<p><u>' + escP(l) + '</u></p>';
    return '<p>' + escP(l) + '</p>';
  }).join('');
  return { h, ncit };
};
/* coluna de julgados de uma súmula nova: data de publicação e as seções da página do STF, recolhidas */
Prec.blocosSV = function (o) {
  const secs = {};
  Object.entries((o && o.secoes) || {}).forEach(([k, v]) => {
    v = String(v || '').split(/\n(?:Para informações adicionais|Para pesquisar menções|Mapa do Site)/)[0].trim(); if (!v) return;
    let nk = k.replace(/[\u200b\u200c\u200d\ufeff]/g, '').replace(/\s+/g, ' ').trim(); nk = nk.charAt(0).toUpperCase() + nk.slice(1).toLowerCase();
    if (/^observa/i.test(nk)) nk = 'Observações';
    secs[nk] = secs[nk] ? secs[nk] + '\n' + v : v;
  });
  const mm = (secs['Observações'] || '').match(/Data de publicação do enunciado:\s*DJE? de (\d{1,2})º?-(\d{1,2})-(\d{4})/);
  const pub = mm ? `${+mm[1]}/${+mm[2]}/${mm[3]}` : '';
  let html = pub ? `<p>Enunciado publicado no DJE de ${pub}.</p>` : '';
  const ORD = ['precedente', 'tese de repercuss', 'teses de repercuss', 'tese de controle', 'jurisprud', 'observa'];
  const ord = k => { const i = ORD.findIndex(p => k.toLowerCase().startsWith(p)); return i < 0 ? 99 : i; };
  Object.keys(secs).sort((a, b) => ord(a) - ord(b)).forEach(k => {
    let v = secs[k];
    if (k === 'Observações') { v = v.replace(/\n?Data de publicação do enunciado:[^\n]*/, '').trim(); if (!v) return; }
    const jur = /^jurisprud/i.test(k);
    const c = Prec.corpoSV(v, jur);
    let tit = k, h = c.h;
    if (jur && c.ncit) tit = `${k} (${c.ncit} ${c.ncit === 1 ? 'decisão' : 'decisões'})`;
    if (/repercussão geral/i.test(k)) {
      const ts = [...new Set([...v.matchAll(/\bTemas?\s+(?:n[º°.]\s*)?(\d[\d.]*)/g)].map(x => parseInt(x[1].replace(/\./g, ''), 10)).filter(Boolean))].sort((a, b) => a - b);
      if (ts.length) {
        tit = `${k}: ${ts.length === 1 ? 'Tema ' + milhar(ts[0]) : 'Temas ' + ts.slice(0, -1).map(milhar).join(', ') + ' e ' + milhar(ts[ts.length - 1])}`;
        if (APP.leis[RG_DOC]) h += '<p>Na tabela de repercussão geral: ' + ts.map(t => `<a class="vinc" href="#/lei/${RG_DOC}/g${t}">Tema ${milhar(t)}</a>`).join(' · ') + '.</p>';
      }
    }
    html += `<details class="rec"><summary>${escP(tit)}</summary>${h}</details>`;
  });
  return { html, pub };
};
/* assunto de uma súmula nova: o da súmula da tabela com mais palavras em comum */
const PAL_VAZIAS = new Set('para pela pelo pelas pelos como sobre entre ainda desde quando onde cujo cuja seus suas sendo sera serao esta este estes estas essa esse isso nao mais menos todo toda todos todas qualquer artigo inciso lei leis forma caso casos termos'.split(' '));
const palavrasSV = t => new Set(semAc(String(t || '').replace(/<[^>]+>/g, ' ')).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !PAL_VAZIAS.has(w)));
Prec.gruposDe = function (doc) {
  const gs = [], cam = [];
  doc.linhas.forEach(l => { if (l.t === 'h') { while (cam.length && cam[cam.length - 1][0] >= l.n) cam.pop(); cam.push([l.n, l.x]); gs.push(cam.slice()); } });
  return gs;
};
Prec.lugarSV = function (doc, en) {
  const alvo = palavrasSV(en), cam = [];
  let melhor = null, pts = 0;
  doc.linhas.forEach(l => {
    if (l.t === 'h') { while (cam.length && cam[cam.length - 1][0] >= l.n) cam.pop(); cam.push([l.n, l.x]); return; }
    const ws = palavrasSV(l.h), wt = palavrasSV(cam.map(c => c[1]).join(' '));
    let p = 0; alvo.forEach(w => { if (ws.has(w)) p++; if (wt.has(w)) p += 3; });  // palavra do título do assunto vale mais
    if (p > pts) { pts = p; melhor = cam.slice(); }
  });
  return melhor || Prec.gruposDe(doc).pop() || [[3, 'Outras súmulas']];
};
Prec.comparaSV = function (doc, r) {
  const porN = new Map();
  doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(n => { if (!porN.has(n)) porN.set(n, []); porN.get(n).push(l); }); });
  const itens = new Map((r.itens || []).map(o => [o.n, o]));
  const lista = r.lista && r.lista.length ? r.lista : (r.itens || []).map(o => ({ n: o.n, canc: o.canc }));
  const novos = [], mudou = [];
  lista.forEach(x => {
    const o = itens.get(x.n);
    const en = Prec.enunciadoSV(o);
    const pend = !en || /pendente de publica/i.test(en);
    const ls = porN.get(x.n);
    if (!ls) { if (o && !x.canc && !pend) novos.push(Object.assign({}, o, { en })); return; }
    ls.forEach(l => {
      const st = (l.stj && l.stj.sit) || 'vigente';
      if (x.canc) { if (st !== 'cancelada' && !/SÚMULA CANCELADA/.test(l.h)) mudou.push({ l, o: o || x, tipo: 'cancelada' }); return; }
      if (!o) return;
      if (st === 'pendente') { if (!pend) mudou.push({ l, o, en, tipo: 'publicada' }); return; }
      if (st !== 'cancelada' && !pend && !normT(l.h).includes(normT(en))) mudou.push({ l, o, en, tipo: 'revista' });
    });
  });
  novos.sort((a, b) => a.n - b.n);
  return { novos, mudou };
};
Prec.mostraSV = function (docId, res, r, doc) {
  const grupos = Prec.gruposDe(doc);
  const lug = {}; res.novos.forEach(o => { lug[o.n] = JSON.stringify(Prec.lugarSV(doc, o.en)); });
  const opG = sel => grupos.map((g, i) => `<option value="${i}"${JSON.stringify(g) === sel ? ' selected' : ''}>${escP(g.map(x => x[1]).join(' › '))}</option>`).join('');
  const itemN = o => `<div class="stj-it"><label class="lin"><input type="checkbox" data-k="n${o.n}" checked> <b>Súmula ${o.n}</b> — ${escP(o.en.slice(0, 200))}${o.en.length > 200 ? '…' : ''}</label>
    <label class="lin mini">Assunto <select data-g="${o.n}" style="flex:1;max-width:100%">${opG(lug[o.n])}</select></label></div>`;
  const TIPO = { cancelada: 'foi cancelada', publicada: 'foi publicada', revista: 'teve a redação revista' };
  const itemM = m => `<label class="lin stj-it"><input type="checkbox" data-k="m${m.o.n}${escP(m.l.id)}" checked> <b>${escP(m.l.r)}</b> <span class="mini">${TIPO[m.tipo]}</span>${m.en && m.tipo !== 'cancelada' ? ' — ' + escP(m.en.slice(0, 160)) + (m.en.length > 160 ? '…' : '') : ''}</label>`;
  const nada = !res.novos.length && !res.mudou.length;
  const n = (r.lista && r.lista.length) || r.itens.length;
  Dlg.abre('Súmulas vinculantes do STF: resultado', `
    <p>${n} súmula(s) vinculante(s) lidas no STF em ${dataBR(hoje())}.${r.falhas.length ? ` Não consegui ler ${r.falhas.length === 1 ? 'a súmula' : 'as súmulas'} ${r.falhas.join(', ')}; se faltar algo, tente de novo.` : ''}</p>
    ${nada ? '<p>A tabela já está em dia: nenhuma súmula nova e nenhuma mudança.</p>' : ''}
    ${res.novos.length ? `<section><h4>Súmulas que não estão na tabela (${res.novos.length})</h4><div class="stj-lista">${res.novos.map(itemN).join('')}</div></section>` : ''}
    ${res.mudou.length ? `<section><h4>Súmulas da tabela que mudaram (${res.mudou.length})</h4><div class="stj-lista">${res.mudou.map(itemM).join('')}</div></section>` : ''}
    ${nada ? '' : '<p class="mini">As novas entram no assunto escolhido, na ordem numérica, com a data de publicação, o precedente representativo, as teses ligadas, a jurisprudência e as observações do STF na coluna de julgados. Ficam marcadas como “texto alterado”, como nas leis, até você marcar como visto.</p>'}`,
    nada ? [{ t: 'Fechar' }] : [{ t: 'Agora não' }, { t: 'Incorporar as marcadas', pri: true, fn: async () => {
      const escolha = new Set([...document.querySelectorAll('#dlg .stj-it input:checked')].map(x => x.dataset.k));
      const lugares = {}; document.querySelectorAll('#dlg select[data-g]').forEach(sl => { lugares[sl.dataset.g] = grupos[+sl.value]; });
      const feito = await Prec.incorporaSV(docId, res, escolha, lugares);
      aviso(`Tabela atualizada: ${feito.novos.length} súmula(s) nova(s), ${feito.outros.length} com mudança.`, 'ok', 8000);
    } }]);
};
Prec.incorporaSV = async function (docId, res, escolha, lugares) {
  const c = await DB.get('leis', docId); const doc = c.doc;
  const ud = (APP.lei && APP.lei.id === docId && APP.ud) ? APP.ud : await APP.udDe(docId);
  const feito = { novos: [], outros: [] };
  for (const o of res.novos) {
    if (escolha && !escolha.has('n' + o.n)) continue;
    const id = 'v' + o.n; if (doc.linhas.some(l => l.id === id)) continue;
    const b = Prec.blocosSV(o);
    const linha = { t: 'a', id, r: 'Súmula ' + o.n, h: '<p>' + escP(o.en) + '</p>', add: hoje(), stj: { sit: 'vigente' } };
    if (b.pub) linha.rb = b.pub;
    linha.grp = (lugares && lugares[o.n]) || Prec.lugarSV(doc, o.en);
    Prec.poeNoGrupo(doc, linha, linha.grp); Prec.ordena(doc);
    const cel = ud.c[id] = ud.c[id] || {};
    if (b.html) cel.jur = (cel.jur || '') + b.html;
    ud.alt[id] = hoje(); feito.novos.push(linha);
  }
  for (const m of res.mudou) {
    if (escolha && !escolha.has('m' + m.o.n + m.l.id)) continue;
    const l = doc.linhas.find(x => x.id === m.l.id); if (!l) continue;
    const celU = ud.c[l.id];
    if (m.tipo === 'cancelada') {
      l.h = CHIP_CANC_SV + l.h; if (celU && celU.txt != null) celU.txt = CHIP_CANC_SV + celU.txt;
      l.stj = Object.assign({}, l.stj || {}, { sit: 'cancelada' });
    } else if (m.tipo === 'publicada') {
      l.h = '<p>' + escP(m.en) + '</p>'; if (celU && celU.txt != null) delete celU.txt;
      const b = Prec.blocosSV(m.o); if (b.pub) l.rb = b.pub;
      const cel = ud.c[l.id] = ud.c[l.id] || {}; if (b.html && !(cel.jur || '').includes('<details class="rec">')) cel.jur = (cel.jur || '') + b.html;
      l.stj = Object.assign({}, l.stj || {}, { sit: 'vigente' });
    } else if (m.tipo === 'revista') {
      const novo = CHIP_REV_SV + '<p>' + escP(m.en) + '</p><p><u>Redação anterior</u></p>';
      l.h = novo + l.h; if (celU && celU.txt != null) celU.txt = novo + celU.txt;
    }
    l.upd = hoje(); ud.alt[l.id] = hoje(); feito.outros.push(l);
  }
  doc.col = hoje(); doc.stjEm = hoje(); Prec.ordena(doc);
  Prec.fecha(doc, ud, feito.novos);
  await DB.put('leis', docId, Object.assign({}, c, { doc, local: true }));
  const reg = (CFG.custom || []).find(x => x.id === docId); if (reg) reg.n = doc.linhas.filter(l => l.t === 'a').length;
  ud.t = Date.now(); await DB.put('ud', docId, ud); await Prec.indexaEtq(docId, ud, feito.novos); marcaMudanca(); APP.montaLeis();
  if (APP.lei && APP.lei.id === docId) { APP.lei = Object.assign({}, doc, { id: docId }); APP.ud = ud; APP.redesenhaMantendo(); }
  if (window.Vinc) Vinc.reconstroi();
  return feito;
};

/* =====================================================================
   Súmulas do STF (não vinculantes): o favorito lê, na pesquisa de
   jurisprudência do STF, todas as súmulas (enunciado, situação,
   observações, legislação, precedentes e publicação); a tabela recebe as
   que faltarem e marca as canceladas, revogadas, superadas, alteradas e
   as de redação revista.
   ===================================================================== */
const STF_JUR_ORIG = 'https://jurisprudencia.stf.jus.br';
const STF_SUM_URL = STF_JUR_ORIG + '/pages/search?base=sumulas&sinonimo=true&plural=true&page=1&pageSize=10&sort=date&sortBy=desc';
Prec.ehSumSTF = lei => !!(lei && lei.fonte === 'stf-sumulas');
Prec.MARCA_SSTF = {
  superada: ['sb-superado', '⊘ SÚMULA SUPERADA', 'Consta como superada na pesquisa de jurisprudência do STF.'],
  cancelada: ['sb-superado', '⊘ SÚMULA CANCELADA', 'Consta como cancelada na pesquisa de jurisprudência do STF.'],
  revogada: ['sb-superado', '⊘ SÚMULA REVOGADA', 'Consta como revogada na pesquisa de jurisprudência do STF.'],
  alterada: ['sb-atencao', '⚠\ufe0e SÚMULA ALTERADA', 'Consta como alterada na pesquisa de jurisprudência do STF.']
};
const CHIP_REV_SSTF = '<p><span class="sb sb-atencao">⚠\ufe0e REDAÇÃO REVISTA</span> Redação atual na pesquisa de jurisprudência do STF:</p>';
Prec.codigoMarcadorSSTF = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber-sstf', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:380px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    if (location.origin !== 'https://jurisprudencia.stf.jus.br') { fala('abra a pesquisa de jurisprudência do STF (jurisprudencia.stf.jus.br) e clique de novo.'); return; }
    fala('aguardando o Leis em Tabelas…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false, iv = setInterval(function () { envia({ lt: 'sstf-pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o Leis em Tabelas não respondeu. Abra a tabela de súmulas do STF e use “Conferir no STF”.'); }, 30000);
    var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var corpo = { query: { bool: { filter: [{ query_string: { fields: ['titulo.plural'], default_operator: 'and', query: 'NOT vinculante', type: 'cross_fields', analyzer: 'legal_search_analyzer', quote_analyzer: 'legal_index_analyzer' } }] } },
      _source: ['sumula_numero', 'situacao_sumula', 'sumula_texto', 'julgamento_data', 'publicacao_data', 'orgao_julgador', 'documental_legislacao_citada_texto', 'documental_observacao_texto', 'documental_publicacao_lista_texto', 'processo_precedente_texto', 'ramo_direito'],
      size: 100, from: 0, post_filter: { bool: { must: [{ term: { base: 'sumulas' } }] } }, sort: [{ julgamento_data: 'desc' }, { tiebreaker_sort: { order: 'desc', missing: '_last' } }], track_total_hits: true };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'sstf-ir' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
      try {
        var n = 0, total = null;
        for (var de = 0; total === null || de < total; de += 100) {
          corpo.from = de; var ok = false, R = null;
          for (var k = 0; k < 3 && !ok; k++) {
            try {
              var r = await fetch('/api/search/search', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json, text/plain, */*' }, body: JSON.stringify(corpo) });
              if (!r.ok) throw new Error('HTTP ' + r.status);
              R = await r.json(); ok = true;
            } catch (er) { if (k === 2) throw er; await espera(2000); }
          }
          var hs = (R.result && R.result.hits && R.result.hits.hits) || [];
          total = (R.result.hits.total && R.result.hits.total.value) || 0;
          var itens = hs.map(function (h) { var s = h._source || {}; return { n: s.sumula_numero, situacao: s.situacao_sumula, texto: s.sumula_texto, aprovacao: s.julgamento_data, publicacao: s.publicacao_data, orgao: s.orgao_julgador, legislacao: s.documental_legislacao_citada_texto, observacao: s.documental_observacao_texto, publicacoes: s.documental_publicacao_lista_texto, precedentes: s.processo_precedente_texto, ramo: s.ramo_direito }; }).filter(function (o) { return o.n; });
          n += itens.length; envia({ lt: 'sstf-itens', itens: itens });
          envia({ lt: 'sstf-prog', n: n, total: total }); fala('lendo as súmulas: ' + n + ' de ' + total + '…');
          if (!hs.length) break;
          await espera(400);
        }
        if (!n) throw new Error('a lista de súmulas veio vazia');
        envia({ lt: 'sstf-fim', n: n }); fala('pronto: ' + n + ' súmulas lidas. Volte para a aba do Leis em Tabelas.');
      } catch (er) { envia({ lt: 'sstf-erro', erro: String(er) }); fala('não consegui ler a pesquisa do STF (' + er + '). Tente de novo.'); }
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__APP__', appUrl).replace('__ORIG__', orig) + ')()';
};
Prec.abreSSTF = function (docId, doc) {
  recSTJ = { docId, itens: [], enviada: false, trib: 'SSTF' };
  const n = doc.linhas.filter(l => l.t === 'a').length;
  Dlg.abre('Súmulas do STF: conferir', `
    <p>Vou ler, na pesquisa de jurisprudência do STF, todas as súmulas (não vinculantes) e comparar com esta tabela (${n} súmulas): súmulas que ainda não estão nela, súmulas que passaram a constar como canceladas, revogadas, superadas ou alteradas e enunciados com a redação revista. Nada muda antes de você escolher. Leva menos de 1 minuto.</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai da própria pesquisa do STF, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcadorSSTF())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Súmulas do STF → Leis em Tabelas</a></li>
    <li>Clique em <b>Abrir o STF</b> e espere a pesquisa carregar. Na aba do STF, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o STF…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o STF', pri: true, fica: true, fn: () => { recSTJ.janela = window.open(STF_SUM_URL, 'lt-stf'); } }]);
};
/* textos oficiais: enunciado sem a marca final, situação, observações, legislação, precedentes */
const linhaSSTF = s => String(s || '').replace(/\s+/g, ' ').trim();
const dataIsoBR = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${+m[3]}/${+m[2]}/${m[1]}` : ''; };
const datasBR2 = s => String(s || '').replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (x, d, m, a) => `${+d}/${+m}/${a}`);
Prec.parasObsSSTF = function (s) {
  const ps = [];
  String(s || '').split(/\r?\n/).forEach(ln => {
    if (!ln.trim()) return;
    if (/^\s*[-•]\s+/.test(ln) || !ps.length) ps.push(ln.replace(/^\s*[-•]\s+/, '')); else ps[ps.length - 1] += ' ' + ln;
  });
  return ps.map(p => datasBR2(linhaSSTF(p))).filter(Boolean);
};
Prec.situacaoSSTF = function (o) {
  let t = linhaSSTF(o && o.texto), marca = null;
  const m = t.match(/\s*\((Superada|Cancelada|Revogada|Alterada)\)\s*$/i);
  if (m) { marca = m[1].toLowerCase(); t = t.slice(0, m.index).trim(); }
  const s = String((o && o.situacao) || 'Aprovada');
  if (s !== 'Aprovada' && !marca) marca = s.toLowerCase();
  if (marca === 'cancelada' && /\brevogad/i.test((o && o.observacao) || '')) marca = 'revogada';
  if (marca && !Prec.MARCA_SSTF[marca]) marca = 'cancelada';
  return { en: t, sit: marca || 'vigente' };
};
Prec.chipSSTF = function (sit, o) {
  const M = Prec.MARCA_SSTF[sit]; if (!M) return '';
  const obs = Prec.parasObsSSTF(o && o.observacao).find(p => /cancelad|revogad|superad|alterad/i.test(p));
  return `<p><span class="sb ${M[0]}">${M[1]}</span> ${escP(M[2])}${obs ? ' ' + escP(obs) : ''}</p>`;
};
Prec.blocosSSTF = function (o) {
  let html = '';
  const ap = dataIsoBR(o.aprovacao), org = linhaSSTF(o.orgao);
  let topo = ap ? 'Aprovada em ' + ap + (org ? ` (${org})` : '') : '';
  if (o.publicacao) topo += (topo ? '; enunciado publicado' : 'Enunciado publicado') + ' no DJ de ' + dataIsoBR(o.publicacao);
  if (topo) html += `<p>${escP(topo)}.</p>`;
  const obs = Prec.parasObsSSTF(o.observacao);
  if (obs.length) html += '<details class="rec"><summary>Observações do STF</summary>' + obs.map(p => `<p>${escP(p)}</p>`).join('') + '</details>';
  const leg = [];
  String(o.legislacao || '').split(/\r?\n/).forEach(x => { x = linhaSSTF(x); if (!x) return; if (leg.length && !/\.["”]?$/.test(leg[leg.length - 1])) leg[leg.length - 1] += ' ' + x; else leg.push(x); });
  if (leg.length) html += '<details class="rec"><summary>Legislação citada</summary>' + leg.map(p => `<p>${escP(datasBR2(p))}</p>`).join('') + '</details>';
  const pr = [];
  String(o.precedentes || '').split(/\r?\n/).forEach(ln => {
    if (!ln.trim()) return;
    const m = ln.match(/^\s*(Publica[çc](?:[ãa]o|[õo]es)|Republica[çc][ãa]o)\s*:\s*(.*)$/i);
    if (m && pr.length) { const p = linhaSSTF(m[2]); if (p) pr[pr.length - 1][1].push((/^republica/i.test(m[1]) ? 'republicação: ' : '') + p); }
    else if (/^\s/.test(ln) && pr.length) pr[pr.length - 1][1].push(linhaSSTF(ln));
    else pr.push([linhaSSTF(ln), []]);
  });
  if (pr.length) html += `<details class="rec"><summary>Precedentes (${pr.length} ${pr.length === 1 ? 'julgado' : 'julgados'})</summary>` + pr.map(([p, pubs]) => `<p>${escP(p)}${pubs.length ? ' — ' + escP(datasBR2(pubs.join('; '))) : ''}</p>`).join('') + '</details>';
  if (o.publicacoes) html += `<details class="rec"><summary>Publicação do enunciado</summary><p>${escP(datasBR2(linhaSSTF(o.publicacoes)))}</p></details>`;
  return { html, ap };
};
Prec.compSSTF = function (doc, r) {
  const porN = new Map();
  doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(n => { if (!porN.has(n)) porN.set(n, []); porN.get(n).push(l); }); });
  const vistos = new Map(); (r.itens || []).forEach(o => { if (o && o.n) vistos.set(+o.n, o); });
  const novos = [], mudou = [];
  [...vistos.values()].sort((a, b) => a.n - b.n).forEach(o => {
    const { en, sit } = Prec.situacaoSSTF(o);
    const ls = porN.get(+o.n);
    if (!ls) { if (sit === 'vigente' && en) novos.push(Object.assign({}, o, { en })); return; }
    ls.forEach(l => {
      const st = (l.stj && l.stj.sit) || 'vigente';
      if (sit !== 'vigente') { if (st !== sit && !l.h.includes(Prec.MARCA_SSTF[sit][1])) mudou.push({ l, o, en, sit, tipo: 'situacao' }); return; }
      if (st === 'vigente' && en && !normT(l.h).includes(normT(en))) mudou.push({ l, o, en, sit, tipo: 'revista' });
    });
  });
  return { novos, mudou, n: vistos.size };
};
Prec.mostraSSTF = function (docId, res, r, doc) {
  const grupos = Prec.gruposDe(doc);
  const lug = {}; res.novos.forEach(o => { lug[o.n] = JSON.stringify(Prec.lugarSV(doc, o.en)); });
  const opG = sel => grupos.map((g, i) => `<option value="${i}"${JSON.stringify(g) === sel ? ' selected' : ''}>${escP(g.map(x => x[1]).join(' › '))}</option>`).join('');
  const itemN = o => `<div class="stj-it"><label class="lin"><input type="checkbox" data-k="n${o.n}" checked> <b>Súmula ${o.n}</b> — ${escP(o.en.slice(0, 200))}${o.en.length > 200 ? '…' : ''}</label>
    <label class="lin mini">Assunto <select data-g="${o.n}" style="flex:1;max-width:100%">${opG(lug[o.n])}</select></label></div>`;
  const desc = m => m.tipo === 'revista' ? 'teve a redação revista' : 'passou a constar como ' + m.sit;
  const itemM = m => `<label class="lin stj-it"><input type="checkbox" data-k="m${m.o.n}${escP(m.l.id)}" checked> <b>${escP(m.l.r)}</b> <span class="mini">${desc(m)}</span>${m.tipo === 'revista' ? ' — ' + escP(m.en.slice(0, 160)) + (m.en.length > 160 ? '…' : '') : ''}</label>`;
  const nada = !res.novos.length && !res.mudou.length;
  Dlg.abre('Súmulas do STF: resultado', `
    <p>${res.n} súmula(s) lidas na pesquisa do STF em ${dataBR(hoje())}.</p>
    ${nada ? '<p>A tabela já está em dia: nenhuma súmula nova e nenhuma mudança.</p>' : ''}
    ${res.novos.length ? `<section><h4>Súmulas que não estão na tabela (${res.novos.length})</h4><div class="stj-lista">${res.novos.map(itemN).join('')}</div></section>` : ''}
    ${res.mudou.length ? `<section><h4>Súmulas da tabela que mudaram (${res.mudou.length})</h4><div class="stj-lista">${res.mudou.map(itemM).join('')}</div></section>` : ''}
    ${nada ? '' : '<p class="mini">As novas entram no assunto escolhido, na ordem numérica, com a data de aprovação, as observações, a legislação citada, os precedentes e a publicação na coluna de julgados. Ficam marcadas como “texto alterado”, como nas leis, até você marcar como visto.</p>'}`,
    nada ? [{ t: 'Fechar' }] : [{ t: 'Agora não' }, { t: 'Incorporar as marcadas', pri: true, fn: async () => {
      const escolha = new Set([...document.querySelectorAll('#dlg .stj-it input:checked')].map(x => x.dataset.k));
      const lugares = {}; document.querySelectorAll('#dlg select[data-g]').forEach(sl => { lugares[sl.dataset.g] = grupos[+sl.value]; });
      const feito = await Prec.incorporaSSTF(docId, res, escolha, lugares);
      aviso(`Tabela atualizada: ${feito.novos.length} súmula(s) nova(s), ${feito.outros.length} com mudança.`, 'ok', 8000);
    } }]);
};
Prec.incorporaSSTF = async function (docId, res, escolha, lugares) {
  const c = await DB.get('leis', docId); const doc = c.doc;
  const ud = (APP.lei && APP.lei.id === docId && APP.ud) ? APP.ud : await APP.udDe(docId);
  const feito = { novos: [], outros: [] };
  for (const o of res.novos) {
    if (escolha && !escolha.has('n' + o.n)) continue;
    const id = 's' + o.n; if (doc.linhas.some(l => l.id === id)) continue;
    const b = Prec.blocosSSTF(o);
    const linha = { t: 'a', id, r: 'Súmula ' + o.n, h: '<p>' + escP(o.en) + '</p>', add: hoje(), stj: { sit: 'vigente' } };
    if (b.ap) linha.rb = b.ap;
    linha.grp = (lugares && lugares[o.n]) || Prec.lugarSV(doc, o.en);
    Prec.poeNoGrupo(doc, linha, linha.grp); Prec.ordena(doc);
    const cel = ud.c[id] = ud.c[id] || {};
    if (b.html) cel.jur = (cel.jur || '') + b.html;
    ud.alt[id] = hoje(); feito.novos.push(linha);
  }
  for (const m of res.mudou) {
    if (escolha && !escolha.has('m' + m.o.n + m.l.id)) continue;
    const l = doc.linhas.find(x => x.id === m.l.id); if (!l) continue;
    const celU = ud.c[l.id];
    const novo = m.tipo === 'revista' ? CHIP_REV_SSTF + '<p>' + escP(m.en) + '</p><p><u>Redação anterior</u></p>' : Prec.chipSSTF(m.sit, m.o);
    l.h = novo + l.h; if (celU && celU.txt != null) celU.txt = novo + celU.txt;
    if (m.tipo === 'situacao') l.stj = Object.assign({}, l.stj || {}, { sit: m.sit });
    l.upd = hoje(); ud.alt[l.id] = hoje(); feito.outros.push(l);
  }
  doc.col = hoje(); doc.stjEm = hoje(); Prec.ordena(doc);
  Prec.fecha(doc, ud, feito.novos);
  await DB.put('leis', docId, Object.assign({}, c, { doc, local: true }));
  const reg = (CFG.custom || []).find(x => x.id === docId); if (reg) reg.n = doc.linhas.filter(l => l.t === 'a').length;
  ud.t = Date.now(); await DB.put('ud', docId, ud); await Prec.indexaEtq(docId, ud, feito.novos); marcaMudanca(); APP.montaLeis();
  if (APP.lei && APP.lei.id === docId) { APP.lei = Object.assign({}, doc, { id: docId }); APP.ud = ud; APP.redesenhaMantendo(); }
  if (window.Vinc) Vinc.reconstroi();
  return feito;
};
window.addEventListener('message', async e => {
  if (e.origin !== STF_JUR_ORIG || !e.data || !/^sstf-/.test(e.data.lt || '')) return;
  const m = e.data;
  if (!recSTJ || recSTJ.trib !== 'SSTF') return;
  if (m.lt === 'sstf-pronto') { if (recSTJ.enviada) return; recSTJ.enviada = true; e.source.postMessage({ lt: 'sstf-ir' }, STF_JUR_ORIG); stjSt('STF conectado. Lendo as súmulas…'); return; }
  if (m.lt === 'sstf-itens' && Array.isArray(m.itens)) { recSTJ.itens.push(...m.itens); return; }
  if (m.lt === 'sstf-prog') { stjSt(`Lendo no STF: ${m.n} de ${m.total} súmulas…`); return; }
  if (m.lt === 'sstf-erro') { stjSt('Não deu para ler a pesquisa do STF: ' + m.erro + '. Tente de novo.'); recSTJ.enviada = false; return; }
  if (m.lt === 'sstf-fim') {
    const r = recSTJ; recSTJ = null;
    const doc = await APP.docDe(r.docId);
    Prec.mostraSSTF(r.docId, Prec.compSSTF(doc, r), r, doc);
  }
});

/* =====================================================================
   Súmulas do STJ: o favorito lê, na base de Súmulas Anotadas do STJ,
   a lista de súmulas (ramo, enunciado, datas e nota de cancelamento) e o
   detalhe das que ainda não estão na tabela; a tabela recebe as novas e
   marca as canceladas e as de redação revista.
   ===================================================================== */
const SCON_ORIG = 'https://scon.stj.jus.br';
const SCON_SUM_URL = SCON_ORIG + '/SCON/sumstj/';
Prec.ehSumSTJ = lei => !!(lei && lei.fonte === 'stj-sumulas');
Prec.ACR_STJ = ['ICMS', 'IPI', 'IPTU', 'IPVA', 'ISS', 'IOF', 'DPVAT', 'STJ', 'STF', 'INCRA', 'SESC', 'SENAC', 'PIS', 'PASEP', 'FGTS', 'REFIS', 'CDC', 'ECA', 'INSS', 'SFH'];
Prec.NOMES_STJ = ['Justiça Federal', 'Justiça Estadual', 'Justiça do Trabalho', 'Justiça Trabalhista', 'Justiça Militar', 'Justiça Eleitoral', 'Fazenda Pública', 'Fazenda Nacional', 'Ministério Público', 'Defensoria Pública', 'Tribunal do Júri', 'Sistema Financeiro da Habitação', 'Sistema Financeiro Nacional', 'Fundo de Garantia por Tempo de Serviço', 'Marinha Mercante', 'Superior Tribunal de Justiça', 'Supremo Tribunal Federal', 'União', 'Lei de Drogas', 'Lei Maria da Penha', 'Lei de Execução Penal', 'Lei de Falências', 'Estatuto da Criança e do Adolescente', 'Código de Defesa do Consumidor', 'Código de Trânsito Brasileiro', 'Código Tributário Nacional', 'Código de Processo Civil', 'Código de Processo Penal', 'Código Civil', 'Código Penal'];
/* "DIREITO PROCESSUAL CIVIL" -> "Direito processual civil"; siglas e nomes próprios ficam como devem (o pacote usa a mesma regra) */
Prec.fraseSTJ = function (s) {
  let t = linhaSSTF(s).toLowerCase();
  t = t.replace(/[a-zà-úç0-9]+/g, w => Prec.ACR_STJ.includes(w.toUpperCase()) ? w.toUpperCase() : w);
  Prec.NOMES_STJ.forEach(n => { t = t.replace(new RegExp('(?<![a-zà-úç])' + n.toLowerCase() + '(?![a-zà-úç])', 'g'), n); });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
Prec.ramoSTJ = function (ramo) {
  const r = linhaSSTF(ramo); if (!r) return [];
  const i = r.indexOf(' - ');
  const mat = Prec.fraseSTJ(i < 0 ? r : r.slice(0, i)), ass = i < 0 ? '' : Prec.fraseSTJ(r.slice(i + 3));
  return ass ? [[3, mat], [4, ass]] : [[3, mat]];
};
/* verbete da lista: enunciado, órgão, datas e a nota que vem depois (cancelamento etc.) */
Prec.verbeteSTJ = function (v) {
  const t = linhaSSTF(v);
  const m = t.match(/\((?:S[ÚU]MULA\s+(?:N\.\s*)?\d+,\s*)?([A-ZÁÉÍÓÚÂÊÔÃÕÇ ]+),\s*([^()]*(?:julgad|DJ)[^()]*)\)/);
  if (!m) return { en: t, org: '', jul: '', dj: '', djd: '', nota: '' };
  const j = m[2].match(/julgad[oa]\s+em\s*([\d/]+)/i), d = m[2].match(/\b(DJEN|DJe|DJU|DJ)\s*(?:de\s*)?([\d/]+)/);
  return { en: t.slice(0, m.index).trim(), org: m[1].trim(), jul: j ? j[1] : '', dj: d ? d[1] : '', djd: d ? d[2] : '', nota: t.slice(m.index + m[0].length).trim() };
};
Prec.canceladaSTJ = v => /CANCELAMENTO|CANCELOU|S[ÚU]MULA CANCELADA|foi cancelada|REVOGA[ÇC][ÃA]O|S[ÚU]MULA REVOGADA/i.test(Prec.verbeteSTJ(v).nota || '');
Prec.codigoMarcadorSSTJ = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber-sstj', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:380px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    if (location.origin !== 'https://scon.stj.jus.br') { fala('abra a página de súmulas do STJ (scon.stj.jus.br/SCON/sumstj) e clique de novo.'); return; }
    fala('aguardando o Leis em Tabelas…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false, iv = setInterval(function () { envia({ lt: 'sstj-pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o Leis em Tabelas não respondeu. Abra a tabela de súmulas do STJ e use “Súmulas novas do STJ”.'); }, 30000);
    var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var le = async function (u) {
      for (var k = 0; k < 3; k++) {
        try { var r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); return new TextDecoder('iso-8859-1').decode(await r.arrayBuffer()); }
        catch (er) { if (k === 2) throw er; await espera(2000); }
      }
    };
    var detalhe = function (h) {
      var d = new DOMParser().parseFromString(h, 'text/html'), o = { tit: ((d.querySelector('.modal-title') || {}).textContent || '').replace(/\s+/g, ' ').trim(), sec: {} };
      d.querySelectorAll('.paragrafoBRS').forEach(function (p) {
        var t = ((p.querySelector('.docTitulo') || {}).textContent || '').replace(/\s+/g, ' ').trim(), x = p.querySelector('.docTexto');
        if (!t || !x) return;
        var c = x.cloneNode(true);
        c.querySelectorAll('br').forEach(function (b) { b.replaceWith('\n'); });
        c.querySelectorAll('p,div,li').forEach(function (b) { b.append('\n'); });
        o.sec[t] = (o.sec[t] ? o.sec[t] + '\n§\n' : '') + c.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/ *\n */g, '\n').trim();
      });
      return o;
    };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'sstj-ir' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
      var tem = {}; (e.data.tem || []).forEach(function (n) { tem[n] = 1; });
      try {
        fala('lendo a lista de súmulas…');
        var d = new DOMParser().parseFromString(await le('/SCON/sumstj/toc.jsp?tipo=sumula+ou+su&l=1000&i=1'), 'text/html');
        var itens = Array.prototype.map.call(d.querySelectorAll('.gridSumula'), function (x) {
          var n = +((x.querySelector('.numeroSumula') || {}).textContent || 0);
          var v = x.querySelector('.blocoVerbete'), c = v ? v.cloneNode(true) : null, rs = c && c.querySelector('.ramoSumula');
          var ramo = rs ? rs.textContent.replace(/\s+/g, ' ').trim() : ''; if (rs) rs.remove();
          var oc = x.querySelector('[onclick*="loadDetalheModal"]'), u = oc ? ((oc.getAttribute('onclick') || '').match(/'(\/SCON\/sumstj\/doc\.jsp[^']+)'/) || [])[1] : '';
          return { n: n, ramo: ramo, verbete: c ? c.textContent.replace(/\s+/g, ' ').trim() : '', u: (u || '').replace(/&amp;/g, '&') };
        }).filter(function (o) { return o.n; });
        if (!itens.length) throw new Error('a lista de súmulas veio vazia');
        var novas = itens.filter(function (o) { return !tem[o.n] && o.u; });
        for (var i = 0; i < novas.length; i++) {
          fala('lendo a súmula ' + novas[i].n + ' (' + (i + 1) + ' de ' + novas.length + ')…');
          var o = detalhe(await le(novas[i].u));
          var m = o.tit.match(/S[úu]mula\s+(\d+)/i);
          if (m && +m[1] === novas[i].n) novas[i].sec = o.sec;
          envia({ lt: 'sstj-prog', n: i + 1, total: novas.length });
          await espera(300);
        }
        envia({ lt: 'sstj-itens', itens: itens.map(function (o) { return { n: o.n, ramo: o.ramo, verbete: o.verbete, sec: o.sec || null }; }) });
        envia({ lt: 'sstj-fim', n: itens.length }); fala('pronto: ' + itens.length + ' súmulas lidas. Volte para a aba do Leis em Tabelas.');
      } catch (er) { envia({ lt: 'sstj-erro', erro: String(er) }); fala('não consegui ler as súmulas do STJ (' + er + '). Tente de novo.'); }
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__APP__', appUrl).replace('__ORIG__', orig) + ')()';
};
Prec.abreSSTJ = function (docId, doc) {
  recSTJ = { docId, itens: [], enviada: false, trib: 'SSTJ' };
  const n = doc.linhas.filter(l => l.t === 'a').length;
  Dlg.abre('Súmulas do STJ: conferir', `
    <p>Vou ler, na base de Súmulas Anotadas do STJ, a lista de todas as súmulas e comparar com esta tabela (${n} súmulas): súmulas novas (com o detalhe de cada uma), súmulas canceladas e enunciados com a redação revista. Nada muda antes de você escolher. Leva menos de 1 minuto.</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai da própria página de súmulas do STJ, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcadorSSTJ())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Súmulas do STJ → Leis em Tabelas</a></li>
    <li>Clique em <b>Abrir o STJ</b> e espere a página carregar (se aparecer a verificação automática do STJ, aguarde). Na aba do STJ, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui. Se a verificação do STJ tiver aparecido, ela desfaz a ligação entre as abas: o resultado abre numa nova aba do Leis em Tabelas.</li></ol>
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o STJ…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o STJ', pri: true, fica: true, fn: () => { recSTJ.janela = window.open(SCON_SUM_URL, 'lt-stj-sum'); } }]);
};
/* legislação estruturada do STJ ("LEG:FED LEI:009784 ANO:1999 / ART:00050 INC:00002 PAR:00001") em texto */
Prec.romano = function (n) { let r = ''; [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, x]) => { while (n >= v) { r += x; n -= v; } }); return r; };
Prec.orgSTJ = o => linhaSSTF(o).split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
Prec.legSTJ = function (s) {
  const out = []; let cur = null;
  const num = x => String(+x || x);
  String(s || '').split(/\n/).forEach(ln => {
    ln = ln.trim(); if (!ln || ln === '§') return;
    let m = ln.match(/^LEG:(\w+)\s+([A-Z]+):([\d*]+)(?:\s+ANO:(\d{4}))?/);
    if (m) {
      const tipo = { LEI: 'Lei', LCP: 'Lei Complementar', DEL: 'Decreto-Lei', DEC: 'Decreto', CFB: 'Constituição Federal', EMC: 'Emenda Constitucional', SUM: 'Súmula', MPR: 'Medida Provisória', RES: 'Resolução', RGI: 'Regimento Interno', PRT: 'Portaria' }[m[2]] || m[2];
      const n = /^\*+$/.test(m[3]) ? '' : (m[2] === 'SUM' ? String(+m[3]) : (+m[3]).toLocaleString('pt-BR'));
      cur = { nome: m[2] === 'CFB' ? 'Constituição Federal' + (m[4] ? ' de ' + m[4] : '') : tipo + (n ? ' ' + n : '') + (m[4] ? '/' + m[4] : ''), arts: [], sigla: '' };
      const ja = out.find(g => g.nome === cur.nome); if (ja) { cur = ja; return; }
      out.push(cur); return;
    }
    m = ln.match(/^\*+\s+(\S+)\s+(.+)$/); if (m && cur) { if (!cur.sigla) cur.sigla = Prec.fraseSTJ(m[2].trim()); return; }
    if (/^(ART|PAR|INC|LET|ALI)/.test(ln) && cur) {
      const p = {}; ln.replace(/(ART|PAR|INC|LET|ALI|CAP):(\S+)/g, (x, k, v) => { p[k] = v; });
      let t = p.ART ? 'art. ' + num(p.ART).replace(/^0+/, '') : '';
      if (p.PAR) t += /UNICO|ÚNICO/i.test(p.PAR) ? ', parágrafo único' : ', § ' + num(p.PAR) + 'º';
      if (p.INC) t += ', inciso ' + Prec.romano(+String(p.INC).replace(/\D/g, '') || 0);
      if (p.LET || p.ALI) t += ', alínea ' + String(p.LET || p.ALI).toLowerCase().replace(/^0+/, '');
      if (t) cur.arts.push(t);
    }
  });
  return out.map(g => (g.sigla && !/^constitui/i.test(g.sigla) ? `${g.nome} (${g.sigla})` : g.nome) + (g.arts.length ? ': ' + g.arts.join('; ') : '') + '.');
};
Prec.blocosSSTJ = function (o) {
  const v = Prec.verbeteSTJ(o.verbete);
  let html = '';
  if (v.org) html += `<p>${escP('Aprovada pela ' + Prec.orgSTJ(v.org) + (v.jul ? ' em ' + datasBR2(v.jul) : '') + (v.dj ? '; ' + v.dj + ' de ' + datasBR2(v.djd) : ''))}.</p>`;
  const sec = o.sec || {};
  if (v.nota.length > 3) html += `<details class="rec"><summary>Observações do STJ</summary><p>${escP(datasBR2(v.nota))}</p></details>`;
  const leg = Prec.legSTJ(sec['Referência Legislativa']);
  if (leg.length) html += '<details class="rec"><summary>Legislação citada</summary>' + leg.map(p => `<p>${escP(p)}</p>`).join('') + '</details>';
  const exc = String(sec['Excerto dos Precedentes Originários'] || '').split(/\n\s*\n|\n§\n/).map(x => linhaSSTF(x.replace(/Inteiro Teor do Acórdão|Consulta Processual/g, ' ')).replace(/\[\s*\.\s*\.\s*\.\s*\]/g, '[...]')).filter(Boolean);
  if (exc.length) html += '<details class="rec"><summary>Excerto dos precedentes originários</summary>' + exc.map(p => `<p>${escP(datasBR2(p))}</p>`).join('') + '</details>';
  const pr = Prec.precSTJ(sec['Precedentes']);
  if (pr.length) html += `<details class="rec"><summary>Precedentes (${pr.length} ${pr.length === 1 ? 'julgado' : 'julgados'})</summary>` + pr.map(p => `<p>${escP(p)}</p>`).join('') + '</details>';
  return { html, ap: datasBR2(v.jul || v.djd || '') };
};
Prec.precSTJ = function (s) {
  const t = String(s || '').replace(/\s+/g, ' ');
  const re = /([A-Z][A-Za-z]{0,8}(?:\s(?:no|nos|na)\s[A-Z][A-Za-z]{0,8})*(?:\s(?:AgRg|AgInt|EDcl|EREsp|QO))*)\s(\d[\d.]*)\s([A-Z]{2})\s[\d/.-]+\s+Decis[ãa]o:\s*([\d/]+)\s+(DJEN|DJe|DJU|DJ)\s+DATA:\s*([\d/]+)(?:\s+(?:PG|P[ÁA]G\.?):?\s*\S+)?/g;
  const out = []; let m;
  while ((m = re.exec(t))) out.push(`${m[1]} ${m[2]}/${m[3]}, julgado em ${datasBR2(m[4])}, ${m[5]} de ${datasBR2(m[6])}`);
  return out;
};
Prec.compSSTJ = function (doc, r) {
  const porN = new Map();
  doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(n => { if (!porN.has(n)) porN.set(n, []); porN.get(n).push(l); }); });
  const vistos = new Map(); (r.itens || []).forEach(o => { if (o && o.n) vistos.set(+o.n, o); });
  const novos = [], mudou = [];
  [...vistos.values()].sort((a, b) => a.n - b.n).forEach(o => {
    const v = Prec.verbeteSTJ(o.verbete), canc = Prec.canceladaSTJ(o.verbete);
    const ls = porN.get(+o.n);
    if (!ls) { if (!canc && v.en) novos.push(Object.assign({}, o, { en: v.en })); return; }
    ls.forEach(l => {
      const st = (l.stj && l.stj.sit) || 'vigente';
      if (canc) { if (!['cancelada', 'revogada'].includes(st) && !/SÚMULA (CANCELADA|REVOGADA)/.test(l.h)) mudou.push({ l, o, en: v.en, tipo: 'cancelada', nota: v.nota }); return; }
      if (st === 'vigente' && v.en && !normT(l.h).includes(normT(v.en))) mudou.push({ l, o, en: v.en, tipo: 'revista' });
    });
  });
  return { novos, mudou, n: vistos.size };
};
Prec.mostraSSTJ = function (docId, res, r, doc) {
  const grupos = Prec.gruposDe(doc);
  const chave = g => JSON.stringify(g.map(x => [x[0], semAc(x[1])]));
  const opG = o => {
    const ramo = Prec.ramoSTJ(o.ramo), achou = grupos.findIndex(g => chave(g) === chave(ramo));
    const sug = achou >= 0 ? achou : -1, lug = JSON.stringify(Prec.lugarSV(doc, o.en));
    let h = (achou < 0 && ramo.length) ? `<option value="r" selected>${escP(ramo.map(x => x[1]).join(' › '))} (novo assunto, como no STJ)</option>` : '';
    h += grupos.map((g, i) => `<option value="${i}"${(sug === i || (sug < 0 && !ramo.length && JSON.stringify(g) === lug)) ? ' selected' : ''}>${escP(g.map(x => x[1]).join(' › '))}</option>`).join('');
    return h;
  };
  const itemN = o => `<div class="stj-it"><label class="lin"><input type="checkbox" data-k="n${o.n}" checked> <b>Súmula ${o.n}</b> — ${escP(o.en.slice(0, 200))}${o.en.length > 200 ? '…' : ''}</label>
    <label class="lin mini">Assunto <select data-g="${o.n}" style="flex:1;max-width:100%">${opG(o)}</select></label></div>`;
  const desc = m => m.tipo === 'revista' ? 'teve a redação revista' : 'foi cancelada';
  const itemM = m => `<label class="lin stj-it"><input type="checkbox" data-k="m${m.o.n}${escP(m.l.id)}" checked> <b>${escP(m.l.r)}</b> <span class="mini">${desc(m)}</span>${m.tipo === 'revista' ? ' — ' + escP(m.en.slice(0, 160)) + (m.en.length > 160 ? '…' : '') : ''}</label>`;
  const nada = !res.novos.length && !res.mudou.length;
  Dlg.abre('Súmulas do STJ: resultado', `
    <p>${res.n} súmula(s) lidas no STJ em ${dataBR(hoje())}.</p>
    ${nada ? '<p>A tabela já está em dia: nenhuma súmula nova e nenhuma mudança.</p>' : ''}
    ${res.novos.length ? `<section><h4>Súmulas novas (${res.novos.length})</h4><div class="stj-lista">${res.novos.map(itemN).join('')}</div></section>` : ''}
    ${res.mudou.length ? `<section><h4>Súmulas da tabela que mudaram (${res.mudou.length})</h4><div class="stj-lista">${res.mudou.map(itemM).join('')}</div></section>` : ''}
    ${nada ? '' : '<p class="mini">As novas entram no assunto escolhido, na ordem numérica, com a data de aprovação, a legislação citada, o excerto dos precedentes originários e os precedentes na coluna de julgados. Ficam marcadas como “texto alterado”, como nas leis, até você marcar como visto.</p>'}`,
    nada ? [{ t: 'Fechar' }] : [{ t: 'Agora não' }, { t: 'Incorporar as marcadas', pri: true, fn: async () => {
      const escolha = new Set([...document.querySelectorAll('#dlg .stj-it input:checked')].map(x => x.dataset.k));
      const lugares = {};
      document.querySelectorAll('#dlg select[data-g]').forEach(sl => { const o = res.novos.find(x => String(x.n) === sl.dataset.g); lugares[sl.dataset.g] = sl.value === 'r' ? Prec.ramoSTJ(o && o.ramo) : grupos[+sl.value]; });
      const feito = await Prec.incorporaSSTJ(docId, res, escolha, lugares);
      aviso(`Tabela atualizada: ${feito.novos.length} súmula(s) nova(s), ${feito.outros.length} com mudança.`, 'ok', 8000);
    } }]);
};
Prec.incorporaSSTJ = async function (docId, res, escolha, lugares) {
  const c = await DB.get('leis', docId); const doc = c.doc;
  const ud = (APP.lei && APP.lei.id === docId && APP.ud) ? APP.ud : await APP.udDe(docId);
  const feito = { novos: [], outros: [] };
  for (const o of res.novos) {
    if (escolha && !escolha.has('n' + o.n)) continue;
    const id = 's' + o.n; if (doc.linhas.some(l => l.id === id)) continue;
    const b = Prec.blocosSSTJ(o);
    const linha = { t: 'a', id, r: 'Súmula ' + o.n, h: '<p>' + escP(o.en) + '</p>', add: hoje(), stj: { sit: 'vigente' } };
    if (b.ap) linha.rb = b.ap;
    linha.grp = (lugares && lugares[o.n]) || Prec.ramoSTJ(o.ramo);
    if (!linha.grp || !linha.grp.length) linha.grp = Prec.lugarSV(doc, o.en);
    Prec.poeNoGrupo(doc, linha, linha.grp); Prec.ordena(doc);
    const cel = ud.c[id] = ud.c[id] || {};
    if (b.html) cel.jur = (cel.jur || '') + b.html;
    ud.alt[id] = hoje(); feito.novos.push(linha);
  }
  for (const m of res.mudou) {
    if (escolha && !escolha.has('m' + m.o.n + m.l.id)) continue;
    const l = doc.linhas.find(x => x.id === m.l.id); if (!l) continue;
    const celU = ud.c[l.id];
    const novo = m.tipo === 'revista'
      ? '<p><span class="sb sb-atencao">⚠\ufe0e REDAÇÃO REVISTA</span> Redação atual na base de súmulas do STJ:</p><p>' + escP(m.en) + '</p><p><u>Redação anterior</u></p>'
      : `<p><span class="sb sb-superado">⊘ SÚMULA CANCELADA</span> ${escP(datasBR2(m.nota || 'Consta como cancelada na base de súmulas do STJ.'))}</p>`;
    l.h = novo + l.h; if (celU && celU.txt != null) celU.txt = novo + celU.txt;
    if (m.tipo === 'cancelada') l.stj = Object.assign({}, l.stj || {}, { sit: 'cancelada' });
    l.upd = hoje(); ud.alt[l.id] = hoje(); feito.outros.push(l);
  }
  doc.col = hoje(); doc.stjEm = hoje(); Prec.ordena(doc);
  Prec.fecha(doc, ud, feito.novos);
  await DB.put('leis', docId, Object.assign({}, c, { doc, local: true }));
  const reg = (CFG.custom || []).find(x => x.id === docId); if (reg) reg.n = doc.linhas.filter(l => l.t === 'a').length;
  ud.t = Date.now(); await DB.put('ud', docId, ud); await Prec.indexaEtq(docId, ud, feito.novos); marcaMudanca(); APP.montaLeis();
  if (APP.lei && APP.lei.id === docId) { APP.lei = Object.assign({}, doc, { id: docId }); APP.ud = ud; APP.redesenhaMantendo(); }
  if (window.Vinc) Vinc.reconstroi();
  return feito;
};
window.addEventListener('message', async e => {
  if (e.origin !== SCON_ORIG || !e.data || !/^sstj-/.test(e.data.lt || '')) return;
  const m = e.data;
  if (!recSTJ || recSTJ.trib !== 'SSTJ') return;
  if (m.lt === 'sstj-pronto') {
    if (recSTJ.enviada) return; recSTJ.enviada = true;
    const doc = await APP.docDe(recSTJ.docId);
    const tem = []; doc.linhas.forEach(l => { if (l.t === 'a') tem.push(...Prec.temasDa(l.r)); });
    e.source.postMessage({ lt: 'sstj-ir', tem }, SCON_ORIG); stjSt('STJ conectado. Lendo as súmulas…'); return;
  }
  if (m.lt === 'sstj-itens' && Array.isArray(m.itens)) { recSTJ.itens.push(...m.itens); return; }
  if (m.lt === 'sstj-prog') { stjSt(`Lendo no STJ o detalhe das súmulas novas: ${m.n} de ${m.total}…`); return; }
  if (m.lt === 'sstj-erro') { stjSt('Não deu para ler as súmulas do STJ: ' + m.erro + '. Tente de novo.'); recSTJ.enviada = false; return; }
  if (m.lt === 'sstj-fim') {
    const r = recSTJ; recSTJ = null;
    const doc = await APP.docDe(r.docId);
    Prec.mostraSSTJ(r.docId, Prec.compSSTJ(doc, r), r, doc);
  }
});

/* =====================================================================
   Súmulas e precedentes do TJSC: conferência no site do TJSC.
   Súmulas: a lista da página de súmulas (e o PDF das que ainda não estão
   na tabela). IRDR e IAC: as tabelas em PDF do NUGEPNAC, lidas aqui pelo
   pdf.js com a mesma regra que montou o pacote (js/tjsc-pdf.js).
   ===================================================================== */
const TJSC_ORIG = 'https://www.tjsc.jus.br';
const TJSC_SUM_URL = TJSC_ORIG + '/web/jurisprudencia/sumulas-do-tjsc';
const TJSC_NUGEP_URL = TJSC_ORIG + '/web/nucleo-de-gerenciamento-de-precedentes-e-acoes-coletivas';
Prec.TJSC_PDF = {
  irdr: { rot: 'IRDR', nome: 'IRDR do TJSC', marca: 'IRDR-COMPLETA', url: TJSC_ORIG + '/documents/3133632/3200197/IRDR-COMPLETA/7ab8e228-b5c3-a8ee-8654-2f18a6e23141' },
  iac: { rot: 'IAC', nome: 'IAC do TJSC', marca: 'IAC-COMPLETA', url: TJSC_ORIG + '/documents/3133632/3200301/IAC-COMPLETA/739851f8-ce56-92f6-ccea-00d665041a96' }
};
Prec.ehTJSC = lei => !!(lei && /^tjsc-/.test(lei.fonte || ''));
Prec.tipoTJSC = lei => ({ 'tjsc-sumulas': 'sumulas', 'tjsc-irdr': 'irdr', 'tjsc-iac': 'iac' })[(lei && lei.fonte) || ''] || '';
/* o pdf.js só é carregado quando é preciso ler um PDF do TJSC */
Prec.pdfjs = async function () {
  if (!window.pdfjsLib) {
    await new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'vendor/pdfjs/pdf.min.js'; s.onload = ok; s.onerror = () => falha(new Error('não foi possível carregar o leitor de PDF (vendor/pdfjs)')); document.head.appendChild(s); });
  }
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
  return window.pdfjsLib;
};
Prec.codigoMarcadorTJSC = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber-tjsc', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:380px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    if (location.origin !== 'https://www.tjsc.jus.br') { fala('abra o site do TJSC (www.tjsc.jus.br) e clique de novo.'); return; }
    fala('aguardando o Leis em Tabelas…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false, iv = setInterval(function () { envia({ lt: 'tjsc-pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o Leis em Tabelas não respondeu. Abra a tabela do TJSC e use “Conferir no TJSC”.'); }, 30000);
    var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var pega = async function (u, bin) {
      for (var k = 0; k < 3; k++) {
        try { var r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw new Error('HTTP ' + r.status); return bin ? await r.arrayBuffer() : await r.text(); }
        catch (er) { if (k === 2) throw er; await espera(2000); }
      }
    };
    var limpa = function (s) { return String(s || '').replace(/\s+/g, ' ').trim(); };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'tjsc-ir' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
      var quer = e.data.quer, tem = {}; (e.data.tem || []).forEach(function (n) { tem[n] = 1; });
      try {
        if (quer === 'sumulas') {
          fala('lendo a página de súmulas…');
          var d = new DOMParser().parseFromString(await pega('/web/jurisprudencia/sumulas-do-tjsc'), 'text/html');
          var itens = [];
          Array.prototype.forEach.call(d.querySelectorAll('tbody tr'), function (tr) {
            var a = tr.querySelector('a[href]'), tds = tr.querySelectorAll('td'); if (!a) return;
            var tit = limpa(a.textContent.replace(/\(abre em nova aba\/janela\)/, ''));
            var m = tit.match(/S[úu]mula\s+(\d+)\s*(?:\((.*?)\))?/i); if (!m) return;
            itens.push({ n: +m[1], obs: m[2] || '', texto: tds[1] ? limpa(tds[1].textContent) : '', href: new URL(a.getAttribute('href'), location.href).href });
          });
          if (!itens.length) throw new Error('a página de súmulas veio sem a tabela');
          var novas = itens.filter(function (o) { return !tem[o.n]; });
          for (var i = 0; i < novas.length; i++) {
            fala('lendo o PDF da súmula ' + novas[i].n + ' (' + (i + 1) + ' de ' + novas.length + ')…');
            try { novas[i].pdf = await pega(novas[i].href, true); } catch (er) { }
            envia({ lt: 'tjsc-prog', n: i + 1, total: novas.length });
          }
          envia({ lt: 'tjsc-sumulas', itens: itens });
          envia({ lt: 'tjsc-fim', n: itens.length }); fala('pronto: ' + itens.length + ' súmulas lidas. Volte para a aba do Leis em Tabelas.');
        } else {
          var cfg = e.data.cfg || {}, url = cfg.url;
          fala('procurando a tabela ' + cfg.rot + ' do NUGEPNAC…');
          try {
            var pg = new DOMParser().parseFromString(await pega('/web/nucleo-de-gerenciamento-de-precedentes-e-acoes-coletivas'), 'text/html');
            var a2 = Array.prototype.find.call(pg.querySelectorAll('a[href]'), function (a) { return a.getAttribute('href').indexOf(cfg.marca) >= 0; });
            if (a2) url = new URL(a2.getAttribute('href'), location.href).href;
          } catch (er) { }
          fala('baixando a tabela ' + cfg.rot + ' (PDF)…');
          var buf = await pega(url, true);
          envia({ lt: 'tjsc-pdf', tipo: quer, url: url, pdf: buf });
          envia({ lt: 'tjsc-fim' }); fala('pronto: tabela ' + cfg.rot + ' lida. Volte para a aba do Leis em Tabelas.');
        }
      } catch (er) { envia({ lt: 'tjsc-erro', erro: String(er) }); fala('não consegui ler o site do TJSC (' + er + '). Tente de novo.'); }
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__APP__', appUrl).replace('__ORIG__', orig) + ')()';
};
Prec.abreTJSC = function (docId, doc) {
  CFG.ultTJSC = docId; salvaCfg();
  const tipo = Prec.tipoTJSC(doc), sum = tipo === 'sumulas', cfg = Prec.TJSC_PDF[tipo];
  recSTJ = { docId, trib: 'TJSC', tipo, itens: [], pdf: null, enviada: false };
  const n = doc.linhas.filter(l => l.t === 'a').length;
  Dlg.abre('TJSC: conferir', `
    <p>${sum ? `Vou ler a página de súmulas do TJSC e comparar com esta tabela (${n} súmulas): súmulas novas (com o PDF de cada uma), súmulas revogadas e enunciados com a redação alterada.`
      : `Vou ler a tabela ${cfg.rot} do Núcleo de Gerenciamento de Precedentes do TJSC (o PDF “${cfg.marca}”) e comparar com esta tabela (${n} temas): temas novos, temas que ganharam tese ou tiveram a tese alterada, temas cancelados e mudanças de situação.`} Nada muda antes de você escolher. Leva menos de 1 minuto.</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai do próprio site do TJSC, pelo favorito abaixo (o mesmo serve para as súmulas, o IRDR e o IAC).</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcadorTJSC())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">TJSC → Leis em Tabelas</a></li>
    <li>Clique em <b>Abrir o TJSC</b>. Na aba do TJSC, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o TJSC…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o TJSC', pri: true, fica: true, fn: () => { recSTJ.janela = window.open(sum ? TJSC_SUM_URL : TJSC_NUGEP_URL, 'lt-tjsc'); } }]);
};
/* ---------- comparação ---------- */
Prec.porNumero = function (doc) {
  const porN = new Map();
  doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(n => { if (!porN.has(n)) porN.set(n, []); porN.get(n).push(l); }); });
  return porN;
};
Prec.compTJSCSum = function (doc, itens) {
  const porN = Prec.porNumero(doc), vistos = new Map();
  (itens || []).forEach(o => { if (o && o.n) vistos.set(+o.n, o); });
  const novos = [], mudou = [];
  [...vistos.values()].sort((a, b) => a.n - b.n).forEach(o => {
    const rev = /revogad|cancelad/i.test(o.obs || ''), ls = porN.get(+o.n);
    if (!ls) { novos.push(o); return; }
    ls.forEach(l => {
      const st = (l.stj && l.stj.sit) || 'vigente';
      if (rev) { if (st !== 'revogada' && !/SÚMULA REVOGADA/.test(l.h)) mudou.push({ l, o, tipo: 'revogada' }); return; }
      if (st === 'vigente' && o.texto && !normT(l.h).includes(normT(o.texto))) mudou.push({ l, o, tipo: 'revista' });
    });
  });
  return { novos, mudou, n: vistos.size };
};
Prec.compTJSCTemas = function (doc, rows, tipo) {
  const porN = Prec.porNumero(doc), novos = [], mudou = [];
  rows.forEach(o => {
    const b = TJSCPdf.blocos(o, tipo); if (!b.tema) return;
    const ls = porN.get(b.tema);
    if (!ls) { novos.push(b); return; }
    ls.forEach(l => {
      const st = l.stj || {};
      if (b.fora) { if (!/⊘ (CANCELADO|NÃO ADMITIDO)/.test(l.h)) mudou.push({ l, b, tipo: 'cancelado' }); return; }
      if (!b.pend && (st.pend || /SEM TESE<\/span>/.test(l.h))) { mudou.push({ l, b, tipo: 'tese' }); return; }
      if (!b.pend && b.tese && !normT(l.h).includes(normT(b.tese).slice(0, 160))) { mudou.push({ l, b, tipo: 'revista' }); return; }
      if (semAc(st.sit || '') !== semAc(b.sit)) mudou.push({ l, b, tipo: 'situacao' });
    });
  });
  return { novos, mudou, n: rows.length };
};
/* assunto de um tema novo: dentro do ramo da matéria do TJSC, o assunto com mais palavras em comum */
Prec.lugarTJSC = function (doc, b) {
  const grupos = Prec.gruposDe(doc).filter(g => g.length > 1 && semAc(g[0][1]) === semAc(b.ramo));
  if (!grupos.length) return null;
  const sub = { linhas: [] }; let dentro = false;
  doc.linhas.forEach(l => { if (l.t === 'h' && l.n === 3) dentro = semAc(l.x) === semAc(b.ramo); if (dentro) sub.linhas.push(l); });
  return Prec.lugarSV(sub, (b.questao || '') + ' ' + (b.tese || ''));
};
Prec.mostraTJSC = function (docId, res, doc, tipo) {
  const sum = tipo === 'sumulas', grupos = Prec.gruposDe(doc);
  const chave = g => JSON.stringify(g.map(x => [x[0], semAc(x[1])]));
  const opG = o => {
    const sug = sum ? Prec.lugarSV(doc, o.texto) : (Prec.lugarTJSC(doc, o) || [[3, o.ramo]]);
    const achou = grupos.findIndex(g => chave(g) === chave(sug));
    let h = achou < 0 ? `<option value="r" selected>${escP(sug.map(x => x[1]).join(' › '))} (matéria do TJSC, sem assunto)</option>` : '';
    h += grupos.map((g, i) => `<option value="${i}"${achou === i ? ' selected' : ''}>${escP(g.map(x => x[1]).join(' › '))}</option>`).join('');
    return { h, sug };
  };
  const lug = {};
  const itemN = o => {
    const k = sum ? o.n : o.tema, txt = sum ? o.texto : (o.tese || o.questao), g = opG(o); lug[k] = g.sug;
    const marca = sum ? (/revogad/i.test(o.obs || '') ? ' <span class="mini">(revogada)</span>' : '') : (o.fora ? ` <span class="mini">(${escP(o.sit.toLowerCase())})</span>` : o.pend ? ' <span class="mini">(sem tese ainda)</span>' : '');
    return `<div class="stj-it"><label class="lin"><input type="checkbox" data-k="n${k}" checked> <b>${sum ? 'Súmula' : 'Tema'} ${k}</b>${marca} — ${escP(String(txt || '').slice(0, 200))}${String(txt || '').length > 200 ? '…' : ''}</label>
    <label class="lin mini">Assunto <select data-g="${k}" style="flex:1;max-width:100%">${g.h}</select></label></div>`;
  };
  const desc = m => ({ revogada: 'foi revogada', revista: sum ? 'teve a redação alterada' : 'teve a tese alterada', cancelado: 'foi cancelado (ou não admitido)', tese: 'ganhou tese', situacao: 'mudou de situação: ' + (m.b ? m.b.sit : '') })[m.tipo];
  const itemM = m => `<label class="lin stj-it"><input type="checkbox" data-k="m${escP(m.l.id)}" checked> <b>${escP(m.l.r)}</b> <span class="mini">${escP(desc(m))}</span></label>`;
  const nada = !res.novos.length && !res.mudou.length;
  Dlg.abre(`TJSC: resultado`, `
    <p>${res.n} ${sum ? 'súmula(s) lidas' : 'tema(s) lidos'} no TJSC em ${dataBR(hoje())}.</p>
    ${nada ? '<p>A tabela já está em dia: nada novo e nenhuma mudança.</p>' : ''}
    ${res.novos.length ? `<section><h4>${sum ? 'Súmulas novas' : 'Temas novos'} (${res.novos.length})</h4><div class="stj-lista">${res.novos.map(itemN).join('')}</div></section>` : ''}
    ${res.mudou.length ? `<section><h4>${sum ? 'Súmulas' : 'Temas'} da tabela que mudaram (${res.mudou.length})</h4><div class="stj-lista">${res.mudou.map(itemM).join('')}</div></section>` : ''}
    ${nada ? '' : `<p class="mini">${sum ? 'As novas entram no assunto escolhido, na ordem numérica, com o documento da súmula e o link para o PDF na coluna de julgados.' : 'Os novos entram no assunto escolhido, na ordem numérica, com a questão submetida a julgamento, o processo, o órgão, o relator, a situação e a suspensão de processos.'} Ficam marcados como “texto alterado”, como nas leis, até você marcar como visto.</p>`}`,
    nada ? [{ t: 'Fechar' }] : [{ t: 'Agora não' }, { t: 'Incorporar as marcadas', pri: true, fn: async () => {
      const escolha = new Set([...document.querySelectorAll('#dlg .stj-it input:checked')].map(x => x.dataset.k));
      const lugares = {};
      document.querySelectorAll('#dlg select[data-g]').forEach(sl => { lugares[sl.dataset.g] = sl.value === 'r' ? lug[sl.dataset.g] : grupos[+sl.value]; });
      const feito = await Prec.incorporaTJSC(docId, res, escolha, lugares, tipo);
      aviso(`Tabela atualizada: ${feito.novos.length} ${sum ? 'súmula(s) nova(s)' : 'tema(s) novo(s)'}, ${feito.outros.length} com mudança.`, 'ok', 8000);
    } }]);
};
Prec.blocosSumTJSC = function (o) {
  const ps = o.pars || [];
  let html = '';
  const m = ps.length ? ps[0].match(/^\s*S[ÚU]MULA\s+\d+\s*[-–]+\s*(.+?)\s*(?:\(RETIFICADA\))?\s*$/i) : null;
  if (m) html += `<p>${escP(m[1].replace(/\b(CIVIL|COMERCIAL|PÚBLICO|PUBLICO)\b/g, w => w.charAt(0) + w.slice(1).toLowerCase()))}.</p>`;
  const corpo = ps.slice(1).filter(p => !normT(o.texto).includes(normT(p)) || normT(p).length < 20);
  if (corpo.length) html += '<details class="rec"><summary>Documento da súmula no TJSC (íntegra)</summary>' + corpo.map(p => `<p>${escP(p)}</p>`).join('') + '</details>';
  if (o.href) html += `<p><a href="${escP(o.href)}" target="_blank" rel="noopener">PDF da súmula no site do TJSC ↗</a></p>`;
  return html;
};
Prec.incorporaTJSC = async function (docId, res, escolha, lugares, tipo) {
  const c = await DB.get('leis', docId); const doc = c.doc;
  const ud = (APP.lei && APP.lei.id === docId && APP.ud) ? APP.ud : await APP.udDe(docId);
  const feito = { novos: [], outros: [] }, sum = tipo === 'sumulas';
  for (const o of res.novos) {
    const k = sum ? o.n : o.tema;
    if (escolha && !escolha.has('n' + k)) continue;
    const id = (sum ? 's' : 't') + k; if (doc.linhas.some(l => l.id === id)) continue;
    let linha, cel;
    if (sum) {
      const rev = /revogad|cancelad/i.test(o.obs || '');
      linha = { t: 'a', id, r: 'Súmula ' + k, h: (rev ? '<p><span class="sb sb-superado">⊘ SÚMULA REVOGADA</span> Consta como revogada na página de súmulas do TJSC.</p>' : '') + '<p>' + escP(o.texto) + '</p>', add: hoje(), stj: { sit: rev ? 'revogada' : 'vigente' } };
      cel = { jur: Prec.blocosSumTJSC(o) };
    } else {
      linha = { t: 'a', id, r: 'Tema ' + k, h: o.h, add: hoje(), stj: { sit: o.sit, pend: o.pend } };
      cel = { an: o.an, jur: o.jur };
    }
    linha.grp = (lugares && lugares[k]) || (sum ? Prec.lugarSV(doc, o.texto) : [[3, o.ramo]]);
    Prec.poeNoGrupo(doc, linha, linha.grp); Prec.ordena(doc);
    const cu = ud.c[id] = ud.c[id] || {};
    if (cel.an) cu.an = (cu.an || '') + cel.an;
    if (cel.jur) cu.jur = (cu.jur || '') + cel.jur;
    ud.alt[id] = hoje(); feito.novos.push(linha);
  }
  for (const m of res.mudou) {
    if (escolha && !escolha.has('m' + m.l.id)) continue;
    const l = doc.linhas.find(x => x.id === m.l.id); if (!l) continue;
    const cu = ud.c[l.id] = ud.c[l.id] || {};
    let novo = '';
    if (m.tipo === 'revogada') { novo = '<p><span class="sb sb-superado">⊘ SÚMULA REVOGADA</span> Consta como revogada na página de súmulas do TJSC.</p>'; l.stj = Object.assign({}, l.stj || {}, { sit: 'revogada' }); }
    else if (m.tipo === 'revista' && sum) novo = '<p><span class="sb sb-atencao">⚠\ufe0e REDAÇÃO ALTERADA</span> Redação atual na página de súmulas do TJSC:</p><p>' + escP(m.o.texto) + '</p><p><u>Redação anterior</u></p>';
    else if (m.tipo === 'revista') { novo = '<p><span class="sb sb-atencao">⚠\ufe0e TESE ALTERADA</span> Tese atual na tabela do TJSC:</p>' + m.b.h + '<p><u>Tese anterior</u></p>'; }
    else if (m.tipo === 'cancelado') {
      novo = `<p><span class="sb sb-superado">⊘ ${m.b.canc ? 'CANCELADO' : 'NÃO ADMITIDO'}</span> Consta assim na tabela do TJSC (${escP(m.b.sit)}).</p>`;
      if (/<summary>Decisão<\/summary>/.test(m.b.jur)) cu.jur = (cu.jur || '') + (m.b.jur.match(/<details class="rec"><summary>Decisão<\/summary>.*?<\/details>/) || [''])[0];
    }
    if (m.tipo === 'tese') {
      l.h = m.b.h;
      if (m.b.an && !/Questão submetida a julgamento/.test(cu.an || '')) cu.an = m.b.an + (cu.an || '');
      if (cu.txt != null) delete cu.txt;
    } else if (novo) { l.h = novo + l.h; if (cu.txt != null) cu.txt = novo + cu.txt; }
    if (!sum) {
      cu.jur = (cu.jur || '') + `<p>Situação no TJSC em ${dataBR(hoje())}: ${escP(m.b.sit)}.</p>`;
      l.stj = Object.assign({}, l.stj || {}, { sit: m.b.sit, pend: m.b.pend });
    }
    l.upd = hoje(); ud.alt[l.id] = hoje(); feito.outros.push(l);
  }
  doc.col = hoje(); doc.stjEm = hoje(); Prec.ordena(doc);
  Prec.fecha(doc, ud, feito.novos);
  await DB.put('leis', docId, Object.assign({}, c, { doc, local: true }));
  const reg = (CFG.custom || []).find(x => x.id === docId); if (reg) reg.n = doc.linhas.filter(l => l.t === 'a').length;
  ud.t = Date.now(); await DB.put('ud', docId, ud); await Prec.indexaEtq(docId, ud, feito.novos); marcaMudanca(); APP.montaLeis();
  if (APP.lei && APP.lei.id === docId) { APP.lei = Object.assign({}, doc, { id: docId }); APP.ud = ud; APP.redesenhaMantendo(); }
  if (window.Vinc) Vinc.reconstroi();
  return feito;
};
window.addEventListener('message', async e => {
  if (e.origin !== TJSC_ORIG || !e.data || !/^tjsc-/.test(e.data.lt || '')) return;
  const m = e.data;
  if (!recSTJ || recSTJ.trib !== 'TJSC') return;
  if (m.lt === 'tjsc-pronto') {
    if (recSTJ.enviada) return; recSTJ.enviada = true;
    const doc = await APP.docDe(recSTJ.docId);
    const tem = []; doc.linhas.forEach(l => { if (l.t === 'a') tem.push(...Prec.temasDa(l.r)); });
    e.source.postMessage({ lt: 'tjsc-ir', quer: recSTJ.tipo, tem, cfg: Prec.TJSC_PDF[recSTJ.tipo] || null }, TJSC_ORIG); stjSt('TJSC conectado. Lendo…'); return;
  }
  if (m.lt === 'tjsc-sumulas' && Array.isArray(m.itens)) { recSTJ.itens = m.itens; return; }
  if (m.lt === 'tjsc-pdf' && m.pdf) { recSTJ.pdf = m.pdf; recSTJ.url = m.url; return; }
  if (m.lt === 'tjsc-prog') { stjSt(`Lendo no TJSC o PDF das súmulas novas: ${m.n} de ${m.total}…`); return; }
  if (m.lt === 'tjsc-erro') { stjSt('Não deu para ler o site do TJSC: ' + m.erro + '. Tente de novo.'); recSTJ.enviada = false; return; }
  if (m.lt === 'tjsc-fim') {
    const r = recSTJ; recSTJ = null;
    const doc = await APP.docDe(r.docId);
    try {
      if (r.tipo === 'sumulas') {
        const ja = new Set(); doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(n => ja.add(n)); });
        const comPdf = r.itens.filter(o => o.pdf && !ja.has(+o.n));
        if (comPdf.length) {
          stjSt('Lendo os PDFs das súmulas novas…');
          const pdfjs = await Prec.pdfjs();
          for (const o of comPdf) { try { o.pars = await TJSCPdf.textoPdf(pdfjs, new Uint8Array(o.pdf)); } catch (er) { o.pars = []; } delete o.pdf; }
        }
        Prec.mostraTJSC(r.docId, Prec.compTJSCSum(doc, r.itens), doc, 'sumulas');
      } else {
        if (!r.pdf) throw new Error('o PDF da tabela não chegou');
        stjSt('Lendo a tabela em PDF…');
        const rows = await TJSCPdf.lePdf(await Prec.pdfjs(), new Uint8Array(r.pdf), r.tipo);
        if (!rows.length) throw new Error('não encontrei temas no PDF (o modelo da tabela pode ter mudado)');
        Prec.mostraTJSC(r.docId, Prec.compTJSCTemas(doc, rows, r.tipo), doc, r.tipo);
      }
    } catch (er) { stjSt('Não deu para ler o resultado do TJSC: ' + (er.message || er) + '.'); aviso('TJSC: ' + (er.message || er), 'aviso', 8000); }
  }
});

/* =====================================================================
   Símbolo de espécie e situação no início de cada linha das tabelas de
   precedentes, súmulas e enunciados (⚖︎ TESE VINCULANTE, § SÚMULA VIGENTE,
   ✎ ENUNCIADO…). As linhas que já abrem com a situação (⏱︎ sem tese,
   ⊘ cancelada, ↻ reafirmação) ficam com ela. O símbolo é refeito sempre
   que a linha muda (classe "selo"), sem tocar no resto do texto.
   ===================================================================== */
Prec.SELO = {
  'stj-repetitivos': ['vinculante', '⚖\ufe0e TESE VINCULANTE'], 'stf-rg': ['vinculante', '⚖\ufe0e TESE VINCULANTE'],
  'tjsc-irdr': ['vinculante', '⚖\ufe0e TESE VINCULANTE'], 'tjsc-iac': ['vinculante', '⚖\ufe0e TESE VINCULANTE'],
  'stj-rqf': ['vinculante', '⚖\ufe0e TESE FIRMADA'], 'stf-rg-sem': ['superado', '⊘ SEM REPERCUSSÃO GERAL'],
  'stf-sv': ['sv', '⚖\ufe0e SÚMULA VINCULANTE'],
  'stf-sumulas': ['sumula', '§ SÚMULA VIGENTE'], 'stj-sumulas': ['sumula', '§ SÚMULA VIGENTE'], 'tjsc-sumulas': ['sumula', '§ SÚMULA VIGENTE'],
  'cjf-enunciados': ['doutrina', '✎\ufe0e ENUNCIADO']
};
Prec.ehPrecTab = lei => !!(lei && Prec.SELO[lei.fonte]);
const RE_SELO = /<span class="sb sb-[a-z]+ selo">[^<]*<\/span>\s?/g;
const RE_SIT = /^\s*(?:<p>)?\s*<span class="sb[^"]*">\s*(?:⏱|⏸|⊘|↻|SEM PROCESSO)/;
Prec.seloDe = function (doc, h, an) {
  const base = Prec.SELO[(doc && doc.fonte) || '']; if (!base) return null;
  if (RE_SIT.test(h)) return null;
  if (/-sumulas$/.test(doc.fonte) && /<span class="sb sb-superado">⊘\s*(SUPERADA|CANCELADA)<\/span>/.test(an || '')) return ['superado', '⊘ SÚMULA SUPERADA'];
  return base;
};
Prec.selo = function (doc, l, an) {
  if (!l || l.t !== 'a') return false;
  const sem = String(l.h || '').replace(RE_SELO, '');
  const s = Prec.seloDe(doc, sem, an);
  const span = s ? `<span class="sb sb-${s[0]} selo">${escP(s[1])}</span> ` : '';
  const novo = !span ? sem : /^\s*<p>/.test(sem) ? sem.replace(/^\s*<p>/, '<p>' + span) : span + sem;
  if (novo === l.h) return false;
  l.h = novo; return true;
};
/* etiquetas de instituto para as linhas novas (as mesmas regras do pacote de etiquetas) */
Prec.etqNova = function (doc, l, ud) {
  if (!window.Institutos || !l || l.t !== 'a' || !Prec.ehPrecTab(doc)) return null;
  if (ud.tg && ud.tg[l.id] && ud.tg[l.id].length) return null;
  const g = (l.grp && l.grp.length ? l.grp : APP.grupoDe(doc.linhas, l.id)) || [];
  const n4 = g.find(x => x[0] === 4), n3 = g.find(x => x[0] === 3);
  const tit = n4 ? n4[1] : (n3 && !/^direito\b/i.test(n3[1]) && !/,| e |:/.test(n3[1]) ? n3[1] : '');
  const an = ((ud.c || {})[l.id] || {}).an || '';
  const q = (an.match(/<summary>Questão submetida a julgamento<\/summary>([\s\S]*?)<\/details>/) || [])[1] || '';
  const ts = Institutos.etiquetas(String(l.h || '').replace(RE_SELO, '') + ' ' + q, tit);
  if (!ts.length) return null;
  ud.tg = ud.tg || {}; ud.tg[l.id] = ts; return ts;
};
Prec.fecha = function (doc, ud, novos) {
  if (!Prec.ehPrecTab(doc)) return;
  doc.linhas.forEach(l => Prec.selo(doc, l, ((ud.c || {})[l.id] || {}).an));
  (novos || []).forEach(l => { const x = doc.linhas.find(y => y.id === l.id); if (x) Prec.etqNova(doc, x, ud); });
};
Prec.indexaEtq = async function (docId, ud, novos) {
  if (!window.Etq) return;
  for (const l of novos || []) { const ts = (ud.tg || {})[l.id]; if (ts && ts.length) await Etq.gravaIndice(docId, l.id, ts); }
};
/* põe (ou refaz) o símbolo em todas as linhas das tabelas indicadas, já guardadas neste aparelho */
Prec.aplicaSelos = async function (ids) {
  let n = 0;
  for (const id of ids) {
    const c = await DB.get('leis', id); if (!c || !c.doc || !Prec.ehPrecTab(c.doc)) continue;
    const ud = await APP.udDe(id); let m = 0;
    c.doc.linhas.forEach(l => { if (Prec.selo(c.doc, l, ((ud.c || {})[l.id] || {}).an)) m++; });
    if (m) { await DB.put('leis', id, c); n += m; }
  }
  return n;
};
Prec.SELOS_V = 1;
Prec.migraSelos = async function () {
  if (CFG.selos === Prec.SELOS_V) return 0;
  const n = await Prec.aplicaSelos((CFG.custom || []).map(x => x.id));
  CFG.selos = Prec.SELOS_V; salvaCfg();
  return n;
};
