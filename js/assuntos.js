/* =====================================================================
   Leis em Tabelas — julgados por assunto
   Uma tabela, no cartão "Julgados por assunto" da área de precedentes,
   que junta as teses, súmulas e enunciados de todas as tabelas de
   precedentes pelo assunto: as etiquetas de instituto jurídico de cada
   linha (as de artigo, como "CPC, art. 85", não contam). Abre um assunto
   por vez, com as linhas separadas pela espécie (súmula vinculante,
   repercussão geral, repetitivo...).
   O que se escreve, marca, pinta ou etiqueta numa linha é gravado na
   tabela de origem (é a mesma linha). As linhas de anotação, os mapas e
   a anotação geral inseridos aqui ficam nesta tabela, em cada assunto.
   ===================================================================== */
'use strict';
(function () {
const ID = 'ts-julgados-por-assunto';
const A = { ID, idx: null, sujo: true, docs: {}, mapas: {}, uds: {}, own: null, vista: null, cod: {}, codDe: {} };
const ch = t => semAcento(t).replace(/\s+/g, ' ').trim();
const RE_ART = /, arts?\. /i;                       // etiqueta de artigo: não é assunto
const RE_SELO = /<span class="sb[^"]*">[^<]*<\/span>\s?/g;
const OUTROS = 'Outros temas — ';
/* espécies, na ordem em que aparecem dentro do assunto: [fonte, título, sigla, código curto] */
const ESP = [
  ['stf-sv', 'Súmulas vinculantes (STF)', 'SV', 'sv'],
  ['stf-rg', 'Repercussão geral (STF)', 'RG', 'rg'],
  ['stf-sumulas', 'Súmulas do STF', 'STF', 'sstf'],
  ['stj-repetitivos', 'Recursos repetitivos (STJ)', 'Repetitivo', 'rep'],
  ['stj-rqf', 'Relevância da questão federal (STJ)', 'RQF', 'rqf'],
  ['stj-sumulas', 'Súmulas do STJ', 'STJ', 'sstj'],
  ['tjsc-irdr', 'IRDR (TJSC)', 'IRDR', 'irdr'],
  ['tjsc-iac', 'IAC (TJSC)', 'IAC', 'iac'],
  ['tjsc-sumulas', 'Súmulas do TJSC', 'TJSC', 'stjsc'],
  ['stf-rg-sem', 'Temas sem repercussão geral (STF)', 'Sem RG', 'rgsem'],
  ['cjf-enunciados', 'Enunciados (CJF)', 'CJF', 'cjf'],
];
const ESPM = Object.fromEntries(ESP.map((e, i) => [e[0], { i, nome: e[1], sig: e[2], cod: e[3] }]));
/* campos dos dados do usuário que são de cada linha */
const CAMPOS = ['c', 'est', 'hl', 'sp', 'st', 'alt', 'tg', 'stPk'];
const CAMPOS_U = ['c', 'sp', 'tg', 'hl'];

/* ---------- disciplina do assunto ---------- */
const CJF_D = { civil: 'Direito civil', 'processo-civil': 'Direito processual civil', comercial: 'Direito empresarial', extrajudicial: 'Direito processual civil',
  administrativo: 'Direito administrativo', penal: 'Direito penal', notarial: 'Direito notarial e registral', tributario: 'Direito tributário', saude: 'Direito da saúde',
  seguridade: 'Direito previdenciário', desportivo: 'Direito desportivo', 'patrimonio-cultural': 'Direito ambiental', 'crises-ambientais': 'Direito ambiental', 'equidade-racial': 'Direitos humanos' };
function disciplina(id, fonte, h3) {
  const x = String(h3 || '').replace(/\s+/g, ' ').trim();
  if (fonte === 'cjf-enunciados') {
    if (/cjf-civil$/.test(id) && /^Direito de empresa/i.test(x)) return 'Direito empresarial';
    if (/cjf-penal$/.test(id) && /pris[aã]o|recursos|investiga/i.test(x)) return 'Direito processual penal';
    const m = id.match(/cjf-(.+)$/); if (m && CJF_D[m[1]]) return CJF_D[m[1]];
  }
  if (/^Direito (do trabalho|processual do trabalho)/i.test(x)) return 'Direito do trabalho e processual do trabalho';
  if (/^Direito (militar|penal e processual penal militar)/i.test(x)) return 'Direito militar';
  if (/^Registros? p[uú]blicos/i.test(x)) return 'Direito notarial e registral';
  if (/^Direitos? /i.test(x)) return x.charAt(0).toUpperCase() + x.slice(1);
  return 'Outros';
}
const maisUsada = o => Object.entries(o).sort((a, b) => b[1] - a[1])[0][0];
A.nomeCurto = a => a.nome.startsWith(OUTROS) ? 'Outros temas' : a.nome;

/* ---------- as tabelas de origem ---------- */
A.ehFonte = id => !!(id && id !== ID && APP.leis[id] && (APP.DOC_PREC[id] || /^prec-/.test(APP.leis[id].d || '')) && !APP.leis[id].virtual);
A.fontes = () => Object.keys(APP.leis).filter(A.ehFonte);
const oculto = f => (CFG.assOcultos || []).includes(f);
A.vid = (id, rid) => (A.codDe[id] || id) + '.' + rid;
A.deVid = vid => { const i = String(vid).indexOf('.'); if (i < 0) return null; const id = A.cod[vid.slice(0, i)]; return id ? [id, vid.slice(i + 1)] : null; };

/* ---------- índice: assunto -> linhas ---------- */
A.indice = async function () {
  const x = window.Etq ? await Etq.indice() : { m: {} };
  const ass = new Map(); const usados = {};
  A.docs = {}; A.mapas = {}; A.cod = {}; A.codDe = {};
  const fontes = [];
  for (const id of A.fontes()) {
    let c = null; try { c = await DB.get('leis', id); } catch (e) { }
    const doc = c && c.doc; if (!doc || !ESPM[doc.fonte]) continue;
    A.docs[id] = doc; fontes.push(id);
    A.mapas[id] = new Map(doc.linhas.filter(l => l.t === 'a').map(l => [l.id, l]));
    /* código curto do id da linha: a sigla da espécie ou, se houver mais de uma tabela dela, o nome da tabela */
    const e = ESPM[doc.fonte]; let cod = e.cod;
    if (doc.fonte === 'cjf-enunciados' || usados[cod]) cod = id.replace(/^ts-/, '');
    usados[cod] = 1; A.cod[cod] = id; A.codDe[id] = cod;
    const tgs = (x.m || {})[id] || {};
    const semEtq = !Object.keys(tgs).some(k => !/^u:|^_/.test(k));   // tabela sem nenhuma etiqueta: o assunto sai do texto
    let h3 = '', h4 = '';
    for (const l of doc.linhas) {
      if (l.t === 'h') { if (l.n <= 3) { h3 = l.n === 3 ? l.x : ''; h4 = ''; } else if (l.n === 4) h4 = l.x; continue; }
      if (l.t !== 'a') continue;
      let ts = (tgs[l.id] || []).filter(t => !RE_ART.test(t));
      if (!ts.length && semEtq && window.Institutos) {
        const tit = h4 || (!/^direito\b/i.test(h3) && !/,| e |:/.test(h3) ? h3 : '');
        ts = Institutos.etiquetas(String(l.h || '').replace(RE_SELO, ''), tit);
      }
      const d = disciplina(id, doc.fonte, h3);
      if (!ts.length) ts = [OUTROS + d];
      const vistos = new Set();
      ts.forEach(t => {
        const k = ch(t); if (!k || vistos.has(k)) return; vistos.add(k);
        let a = ass.get(k); if (!a) ass.set(k, a = { k, formas: {}, disc: {}, it: [] });
        a.formas[t] = (a.formas[t] || 0) + 1; a.disc[d] = (a.disc[d] || 0) + 1; a.it.push([id, l.id]);
      });
    }
  }
  const lista = [...ass.values()].map(a => ({ k: a.k, nome: maisUsada(a.formas), disc: maisUsada(a.disc), it: a.it }));
  lista.forEach(a => { if (a.nome.startsWith(OUTROS)) a.disc = a.nome.slice(OUTROS.length); });
  const cmp = (p, q) => semAcento(p).localeCompare(semAcento(q), 'pt', { numeric: true });
  const discs = {}; lista.forEach(a => (discs[a.disc] = discs[a.disc] || []).push(a));
  const ordemD = Object.keys(discs).sort((p, q) => (p === 'Outros') - (q === 'Outros') || cmp(p, q));
  ordemD.forEach(d => discs[d].sort((p, q) => p.nome.startsWith(OUTROS) - q.nome.startsWith(OUTROS) || cmp(p.nome, q.nome)));
  A.idx = { ass: new Map(lista.map(a => [a.k, a])), discs: ordemD.map(d => [d, discs[d]]), fontes };
  A.sujo = false;
  if (CFG.assN !== lista.length) { CFG.assN = lista.length; salvaCfg(); if (APP.leis[ID]) APP.leis[ID].n = lista.length; }
  return A.idx;
};
/* linhas visíveis de um assunto (as espécies desligadas saem) */
A.itens = a => a.it.filter(([id]) => A.docs[id] && !oculto(A.docs[id].fonte));
/* disciplinas e assuntos com pelo menos uma linha visível */
A.visiveis = function () {
  return A.idx.discs.map(([d, as]) => [d, as.map(a => ({ a, n: A.itens(a).length })).filter(x => x.n)]).filter(([, as]) => as.length);
};
A.ordem = () => A.visiveis().flatMap(([, as]) => as.map(x => x.a));
A.href = a => `#/lei/${ID}/${encodeURIComponent('@' + a.nome)}`;
A.totalLinhas = function () {
  const s = new Set(); A.idx.discs.forEach(([, as]) => as.forEach(a => A.itens(a).forEach(([id, r]) => s.add(id + '\u0001' + r)))); return s.size;
};
/* o assunto existe (para o link no diálogo de etiquetas) */
A.temAssunto = c => !!(A.idx && A.idx.ass.has(ch(c)));

/* ---------- dados do usuário ---------- */
A.udDe = async id => { if (!A.uds[id]) A.uds[id] = await APP.udDe(id); return A.uds[id]; };
const snapLinha = (ud, vid) => JSON.stringify(CAMPOS.map(F => ud[F] ? ud[F][vid] : undefined));
const ownParte = (own, k) => { const ins = (own.ins || []).filter(x => x.as === k); return JSON.stringify([ins, CAMPOS_U.map(F => Object.entries(own[F] || {}).filter(([kk]) => kk.startsWith('u:') || kk === '_g:' + k)), own.cols || null, ins.map(x => (own.mapas || {})[x.id] || null)]); };

/* ---------- a tabela de um assunto ---------- */
A.monta = async function (k) {
  const a = k ? A.idx.ass.get(k) : null;
  const own = A.own;
  const ud = udNovo(); ud.tg = {}; ud.stPk = {};
  const linhas = [];
  if (a) {
    const grupos = {};
    for (const [id, rid] of A.itens(a)) (grupos[A.docs[id].fonte] = grupos[A.docs[id].fonte] || []).push([id, rid]);
    for (const [f, nome] of ESP) {
      const g = grupos[f]; if (!g) continue;
      const rows = [];
      for (const [id, rid] of g) {
        const l = A.mapas[id].get(rid); if (!l) continue;
        const u = await A.udDe(id);
        const vid = A.vid(id, rid);
        rows.push(Object.assign({}, l, { id: vid, og: id, oid: rid, oi: A.idx.fontes.indexOf(id) }));
        CAMPOS.forEach(F => { const v = u[F] && u[F][rid]; if (v !== undefined) ud[F][vid] = v; });
      }
      rows.sort((p, q) => p.oi - q.oi || Prec.cmpRot(p, q));
      if (!rows.length) continue;
      linhas.push({ t: 'h', n: 3, x: `${nome} · ${rows.length}` });
      rows.forEach(r => linhas.push(r));
    }
  }
  /* o que é desta tabela: linhas de anotação e mapas do assunto, anotação geral do assunto, colunas */
  ud.cols = own.cols || null;
  ud.mapas = own.mapas = own.mapas || {};
  ud.ins = a ? (own.ins || []).filter(x => x.as === k).map(x => Object.assign({}, x)) : [];
  const idsU = new Set(ud.ins.map(x => 'u:' + x.id));
  CAMPOS_U.forEach(F => {
    Object.entries(own[F] || {}).forEach(([kk, v]) => { if (idsU.has(kk)) ud[F][kk] = v; });
    if (a) { const v = (own[F] || {})['_g:' + k]; if (v !== undefined) ud[F]._geral = v; }
  });
  const snap = {}; linhas.forEach(l => { if (l.t === 'a') snap[l.id] = snapLinha(ud, l.id); });
  return { k: a ? k : null, a, linhas, ud, snap, idsU, ownJ: ownParte(own, a ? k : null), t: 0 };
};

/* ---------- gravar: cada linha na sua tabela; as notas e a anotação geral, aqui ---------- */
A.salva = async function (v) {
  v = v || A.vista; if (!v) return;
  clearTimeout(v.t); v.t = 0;
  const sujas = new Set(), mudadas = [];
  for (const l of v.linhas) {
    if (l.t !== 'a' || !l.og) continue;
    const s = snapLinha(v.ud, l.id); if (s === v.snap[l.id]) continue;
    v.snap[l.id] = s; sujas.add(l.og); mudadas.push(l);
  }
  /* cada linha mudada entra na versão que está gravada agora (outra aba ou o Google podem ter mudado a tabela) */
  const poe = async id => {
    const ver = await DB.verDe(id), u = A.uds[id] = await APP.udDe(id);
    mudadas.forEach(l => {
      if (l.og !== id) return;
      CAMPOS.forEach(F => {
        const x = v.ud[F] ? v.ud[F][l.id] : undefined;
        if (x === undefined) { if (u[F]) delete u[F][l.oid]; } else { u[F] = u[F] || {}; u[F][l.oid] = x; }
      });
    });
    u.t = Date.now(); return ver;
  };
  const own = A.own;
  if (v.k) {
    const ins = (v.ud.ins || []).map(x => Object.assign(x, { as: v.k }));
    own.ins = (own.ins || []).filter(x => x.as !== v.k).concat(ins);
    const ids = new Set(ins.map(x => 'u:' + x.id));
    CAMPOS_U.forEach(F => {
      own[F] = own[F] || {};
      v.idsU.forEach(kk => { if (!ids.has(kk)) delete own[F][kk]; });
      ids.forEach(kk => { const x = (v.ud[F] || {})[kk]; if (x === undefined) delete own[F][kk]; else own[F][kk] = x; });
      const g = (v.ud[F] || {})._geral; if (g === undefined) delete own[F]['_g:' + v.k]; else own[F]['_g:' + v.k] = g;
    });
    v.idsU = ids;
  }
  own.cols = v.ud.cols || null; own.mapas = v.ud.mapas || own.mapas;
  const oj = ownParte(own, v.k), ownMudou = oj !== v.ownJ; v.ownJ = oj;
  try {
    for (const id of sujas) {
      for (let i = 0; ; i++) { const ver = await poe(id); try { await DB.put('ud', id, A.uds[id], i < 25 ? ver : undefined); break; } catch (e) { if (!e.conflito) throw e; } }      // mudou no meio: lê de novo e repõe as linhas
      const u = A.uds[id];
      APP.resumoDe(id, A.docs[id], u);
      if (window.Vinc) Vinc.atualiza(id, u);
    }
    if (ownMudou) { own.t = Date.now(); await DB.put('ud', ID, own); if (window.Vinc) Vinc.atualiza(ID, own); }
    if (sujas.size || ownMudou) { await DB.put('kv', 'resumo', APP.resumo); marcaMudanca(); }
  } catch (e) { aviso('Não foi possível salvar neste navegador: ' + e.message, 'erro'); }
  if (APP.lei && APP.lei.virtual && A.vista === v) APP.mostraProgresso();
};
A.salvaDepois = function () { const v = A.vista; if (!v) return; clearTimeout(v.t); v.t = setTimeout(() => A.salva(v), 350); };
A.flush = async function () { const v = A.vista; if (v && v.t) await A.salva(v); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') A.flush(); });

/* ---------- abrir ---------- */
A.colNomes = { art: 'Nº', txt: 'Tese, súmula ou enunciado', an: 'Comentários e anotações', jur: 'Julgados e referências' };
A.abre = async function (k) {
  if (A.vista) await A.salva(A.vista);
  const v = await A.monta(k);
  A.vista = v;
  APP.lei = { id: ID, virtual: true, k: v.k, linhas: v.linhas, rotulo: 'julgados', colNomes: A.colNomes, fonte: 'assuntos', epi: v.a ? v.a.disc + ' › ' + A.nomeCurto(v.a) : '', ementa: '', col: hoje() };
  APP.ud = v.ud; APP.artAtual = null;
  if (v.a) { CFG.assAtual = v.k; CFG.assNome = v.a.nome; CFG.ultima = { lei: ID, art: '@' + v.a.nome }; salvaCfg(true); }
  APP.desenhaLei();
  if (window.matchMedia('(max-width:1020px)').matches) document.body.classList.remove('sum-aberto');
};
/* o assunto de uma linha (id da tabela por assunto): o aberto, o último aberto ou o primeiro em que ela está */
A.assuntoDe = function (vid) {
  if (/^u:/.test(vid)) { const x = ((A.own || {}).ins || []).find(i => 'u:' + i.id === vid); return x && A.idx.ass.has(x.as) ? x.as : null; }
  const o = A.deVid(vid); if (!o) return null;
  const tem = k => { const a = k && A.idx.ass.get(k); return a && A.itens(a).some(([id, r]) => id === o[0] && r === o[1]); };
  if (APP.lei && APP.lei.virtual && tem(APP.lei.k)) return APP.lei.k;
  if (tem(CFG.assAtual)) return CFG.assAtual;
  const a = A.ordem().find(x => tem(x.k)); return a ? a.k : null;
};
A.rota = async function (art) {
  const novo = !(APP.lei && APP.lei.virtual);
  let alvo = null, nome = null;
  if (art) {
    let s = String(art); try { s = decodeURIComponent(s); } catch (e) { }
    if (s[0] === '@') nome = s.slice(1); else if (s.startsWith('_g:')) nome = s.slice(3); else alvo = s;
  }
  if (novo) {
    carregando('Abrindo os julgados por assunto…');
    try { A.uds = {}; A.vista = null; await A.indice(); A.own = await APP.udDe(ID); }
    catch (e) { carregando(); aviso('Não foi possível abrir: ' + e.message, 'erro'); location.hash = '#/'; return; }
  } else if (A.sujo) await A.indice();
  let k = null;
  if (nome) { const a = A.idx.ass.get(ch(nome)); if (a) k = a.k; else aviso('Assunto não encontrado: ' + nome, 'aviso'); }
  else if (alvo) k = A.assuntoDe(alvo);
  const mesmo = !novo && APP.lei.k === k;
  if (!mesmo) await A.abre(k);
  if (novo) carregando();
  if (alvo) APP.vaiPara(alvo); else if (!mesmo) window.scrollTo(0, 0);
};
/* dados restaurados ou pacote importado com a tabela aberta: relê tudo, sem regravar o que estava na memória */
A.recarrega = async function () {
  if (A.vista) clearTimeout(A.vista.t);
  const k = APP.lei && APP.lei.k; const lug = Lugar.captura();
  A.uds = {}; A.vista = null; await A.indice(); A.own = await APP.udDe(ID);
  await A.abre(k && A.idx.ass.has(k) ? k : null); Lugar.repoe(lug);
};
/* índice das etiquetas: a linha daqui é a linha da tabela de origem */
A.chaveIdx = function (k) {
  if (k === '_geral') return APP.lei && APP.lei.k ? [ID, '_g:' + APP.lei.k] : [ID, k];
  if (String(k).startsWith('u:')) return [ID, k];
  const o = A.deVid(k); return o || [ID, k];
};
A.mudouEtq = () => { A.sujo = true; };
/* progresso no cartão da página de precedentes: a soma das tabelas de origem */
A.resumo = function () {
  let e = 0, n = 0, an = 0; A.fontes().forEach(id => { const r = APP.resumo[id] || {}; e += r.e || 0; n += r.n || 0; an += r.a || 0; });
  return { e, n, a: an };
};

/* ---------- cabeçalho: o assunto aberto e a lista de todos ---------- */
A.cab = function (lei, cor) {
  const vis = A.visiveis(), a = lei.k ? A.idx.ass.get(lei.k) : null;
  const nA = vis.reduce((s, [, as]) => s + as.length, 0);
  const ordem = vis.flatMap(([, as]) => as.map(x => x.a)); const i = a ? ordem.indexOf(a) : -1;
  const ant = i > 0 ? ordem[i - 1] : null, prox = i >= 0 && i < ordem.length - 1 ? ordem[i + 1] : null;
  const n = lei.linhas.filter(l => l.t === 'a').length;
  const chk = (f, t) => `<label class="lin"><input type="checkbox" class="assEsp" data-f="${f}"${oculto(f) ? '' : ' checked'}> ${t}</label>`;
  let h = `<section class="cartao lei-cab ass-cab" style="--dc:${cor}"><h1>${esc(APP.leis[ID].nome)}</h1>
    <p class="ementa">Teses, súmulas e enunciados de todas as tabelas de precedentes, juntos por assunto. O assunto vem das etiquetas de instituto jurídico de cada linha: para tirar uma linha de um assunto ou levá-la a outro, troque a etiqueta (menu ⋮ da linha). O que você anota, marca ou etiqueta numa linha fica gravado também na tabela de origem.</p>
    <div class="meta"><span>${nA} assuntos · ${A.totalLinhas().toLocaleString('pt-BR')} linhas de ${A.idx.fontes.length} tabelas</span></div>`;
  if (a) h += `<div class="ass-atual"><div class="ass-tit"><small>${esc(a.disc)}</small><h2>${esc(A.nomeCurto(a))}</h2><span class="mini">${n} linha${n === 1 ? '' : 's'}</span></div>
    <div class="ass-nav">${ant ? `<a class="bt" href="${esc(A.href(ant))}" title="Assunto anterior">← ${esc(A.nomeCurto(ant))}</a>` : ''}${prox ? `<a class="bt" href="${esc(A.href(prox))}" title="Próximo assunto">${esc(A.nomeCurto(prox))} →</a>` : ''}</div></div>`;
  else if (CFG.assAtual && A.idx.ass.has(CFG.assAtual)) { const u = A.idx.ass.get(CFG.assAtual); h += `<p class="ass-cont"><a class="bt" href="${esc(A.href(u))}">↩ Continuar: ${esc(A.nomeCurto(u))}</a></p>`; }
  h += `<div class="ass-busca"><input type="search" id="qAss" placeholder="Procurar assunto (ex.: honorários, ICMS, prisão preventiva)" autocomplete="off">
    ${chk('cjf-enunciados', 'Enunciados do CJF')}${chk('stf-rg-sem', 'Temas sem repercussão geral')}</div>
    <details class="ass-ind" id="assInd"${a ? '' : ' open'}><summary>${a ? 'Todos os assuntos' : 'Escolha um assunto'} <small>(${nA})</small></summary><div class="ass-lista">
    ${vis.map(([d, as]) => `<div class="ass-d"><h4>${esc(d)} <small>${as.length}</small></h4><div class="ass-tgs">${as.map(x => `<a class="ass-it${a && x.a === a ? ' on' : ''}" href="${esc(A.href(x.a))}" data-n="${esc(semAcento(A.nomeCurto(x.a) + ' ' + d))}">${esc(A.nomeCurto(x.a))} <small>${x.n}</small></a>`).join('')}</div></div>`).join('')}
    <p class="mini oculto" id="assNada">Nenhum assunto com esse nome.</p></div></details>
    <div class="acoes">${a ? `<button class="bt" id="bLeiEtq" title="Todas as suas etiquetas e as linhas marcadas com cada uma">🏷 Etiquetas</button>
    <button class="bt" id="bLeiCols" title="Colunas desta tabela">▥ Colunas</button>
    <button class="bt" id="bLeiGeral" title="Anotação geral sobre este assunto, no alto da tabela">✎ Anotação geral do assunto</button>
    <button class="bt" id="bLeiMapa" title="Mapa mental deste assunto, no alto da tabela">🗺 Mapa mental</button>
    <button class="bt" id="bLeiRec" title="Abre ou fecha, de uma vez, todos os textos recolhidos (▸) deste assunto">▸ Abrir recolhidos</button>
    <button class="bt" id="bLeiImp" title="Imprimir ou salvar em PDF este assunto">⎙ Imprimir</button>
    <button class="bt" id="bLeiWord" title="Baixar este assunto com as anotações em Word">⤓ Word</button>` : `<button class="bt" id="bLeiEtq" title="Todas as suas etiquetas e as linhas marcadas com cada uma">🏷 Etiquetas</button>`}</div>
  </section>`;
  return h;
};
A.liga = function () {
  const lei = APP.lei; const a = lei.k ? A.idx.ass.get(lei.k) : null;
  document.title = (a ? A.nomeCurto(a) + ' — ' : '') + APP.leis[ID].nome + ' — Leis em Tabelas';
  const q = $('#qAss'), ind = $('#assInd');
  if (q) {
    q.oninput = deb(() => {
      const t = semAcento(q.value.trim()); let tot = 0;
      if (t) ind.open = true;
      $$('.ass-d', ind).forEach(d => { let n = 0; $$('.ass-it', d).forEach(x => { const ok = !t || x.dataset.n.includes(t); x.classList.toggle('oculto', !ok); if (ok) n++; }); d.classList.toggle('oculto', !n); tot += n; });
      $('#assNada').classList.toggle('oculto', !t || tot > 0);
    }, 120);
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const x = $('.ass-it:not(.oculto)', ind); if (x && q.value.trim()) location.hash = x.getAttribute('href'); } };
    if (!a) setTimeout(() => q.focus(), 50);
  }
  $$('.assEsp').forEach(c => c.onchange = async () => {
    const f = c.dataset.f; const s = new Set(CFG.assOcultos || []);
    if (c.checked) s.delete(f); else s.add(f);
    CFG.assOcultos = [...s]; salvaCfg();
    const k = APP.lei.k; await A.abre(k && A.itens(A.idx.ass.get(k)).length ? k : null);
  });
};

/* ---------- sumário lateral: as linhas do assunto ou a lista de assuntos ---------- */
A.sumario = function (aba) {
  const lei = APP.lei, ud = APP.ud;
  const arts = lei.linhas.filter(l => l.t === 'a');
  const bArt = $('#sum .abas button[data-aba="art"]'), bEst = $('#sum .abas button[data-aba="est"]');
  if (bArt) bArt.textContent = 'Julgados'; if (bEst) bEst.textContent = 'Assuntos';
  $('#sumTit').textContent = lei.k ? `Sumário (${arts.length} linha${arts.length === 1 ? '' : 's'})` : `Assuntos (${A.ordem().length})`;
  const ir = $('#irArt'); if (ir) ir.placeholder = 'Ir para (ex.: Tema 1076, Súmula 7)';
  let h = '';
  if (aba === 'art' && lei.k) {
    lei.linhas.forEach(l => {
      if (l.t === 'h') { h += `<p class="sum-sep">${esc(l.x)}</p>`; return; }
      if (l.t !== 'a') return;
      const e = ESPM[(A.docs[l.og] || {}).fonte] || { sig: '' };
      h += `<a href="#/lei/${ID}/${encodeURIComponent(l.id)}" data-id="${esc(l.id)}">${esc(l.r || l.id)} <small class="sig">${esc(e.sig)}</small>${ud.c[l.id] && Object.values(ud.c[l.id]).some(v => v) ? '<span class="an" title="tem anotação"></span>' : ''}${ud.est[l.id] ? '<span class="ok">✓</span>' : ''}</a>`;
    });
  } else {
    const dAtual = lei.k ? A.idx.ass.get(lei.k).disc : null;
    h = A.visiveis().map(([d, as]) => `<details class="n3"${d === dAtual ? ' open' : ''}><summary>${esc(d)} <small>(${as.length})</small></summary><div>${as.map(x => `<a href="${esc(A.href(x.a))}" data-as="${esc(x.a.k)}" class="${x.a.k === lei.k ? 'on' : ''}">${esc(A.nomeCurto(x.a))} <small class="sig">${x.n}</small></a>`).join('')}</div></details>`).join('');
  }
  $('#sumLista').innerHTML = h || '<p class="mini" style="padding:10px">Nenhum assunto.</p>';
  if (window.Vinc) Vinc.pintaSumario();
  if (document.querySelector('#tab > .ln.fora')) Busca.sumarioFiltro();
  if (APP.artAtual) APP.marcaSumario(APP.artAtual, true);
  const on = $('#sumLista a[data-as].on'); if (on) setTimeout(() => on.scrollIntoView({ block: 'center' }), 30);
};
/* rótulo da tabela de origem, na primeira coluna */
A.origemHTML = function (l) {
  const doc = A.docs[l.og]; const e = ESPM[(doc || {}).fonte] || { sig: '' }; const nome = (APP.leis[l.og] || {}).nome || l.og;
  return `<a class="orig" href="#/lei/${esc(l.og)}/${encodeURIComponent(l.oid)}" title="Abrir na tabela de origem: ${esc(nome)}">${esc(e.sig)} ↗</a>`;
};
A.nomeOrigem = l => (APP.leis[l.og] || {}).nome || l.og;

window.Assuntos = A;
})();
