/* =====================================================================
   Leis em Tabelas — etiquetas de todo o acervo (página inicial)
   Como a aba "Etiquetas" do sumário de cada lei, mas com todas as leis e
   tabelas: em ordem alfabética, com busca e índice de letras. Cada etiqueta
   mostra, por lei ou tabela, as linhas que a têm (nas tabelas de
   precedentes, com o começo do texto) e pode abrir a lei já filtrada.
   Rotas: #/etiquetas (todas, de A a Z) e #/etiquetas/<termo> (busca).
   ===================================================================== */
'use strict';
(function () {
const A = { abertas: new Set(), cache: null, porC: new Map(), docs: new Map(), volta: null, termo: '', todas: false, vez: 0 };
const sp = s => s.replace(/[^0-9a-z]+/g, ' ').trim();          // para procurar sem pontuação ("cf art 5" acha "CF, art. 5º")
const ehPrec = id => window.PainelLei ? PainelLei.ehPrec(id) : false;
const ORDEM = ['prec-sv', 'prec-rg', 'prec-repetitivos', 'prec-rqf', 'prec-sumulas-stf', 'prec-sumulas-stj', 'prec-tjsc', 'prec-cjf'];
const fmt = n => n.toLocaleString('pt-BR');
/* rola até a etiqueta, logo abaixo da barra fixa (título e letras) */
const rolaAte = el => {
  const bar = $('#iniEtq .ea-topo'); if (!el) return;
  const topo = bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight : 0;
  window.scrollTo(0, Math.max(0, el.getBoundingClientRect().top + window.scrollY - topo - 4));
};
const ativo = () => { const b = $('#iniEtq'); return !!(b && !b.classList.contains('oculto')); };
A.ativo = ativo;

/* ---------- todas as etiquetas: { c, o, s, t, n (linhas), nl (leis), nt (tabelas), por: Map(lei → [linhas]) } ---------- */
A.agrega = async function () {
  const x = Etq.idx || await Etq.indice();
  if (A.cache && A.cache.rev === Etq.rev && A.cache.x === x) return A.cache.lista;
  const mapa = new Map();
  Object.entries(x.m || {}).forEach(([lei, linhas]) => {
    if (!APP.leis[lei] || APP.leis[lei].virtual) return;
    Object.entries(linhas).forEach(([k, ts]) => (ts || []).forEach(t => {
      const c = Etq.chave(t); if (!c) return;
      let e = mapa.get(c); if (!e) mapa.set(c, e = { formas: {}, por: new Map(), n: 0 });
      e.formas[t] = (e.formas[t] || 0) + 1;
      let l = e.por.get(lei); if (!l) e.por.set(lei, l = []);
      if (!l.includes(k)) { l.push(k); e.n++; }
    }));
  });
  const lista = [...mapa].map(([c, e]) => {
    let nt = 0; e.por.forEach((v, lei) => { if (ehPrec(lei)) nt++; });
    return { c, o: Etq.ordem(c), s: sp(c), t: Object.entries(e.formas).sort((a, b) => b[1] - a[1])[0][0], n: e.n, nl: e.por.size - nt, nt, por: e.por };
  }).sort((a, b) => Etq.cmp(a.c, b.c));
  A.cache = { x, rev: Etq.rev, lista };
  return lista;
};

/* ---------- linhas de cada lei ou tabela: posição, rótulo e, nos precedentes, o começo do texto ---------- */
function docDe(lei) {
  if (A.docs.has(lei)) return A.docs.get(lei);
  const prec = ehPrec(lei);
  const p = APP.docDe(lei).then(doc => {
    const m = new Map();
    (doc.linhas || []).forEach((l, i) => {
      if (l.t === 'h' || !l.id) return;
      m.set(l.id, { i, r: l.r || l.id, rv: !!l.rv, tx: prec ? Parser.textoDe(String(l.h || '').replace(/<span class="sb\b[^"]*">[^<]*<\/span>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 171) : '' });
    });
    return m;
  }).catch(() => new Map());
  A.docs.set(lei, p); return p;
}
const posTab = lei => { const i = ORDEM.indexOf((APP.leis[lei] || {}).d); return i < 0 ? 99 : i; };
async function grupos(e) {
  const leis = [...e.por.keys()];
  const docs = new Map(await Promise.all(leis.map(async l => [l, await docDe(l)])));
  const gs = [];
  for (const lei of leis) {
    const doc = docs.get(lei); let ud = null; const its = [];
    for (const k of e.por.get(lei)) {
      if (k === '_geral') { its.push({ k, nome: 'Visão geral', i: -1, tx: '' }); continue; }
      if (k.startsWith('_g:')) { its.push({ k, nome: 'Anotação geral · ' + k.slice(3), i: 1e9, tx: '' }); continue; }
      if (k.startsWith('u:')) {
        ud = ud || await APP.udDe(lei);
        if (!(ud.ins || []).some(x => 'u:' + x.id === k)) continue;
        its.push({ k, nome: ((ud.c || {})[k] || {}).rot || 'nota', i: 1e9, tx: '' }); continue;
      }
      const l = doc.get(k);
      if (l) its.push({ k, nome: l.r, i: l.i, tx: l.tx, rv: l.rv });
      else if (!doc.size) its.push({ k, nome: k, i: 1e9, tx: '' });     // texto da lei não está neste aparelho: mostra o código da linha
    }
    if (!its.length) continue;
    its.sort((a, b) => a.i - b.i);
    gs.push({ lei, its, prec: ehPrec(lei) });
  }
  const nome = l => semAcento(APP.leis[l].nome);
  return gs.sort((a, b) => (a.prec - b.prec) || (a.prec ? posTab(a.lei) - posTab(b.lei) : 0) || nome(a.lei).localeCompare(nome(b.lei), 'pt', { numeric: true }));
}
const href = (lei, k) => `#/lei/${esc(lei)}/${encodeURIComponent(k)}`;
function preenche(d) { if (!d._p) d._p = enche(d); return d._p; }
async function enche(d) {
  const e = A.porC.get(d.dataset.c), box = d.querySelector('.ea-in'); if (!e || !box) return;
  box.innerHTML = '<p class="mini">Procurando as linhas…</p>';
  const gs = await grupos(e);
  const assunto = window.Assuntos && APP.leis[Assuntos.ID] && !/, arts?\. /i.test(e.t) && gs.some(g => Assuntos.ehFonte(g.lei))
    ? `<a class="bt ea-ass" href="#/lei/${Assuntos.ID}/${encodeURIComponent('@' + e.t)}">Ver “${esc(e.t)}” em Julgados por assunto →</a>` : '';
  box.innerHTML = (assunto ? `<p class="ea-ass-p">${assunto}</p>` : '') + (gs.map(g => {
    const nm = esc(APP.leis[g.lei].nome), k0 = g.its[0].k;
    const corpo = g.prec
      ? g.its.map(it => `<div class="ea-pr${it.rv ? ' rv' : ''}"><a class="ea-r" href="${href(g.lei, it.k)}">${esc(it.nome)}</a>${it.tx ? `<span class="ea-tx">${esc(it.tx.slice(0, 170))}${it.tx.length > 170 ? '…' : ''}</span>` : ''}</div>`).join('')
      : `<div class="ea-arts">${g.its.map(it => `<a href="${href(g.lei, it.k)}">${esc(it.nome)}</a>`).join('')}</div>`;
    return `<div class="ea-g${g.prec ? ' prec' : ''}"><div class="ea-gt"><a class="ea-lei" href="${href(g.lei, k0)}">${nm}</a><span class="pl-n">${g.its.length}</span>
      <button class="ea-filtra" data-lei="${esc(g.lei)}" data-k="${esc(k0)}" title="Abre ${nm} mostrando na tabela só ${g.its.length === 1 ? 'a linha' : 'as linhas'} com esta etiqueta">Só ${g.its.length === 1 ? 'esta' : 'estas'} na tabela</button></div>${corpo}</div>`;
  }).join('') || '<p class="mini">As linhas com esta etiqueta não estão mais nas leis deste aparelho.</p>');
}

/* ---------- a lista ---------- */
const letra = e => { const c = e.o.charAt(0); return /[a-z]/.test(c) ? c.toUpperCase() : '0–9'; };
A.mostra = async function (termo) {
  const box = $('#iniEtq'); if (!box) return;
  const vez = ++A.vez;
  A.termo = termo = (termo || '').trim();
  box.classList.remove('oculto');
  ['#iniGrupos', '#iniLeis'].forEach(s => { const el = $(s); if (el) el.classList.add('oculto'); });
  document.title = 'Etiquetas — Leis em Tabelas';
  if (!box.firstChild) box.innerHTML = '<p class="mini" style="padding:14px 18px">Reunindo as etiquetas de todas as leis e tabelas…</p>';
  const lista = await A.agrega();
  if (vez !== A.vez || !box.isConnected) return;
  A.porC = new Map(lista.map(e => [e.c, e]));
  const f = sp(Etq.chave(termo));
  const vis = f ? lista.filter(e => e.s.includes(f)) : lista;
  const fontes = new Set(); lista.forEach(e => e.por.forEach((v, l) => fontes.add(l)));
  const cab = !lista.length ? '' : f
    ? `${vis.length === 1 ? '1 etiqueta' : fmt(vis.length) + ' etiquetas'} de ${fmt(lista.length)} com “${esc(termo)}”, em ordem alfabética`
    : `${fmt(lista.length)} etiquetas, em ordem alfabética, em ${fmt(fontes.size)} leis e tabelas`;
  let ult = '', itens = '';
  const letras = [];
  vis.forEach(e => {
    const L = letra(e); let ancora = '';
    if (!f && L !== ult) { ancora = ` id="ea-L-${L === '0–9' ? '0' : L}"`; letras.push(L); ult = L; }
    const auto = f && vis.length <= 3 && !A.abertas.has(e.c);
    const aberta = A.abertas.has(e.c) || auto;
    const q = [e.nl ? `${e.nl} ${e.nl === 1 ? 'lei' : 'leis'}` : '', e.nt ? `${e.nt} ${e.nt === 1 ? 'tabela' : 'tabelas'}` : ''].filter(Boolean).join(' · ');
    itens += `<details class="ea-tg" data-c="${esc(e.c)}"${ancora}${auto ? ' data-auto="1"' : ''}${aberta ? ' open' : ''}><summary><span class="ea-tn">${esc(e.t)}</span><span class="ea-q">${q}</span><span class="pl-n" title="linhas com esta etiqueta">${fmt(e.n)}</span></summary><div class="ea-in"></div></details>`;
  });
  const vazio = !lista.length
    ? 'Ainda não há etiquetas neste aparelho. Elas vêm dos pacotes de etiquetas (⇪ Importar anotações) ou de “🏷 Etiquetas”, no menu ⋮ de uma linha.'
    : `Nenhuma etiqueta com “${esc(termo)}”.`;
  box.innerHTML = `<div class="ea-topo"><div class="ea-t"><h2>🏷 Etiquetas de todo o acervo</h2><span class="ea-cab" id="eaCab">${cab}</span>
      <button class="bt ea-sobe" title="Voltar ao campo de busca">↑ Procurar</button><a class="bt" href="#/" title="Voltar aos cartões da página inicial">× Fechar</a></div>
      ${letras.length > 1 ? `<nav class="ea-letras">${letras.map(L => `<button data-l="${L === '0–9' ? '0' : L}">${L}</button>`).join('')}</nav>` : ''}</div>
    <div class="ea-lista">${itens || `<p class="ea-vazio">${vazio}</p>`}</div>`;
  await Promise.all([...box.querySelectorAll('details.ea-tg[open]')].map(preenche));
  if (vez !== A.vez) return;
  if (A.volta && A.volta.h === location.hash) { const y = A.volta.y; A.volta = null; window.scrollTo(0, y); }
};
A.fecha = function () {
  A.vez++;
  const box = $('#iniEtq'); if (box) { box.classList.add('oculto'); box.innerHTML = ''; }
  const g = $('#iniGrupos'); if (g) g.classList.remove('oculto');
  document.title = 'Leis em Tabelas — código anotado';
};

/* ---------- ligação com a página inicial ---------- */
/* etq: undefined (página inicial comum), '' (todas, de A a Z) ou o termo procurado */
A.liga = function (etq) {
  const q = $('#qEtqIni'); if (!q) return;
  A.docs = new Map();                       // os textos podem ter mudado desde a última vez
  A.todas = etq === '';
  q.oninput = deb(() => {
    const t = q.value.trim();
    const qi = $('#qIni'); if (t && qi && qi.value) { qi.value = ''; ['#iniLeis', '#iniNada'].forEach(s => { const el = $(s); if (el) el.classList.add('oculto'); }); }
    if (t) { history.replaceState(null, '', '#/etiquetas/' + encodeURIComponent(t)); A.mostra(t); }
    else if (A.todas) { history.replaceState(null, '', '#/etiquetas'); A.mostra(''); }
    else { history.replaceState(null, '', '#/'); A.fecha(); }
  }, 200);
  q.onkeydown = e => {
    if (e.key !== 'Enter') return;
    const d = $('#iniEtq details.ea-tg'); if (!d) return;
    d.open = true; rolaAte(d);
  };
  if (etq !== undefined) { q.value = etq; A.mostra(etq); }
};
/* começou a procurar lei: a lista de etiquetas sai */
A.sai = function () {
  if (!ativo()) return;
  const q = $('#qEtqIni'); if (q) q.value = '';
  history.replaceState(null, '', '#/'); A.todas = false; A.fecha();
};

document.addEventListener('toggle', e => {
  const d = e.target; if (!d.classList || !d.classList.contains('ea-tg')) return;
  if (d.open) { if (d.dataset.auto) delete d.dataset.auto; else A.abertas.add(d.dataset.c); preenche(d); }
  else A.abertas.delete(d.dataset.c);
}, true);
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest || !t.closest('#iniEtq')) return;
  const l = t.closest('.ea-letras button[data-l]');
  if (l) { rolaAte($('#ea-L-' + l.dataset.l)); return; }
  if (t.closest('.ea-sobe')) { const q = $('#qEtqIni'); window.scrollTo(0, 0); if (q) q.focus(); return; }
  const fb = t.closest('.ea-filtra');
  if (fb) { e.preventDefault(); A.volta = { h: location.hash, y: window.scrollY }; PainelLei.abreFiltrada(fb.dataset.lei, fb.closest('details.ea-tg').dataset.c, fb.dataset.k); return; }
  const a = t.closest('a[href^="#/lei/"]');
  if (a) A.volta = { h: location.hash, y: window.scrollY };
});
window.EtqAcervo = A;
})();
