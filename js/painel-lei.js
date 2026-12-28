/* =====================================================================
   Leis em Tabelas — abas "Etiquetas" e "Precedentes" do sumário
   Etiquetas: as desta lei, em ordem alfabética, com busca; cada uma mostra
   os artigos que a têm e pode deixar na tabela só esses artigos.
   Precedentes: súmulas, teses e enunciados ligados a artigos desta lei,
   por tabela de precedentes, com busca; cada um leva ao precedente e aos
   artigos a que está ligado.
   ===================================================================== */
'use strict';
(function () {
const P = { busca: { etq: '', prec: '' }, filtro: null, abertas: new Set(), docs: new Map() };
const ch = t => semAcento(t).replace(/\s+/g, ' ').trim();
const ehPrec = id => window.Assuntos ? Assuntos.ehFonte(id) : !!(APP.leis[id] && (APP.DOC_PREC[id] || /^prec-/.test(APP.leis[id].d || '')) && !APP.leis[id].virtual);
P.ehPrec = ehPrec;
/* as abas que fazem sentido nesta tabela */
P.abas = lei => ({ etq: !lei.virtual, prec: !lei.virtual && !ehPrec(lei.id) });

/* nome da linha (artigo, nota inserida, visão geral) */
function nomeLinha(lei, ud, k) {
  if (k === '_geral') return 'Visão geral';
  if (k.startsWith('u:')) return ((ud.c || {})[k] || {}).rot || 'nota';
  if (k.startsWith('_g:')) return 'Anotação geral · ' + k.slice(3);
  const l = lei.linhas.find(x => x.id === k); return l ? (l.r || k) : null;
}
const ordemDe = lei => { const o = new Map(); lei.linhas.forEach((l, i) => o.set(l.id, i)); return o; };
const linkArt = (lei, k, nome) => `<a href="#/lei/${esc(lei.id)}/${encodeURIComponent(k)}" data-art="${esc(k)}">${esc(nome)}</a>`;

/* ---------- etiquetas desta lei ---------- */
P.etiquetas = function () {
  const lei = APP.lei, ud = APP.ud || {}, ord = ordemDe(lei);
  const mapa = new Map();   // chave → { t: forma mais usada, formas, linhas: [] }
  Object.entries(ud.tg || {}).forEach(([k, ts]) => {
    const nome = nomeLinha(lei, ud, k); if (!nome || !ts || !ts.length) return;
    ts.forEach(t => {
      const c = ch(t); const e = mapa.get(c) || { formas: {}, linhas: [] };
      e.formas[t] = (e.formas[t] || 0) + 1; if (!e.linhas.some(x => x.k === k)) e.linhas.push({ k, nome }); mapa.set(c, e);
    });
  });
  return [...mapa.entries()].map(([c, e]) => ({
    c, t: Object.entries(e.formas).sort((a, b) => b[1] - a[1])[0][0],
    linhas: e.linhas.sort((a, b) => (ord.has(a.k) ? ord.get(a.k) : 1e9) - (ord.has(b.k) ? ord.get(b.k) : 1e9))
  })).sort((a, b) => Etq.cmp(a.c, b.c));
};
function desenhaEtq(box) {
  const lei = APP.lei, todas = P.etiquetas(), f = ch(P.busca.etq);
  const vis = f ? todas.filter(e => temTermo(e.c, f)) : todas;
  const fil = P.filtro && P.filtro.lei === lei.id ? todas.find(e => e.c === P.filtro.c) : null;
  const banner = fil ? `<div class="pl-ban">Na tabela, só os artigos com <b>#${esc(fil.t)}</b> (${fil.linhas.length}). <button class="pl-solta">Mostrar todos</button></div>` : '';
  const itens = vis.map(e => {
    const aberta = P.abertas.has(lei.id + '\u0001' + e.c) || (f && vis.length <= 3) || (fil && fil.c === e.c);
    return `<details class="pl-tg${fil && fil.c === e.c ? ' on' : ''}" data-c="${esc(e.c)}"${aberta ? ' open' : ''}><summary><span class="pl-tn">${esc(e.t)}</span><span class="pl-n">${e.linhas.length}</span></summary>
      <div class="pl-arts"><button class="pl-filtra" data-c="${esc(e.c)}">${fil && fil.c === e.c ? 'Mostrar todos na tabela' : 'Só estes na tabela'}</button>${e.linhas.map(x => linkArt(lei, x.k, x.nome)).join('')}</div></details>`;
  }).join('');
  box.innerHTML = banner + (itens || `<p class="pl-vazio">${todas.length ? 'Nenhuma etiqueta com esse nome nesta lei.' : 'Esta lei ainda não tem etiquetas. Elas vêm dos pacotes de etiquetas ou de “🏷 Etiquetas”, no menu ⋮ de uma linha.'}</p>`);
  const cab = $('#plCab'); if (cab) cab.textContent = todas.length ? `${vis.length === todas.length ? todas.length : vis.length + ' de ' + todas.length} etiqueta${todas.length === 1 ? '' : 's'}, em ordem alfabética` : '';
}

/* filtro da tabela: só as linhas com a etiqueta (e os títulos delas) */
P.filtraEtq = function (c) {
  const lei = APP.lei; if (!lei) return;
  if (!c || (P.filtro && P.filtro.lei === lei.id && P.filtro.c === c)) { P.solta(); return; }
  if (typeof Busca !== 'undefined' && (Busca.termo || $('#qLei').value)) { $('#qLei').value = ''; Busca.limpa(); Busca.termo = ''; }
  P.filtro = { lei: lei.id, c };
  P.aplica();
  if (abaAtual() === 'etq') P.desenha('etq');
  const primeira = $('#tab > .ln:not(.cab):not(.h):not(.fora)');
  if (primeira) { history.replaceState(null, '', `#/lei/${lei.id}/${encodeURIComponent(primeira.dataset.k)}`); APP.vaiPara(primeira.dataset.k); }
};
P.solta = function (semDesenhar) {
  const tinha = !!P.filtro; P.filtro = null;
  if (semDesenhar) return;
  if (tinha) { Lugar.mantendo(() => { $$('#tab > .ln.fora').forEach(el => el.classList.remove('fora')); }); if (typeof Busca !== 'undefined') Busca.sumarioFiltro(); Folga.agenda(); }
  if (abaAtual() === 'etq') P.desenha('etq');
};
P.aplica = function () {
  const lei = APP.lei; if (!lei || !P.filtro || P.filtro.lei !== lei.id) return;
  const tg = (APP.ud && APP.ud.tg) || {}, c = P.filtro.c;
  Folga.tudo();
  const todos = $$('#tab > .ln:not(.cab)');
  todos.forEach(el => { if (!el.classList.contains('h')) el.classList.toggle('fora', !(tg[el.dataset.k] || []).some(t => ch(t) === c)); });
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
  if (typeof Busca !== 'undefined') Busca.sumarioFiltro();
};
/* abrir uma lei já filtrada por uma etiqueta (vem da lista de etiquetas de todo o acervo) */
P.pendente = null;
P.abreFiltrada = function (lei, c, k) { P.pendente = { lei, c }; location.hash = `#/lei/${lei}/${encodeURIComponent(k)}`; };
/* depois de redesenhar a tabela */
P.reaplica = function () {
  if (P.pendente && APP.lei && P.pendente.lei === APP.lei.id) {
    P.filtro = P.pendente; P.pendente = null; P.aplica();
    const fil = P.etiquetas().find(e => e.c === P.filtro.c);
    const b = $('#sum .abas button[data-aba="etq"]'); if (b && !b.hidden) b.click();
    if (fil) aviso(`Na tabela, só ${fil.linhas.length === 1 ? 'a linha' : 'as ' + fil.linhas.length + ' linhas'} com #${fil.t}. Para ver todas: “Mostrar todos”, na aba Etiquetas do sumário.`, 'ok', 6000);
    return;
  }
  P.pendente = null;
  if (P.filtro && APP.lei && P.filtro.lei === APP.lei.id) P.aplica(); else if (P.filtro && APP.lei && P.filtro.lei !== APP.lei.id) P.filtro = null;
};
/* etiqueta posta ou tirada numa linha */
P.mudouEtq = function () { if (P.filtro) P.aplica(); if (abaAtual() === 'etq') P.desenha('etq'); };

/* ---------- precedentes ligados a esta lei ---------- */
const ORDEM = ['prec-sv', 'prec-rg', 'prec-repetitivos', 'prec-rqf', 'prec-sumulas-stf', 'prec-sumulas-stj', 'prec-tjsc', 'prec-cjf'];
async function docPrec(id) {
  if (P.docs.has(id)) return P.docs.get(id);
  const p = APP.docDe(id).then(doc => { const m = new Map(); (doc.linhas || []).forEach(l => m.set(l.id, l)); return m; }).catch(() => new Map());
  P.docs.set(id, p); return p;
}
P.precedentes = async function (leiId) {
  if (window.Vinc && !Vinc.pronto) { try { await Vinc.reconstroi(); } catch (e) { } }
  const itens = new Map();
  const poe = (tab, row, art, txt) => {
    if (!tab || !row || !art || !ehPrec(tab)) return;
    const key = tab + '\u0001' + row; const it = itens.get(key) || { tab, row, arts: new Set(), txt: '' };
    it.arts.add(art); if (!it.txt && txt) it.txt = txt; itens.set(key, it);
  };
  /* links desta lei para as tabelas de precedentes (os julgados que os pacotes põem nos artigos, e os seus) */
  ((window.Vinc && Vinc.de[leiId]) || []).forEach(([k, , alvo, art, txt]) => { if (!/^(u:|_g)/.test(k)) poe(alvo, art, k, txt); });
  /* links das tabelas de precedentes para artigos desta lei */
  const pref = leiId + '\u0001';
  Object.entries((window.Vinc && Vinc.idx) || {}).forEach(([key, lst]) => {
    if (!key.startsWith(pref)) return; const art = key.slice(pref.length); if (!art) return;
    lst.forEach(o => poe(o.lei, o.k, art, o.txt));
  });
  const lista = [...itens.values()];
  const tabs = [...new Set(lista.map(i => i.tab))];
  const docs = new Map(await Promise.all(tabs.map(async t => [t, await docPrec(t)])));
  lista.forEach(it => {
    const l = docs.get(it.tab).get(it.row);
    it.r = l ? (l.r || it.row) : (it.txt || it.row);
    it.tx = l ? Parser.textoDe(String(l.h || '').replace(/<span class="sb\b[^"]*">[^<]*<\/span>/g, '')).replace(/\s+/g, ' ').trim() : '';
    it.rv = !!(l && l.rv);
    it.linha = l || { r: it.r };
  });
  return lista.filter(it => docs.get(it.tab).size === 0 || docs.get(it.tab).has(it.row));
};
async function desenhaPrec(box) {
  const lei = APP.lei, ud = APP.ud || {};
  box.innerHTML = '<p class="pl-vazio">Procurando os precedentes ligados a esta lei…</p>';
  const leiId = lei.id;
  const lista = await P.precedentes(leiId);
  if (!APP.lei || APP.lei.id !== leiId || abaAtual() !== 'prec') return;
  const ord = ordemDe(lei), f = ch(P.busca.prec);
  const arts = it => [...it.arts].sort((a, b) => (ord.has(a) ? ord.get(a) : 1e9) - (ord.has(b) ? ord.get(b) : 1e9));
  const vis = f ? lista.filter(it => temTermo(ch(it.r + ' ' + it.tx + ' ' + APP.leis[it.tab].nome + ' ' + arts(it).map(a => nomeLinha(lei, ud, a) || a).join(' ')), f)) : lista;
  const grupos = new Map();
  vis.forEach(it => { (grupos.get(it.tab) || grupos.set(it.tab, []).get(it.tab)).push(it); });
  const pos = t => { const i = ORDEM.indexOf((APP.leis[t] || {}).d); return i < 0 ? 99 : i; };
  const tabs = [...grupos.keys()].sort((a, b) => pos(a) - pos(b) || semAcento(APP.leis[a].nome).localeCompare(semAcento(APP.leis[b].nome), 'pt'));
  const cmp = (typeof Prec !== 'undefined' && Prec.cmpRot) ? (a, b) => Prec.cmpRot(a.linha, b.linha) : (a, b) => a.r.localeCompare(b.r, 'pt', { numeric: true });
  box.innerHTML = tabs.map(t => {
    const its = grupos.get(t).sort(cmp);
    return `<details class="pl-gr" open><summary>${esc(APP.leis[t].nome)}<span class="pl-n">${its.length}</span></summary>${its.map(it =>
      `<div class="pl-pr${it.rv ? ' rv' : ''}"><a class="pl-r" href="#/lei/${esc(it.tab)}/${encodeURIComponent(it.row)}">${esc(it.r)}</a>${it.tx ? `<span class="pl-tx">${esc(it.tx.slice(0, 170))}${it.tx.length > 170 ? '…' : ''}</span>` : ''}
        <div class="pl-arts">${arts(it).map(a => linkArt(lei, a, nomeLinha(lei, ud, a) || a)).join('')}</div></div>`).join('')}</details>`;
  }).join('') || `<p class="pl-vazio">${lista.length ? 'Nenhum precedente com esse texto.' : 'Nenhum precedente ligado a esta lei neste aparelho. Os julgados entram nos artigos com os pacotes “nos artigos citados” (repetitivos, repercussão geral, súmulas) ou com links que você faz numa anotação.'}</p>`;
  const cab = $('#plCab'); if (cab) cab.textContent = lista.length ? `${vis.length === lista.length ? lista.length : vis.length + ' de ' + lista.length} precedente${lista.length === 1 ? '' : 's'} ligado${lista.length === 1 ? '' : 's'} a artigos desta lei` : '';
}

/* ---------- a aba no sumário ---------- */
const abaAtual = () => { const b = $('#sum .abas button.on'); return b ? b.dataset.aba : 'art'; };
P.desenha = function (aba) {
  const lista = $('#sumLista'); if (!lista || !APP.lei) return;
  let topo = $('.pl-topo', lista);
  if (!topo || topo.dataset.aba !== aba) {
    lista.innerHTML = `<div class="pl-topo" data-aba="${aba}"><input type="search" id="plBusca" placeholder="${aba === 'etq' ? 'Procurar etiqueta' : 'Procurar precedente (número, texto ou artigo)'}" autocomplete="off"><p class="pl-cab" id="plCab"></p></div><div class="pl-res" id="plRes"></div>`;
    topo = $('.pl-topo', lista);
    const inp = $('#plBusca'); inp.value = P.busca[aba] || '';
    inp.oninput = deb(() => { P.busca[aba] = inp.value; P.desenha(aba); }, 200);
  }
  const box = $('#plRes');
  if (aba === 'etq') desenhaEtq(box); else desenhaPrec(box);
};
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  const b = t.closest('#sumLista .pl-filtra'); if (b) { e.preventDefault(); P.filtraEtq(b.dataset.c); return; }
  const s = t.closest('#sumLista .pl-solta'); if (s) { e.preventDefault(); P.solta(); return; }
  /* artigo desta lei: vai até ele sem recarregar (o link do precedente segue a rota normal) */
  const a = t.closest('#sumLista a[data-art]');
  if (a && APP.lei) { e.preventDefault(); history.replaceState(null, '', a.getAttribute('href')); APP.vaiPara(a.dataset.art); }
});
document.addEventListener('toggle', e => {
  const d = e.target; if (!d.classList || !d.classList.contains('pl-tg') || !APP.lei) return;
  const k = APP.lei.id + '\u0001' + d.dataset.c; if (d.open) P.abertas.add(k); else P.abertas.delete(k);
}, true);
window.PainelLei = P;
})();
