/* =====================================================================
   Leis em Tabelas — núcleo: dados, rotas, início, lei em tabela, sumário,
   navegação, estudado, busca, progresso, cópia de segurança e pacotes.
   ===================================================================== */
'use strict';
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const esc = t => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* o texto contém o termo procurado? Termo que começa ou termina em número não pega número maior: "art. 5" não acha "art. 53",
   "súmula 7" não acha "súmula 75", "121" não acha "1.210" */
const temTermo = (() => {
  const cache = new Map();
  return (texto, f) => {
    if (!f) return true;
    if (!/^\d|\d$/.test(f)) return texto.includes(f);
    let re = cache.get(f);
    if (!re) { re = new RegExp((/^\d/.test(f) ? '(?<!\\d)(?<!\\d[.,])' : '') + f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + (/\d$/.test(f) ? '(?![.,]?\\d)' : '')); cache.set(f, re); if (cache.size > 200) cache.clear(); }
    return re.test(texto);
  };
})();
/* procura de lei por palavras: todas as da consulta, em qualquer ordem, sem "de", "da", "do"..., e o plural pega o singular
   ("lei de drogas" acha "Lei 11.343/2006 — Drogas"; "lei de falências" acha "Recuperação e Falência") */
const PARADAS = new Set('a o as os e de da do das dos na no nas nos em para por com sobre ao aos'.split(' '));
const palavrasBusca = v => {
  const t = semAcento(String(v || '').trim()).replace(/\./g, '');
  const ps = t.split(/[\s,;]+/).filter(w => w && !PARADAS.has(w)).map(w => w.length > 4 && /[a-z]s$/.test(w) ? w.slice(0, -1) : w);
  return ps.length ? ps : (t ? [t] : []);
};
const casaPalavras = (alvo, ps) => ps.every(w => alvo.includes(w));
const hoje = () => new Date().toISOString().slice(0, 10);
const dataBR = iso => { if (!iso) return ''; const [a, m, d] = String(iso).slice(0, 10).split('-'); return `${+d}/${+m}/${a}`; };
const domId = id => 'a-' + String(id).replace(/[^\w-]/g, '_');
function deb(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function aviso(t, tipo, ms, chave) {
  // com "chave", um aviso novo substitui o anterior do mesmo tipo (ex.: tamanho da letra)
  if (chave) { const v = document.querySelector(`#avisos [data-ch="${chave}"]`); if (v) v.remove(); }
  const d = document.createElement('div'); d.className = tipo || ''; d.textContent = t; if (chave) d.dataset.ch = chave; $('#avisos').appendChild(d);
  setTimeout(() => d.remove(), ms || (tipo === 'erro' ? 7000 : 3800));
}
function carregando(t) { const c = $('#carregando'); if (t) { $('#carregandoTx').textContent = t; c.classList.add('on'); } else c.classList.remove('on'); }

/* ---------------- armazenamento ---------------- */
const DB = {
  _p: null,
  abre() {
    if (this._p) return this._p;
    this._p = new Promise((res, rej) => {
      const r = indexedDB.open('leis-em-tabelas', 1);
      r.onupgradeneeded = () => { const d = r.result; ['ud', 'leis', 'kv'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return this._p;
  },
  async get(st, k) { const d = await this.abre(); return new Promise((res, rej) => { const q = d.transaction(st).objectStore(st).get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); },
  /* anotações ('ud'): cada gravação deixa, na mesma transação, uma marca de versão. Com "esperada" (a versão que esta aba leu), a gravação
     só vale se ninguém tiver gravado depois; senão nada é gravado e quem chamou recebe um erro com conflito = true */
  vers: {},
  async put(st, k, v, esperada) {
    const d = await this.abre();
    return new Promise((res, rej) => {
      if (st !== 'ud') { const t = d.transaction(st, 'readwrite'); t.objectStore(st).put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); return; }
      const t = d.transaction(['ud', 'kv'], 'readwrite'), kv = t.objectStore('kv'), nova = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); let conflito = false;
      if (esperada !== undefined) { const q = kv.get('ver:' + k); q.onsuccess = () => { if ((q.result || 0) !== esperada) { conflito = true; t.abort(); } }; }
      t.objectStore('ud').put(v, k); kv.put(nova, 'ver:' + k);
      t.oncomplete = () => { this.vers[k] = nova; res(); };
      t.onabort = () => rej(conflito ? Object.assign(new Error('outra aba gravou antes'), { conflito: true }) : t.error || new Error('a gravação foi interrompida'));
    });
  },
  async verDe(k) { return (await this.get('kv', 'ver:' + k)) || 0; },
  async del(st, k) { const d = await this.abre(); return new Promise((res, rej) => { const t = d.transaction(st, 'readwrite'); t.objectStore(st).delete(k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); },
  /* lê, muda e grava num passo só: duas abas não apagam uma o que a outra pôs */
  async muda(st, k, fn) { const d = await this.abre(); return new Promise((res, rej) => { const t = d.transaction(st, 'readwrite'), s = t.objectStore(st), q = s.get(k); let v; q.onsuccess = () => { v = fn(q.result); if (v !== undefined) s.put(v, k); }; t.oncomplete = () => res(v); t.onerror = t.onabort = () => rej(t.error); }); },
  async chaves(st) { const d = await this.abre(); return new Promise((res, rej) => { const q = d.transaction(st).objectStore(st).getAllKeys(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); }); },
  async tudo(st) {
    const d = await this.abre();
    return new Promise((res, rej) => {
      const out = {}; const q = d.transaction(st).objectStore(st).openCursor();
      q.onsuccess = () => { const c = q.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); }; q.onerror = () => rej(q.error);
    });
  },
};
const COLS0 = [{ k: 'art', n: 'Art.', w: 96 }, { k: 'txt', n: 'Texto da lei', w: 3 }, { k: 'an', n: 'Anotações', w: 2.2 }, { k: 'jur', n: 'Jurisprudência', w: 1.8 }];
const CFG0 = { tema: 'light', fs: 15, notas: true, revogados: true, cols: COLS0, disc: {}, discNovas: [], leiDisc: {}, voz: { voz: 'faber', vel: '1', seg: true, an: false, par: true }, bk: 0, ultima: null, mudou: 0 };
const CFG = (() => { let c = {}; try { c = JSON.parse(localStorage.getItem('lt-cfg') || '{}'); } catch (e) { } return Object.assign(JSON.parse(JSON.stringify(CFG0)), c); })();
function salvaCfg() {
  try { CFG.regT = Date.now(); localStorage.setItem('lt-cfg', JSON.stringify(CFG)); } catch (e) { aviso('Não foi possível gravar a configuração neste navegador.', 'erro'); }
  if (typeof APP !== 'undefined' && APP.espelhaRegistro) APP.espelhaRegistro();
}
function marcaMudanca() { CFG.mudou = Date.now(); salvaCfg(true); APP.pontoBackup(); }

function hashTexto(t) { let h = 2166136261; t = String(t || ''); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
/* assinatura de um bloco de pacote: texto + links (não muda com a limpeza do editor; muda se você escrever, apagar ou vincular algo nele) */
function assinaBloco(el) { return hashTexto(el.textContent.replace(/[\s\u00a0\u200b]+/g, ' ').trim() + '|' + [...el.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).join(' ')); }
/* ---------------- estado ---------------- */
const APP = {
  cat: null, leis: {}, disc: [], lei: null, ud: null, linhas: [], rowsAtivas: [], resumo: {}, artAtual: null,
  CORES: { constitucional: '#22407a', administrativo: '#5e4587', civil: '#2e6f73', proccivil: '#2e5c8a', consumidor: '#8a6418', eca: '#8d3560', empresarial: '#76472c',
    penal: '#9b2c2c', procpenal: '#8f4a24', eleitoral: '#6b3a79', tributario: '#4c6b2e', previdenciario: '#8a4a2e', ambiental: '#276841', internacional: '#3f4683',
    dh: '#853241', humanistica: '#57493d', cnj: '#2d5f76', sc: '#2e6b58', rs: '#6d2338' },
  CORX: ['#3d6b8c', '#7a5c2e', '#5b7d3a', '#8c3d6b', '#2f7a7a', '#6b4f9c', '#9c5b2f', '#4a6b8a'],
  GRUPOS: [['prec', 'Precedentes, súmulas e enunciados'], ['privado', 'Direito Privado'], ['publico', 'Direito Público'], ['penal', 'Direito Penal']],
  /* um cartão por espécie de precedente; aparece quando há tabela dele neste aparelho */
  DISC_PREC: [['prec-assuntos', 'Julgados por assunto', '#4b3b8f'], ['prec-rg', 'Teses de repercussão geral', '#5b3a9a'], ['prec-repetitivos', 'Recursos especiais repetitivos', '#2e6f73'],
    ['prec-sv', 'Súmulas vinculantes', '#7a2e4a'], ['prec-rqf', 'Relevância da questão federal', '#3d6b8c'], ['prec-sumulas-stf', 'Súmulas do STF', '#7a5230'],
    ['prec-sumulas-stj', 'Súmulas do STJ', '#2f5d8a'], ['prec-tjsc', 'Súmulas e precedentes do TJSC', '#2e6b58'], ['prec-cjf', 'Enunciados do CJF', '#6b4f9c']],
  /* tabelas de precedentes de pacotes antigos (que as punham num cartão só) vão para o cartão da espécie */
  DOC_PREC: { 'ts-teses-de-repercuss-o-geral-stf': 'prec-rg', 'ts-temas-sem-repercussao-geral-stf': 'prec-rg', 'ts-teses-de-recursos-repetitivos-stj': 'prec-repetitivos', 'ts-sumulas-vinculantes-stf': 'prec-sv', 'ts-relevancia-questao-federal-stj': 'prec-rqf', 'ts-sumulas-stf': 'prec-sumulas-stf', 'ts-sumulas-stj': 'prec-sumulas-stj',
    'ts-sumulas-tjsc': 'prec-tjsc', 'ts-irdr-tjsc': 'prec-tjsc', 'ts-iac-tjsc': 'prec-tjsc',
    'ts-enunciados-cjf-civil': 'prec-cjf', 'ts-enunciados-cjf-processo-civil': 'prec-cjf', 'ts-enunciados-cjf-comercial': 'prec-cjf', 'ts-enunciados-cjf-extrajudicial': 'prec-cjf', 'ts-enunciados-cjf-administrativo': 'prec-cjf', 'ts-enunciados-cjf-penal': 'prec-cjf', 'ts-enunciados-cjf-notarial': 'prec-cjf', 'ts-enunciados-cjf-tributario': 'prec-cjf', 'ts-enunciados-cjf-saude': 'prec-cjf', 'ts-enunciados-cjf-seguridade': 'prec-cjf', 'ts-enunciados-cjf-desportivo': 'prec-cjf', 'ts-enunciados-cjf-patrimonio-cultural': 'prec-cjf', 'ts-enunciados-cjf-crises-ambientais': 'prec-cjf', 'ts-enunciados-cjf-equidade-racial': 'prec-cjf' },
};

/* ---------------- dados do usuário (por lei) ---------------- */
function udNovo() { return { c: {}, ins: [], est: {}, hl: {}, mapas: {}, alt: {}, sp: {}, st: {}, orf: {}, pk: {}, hd: {}, hn: [], rt: {}, cols: null, t: 0 }; }
APP.udDe = async id => { const u = await DB.get('ud', id); return APP.acertaUD(Object.assign(udNovo(), u || {})); };
/* negrito, itálico, sublinhado... abertos e não fechados numa anotação (material importado) passavam para todas as linhas
   seguintes da tabela. Cada um é fechado no fim do parágrafo em que foi aberto. */
const FORMATOS = /<(\/?)(a|b|big|code|em|font|i|nobr|s|small|strike|strong|tt|u)(?=[\s>])[^>]*>/gi;
const FORMATOS_E_BLOCOS = /<(\/?)(a|b|big|code|em|font|i|nobr|s|small|strike|strong|tt|u|p|div|li|ul|ol|table|tbody|thead|tr|td|th|details|summary|blockquote|h[1-6])(?=[\s>])[^>]*>/gi;
APP.fechaFormatos = function (h) {
  if (!h || h.indexOf('<') < 0) return h;
  const n = {}; let ruim = false, m; FORMATOS.lastIndex = 0;
  while ((m = FORMATOS.exec(h))) { const t = m[2].toLowerCase(); n[t] = (n[t] || 0) + (m[1] ? -1 : 1); if (n[t] < 0) { ruim = true; break; } }
  if (!ruim && !Object.values(n).some(v => v)) return h;
  const pilha = []; let out = '', pos = 0; FORMATOS_E_BLOCOS.lastIndex = 0;
  const fecha = () => { while (pilha.length) out += `</${pilha.pop()}>`; };
  while ((m = FORMATOS_E_BLOCOS.exec(h))) {
    out += h.slice(pos, m.index); pos = m.index + m[0].length;
    const t = m[2].toLowerCase();
    if (/^(p|div|li|ul|ol|table|tbody|thead|tr|td|th|details|summary|blockquote|h[1-6])$/.test(t)) { fecha(); out += m[0]; continue; }
    if (!m[1]) { pilha.push(t); out += m[0]; continue; }
    const i = pilha.lastIndexOf(t); if (i < 0) continue;               // fechamento sem abertura: sai
    const dentro = pilha.splice(i); out += dentro.reverse().map(x => `</${x}>`).join(''); dentro.reverse().slice(1).forEach(x => { pilha.push(x); out += `<${x}>`; });
  }
  out += h.slice(pos); fecha(); return out;
};
APP.acertaUD = function (ud) {
  Object.values(ud.c || {}).forEach(c => { if (c) Object.keys(c).forEach(k => { if (typeof c[k] === 'string') { const h = APP.fechaFormatos(c[k]); if (h !== c[k]) c[k] = h; } }); });
  return ud;
};
/* gravação das anotações: 350 ms depois da última mudança. O que falta gravar guarda a lei e as anotações a que pertence;
   trocar de lei ou de página grava antes de trocar (antes, a gravação usava a lei que estivesse aberta naquela hora). */
let pendUD = null, tUD = 0;
let gravando = 0;
APP.temPendente = () => !!pendUD || gravando > 0;
let filaUD = Promise.resolve();
/* uma gravação de cada vez, na ordem */
APP.flushUD = lanca => { const r = filaUD.then(() => gravaPendente(lanca)); filaUD = r.catch(() => { }); return r; };
async function gravaPendente(lanca) {
  clearTimeout(tUD); const p = pendUD; pendUD = null; if (!p) return;
  gravando++;
  try {
    for (let i = 0; ; i++) {
      p.ud.t = Date.now();
      try { await DB.put('ud', p.id, p.ud, window.Abas && i < 25 ? Abas.esperada(p.id) : undefined); break; }
      catch (e) {
        if (!e.conflito) throw e;                             // outra aba (ou a sincronização) gravou esta lei: junta em vez de gravar por cima
        const fresco = await Abas.le(p.id);
        if (fresco && window.Nuvem) { const v = await Nuvem.juntaAbas(p.id, p.ud, fresco); Object.keys(p.ud).forEach(k => { delete p.ud[k]; }); Object.assign(p.ud, v); if (APP.ud === p.ud) setTimeout(() => Abas.renova(true), 300); }
      }
    }
    APP.atualizaResumo(p.lei, p.ud); marcaMudanca(); if (window.Vinc) await Vinc.atualiza(p.id, p.ud);
  } catch (e) {
    if (!pendUD) pendUD = p;                                  // continua por gravar: a próxima gravação leva
    if (lanca) throw e;
    aviso('Não foi possível salvar neste navegador: ' + e.message, 'erro');
  } finally { gravando--; }
}
/* na tabela "Julgados por assunto", cada linha é gravada na tabela de origem */
APP.salvaUD = () => {
  if (APP.lei && APP.lei.virtual && window.Assuntos) { Assuntos.salvaDepois(); return; }
  if (!APP.lei || !APP.ud) return;
  pendUD = { id: APP.lei.id, lei: APP.lei, ud: APP.ud }; clearTimeout(tUD); tUD = setTimeout(APP.flushUD, 350);
};
APP.salvaUDJa = async () => {
  if (!APP.lei || !APP.ud) return APP.flushUD(true);
  if (APP.lei.virtual && window.Assuntos) return Assuntos.salva();
  if (pendUD && pendUD.id !== APP.lei.id) await APP.flushUD(true);
  pendUD = { id: APP.lei.id, lei: APP.lei, ud: APP.ud }; return APP.flushUD(true);
};

/* ---------------- catálogo e disciplinas ---------------- */
APP.carregaCatalogo = async function (fresco) {
  let cat = null;
  try {
    const r = await fetch('dados/catalogo.json' + (fresco ? '?t=' + Date.now() : ''), { cache: fresco ? 'no-store' : 'default' });
    if (r.ok) { cat = await r.json(); await DB.put('kv', 'catalogo', cat); }
  } catch (e) { }
  if (!cat) cat = await DB.get('kv', 'catalogo');
  if (!cat) throw new Error('não foi possível carregar o catálogo de leis (sem internet e sem cópia neste aparelho)');
  APP.cat = cat;
  APP.montaLeis();
  return cat;
};
APP.montaLeis = function () {
  const leis = {};
  APP.cat.leis.forEach(l => { leis[l.id] = Object.assign({}, l); });
  (CFG.custom || []).forEach(l => { leis[l.id] = Object.assign({ custom: true, tb: [], e: '' }, l); if (APP.DOC_PREC[l.id]) leis[l.id].d = APP.DOC_PREC[l.id]; });
  Object.entries(CFG.leiDisc || {}).forEach(([id, d]) => { if (leis[id]) leis[id].d = d; });
  /* nome dado por você (✎ no cabeçalho da lei) */
  Object.entries(CFG.leiEd || {}).forEach(([id, o]) => { if (leis[id] && o && o.nome) { leis[id].nomeOrig = leis[id].nome; leis[id].nome = o.nome; } });
  /* nomes das áreas (Configurações › Disciplinas e grupos) */
  APP.GRUPOS0 = APP.GRUPOS0 || APP.GRUPOS.map(x => x.slice());
  APP.GRUPOS0.forEach(([g, n], i) => { APP.GRUPOS[i][1] = ((CFG.gNome || {})[g] || '').trim() || n; });
  /* "Julgados por assunto": junta as tabelas de precedentes deste aparelho */
  if (window.Assuntos && Object.keys(leis).filter(id => APP.DOC_PREC[id] || /^prec-/.test(leis[id].d || '')).length >= 2) {
    leis[Assuntos.ID] = { id: Assuntos.ID, nome: 'Julgados por assunto', d: 'prec-assuntos', custom: true, virtual: true, tb: [], e: '', n: CFG.assN || 0, rotulo: 'assuntos',
      epi: 'Teses, súmulas e enunciados de todas as tabelas de precedentes, juntos por assunto' };
  }
  APP.leis = leis;
  const base = APP.cat.disciplinas.map((d, i) => ({ k: d.k, nome: d.nome, g: d.g, o: i * 10 }));
  APP.DISC_PREC.forEach(([k, nome, cor], i) => base.push({ k, nome, g: 'prec', o: 5000 + i * 10, cor }));
  (CFG.discNovas || []).forEach((d, i) => { if (!base.some(b => b.k === d.k)) base.push({ k: d.k, nome: d.nome, g: d.g, o: 1000 + i * 10, nova: true, pk: d.pk }); });
  base.forEach(d => { const o = (CFG.disc || {})[d.k]; if (o) Object.assign(d, o); d.cor = d.cor || APP.CORES[d.k] || APP.CORX[Math.abs([...d.k].reduce((a, c) => a + c.charCodeAt(0), 0)) % APP.CORX.length]; });
  base.sort((a, b) => a.o - b.o);
  APP.disc = base;
};
APP.discDe = k => APP.disc.find(d => d.k === k);
/* depois de restaurar dados ou importar pacote com uma tabela aberta */
APP.recarregaUD = async () => { if (!APP.lei) return; if (APP.lei.virtual && window.Assuntos) { await Assuntos.recarrega(); return; } const l = APP.lei, ud = window.Abas ? await Abas.le(l.id) : await APP.udDe(l.id); if (APP.lei !== l) return; APP.ud = ud; APP.redesenhaMantendo(); };

/* ---------------- registro das tabelas de pacote (várias abas abertas) ----------------
   A configuração fica no navegador (localStorage), compartilhada pelas abas. Uma aba aberta há tempo, com
   a configuração antiga na memória, podia regravá-la e "desfazer" tabelas importadas em outra aba.
   Agora: cada gravação leva a hora (regT); a aba que recebe uma gravação mais velha regrava a sua; o registro
   das tabelas tem cópia no IndexedDB, que vale na abertura se for mais novo; e, na primeira vez, o registro é
   conferido com as tabelas guardadas neste aparelho. */
let tEsp = 0;
APP.espelhaRegistro = function () {
  clearTimeout(tEsp);
  tEsp = setTimeout(() => { DB.put('kv', 'registro', { t: CFG.regT || Date.now(), custom: CFG.custom || [], pacotes: CFG.pacotes || {} }).catch(() => { }); }, 300);
};
APP.conferirRegistro = async function () {
  try {
    const kv = await DB.get('kv', 'registro');
    CFG.custom = CFG.custom || []; CFG.pacotes = CFG.pacotes || {};
    let mudou = false;
    if (kv && (kv.t || 0) > (CFG.regT || 0)) {
      (kv.custom || []).forEach(r => { const i = CFG.custom.findIndex(x => x.id === r.id); if (i < 0) CFG.custom.push(r); else CFG.custom[i] = r; });
      const ids = new Set((kv.custom || []).map(r => r.id));
      CFG.custom = CFG.custom.filter(r => ids.has(r.id) || r.h !== 'pacote');
      CFG.pacotes = Object.assign({}, kv.pacotes || {});
      mudou = true;
    } else if (!kv) {
      const cat = new Set((APP.cat.leis || []).map(l => l.id));
      for (const id of await DB.chaves('leis')) {
        if (cat.has(id)) continue;
        const r = await DB.get('leis', id); if (!r || r.h !== 'pacote' || !r.doc || !r.pk) continue;
        const doc = r.doc, n = (doc.linhas || []).filter(l => l.t === 'a').length;
        const i = CFG.custom.findIndex(x => x.id === id), x = i >= 0 ? CFG.custom[i] : null;
        if (!CFG.pacotes[r.pk]) { CFG.pacotes[r.pk] = { nome: doc.pkNome || doc.nome, versao: doc.col || '', em: hoje(), n }; mudou = true; }
        if (x && x.pk === r.pk && x.n === n && x.nome === doc.nome && (x.rotulo || '') === (doc.rotulo || '')) continue;
        const d = doc.d || APP.DOC_PREC[id] || (x && x.pk === r.pk && x.d) || ((CFG.discNovas || []).find(y => y.pk === r.pk) || {}).k || (x && x.d);
        if (!d) continue;
        const reg = { id, nome: doc.nome, d, n, col: doc.col || hoje(), h: 'pacote', pk: r.pk, rotulo: doc.rotulo || '' };
        if (i >= 0) CFG.custom[i] = reg; else CFG.custom.push(reg);
        mudou = true;
      }
    }
    if (mudou) { salvaCfg(); APP.montaLeis(); } else if (!kv) APP.espelhaRegistro();
  } catch (e) { console.warn('registro', e); }
};
window.addEventListener('storage', e => {
  if (e.key !== 'lt-cfg' || !e.newValue) return;
  let c; try { c = JSON.parse(e.newValue); } catch (er) { return; }
  // gravação de uma aba com a configuração mais velha (ou de uma versão antiga do aplicativo): vale a desta aba
  if ((c.regT || 0) < (CFG.regT || 0)) { salvaCfg(); return; }
  const reg = x => JSON.stringify([x.custom, x.pacotes, x.discNovas, x.disc, x.leiDisc]);
  const antes = reg(CFG);
  Object.keys(CFG).forEach(k => { delete CFG[k]; });
  Object.assign(CFG, JSON.parse(JSON.stringify(CFG0)), c);
  if (APP.cat && reg(CFG) !== antes) { APP.montaLeis(); if (!APP.lei) APP.paginaAtual(); }
});
APP.corLei = id => { const l = APP.leis[id]; const d = l && APP.discDe(l.d); return d ? d.cor : '#2e6f73'; };
/* espécie e número de cada norma, para listas em ordem: Constituição, códigos, emendas, leis complementares, leis, decretos-leis,
   medidas provisórias, decretos, resoluções e provimentos e, por fim, as tabelas; dentro de cada espécie, pelo número */
APP.ESPECIES = ['Constituição', 'Códigos e leis principais', 'Emendas constitucionais', 'Leis complementares', 'Leis ordinárias', 'Decretos-leis', 'Medidas provisórias', 'Decretos', 'Resoluções, provimentos e recomendações', 'Outras normas', 'Tabelas'];
APP.especie = function (l) {
  if (l.rotulo || l.virtual || (l.custom && l.pk)) return [10, 0];
  const n = semAcento(l.nomeOrig || l.nome), m = n.match(/(\d[\d.]*)\s*\/\s*\d{4}/), num = m ? +m[1].replace(/\./g, '') : 0;
  if (l.id === 'cf' || l.id === 'cesc' || /^constituicao/.test(n)) return [0, l.id === 'cf' ? 0 : 1];
  const t = n.replace(/\b(?:sc|rs|cnj|tse|anatel|aneel|normativa)\b\s*/g, '');
  const e = /^ecr?\b|^emenda/.test(t) ? 2 : /^lc\b|^lei complementar/.test(t) ? 3 : /^lei\b/.test(t) ? 4 : /^dl\b|^decreto-lei/.test(t) ? 5 : /^mp\b|^medida/.test(t) ? 6 : /^decreto\b/.test(t) ? 7 : /^(resolucao|provimento|recomendacao|portaria|instrucao|regimento)/.test(t) ? 8 : 9;
  /* "Código Civil — Lei 10.406/2002", "Lei 9.503/1997 — Código de Trânsito Brasileiro" */
  if (e === 9 && / — (?:lei|dl|lc|decreto)\b/.test(n)) return [1, num];
  if (e !== 8 && / — codigo (?!estadual)/.test(n)) return [1, num];
  return [e, num];
};
const ORDEM_NOME = new Intl.Collator('pt', { numeric: true, sensitivity: 'base' });
/* k: a disciplina da lista (o código dela vem antes dos códigos das outras) */
APP.ordenaLeis = (ls, k) => ls.map(l => [l, APP.especie(l)]).sort((a, b) => a[1][0] - b[1][0] || (k && a[1][0] === 1 ? (a[0].d === k ? 0 : 1) - (b[0].d === k ? 0 : 1) : 0) || a[1][1] - b[1][1] || ORDEM_NOME.compare(a[0].nome, b[0].nome)).map(x => x[0]);
APP.leisDaDisc = k => Object.values(APP.leis).filter(l => l.d === k || (l.tb || []).includes(k));

/* ---------------- resumo (progresso e anotações por lei) ---------------- */
APP.carregaResumo = async () => { APP.resumo = (await DB.get('kv', 'resumo')) || {}; };
APP.resumoDe = function (id, doc, ud) {
  const arts = doc.linhas.filter(l => l.t === 'a' && !l.rv);
  const e = arts.filter(a => ud.est[a.id]).length;
  const an = Object.values(ud.c).filter(c => c && Object.values(c).some(v => v && (String(v).length > 600 || String(v).replace(/<(?!img)[^>]+>/g, '').trim()))).length;
  APP.resumo[id] = { e, n: arts.length, a: an, t: Date.now() };
};
APP.atualizaResumo = deb(async (lei, ud) => {
  lei = lei || APP.lei; ud = ud || APP.ud;
  if (!lei || !ud) return;
  if (lei.virtual) { APP.mostraProgresso(); return; }
  APP.resumoDe(lei.id, lei, ud);
  await DB.put('kv', 'resumo', APP.resumo);
  APP.mostraProgresso();
}, 500);

/* ---------------- rotas ---------------- */
let vezRota = 0;
APP.rota = async function () {
  const h = decodeURIComponent(location.hash || '#/');
  const m = h.match(/^#\/lei\/([^/]+)(?:\/(.+))?$/);
  if (window.Voz) Voz.parar && Voz.parar(false);
  Dlg.fecha(); Menu.fecha(); if (window.Editor && Editor.cel) Editor.conclui();
  const minha = ++vezRota;
  if (window.Assuntos) await Assuntos.flush();
  await APP.flushUD();                              // o que se escreveu na lei que está aberta é gravado antes de sair dela
  if (minha !== vezRota) return;
  if (m) { await APP.abreLei(m[1], m[2]); return; }
  /* #/etiquetas, #/etiquetas/<termo>, #/etiquetas/:<disciplina> e #/etiquetas/:<disciplina>/<termo> */
  const me = h.match(/^#\/etiquetas(?:\/:([\w-]+))?(?:\/(.*))?$/);
  if (me) { APP.inicio({ etq: me[2] || '', disc: me[1] || '' }); return; }
  const mg = h.match(/^#\/g\/([\w-]+)$/);
  if (mg) { APP.grupo(mg[1]); Lugar.volta(Lugar.doHistorico()); return; }
  const mec = h.match(/^#\/emendas(?:\/(.*))?$/);
  if (mec && window.Emendas) { await Emendas.pagina(mec[1] || ''); return; }
  if (/^#\/receber-stj/.test(h)) { APP.inicio(); Prec.receber(); return; }
  if (/^#\/receber-stf/.test(h)) { APP.inicio(); Prec.receber('STF'); return; }
  if (/^#\/receber-sv/.test(h)) { APP.inicio(); Prec.receber('SV'); return; }
  if (/^#\/receber-sstf/.test(h)) { APP.inicio(); Prec.receber('SSTF'); return; }
  if (/^#\/receber-sstj/.test(h)) { APP.inicio(); Prec.receber('SSTJ'); return; }
  if (/^#\/receber-tjsc/.test(h)) { APP.inicio(); Prec.receber('TJSC'); return; }
  if (/^#\/receber/.test(h)) { APP.inicio(); Atualiza.receberPortal(); return; }
  APP.inicio();
};

/* ---------------- página inicial ----------------
   No alto, a busca e os botões; abaixo, um cartão por área (precedentes, direito privado, público, penal).
   O cartão abre a página da área, com as disciplinas e as leis. Ao digitar na busca, aparecem as leis de todas as áreas. */
APP.CORES_G = { prec: '#5b3a9a', privado: '#2e6f73', publico: '#22407a', penal: '#9b2c2c' };
APP.discsHTML = function (gs) {
  let h = '';
  gs.forEach(([g, nome]) => {
    const ds = APP.disc.filter(d => d.g === g);
    let cards = '';
    ds.forEach(d => {
      const { ls, em } = APP.comPasta(APP.leisDaDisc(d.k).sort((a, b) => (a.d === d.k ? 0 : 1) - (b.d === d.k ? 0 : 1)));
      if (!ls.length && (!d.nova || d.pk)) return; // disciplina do catálogo (ou de pacote) ainda sem normas
      const tab = g === 'prec' || ls.every(l => l.pk);
      cards += `<article class="disc" style="--dc:${d.cor}" data-d="${d.k}"><header><b>${esc(d.nome)}</b><small>${ls.length} ${tab ? 'tabela' : 'norma'}${ls.length === 1 ? '' : 's'}${em.length ? ` e ${em.length} emendas` : ''}</small><a class="d-etq oculto" href="#/etiquetas/:${d.k}" title="Etiquetas de ${esc(d.nome)}, em ordem alfabética, com busca">🏷</a></header><ul>`;
      const lgP = em.length ? Emendas.lugar(ls) : -1, linhaP = em.length ? `<li class="emd-p" data-nome="emendas constitucionais ec ecr emenda de revisao"><a href="#/emendas"><span class="nm">📁 Emendas constitucionais</span><span class="tb">${em.length} emendas</span></a></li>` : '';
      if (lgP === 0) cards += linhaP;
      ls.forEach((l, i) => {
        const r = l.virtual && window.Assuntos ? Assuntos.resumo() : (APP.resumo[l.id] || {});
        const pct = r.n ? Math.round(100 * r.e / r.n) : 0;
        cards += `<li class="${i >= 12 ? 'oculta' : ''}" data-nome="${esc(semAcento(l.nome + ' ' + l.id + ' ' + (l.epi || '') + ' ' + (l.ementa || '') + ' ' + d.nome + ' ' + (APP.ALCUNHAS[l.id] || '')))}"><a href="#/lei/${l.id}" title="${esc(l.epi || '')}"><span class="nm">${esc(l.nome)}${l.d !== d.k ? ' <span class="tb">(principal em ' + esc((APP.discDe(l.d) || {}).nome || '') + ')</span>' : ''}</span>
          <span class="tb">${l.virtual && !l.n ? 'todas as tabelas, juntas por assunto' : `${(l.n || 0).toLocaleString('pt-BR')} ${l.rotulo ? esc(l.n === 1 ? l.rotulo.replace(/s$/, '') : l.rotulo) : 'art.'}`}${r.a ? ' · ' + r.a + ' anotados' : ''}${pct ? ' · ' + pct + '% estudado' : ''}</span><span class="pg"><b style="width:${pct}%"></b></span></a></li>`;
        if (lgP === i + 1) cards += linhaP;
      });
      /* as emendas só aparecem aqui quando são procuradas pelo nome, número ou assunto */
      em.forEach(l => { cards += `<li class="oculta emd" data-nome="${esc(Emendas.nomeBusca(l))}"><a href="#/lei/${l.id}" title="${esc(l.epi || '')}"><span class="nm">${esc(l.nome)}</span><span class="tb">${l.n || 0} art.</span></a></li>`; });
      cards += `</ul>${ls.length > 12 ? `<button class="mais" data-d="${d.k}">mostrar todas (${ls.length})</button>` : ''}</article>`;
    });
    if (cards) h += `<section class="grupo" data-g="${g}"><h2>${esc(nome)}</h2><div class="discs">${cards}</div></section>`;
  });
  return h;
};
/* opções do filtro de disciplina da busca de etiquetas: as disciplinas com normas, por área */
APP.opcoesDisc = function () {
  return '<option value="">Todas as disciplinas</option>' + APP.GRUPOS.map(([g, nome]) => {
    const ds = APP.disc.filter(d => d.g === g && APP.leisDaDisc(d.k).some(l => !l.virtual));
    return ds.length ? `<optgroup label="${esc(nome)}">${ds.map(d => `<option value="${esc(d.k)}">${esc(d.nome)}</option>`).join('')}</optgroup>` : '';
  }).join('');
};
/* números de uma área: disciplinas com normas, normas (ou tabelas) e o que já foi estudado */
APP.resumoGrupo = function (g) {
  const ds = APP.disc.filter(d => d.g === g).map(d => [d, APP.leisDaDisc(d.k).filter(l => !l.virtual)]).filter(([d, ls]) => ls.length || (d.nova && !d.pk));
  const ids = new Set(); ds.forEach(([, ls]) => ls.forEach(l => ids.add(l.id)));
  let e = 0, n = 0; ids.forEach(id => { const r = APP.resumo[id] || {}; e += r.e || 0; n += r.n || 0; });
  return { ds, nLeis: ids.size, pct: n ? Math.round(100 * e / n) : 0, tab: g === 'prec' || [...ids].every(id => (APP.leis[id] || {}).pk) };
};
/* as leis de uma disciplina e, à parte, as emendas constitucionais, quando são muitas (js/emendas.js) */
APP.comPasta = ls => window.Emendas ? Emendas.separa(ls) : { ls, em: [] };
APP.ligaDiscs = function (raiz) {
  $$('.disc .mais', raiz).forEach(b => b.onclick = () => { const art = b.closest('.disc'); const ab = !art.classList.contains('aberta'); art.classList.toggle('aberta', ab); const lis = $$('li:not(.emd):not(.emd-p)', art); lis.forEach((li, i) => li.classList.toggle('oculta', !ab && i >= 12)); b.textContent = ab ? 'mostrar menos' : `mostrar todas (${lis.length})`; });
};
/* nomes pelos quais as leis são conhecidas e que não estão no nome nem na ementa (para a procura de lei) */
APP.ALCUNHAS = {
  l8078: 'codigo de defesa do consumidor codigo do consumidor', l5172: 'codigo tributario nacional', l8245: 'lei do inquilinato lei de locacoes',
  l10741: 'estatuto do idoso', l6404: 'lei das sociedades anonimas lei das s/a lsa', l11101: 'lei de falencias recuperacao judicial',
  l13709: 'lei geral de protecao de dados pessoais', l14133: 'nova lei de licitacoes', l8112: 'estatuto dos servidores publicos federais regime juridico unico rju',
  l13146: 'lei brasileira de inclusao lbi', l12850: 'lei do crime organizado orcrim', l7716: 'lei do racismo', l9099: 'jecrim jec juizado especial civel criminal',
  l10259: 'jef juizado especial federal', l12153: 'jefp juizado especial da fazenda publica', l6830: 'lei de execucao fiscal lef',
  l9868: 'acao direta de inconstitucionalidade acao declaratoria de constitucionalidade', l9882: 'arguicao de descumprimento de preceito fundamental',
  l8213: 'lei de beneficios previdencia social', l8212: 'lei de custeio previdencia social', lc123: 'estatuto da microempresa simples',
  lc35: 'lei organica da magistratura nacional', l8625: 'lonmp', lc64: 'lei das inelegibilidades ficha limpa', dl4657: 'licc lei de introducao ao codigo civil',
  l12651: 'novo codigo florestal', l7347: 'lacp lei da acao civil publica', l11079: 'ppp', l1079: 'lei do impeachment', l8080: 'lei organica da saude',
  l8742: 'lei organica da assistencia social', l13465: 'regularizacao fundiaria urbana', l9503: 'ctb', l8429: 'lia lei de improbidade administrativa',
  l11343: 'lei antidrogas lei de drogas', l8069: 'estatuto da crianca e do adolescente', l7210: 'lei de execucao penal',
  l13105: 'codigo de processo civil', dl3689: 'codigo de processo penal', cf: 'constituicao da republica crfb'
};
/* filtro das leis pelo nome, número ou sigla; devolve quantas ficaram */
APP.filtraDiscs = function (raiz, valor) {
  const ps = palavrasBusca(valor), t = ps.length > 0;
  let tot = 0;
  $$('.disc', raiz).forEach(art => {
    let n = 0;
    $$('li:not(.emd):not(.emd-p)', art).forEach((li, i) => { const ok = !t || casaPalavras(li.dataset.nome.replace(/\./g, ''), ps); li.classList.toggle('oculta', !ok || (!t && i >= 12 && !art.classList.contains('aberta'))); if (ok) n++; });
    /* a pasta das emendas: as achadas aparecem aqui (até 12); a pasta leva às outras */
    const pasta = $('li.emd-p', art);
    if (pasta) {
      const ach = $$('li.emd', art).filter(li => { const ok = t && casaPalavras(li.dataset.nome.replace(/\./g, ''), ps); li.classList.add('oculta'); return ok; });
      ach.slice(0, 12).forEach(li => li.classList.remove('oculta')); n += ach.length;
      const mais = ach.length > 12, ok = !t || mais || casaPalavras(pasta.dataset.nome, ps); if (t && ok && !mais) n++;
      pasta.classList.toggle('oculta', !ok);
      $('a', pasta).setAttribute('href', mais ? '#/emendas/' + encodeURIComponent(valor.trim()) : '#/emendas');
      $('.tb', pasta).textContent = mais ? `ver as ${ach.length} emendas achadas` : `${$$('li.emd', art).length} emendas`;
    }
    art.classList.toggle('oculto', !!t && !n); tot += n;
  });
  /* na busca, cada lei aparece uma vez só: na disciplina principal dela, se ela também foi achada lá */
  if (t) {
    const naPrincipal = new Set();
    $$('.disc', raiz).forEach(art => $$('li:not(.oculta) a', art).forEach(a => { const id = a.getAttribute('href').slice(6); if ((APP.leis[id] || {}).d === art.dataset.d) naPrincipal.add(id); }));
    tot = 0;
    $$('.disc', raiz).forEach(art => {
      let n = 0;
      $$('li:not(.oculta)', art).forEach(li => { if (li.classList.contains('emd-p')) { n++; return; } const id = $('a', li).getAttribute('href').slice(6); if ((APP.leis[id] || {}).d !== art.dataset.d && naPrincipal.has(id)) li.classList.add('oculta'); else n++; });
      art.classList.toggle('oculto', !n); tot += n;
    });
  }
  $$('section.grupo', raiz).forEach(sec => sec.classList.toggle('oculto', !!t && !$('.disc:not(.oculto)', sec)));
  return tot;
};
/* nome curto de uma lei, para as listas pequenas: "Código Civil", "CPC", "Lei 8.245/1991" */
APP.nomeCurto = function (id) {
  const n = String((APP.leis[id] || {}).nome || id);
  const [a, b] = n.split(/\s+—\s+/);
  if (!b) return n.length > 34 ? n.slice(0, 32) + '…' : n;
  if (window.Emendas && Emendas.eh(id)) return a;      // "EC 19/1998": há várias reformas com o mesmo nome
  const curto = /^(Lei|Decreto|DL|LC|EC|Resolução|Provimento)\b/i.test(a) && b.length <= 26 ? b : a;   // "Lei 9.307/1996 — Arbitragem" → "Arbitragem"; "CPC — Lei 13.105/2015" → "CPC"
  return curto.length > 34 ? curto.slice(0, 32) + '…' : curto;
};
APP.limpaTopo = function () {
  document.body.classList.remove('em-lei', 'sum-aberto');
  document.documentElement.style.setProperty('--dcs', '#1f3a5f');
  APP.lei = null; APP.ud = null; APP.linhas = []; APP.remAtual = null;
};
APP.inicio = function (opt) {
  APP.limpaTopo();
  $('#tTit').textContent = 'Leis em Tabelas';
  $('#tSub').textContent = 'código anotado em tabelas';
  document.title = 'Leis em Tabelas — código anotado';
  const normas = Object.values(APP.leis).filter(l => !l.pk);
  const tot = normas.length;
  const nArt = normas.reduce((a, l) => a + (l.n || 0), 0);
  let h = `<section class="ini-cab"><h1>Leis em Tabelas</h1>
   <p>${tot} normas, ${nArt.toLocaleString('pt-BR')} artigos, cada um numa linha para anotar. Texto oficial atualizado em ${dataBR(APP.cat.versao)}. Falta alguma? Use “Incluir lei”.</p>
   <div class="ini-busca"><input type="search" id="qIni" placeholder="Procurar lei por nome, número ou sigla (ex.: CDC, 8.078, improbidade)" autocomplete="off">
   <button class="bt" id="bBuscaTodas" title="Procura o termo no texto e nas anotações de todas as leis">Buscar no texto de todas as leis</button></div>
   <div class="ini-busca ini-etq"><input type="search" id="qEtqIni" placeholder="Procurar etiqueta em todo o acervo (ex.: prescrição, honorários, CF, art. 5º)" autocomplete="off">
   <select id="qEtqDisc" title="Procurar as etiquetas de uma disciplina só">${APP.opcoesDisc()}</select>
   <a class="bt" id="bIniEtq" href="#/etiquetas" title="Todas as etiquetas de todas as leis e tabelas, em ordem alfabética">🏷 Todas as etiquetas, de A a Z</a></div></section>`;
  const ult = CFG.ultima && APP.leis[CFG.ultima.lei];
  const ultAs = ult && ult.virtual;
  const rec = (CFG.recentes || []).filter(id => APP.leis[id] && (!ult || id !== ult.id)).slice(0, 6);
  h += `<div class="ini-cont${ult || rec.length ? '' : ' oculto'}"><div class="ini-rec">${ult ? `<a class="bt ini-cont-bt" href="#/lei/${ult.id}${CFG.ultima.art ? '/' + encodeURIComponent(CFG.ultima.art) : ''}">↩ Continuar: ${esc(ult.nome)}${ultAs ? (CFG.assNome ? ' · ' + esc(CFG.assNome.replace(/^Outros temas — .*/, 'Outros temas')) : '') : CFG.ultima.art ? (CFG.ultima.r ? ' · ' + esc(CFG.ultima.r) : CFG.ultima.art[0] === '_' ? (CFG.ultima.art === '_geral' ? ' · visão geral' : '') : ult.rotulo ? '' : ' · art. ' + esc(CFG.ultima.art)) : ''}</a>` : ''}
   ${rec.length ? `<span class="ini-rec-t">Abertas há pouco:</span>${rec.map(id => `<a class="ini-rec-l" href="#/lei/${esc(id)}" style="--dc:${APP.corLei(id)}" title="${esc(APP.leis[id].nome)}">${esc(APP.nomeCurto(id))}</a>`).join('')}` : ''}</div>
</div>
   <div id="resBusca" class="cartao oculto"></div><section id="iniEtq" class="cartao ea oculto"></section>`;
  // um cartão por área
  let gc = '';
  APP.GRUPOS.forEach(([g, nome]) => {
    const r = APP.resumoGrupo(g); if (!r.ds.length) return;
    const nomesD = r.ds.map(([d]) => d.nome);
    gc += `<a class="gcard" href="#/g/${g}" style="--gc:${APP.CORES_G[g] || '#1f3a5f'}" data-g="${g}">
      <span class="gtit">${esc(nome)}</span>
      <span class="gnum">${r.ds.length} ${r.tab ? 'espécie' : 'disciplina'}${r.ds.length === 1 ? '' : 's'} · ${r.nLeis} ${r.tab ? 'tabela' : 'norma'}${r.nLeis === 1 ? '' : 's'}${r.pct ? ' · ' + r.pct + '% estudado' : ''}</span>
      <span class="gds">${nomesD.slice(0, 9).map(x => `<i>${esc(x)}</i>`).join('')}${nomesD.length > 9 ? `<i>+${nomesD.length - 9}</i>` : ''}</span>
      <span class="gir">Abrir →</span></a>`;
  });
  h += `<section class="gcards" id="iniGrupos">${gc}</section>`;
  h += `<div id="iniLeis" class="oculto">${APP.discsHTML(APP.GRUPOS)}<p class="mini ini-nada oculto" id="iniNada">Nenhuma lei com esse nome, número ou sigla. Para procurar no texto e nas anotações, use “Buscar no texto de todas as leis”.</p></div>`;
  const main = $('#main'); main.innerHTML = h; window.scrollTo(0, 0);
  APP.ligaDiscs(main);
  if (window.EtqAcervo) EtqAcervo.marcaDiscs(main);
  const q = $('#qIni');
  q.oninput = deb(() => {
    if (!q.isConnected) return;      // já saiu da página inicial
    const t = q.value.trim();
    if (window.EtqAcervo) { if (t) EtqAcervo.sai(); else if (EtqAcervo.ativo()) return; }
    $('#iniGrupos').classList.toggle('oculto', !!t);
    $('#iniLeis').classList.toggle('oculto', !t);
    const n = APP.filtraDiscs($('#iniLeis'), t);
    $('#iniNada').classList.toggle('oculto', !t || n > 0);
  }, 120);
  q.onkeydown = e => { if (e.key === 'Enter') { const li = $('#iniLeis .disc:not(.oculto) li:not(.oculta) a'); if (li && q.value.trim()) location.hash = li.getAttribute('href'); } };
  $('#bBuscaTodas').onclick = () => APP.buscaTodas(q.value.trim());
  if (window.EtqAcervo) EtqAcervo.liga(opt && opt.etq, opt && opt.disc);
  if (window.Nav) Nav.atualiza({ pag: opt && opt.etq !== undefined ? 'etq' : 'inicio' });
};
/* redesenha a página que está aberta (inicial ou de uma área) */
APP.paginaAtual = function () { const m = (location.hash || '').match(/^#\/g\/([\w-]+)$/); if (m) APP.grupo(m[1]); else if (/^#\/(?:etiquetas|emendas)/.test(location.hash || '')) APP.rota(); else APP.inicio(); };
/* página de uma área: as disciplinas e as leis (ou as tabelas de precedentes) */
APP.grupo = function (g) {
  const G = APP.GRUPOS.find(x => x[0] === g);
  if (!G) { location.hash = '#/'; return; }
  APP.limpaTopo();
  APP.ultGrupo = g;
  $('#tTit').textContent = G[1];
  $('#tSub').textContent = 'Leis em Tabelas';
  document.title = G[1] + ' — Leis em Tabelas';
  const r = APP.resumoGrupo(g);
  const main = $('#main');
  main.innerHTML = `<section class="gcab" style="--gc:${APP.CORES_G[g] || '#1f3a5f'}">
     <div class="gcab-t"><h1>${esc(G[1])}</h1><p>${r.ds.length} ${r.tab ? 'espécie' : 'disciplina'}${r.ds.length === 1 ? '' : 's'} · ${r.nLeis} ${r.tab ? 'tabela' : 'norma'}${r.nLeis === 1 ? '' : 's'}${r.pct ? ' · ' + r.pct + '% estudado' : ''}</p></div>
     <input type="search" id="qGr" placeholder="Procurar ${r.tab ? 'tabela' : 'lei'} nesta área (nome, número ou sigla)" autocomplete="off"></section>
   <div class="gr-lay"><nav id="grLado" class="vidro" aria-label="${r.tab ? 'Espécies' : 'Disciplinas'} da área"></nav>
   <div id="grLeis">${APP.discsHTML([G]).replace(/<h2>[\s\S]*?<\/h2>/, '')}<p class="mini ini-nada oculto" id="grNada">Nada com esse nome nesta área.</p></div></div>`;
  window.scrollTo(0, 0);
  APP.ligaDiscs(main);
  if (window.EtqAcervo) EtqAcervo.marcaDiscs(main);
  const q = $('#qGr');
  q.oninput = deb(() => { if (!q.isConnected) return; const n = APP.filtraDiscs($('#grLeis'), q.value); $('#grNada').classList.toggle('oculto', !q.value.trim() || n > 0); }, 120);
  q.onkeydown = e => { if (e.key === 'Enter') { const li = $('#grLeis .disc:not(.oculto) li:not(.oculta) a'); if (li) location.hash = li.getAttribute('href'); } };
  if (window.Nav) { Nav.atualiza({ pag: 'grupo', g }); Nav.lateral(g); }
};

/* ---------------- busca em todas as leis ---------------- */
APP.buscaTodas = async function (termo) {
  const box = $('#resBusca');
  if (!termo || termo.length < 3) { aviso('Digite pelo menos 3 letras para buscar no texto das leis.', 'aviso'); return; }
  const t = semAcento(termo);
  box.classList.remove('oculto');
  box.innerHTML = `<h3>Procurando “${esc(termo)}” no texto e nas anotações… <button class="bt" id="bParaBusca">Parar</button></h3><div id="resLista"></div>`;
  let parar = false; $('#bParaBusca').onclick = () => { parar = true; };
  const lista = $('#resLista'); let tot = 0, n = 0;
  const ids = Object.keys(APP.leis);
  for (const id of ids) {
    if (parar) break;
    if (APP.leis[id].virtual) continue;
    n++; $('h3', box).firstChild.textContent = `Procurando “${termo}”… ${n} de ${ids.length} leis · ${tot} resultados `;
    let doc; try { doc = await APP.docDe(id); } catch (e) { continue; }
    const ud = await APP.udDe(id);
    for (const l of doc.linhas) {
      if (l.t === 'h') continue;
      const partes = [Parser.textoDe((ud.c[l.id] || {}).txt || l.h)];
      Object.entries(ud.c[l.id] || {}).forEach(([k, v]) => { if (k !== 'txt') partes.push(Parser.textoDe(v)); });
      if (ud.tg && ud.tg[l.id] && ud.tg[l.id].length) partes.push('etiquetas: ' + ud.tg[l.id].join(', '));
      const txt = partes.join(' · '); const i = semAcento(txt).indexOf(t);
      if (i < 0) continue;
      tot++;
      if (tot <= 400) {
        const a = Math.max(0, i - 90), trecho = txt.slice(a, i + termo.length + 150);
        const j = semAcento(trecho).indexOf(t);
        lista.insertAdjacentHTML('beforeend', `<div class="it"><a href="#/lei/${id}/${encodeURIComponent(l.id)}">${esc(APP.leis[id].nome)} · ${esc(l.r || '')}</a><p>${a ? '… ' : ''}${esc(trecho.slice(0, j))}<mark class="bs">${esc(trecho.slice(j, j + termo.length))}</mark>${esc(trecho.slice(j + termo.length))} …</p></div>`);
      }
    }
    await new Promise(r => setTimeout(r, 0));
  }
  $('h3', box).innerHTML = `${tot} resultado${tot === 1 ? '' : 's'} para “${esc(termo)}”${tot > 400 ? ' (mostrando os 400 primeiros)' : ''}${parar ? ' — busca interrompida' : ''}`;
};

/* ---------------- texto da lei (com cópia local) ---------------- */
APP.docDe = async function (id) {
  const meta = APP.leis[id];
  if (!meta) throw new Error('lei não encontrada');
  const c = await DB.get('leis', id);
  if (meta.custom) {
    if (!(c && c.doc)) throw new Error('texto desta lei não está neste aparelho');
    if (typeof Prec !== 'undefined' && Prec.ordenavel(c.doc) && Prec.ordena(c.doc)) await DB.put('leis', id, c);
    return c.doc;
  }
  if (c && c.doc && (c.h === meta.h || c.local)) return c.doc;
  try {
    const r = await fetch('dados/leis/' + id + '.json?v=' + meta.h);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const doc = await r.json();
    if (c && c.doc && c.h !== meta.h) await Atualiza.comparaEMarca(id, c.doc, doc, 'site');
    await DB.put('leis', id, { h: meta.h, doc });
    return doc;
  } catch (e) {
    if (c && c.doc) return c.doc;
    throw e;
  }
};

/* ---------------- abrir a lei ---------------- */
APP.abreLei = async function (id, art) {
  if (!APP.leis[id]) { aviso('Lei não encontrada: ' + id, 'erro'); location.hash = '#/'; return; }
  /* as leis abertas por último (as 8 mais recentes), para voltar a elas da página inicial */
  if (!(CFG.recentes || [])[0] || CFG.recentes[0] !== id) { CFG.recentes = [id, ...(CFG.recentes || []).filter(x => x !== id && APP.leis[x])].slice(0, 8); salvaCfg(true); }
  if (APP.leis[id].virtual && window.Assuntos) { await Assuntos.rota(art); Lugar.volta(Lugar.doHistorico()); return; }
  const mesma = APP.lei && APP.lei.id === id;
  if (!mesma) {
    carregando('Abrindo ' + APP.leis[id].nome + '…');
    try {
      const minha = vezRota;
      const doc = await APP.docDe(id); const ud = window.Abas ? await Abas.le(id) : await APP.udDe(id);
      if (window.Emendas) await Emendas.carrega();
      if (minha !== vezRota) return;                 // outro link foi aberto enquanto esta carregava
      APP.lei = Object.assign({}, doc, { id }); APP.ud = ud; APP.artAtual = null;      // juntas: a lei e as anotações dela
      APP.desenhaLei();
    } catch (e) { carregando(); aviso('Não foi possível abrir a lei: ' + e.message, 'erro'); location.hash = '#/'; return; }
    carregando();
  }
  if (Lugar.volta(Lugar.doHistorico())) return;       // ‹ voltar ou recarregar: o ponto exato em que estava
  if (art) APP.vaiPara(decodeURIComponent(art), !mesma); else if (!mesma) window.scrollTo(0, 0);
};
APP.cols = () => (APP.ud && APP.ud.cols) || CFG.cols;
/* tabelas de pacote podem dar outro nome às colunas (ex.: Tema | Tese | Comentário | Julgado), se você não as renomeou */
APP.nomeCol = function (c, lei) {
  const cn = (lei || APP.lei || {}).colNomes; const pad = COLS0.find(x => x.k === c.k);
  return cn && cn[c.k] && pad && c.n === pad.n ? cn[c.k] : c.n;
};
APP.aplicaCols = function () {
  const cols = APP.cols();
  const tpl = cols.map(c => c.k === 'art' ? Math.max(56, c.w) + 'px' : Math.max(0.3, c.w) + 'fr').join(' ');
  document.documentElement.style.setProperty('--cols', tpl);
};
/* o texto de uma linha da lei aberta, com os links das remissões e das emendas (o texto guardado não muda) */
APP.textoLinha = function (l) {
  const h = (APP.remAtual && APP.remAtual.html[l.id]) || l.h || '';
  return window.Emendas && !APP.lei.virtual && !APP.lei.pk ? Emendas.veste(APP.lei.id, APP.lei.linhas, l, h) : h;
};
/* soCaixa: só a linha, vazia; o conteúdo é montado quando ela chega perto da tela (js/folga.js) */
APP.linhaHTML = function (l, i, soCaixa) {
  const ud = APP.ud, cols = APP.cols();
  if (l.t === 'h') return `<div class="ln h n${l.n}${l.nova ? ' hn' : ''}${l.xo != null || l.no ? ' hed' : ''}" data-k="h:${i}" id="h-${i}"${l.xo != null ? ` title="Título editado. Original: ${esc(l.xo)}"` : l.nova ? ' title="Título incluído por você"' : ''}><div class="c">${esc(l.x)}</div>${APP.lei && !APP.lei.virtual ? '<button class="bMnH" title="Editar, inserir ou excluir título (ou dois cliques no título)" aria-label="Opções do título"></button>' : ''}</div>`;
  const cls = ['ln', 'a'];
  if (l.rv) cls.push('rv'); if (ud.est[l.id]) cls.push('est'); if (ud.alt[l.id]) cls.push('alt');
  if (l.t === 'x' || l.t === 'p') cls.push('xa');
  const caixa = `<div class="${cls.join(' ')}" data-k="${esc(l.id)}" id="${domId(l.id)}">`;
  if (soCaixa) return caixa + '</div>';
  const c = ud.c[l.id] || {};
  const sp = Object.assign({}, ud.sp[l.id] || {});
  // visão geral da lei: não há texto de lei; a anotação ocupa também a coluna do texto
  if (l.id === '_geral') { const i = cols.findIndex(x => x.k === 'txt'); const prox = cols[i + 1]; if (i >= 0 && prox && prox.k !== 'art') { sp.txt = 0; sp[prox.k] = (sp[prox.k] || 1) + 1; } }
  let cel = '', pula = 0, antes = 0;
  cols.forEach((col, ci) => {
    if (pula) { pula--; return; }
    if (l.id === '_geral' && col.k === 'txt' && sp.txt === 0) { antes = 1; return; }
    const span = sp[col.k] ? Math.min(sp[col.k], cols.length - ci + antes) : 1;
    if (span > 1) pula = span - 1 - antes;
    antes = 0;
    const cl = span > 1 ? ' sp' + span : '';
    if (col.k === 'art') {
      const st = ud.st[l.id] || 0;
      cel += `<div class="c art${cl}"><div class="rot">${esc(l.r || '')}</div>${l.rb ? `<div class="rub${/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(l.rb) ? ' dt' : ''}">${esc(l.rb)}</div>` : ''}${l.og && window.Assuntos ? Assuntos.origemHTML(l) : ''}${window.Etq ? Etq.html(l.id) : ''}${window.Emendas && l.t === 'a' ? Emendas.selo(l) : ''}
        <div class="estr" title="Relevância">${[1, 2, 3].map(n => `<button data-st="${n}" class="${st >= n ? '' : 'v'}" title="${n} estrela${n > 1 ? 's' : ''}">★</button>`).join('')}</div>
        <div class="ops">${l.t === 'a' ? `<label title="Marcar como estudado"><input type="checkbox" class="cEst"${ud.est[l.id] ? ' checked' : ''}></label>` : ''}<button class="bLer" title="Ler em voz alta a partir daqui">▶</button><button class="bMn" title="Mais opções">⋮</button></div></div>`;
    } else if (col.k === 'txt') {
      cel += `<div class="c txt${cl}" data-k="txt">${c.txt != null ? c.txt : APP.textoLinha(l)}</div>`;
    } else {
      cel += `<div class="c ed${cl}" data-k="${col.k}" data-vazio="${esc(APP.nomeCol(col))}…">${c[col.k] || ''}</div>`;
    }
  });
  return caixa + cel + '</div>';
};
APP.insHTML = function (ins, soCaixa) {
  const ud = APP.ud, cols = APP.cols();
  if (ins.k === 'mapa') {
    if (soCaixa) return `<div class="ln m" data-k="u:${ins.id}" data-ins="${ins.id}"></div>`;
    const mp = ud.mapas[ins.id] || {};
    return `<div class="ln m" data-k="u:${ins.id}" data-ins="${ins.id}"><div class="c"><div class="mtt"><span>🗺 ${esc(mp.titulo || 'Mapa mental')}</span><button class="bt me-abre" data-mapa="${ins.id}">✎ editar mapa</button><button class="bt bMn" title="Mais opções">⋮</button></div><div class="dwrap">${mp.svg || '<p class="mini">Mapa vazio — clique em “editar mapa”.</p>'}</div></div></div>`;
  }
  if (soCaixa) return `<div class="ln u" data-k="u:${ins.id}" data-ins="${ins.id}"></div>`;
  const c = ud.c['u:' + ins.id] || {};
  const sp = ud.sp['u:' + ins.id] || {};
  let cel = '', pula = 0;
  cols.forEach((col, ci) => {
    if (pula) { pula--; return; }
    const span = sp[col.k] ? Math.min(sp[col.k], cols.length - ci) : 1;
    if (span > 1) pula = span - 1;
    const cl = span > 1 ? ' sp' + span : '';
    if (col.k === 'art') cel += `<div class="c art${cl}"><div class="rot">${esc(c.rot || 'nota')}</div>${window.Etq ? Etq.html('u:' + ins.id) : ''}<div class="ops"><button class="bMn" title="Mais opções">⋮</button></div></div>`;
    else cel += `<div class="c ed${cl}" data-k="${col.k}" data-vazio="${esc(APP.nomeCol(col))}…">${c[col.k] || ''}</div>`;
  });
  return `<div class="ln u" data-k="u:${ins.id}" data-ins="${ins.id}">${cel}</div>`;
};
/* remissões do texto oficial (js/remissoes.js): os links para os artigos citados e, na mesma lei, os artigos citados */
const remCache = new WeakMap();
APP.remDe = function (id, doc) {
  const meta = APP.leis[id];
  if (!window.Remissoes || !doc || !doc.linhas || !meta || meta.custom || meta.pk || !Remissoes.LEIS.has(id)) return null;
  let r = remCache.get(doc.linhas);
  if (!r) { r = Remissoes.analisa(id, doc.linhas, { tem: x => !!(APP.leis[x] && !APP.leis[x].virtual), ano: Remissoes.anoDe(meta.nome), anoLei: x => APP.leis[x] ? Remissoes.anoDe(APP.leis[x].nome) : 0 }); remCache.set(doc.linhas, r); }
  return r;
};
APP.desenhaLei = function () {
  const lei = APP.lei, meta = APP.leis[lei.id], ud = APP.ud;
  /* a estrutura com as suas mudanças (títulos e rótulos), por cima do texto guardado */
  if (window.Emendas) Emendas.rubricas(lei);
  if (!lei.virtual && window.Estr) { if (!lei._orig) lei._orig = lei.linhas; lei.linhas = Estr.aplica(lei._orig, ud); }
  APP.remAtual = lei.virtual ? null : APP.remDe(lei.id, lei);
  const cor = APP.corLei(lei.id);
  document.documentElement.style.setProperty('--dcs', cor);
  document.body.classList.add('em-lei');
  document.body.classList.toggle('sem-notas', !CFG.notas);
  document.body.classList.toggle('sem-revogados', !CFG.revogados);
  $('#tTit').textContent = meta.nome;
  if (window.Nav) Nav.atualiza({ pag: 'lei', lei: lei.id });
  document.title = meta.nome + ' — Leis em Tabelas';
  APP.aplicaCols();
  const cols = APP.cols();
  const arts = lei.linhas.filter(l => l.t === 'a');
  const alterados = Object.keys(ud.alt).filter(k => arts.some(a => a.id === k));
  const cab = window.Estr ? Estr.cab(lei.id) : { epi: lei.epi, ementa: lei.ementa };
  let h = lei.virtual && window.Assuntos ? Assuntos.cab(lei, cor) : `<section class="cartao lei-cab" style="--dc:${cor}"><h1>${esc(meta.nome)}<button class="bt ico lei-ed" id="bLeiNome" title="Editar o nome, a ${lei.rotulo || APP.ehTabelaPropria() ? 'descrição' : 'epígrafe e a ementa'}" aria-label="Editar o nome"></button></h1>
    ${cab.epi ? `<p class="epi">${esc(cab.epi)}</p>` : ''}${cab.ementa ? `<p class="ementa">${esc(cab.ementa)}</p>` : ''}${window.Emendas ? Emendas.cab(lei) : ''}
    <div class="meta"><span>${arts.length} ${lei.rotulo || 'artigos'}${arts.filter(a => a.rv).length ? ` (${arts.filter(a => a.rv).length} revogados ou vetados)` : ''}</span>
    <span>· ${lei.pk ? 'material importado em pacote, versão de ' + dataBR(lei.col || meta.col) : 'texto oficial de ' + dataBR(lei.col || meta.col) + (lei.local ? ' (atualizado neste aparelho)' : '') + (Atualiza.conferida(lei.id) > (lei.col || meta.col || '') ? '; conferido no Portal em ' + dataBR(Atualiza.conferida(lei.id)) + ', sem mudança' : '')}</span>
    ${lei.url ? `<span>· <a href="${esc(lei.url)}" target="_blank" rel="noopener">abrir no Portal da Legislação ↗</a></span>` : ''}</div>
    <div class="acoes">${lei.pk ? '' : `<button class="bt" id="bLeiAtualiza" title="Atualiza o texto desta lei pelo Portal da Legislação">⟳ Atualizar texto</button>
    <button class="bt" id="bLeiColar" title="Cola o texto copiado do Portal para atualizar esta lei">⎘ Colar texto do Portal</button>`}
    ${typeof Prec !== 'undefined' && Prec.ehTabela(lei) ? (Prec.ehTJSC(lei)
      ? `<button class="bt" id="bPrecStj" title="${Prec.tipoTJSC(lei) === 'sumulas' ? 'Confere na página de súmulas do TJSC as súmulas novas, as revogadas e as de redação alterada' : 'Confere na tabela do NUGEPNAC do TJSC os temas novos, os que ganharam tese ou mudaram de situação e os cancelados'}">⟳ Conferir no TJSC</button>`
      : Prec.ehSumSTJ(lei)
      ? `<button class="bt" id="bPrecStj" title="Confere na base de súmulas do STJ as súmulas novas, as canceladas e as de redação revista">⟳ Súmulas novas do STJ</button>`
      : Prec.ehSumSTF(lei)
      ? `<button class="bt" id="bPrecStj" title="Confere na pesquisa de jurisprudência do STF as súmulas que ainda não estão na tabela e as que passaram a constar como canceladas, revogadas, superadas ou alteradas">⟳ Conferir no STF</button>`
      : Prec.ehSV(lei)
      ? `<button class="bt" id="bPrecStj" title="Procura no portal do STF súmulas vinculantes que ainda não estão na tabela e súmulas canceladas, publicadas ou com a redação revista">⟳ Súmulas novas do STF</button>`
      : Prec.trib(lei) === 'STF'
      ? `<button class="bt" id="bPrecStj" title="Procura no portal do STF temas de repercussão geral que ainda não estão na tabela, temas que ganharam tese e temas cancelados">⟳ Temas novos do STF</button>`
      : `<button class="bt" id="bPrecStj" title="Procura no site do STJ temas repetitivos que ainda não estão na tabela, temas que ganharam tese e temas cancelados ou revisados">⟳ Temas novos do STJ</button>`) : ''}
    ${typeof Prec !== 'undefined' && Prec.ordenavel(lei) ? `<button class="bt" id="bNovoTema" title="Incluir à mão ${Prec.uni(lei).um} nesta tabela; ${Prec.uni(lei).ele} entra no assunto escolhido, na ordem numérica">＋ Incluir ${Prec.uni(lei).s}</button>` : ''}
    <button class="bt" id="bLeiEtq" title="Todas as suas etiquetas e as linhas marcadas com cada uma (em todas as leis e tabelas)">🏷 Etiquetas</button>
    <button class="bt" id="bLeiCols" title="Colunas desta lei">▥ Colunas</button>
    <button class="bt" id="bLeiGeral" title="Anotação geral sobre a lei, no alto da tabela">✎ Anotação geral</button>
    <button class="bt" id="bLeiMapa" title="Mapa mental no alto da tabela">🗺 Mapa mental</button>
    <button class="bt" id="bLeiRec" title="Abre ou fecha, de uma vez, todos os textos recolhidos (▸) das anotações e julgados desta lei">▸ Abrir recolhidos</button>
    <button class="bt" id="bLeiImp" title="Imprimir ou salvar em PDF">⎙ Imprimir</button>
    <button class="bt" id="bLeiWord" title="Baixar a lei com as anotações em Word">⤓ Word</button></div>
    ${lei.aviso ? `<p class="aviso-alt">${esc(lei.aviso)}</p>` : ''}
    ${alterados.length ? `<p class="aviso-alt">O texto de ${alterados.length} ${alterados.length > 1 ? (lei.rotulo || 'artigos') : (lei.rotulo ? lei.rotulo.replace(/s$/, '') : 'artigo')} mudou na última atualização: ${alterados.slice(0, 30).map(k => `<a href="#/lei/${lei.id}/${encodeURIComponent(k)}">${esc((arts.find(a => a.id === k) || {}).r || k)}</a>`).join(', ')}${alterados.length > 30 ? '…' : ''}. A marca some quando você clica em “visto” no artigo. <button class="bt" id="bAltVisto">Marcar todos como vistos</button></p>` : ''}
  </section>`;
  h += `<div id="tab" style="--dc:${cor}"><div class="ln cab">${cols.map((c, i) => `<div class="c" data-ci="${i}"><span class="cn">${esc(APP.nomeCol(c))}</span><button class="cm" data-ci="${i}" title="Opções da coluna">⌄</button>${i < cols.length - 1 ? `<span class="rz" data-ci="${i}" title="Arraste para mudar a largura"></span>` : ''}</div>`).join('')}</div>`;
  const seq = APP.sequencia(lei, ud);
  const partes = seq.map(x => x.ins ? APP.insHTML(x.ins, true) : x.orf ? APP.linhaHTML(x.l, -1, true).replace('class="ln a', 'class="ln a orf') : APP.linhaHTML(x.l, x.i, true));
  h += partes.join('') + '</div>';
  $('#main').innerHTML = h; Folga.novas(seq);
  const qL = $('#qLei'); if (qL) qL.placeholder = APP.ehTabelaPropria() ? 'Buscar nesta tabela' : 'Buscar nesta lei';
  APP.linhas = lei.linhas;
  if (window.Vinc) Vinc.pinta();
  Lugar.estimaDepois();
  APP.sumario();
  APP.observa();
  APP.mostraProgresso();
  if ($('#bLeiAtualiza')) $('#bLeiAtualiza').onclick = () => Atualiza.portal([lei.id]);
  if ($('#bLeiColar')) $('#bLeiColar').onclick = () => Atualiza.dialogoColar(lei.id);
  const liga = (s, fn) => { const b = $(s); if (b) b.onclick = fn; };
  liga('#bLeiCols', () => Config.colunas(true));
  liga('#bLeiGeral', () => { if (!ud.c._geral) ud.c._geral = { an: '' }; APP.redesenhaMantendo(); setTimeout(() => { const r = document.getElementById(domId('_geral')); Folga.enche(r); const c = r && $('.c.ed', r); if (c) Editor.edita(c); }, 60); });
  liga('#bLeiMapa', () => Mapas.cria(null));
  liga('#bLeiImp', () => APP.imprimir());
  liga('#bPrecStj', () => Prec.abre(APP.lei.id));
  liga('#bNovoTema', () => APP.novoTema(APP.artAtual));
  liga('#bLeiEtq', () => Etq.abre());
  liga('#bLeiRec', () => {
    const r = Editor.recolhidos(document.getElementById('tab'));
    if (!r.n) { aviso('Não há textos recolhidos nesta lei. Para criar: edite a anotação e use “▸ Recolher”.', 'aviso'); return; }
    $('#bLeiRec').textContent = r.abrir ? '▾ Fechar recolhidos' : '▸ Abrir recolhidos';
  });
  liga('#bLeiWord', () => APP.exportaWord());
  liga('#bLeiNome', () => Estr.editaCab());
  const bv = $('#bAltVisto'); if (bv) bv.onclick = () => { ud.alt = {}; APP.salvaUD(); APP.redesenhaMantendo(); };
  if (lei.virtual && window.Assuntos) Assuntos.liga();
  if (window.PainelLei) PainelLei.reaplica();   // "só os artigos com a etiqueta" continua
};
/* tudo o que a tabela mostra, na ordem: títulos, artigos, linhas e mapas inseridos, visão geral e artigos que saíram do texto.
   Uma linha inserida fica junto de um artigo (antes, depois) ou de um título (antesH, depoisH: a chave do título);
   px é o artigo seguinte ao título, para ela não se perder se o título for excluído ou mudar no texto oficial. */
APP.sequencia = function (lei, ud) {
  const ls = lei.linhas, out = [], onde = {};
  const poe = (k, x) => (onde[k] = onde[k] || []).push(x);
  const ids = new Set(ls.filter(l => l.t !== 'h').map(l => l.id)); if (ud.c._geral) ids.add('_geral');
  const ks = (ud.ins || []).some(x => x.antesH || x.depoisH) && window.Estr ? (ls.some(l => l.hk) ? ls.map(l => l.hk) : Estr.chaves(ls)) : [];
  const hks = new Set(ks.filter(Boolean));
  (ud.ins || []).forEach(x => {
    if (x.antesH || x.depoisH) { const h = x.antesH || x.depoisH; if (hks.has(h)) poe((x.antesH ? 'aH ' : 'dH ') + h, x); else poe(x.px && ids.has(x.px) ? 'a ' + x.px : 'topo', x); return; }
    const alvo = x.antes || x.depois;
    poe(alvo === '_topo' || !ids.has(alvo) ? 'topo' : (x.antes ? 'a ' : 'd ') + alvo, x);      // artigo que não existe mais: vai para o alto
  });
  const tira = k => (onde[k] || []).forEach(x => out.push({ ins: x }));
  tira('topo');
  if (ud.c._geral) { tira('a _geral'); out.push({ l: { t: 'x', id: '_geral', r: 'Visão geral' }, i: -1 }); tira('d _geral'); }
  ls.forEach((l, i) => { const [a, d] = l.t === 'h' ? ['aH ' + ks[i], 'dH ' + ks[i]] : ['a ' + l.id, 'd ' + l.id]; tira(a); out.push({ l, i }); tira(d); });
  // anotações de artigos que deixaram de existir no texto atual
  Object.keys(ud.orf || {}).forEach(k => { if (!ids.has(k)) out.push({ l: { t: 'x', id: k, r: ud.orf[k].r + ' (não existe mais no texto atual)', h: ud.orf[k].h || '' }, i: -1, orf: 1 }); });
  return out;
};
APP.redesenhaMantendo = function () {
  if (window.Editor && Editor.cel) Editor.conclui();            // o que se está escrevendo é gravado antes de a tabela ser refeita
  const at = APP.artAtual, lug = Lugar.captura();
  Lugar.guardaAlturas();
  APP.desenhaLei();
  if (CFG.qFiltra && Busca.termo && Busca.termo.length >= 2 && $('#qLei') && $('#qLei').value.trim() === Busca.termo) Busca.faz(Busca.termo, true); // filtro da busca continua
  Lugar.repoe(lug); APP.artAtual = at; APP.marcaSumario(at);
};

/* ---------------- sumário (como no Portal da Legislação) ---------------- */
let abaSum = 'art';
/* lista comprida de artigos: só os links perto do que se vê na lista ficam montados; os outros são blocos vazios da mesma altura.
   Tudo o que aparece num link (anotação, estudado, vínculos, artigo atual) é refeito dos dados quando o bloco volta */
const SumL = { it: [], vis: [], bl: [], de: new Map(), lk: null, fora: null, h: 26, io: null };
const SUM_N = 40;
SumL.on = () => !!(SumL.bl.length && SumL.bl[0].isConnected);
SumL.monta = function (itens, lk) { SumL.it = itens; SumL.lk = lk; SumL.poe(null); };
SumL.poe = function (fora) {
  const lista = $('#sumLista'); if (SumL.io) SumL.io.disconnect();
  SumL.fora = fora; SumL.vis = fora ? SumL.it.filter(l => !fora.has(String(l.id))) : SumL.it;
  SumL.de = new Map(SumL.vis.map((l, i) => [String(l.id), Math.floor(i / SUM_N)]));
  const n = Math.max(1, Math.ceil(SumL.vis.length / SUM_N));
  lista.innerHTML = Array.from({ length: n }, (_, i) => `<div class="sum-bl" data-b="${i}" style="height:${SumL.h * Math.min(SUM_N, SumL.vis.length - i * SUM_N)}px"></div>`).join('');
  SumL.bl = [...lista.children];
  SumL.io = new IntersectionObserver(es => es.forEach(e => { const i = +e.target.dataset.b; if (e.isIntersecting) SumL.enche(i); else SumL.esvazia(i); }), { root: lista, rootMargin: '700px 0px' });
  SumL.bl.forEach(b => SumL.io.observe(b));
};
SumL.enche = function (i) {
  const b = SumL.bl[i]; if (!b || b.firstChild) return;
  const ls = SumL.vis.slice(i * SUM_N, (i + 1) * SUM_N);
  b.innerHTML = ls.map(SumL.lk).join(''); b.style.height = '';
  if (window.Vinc) Vinc.pintaSumario(Vinc._alvos, b);
  const on = APP.artAtual && b.querySelector(`a[data-id="${CSS.escape(APP.artAtual)}"]`); if (on) on.classList.add('on');
  const h = b.offsetHeight / ls.length; if (h > 5 && Math.abs(h - SumL.h) > .5 && !SumL.medida) { SumL.medida = true; SumL.h = h; SumL.bl.forEach((x, j) => { if (!x.firstChild) x.style.height = h * Math.min(SUM_N, SumL.vis.length - j * SUM_N) + 'px'; }); }
};
SumL.esvazia = function (i) {
  const b = SumL.bl[i]; if (!b || !b.firstChild || b.contains(document.activeElement)) return;
  const h = b.offsetHeight; if (!h) return; b.style.height = h + 'px'; b.textContent = '';
};
APP.sumario = function () {
  const lei = APP.lei, ud = APP.ud;
  /* abas "Etiquetas" e "Precedentes": só onde fazem sentido (não na tabela por assunto; precedentes não numa tabela de precedentes) */
  const ab = window.PainelLei ? PainelLei.abas(lei) : { etq: false, prec: false };
  ['etq', 'prec'].forEach(a => { const b = $(`#sum .abas button[data-aba="${a}"]`); if (b) b.hidden = !ab[a]; });
  if ((abaSum === 'etq' || abaSum === 'prec') && !ab[abaSum]) { abaSum = 'art'; $$('#sum .abas button').forEach(x => x.classList.toggle('on', x.dataset.aba === 'art')); }
  if (lei.virtual && window.Assuntos) { Assuntos.sumario(abaSum); return; }
  const bEst = $('#sum .abas button[data-aba="est"]'); if (bEst && bEst.textContent !== 'Estrutura') bEst.textContent = 'Estrutura';
  const arts = lei.linhas.filter(l => l.t !== 'h');
  $('#sumTit').textContent = `Sumário (${lei.linhas.filter(l => l.t === 'a').length} ${lei.rotulo || 'artigos'})`;
  const ord = typeof Prec !== 'undefined' && Prec.ordenavel(lei);
  const rot = lei.rotulo ? lei.rotulo.charAt(0).toUpperCase() + lei.rotulo.slice(1) : 'Artigos';
  const bArt = $('#sum .abas button[data-aba="art"]'); if (bArt && bArt.textContent !== rot) bArt.textContent = rot;
  const ir = $('#irArt'), ex = !ord ? 0 : arts.some(l => Prec.temasDa(l.r).includes(701)) ? 701 : (Prec.temasDa((arts.find(l => Prec.temasDa(l.r).length) || {}).r)[0] || 1);
  if (ir) ir.placeholder = !lei.rotulo ? 'Ir para o art. (ex.: 5, 1.358-A)' : lei.rotulo === 'temas' ? `Ir para o tema (ex.: ${ex || 701})` : lei.rotulo === 'súmulas' ? `Ir para a súmula (ex.: ${arts.some(l => Prec.temasDa(l.r).includes(13)) ? 13 : ex || 1})` : lei.rotulo === 'enunciados' ? `Ir para o enunciado (ex.: ${arts.some(l => Prec.temasDa(l.r).includes(13)) ? 13 : ex || 1})` : `Ir para (número ou rótulo)`;
  if (abaSum === 'etq' || abaSum === 'prec') { PainelLei.desenha(abaSum); return; }
  const lk = l => `<a href="#/lei/${lei.id}/${encodeURIComponent(l.id)}" data-id="${esc(l.id)}" class="${l.rv ? 'rv' : ''}">${l.rb && window.Emendas && Emendas.eh(lei.id) ? `<span class="s-r">${esc(l.r || l.id)}</span><small class="s-rb">${esc(l.rb)}</small>` : esc(l.r || l.id)}${ud.c[l.id] && Object.values(ud.c[l.id]).some(v => v) ? '<span class="an" title="tem anotação"></span>' : ''}${ud.est[l.id] ? '<span class="ok">✓</span>' : ''}</a>`;
  let h = '';
  if (abaSum === 'est' && window.Emendas && Emendas.eh(lei.id) && !lei.linhas.some(l => l.t === 'h')) h = Emendas.estrutura(lei.id, arts, lk);
  else if (abaSum === 'art') {
    const its = ord ? arts.slice().sort(Prec.cmpRot) : arts;
    if (its.length > 150 && 'IntersectionObserver' in window) {
      SumL.monta(its, lk); if (document.querySelector('#tab > .ln.fora')) Busca.sumarioFiltro();
      if (APP.artAtual) APP.marcaSumario(APP.artAtual, true); return;
    }
    h = its.map(lk).join('');
  }
  else {
    const pilha = [{ n: 0, html: '' }];
    const fecha = () => { const t = pilha.pop(); pilha[pilha.length - 1].html += t.abre + t.html + '</div></details>'; };
    lei.linhas.forEach((l, i) => {
      if (l.t === 'h') {
        while (pilha.length > 1 && pilha[pilha.length - 1].n >= l.n) fecha();
        pilha.push({ n: l.n, abre: `<details class="n${l.n}${l.nova ? ' hn' : ''}${l.xo != null || l.no ? ' hed' : ''}" data-h="${i}"><summary data-h="${i}">${esc(l.x)}${lei.virtual ? '' : `<button class="sEd" data-h="${i}" title="Editar, inserir ou excluir título" aria-label="Editar título"></button>`}</summary><div>`, html: '' });
      } else pilha[pilha.length - 1].html += lk(l);
    });
    while (pilha.length > 1) fecha();
    h = pilha[0].html;
    if (!lei.virtual && window.Estr) { const nm = Estr.nMudancas(ud); h += `<p class="mini est-dica">Para mudar a estrutura: ✎ ao lado do título aqui, ou ⋮ (ou dois cliques) no título da tabela.${nm ? ` <button class="est-desfaz" title="Volta os títulos e rótulos originais">↺ Desfazer as ${nm} mudança${nm > 1 ? 's' : ''}</button>` : ''}</p>`; }
  }
  $('#sumLista').innerHTML = h || `<p class="mini" style="padding:10px">Sem ${esc(lei.rotulo || 'artigos')}.</p>`;
  if (window.Vinc) Vinc.pintaSumario();
  if (document.querySelector('#tab > .ln.fora')) Busca.sumarioFiltro();
  if (APP.artAtual) APP.marcaSumario(APP.artAtual, true);
};
APP.marcaSumario = function (id, rolar) {
  const lista = $('#sumLista'); if (!lista) return;
  const a0 = $('a.on', lista); if (a0) a0.classList.remove('on');
  if (SumL.on() && SumL.de.has(String(id))) SumL.enche(SumL.de.get(String(id)));
  const a = lista.querySelector(`a[data-id="${CSS.escape(id)}"]`);
  if (!a) return;
  a.classList.add('on');
  if (abaSum === 'est') { let d = a.parentElement && a.parentElement.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }
  if (rolar !== false && !lista.matches(':hover')) {
    const r = a.getBoundingClientRect(), rl = lista.getBoundingClientRect();
    if (r.top < rl.top + 20 || r.bottom > rl.bottom - 20) lista.scrollTop += (r.top - rl.top) - rl.height / 2;
  }
};
/* o artigo que está no alto da tela: procurado ao rolar, em poucas contas (um observador em cada uma das milhares de linhas pesava em todo quadro) */
let tObs = 0;
APP.observa = function () {
  if (tObs) return;
  tObs = setTimeout(() => {
    tObs = 0; if (!APP.lei || !$('#tab')) return;
    if (Lugar.preso()) { APP.observa(); return; }      // a página ainda está indo para o lugar
    const id = Lugar.artigoNoAlto(); if (id && id !== APP.artAtual) { APP.artAtual = id; APP.marcaSumario(id); APP.lembra(); }
  }, 110);
};
window.addEventListener('scroll', () => { if (APP.lei) APP.observa(); }, { passive: true });
APP.lembra = deb(() => { if (APP.lei) { const l = APP.artAtual && APP.lei.linhas.find(x => x.id === APP.artAtual); CFG.ultima = { lei: APP.lei.id, art: APP.artAtual, r: l && l.r ? String(l.r).replace(/<[^>]+>/g, '').trim().slice(0, 40) : '' }; salvaCfg(true); } }, 1200);
APP.vaiPara = function (id, inicial) {
  let el = document.getElementById(domId(id));
  if (!el) {
    // aceita "5", "art 5", "1358a", "1.358-A", "1,794", "adct 3" e artigo dentro de grupo revogado
    const alvo = APP.achaArt(APP.lei.linhas, id);
    if (alvo) el = document.getElementById(domId(alvo));
  }
  if (!el) { aviso((APP.lei.rotulo === 'temas' ? 'Tema não encontrado nesta tabela: ' : APP.lei.rotulo === 'súmulas' ? 'Súmula não encontrada nesta tabela: ' : APP.lei.rotulo === 'enunciados' ? 'Enunciado não encontrado nesta tabela: ' : APP.lei.rotulo ? 'Não encontrado nesta tabela: ' : 'Artigo não encontrado nesta lei: ') + id, 'aviso'); return false; }
  if (el.classList.contains('fora')) { if (window.PainelLei) PainelLei.solta(true); Busca.filtro(false, false); } // escondida pelo filtro da busca ou da etiqueta
  if (el.classList.contains('rv') && !CFG.revogados) { document.body.classList.remove('sem-revogados'); }
  Lugar.fixa((window.Emendas && Emendas.mira(el)) || el, () => parseInt(getComputedStyle(document.documentElement).getPropertyValue('--topo')) + 46);   // corrige enquanto as linhas de cima ganham a altura real
  el.classList.remove('alvo'); void el.offsetWidth; el.classList.add('alvo');
  APP.artAtual = el.dataset.k; APP.marcaSumario(el.dataset.k); APP.lembra();
  if (window.matchMedia('(max-width:1020px)').matches) document.body.classList.remove('sum-aberto');
  void inicial;
  return true;
};
APP.vizinho = function (d) {
  const rows = $$('#tab .ln.a').filter(r => r.offsetParent !== null);
  let i = rows.findIndex(r => r.dataset.k === APP.artAtual);
  if (i < 0) i = 0; else i = Math.max(0, Math.min(rows.length - 1, i + d));
  const r = rows[i]; if (r) { history.replaceState(null, '', `#/lei/${APP.lei.id}/${encodeURIComponent(r.dataset.k)}`); APP.vaiPara(r.dataset.k); }
};
APP.mostraProgresso = function () {
  if (!APP.lei) return;
  const arts = APP.lei.linhas.filter(l => l.t === 'a' && !l.rv);
  const e = arts.filter(a => APP.ud.est[a.id]).length;
  const p = arts.length ? Math.round(100 * e / arts.length) : 0;
  $('#sumProg').innerHTML = `<span>${p}% estudado (${e} de ${arts.length})</span><i><b style="width:${p}%"></b></i>`;
};

/* ---------------- interações na tabela ---------------- */
APP.linhaDe = el => el && el.closest && el.closest('#tab .ln');
APP.chave = row => row.dataset.k;
document.addEventListener('change', e => {
  const cb = e.target.closest && e.target.closest('input.cEst');
  if (!cb) return;
  const row = APP.linhaDe(cb); const id = row.dataset.k;
  if (cb.checked) APP.ud.est[id] = hoje(); else delete APP.ud.est[id];
  row.classList.toggle('est', cb.checked);
  const a = $(`#sumLista a[data-id="${CSS.escape(id)}"]`);
  if (a) { const ok = $('.ok', a); if (cb.checked && !ok) a.insertAdjacentHTML('beforeend', '<span class="ok">✓</span>'); if (!cb.checked && ok) ok.remove(); }
  APP.salvaUD(); APP.mostraProgresso();
});
document.addEventListener('click', e => {
  const t = e.target;
  if (!t.closest) return;
  const st = t.closest('#tab .estr button');
  if (st) { const row = APP.linhaDe(st); const id = row.dataset.k; const n = +st.dataset.st; const cur = APP.ud.st[id] || 0; if (cur === n) delete APP.ud.st[id]; else APP.ud.st[id] = n; if (APP.ud.stPk) delete APP.ud.stPk[id]; $$('.estr button', row).forEach(b => b.classList.toggle('v', (APP.ud.st[id] || 0) < +b.dataset.st)); APP.salvaUD(); return; }
  const ler = t.closest('#tab .bLer');
  if (ler) { Voz.lerDe(APP.linhaDe(ler)); return; }
  const mn = t.closest('#tab .bMn');
  if (mn) { APP.menuLinha(APP.linhaDe(mn), mn); return; }
  const cm = t.closest('#tab .ln.cab .cm');
  if (cm) { APP.menuColuna(+cm.dataset.ci, cm); return; }
  const lk = t.closest('#sumLista a');
  if (lk && lk.dataset.id && !lk.dataset.as) { e.preventDefault(); history.replaceState(null, '', lk.getAttribute('href')); APP.vaiPara(lk.dataset.id); return; }
  const vinc = t.closest('#tab .c.ed a[href^="#/lei/"]');
  if (vinc && !t.closest('[contenteditable=true]')) { /* deixa a rota cuidar */ return; }
  if (!t.closest('#menu')) Menu.fecha();
});
/* largura das colunas: arrastar o divisor do cabeçalho */
document.addEventListener('pointerdown', e => {
  const rz = e.target.closest && e.target.closest('#tab .rz');
  if (!rz) return;
  e.preventDefault();
  const ci = +rz.dataset.ci; const cols = JSON.parse(JSON.stringify(APP.cols()));
  const cab = $('#tab .ln.cab'); const cels = $$('.c', cab);
  const larg = cels.map(c => c.getBoundingClientRect().width);
  const x0 = e.clientX, lug = Lugar.captura();
  const mover = ev => {
    const dx = ev.clientX - x0;
    const a = Math.max(48, larg[ci] + dx), b = Math.max(48, larg[ci + 1] - dx);
    const tot = larg.reduce((s, v) => s + v, 0);
    const novos = larg.slice(); novos[ci] = a; novos[ci + 1] = b;
    const frTot = novos.filter((_, i) => cols[i].k !== 'art').reduce((s, v) => s + v, 0);
    cols.forEach((c, i) => { c.w = c.k === 'art' ? Math.round(novos[i]) : +(novos[i] / frTot * (cols.length - 1) * 2).toFixed(2); });
    void tot;
    const tpl = cols.map(c => c.k === 'art' ? Math.max(56, c.w) + 'px' : Math.max(0.3, c.w) + 'fr').join(' ');
    document.documentElement.style.setProperty('--cols', tpl); Lugar.repoe(lug, true);
  };
  const solta = () => {
    window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', solta); Lugar.estima(); Lugar.repoe(lug);
    if (APP.ud.cols) { APP.ud.cols = cols; APP.salvaUD(); } else { CFG.cols = cols; salvaCfg(); }
  };
  window.addEventListener('pointermove', mover); window.addEventListener('pointerup', solta);
});

/* ---------------- menus ---------------- */
const Menu = {
  abre(itens, ancora) {
    const m = $('#menu');
    m.innerHTML = itens.map((it, i) => it === '-' ? '<hr>' : it.tit ? `<div class="tit">${esc(it.tit)}</div>` : `<button data-i="${i}"${it.off ? ' disabled' : ''}>${it.ico ? `<span>${it.ico}</span>` : ''}${esc(it.t)}</button>`).join('');
    m.classList.add('on');
    const r = ancora.getBoundingClientRect();
    const w = m.offsetWidth, h = m.offsetHeight;
    let x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left));
    let y = r.bottom + 4; if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 4);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    $$('button[data-i]', m).forEach(b => b.onclick = ev => { ev.stopPropagation(); Menu.fecha(); const it = itens[+b.dataset.i]; it.fn && it.fn(); });
  },
  fecha() { $('#menu').classList.remove('on'); },
};
APP.menuLinha = function (row, ancora) {
  const k = row.dataset.k, ud = APP.ud;
  const ehIns = k.startsWith('u:');
  const ehMapa = row.classList.contains('m');
  const l = APP.lei.linhas.find(x => x.id === k);
  const cols = APP.cols();
  const itens = [];
  if (!ehIns && l) {
    itens.push({ tit: l.r || '' });
    itens.push({ ico: '▶', t: 'Ler em voz alta a partir daqui', fn: () => Voz.lerDe(row) });
    itens.push({ ico: '⧉', t: 'Copiar o artigo com a referência', fn: () => APP.copiaArtigo(k) });
    itens.push({ ico: '🔗', t: 'Copiar o link deste artigo', fn: () => { APP.copia(location.href.split('#')[0] + (l.og ? `#/lei/${l.og}/${encodeURIComponent(l.oid)}` : `#/lei/${APP.lei.id}/${encodeURIComponent(k)}`)); } });
    if (l.og && window.Assuntos) itens.push({ ico: '↗', t: `Abrir na tabela de origem (${Assuntos.nomeOrigem(l)})`, fn: () => { location.hash = `#/lei/${l.og}/${encodeURIComponent(l.oid)}`; } });
    itens.push('-');
  }
  if (!ehMapa && window.Etq) {
    const nt = Etq.daLinha(k).length;
    itens.push({ ico: '🏷', t: l && l.og ? `Etiquetas desta linha (${nt}) — o assunto vem delas…` : nt ? `Etiquetas desta linha (${nt})…` : 'Pôr etiquetas nesta linha (palavras para achá-la depois)…', fn: () => Etq.edita(k) });
    itens.push('-');
  }
  if (!row.classList.contains('orf')) {
    itens.push({ ico: '＋', t: 'Inserir linha de anotação acima', fn: () => APP.insereLinha(row, 'antes') });
    itens.push({ ico: '＋', t: 'Inserir linha de anotação abaixo', fn: () => APP.insereLinha(row, 'depois') });
    itens.push({ ico: '🗺', t: 'Inserir mapa mental abaixo', fn: () => Mapas.cria(row, 'depois') });
  }
  if (ehIns) {
    itens.push('-');
    itens.push({ ico: '↑', t: ehMapa ? 'Subir este mapa' : 'Subir esta linha', fn: () => APP.moveLinha(row, -1) });
    itens.push({ ico: '↓', t: ehMapa ? 'Descer este mapa' : 'Descer esta linha', fn: () => APP.moveLinha(row, 1) });
    itens.push({ ico: '↕', t: `Levar ${ehMapa ? 'este mapa' : 'esta linha'} para antes de outro artigo…`, fn: () => APP.moveMapa(k.slice(2)) });
  }
  if (!ehMapa) {
    itens.push('-');
    const sp = ud.sp[k] || {};
    const editaveis = cols.map((c, i) => [c, i]).filter(([c]) => c.k !== 'art' && (c.k !== 'txt' || ehIns));
    editaveis.forEach(([c, i]) => {
      const prox = cols[i + 1];
      if (prox && !sp[c.k] && prox.k !== 'art' && (prox.k !== 'txt' || ehIns)) itens.push({ ico: '⊟', t: `Mesclar “${c.n}” com “${prox.n}”`, fn: () => APP.mescla(k, c.k, prox.k) });
      if (sp[c.k]) itens.push({ ico: '⊞', t: `Separar as células mescladas de “${c.n}”`, fn: () => { delete sp[c.k]; if (!Object.keys(sp).length) delete ud.sp[k]; APP.salvaUD(); APP.redesenhaMantendo(); } });
    });
  }
  if (!ehIns && l && l.t === 'a') {
    itens.push('-');
    const tabelaPropria = APP.ehTabelaPropria();
    itens.push({ ico: '✎', t: tabelaPropria ? `Editar o texto (${APP.nomeCol({ k: 'txt', n: COLS0[1].n }).toLowerCase()}) desta linha` : 'Editar o texto da lei neste artigo', fn: () => Editor.edita($('.c.txt', row), true) });
    if (tabelaPropria && !APP.lei.virtual) itens.push({ ico: '#', t: 'Corrigir o número (rótulo) e a data desta linha', fn: () => APP.mudaRotulo(k) });
    if (!tabelaPropria && !APP.lei.virtual && window.Estr) {
      itens.push({ ico: '#', t: 'Corrigir o rótulo desta linha (ex.: Art. 5º) e o subtítulo', fn: () => Estr.rotulo(k) });
      if (ud.rt && ud.rt[k]) itens.push({ ico: '↺', t: 'Voltar ao rótulo original', fn: () => Estr.rotuloOriginal(k) });
    }
    if (!APP.lei.virtual && window.Estr && !(typeof Prec !== 'undefined' && Prec.ordenavel(APP.lei))) itens.push({ ico: '§', t: 'Inserir título acima deste artigo (capítulo, seção…)', fn: () => { const ant = [...APP.lei.linhas.slice(0, APP.lei.linhas.findIndex(x => x.id === k))].reverse().find(x => x.t === 'h'); Estr.insere({ antes: k }, ant ? ant.n : 4); } });
    if (typeof Prec !== 'undefined' && Prec.ordenavel(APP.lei)) {
      const u = Prec.uni(APP.lei);
      itens.push({ ico: '↕', t: 'Mudar de assunto (corrigir a estrutura)…', fn: () => APP.mudaAssunto(k) });
      itens.push({ ico: '＋', t: `Incluir ${u.um} nesta tabela (no assunto desta linha)`, fn: () => APP.novoTema(k) });
      if (l.add) itens.push({ ico: '✕', t: `Excluir ${u.este} (incluíd${u.o} neste aparelho)`, fn: () => APP.excluiTema(k) });
    }
    if (ud.c[k] && ud.c[k].txt != null) itens.push({ ico: '↺', t: APP.ehTabelaPropria() ? 'Voltar ao texto original' : 'Voltar ao texto oficial', fn: () => { delete ud.c[k].txt; APP.salvaUD(); APP.redesenhaMantendo(); } });
    if (ud.alt[k]) itens.push({ ico: '✓', t: 'Marcar a alteração do texto como vista', fn: () => { delete ud.alt[k]; APP.salvaUD(); row.classList.remove('alt'); } });
    if (Canetas.temNaLinha(k)) itens.push({ ico: '⌫', t: 'Tirar todas as canetas deste artigo', fn: () => Canetas.limpaLinha(k) });
  }
  if (ehIns || row.classList.contains('orf') || k === '_geral') {
    itens.push('-');
    if (ehIns && !ehMapa) itens.push({ ico: '✎', t: 'Dar um rótulo a esta linha', fn: () => { const v = prompt('Rótulo da linha (aparece na coluna do artigo):', (ud.c[k] || {}).rot || 'nota'); if (v != null) { ud.c[k] = ud.c[k] || {}; ud.c[k].rot = v.trim() || 'nota'; APP.salvaUD(); APP.redesenhaMantendo(); } } });
    itens.push({ ico: '✕', t: ehMapa ? 'Excluir este mapa mental' : 'Excluir esta linha', fn: () => APP.excluiLinha(row) });
  }
  Menu.abre(itens, ancora);
};
/* tabela de pacote ou incluída por você (não é texto oficial de lei): pode editar a coluna do meio com dois cliques e corrigir o rótulo */
APP.ehTabelaPropria = () => !!(APP.lei && (APP.lei.pk || (APP.leis[APP.lei.id] || {}).custom) && !APP.lei.url);
APP.mudaRotulo = function (k) {
  const l = APP.lei.linhas.find(x => x.id === k); if (!l) return;
  const u = typeof Prec !== 'undefined' ? Prec.uni(APP.lei) : { P: 'Tema' };
  Dlg.abre('Corrigir o número (rótulo)', `<label class="lin">Rótulo <input type="text" id="rtR" value="${esc(l.r || '')}" style="flex:1" placeholder="ex.: ${u.P} ${u.P === 'Tema' ? 701 : 13}"></label>
    <label class="lin">Data ou subtítulo <input type="text" id="rtB" value="${esc(l.rb || '')}" style="width:160px" placeholder="ex.: 23/2/2015"></label>
    <p class="mini">Aparece na primeira coluna e no sumário. Nas tabelas de precedentes, escreva “${u.P} N”${u.P === 'Tema' ? ' (ou “Temas N e M”)' : ''}, para que a busca de ${u.p} nov${u.o}s reconheça a linha.${l.rOrig ? ` Original: “${esc(l.rOrig)}”.` : ''}</p>
    <p class="mini" id="rtErr" style="color:#b03a2e;display:none"></p>`,
    [{ t: 'Cancelar' }, { t: 'Salvar', pri: true, fn: async () => {
      const r = $('#rtR').value.trim().replace(/\s+/g, ' '), rb = $('#rtB').value.trim().replace(/^0?(\d{1,2})\/0?(\d{1,2})\/(\d{4})$/, '$1/$2/$3');
      if (!r) { const p = $('#rtErr'); p.textContent = 'Escreva o rótulo.'; p.style.display = ''; return false; }
      const c = await DB.get('leis', APP.lei.id); const doc = c && c.doc; if (!doc) { aviso('Não encontrei esta tabela neste aparelho.', 'erro'); return; }
      const ld = doc.linhas.find(x => x.id === k); if (!ld) return;
      if (ld.r !== r && !ld.rOrig) ld.rOrig = ld.r;
      ld.r = r; if (rb) ld.rb = rb; else delete ld.rb; ld.upd = hoje();
      const moveu = typeof Prec !== 'undefined' && Prec.ordenavel(doc) && Prec.ordena(doc);
      await DB.put('leis', APP.lei.id, Object.assign({}, c, { doc }));
      APP.lei = Object.assign({}, doc, { id: APP.lei.id }); APP.redesenhaMantendo(); APP.sumario();
      if (moveu) setTimeout(() => APP.vaiPara(k), 60);
      const tms = typeof Prec !== 'undefined' ? Prec.temasDa(r) : [];
      const dup = doc.linhas.filter(x => x.t === 'a' && x.id !== k && tms.length && Prec.temasDa(x.r).some(t => tms.includes(t)));
      aviso(dup.length ? `Rótulo salvo. Atenção: ${dup.length > 1 ? 'há outras linhas' : 'há outra linha'} com ${u.o === 'a' ? 'a mesma' : 'o mesmo'} ${u.s} (${dup.map(x => x.r + (x.rb ? ', ' + x.rb : '')).join('; ')}).` : 'Rótulo salvo.', dup.length ? 'aviso' : 'ok', 8000);
    } }]);
  setTimeout(() => { const i = $('#rtR'); if (i) { i.focus(); i.select(); } }, 50);
};
/* caminho de títulos ([[nível, título], ...]) do grupo em que está a linha */
APP.grupoDe = function (linhas, k) {
  const cam = [];
  for (const l of linhas) {
    if (l.t === 'h') { while (cam.length && cam[cam.length - 1][0] >= l.n) cam.pop(); cam.push([l.n, l.x]); }
    else if (l.id === k) return cam.slice();
  }
  return [];
};
/* grupos (caminhos de títulos) da tabela como estão guardados, com os nomes que você deu aos títulos para mostrar */
APP.gruposDe = function (lei) {
  const base = lei._orig || lei.linhas, ks = window.Estr ? Estr.chaves(base) : [], hd = (APP.ud && APP.ud.hd) || {};
  const grupos = [], nomes = [], cam = [], camN = [];
  base.forEach((l, i) => { if (l.t === 'h') { while (cam.length && cam[cam.length - 1][0] >= l.n) { cam.pop(); camN.pop(); } cam.push([l.n, l.x]); camN.push((hd[ks[i]] || {}).x || l.x); grupos.push(cam.slice()); nomes.push(camN.slice()); } });
  return { grupos, nomes, base };
};
APP.novoTema = function (k) {
  const lei = APP.lei; if (!lei) return;
  const { grupos, nomes, base } = APP.gruposDe(lei);
  const atual = JSON.stringify(k ? APP.grupoDe(base, k) : []);
  const ops = grupos.map((g, i) => `<option value="${i}"${JSON.stringify(g) === atual ? ' selected' : ''}>${esc(nomes[i].join(' › '))}</option>`).join('');
  const u = Prec.uni(lei), sv = u.P !== 'Tema', en = u.P === 'Enunciado';
  Dlg.abre(`Incluir ${u.um}`, `<label class="lin">Número <input type="text" id="ntN" style="width:120px" placeholder="ex.: ${en ? 752 : sv ? 64 : 1350}" inputmode="numeric"></label>
    <label class="lin">${en ? 'Jornada' : 'Data'} <input type="text" id="ntB" style="width:140px" placeholder="ex.: ${en ? 'XI Jornada' : '18/12/2026'}"></label>
    <label class="lin">Assunto <select id="ntG" style="flex:1;max-width:100%">${ops}</select></label>
    <label class="lin" style="align-items:flex-start">${en ? 'Texto' : sv ? 'Enunciado' : 'Tese'} <textarea id="ntT" rows="6" style="flex:1" placeholder="Texto ${sv ? 'do enunciado' : 'da tese'} (pode editar depois com dois cliques)"></textarea></label>
    <p class="mini">${u.o === 'a' ? 'A' : 'O'} ${u.s} entra no assunto escolhido, na ordem numérica.${Prec.ehTabela(lei) ? ` Para incluir ${u.p} de uma vez, direto do site do tribunal, use “⟳ ${esc(Prec.ehTJSC(lei) ? 'Conferir no TJSC' : Prec.ehSumSTJ(lei) ? 'Súmulas novas do STJ' : Prec.ehSumSTF(lei) ? 'Conferir no STF' : Prec.ehSV(lei) ? 'Súmulas novas do STF' : Prec.trib(lei) === 'STF' ? 'Temas novos do STF' : 'Temas novos do STJ')}”.` : ''}</p>
    <p class="mini" id="ntErr" style="color:#b03a2e;display:none"></p>`,
    [{ t: 'Cancelar' }, { t: 'Incluir', pri: true, fn: async () => {
      const err = t => { const p = $('#ntErr'); p.textContent = t; p.style.display = ''; return false; };
      const nb = $('#ntN').value.trim().replace(/^(temas?|s[úu]mulas?(\s+vinculantes?)?|sv|enunciados?)\s*/i, '');
      if (!/^\d{1,3}(?:\.\d{3})*$|^\d+$/.test(nb)) return err(`Escreva o número ${en ? 'do enunciado (só o número, ex.: 752)' : sv ? 'da súmula (só o número, ex.: 64)' : 'do tema (só o número, ex.: 1350)'}.`);
      const n = parseInt(nb.replace(/\./g, ''), 10);
      const tese = $('#ntT').value.trim(); if (!tese) return err(en ? 'Escreva o texto do enunciado.' : sv ? 'Escreva o enunciado.' : 'Escreva a tese (ou um resumo dela).');
      const c = await DB.get('leis', lei.id); const doc = c && c.doc; if (!doc) { aviso('Não encontrei esta tabela neste aparelho.', 'erro'); return; }
      const ja = doc.linhas.filter(l => l.t === 'a' && Prec.temasDa(l.r).includes(n));
      if (ja.length && !confirm(`A tabela já tem ${u.o} ${u.P} ${n} (${ja.map(l => APP.grupoDe(lei.linhas, l.id).map(x => x[1]).join(' › ')).join('; ')}). Incluir outra linha com ele no assunto escolhido?`)) return false;
      const id = 'm' + n + '-' + Date.now().toString(36);
      const g = grupos[+$('#ntG').value] || [];
      const linha = { t: 'a', id, r: u.P + ' ' + n, h: tese.split(/\n\s*\n|\n/).map(x => x.trim()).filter(Boolean).map(x => '<p>' + esc(x) + '</p>').join(''), add: hoje(), grp: g };
      const rb = $('#ntB').value.trim().replace(/^0?(\d{1,2})\/0?(\d{1,2})\/(\d{4})$/, '$1/$2/$3'); if (rb) linha.rb = rb;
      if (en) linha.stj = { sit: 'vigente' };
      Prec.poeNoGrupo(doc, linha, g); Prec.ordena(doc); doc.col = hoje();
      Prec.selo(doc, linha, '');
      await DB.put('leis', lei.id, Object.assign({}, c, { doc, local: true }));
      const reg = (CFG.custom || []).find(x => x.id === lei.id); if (reg) { reg.n = doc.linhas.filter(l => l.t === 'a').length; salvaCfg(); }
      APP.lei = Object.assign({}, doc, { id: lei.id }); APP.redesenhaMantendo(); APP.sumario();
      setTimeout(() => { history.replaceState(null, '', `#/lei/${lei.id}/${encodeURIComponent(id)}`); APP.vaiPara(id); }, 60);
      aviso(`${u.P} ${n} incluíd${u.o}.`, 'ok');
    } }]);
  setTimeout(() => { const i = $('#ntN'); if (i) i.focus(); }, 50);
};
/* tabela de precedentes: levar a linha para outro assunto (ou para um assunto novo); vale também depois de reimportar o pacote */
APP.mudaAssunto = function (k) {
  const lei = APP.lei; if (!lei) return;
  const l = lei.linhas.find(x => x.id === k); if (!l) return;
  const { grupos, nomes, base } = APP.gruposDe(lei);
  const atual = APP.grupoDe(base, k), atualJ = JSON.stringify(atual);
  const nTopo = grupos.length ? Math.min(...grupos.map(g => g[0][0])) : 3;
  const materias = grupos.filter(g => g.length === 1), nomesM = nomes.filter((g, i) => grupos[i].length === 1);
  const ops = grupos.map((g, i) => `<option value="${i}"${JSON.stringify(g) === atualJ ? ' selected' : ''}>${esc('\u00a0\u00a0'.repeat(g.length - 1) + nomes[i].join(' › '))}</option>`).join('');
  const opsM = materias.map((g, i) => `<option value="${i}"${atual.length && g[0][1] === atual[0][1] ? ' selected' : ''}>${esc(nomesM[i][0])}</option>`).join('');
  Dlg.abre(`Mudar de assunto — ${l.r || k}`, `<p class="mini">Assunto atual: <b>${esc(APP.grupoDe(lei.linhas, k).map(x => x[1]).join(' › ') || '(sem assunto)')}</b></p>
    <label class="lin">Levar para <select id="maG" style="flex:1;max-width:100%">${ops}</select></label>
    <p class="mini" style="margin-top:12px">Ou crie um assunto novo:</p>
    <label class="lin">Matéria <select id="maM" style="flex:1;max-width:100%">${opsM}</select></label>
    <label class="lin">Assunto novo <input type="text" id="maN" style="flex:1" placeholder="ex.: Saúde pública"></label>
    <p class="mini">A linha entra no assunto escolhido, na ordem numérica, com tudo o que você anotou nela. O assunto que ficar vazio some da tabela. A mudança continua se você reimportar o pacote.</p>`,
    [{ t: 'Cancelar' }, { t: 'Mudar', pri: true, fn: async () => {
      const novo = $('#maN').value.trim().replace(/\s+/g, ' ');
      let destino;
      if (novo) { const m = materias[+$('#maM').value]; destino = m ? [m[0], [m[0][0] + 1, novo]] : [[nTopo, novo]]; }
      else destino = grupos[+$('#maG').value];
      if (!destino || JSON.stringify(destino) === atualJ) return;
      const c = await DB.get('leis', lei.id); const doc = c && c.doc; if (!doc) { aviso('Não encontrei esta tabela neste aparelho.', 'erro'); return; }
      const i = doc.linhas.findIndex(x => x.id === k); if (i < 0) return;
      const [ld] = doc.linhas.splice(i, 1);
      ld.grp = destino; ld.mov = hoje(); ld.upd = hoje();
      Prec.poeNoGrupo(doc, ld, destino); Prec.ordena(doc); doc.col = hoje();
      await DB.put('leis', lei.id, Object.assign({}, c, { doc, local: true }));
      APP.lei = Object.assign({}, doc, { id: lei.id }); APP.redesenhaMantendo(); APP.sumario();
      setTimeout(() => APP.vaiPara(k), 60);
      aviso(`${l.r || 'Linha'} agora em: ${APP.grupoDe(APP.lei.linhas, k).map(x => x[1]).join(' › ')}.`, 'ok', 6000);
    } }]);
};
APP.excluiTema = async function (k) {
  const lei = APP.lei; const l = lei.linhas.find(x => x.id === k); if (!l || !l.add) return;
  if (!confirm(`Excluir a linha “${l.r}” desta tabela, com o que estiver escrito nela?`)) return;
  const c = await DB.get('leis', lei.id); const doc = c && c.doc; if (!doc) return;
  doc.linhas = doc.linhas.filter(x => x.id !== k);
  await DB.put('leis', lei.id, Object.assign({}, c, { doc }));
  const reg = (CFG.custom || []).find(x => x.id === lei.id); if (reg) { reg.n = doc.linhas.filter(x => x.t === 'a').length; salvaCfg(); }
  delete APP.ud.c[k]; delete APP.ud.alt[k]; delete APP.ud.est[k];
  if (APP.ud.tg && APP.ud.tg[k] && window.Etq) await Etq.esquece(lei.id, k);
  APP.salvaUD();
  APP.lei = Object.assign({}, doc, { id: lei.id }); APP.redesenhaMantendo(); APP.sumario();
  aviso('Linha excluída.', 'ok');
};
/* põe a linha ou o mapa inserido (ins) logo antes ou logo depois de uma linha da tabela (artigo, título, outra linha inserida ou visão geral) */
APP.poeJunto = function (ins, row, lado) {
  const ud = APP.ud, k = row.dataset.k, antes = lado === 'antes';
  ud.ins = ud.ins.filter(x => x !== ins);
  ['antes', 'depois', 'antesH', 'depoisH', 'px'].forEach(f => { delete ins[f]; });
  if (ins.pk) ins.movido = 1;                       // mapa de pacote mudado de lugar: reimportar não o devolve
  if (k.startsWith('u:')) {
    const i = ud.ins.findIndex(x => 'u:' + x.id === k), x = ud.ins[i];
    ['antes', 'depois', 'antesH', 'depoisH', 'px'].forEach(f => { if (x[f]) ins[f] = x[f]; });
    ud.ins.splice(antes ? i : i + 1, 0, ins); return;
  }
  if (k.startsWith('h:')) {
    const i = +k.slice(2), ls = APP.lei.linhas; const prox = ls.slice(i).find(l => l.t !== 'h');
    ins[antes ? 'antesH' : 'depoisH'] = Estr.chave(i); if (prox) ins.px = prox.id;
  } else ins[antes ? 'antes' : 'depois'] = k;
  if (antes) ud.ins.push(ins); else ud.ins.unshift(ins);      // a mais próxima da linha: a última das de cima, a primeira das de baixo
};
APP.novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
APP.insereLinha = function (row, lado) {
  if (window.Editor && Editor.cel) Editor.conclui();
  const ins = { id: APP.novoId(), k: 'nota' };
  APP.poeJunto(ins, row, lado); APP.salvaUD();
  const nova = APP.elDe(APP.insHTML(ins));
  Lugar.mantendo(() => { row[lado === 'antes' ? 'before' : 'after'](nova); });
  Lugar.mostra(nova);
  const cel = $('.c.ed', nova); if (cel) Editor.edita(cel);
};
APP.elDe = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
/* sobe ou desce uma linha ou um mapa inserido, passando por artigos e títulos */
APP.moveLinha = function (row, d) {
  const ins = APP.ud.ins.find(x => 'u:' + x.id === row.dataset.k); if (!ins) return;
  if (window.Editor && Editor.cel) Editor.conclui();
  let v = row; do v = d < 0 ? v.previousElementSibling : v.nextElementSibling; while (v && !v.classList.contains('cab') && !v.offsetParent);
  if (!v || v.classList.contains('cab') || v.classList.contains('orf')) { aviso(d < 0 ? 'A linha já está no alto da tabela.' : 'A linha já está no fim da tabela.', 'aviso'); return; }
  APP.poeJunto(ins, v, d < 0 ? 'antes' : 'depois'); APP.salvaUD();
  const y = row.getBoundingClientRect().top;
  v[d < 0 ? 'before' : 'after'](row);
  Lugar.fixa(row, Math.min(Math.max(y, Lugar.teto() + 10), window.innerHeight - 160));
  row.classList.remove('alvo'); void row.offsetWidth; row.classList.add('alvo');
};
APP.moveMapa = function (iid) {
  const ud = APP.ud; const ins = ud.ins.find(x => x.id === iid); if (!ins) return;
  const v = prompt(`Colocar ${ins.k === 'mapa' ? 'o mapa' : 'esta linha'} antes de qual artigo? (ex.: 5, 1.358-A; deixe em branco para o alto da tabela)`, '');
  if (v == null) return;
  const alvo = APP.idDoArtigo(v);
  if (v.trim() && !alvo) { aviso('Artigo não encontrado nesta lei: ' + v, 'aviso'); return; }
  ['depois', 'antesH', 'depoisH', 'px'].forEach(f => { delete ins[f]; }); ins.antes = alvo || '_topo'; if (ins.pk) ins.movido = 1;
  ud.ins = ud.ins.filter(x => x !== ins); ud.ins.push(ins);
  APP.salvaUD(); APP.redesenhaMantendo();
  const r = document.querySelector(`#tab .ln[data-k="u:${CSS.escape(iid)}"]`);
  if (r) { Lugar.fixa(r, () => Lugar.teto() + 60); r.classList.add('alvo'); }
};
/* "1,794", "1.794", "art. 1.358-A", "1358a", "5º, X", "ADCT 3" -> id do artigo ("1794", "1358-A", "5", "ADCT-3") */
APP.normArt = function (v) {
  let t = String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  t = t.replace(/^art(igo)?s?\.?\s*/i, '');
  let adct = /^adct/i.test(t); t = t.replace(/^adct[\s,.-]*(?:art(igo)?\.?\s*)?/i, '');
  const m = t.match(/^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:\s*[º°]|o(?![a-z]))?(?:\s*-\s*([a-z]{1,2}(?:\s*-\s*[a-z]{1,2})*)|([a-z]{1,2}(?:-[a-z]{1,2})*))?(?![a-z])/i);
  if (!m) return t.replace(/\s+/g, '');
  const suf = (m[2] || m[3] || '').replace(/\s+/g, '');
  return (adct ? 'ADCT-' : '') + String(parseInt(m[1].replace(/[.,]/g, ''), 10)) + (suf ? '-' + suf.toUpperCase() : '');
};
/* acha o artigo nas linhas de uma lei; devolve o id ou null
   (na CF os artigos do ADCT têm id "3~2"; "ADCT 3" ou "ADCT-3" levam a eles) */
APP.achaArt = function (linhasTodas, v) {
  const linhas = (linhasTodas || []).filter(l => l.t !== 'h');
  const ids = new Set(linhas.map(l => String(l.id)));
  const bruto = String(v || '').trim(); if (!bruto) return '';
  if (ids.has(bruto)) return bruto;
  /* link antigo para a segunda versão de um artigo ("12~2") que passou a ter uma só ("12", Lei 12.965) */
  if (/^[^~]+~2$/.test(bruto) && ids.has(bruto.slice(0, -2))) return bruto.slice(0, -2);
  const n = APP.normArt(bruto);
  const adct = /^ADCT-/.test(n), base = n.replace(/^ADCT-/, '');
  const cands = adct ? [n, base + '~2'] : [n, n.replace(/-/g, '')];
  for (const c of cands) if (ids.has(c)) return c;
  /* artigo que só existe no ADCT (CF, "art. 92-A do ADCT"): o id não tem "~2" ("92-A"), mas fica depois do título do ADCT */
  if (adct && ids.has(base)) {
    const iT = (linhasTodas || []).findIndex(l => l.t === 'h' && /DISPOSI[ÇC][ÕO]ES\s+CONSTITUCIONAIS\s+TRANSIT/i.test(l.x || ''));
    if (iT >= 0 && (linhasTodas || []).findIndex(l => l.t !== 'h' && String(l.id) === base) > iT) return base;
  }
  if (!adct) {
    const nr = semAcento(bruto).replace(/^art(igo)?s?\.?\s*/, '').replace(/[º°.,\s]/g, '');
    const l = linhas.find(x => !/~/.test(x.id) && semAcento(x.r || '').replace(/^art(igo)?s?\.?\s*/, '').replace(/[º°.,\s]/g, '') === nr);
    if (l) return l.id;
  }
  // tabela de temas ou de súmulas: "701", "tema 701", "1.249", "súmula 13", "sv 13" levam à linha; "resp 1.366.721" ao rótulo que o contém
  if (linhas.some(x => /^\s*(Temas?|S[úu]mulas?|Enunciados?)\b/i.test(x.r || ''))) {
    const nb = semAcento(bruto).replace(/^(temas?|sumulas?(\s+vinculantes?)?|sv|enunciados?|en\.?)\s*(n[ºo°.]*\s*)?/, '');
    if (/^\d{1,3}(?:\.\d{3})*$|^\d+$/.test(nb)) {
      const t = parseInt(nb.replace(/\./g, ''), 10);
      const l = linhas.find(x => typeof Prec !== 'undefined' && Prec.temasDa(x.r).includes(t)); if (l) return l.id;
    }
    const nz = semAcento(bruto).replace(/[^a-z0-9]/g, '');
    if (nz.length >= 3) { const l = linhas.find(x => semAcento(x.r || '').replace(/[^a-z0-9]/g, '').includes(nz)); if (l) return l.id; }
    return null;
  }
  // artigo dentro de um grupo revogado ("Arts. 112 a 115")
  const num = parseInt(base, 10); if (isNaN(num)) return null;
  const g = linhas.find(x => (adct ? /~2$/.test(x.id) || /^ADCT /.test(x.r || '') : !/~/.test(x.id)) && /^(ADCT )?Arts\./.test(x.r || '') && (() => { const ns = (x.r.match(/\d[\d.]*/g) || []).map(y => parseInt(y.replace(/\./g, ''), 10)); return / a /.test(x.r) ? num >= ns[0] && num <= ns[ns.length - 1] : ns.includes(num); })());
  return g ? g.id : null;
};
/* o mesmo, para qualquer lei (carrega o texto se for outra lei) */
APP.resolveArt = async function (lei, v) {
  const doc = (APP.lei && APP.lei.id === lei) ? APP.lei : await APP.docDe(lei);
  return APP.achaArt(doc.linhas, v);
};
APP.idDoArtigo = function (v) { return APP.lei ? APP.achaArt(APP.lei.linhas, v) || null : null; };
APP.excluiLinha = function (row) {
  const k = row.dataset.k, ud = APP.ud;
  const temTexto = ud.c[k] && Object.values(ud.c[k]).some(v => v && String(v).replace(/<(?!img)[^>]+>/g, '').trim());
  if ((temTexto || row.classList.contains('m')) && !confirm('Excluir esta linha e o que estiver escrito nela?')) return;
  if (k.startsWith('u:')) { const id = k.slice(2); ud.ins = ud.ins.filter(x => x.id !== id); delete ud.mapas[id]; }
  delete ud.c[k]; delete ud.sp[k]; delete ud.orf[k];
  if (ud.tg && ud.tg[k] && window.Etq) Etq.esquece(APP.lei.id, k);
  APP.salvaUD();
  if (window.Editor && Editor.cel && row.contains(Editor.cel)) { Editor.cel.textContent = ''; Editor.conclui(); delete ud.c[k]; }
  if (k.startsWith('u:')) { Lugar.mantendo(() => row.remove()); return; }
  APP.redesenhaMantendo();
};
APP.mescla = function (k, a, b) {
  const ud = APP.ud; const c = ud.c[k] = ud.c[k] || {};
  if (c[b] && String(c[b]).replace(/<(?!img)[^>]+>/g, '').trim()) c[a] = (c[a] || '') + c[b];
  delete c[b];
  const cols = APP.cols(); const ia = cols.findIndex(x => x.k === a), ib = cols.findIndex(x => x.k === b);
  const sp = ud.sp[k] = ud.sp[k] || {};
  sp[a] = (sp[a] || 1) + (sp[b] || 1) + (ib - ia - 1); delete sp[b];
  APP.salvaUD(); APP.redesenhaMantendo();
};
APP.menuColuna = function (ci, ancora) {
  const cols = APP.cols(), c = cols[ci];
  const propria = !!APP.ud.cols;
  const altera = fn => { const novo = JSON.parse(JSON.stringify(cols)); fn(novo); if (propria) APP.ud.cols = novo; else CFG.cols = novo; propria ? APP.salvaUD() : salvaCfg(); APP.redesenhaMantendo(); };
  const itens = [{ tit: c.n + (propria ? ' (só nesta lei)' : ' (todas as leis)') }];
  if (c.k !== 'art' && c.k !== 'txt') itens.push({ ico: '✎', t: 'Renomear a coluna', fn: () => { const v = prompt('Nome da coluna:', c.n); if (v && v.trim()) altera(n => { n[ci].n = v.trim(); }); } });
  itens.push({ ico: '⇠', t: 'Inserir coluna à esquerda', fn: () => { const v = prompt('Nome da nova coluna:', 'Nova coluna'); if (v && v.trim()) altera(n => n.splice(ci === 0 ? 1 : ci, 0, { k: 'x' + APP.novoId(), n: v.trim(), w: 1.6 })); } });
  itens.push({ ico: '⇢', t: 'Inserir coluna à direita', fn: () => { const v = prompt('Nome da nova coluna:', 'Nova coluna'); if (v && v.trim()) altera(n => n.splice(ci + 1, 0, { k: 'x' + APP.novoId(), n: v.trim(), w: 1.6 })); } });
  if (ci > 1) itens.push({ ico: '◂', t: 'Mover para a esquerda', fn: () => altera(n => { const [x] = n.splice(ci, 1); n.splice(ci - 1, 0, x); }) });
  if (ci > 0 && ci < cols.length - 1) itens.push({ ico: '▸', t: 'Mover para a direita', fn: () => altera(n => { const [x] = n.splice(ci, 1); n.splice(ci + 1, 0, x); }) });
  if (c.k !== 'art' && c.k !== 'txt') itens.push({ ico: '✕', t: 'Excluir a coluna', fn: () => { if (confirm(`Excluir a coluna “${c.n}”${propria ? ' desta lei' : ' de todas as leis'}? O que foi escrito nela fica guardado e volta se você criar de novo uma coluna com o mesmo nome.`)) altera(n => n.splice(ci, 1)); } });
  itens.push('-');
  itens.push({ ico: '↔', t: 'Larguras iguais', fn: () => altera(n => n.forEach(x => { if (x.k !== 'art') x.w = 2; })) });
  if (propria) itens.push({ ico: '↺', t: 'Usar as colunas padrão (de todas as leis)', fn: () => { APP.ud.cols = null; APP.salvaUD(); APP.redesenhaMantendo(); } });
  else itens.push({ ico: '◧', t: 'Colunas próprias só para esta lei', fn: () => { APP.ud.cols = JSON.parse(JSON.stringify(cols)); APP.salvaUD(); aviso('Agora esta lei tem colunas próprias.', 'ok'); } });
  Menu.abre(itens, ancora);
};

/* ---------------- copiar ---------------- */
APP.copia = async function (txt, html) {
  try {
    if (html && window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([txt], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
    else await navigator.clipboard.writeText(txt);
    aviso('Copiado.', 'ok');
  } catch (e) { prompt('Copie o texto:', txt); }
};
APP.referencia = id => { const l = APP.lei.linhas.find(x => x.id === id); return `${l ? l.r : id} — ${APP.leis[(l && l.og) || APP.lei.id].nome}`; };
APP.copiaArtigo = function (id) {
  const l = APP.lei.linhas.find(x => x.id === id); if (!l) return;
  const h = (APP.ud.c[id] && APP.ud.c[id].txt) || l.h;
  const d = document.createElement('div'); d.innerHTML = h; d.querySelectorAll('.nt').forEach(x => x.remove());
  const txt = `${l.r} ${Parser.ws(d.innerText || d.textContent)}\n(${APP.leis[APP.lei.id].nome})`;
  APP.copia(txt, `<p><b>${esc(l.r)}</b> ${d.innerHTML}</p><p>(${esc(APP.leis[APP.lei.id].nome)})</p>`);
};

/* ---------------- busca nesta lei ---------------- */
const Busca = { marcas: [], i: -1, termo: '' };
Busca.limpa = function () {
  $$('#tab mark.bs').forEach(m => { const p = m.parentNode; m.replaceWith(...m.childNodes); p.normalize(); });
  if ($('#tab > .ln.fora')) Lugar.mantendo(() => { $$('#tab > .ln.fora').forEach(el => el.classList.remove('fora')); });
  $$('#sumLista a.fora').forEach(el => el.classList.remove('fora')); if (SumL.on() && SumL.fora) SumL.poe(null);
  Busca.marcas = []; Busca.i = -1; $('#qCont').textContent = '';
  Folga.agenda();
};
/* filtro: só as linhas em que o termo aparece (e os títulos delas) */
Busca.filtro = function (on, refaz) {
  if (on != null) { CFG.qFiltra = !!on; salvaCfg(); }
  const b = $('#qFiltra'); if (b) { b.classList.toggle('on', !!CFG.qFiltra); b.setAttribute('aria-pressed', CFG.qFiltra ? 'true' : 'false'); }
  if (refaz === false) { Busca.aplicaFiltro(); return; }
  if (Busca.termo) Busca.faz(Busca.termo);
};
Busca.aplicaFiltro = function () {
  const todos = $$('#tab > .ln:not(.cab)');
  todos.forEach(el => el.classList.remove('fora'));
  $$('#sumLista a.fora').forEach(a => a.classList.remove('fora')); if (SumL.on() && SumL.fora) SumL.poe(null);
  if (!(CFG.qFiltra && Busca.termo && Busca.termo.length >= 2 && Busca.achou)) return;
  todos.forEach(el => { if (!el.classList.contains('h')) el.classList.toggle('fora', !el.querySelector('mark.bs')); });
  const nivel = el => +((el.className.match(/\bn(\d)\b/) || [])[1] || 9);
  todos.forEach((el, i) => {
    if (!el.classList.contains('h')) return;
    const n = nivel(el); let tem = false;
    for (let j = i + 1; j < todos.length; j++) {
      const x = todos[j];
      if (x.classList.contains('h')) { if (nivel(x) <= n) break; continue; }
      if (!x.classList.contains('fora')) { tem = true; break; }
    }
    el.classList.toggle('fora', !tem);
  });
  Busca.sumarioFiltro();
};
/* o sumário mostra só as linhas que o filtro deixou */
Busca.sumarioFiltro = function () {
  const fora = new Set($$('#tab > .ln.fora:not(.h)').map(el => el.dataset.k));
  if (SumL.on()) { if (fora.size || SumL.fora) SumL.poe(fora.size ? fora : null); if (APP.artAtual) APP.marcaSumario(APP.artAtual); return; }
  $$('#sumLista a[data-id]').forEach(a => a.classList.toggle('fora', fora.has(a.dataset.id)));
};
Busca.faz = function (termo, semRolar) {
  if (termo && window.PainelLei && PainelLei.filtro) PainelLei.solta();   // a busca por palavra substitui o filtro da etiqueta
  Busca.limpa(); Busca.termo = termo;
  if (!termo || termo.length < 2) return;
  const t = semAcento(termo);
  Folga.comTexto(t);
  const cels = $$('#tab .ln:not(.cab) .c.txt, #tab .ln:not(.cab) .c.ed, #tab .ln:not(.cab) .c.art .rot, #tab .ln:not(.cab) .c.art .tgs');
  cels.forEach(cel => {
    if (cel.isContentEditable) return;
    const w = document.createTreeWalker(cel, NodeFilter.SHOW_TEXT); const nos = []; let n;
    while ((n = w.nextNode())) nos.push(n);
    nos.forEach(tn => {
      const s = tn.nodeValue; const sa = semAcento(s); let pos = 0, idx; const frag = []; let achou = false;
      while ((idx = sa.indexOf(t, pos)) >= 0) { frag.push(document.createTextNode(s.slice(pos, idx))); const m = document.createElement('mark'); m.className = 'bs'; m.textContent = s.slice(idx, idx + t.length); frag.push(m); pos = idx + t.length; achou = true; }
      if (!achou) return;
      frag.push(document.createTextNode(s.slice(pos)));
      const p = tn.parentNode; frag.forEach(f => p.insertBefore(f, tn)); p.removeChild(tn);
    });
  });
  Busca.achou = !!$('#tab mark.bs');
  Busca.aplicaFiltro();
  Busca.marcas = $$('#tab mark.bs');
  const nl = CFG.qFiltra ? Busca.contaLinhas() : 0;
  $('#qCont').textContent = Busca.marcas.length ? `0 de ${Busca.marcas.length}${CFG.qFiltra ? ` · ${nl} linha${nl === 1 ? '' : 's'}` : ''}` : 'nada';
  if (Busca.marcas.length && !semRolar) Busca.vai(1);
};
Busca.vai = function (d) {
  if (!Busca.marcas.length) return;
  const a = Busca.marcas[Busca.i]; if (a) a.classList.remove('atual');
  Busca.i = (Busca.i + d + Busca.marcas.length) % Busca.marcas.length;
  const m = Busca.marcas[Busca.i]; m.classList.add('atual');
  for (let d = m.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
  const row = APP.linhaDe(m);
  if (row && row.classList.contains('rv') && !CFG.revogados) document.body.classList.remove('sem-revogados');
  Lugar.fixa(m, () => window.innerHeight / 3);
  const nl = CFG.qFiltra ? Busca.contaLinhas() : 0;
  $('#qCont').textContent = `${Busca.i + 1} de ${Busca.marcas.length}${CFG.qFiltra ? ` · ${nl} linha${nl === 1 ? '' : 's'}` : ''}`;
};
Busca.contaLinhas = () => $$('#tab > .ln:not(.cab):not(.h):not(.fora)').length;

/* ---------------- impressão e Word ---------------- */
APP.imprimir = function () {
  const cols = APP.cols();
  Dlg.abre('Imprimir ou salvar em PDF', `
    <section><h4>Colunas</h4>${cols.map((c, i) => `<label class="lin"><input type="checkbox" class="impCol" data-i="${i}" ${c.k === 'art' || c.k === 'txt' || true ? 'checked' : ''} ${c.k === 'art' ? 'disabled' : ''}> ${esc(APP.nomeCol(c))}</label>`).join('')}</section>
    <section><h4>Texto</h4><label class="lin"><input type="checkbox" id="impNotas" checked> notas de alteração (Redação dada pela…, Incluído pela…)</label>
    <label class="lin"><input type="checkbox" id="impRev" ${CFG.revogados ? 'checked' : ''}> artigos revogados e vetados</label>
    <label class="lin"><input type="checkbox" id="impRec" checked> abrir os textos recolhidos (▸) das anotações e julgados</label></section>
    <p class="mini">No diálogo de impressão do navegador, escolha “Salvar como PDF” para gerar o arquivo. A tabela sai em retrato; para colunas largas, escolha paisagem.</p>`,
    [{ t: 'Cancelar' }, { t: '⎙ Imprimir', pri: true, fn: () => {
      const sel = $$('.impCol').map(x => x.checked);
      const usadas = cols.filter((c, i) => sel[i] || c.k === 'art');
      const tpl = usadas.map(c => c.k === 'art' ? Math.max(56, c.w) + 'px' : Math.max(0.3, c.w) + 'fr').join(' ');
      const st = document.createElement('style'); st.id = 'impCss';
      st.textContent = '@media print{' + cols.map((c, i) => sel[i] || c.k === 'art' ? '' : `#tab .ln:not(.h):not(.m) > .c[data-k="${c.k}"], #tab .ln.cab > .c[data-ci="${i}"]{display:none!important}`).join('') + `#tab .ln:not(.h):not(.m){grid-template-columns:${tpl}!important}}`;
      document.head.appendChild(st);
      document.body.classList.toggle('imp-sem-notas', !$('#impNotas').checked);
      const rev = $('#impRev').checked; const antes = document.body.classList.contains('sem-revogados');
      document.body.classList.toggle('sem-revogados', !rev);
      Folga.segura();
      const fechados = $('#impRec').checked ? $$('#tab .c details:not([open])') : [];
      fechados.forEach(d => { d.open = true; });
      const fim = () => { Folga.libera(); fechados.forEach(d => { d.open = false; }); st.remove(); document.body.classList.remove('imp-sem-notas'); document.body.classList.toggle('sem-revogados', antes); window.removeEventListener('afterprint', fim); };
      window.addEventListener('afterprint', fim);
      setTimeout(async () => { if (window.Imagem) await Imagem.todas().catch(() => { }); window.print(); }, 60);
    } }]);
};
APP.exportaWord = async function () {
  const lei = APP.lei, meta = APP.leis[lei.id], cols = APP.cols(), ud = APP.ud;
  let h = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(meta.nome)}</title>
   <style>${window.Canetas ? Canetas.cssWord : ''}@page{size:29.7cm 21cm;margin:1.5cm}body{font-family:Cambria,serif;font-size:11pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:4px;vertical-align:top;text-align:justify}th{background:#dde6ee}.h td{background:#eef2f6;font-weight:bold;text-align:center}.nt{font-size:8pt;color:#777}.rs{margin:4pt 0 2pt}.rc{margin-left:14pt}.sb{font-family:Arial,sans-serif;font-size:7.5pt;font-weight:bold;color:#fff;background:#5f6b7a;padding:0 3pt}${((typeof Editor !== 'undefined' && Editor.SIMBOLOS) || []).map(([k, , , c]) => `.sb-${k}{background:${c}}`).join('')}</style></head><body>
   <h1 style="font-size:16pt">${esc(meta.nome)}</h1><p>${esc((window.Estr ? Estr.cab(lei.id) : lei).epi || '')}</p><p><i>${esc((window.Estr ? Estr.cab(lei.id) : lei).ementa || '')}</i></p><table><tr>${cols.map(c => `<th>${esc(APP.nomeCol(c, lei))}</th>`).join('')}</tr>`;
  const semRec = x => {
    if (!x || x.indexOf('<details') < 0) return x || '';
    const d = document.createElement('div'); d.innerHTML = x;
    [...d.querySelectorAll('details')].reverse().forEach(dt => {
      const s = dt.querySelector(':scope > summary'); const p = document.createElement('p'); p.className = 'rs';
      p.innerHTML = '▸ ' + (s ? s.innerHTML : ''); if (s) s.remove();
      const corpo = document.createElement('div'); corpo.className = 'rc'; corpo.append(...dt.childNodes);
      dt.replaceWith(p, corpo);
    });
    return d.innerHTML;
  };
  APP.sequencia(lei, ud).forEach(({ l, ins }) => {
    if (ins && ins.k === 'mapa') { h += `<tr class="h"><td colspan="${cols.length}"><i>Mapa mental: ${esc((ud.mapas[ins.id] || {}).titulo || 'sem título')} (veja na plataforma)</i></td></tr>`; return; }
    if (ins) { const c = ud.c['u:' + ins.id] || {}, sp = ud.sp['u:' + ins.id] || {}; let pula = 0; h += '<tr>' + cols.map((col, ci) => { if (pula) { pula--; return ''; } const n = sp[col.k] ? Math.min(sp[col.k], cols.length - ci) : 1; pula = n - 1; return `<td${n > 1 ? ` colspan="${n}"` : ''}>${col.k === 'art' ? `<i>${esc(c.rot || 'nota')}</i>` : semRec(c[col.k])}</td>`; }).join('') + '</tr>'; return; }
    if (l.t === 'h') { h += `<tr class="h"><td colspan="${cols.length}">${esc(l.x)}</td></tr>`; return; }
    const c = ud.c[l.id] || {};
    h += '<tr>' + cols.map(col => col.k === 'art' ? `<td><b>${esc(l.r)}</b>${l.rb ? '<br><i>' + esc(l.rb) + '</i>' : ''}</td>` : col.k === 'txt' ? `<td>${c.txt != null ? c.txt : l.h || ''}</td>` : `<td>${semRec(c[col.k])}</td>`).join('') + '</tr>';
  });
  h += '</table></body></html>';
  /* com imagens, vão no mesmo arquivo; a largura delas segue a da coluna (folha A4 deitada: 1.009 pontos de tela) */
  const pesos = cols.map(c => c.k === 'art' ? .35 : Math.max(.3, c.w)), soma = pesos.reduce((x, y) => x + y, 0);
  const b = window.Imagem && Imagem.temNo(h) ? await Imagem.paraWord(h, pesos.map(p => p / soma * 1009)) : new Blob(['\ufeff' + h], { type: 'application/msword' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = meta.nome.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 90) + ' (anotada).doc'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

/* ---------------- janela genérica ---------------- */
const Dlg = {
  abre(tit, corpo, botoes) {
    $('#dlgTit').textContent = tit; $('#dlgCorpo').innerHTML = corpo;
    const rod = $('#dlgRod'); rod.innerHTML = '';
    (botoes || [{ t: 'Fechar' }]).forEach(b => { const el = document.createElement('button'); el.className = 'bt' + (b.pri ? ' pri' : '') + (b.warn ? ' warn' : ''); el.textContent = b.t; el.onclick = async () => { if (b.fn) { const r = await b.fn(); if (r === false) return; } if (!b.fica) Dlg.fecha(); }; rod.appendChild(el); });
    rod.style.display = (botoes && !botoes.length) ? 'none' : '';
    $('#dlg').classList.add('on');
  },
  fecha() { $('#dlg').classList.remove('on'); },
};
$('#dlgX').onclick = () => Dlg.fecha();
$('#dlg').addEventListener('mousedown', e => { if (e.target.id === 'dlg') Dlg.fecha(); });

/* ---------------- cópia de segurança ---------------- */
APP.backup = async function () {
  const ud = await DB.tudo('ud');
  const leisLocais = {};
  const todas = await DB.tudo('leis');
  Object.entries(todas).forEach(([k, v]) => { if (v && (v.local || (APP.leis[k] && APP.leis[k].custom))) leisLocais[k] = v; });
  const pac = { app: 'leis-em-tabelas', v: 1, em: new Date().toISOString(), cfg: CFG, ud, leisLocais, imagens: window.Imagem ? await Imagem.paraCopia() : {} };
  const b = new Blob([JSON.stringify(pac)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `leis-em-tabelas-meus-dados-${hoje()}.json`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  CFG.bk = Date.now(); salvaCfg(); APP.pontoBackup();
};
APP.restaura = async function (arq, modo) {
  const txt = await arq.text(); let pac;
  try { pac = JSON.parse(txt); } catch (e) { throw new Error('o arquivo não é uma cópia válida'); }
  if (pac.app !== 'leis-em-tabelas' || !pac.ud) throw new Error('o arquivo não é uma cópia do Leis em Tabelas');
  if (window.Imagem) await Imagem.daCopia(pac.imagens);
  if (modo === 'substituir') { const atuais = await DB.tudo('ud'); for (const k of Object.keys(atuais)) await DB.del('ud', k); }
  for (const [k, v] of Object.entries(pac.ud)) {
    if (modo === 'substituir') { await DB.put('ud', k, v); continue; }
    const cur = await APP.udDe(k);
    const novo = Object.assign(udNovo(), cur);
    ['c', 'est', 'hl', 'mapas', 'alt', 'sp', 'st', 'orf', 'pk', 'hd', 'rt'].forEach(f => {
      Object.entries(v[f] || {}).forEach(([kk, vv]) => { if (f === 'c') novo.c[kk] = Object.assign({}, novo.c[kk] || {}, vv); else novo[f][kk] = vv; });
    });
    const ids = new Set(novo.ins.map(x => x.id)); (v.ins || []).forEach(x => { if (!ids.has(x.id)) novo.ins.push(x); });
    const idsH = new Set(novo.hn.map(x => x.id)); (v.hn || []).forEach(x => { if (!idsH.has(x.id)) novo.hn.push(x); });
    Object.entries(v.tg || {}).forEach(([kk, ts]) => { novo.tg = novo.tg || {}; const a = novo.tg[kk] || []; (ts || []).forEach(t => { if (!a.some(y => semAcento(y) === semAcento(t))) a.push(t); }); if (a.length) novo.tg[kk] = a; });
    if (v.cols) novo.cols = v.cols;
    novo.t = Date.now();
    await DB.put('ud', k, novo);
  }
  for (const [k, v] of Object.entries(pac.leisLocais || {})) await DB.put('leis', k, v);
  if (pac.cfg) { const manter = { bk: Date.now() }; Object.assign(CFG, pac.cfg, manter); salvaCfg(); }
  APP.montaLeis();
  if (window.Vinc) Vinc.reconstroi();
  if (window.Etq) await Etq.reconstroi();
};
APP.pontoBackup = function () {
  const b = $('#pontoBk'); if (!b) return;
  const noGoogle = window.Nuvem && Nuvem.ligado() && Nuvem.est.ult && Date.now() - Nuvem.est.ult < 3 * 864e5;   // sincronizado com o Drive: a cópia está lá
  const atrasado = !noGoogle && CFG.mudou && (!CFG.bk || (CFG.mudou > CFG.bk && Date.now() - CFG.bk > 3 * 864e5));
  b.classList.toggle('alerta', !!atrasado);
  b.title = atrasado ? 'Configurações — a cópia de segurança está atrasada' : 'Configurações';
};

/* ---------------- pacotes de anotações (JusLegis, Santo Graal...) ---------------- */
APP.importaPacote = async function (arq, prog) {
  let txt;
  if (/\.gz$/i.test(arq.name)) txt = await new Response(arq.stream().pipeThrough(new DecompressionStream('gzip'))).text();
  else txt = await arq.text();
  let p; try { p = JSON.parse(txt); } catch (e) { throw new Error('o arquivo não é um pacote válido'); }
  if (p.app !== 'leis-em-tabelas-pacote' || !p.id || (!p.leis && !p.docs && !p.mapas && !p.etq)) throw new Error('o arquivo não é um pacote de anotações do Leis em Tabelas');
  const jaTinha = !!(CFG.pacotes && CFG.pacotes[p.id]);
  let nLeis = 0, nAn = 0, novas = 0;
  // disciplinas e tabelas próprias do pacote (material sem artigo de lei)
  CFG.discNovas = CFG.discNovas || [];
  (p.disciplinas || []).forEach(d => { const x = CFG.discNovas.find(y => y.k === d.k); if (!x) CFG.discNovas.push({ k: d.k, nome: d.nome, g: d.g, pk: p.id }); else if (x.pk === p.id) x.nome = d.nome; });
  CFG.custom = CFG.custom || [];
  for (const [id, d] of Object.entries(p.docs || {})) {
    const doc = { id, nome: d.nome, epi: '', ementa: d.ementa || '', url: '', col: p.versao || hoje(), linhas: d.linhas, rotulo: d.rotulo || '', local: true, pk: p.id, d: d.d, pkNome: p.nome };
    if (d.colNomes) doc.colNomes = d.colNomes;
    if (d.fonte) doc.fonte = d.fonte;
    if (d.ordem) doc.ordem = d.ordem;
    // linhas incorporadas ou atualizadas neste aparelho (ex.: temas novos do STJ) não se perdem ao reimportar o pacote
    const velho = await DB.get('leis', id);
    if (velho && velho.doc && Array.isArray(velho.doc.linhas)) {
      const locais = velho.doc.linhas.filter(l => l.t === 'a' && (l.add || l.upd));
      if (locais.length) {
        const L = doc.linhas = doc.linhas.map(l => {
          const lc = locais.find(x => x.id === l.id && x.upd); if (!lc) return l;
          const mov = lc.mov ? { grp: lc.grp, mov: lc.mov } : {};
          if ((l.stj && l.stj.pend) || lc.upd >= (p.versao || '')) return lc;
          // número (rótulo) que você corrigiu continua, a não ser que o pacote também o tenha mudado
          if (lc.rOrig && l.r === lc.rOrig) return Object.assign({}, l, { r: lc.r, rb: lc.rb, rOrig: lc.rOrig, upd: lc.upd }, mov);
          return Object.assign({}, l, mov);
        });
        // linhas que você mudou de assunto voltam para o assunto escolhido
        L.filter(l => l.mov && l.grp && typeof Prec !== 'undefined').forEach(l => { L.splice(L.indexOf(l), 1); Prec.poeNoGrupo(doc, l, l.grp); });
        locais.filter(x => x.add && !L.some(l => l.id === x.id)).forEach(x => {
          if (x.grp && typeof Prec !== 'undefined') { Prec.poeNoGrupo(doc, x, x.grp); return; }
          const i = x.apos ? L.findIndex(l => l.id === x.apos) : -1; L.splice(i >= 0 ? i + 1 : L.length, 0, x);
        });
      }
      if (velho.doc.stjEm) doc.stjEm = velho.doc.stjEm;
    }
    if (typeof Prec !== 'undefined' && Prec.ordenavel(doc)) Prec.ordena(doc);
    await DB.put('leis', id, { h: 'pacote', doc, local: true, pk: p.id });
    const reg = { id, nome: d.nome, d: d.d, n: doc.linhas.filter(l => l.t === 'a').length, col: p.versao || hoje(), h: 'pacote', pk: p.id, rotulo: d.rotulo || '' };
    const i = CFG.custom.findIndex(x => x.id === id); if (i >= 0) CFG.custom[i] = reg; else CFG.custom.push(reg);
    nAn += reg.n; novas += reg.n;
  }
  salvaCfg(); APP.montaLeis();
  const ids = Object.keys(p.leis || {});
  for (const id of ids) {
    if (prog) prog(ids.indexOf(id) + 1, ids.length);
    if (!APP.leis[id]) { nAn += Object.values(p.leis[id]).reduce((a, l) => a + l.length, 0); continue; }
    const ud = (APP.lei && APP.lei.id === id && APP.ud) ? APP.ud : await APP.udDe(id);
    let mexeu = false;
    for (const [art, lista] of Object.entries(p.leis[id])) {
      for (const a of lista) {
        nAn++;
        if (!a.html) { // só relevância (estrelas), sem texto
          if (a.imp && art !== '_geral') { const est = Math.min(3, Math.ceil(a.imp * 3 / 5)); if ((!ud.st[art] || (ud.stPk && ud.stPk[art] === p.id)) && est > (ud.st[art] || 0)) { ud.st[art] = est; ud.stPk = ud.stPk || {}; ud.stPk[art] = p.id; mexeu = true; } }
          continue;
        }
        const c = ud.c[art] = ud.c[art] || {};
        const col = a.col || 'an';
        const tmp = document.createElement('div'); tmp.innerHTML = a.html;
        const hx = assinaBloco(tmp);
        const bloco = `<div class="pk" data-pk="${esc(a.id)}" data-src="${esc(a.src || '')}" data-h="${hx}"${a.auto ? ' data-auto="1" title="Ligado ao artigo automaticamente: conferir"' : ''}>${a.html}</div>`;
        if ((c[col] || '').includes(`data-pk="${a.id}"`)) {
          // já importada: troca pelo conteúdo novo, a não ser que você tenha mexido no bloco (link, caneta, texto)
          const d = document.createElement('div'); d.innerHTML = c[col];
          const velho = d.querySelector(`.pk[data-pk="${CSS.escape(a.id)}"]`);
          if (velho) {
            const mexido = velho.dataset.h ? assinaBloco(velho) !== velho.dataset.h : !!velho.querySelector('a.vinc, a[href^="#/lei/"]');
            if (mexido) { nAn++; continue; }
            const t = document.createElement('div'); t.innerHTML = bloco;
            if (velho.outerHTML !== t.firstElementChild.outerHTML) { velho.replaceWith(t.firstElementChild); c[col] = d.innerHTML; mexeu = true; }
          }
          continue;
        }
        c[col] = a.topo ? bloco + (c[col] || '') : (c[col] || '') + bloco;   // "topo": símbolos, no alto da célula
        if (a.imp && art !== '_geral') {
          const est = Math.min(3, Math.ceil(a.imp * 3 / 5));
          if (!ud.st[art] || (ud.stPk && ud.stPk[art] === p.id)) { if (est > (ud.st[art] || 0)) { ud.st[art] = est; ud.stPk = ud.stPk || {}; ud.stPk[art] = p.id; } }
        }
        novas++; mexeu = true;
      }
      // os blocos deste pacote ficam na ordem do pacote (ex.: o julgado do próprio tema antes do relacionado), sem mexer no que é seu
      const cols = [...new Set(lista.filter(a => a.html).map(a => a.col || 'an'))];
      const c = ud.c[art];
      if (c) for (const col of cols) {
        const ordem = lista.filter(a => a.html && (a.col || 'an') === col).map(a => a.id);
        if (ordem.length < 2 || !c[col]) continue;
        const d = document.createElement('div'); d.innerHTML = c[col];
        const els = [...d.children].filter(x => x.classList.contains('pk') && ordem.includes(x.dataset.pk));
        const certo = [...els].sort((x, y) => ordem.indexOf(x.dataset.pk) - ordem.indexOf(y.dataset.pk));
        if (els.every((x, i) => x === certo[i])) continue;
        const marcas = els.map(x => { const m = document.createComment('pk'); x.before(m); return m; });
        els.forEach(x => x.remove()); marcas.forEach((m, i) => m.replaceWith(certo[i]));
        c[col] = d.innerHTML; mexeu = true;
      }
    }
    ud.pk[p.id] = p.versao;
    if (mexeu) { ud.t = Date.now(); await DB.put('ud', id, ud); nLeis++; }
  }
  // reimportação: blocos deste pacote que não vêm mais na versão nova saem, e os que mudaram de linha
  // (ex.: julgado que passou a ficar no seu tema) não ficam duplicados na linha antiga (os que você editou vão junto)
  if (jaTinha) {
    const onde = new Map();
    Object.entries(p.leis || {}).forEach(([lid, arts]) => Object.entries(arts).forEach(([art, lst]) => lst.forEach(a => { if (!onde.has(a.id)) onde.set(a.id, new Set()); onde.get(a.id).add(lid + '|' + art + '|' + (a.col || 'an')); })));
    const todas = await DB.tudo('ud');
    for (const [k, ud0] of Object.entries(todas)) {
      const ud = (APP.lei && APP.lei.id === k && APP.ud) ? APP.ud : ud0;
      let mexeuUd = false;
      for (const [art, cc] of Object.entries(ud.c || {})) for (const col of Object.keys(cc)) {
        const v = cc[col]; if (typeof v !== 'string' || !v.includes(`data-pk="${p.id}-`)) continue;
        const d = document.createElement('div'); d.innerHTML = v; let mexeu = false;
        d.querySelectorAll('.pk').forEach(x => {
          const id = x.dataset.pk || ''; if (!id.startsWith(p.id + '-')) return;
          const locs = onde.get(id);
          if (locs && locs.has(k + '|' + art + '|' + col)) return;
          const seu = x.dataset.h ? assinaBloco(x) !== x.dataset.h : !!x.querySelector('a.vinc, a[href^="#/lei/"]');
          if (seu) {
            const dest = locs ? [...locs].map(s => s.split('|')).filter(([l]) => l === k) : [];
            if (dest.length !== 1) return; // saiu do pacote (ou foi para outra lei): a sua versão fica onde está
            const [, art2, col2] = dest[0]; const c2 = ud.c[art2] = ud.c[art2] || {};
            const d2 = document.createElement('div'); d2.innerHTML = c2[col2] || '';
            const novo = d2.querySelector(`.pk[data-pk="${CSS.escape(id)}"]`);
            if (novo) novo.replaceWith(x.cloneNode(true)); else d2.appendChild(x.cloneNode(true));
            c2[col2] = d2.innerHTML;
          }
          x.remove(); mexeu = true;
        });
        if (mexeu) { cc[col] = d.innerHTML.trim(); if (!cc[col]) delete cc[col]; mexeuUd = true; }
      }
      if (mexeuUd) { ud.t = Date.now(); await DB.put('ud', k, ud); }
    }
  }
  // mapas mentais: cada um vira uma linha de mapa antes do artigo indicado (o que você editou não é substituído)
  let nMapas = 0;
  const idsM = Object.keys(p.mapas || {});
  for (const id of idsM) {
    if (!APP.leis[id]) continue;
    const ud = (APP.lei && APP.lei.id === id && APP.ud) ? APP.ud : await APP.udDe(id);
    let mexeu = false;
    for (const mp of p.mapas[id] || []) {
      if (!mp || !mp.id || !mp.svg) continue;
      const iid = `${p.id}-${mp.id}`;
      const atual = ud.mapas[iid];
      nAn++; nMapas++;
      if (atual && !atual.pk) continue;
      if (!atual || atual.svg !== mp.svg || atual.titulo !== mp.titulo) { ud.mapas[iid] = { svg: mp.svg, titulo: mp.titulo || 'Mapa mental', pk: p.id }; mexeu = true; if (!atual) novas++; }
      const antes = mp.antes || '_topo';
      const ins = ud.ins.find(x => x.id === iid);
      if (!ins) { ud.ins.push({ id: iid, k: 'mapa', antes, pk: p.id }); mexeu = true; }
      else if (ins.pk === p.id && ins.antes !== antes && !ins.movido) { ins.antes = antes; delete ins.depois; mexeu = true; }
    }
    if (mexeu) { ud.pk[p.id] = p.versao; ud.t = Date.now(); await DB.put('ud', id, ud); nLeis++; }
  }
  // etiquetas que o pacote traz para as linhas (a que você tirou não volta ao reimportar)
  let nEtq = 0;
  for (const [id, linhas] of Object.entries(p.etq || {})) {
    if (!APP.leis[id]) continue;
    const ud = (APP.lei && APP.lei.id === id && APP.ud) ? APP.ud : await APP.udDe(id);
    ud.tg = ud.tg || {}; ud.tgPk = ud.tgPk || {}; const ofer = ud.tgPk[p.id] = ud.tgPk[p.id] || {};
    let mexeu = false;
    /* versão nova do pacote: a etiqueta que ele trazia e não traz mais sai (as que você pôs ficam) */
    for (const [k, ja] of Object.entries(ofer)) {
      const novos = new Set(((linhas || {})[k] || []).map(t => semAcento(String(t || '').trim().slice(0, 80))));
      const saem = new Set(ja.map(t => semAcento(t)).filter(t => !novos.has(t))); if (!saem.size) continue;
      if (ud.tg[k]) { ud.tg[k] = ud.tg[k].filter(t => !saem.has(semAcento(t))); if (!ud.tg[k].length) delete ud.tg[k]; }
      const fica = ja.filter(t => !saem.has(semAcento(t))); if (fica.length) ofer[k] = fica; else delete ofer[k];
      mexeu = true;
    }
    for (const [k, ts] of Object.entries(linhas)) {
      const ja = ofer[k] || [], jaN = new Set(ja.map(t => semAcento(t))), tem = ud.tg[k] || [];
      (ts || []).forEach(t => {
        t = String(t || '').trim().slice(0, 80); if (!t) return;
        if (jaN.has(semAcento(t))) {
          /* a mesma etiqueta com outra grafia na versão nova ("Cpc" → "CPC"): fica a do pacote, onde ainda estiver como ele a pôs */
          const i = ja.findIndex(y => semAcento(y) === semAcento(t));
          if (i >= 0 && ja[i] !== t) { const j = tem.indexOf(ja[i]); if (j >= 0) tem[j] = t; ja[i] = t; mexeu = true; }
          return;
        }
        ja.push(t); jaN.add(semAcento(t)); mexeu = true;
        if (!tem.some(y => semAcento(y) === semAcento(t))) { tem.push(t); nEtq++; }
      });
      if (tem.length) ud.tg[k] = tem;
      if (ja.length) ofer[k] = ja;
    }
    if (mexeu) { ud.t = Date.now(); await DB.put('ud', id, ud); nLeis++; }
  }
  if (p.etq && window.Etq) await Etq.reconstroi();
  if (p.docs && typeof Prec !== 'undefined') await Prec.aplicaSelos(Object.keys(p.docs));
  const imp = CFG.pacotes || {}; imp[p.id] = { nome: p.nome, versao: p.versao, em: hoje(), n: novas + nEtq }; CFG.pacotes = imp; marcaMudanca();
  if (window.Vinc) Vinc.reconstroi();
  if (APP.lei) await APP.recarregaUD(); else APP.paginaAtual();
  return { nLeis, nAn, novas, nDocs: Object.keys(p.docs || {}).length, nMapas, nEtq };
};
APP.removePacote = async function (pid) {
  const todas = await DB.tudo('ud'); let n = 0; APP.mantidos = 0;
  for (const [k, ud] of Object.entries(todas)) {
    const ofer = ud.tgPk && ud.tgPk[pid]; if (!ofer) continue;
    Object.entries(ofer).forEach(([row, ts]) => {
      const tira = new Set(ts.map(t => semAcento(t)));
      const fica = ((ud.tg || {})[row] || []).filter(t => !tira.has(semAcento(t)));
      n += ((ud.tg || {})[row] || []).length - fica.length;
      if (fica.length) ud.tg[row] = fica; else if (ud.tg) delete ud.tg[row];
    });
    delete ud.tgPk[pid]; ud.t = Date.now(); await DB.put('ud', k, ud);
    if (APP.lei && APP.lei.id === k && APP.ud) { APP.ud.tg = ud.tg; APP.ud.tgPk = ud.tgPk; }
  }
  if (window.Etq) await Etq.reconstroi();
  const docs = (CFG.custom || []).filter(x => x.pk === pid).map(x => x.id);
  for (const [k, ud] of Object.entries(todas)) {
    if (docs.includes(k)) continue;
    let mexeu = false;
    Object.values(ud.c || {}).forEach(c => Object.keys(c).forEach(col => {
      if (!c[col] || !String(c[col]).includes('data-pk')) return;
      const d = document.createElement('div'); d.innerHTML = c[col];
      d.querySelectorAll('.pk').forEach(x => {
        if (!String(x.dataset.pk).startsWith(pid + '-')) return;
        const seu = x.dataset.h ? assinaBloco(x) !== x.dataset.h : !!x.querySelector('a.vinc, a[href^="#/lei/"]');
        if (seu) { /* você escreveu ou vinculou algo neste bloco: ele fica, como anotação sua */
          const div = document.createElement('div'); div.append(...x.childNodes); x.replaceWith(div); APP.mantidos = (APP.mantidos || 0) + 1;
        } else { x.remove(); n++; }
        mexeu = true;
      });
      c[col] = d.innerHTML.trim();
      if (!c[col]) delete c[col];
    }));
    (ud.ins || []).filter(x => x.pk === pid).forEach(x => {
      const mp = ud.mapas && ud.mapas[x.id];
      if (mp && !mp.pk) { delete x.pk; mexeu = true; return; } /* mapa editado por você: fica */
      ud.ins = ud.ins.filter(y => y !== x); if (ud.mapas) delete ud.mapas[x.id]; mexeu = true; n++;
    });
    if (ud.pk && ud.pk[pid]) { delete ud.pk[pid]; mexeu = true; }
    Object.keys(ud.stPk || {}).forEach(art => { if (ud.stPk[art] === pid) { delete ud.st[art]; delete ud.stPk[art]; mexeu = true; } });
    if (mexeu) await DB.put('ud', k, ud);
  }
  for (const id of docs) { n += ((CFG.custom.find(x => x.id === id) || {}).n || 0); await DB.del('leis', id); await DB.del('ud', id); delete APP.resumo[id]; }
  await DB.put('kv', 'resumo', APP.resumo);
  CFG.custom = (CFG.custom || []).filter(x => x.pk !== pid);
  CFG.discNovas = (CFG.discNovas || []).filter(x => x.pk !== pid);
  if (CFG.pacotes) delete CFG.pacotes[pid]; marcaMudanca(); APP.montaLeis();
  if (APP.lei && docs.includes(APP.lei.id)) location.hash = '#/';
  else if (APP.lei) await APP.recarregaUD(); else APP.paginaAtual();
  if (window.Vinc) Vinc.reconstroi();
  return n;
};

/* ---------------- barra do alto ---------------- */
APP.ligaTopo = function () {
  $('#bSum').onclick = () => {
    if (window.matchMedia('(max-width:1020px)').matches) document.body.classList.toggle('sum-aberto');
    else Lugar.mantendo(() => { document.body.classList.toggle('sum-fechado'); });
  };
  const rz = $('#sumRz');
  if (rz) {
    rz.addEventListener('pointerdown', e => {
      if (window.matchMedia('(max-width:1020px)').matches && !document.body.classList.contains('sum-aberto')) return;
      e.preventDefault(); rz.setPointerCapture(e.pointerId); document.body.classList.add('redim-sum');
      const x0 = e.clientX, w0 = $('#sum').getBoundingClientRect().width;
      const lug = Lugar.captura();
      const max = () => Math.max(220, Math.min(620, Math.round(window.innerWidth * 0.5)));
      const mover = ev => { const w = Math.max(170, Math.min(max(), Math.round(w0 + ev.clientX - x0))); document.documentElement.style.setProperty('--side', w + 'px'); CFG.sumW = w; Lugar.repoe(lug, true); };
      const solta = () => { rz.removeEventListener('pointermove', mover); rz.removeEventListener('pointerup', solta); rz.removeEventListener('pointercancel', solta); document.body.classList.remove('redim-sum'); salvaCfg(); };
      rz.addEventListener('pointermove', mover); rz.addEventListener('pointerup', solta); rz.addEventListener('pointercancel', solta);
    });
    rz.addEventListener('dblclick', () => { delete CFG.sumW; document.documentElement.style.removeProperty('--side'); salvaCfg(); aviso('Largura do sumário de volta ao padrão.', 'ok'); });
  }
  $('#bSumX').onclick = () => { document.body.classList.remove('sum-aberto'); if (!window.matchMedia('(max-width:1020px)').matches) Lugar.mantendo(() => { document.body.classList.add('sum-fechado'); }); };
  $('#bAnt').onclick = () => APP.vizinho(-1);
  $('#bProx').onclick = () => APP.vizinho(1);
  $$('#sum .abas button').forEach(b => b.onclick = () => { abaSum = b.dataset.aba; $$('#sum .abas button').forEach(x => x.classList.toggle('on', x === b)); APP.sumario(); });
  $('#irForm').onsubmit = e => { e.preventDefault(); const v = $('#irArt').value.trim(); if (!v) return; if (APP.vaiPara(v)) { $('#irArt').value = ''; } };
  const q = $('#qLei');
  q.addEventListener('input', deb(() => Busca.faz(q.value.trim()), 350));
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (Busca.termo !== q.value.trim()) Busca.faz(q.value.trim()); else Busca.vai(e.shiftKey ? -1 : 1); } if (e.key === 'Escape') { q.value = ''; Busca.limpa(); } });
  $('#qAnt').onclick = () => Busca.vai(-1); $('#qProx').onclick = () => Busca.vai(1);
  $('#qFiltra').onclick = () => { Busca.filtro(!CFG.qFiltra); q.focus(); };
  Busca.filtro(null, false);
  $('#bBuscaCel').onclick = () => { const b = $('#busca-lei'); b.classList.toggle('on'); if (b.classList.contains('on')) q.focus(); };
  const fonte = d => {
    const antes = CFG.fs || 15; CFG.fs = Math.max(12, Math.min(24, antes + d));
    if (CFG.fs === antes) { aviso(d > 0 ? 'A letra já está no tamanho máximo (24).' : 'A letra já está no tamanho mínimo (12).', 'aviso', 2200, 'fs'); return; }
    Lugar.mantendo(() => { document.documentElement.style.setProperty('--fs', CFG.fs + 'px'); Lugar.estima(); }); salvaCfg();
    aviso('Tamanho da letra: ' + CFG.fs, 'ok', 1800, 'fs');
  };
  $('#bFonteMenos').onclick = () => fonte(-1); $('#bFonteMais').onclick = () => fonte(1);
  $('#bAnotar').onclick = () => { document.body.classList.toggle('anotando'); $('#bAnotar').classList.toggle('pri', document.body.classList.contains('anotando')); aviso(document.body.classList.contains('anotando') ? 'Modo anotação ligado: toque numa célula de anotação para escrever.' : 'Modo anotação desligado: dê dois cliques numa célula para escrever.', 'ok'); };
  $('#bLer').onclick = () => { const r = APP.artAtual && document.getElementById(domId(APP.artAtual)); Voz.lerDe(r || $('#tab .ln.a')); };
  $('#pontoBk').onclick = () => Config.abre();
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !(window.Editor && Editor.cel) && !document.querySelector('#mapa-ed.on')) { if ($('#dlg.on')) { Dlg.fecha(); return; } Menu.fecha(); }
    if (!APP.lei || e.target.closest && e.target.closest('input,textarea,select,[contenteditable=true]')) return;
    if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); APP.vizinho(1); }
    else if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); APP.vizinho(-1); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'f' && !e.shiftKey) { e.preventDefault(); const b = $('#busca-lei'); b.classList.add('on'); q.focus(); q.select(); }
  });
};

/* ---------------- início ---------------- */
APP.inicia = async function () {
  if (CFG.fs && CFG.fs !== 15) document.documentElement.style.setProperty('--fs', Math.max(12, Math.min(24, +CFG.fs || 15)) + 'px');
  if (CFG.sumW) document.documentElement.style.setProperty('--side', Math.max(170, Math.min(620, +CFG.sumW || 300)) + 'px');
  APP.ligaTopo();
  if (window.Nav) Nav.liga();
  try { await APP.carregaCatalogo(false); }
  catch (e) { $('#main').innerHTML = `<section class="cartao" style="padding:20px"><h2>Não foi possível abrir</h2><p>${esc(e.message)}</p></section>`; return; }
  await APP.conferirRegistro();
  await APP.carregaResumo();
  if (window.Vinc) await Vinc.carrega();
  if (typeof Prec !== 'undefined') { try { await Prec.migraSelos(); } catch (e) { } }
  APP.pontoBackup();
  window.addEventListener('hashchange', () => APP.rota());
  await APP.rota();
  if (window.Nuvem) Nuvem.inicia();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
  // atualização silenciosa do catálogo (texto novo publicado no site)
  setTimeout(() => Atualiza.verifica(false), 4000);
};
window.APP = APP; window.Dlg = Dlg; window.Menu = Menu; window.Busca = Busca;
