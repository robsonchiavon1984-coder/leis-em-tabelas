/* =====================================================================
   Leis em Tabelas — canetas (marca-texto, cor da letra, sublinhado)
   No texto da lei, a marca é guardada por posição no texto do artigo;
   nas células de anotação, vira parte do próprio texto anotado.
   ===================================================================== */
'use strict';
const Canetas = {};
/* paleta (sem preto). Cada caneta é de um tipo — marca-texto (m), cor da letra (f), sublinhado (u), negrito (n1),
   itálico (i1) — e tipos diferentes convivem no mesmo trecho: marca-texto + sublinhado + negrito + cor, por exemplo.
   Uma caneta nova troca só a do mesmo tipo no trecho; a mesma caneta de novo sobre o trecho todo a tira. */
const PALETA = {
  m: [['m1', '#fff176', 'amarelo', '#6b5f10'], ['m2', '#a5e9b4', 'verde', '#1f5a32'], ['m3', '#a9d7ff', 'azul', '#1d4870'], ['m4', '#ffc4dd', 'rosa', '#6b2b48'],
      ['m5', '#ffd199', 'laranja', '#7a4a12'], ['m6', '#dccbff', 'lilás', '#4b3780'], ['m7', '#a6efe3', 'turquesa', '#145f58'], ['m8', '#ffb4ab', 'vermelho', '#7a2a24']],
  f: [['f1', '#c0392b', 'vermelha', '#ff8a7d'], ['f2', '#1d5fb0', 'azul', '#8cc0ff'], ['f3', '#2e7d4f', 'verde', '#7fd6a2'], ['f4', '#c26200', 'laranja', '#ffb066'],
      ['f5', '#7b3fb0', 'roxa', '#c9a2f2'], ['f6', '#b0306f', 'rosa', '#ff8fc4'], ['f7', '#0f7c80', 'turquesa', '#6fe0de'], ['f8', '#8a5a2b', 'marrom', '#e0b183']],
  u: [['u1', '#c0392b', 'vermelho', '#ff8a7d'], ['u2', '#1d5fb0', 'azul', '#8cc0ff']],
};
Canetas.PALETA = PALETA;
const CAT = c => /^[mfu]\d/.test(c) ? c[0] : c;
const ORDEM = { m: 0, u: 1, f: 2, n1: 3, i1: 4 };
(function () {
  const claro = [], escuro = [];
  PALETA.m.forEach(([c, cor, , dk]) => { claro.push(`mark.hl.${c}{background:${cor}}`); escuro.push(`[data-theme=dark] mark.hl.${c}{background:${dk};color:#fff}`); });
  PALETA.f.forEach(([c, cor, , dk]) => { claro.push(`mark.hl.${c}{background:none;color:${cor};font-weight:600}`); escuro.push(`[data-theme=dark] mark.hl.${c}{color:${dk}}`); });
  PALETA.u.forEach(([c, cor, , dk]) => { claro.push(`mark.hl.${c}{background:none;text-decoration:underline 2px ${cor};text-underline-offset:3px}`); escuro.push(`[data-theme=dark] mark.hl.${c}{text-decoration-color:${dk}}`); });
  claro.push('mark.hl.n1{background:none;font-weight:700}', 'mark.hl.i1{background:none;font-style:italic}');
  Canetas.cssWord = claro.join('');
  const bt = [];
  PALETA.m.forEach(([c, cor]) => bt.push(`.pal-${c}{background:${cor}!important}`));
  PALETA.f.forEach(([c, cor]) => bt.push(`.pal-${c}{color:${cor}!important;font-weight:700}`));
  PALETA.u.forEach(([c, cor]) => bt.push(`.pal-${c}{text-decoration:underline 2px ${cor}!important;text-underline-offset:3px}`));
  const st = document.createElement('style'); st.id = 'canetasCss'; st.textContent = claro.concat(escuro, bt).join('\n'); document.head.appendChild(st);
})();
/* lista de trechos [início, fim, caneta]: aplica uma caneta (ou "x", que tira todas) */
function cobre(ls, s, e) { const o = ls.filter(x => x[1] > s && x[0] < e).sort((a, b) => a[0] - b[0]); let pos = s; for (const [a, b] of o) { if (a > pos) return false; pos = Math.max(pos, b); if (pos >= e) return true; } return pos >= e; }
function corta(ls, s, e, se) { return ls.flatMap(([a, b, c]) => (!se(c) || b <= s || a >= e) ? [[a, b, c]] : [...(a < s ? [[a, s, c]] : []), ...(b > e ? [[e, b, c]] : [])]); }
function unePedacos(ls) {
  const por = {}; ls.forEach(x => (por[x[2]] = por[x[2]] || []).push(x)); const out = [];
  Object.entries(por).forEach(([c, xs]) => { xs.sort((a, b) => a[0] - b[0]); let cur = null; xs.forEach(([a, b]) => { if (cur && a <= cur[1]) cur[1] = Math.max(cur[1], b); else { if (cur) out.push(cur); cur = [a, b, c]; } }); if (cur) out.push(cur); });
  return out;
}
Canetas.aplica = function (lista, s, e, p) {
  if (p === 'x') return unePedacos(corta(lista, s, e, () => true));
  const tirar = cobre(lista.filter(x => x[2] === p), s, e);          // a mesma caneta sobre o trecho todo: tira
  const out = corta(lista, s, e, c => CAT(c) === CAT(p));            // troca só a do mesmo tipo
  if (!tirar) out.push([s, e, p]);
  return unePedacos(out);
};
const emOrdem = ls => ls.slice().sort((a, b) => (ORDEM[CAT(a[2])] ?? 9) - (ORDEM[CAT(b[2])] ?? 9) || a[0] - b[0]);
function posTexto(raiz, no, off) {
  let n = 0; const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let x;
  while ((x = w.nextNode())) { if (x === no) return n + off; n += x.nodeValue.length; }
  if (no.nodeType === 1) { // fronteira de elemento
    const r = document.createRange(); r.setStart(raiz, 0); r.setEnd(no, off); return r.toString().length;
  }
  return n;
}
function envolve(raiz, ini, fim, cls) {
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let x, pos = 0; const alvo = [];
  while ((x = w.nextNode())) { const a = pos, b = pos + x.nodeValue.length; if (b > ini && a < fim) alvo.push([x, Math.max(0, ini - a), Math.min(x.nodeValue.length, fim - a)]); pos = b; }
  alvo.forEach(([tn, s, e]) => {
    if (e <= s || !tn.nodeValue.slice(s, e).trim()) return;
    let meio = tn; if (s > 0) meio = tn.splitText(s);
    if (e - s < meio.nodeValue.length) meio.splitText(e - s);
    const m = document.createElement('mark'); m.className = 'hl ' + cls; meio.parentNode.insertBefore(m, meio); m.appendChild(meio);
  });
}
Canetas.pintaLinha = function (row) {
  if (!row || !APP.ud) return;
  Folga.enche(row);
  const k = row.dataset.k; const cel = row.querySelector('.c.txt'); if (!cel || cel.isContentEditable) return;
  cel.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes)); cel.normalize();
  emOrdem(APP.ud.hl[k] || []).forEach(([s, e, c]) => envolve(cel, s, e, c));
};
Canetas.pintaTudo = function () { Object.keys(APP.ud.hl || {}).forEach(k => { const row = document.getElementById(domId(k)); if (row && Folga.corpo(row)) Canetas.pintaLinha(row); }); };
Canetas.temNaLinha = k => !!(APP.ud && APP.ud.hl[k] && APP.ud.hl[k].length);
Canetas.limpaLinha = k => { delete APP.ud.hl[k]; APP.salvaUD(); Canetas.pintaLinha(document.getElementById(domId(k))); };

function marcasDe(cel) {
  const out = [];
  cel.querySelectorAll('mark.hl').forEach(m => {
    const r = document.createRange(); r.selectNodeContents(m);
    const a = posTexto(cel, r.startContainer, r.startOffset), b = posTexto(cel, r.endContainer, r.endOffset);
    if (b > a) m.className.split(/\s+/).filter(c => c && c !== 'hl').forEach(c => out.push([a, b, c]));
  });
  return unePedacos(out);
}
const pop = $('#selpop');
pop.innerHTML = `<div class="sp-l">${PALETA.m.map(([c, , n]) => `<button class="pal-${c}" data-p="${c}" title="Marca-texto ${n} (de novo no mesmo trecho: tira)"></button>`).join('')}<span class="sp-sep"></span>
  <button data-p="n1" title="Negrito"><b>N</b></button><button data-p="i1" title="Itálico"><i>I</i></button>${PALETA.u.map(([c, , n]) => `<button class="pal-${c}" data-p="${c}" title="Sublinhado ${n}">S</button>`).join('')}<span class="sp-sep"></span>
  <button data-p="x" title="Tirar todas as canetas do trecho">⌫</button></div>
 <div class="sp-l">${PALETA.f.map(([c, , n]) => `<button class="pal-${c}" data-p="${c}" title="Letra ${n}">A</button>`).join('')}<span class="sp-sep"></span>
  <button data-p="ler" title="Ler o trecho em voz alta">🔊</button><button data-p="copiar" title="Copiar com a referência">⧉</button><button data-p="vinc" title="Vincular o trecho a um artigo (desta ou de outra lei)">🔗</button></div>`;
let selAtual = null;
function fechaPop() { pop.classList.remove('on'); selAtual = null; }
function abrePop() {
  const s = getSelection();
  if (!s.rangeCount || s.isCollapsed) { fechaPop(); return; }
  const r = s.getRangeAt(0);
  const no = r.commonAncestorContainer.nodeType === 1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
  const cel = no && no.closest && no.closest('#tab .ln:not(.cab) .c.txt, #tab .ln:not(.cab) .c.ed');
  if (!cel || cel.isContentEditable || !r.toString().trim()) { fechaPop(); return; }
  selAtual = { cel, r: r.cloneRange() };
  const b = r.getBoundingClientRect();
  pop.classList.add('on');
  const w = pop.offsetWidth, h = pop.offsetHeight;
  pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + 'px';
  pop.style.top = (b.top - h - 10 > 60 ? b.top - h - 10 : b.bottom + 10) + 'px';
}
let popT = null;
document.addEventListener('selectionchange', () => { clearTimeout(popT); popT = setTimeout(() => { if (window.matchMedia('(hover: none)').matches) abrePop(); else { const s = getSelection(); if (!s.rangeCount || s.isCollapsed) fechaPop(); } }, 260); });
document.addEventListener('mouseup', e => { if (e.target.closest && e.target.closest('#selpop')) return; setTimeout(abrePop, 10); });
pop.addEventListener('mousedown', e => e.preventDefault());
pop.addEventListener('pointerdown', e => e.preventDefault());
$$('#selpop [data-p]').forEach(b => b.addEventListener('click', () => {
  if (!selAtual) return;
  const p = b.dataset.p; const { cel, r } = selAtual;
  const row = APP.linhaDe(cel); const k = row.dataset.k;
  if (p === 'ler') { const t = r.toString(); fechaPop(); getSelection().removeAllRanges(); Voz.lerTexto(t); return; }
  if (p === 'copiar') { const t = r.toString().trim(); fechaPop(); APP.copia(`“${t}” (${APP.referencia(k)})`); return; }
  if (p === 'vinc') {
    const s = posTexto(cel, r.startContainer, r.startOffset), e = posTexto(cel, r.endContainer, r.endOffset);
    const t = r.toString(); fechaPop(); getSelection().removeAllRanges();
    if (e <= s) return;
    Editor.dialogoLink({ texto: t.trim() ? t : '', fixo: true, aoVincular: href => Editor.vinculaTrecho(cel, s, e, href) });
    return;
  }
  const s = posTexto(cel, r.startContainer, r.startOffset), e = posTexto(cel, r.endContainer, r.endOffset);
  if (e <= s) { fechaPop(); return; }
  if (cel.classList.contains('txt')) {
    const lista = Canetas.aplica(APP.ud.hl[k] || [], s, e, p);
    if (lista.length) APP.ud.hl[k] = lista; else delete APP.ud.hl[k];
    Canetas.pintaLinha(row);
  } else {
    // célula de anotação: as marcas ficam no próprio texto; refeitas a partir da lista de trechos
    const lista = Canetas.aplica(marcasDe(cel), s, e, p);
    cel.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes)); cel.normalize();
    emOrdem(lista).forEach(([a, b2, c]) => envolve(cel, a, b2, c));
    cel.normalize();
    const col = cel.dataset.k; APP.ud.c[k] = APP.ud.c[k] || {};
    const h = Editor.limpaHTML(cel); if (h) APP.ud.c[k][col] = h; else delete APP.ud.c[k][col];
  }
  APP.salvaUD();
  getSelection().removeAllRanges(); fechaPop();
}));
window.addEventListener('scroll', () => { if (pop.classList.contains('on') && !window.matchMedia('(hover: none)').matches) fechaPop(); }, { passive: true });
window.Canetas = Canetas;
