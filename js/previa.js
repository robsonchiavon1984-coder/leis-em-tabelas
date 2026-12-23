/* Leis em Tabelas — prévia dos links
   Passando o mouse num link para outro artigo, tema, súmula ou enunciado (nas anotações, na jurisprudência,
   nos comentários, nos julgados e no texto da lei), o conteúdo vinculado aparece numa janelinha, sem sair do
   ponto da leitura: o texto do artigo ou da tese e, recolhidas, as anotações dele. No toque (iPad, celular),
   o primeiro toque mostra a prévia e "Abrir" leva até lá. Um link dentro da prévia abre a prévia dele
   (‹ volta à anterior). Clicar no link, como antes, vai até o artigo. */
'use strict';
(function () {
const ZONAS = '#tab, #iniEtq, #dlgCorpo, #vpop, #epop, #ecPag, .ec-cab, #sumLista .pl-pr';
const pop = document.createElement('div'); pop.id = 'lpop'; pop.className = 'vidro';
pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Prévia do link');
document.body.appendChild(pop);
let de = null, fixo = false, tAbre = null, tFecha = null, pilha = [], vez = 0, ultPonteiro = 'mouse';
const cache = new Map();
const decod = s => { try { return decodeURIComponent(s || ''); } catch (e) { return s || ''; } };
const podeHover = () => matchMedia('(hover:hover)').matches;
function alvoDe(a) {
  const m = (a.getAttribute('href') || '').match(/^#\/lei\/([^/?#]+)(?:\/([^?#]*))?$/);
  if (!m) return null;
  const meta = APP.leis[m[1]];
  if (!meta || meta.virtual) return null;
  const art = decod(m[2]);
  if (art.startsWith('@') || art.startsWith('u:')) return null;
  return { lei: m[1], art, cita: a.dataset.cita || '' };
}
const elegivel = a => a && a.closest(ZONAS) && !a.closest('[contenteditable="true"]') && !a.closest('#lpop') && alvoDe(a);

/* texto e dados da lei de destino (a aberta já está na memória) */
async function dados(lei) {
  if (APP.lei && APP.lei.id === lei && !APP.lei.virtual && APP.ud) return { linhas: APP.lei.linhas, epi: APP.lei.epi, ementa: APP.lei.ementa, ud: APP.ud, aberta: true };
  const c = cache.get(lei); if (c) return c;
  const doc = await APP.docDe(lei); const ud = await APP.udDe(lei);
  const r = { linhas: window.Estr ? Estr.aplica(doc.linhas, ud) : doc.linhas, epi: doc.epi, ementa: doc.ementa, ud };
  cache.set(lei, r); return r;
}
const vazio = h => !String(h || '').replace(/<(?!img)[^>]+>/g, '').replace(/&nbsp;|\s|\u200b/g, '');
async function conteudo(alvo) {
  const meta = APP.leis[alvo.lei];
  const d = await dados(alvo.lei);
  const ec = window.Emendas && Emendas.eh(alvo.lei), curto = APP.nomeCurto && !ec ? APP.nomeCurto(alvo.lei) : meta.nome;
  if (!alvo.art) {
    const ed = (CFG.leiEd || {})[alvo.lei] || {};
    const epi = ed.epi != null ? ed.epi : d.epi, em = ed.ementa != null ? ed.ementa : d.ementa;
    const n = d.linhas.filter(l => l.t === 'a').length;
    return { tit: meta.nome, ir: '#/lei/' + alvo.lei, corpo: `${epi ? `<p class="lp-epi">${esc(epi)}</p>` : ''}${em ? `<p class="lp-em">${esc(em)}</p>` : ''}<p class="mini">${n.toLocaleString('pt-BR')} ${meta.rotulo || 'artigos'}.</p>` };
  }
  const k = alvo.art === '_geral' ? '_geral' : APP.achaArt(d.linhas, alvo.art);
  const l = k && k !== '_geral' ? d.linhas.find(x => x.id === k) : null;
  const ir = '#/lei/' + alvo.lei + '/' + encodeURIComponent(k || alvo.art);
  if (!k || (k !== '_geral' && !l)) return { falta: true, tit: `${curto} · ${alvo.art}`, ir, corpo: '<p class="mini">Não achei este ponto na lei (o texto pode ter mudado). “Abrir” leva à lei.</p>' };
  const c = (d.ud.c || {})[k] || {};
  const txt = k === '_geral' ? '' : (c.txt != null ? c.txt : ((d.aberta && APP.remAtual && APP.remAtual.html[k]) || l.h || ''));
  const cols = ((d.ud.cols) || CFG.cols || []).filter(x => x.k !== 'art' && x.k !== 'txt' && !vazio(c[x.k]));
  const cam = l ? APP.grupoDe(d.linhas, k).map(x => x[1]) : [];
  let corpo = '';
  /* link para o trecho de uma emenda que mudou um artigo: só o trecho (o artigo da emenda pode ter dezenas) */
  const trecho = alvo.cita && window.Emendas && c.txt == null && l ? Emendas.trecho(l.h, alvo.cita) : null;
  if (trecho) corpo += `<p class="mini lp-tr">Trecho que trata deste artigo; “Abrir” mostra a emenda inteira.</p><div class="lp-txt">${Emendas.pontos(trecho)}</div>`;
  else if (!vazio(txt)) corpo += `<div class="lp-txt${l && l.rv ? ' rv' : ''}">${window.Emendas ? Emendas.pontos(txt) : txt}</div>`;
  cols.forEach((col, i) => { corpo += `<details class="lp-nota"${!corpo && i === 0 ? ' open' : ''}><summary>${esc(col.n)}</summary><div class="lp-cel">${c[col.k]}</div></details>`; });
  if (!corpo) corpo = '<p class="mini">Sem texto nem anotação neste ponto.</p>';
  const rot = k === '_geral' ? 'Visão geral' : (l.r || k);
  return { tit: `${curto} · ${rot}${l && l.rb ? ' · ' + l.rb : ''}${l && l.rv ? ' (revogado)' : ''}`, cam: cam.slice(-2).join(' › '), ir, corpo };
}

/* ---------- janela ---------- */
function posiciona() {
  if (!de || !de.isConnected) return;
  const r = de.getBoundingClientRect(); const w = Math.min(580, innerWidth - 16);
  pop.style.width = w + 'px';
  const x = Math.min(Math.max(8, r.left - 12), innerWidth - w - 8);
  const h = pop.offsetHeight;
  let y = r.bottom + 6;
  if (y + h > innerHeight - 8) { const yc = r.top - h - 6; y = yc >= 8 ? yc : Math.max(8, innerHeight - h - 8); }
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
async function mostra(alvo, empilha) {
  const minha = ++vez;
  if (empilha) pilha.push(alvo); else pilha = [alvo];
  if (!pop.classList.contains('on')) { pop.innerHTML = '<p class="mini lp-carr">Carregando…</p>'; pop.classList.add('on'); posiciona(); }
  let h;
  try { h = await conteudo(alvo); }
  catch (e) { h = { tit: (APP.leis[alvo.lei] || {}).nome || alvo.lei, ir: '#/lei/' + alvo.lei, corpo: `<p class="mini">Não foi possível carregar este conteúdo agora (${esc(e.message || 'erro')}). “Abrir” leva até lá.</p>` }; }
  if (minha !== vez) return;
  pop.innerHTML = `<div class="lp-cab">${pilha.length > 1 ? '<button type="button" class="lp-volta" title="Voltar à prévia anterior">‹</button>' : ''}<span class="lp-tit">${esc(h.tit)}</span>
    <a class="lp-abrir" href="${esc(h.ir)}"${alvo.cita ? ` data-cita="${esc(alvo.cita)}"` : ''} title="Ir até lá (sai do ponto de leitura atual)">Abrir ↗</a><button type="button" class="lp-x" title="Fechar (Esc)" aria-label="Fechar">×</button></div>
    ${h.cam ? `<div class="lp-cam">${esc(h.cam)}</div>` : ''}<div class="lp-corpo">${h.corpo}</div>`;
  pop.scrollTop = 0;
  posiciona();
}
function abre(a, fix) { de = a; fixo = !!fix; clearTimeout(tFecha); mostra(alvoDe(a), false); }
function fecha() { pop.classList.remove('on'); de = null; fixo = false; pilha = []; vez++; }
const Previa = { conteudo, fecha, aberta: () => pop.classList.contains('on'), esquece: () => cache.clear() };
window.Previa = Previa;

document.addEventListener('pointerdown', e => { ultPonteiro = e.pointerType || 'mouse'; }, true);
document.addEventListener('mouseover', e => {
  const t = e.target; if (!t.closest) return;
  if (t.closest('#lpop')) { clearTimeout(tFecha); clearTimeout(tAbre); return; }
  const a = t.closest('a[href^="#/lei/"]');
  if (a && podeHover() && elegivel(a)) {
    clearTimeout(tFecha);
    if (de !== a && !fixo) { clearTimeout(tAbre); tAbre = setTimeout(() => { if (a.matches(':hover')) abre(a, false); }, 300); }
    return;
  }
  clearTimeout(tAbre);
  if (de && !fixo) { clearTimeout(tFecha); tFecha = setTimeout(fecha, 320); }
});
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  if (t.closest('#lpop')) {
    if (t.closest('.lp-x')) { e.preventDefault(); fecha(); return; }
    if (t.closest('.lp-volta')) { e.preventDefault(); fixo = true; pilha.pop(); const a = pilha.pop(); if (a) mostra(a, true); return; }
    if (t.closest('.lp-abrir')) { setTimeout(fecha, 0); return; }
    const a = t.closest('a[href^="#/lei/"]');
    if (a && alvoDe(a) && !(e.ctrlKey || e.metaKey || e.shiftKey)) { e.preventDefault(); e.stopPropagation(); fixo = true; mostra(alvoDe(a), true); return; }
    fixo = true;          // mexeu na prévia (abriu uma anotação, rolou): fica aberta até fechar
    return;
  }
  const a = t.closest('a[href^="#/lei/"]');
  if (a && (ultPonteiro === 'touch' || ultPonteiro === 'pen' || !podeHover()) && elegivel(a) && !(de === a && fixo)) {
    e.preventDefault(); e.stopPropagation(); abre(a, true); return;      // toque: 1º mostra a prévia; 2º toque (ou "Abrir") vai até lá
  }
  if (de && !(a && a === de)) fecha();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && de) { e.stopPropagation(); fecha(); } }, true);
window.addEventListener('hashchange', () => { fecha(); cache.clear(); });
window.addEventListener('scroll', () => { if (de && !fixo) fecha(); else if (de) posiciona(); }, { passive: true });
window.addEventListener('resize', () => { if (de) posiciona(); });
})();
