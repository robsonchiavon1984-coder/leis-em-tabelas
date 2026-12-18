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
Prec.PEND = { 'Afetado': '⏱\ufe0e AFETADO, SEM TESE', 'Em Julgamento': '⏱\ufe0e EM JULGAMENTO', 'Mérito Julgado': '⏱\ufe0e JULGADO, AGUARDA ACÓRDÃO', 'Sobrestado': '⏸\ufe0e SOBRESTADO, SEM TESE', 'Sem Processo Vinculado': 'SEM PROCESSO VINCULADO' };
Prec.ORG = { 'CORTE ESPECIAL': 'Corte Especial', 'PRIMEIRA SEÇÃO': '1ª Seção', 'SEGUNDA SEÇÃO': '2ª Seção', 'TERCEIRA SEÇÃO': '3ª Seção' };
Prec.RAMO = {
  'DIREITO PROCESSUAL CIVIL E DO TRABALHO': 'Direito processual civil', 'DIREITO TRIBUTÁRIO': 'Direito tributário', 'DIREITO ADMINISTRATIVO': 'Direito administrativo',
  'DIREITO CIVIL': 'Direito civil', 'DIREITO PREVIDENCIÁRIO': 'Direito previdenciário', 'DIREITO PENAL': 'Direito penal', 'DIREITO PROCESSUAL PENAL': 'Direito processual penal',
  'DIREITO DO CONSUMIDOR': 'Direito do consumidor', 'DIREITO AMBIENTAL': 'Direito ambiental', 'DIREITO COMERCIAL': 'Direito empresarial',
  'DIREITO DO TRABALHO E PROCESSUAL TRABALHISTA': 'Direito processual civil', 'DIREITO PROCESSUAL PENAL MILITAR': 'Direito processual penal'
};
Prec.ehTabela = lei => !!(lei && lei.fonte === 'stj-repetitivos');
Prec.temasDa = r => /^\s*Temas?\b/i.test(String(r || '')) ? (String(r).replace(/(\d)\.(\d{3})/g, '$1$2').match(/\d+/g) || []).map(Number) : [];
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
    no.rows.sort(Prec.cmpRot).forEach(l => { if (l.add) l.grp = cam; out.push(l); });
    no.kids.sort((a, b) => Prec.cmpTit(a.h.x, b.h.x)).forEach(k => emite(k, cam.concat([[k.h.n, k.h.x]])));
  };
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
          var k = lb.textContent.replace(/\s+/g, ' ').trim(); if (!k || /^Tema Repetitivo/.test(k)) return;
          var vs = [], s = lb.nextElementSibling;
          while (s && !s.matches('.titulo_campo, .titulo_campo_processo')) { if (s.matches('.dados_campo, .dados_campo_processo')) vs.push(s.textContent.replace(/[ \t\r]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim()); s = s.nextElementSibling; }
          var v = vs.join('\n'); o.c[k] = o.c[k] ? o.c[k] + '\n§\n' + v : v;
        });
        var a = c.querySelector('.col-6.tituloDocumento'); o.a = a ? a.textContent.replace(/\s+/g, ' ').replace(/^Assuntos\s*/, '').trim() : '';
        var m = c.textContent.match(/Tema Repetitivo\s+(\d+)/); o.t = m ? +m[1] : null;
        if (o.t) out.push(o);
      });
      return out;
    };
    var pega = async function (a, b) {
      var fd = new URLSearchParams({ p: 'true', novaConsulta: 'true', quantidadeResultadosPorPagina: '50', i: '1', pesquisa_livre: '', operadorPadrao: 'e', tipo_pesquisa: 'T', cod_tema_inicial: String(a), cod_tema_final: String(b), ordenacao: '' });
      var r = await fetch('/repetitivos/temas_repetitivos/pesquisa.jsp', { method: 'POST', body: fd, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return parse(new TextDecoder('iso-8859-1').decode(await r.arrayBuffer()));
    };
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'stj-faixas' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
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

/* ---------- leitura dos campos ---------- */
Prec.campos = o => {
  const c = o.c || {};
  const sit = (c['Situação'] || '').split('\n')[0].trim();
  let tese = (c['Tese Firmada'] || '').trim(); if (tese.length <= 10 || /^\*|^Aguard/.test(tese)) tese = '';
  const ramo = (c['Ramo do direito'] || '').split('\n')[0].trim();
  const cods = (String(o.a || '').match(/\((\d+)\)/g) || []).map(x => x.replace(/\D/g, '')).slice(0, 6);
  return { t: o.t, sit, tese, ramo, cods, questao: (c['Questão submetida a julgamento'] || '').trim(), inf: (c['Informações Complementares'] || '').trim(), c };
};
const RE_ENUM = /(?<=[.;:])\s*(?=\((?:[ivxIVX]+(?:\s*\.\s*[a-z])?|[a-z]|\d{1,2})\)\s*[A-ZÁÉÍÓÚÂÊÔÃÕÇa-z])|(?<=[.;:])\s+(?=(?:[a-z]|[ivx]{1,4}|\d{1,2})\)\s|\d{1,2}\s*[.-]\s+[A-ZÁÉÍÓÚ]|[IVX]{1,4}\s*[-–.]\s+[A-ZÁÉÍÓÚ])/;
Prec.paras = v => String(v || '').replace(/\(([ivxIVX]+)\.\s+([a-z])\)/g, '($1.$2)').split('\n').map(l => l.trim()).filter(Boolean)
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
  return `STJ. ${org}. ${ps.join(' e ')}${r0}${quando ? (afetacao ? ', afetado em ' : ', julgado em ') + dataCurta(quando) : ''} (Recurso Repetitivo – Tema ${f.t}).`;
};
Prec.dataDe = (f, afetacao) => {
  const ks = afetacao ? ['Afetação'] : ['Julgado em', 'Acórdão publicado em'];
  for (const k of ks) { const m = String(f.c[k] || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[1]}/${m[2]}/${m[3]}`; }
  return '';
};
const chipPend = sit => `<span class="sb sb-prazo">${escP(Prec.PEND[sit] || ('⏱\ufe0e ' + String(sit).toUpperCase()))}</span>`;
const CHIP_CANC = '<p><span class="sb sb-superado">⊘ TEMA CANCELADO</span> Consta como cancelado na lista oficial do STJ.</p>';
const CHIP_REV = '<p><span class="sb sb-atencao">⚠\ufe0e TESE REVISADA</span> Consta como revisado na lista oficial do STJ. Tese atual:</p>';
const normT = x => String(x || '').replace(/<[^>]+>/g, ' ').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const aData = s => { const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; };

/* ---------- comparação com a tabela ---------- */
Prec.compara = function (doc, recebidos) {
  const porTema = new Map();
  doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(t => { if (!porTema.has(t)) porTema.set(t, []); porTema.get(t).push(l); }); });
  const novos = [], mudou = [];
  const vistos = new Set();
  recebidos.forEach(o => {
    if (vistos.has(o.t)) return; vistos.add(o.t);
    const f = Prec.campos(o);
    const ls = porTema.get(f.t);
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
Prec.linhaNova = function (f) {
  const pend = !f.tese;
  const h = pend ? '<p>' + chipPend(f.sit) + '</p>' + (f.questao ? '<p>Questão submetida a julgamento:</p>' + Prec.paras(f.questao) : '')
    : (f.sit === 'Revisado' ? CHIP_REV.replace(' Tese atual:', '') : '') + Prec.paras(f.tese);
  return { t: 'a', id: 's' + f.t, r: 'Tema ' + f.t, rb: Prec.dataDe(f, pend), h, add: hoje(), stj: { sit: f.sit, cods: f.cods, pend } };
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
  for (const f of res.novos) {
    if (escolha && !escolha.has('n' + f.t)) continue;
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
      else if (m.tipo === 'cancelado') celU.txt = CHIP_CANC + celU.txt;
      else if (m.tipo === 'revisado') celU.txt = CHIP_REV + Prec.paras(f.tese) + '<p><u>Tese original</u></p>' + celU.txt;
      else if (m.tipo === 'situacao') celU.txt = celU.txt.replace(/<span class="sb sb-prazo">[^<]*<\/span>/, chipPend(f.sit));
    }
    if (m.tipo === 'tese') {
      l.h = (f.sit === 'Revisado' ? CHIP_REV.replace(' Tese atual:', '') : '') + Prec.paras(f.tese);
      const d = Prec.dataDe(f, false); if (d) l.rb = d;
      const cel = ud.c[l.id] = ud.c[l.id] || {};
      if (f.questao && !/Questão submetida a julgamento/.test(cel.an || '')) cel.an = `<details class="rec"><summary>Questão submetida a julgamento</summary>${Prec.paras(f.questao)}</details>` + (cel.an || '');
      const cit = Prec.citacao(f, false); if (cit && !(cel.jur || '').includes(cit)) cel.jur = (cel.jur || '') + '<p>' + escP(cit) + '</p>';
      feito.tese.push(l);
    } else if (m.tipo === 'situacao') {
      l.h = l.h.replace(/<span class="sb sb-prazo">[^<]*<\/span>/, chipPend(f.sit)); feito.outros.push(l);
    } else if (m.tipo === 'cancelado') { l.h = CHIP_CANC + l.h; feito.outros.push(l); }
    else if (m.tipo === 'revisado') {
      l.h = (normT(l.h).includes(normT(f.tese).slice(0, 80)) ? '<p><span class="sb sb-atencao">⚠\ufe0e TESE REVISADA</span> Consta como revisado na lista oficial do STJ.</p>' : CHIP_REV + Prec.paras(f.tese) + '<p><u>Tese original</u></p>') + l.h;
      feito.outros.push(l);
    }
    l.stj = Object.assign({}, l.stj || {}, { sit: f.sit, pend: !f.tese && !!Prec.PEND[f.sit], cods: (l.stj && l.stj.cods && l.stj.cods.length) ? l.stj.cods : f.cods });
    l.upd = hoje(); ud.alt[l.id] = hoje();
  }
  doc.col = hoje(); doc.stjEm = hoje(); Prec.ordena(doc);
  await DB.put('leis', docId, Object.assign({}, c, { doc, local: true }));
  const reg = (CFG.custom || []).find(x => x.id === docId); if (reg) reg.n = doc.linhas.filter(l => l.t === 'a').length;
  ud.t = Date.now(); await DB.put('ud', docId, ud); marcaMudanca(); APP.montaLeis();
  if (APP.lei && APP.lei.id === docId) { APP.lei = Object.assign({}, doc, { id: docId }); APP.ud = ud; APP.redesenhaMantendo(); }
  if (window.Vinc) Vinc.reconstroi();
  return feito;
};

/* ---------- conversa com a aba do STJ ---------- */
let recSTJ = null;
Prec.faixas = function (doc, modo) {
  const ts = []; doc.linhas.forEach(l => { if (l.t === 'a') Prec.temasDa(l.r).forEach(t => ts.push(t)); });
  const max = Math.max(0, ...ts);
  if (modo === 'tudo') return [[1, max + 300]];
  const pend = [...new Set(doc.linhas.filter(l => l.t === 'a' && l.stj && l.stj.pend).flatMap(l => Prec.temasDa(l.r)))].sort((a, b) => a - b);
  const fx = [];
  pend.forEach(t => { const u = fx[fx.length - 1]; if (u && t - u[1] <= 25) u[1] = t; else fx.push([t, t]); });
  fx.push([max + 1, max + 300]);
  return fx;
};
Prec.abre = async function (docId) {
  docId = docId || (APP.lei && APP.lei.id);
  const doc = await APP.docDe(docId);
  const modoSalvo = CFG.stjModo || 'rapido';
  recSTJ = { docId, temas: [], erros: [], prog: null, enviada: false };
  const nPend = doc.linhas.filter(l => l.t === 'a' && l.stj && l.stj.pend).length;
  Dlg.abre('Temas novos do STJ', `
    <p>Vou ler a lista oficial de recursos repetitivos do STJ e comparar com esta tabela: temas que ainda não estão nela, temas que ganharam tese e temas cancelados ou revisados. Nada muda antes de você escolher.</p>
    <p class="mini">O navegador não deixa um site ler outro sozinho; por isso a leitura sai do próprio site do STJ, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${escP(Prec.codigoMarcador())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Temas do STJ → Leis em Tabelas</a></li>
    <li>Escolha o que conferir e clique em <b>Abrir o STJ</b>. Na aba do STJ, clique no favorito.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    <label class="lin"><input type="radio" name="stjModo" value="rapido" ${modoSalvo !== 'tudo' ? 'checked' : ''}> Rápido: temas novos e os ${nPend} temas ainda sem tese (cerca de 2 minutos)</label>
    <label class="lin"><input type="radio" name="stjModo" value="tudo" ${modoSalvo === 'tudo' ? 'checked' : ''}> Completo: confere a situação de todos os temas (cerca de 5 a 6 minutos)</label>
    <p class="st" id="stjSt">${doc.stjEm ? 'Última conferência: ' + dataBR(doc.stjEm) + '. ' : ''}Aguardando o STJ…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o STJ', pri: true, fica: true, fn: () => {
      const modo = (document.querySelector('input[name=stjModo]:checked') || {}).value || 'rapido';
      CFG.stjModo = modo; salvaCfg();
      recSTJ.faixas = Prec.faixas(doc, modo);
      recSTJ.janela = window.open(STJ_URL, 'lt-stj');
    } }]);
};
Prec.receber = function () {
  const reg = (CFG.custom || []).find(x => APP.leis[x.id] && x.pk === 'repetitivos-stj') || (CFG.custom || []).find(x => x.id === 'ts-teses-de-recursos-repetitivos-stj');
  if (!reg) { aviso('Importe antes o pacote de recursos repetitivos.', 'aviso'); return; }
  Prec.abre(reg.id);
};
const stjSt = t => { const s = document.getElementById('stjSt'); if (s) s.textContent = t; };
window.addEventListener('message', async e => {
  if (e.origin !== STJ_ORIG || !e.data || !e.data.lt || !/^stj-/.test(e.data.lt)) return;
  const m = e.data;
  if (!recSTJ) return;
  if (m.lt === 'stj-pronto') {
    if (recSTJ.enviada) return;
    if (!recSTJ.faixas) { const doc = await APP.docDe(recSTJ.docId); recSTJ.faixas = Prec.faixas(doc, CFG.stjModo || 'rapido'); }
    recSTJ.enviada = true;
    e.source.postMessage({ lt: 'stj-faixas', faixas: recSTJ.faixas }, STJ_ORIG);
    stjSt('STJ conectado. Lendo os temas…');
    return;
  }
  if (m.lt === 'stj-temas' && Array.isArray(m.temas)) { recSTJ.temas.push(...m.temas); return; }
  if (m.lt === 'stj-erro') { recSTJ.erros.push(m.faixa); return; }
  if (m.lt === 'stj-prog') { stjSt(`Lendo no STJ: ${m.feitos} de ${m.total} consultas, ${m.n} temas…`); return; }
  if (m.lt === 'stj-fim') {
    const r = recSTJ; recSTJ = null;
    const doc = await APP.docDe(r.docId);
    const res = Prec.compara(doc, r.temas);
    Prec.mostra(r.docId, res, r);
  }
});
Prec.mostra = function (docId, res, r) {
  const itemN = f => `<label class="lin stj-it"><input type="checkbox" data-k="n${f.t}" checked> <b>Tema ${f.t}</b> <span class="mini">${escP(Prec.RAMO[f.ramo] || f.ramo || '')} · ${f.tese ? 'tese firmada' : escP((Prec.PEND[f.sit] || f.sit).replace(/^\W+\s*/, '').toLowerCase())}</span> — ${escP((f.tese || f.questao).slice(0, 160))}${(f.tese || f.questao).length > 160 ? '…' : ''}</label>`;
  const TIPO = { tese: 'ganhou tese', situacao: 'mudou de situação', cancelado: 'foi cancelado', revisado: 'teve a tese revisada' };
  const itemM = m => `<label class="lin stj-it"><input type="checkbox" data-k="m${m.f.t}${escP(m.l.id)}" checked> <b>${escP(m.l.r)}</b> <span class="mini">${TIPO[m.tipo]}${m.tipo === 'situacao' ? ': ' + escP(m.f.sit.toLowerCase()) : ''}</span>${m.f.tese && m.tipo !== 'cancelado' ? ' — ' + escP(m.f.tese.slice(0, 140)) + (m.f.tese.length > 140 ? '…' : '') : ''}</label>`;
  const nada = !res.novos.length && !res.mudou.length;
  Dlg.abre('Temas do STJ: resultado', `
    <p>${r.temas.length} tema(s) lidos no STJ em ${dataBR(hoje())}.${r.erros.length ? ` Algumas consultas falharam (${r.erros.length}); se faltar algo, tente de novo.` : ''}</p>
    ${nada ? '<p>A tabela já está em dia: nenhum tema novo e nenhuma mudança de situação.</p>' : ''}
    ${res.novos.length ? `<section><h4>Temas que não estão na tabela (${res.novos.length})</h4><div class="stj-lista">${res.novos.map(itemN).join('')}</div></section>` : ''}
    ${res.mudou.length ? `<section><h4>Temas da tabela que mudaram (${res.mudou.length})</h4><div class="stj-lista">${res.mudou.map(itemM).join('')}</div></section>` : ''}
    ${nada ? '' : '<p class="mini">Os novos entram no assunto onde estão os temas com os mesmos assuntos no STJ, pela data. Ficam marcados como “texto alterado”, como nas leis, até você marcar como visto.</p>'}`,
    nada ? [{ t: 'Fechar' }] : [{ t: 'Agora não' }, { t: 'Incorporar os marcados', pri: true, fn: async () => {
      const escolha = new Set([...document.querySelectorAll('#dlg .stj-it input:checked')].map(x => x.dataset.k));
      const feito = await Prec.incorpora(docId, res, escolha);
      aviso(`Tabela atualizada: ${feito.novos.length} tema(s) novo(s), ${feito.tese.length} com tese nova, ${feito.outros.length} com outra mudança.`, 'ok', 8000);
    } }]);
};
