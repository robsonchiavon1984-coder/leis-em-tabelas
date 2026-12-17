/* =====================================================================
   Leis em Tabelas — canetas (marca-texto, cor da letra, sublinhado)
   No texto da lei, a marca é guardada por posição no texto do artigo;
   nas células de anotação, vira parte do próprio texto anotado.
   ===================================================================== */
'use strict';
const Canetas = {};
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
  const k = row.dataset.k; const cel = row.querySelector('.c.txt'); if (!cel || cel.isContentEditable) return;
  cel.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes)); cel.normalize();
  (APP.ud.hl[k] || []).slice().sort((a, b) => a[0] - b[0]).forEach(([s, e, c]) => envolve(cel, s, e, c));
};
Canetas.pintaTudo = function () { Object.keys(APP.ud.hl || {}).forEach(k => { const row = document.getElementById(domId(k)); if (row) Canetas.pintaLinha(row); }); };
Canetas.temNaLinha = k => !!(APP.ud && APP.ud.hl[k] && APP.ud.hl[k].length);
Canetas.limpaLinha = k => { delete APP.ud.hl[k]; APP.salvaUD(); Canetas.pintaLinha(document.getElementById(domId(k))); };

const pop = $('#selpop');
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
  if (cel.classList.contains('txt')) {
    const s = posTexto(cel, r.startContainer, r.startOffset), e = posTexto(cel, r.endContainer, r.endOffset);
    if (e <= s) { fechaPop(); return; }
    // a nova marca substitui o que havia no trecho; "⌫" só tira
    const lista = (APP.ud.hl[k] || []).flatMap(([a, b2, c]) => {
      if (b2 <= s || a >= e) return [[a, b2, c]];
      const out = []; if (a < s) out.push([a, s, c]); if (b2 > e) out.push([e, b2, c]); return out;
    });
    if (p !== 'x') lista.push([s, e, p]);
    if (lista.length) APP.ud.hl[k] = lista; else delete APP.ud.hl[k];
    Canetas.pintaLinha(row);
  } else {
    // célula de anotação: a marca entra no texto
    const s = posTexto(cel, r.startContainer, r.startOffset), e = posTexto(cel, r.endContainer, r.endOffset);
    if (p === 'x') {
      cel.querySelectorAll('mark.hl').forEach(m => { const rr = document.createRange(); rr.selectNodeContents(m); if (rr.compareBoundaryPoints(Range.END_TO_START, r) < 0 && rr.compareBoundaryPoints(Range.START_TO_END, r) > 0) m.replaceWith(...m.childNodes); });
    } else envolve(cel, s, e, p);
    cel.normalize();
    const col = cel.dataset.k; APP.ud.c[k] = APP.ud.c[k] || {};
    const h = Editor.limpaHTML(cel); if (h) APP.ud.c[k][col] = h; else delete APP.ud.c[k][col];
  }
  APP.salvaUD();
  getSelection().removeAllRanges(); fechaPop();
}));
window.addEventListener('scroll', () => { if (pop.classList.contains('on') && !window.matchMedia('(hover: none)').matches) fechaPop(); }, { passive: true });
window.Canetas = Canetas;
