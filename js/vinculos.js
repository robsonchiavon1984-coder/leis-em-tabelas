/* =====================================================================
   Leis em Tabelas — vínculos entre artigos
   Um link para um artigo (feito numa anotação, num julgado, no texto da
   lei ou numa tabela por tema) deixa, no artigo de destino, a marca "↩".
   Passando o mouse (ou tocando) na marca, aparece o conteúdo inteiro do
   quadro onde o link foi feito, sem precisar voltar ao artigo de origem.
   ===================================================================== */
'use strict';
(function () {
const Vinc = { de: {}, idx: {}, pronto: false };
const chave = Partes.chave, decod = Partes.decod;

/* links de um registro de dados do usuário: js/partes.js; a lei aberta guarda o que já leu (só relê a célula que mudou) */
let lido = { lei: null, m: null };
Vinc.extrai = (lei, ud) => { if (lido.lei !== lei) lido = { lei, m: new Map() }; return Partes.vinculos(lei, ud, lido.m); };
function indexa() {
  const idx = {};
  Object.entries(Vinc.de).forEach(([lei, lista]) => (lista || []).forEach(([k, col, alvo, art, txt]) => {
    (idx[chave(alvo, art)] = idx[chave(alvo, art)] || []).push({ lei, k, col, txt });
  }));
  Vinc.idx = idx;
}
/* marca posta antes de gravar anotações e tirada quando os índices (vínculos e etiquetas) já estão em dia */
const SUJO = 'lt-idx-sujo'; let ficha = 0, esperas = 0;
Vinc.marca = () => { ficha++; try { localStorage.setItem(SUJO, '1'); } catch (e) { } };
const limpa = f => { if (f === ficha && !esperas) try { localStorage.removeItem(SUJO); } catch (e) { } };
Vinc.durante = async function (fn) { esperas++; Vinc.marca(); try { return await fn(); } finally { esperas--; limpa(ficha); } };
/* grava na hora: se a página for recarregada logo depois de salvar, o índice não fica para trás */
const grava = lei => DB.muda('kv', 'vinculos', x => {
  if (!x || x.v !== 1 || !x.de) return { v: 1, de: Vinc.de, n: 1 };
  x.n = (x.n || 0) + 1;
  if (Vinc.de[lei]) x.de[lei] = Vinc.de[lei]; else delete x.de[lei];      // só esta lei: as outras podem ter mudado noutra aba
  return x;
}).catch(() => { });

/* remissões no texto oficial: as da lei aberta (APP.remAtual) e as que vêm de outras leis (dados/remissoes.json) */
Vinc.rem = { idx: {} };
Vinc.carregaRem = async function () {
  try { const r = await fetch('dados/remissoes.json'); if (r.ok) { const j = await r.json(); Vinc.rem.idx = j.idx || {}; DB.put('kv', 'remissoes', j).catch(() => { }); return; } } catch (e) { }
  try { const j = await DB.get('kv', 'remissoes'); if (j) Vinc.rem.idx = j.idx || {}; } catch (e) { }
};
function remPara(lei, alvo) {
  const out = [];
  const r = APP.lei && APP.lei.id === lei && !APP.lei.virtual ? APP.remAtual : null;
  if (r) (r.entra[alvo] || []).forEach(k => out.push({ lei, k, col: 'txt', rem: 1 }));
  const chaves = (Vinc._remAlvos && Vinc._remAlvos[alvo]) || [alvo];
  chaves.forEach(c => ((Vinc.rem.idx[lei] || {})[c] || []).forEach(([l, k]) => out.push({ lei: l, k, col: 'txt', rem: 1 })));
  return out;
}
Vinc.carrega = async function () {
  Vinc.carregaRem().then(() => { if (APP.lei) Vinc.pinta(); });
  let v = null; try { v = await DB.get('kv', 'vinculos'); } catch (e) { }
  if (v && v.v === 1 && v.de) {
    Vinc.de = v.de; indexa(); Vinc.pronto = true;
    /* conferência em segundo plano: uma vez por dia (dados restaurados, importados) e sempre que a página foi fechada
       entre gravar uma anotação e atualizar os índices */
    let dia = '', falta = false; try { dia = localStorage.getItem('lt-vinc-conf') || ''; falta = !!localStorage.getItem(SUJO); } catch (e) { }
    if (falta || dia !== hoje()) setTimeout(async () => {
      const f = ficha; await Vinc.reconstroi(); if (window.Etq) await Etq.reconstroi();
      try { localStorage.setItem('lt-vinc-conf', hoje()); } catch (e) { } limpa(f);
    }, falta ? 2500 : 9000);
    return;
  }
  Vinc.reconstroi();
};
/* varre todos os dados do usuário, um registro por vez (sem carregar tudo na memória) */
let reconstruindo = null; const tocadas = new Set();
Vinc.reconstroi = function () {
  if (reconstruindo) { reconstruindo.denovo = true; return reconstruindo.p; }
  const estado = { denovo: false };
  estado.p = (async () => {
    do {
      estado.denovo = false;
      let de; tocadas.clear(); const n0 = ((await DB.get('kv', 'vinculos').catch(() => null)) || {}).n || 0;
      try { de = (await Fundo.chama('indices')).vinc; }
      catch (e) { de = {}; for (const k of await DB.chaves('ud')) { const l = Partes.vinculos(k, await DB.get('ud', k)); if (l.length) de[k] = l; await new Promise(r => setTimeout(r, 0)); } }
      tocadas.forEach(l => { if (Vinc.de[l]) de[l] = Vinc.de[l]; else delete de[l]; });      // o que mudou enquanto lia
      if (APP.lei && APP.ud && !APP.lei.virtual) { const l = Vinc.extrai(APP.lei.id, APP.ud); if (l.length) de[APP.lei.id] = l; else delete de[APP.lei.id]; }
      const mudou = JSON.stringify(de) !== JSON.stringify(Vinc.de);
      Vinc.de = de; indexa(); Vinc.pronto = true;
      if (mudou || !estado.gravou) {
        let ficou = false; estado.vezes = (estado.vezes || 0) + 1;
        await DB.muda('kv', 'vinculos', y => { if (((y && y.n) || 0) !== n0 && estado.vezes < 6) return undefined; ficou = true; return { v: 1, de, n: n0 + 1 }; }).catch(() => { ficou = true; });
        if (ficou) estado.gravou = true; else estado.denovo = true;      // um vínculo mudou enquanto lia tudo: lê de novo
      }
      estado.mudou = estado.mudou || mudou;
    } while (estado.denovo);
    reconstruindo = null;
    Vinc.pinta();
  })().catch(e => { reconstruindo = null; console.error(e); });
  reconstruindo = estado;
  return estado.p;
};
/* depois de salvar a lei aberta */
Vinc.atualiza = function (lei, ud) {
  const novo = APP.lei && APP.lei.id === lei ? Vinc.extrai(lei, ud) : Partes.vinculos(lei, ud); tocadas.add(lei);
  const antigo = Vinc.de[lei] || [], f = ficha;
  if (JSON.stringify(novo) === JSON.stringify(antigo)) { limpa(f); return; }
  if (novo.length) Vinc.de[lei] = novo; else delete Vinc.de[lei];
  indexa(); Vinc.pinta();
  if (Vinc.pronto) return grava(lei).then(() => limpa(f)); return Vinc.reconstroi();      // índice ainda não lido: refaz inteiro
};
Vinc.para = (lei, art) => Vinc.idx[chave(lei, art)] || [];

/* artigos da lei aberta que recebem vínculos: { idDaLinha: [ids usados nos links] }
   (um link escrito "1,794" ou "1.358-a" é ligado ao artigo 1794 / 1358-A) */
function alvosDaLei() {
  const lei = APP.lei && APP.lei.id; const out = {};
  if (!lei) return out;
  /* tabela "Julgados por assunto": os vínculos são os da linha na tabela de origem */
  if (APP.lei.virtual) { APP.lei.linhas.forEach(l => { if (l.og && Vinc.idx[chave(l.og, l.oid)]) out[l.id] = [l.oid]; }); Vinc._remAlvos = {}; return out; }
  const ids = APP._idsLei && APP._idsLei.lei === APP.lei ? APP._idsLei.set : (APP._idsLei = { lei: APP.lei, set: new Set(APP.lei.linhas.filter(l => l.t !== 'h').map(l => String(l.id))) }).set;
  Object.keys(Vinc.idx).forEach(ch => {
    const i = ch.indexOf('\u0001'); if (ch.slice(0, i) !== lei) return;
    const art = ch.slice(i + 1);
    let alvo = art;
    if (art && !ids.has(art)) alvo = APP.achaArt ? APP.achaArt(APP.lei.linhas, art) : null;
    if (alvo === null) return;
    (out[alvo] = out[alvo] || []).push(art);
  });
  /* remissões: os artigos citados no texto de outros artigos desta lei e de outras leis */
  const ra = Vinc._remAlvos = {};
  if (APP.remAtual) Object.keys(APP.remAtual.entra).forEach(a => { if (!out[a]) out[a] = []; ra[a] = [a]; });
  Object.keys(Vinc.rem.idx[lei] || {}).forEach(art => {
    const alvo = ids.has(art) ? art : (APP.achaArt ? APP.achaArt(APP.lei.linhas, art) : null); if (!alvo) return;
    if (!out[alvo]) out[alvo] = [];
    (ra[alvo] = ra[alvo] || []).includes(art) || ra[alvo].push(art);
  });
  return out;
}
Vinc.alvos = alvosDaLei;
const origemDe = (lei, alvo) => { if (APP.lei && APP.lei.virtual && APP.lei.id === lei) { const l = APP.lei.linhas.find(x => x.id === alvo); if (l && l.og) return l.og; } return lei; };
function listaPara(lei, alvo) {
  const arts = (Vinc._alvos && Vinc._alvos[alvo]) || [alvo];
  const lo = origemDe(lei, alvo);
  return arts.flatMap(a => Vinc.para(lo, a)).concat(remPara(lo, alvo));
}
/* marcas "↩ N" nos artigos de destino da lei aberta */
Vinc.pinta = function () {
  if (!APP.lei) return;
  const lei = APP.lei.id;
  const alvos = Vinc._alvos = alvosDaLei();
  if (document.getElementById('tab')) {
    [...document.querySelectorAll('#tab .vin, .lei-cab .vin'), ...Folga.acha('.vin')].forEach(b => { if (!alvos[b.dataset.alvo]) b.remove(); });
    Object.keys(alvos).forEach(art => {
      if (!art) { poeMarca(lei, art, document.querySelector('.lei-cab .meta')); return; }
      const row = document.getElementById(domId(art)), corpo = row && Folga.corpo(row);      // linha ainda não montada: a marca vem com ela (Vinc.pintaLinha)
      if (corpo) poeMarca(lei, art, corpo.querySelector('.c.art'));
    });
  }
  Vinc.pintaSumario(alvos);
};
function poeMarca(lei, art, alvoEl) {
  if (!alvoEl) return;
  const n = listaPara(lei, art).length;
  const tit = `${n} vínculo${n > 1 ? 's' : ''} para ${art ? 'este artigo' : 'esta lei'} — passe o mouse (ou toque) para ver`;
  let b = alvoEl.querySelector('.vin');
  if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'vin'; b.dataset.alvo = art; const est = alvoEl.querySelector('.estr'); if (est) est.after(b); else alvoEl.appendChild(b); }
  b.textContent = '↩ ' + n; b.title = tit; b.setAttribute('aria-label', tit);
}
Vinc.pintaLinha = function (row) { const k = row.dataset.k; if (APP.lei && Vinc._alvos && Vinc._alvos[k]) poeMarca(APP.lei.id, k, row.querySelector('.c.art')); };
/* sumário lateral: "↩" nos artigos que recebem vínculos */
Vinc.pintaSumario = function (alvos0, raiz) {
  const lista = document.getElementById('sumLista'); if (!lista || !APP.lei) return;
  const lei = APP.lei.id; const alvos = alvos0 || (Vinc._alvos = alvosDaLei());
  (raiz || lista).querySelectorAll('a[data-id]').forEach(a => {
    const n = alvos[a.dataset.id] ? listaPara(lei, a.dataset.id).length : 0; let s = a.querySelector('.vn');
    if (!n) { if (s) s.remove(); return; }
    if (!s) { s = document.createElement('span'); s.className = 'vn'; s.textContent = '↩'; const ok = a.querySelector('.ok'); if (ok) ok.before(s); else a.appendChild(s); }
    s.title = n + ' vínculo' + (n > 1 ? 's' : '') + ' de outros artigos';
  });
};

/* ---------------- prévia do quadro de origem ---------------- */
const pop = document.createElement('div'); pop.id = 'vpop'; pop.className = 'vidro'; pop.setAttribute('role', 'dialog');
document.body.appendChild(pop);
let popDe = null, tFecha = null, tAbre = null, fixo = false;
function nomeCol(ud, col) {
  if (col === 'txt') return 'Texto da lei';
  const c = ((ud && ud.cols) || CFG.cols || []).find(x => x.k === col);
  return c ? c.n : col;
}
function rotuloArt(lei, k) {
  if (k === '_geral') return 'Visão geral';
  if (String(k).startsWith('u:')) return 'nota inserida';
  if (/~\d+$/.test(k)) { const [n, s] = String(k).split('~'); const num = +n.replace(/-.*/, ''); return (lei === 'cf' ? 'ADCT, art. ' : 'Art. ') + (num >= 1000 ? num.toLocaleString('pt-BR') : num) + (num < 10 ? 'º' : '') + (n.match(/-.*/) || [''])[0] + (lei === 'cf' ? '' : ' (' + s + 'ª numeração)'); }
  if (APP.lei && APP.lei.id === lei) { const l = APP.lei.linhas.find(x => x.id === k); if (l && l.r) return l.r; }
  const m = String(k).match(/^(ADCT-)?(\d+)(-[A-Z]+)?$/);
  if (m) { const n = +m[2]; const num = n >= 1000 ? n.toLocaleString('pt-BR') : String(n); return (m[1] ? 'ADCT, art. ' : 'Art. ') + num + (n < 10 ? 'º' : '') + (m[3] || ''); }
  return String(k);
}
async function conteudo(lista, alvoLei, alvoArts) {
  const partes = []; const vistos = new Set();
  for (const s of lista) {
    const ch = s.lei + '|' + s.k + '|' + s.col; if (vistos.has(ch)) continue; vistos.add(ch);
    const ud = (APP.lei && APP.lei.id === s.lei && APP.ud && !APP.lei.virtual) ? APP.ud : await APP.udDe(s.lei);
    let h = ((ud.c || {})[s.k] || {})[s.col] || '';
    if (s.rem && !h) {   // remissão no texto oficial: o artigo que cita, com os links
      let doc = APP.lei && APP.lei.id === s.lei ? APP.lei : null;
      if (!doc) { try { doc = await APP.docDe(s.lei); } catch (e) { doc = null; } }
      const l = doc && doc.linhas.find(x => String(x.id) === String(s.k));
      const r = doc && APP.remDe(s.lei, doc);
      h = l ? ((r && r.html[l.id]) || l.h || '') : ''; if (window.Emendas) h = Emendas.pontos(h);
    }
    if (!h) continue;
    const box = document.createElement('div'); box.innerHTML = h;
    box.querySelectorAll('a[href^="#/lei/"]').forEach(a => {
      const m = a.getAttribute('href').match(/^#\/lei\/([^/]+)(?:\/(.*))?$/);
      if (m && m[1] === alvoLei && alvoArts.includes(decod(m[2]))) a.classList.add('vin-alvo');
    });
    box.querySelectorAll('mark.bs').forEach(x => x.replaceWith(...x.childNodes));
    // abre o recolhido onde está o link para este artigo
    box.querySelectorAll('.vin-alvo').forEach(a => { for (let d = a.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.setAttribute('open', ''); });
    const nome = (APP.leis[s.lei] || {}).nome || s.lei;
    const ir = `#/lei/${s.lei}/${encodeURIComponent(s.k.startsWith('u:') ? '' : s.k)}`.replace(/\/$/, '');
    partes.push(`<section class="vp-it"><a class="vp-de" href="${esc(ir)}">${esc(nome)} · ${esc(rotuloArt(s.lei, s.k))} · ${esc(nomeCol(ud, s.col))}</a><div class="vp-cel">${box.innerHTML}</div></section>`);
  }
  return partes.join('') || '<p class="mini">O link de origem não existe mais.</p>';
}
async function abre(b, fixar) {
  const lista = listaPara(APP.lei.id, b.dataset.alvo);
  if (!lista.length) return;
  clearTimeout(tFecha); popDe = b; fixo = !!fixar;
  pop.innerHTML = '<p class="mini">Carregando…</p>'; pop.classList.add('on'); posiciona(b);
  const al = b.dataset.alvo, arts = ((Vinc._alvos && Vinc._alvos[al]) || []).concat((Vinc._remAlvos && Vinc._remAlvos[al]) || [], [al]);
  const h = await conteudo(lista, origemDe(APP.lei.id, al), arts);
  if (popDe !== b) return;
  pop.innerHTML = `<div class="vp-cab">${lista.length > 1 ? lista.length + ' vínculos' : 'Vínculo'} para ${b.dataset.alvo ? esc(rotuloArt(APP.lei.id, b.dataset.alvo)) : 'esta lei'}<button class="vp-x" title="Fechar">×</button></div>${h}`;
  posiciona(b);
}
function posiciona(b) {
  const r = b.getBoundingClientRect(); const w = Math.min(560, window.innerWidth - 16);
  pop.style.width = w + 'px';
  let x = r.right + 8; if (x + w > window.innerWidth - 8) x = Math.max(8, r.left - w - 8);
  if (x < 8) x = 8;
  const h = pop.offsetHeight; let y = Math.max(8, Math.min(r.top - 10, window.innerHeight - h - 8));
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
function fecha() { pop.classList.remove('on'); popDe = null; fixo = false; }
Vinc.fecha = fecha;
document.addEventListener('mouseover', e => {
  const b = e.target.closest && e.target.closest('#tab .vin, .lei-cab .vin');
  if (b) { clearTimeout(tFecha); if (popDe !== b && !fixo) { clearTimeout(tAbre); tAbre = setTimeout(() => abre(b, false), 140); } return; }
  if (e.target.closest && e.target.closest('#vpop')) { clearTimeout(tFecha); return; }
  if (popDe && !fixo) { clearTimeout(tAbre); clearTimeout(tFecha); tFecha = setTimeout(fecha, 280); }
});
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#tab .vin, .lei-cab .vin');
  if (b) { e.preventDefault(); e.stopPropagation(); if (popDe === b && fixo) fecha(); else abre(b, true); return; }
  if (e.target.closest && e.target.closest('#vpop .vp-x')) { fecha(); return; }
  if (e.target.closest && e.target.closest('#vpop a')) { fecha(); return; }
  if (popDe && !(e.target.closest && e.target.closest('#vpop'))) fecha();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && popDe) fecha(); });
window.addEventListener('hashchange', fecha);
window.addEventListener('scroll', () => { if (popDe && !fixo) fecha(); }, { passive: true });

/* ---------------- criar o link a partir do texto selecionado ---------------- */
const SIGLAS = { 'CF': 'cf', 'CF/88': 'cf', 'CRFB': 'cf', 'ADCT': 'cf', 'CC': 'l10406', 'CC/02': 'l10406', 'CPC': 'l13105', 'CPC/15': 'l13105', 'CPP': 'dl3689', 'CP': 'dl2848',
  'CDC': 'l8078', 'ECA': 'l8069', 'CTN': 'l5172', 'LEP': 'l7210', 'LINDB': 'dl4657', 'LRF': 'lc101', 'LIA': 'l8429', 'LACP': 'l7347', 'LEF': 'l6830', 'CTB': 'l9503', 'CE': 'l4737' };
const NOMES = [[/constitui[çc][ãa]o/i, 'cf'], [/c[óo]digo civil/i, 'l10406'], [/c[óo]digo de processo civil/i, 'l13105'], [/c[óo]digo de processo penal/i, 'dl3689'],
  [/c[óo]digo penal/i, 'dl2848'], [/c[óo]digo de defesa do consumidor/i, 'l8078'], [/c[óo]digo tribut[áa]rio/i, 'l5172'], [/estatuto da crian[çc]a/i, 'l8069'], [/execu[çc][ãa]o penal/i, 'l7210']];
Vinc.adivinha = function (texto) {
  const t = String(texto || '');
  const r = { art: '', lei: '' };
  const ma = t.match(/\barts?\.?\s*(\d[\d.]*)\s*[º°o]?\s*(-\s*[A-Z]{1,2}\b)?/i);
  if (ma) r.art = ma[1].replace(/\.$/, '') + (ma[2] ? ma[2].replace(/\s/g, '') : '');
  else { const mn = t.trim().length <= 30 && t.trim().match(/^(\d[\d.]*)\s*[º°]?\s*(-\s*[A-Z]{1,2}\b)?/i); if (mn) r.art = mn[1].replace(/\.$/, '') + (mn[2] ? mn[2].replace(/\s/g, '') : ''); }
  if (r.art && /\bADCT\b/.test(t)) r.art = 'ADCT ' + r.art;
  const ml = t.match(/\b(?:Lei\s+Complementar|LC)\s*(?:n[º°o.]*\s*)?(\d[\d.]*)/i) || null;
  if (ml && APP.leis['lc' + ml[1].replace(/\./g, '')]) r.lei = 'lc' + ml[1].replace(/\./g, '');
  if (!r.lei) { const m2 = t.match(/\bDecreto-Lei\s*(?:n[º°o.]*\s*)?(\d[\d.]*)/i); if (m2 && APP.leis['dl' + m2[1].replace(/\./g, '')]) r.lei = 'dl' + m2[1].replace(/\./g, ''); }
  if (!r.lei) { const m3 = t.match(/\bLei\s*(?:n[º°o.]*\s*)?(\d[\d.]*)/i); if (m3 && APP.leis['l' + m3[1].replace(/\./g, '')]) r.lei = 'l' + m3[1].replace(/\./g, ''); }
  if (!r.lei) { for (const [rx, id] of NOMES) if (rx.test(t) && APP.leis[id]) { r.lei = id; break; } }
  if (!r.lei) { const ms = t.match(/\b(CF\/88|CC\/02|CPC\/15|CRFB|ADCT|LINDB|CPC|CPP|CDC|ECA|CTN|LEP|LRF|LIA|LACP|LEF|CTB|CF|CC|CP|CE)\b/); if (ms && APP.leis[SIGLAS[ms[1]]]) r.lei = SIGLAS[ms[1]]; }
  return r;
};
window.Vinc = Vinc;
})();
