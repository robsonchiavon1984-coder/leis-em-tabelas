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
const RX_LINK = /<a\b[^>]*?href="#\/lei\/([^"\/?#]+)(?:\/([^"]*))?"[^>]*>([\s\S]*?)<\/a>/gi;
const chave = (lei, art) => lei + '\u0001' + (art || '');
function decod(s) { try { return decodeURIComponent(s || ''); } catch (e) { return s || ''; } }

/* links de um registro de dados do usuário (uma lei ou uma tabela por tema) */
Vinc.extrai = function (lei, ud) {
  const out = [];
  Object.entries((ud && ud.c) || {}).forEach(([k, cols]) => {
    Object.entries(cols || {}).forEach(([col, h]) => {
      if (typeof h !== 'string' || h.indexOf('#/lei/') < 0) return;
      RX_LINK.lastIndex = 0; let m; const vistos = new Set();
      while ((m = RX_LINK.exec(h))) {
        const alvo = m[1], art = decod(m[2]);
        if (alvo === lei && art === k) continue;           // link para o próprio artigo
        const ch = chave(alvo, art); if (vistos.has(ch)) continue; vistos.add(ch);
        out.push([k, col, alvo, art, m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)]);
      }
    });
  });
  return out;
};
function indexa() {
  const idx = {};
  Object.entries(Vinc.de).forEach(([lei, lista]) => (lista || []).forEach(([k, col, alvo, art, txt]) => {
    (idx[chave(alvo, art)] = idx[chave(alvo, art)] || []).push({ lei, k, col, txt });
  }));
  Vinc.idx = idx;
}
const grava = deb(() => DB.put('kv', 'vinculos', { v: 1, de: Vinc.de }).catch(() => { }), 400);

Vinc.carrega = async function () {
  let v = null; try { v = await DB.get('kv', 'vinculos'); } catch (e) { }
  if (v && v.v === 1 && v.de) { Vinc.de = v.de; indexa(); Vinc.pronto = true; return; }
  Vinc.reconstroi();
};
/* varre todos os dados do usuário, um registro por vez (sem carregar tudo na memória) */
let reconstruindo = null;
Vinc.reconstroi = function () {
  if (reconstruindo) { reconstruindo.denovo = true; return reconstruindo.p; }
  const estado = { denovo: false };
  estado.p = (async () => {
    do {
      estado.denovo = false;
      const de = {};
      const d = await DB.abre();
      await new Promise((res, rej) => {
        const q = d.transaction('ud').objectStore('ud').openCursor();
        q.onsuccess = () => { const c = q.result; if (!c) { res(); return; } const l = Vinc.extrai(c.key, c.value); if (l.length) de[c.key] = l; c.continue(); };
        q.onerror = () => rej(q.error);
      });
      if (APP.lei && APP.ud) { const l = Vinc.extrai(APP.lei.id, APP.ud); if (l.length) de[APP.lei.id] = l; else delete de[APP.lei.id]; }
      Vinc.de = de; indexa(); Vinc.pronto = true;
      await DB.put('kv', 'vinculos', { v: 1, de }).catch(() => { });
    } while (estado.denovo);
    reconstruindo = null;
    Vinc.pinta();
  })().catch(e => { reconstruindo = null; console.error(e); });
  reconstruindo = estado;
  return estado.p;
};
/* depois de salvar a lei aberta */
Vinc.atualiza = function (lei, ud) {
  const novo = Vinc.extrai(lei, ud);
  const antigo = Vinc.de[lei] || [];
  if (JSON.stringify(novo) === JSON.stringify(antigo)) return;
  if (novo.length) Vinc.de[lei] = novo; else delete Vinc.de[lei];
  indexa(); grava(); Vinc.pinta();
};
Vinc.para = (lei, art) => Vinc.idx[chave(lei, art)] || [];

/* marcas "↩ N" nos artigos de destino da lei aberta */
Vinc.pinta = function () {
  if (!APP.lei || !document.getElementById('tab')) return;
  const lei = APP.lei.id;
  document.querySelectorAll('#tab .vin').forEach(b => {
    const k = b.dataset.alvo; if (!Vinc.para(lei, k).length) b.remove();
  });
  Object.keys(Vinc.idx).forEach(ch => {
    const [l, art] = ch.split('\u0001'); if (l !== lei) return;
    const n = Vinc.idx[ch].length;
    const tit = `${n} vínculo${n > 1 ? 's' : ''} para ${art ? 'este artigo' : 'esta lei'} — passe o mouse (ou toque) para ver`;
    let alvoEl;
    if (!art) alvoEl = document.querySelector('.lei-cab .meta');
    else { const row = document.getElementById(domId(art)); alvoEl = row && row.querySelector('.c.art'); }
    if (!alvoEl) return;
    let b = alvoEl.querySelector('.vin');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'vin'; b.dataset.alvo = art; const est = alvoEl.querySelector('.estr'); if (est) est.after(b); else alvoEl.appendChild(b); }
    b.textContent = '↩ ' + n; b.title = tit; b.setAttribute('aria-label', tit);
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
  if (APP.lei && APP.lei.id === lei) { const l = APP.lei.linhas.find(x => x.id === k); if (l && l.r) return l.r; }
  const m = String(k).match(/^(ADCT-)?(\d+)(-[A-Z]+)?$/);
  if (m) { const n = +m[2]; const num = n >= 1000 ? n.toLocaleString('pt-BR') : String(n); return (m[1] ? 'ADCT, art. ' : 'Art. ') + num + (n < 10 ? 'º' : '') + (m[3] || ''); }
  return String(k);
}
async function conteudo(lista, alvoLei, alvoArt) {
  const partes = [];
  for (const s of lista) {
    const ud = (APP.lei && APP.lei.id === s.lei && APP.ud) ? APP.ud : await APP.udDe(s.lei);
    let h = ((ud.c || {})[s.k] || {})[s.col] || '';
    if (!h) continue;
    const box = document.createElement('div'); box.innerHTML = h;
    box.querySelectorAll('a[href^="#/lei/"]').forEach(a => {
      const m = a.getAttribute('href').match(/^#\/lei\/([^/]+)(?:\/(.*))?$/);
      if (m && m[1] === alvoLei && decod(m[2]) === alvoArt) a.classList.add('vin-alvo');
    });
    box.querySelectorAll('mark.bs').forEach(x => x.replaceWith(...x.childNodes));
    const nome = (APP.leis[s.lei] || {}).nome || s.lei;
    const ir = `#/lei/${s.lei}/${encodeURIComponent(s.k.startsWith('u:') ? '' : s.k)}`.replace(/\/$/, '');
    partes.push(`<section class="vp-it"><a class="vp-de" href="${esc(ir)}">${esc(nome)} · ${esc(rotuloArt(s.lei, s.k))} · ${esc(nomeCol(ud, s.col))}</a><div class="vp-cel">${box.innerHTML}</div></section>`);
  }
  return partes.join('') || '<p class="mini">O link de origem não existe mais.</p>';
}
async function abre(b, fixar) {
  const lista = Vinc.para(APP.lei.id, b.dataset.alvo);
  if (!lista.length) return;
  clearTimeout(tFecha); popDe = b; fixo = !!fixar;
  pop.innerHTML = '<p class="mini">Carregando…</p>'; pop.classList.add('on'); posiciona(b);
  const h = await conteudo(lista, APP.lei.id, b.dataset.alvo);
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
