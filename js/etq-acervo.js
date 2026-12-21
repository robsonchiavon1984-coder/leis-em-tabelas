/* =====================================================================
   Leis em Tabelas — etiquetas de todo o acervo (página inicial)
   Como a aba "Etiquetas" do sumário de cada lei, mas com todas as leis e
   tabelas: em ordem alfabética, com busca e índice de letras. Cada etiqueta
   mostra, por lei ou tabela, as linhas que a têm (nas tabelas de
   precedentes, com o começo do texto) e pode abrir a lei já filtrada.
   Rotas: #/etiquetas (todas, de A a Z), #/etiquetas/<termo> (busca) e, só com as
   leis de uma disciplina, #/etiquetas/:<disciplina> e #/etiquetas/:<disciplina>/<termo>.
   ===================================================================== */
'use strict';
(function () {
const A = { abertas: new Set(), cache: null, porC: new Map(), docs: new Map(), volta: null, termo: '', todas: false, vez: 0, disc: '' };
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

/* ---------- só as leis (e tabelas) de uma disciplina: as que têm nela a disciplina principal
   (a CF, que a página da área mostra também em Civil, Penal etc., fica só em Constitucional) ---------- */
const nomeDisc = k => ((APP.discDe && APP.discDe(k)) || {}).nome || k;
A.daDisc = async function (disc) {
  const lista = await A.agrega();
  if (!disc) return lista;
  if (A.cacheD && A.cacheD.lista0 === lista && A.cacheD.disc === disc) return A.cacheD.lista;
  const ls = new Set(Object.values(APP.leis).filter(l => l.d === disc && !l.virtual).map(l => l.id)), out = [];
  lista.forEach(e => {
    const por = new Map(); let n = 0, nt = 0;
    e.por.forEach((v, l) => { if (ls.has(l)) { por.set(l, v); n += v.length; if (ehPrec(l)) nt++; } });
    if (por.size) out.push(Object.assign({}, e, { por, n, nl: por.size - nt, nt }));
  });
  A.cacheD = { lista0: lista, disc, lista: out };
  return out;
};
/* quantas etiquetas tem cada disciplina */
A.contaDiscs = async function () {
  const lista = await A.agrega();
  if (A.cacheC && A.cacheC.lista === lista) return A.cacheC.m;
  const m = new Map();
  lista.forEach(e => {
    const ds = new Set();
    e.por.forEach((v, l) => { const x = APP.leis[l]; if (x && !x.virtual) ds.add(x.d); });
    ds.forEach(d => m.set(d, (m.get(d) || 0) + 1));
  });
  A.cacheC = { lista, m };
  return m;
};
/* na página inicial e na página da área: o 🏷 de cada disciplina, com quantas etiquetas ela tem, e as do filtro */
A.marcaDiscs = async function (raiz) {
  let m; try { m = await A.contaDiscs(); } catch (e) { return; }
  if (!raiz || !raiz.isConnected) return;
  $$('.disc[data-d] .d-etq', raiz).forEach(a => {
    const k = a.closest('.disc').dataset.d, n = m.get(k) || 0;
    a.classList.toggle('oculto', !n);
    a.textContent = '🏷 ' + fmt(n);
    a.title = `${fmt(n)} ${n === 1 ? 'etiqueta' : 'etiquetas'} em ${nomeDisc(k)}: abrir em ordem alfabética, com busca`;
  });
  $$('#qEtqDisc option', raiz).forEach(o => {
    if (!o.value) return;
    const n = m.get(o.value) || 0;
    o.textContent = `${nomeDisc(o.value)} (${fmt(n)})`; o.disabled = !n && o.value !== A.disc;
  });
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
  const disc = A.disc, nd = disc ? nomeDisc(disc) : '';
  document.title = 'Etiquetas' + (disc ? ' — ' + nd : '') + ' — Leis em Tabelas';
  if (!box.firstChild) box.innerHTML = '<p class="mini" style="padding:14px 18px">Reunindo as etiquetas de todas as leis e tabelas…</p>';
  const lista = await A.daDisc(disc);
  if (vez !== A.vez || !box.isConnected) return;
  A.porC = new Map(lista.map(e => [e.c, e]));
  const f = sp(Etq.chave(termo));
  const vis = f ? lista.filter(e => temTermo(e.s, f)) : lista;
  const fontes = new Set(); lista.forEach(e => e.por.forEach((v, l) => fontes.add(l)));
  const cab = !lista.length ? '' : f
    ? `${vis.length === 1 ? '1 etiqueta' : fmt(vis.length) + ' etiquetas'} de ${fmt(lista.length)} com “${esc(termo)}”, em ordem alfabética`
    : `${fmt(lista.length)} etiquetas, em ordem alfabética, em ${fmt(fontes.size)} ${disc ? (fontes.size === 1 ? 'lei ou tabela' : 'leis e tabelas') + ' de ' + esc(nd) : 'leis e tabelas'}`;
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
    ? (disc ? `Ainda não há etiquetas nas leis de ${esc(nd)} neste aparelho. Elas vêm dos pacotes de etiquetas (⇪ Importar anotações) ou de “🏷 Etiquetas”, no menu ⋮ de uma linha.`
      : 'Ainda não há etiquetas neste aparelho. Elas vêm dos pacotes de etiquetas (⇪ Importar anotações) ou de “🏷 Etiquetas”, no menu ⋮ de uma linha.')
    : `Nenhuma etiqueta com “${esc(termo)}”${disc ? ' em ' + esc(nd) : ''}.`;
  box.innerHTML = `<div class="ea-topo"><div class="ea-t"><h2>🏷 ${disc ? 'Etiquetas de ' + esc(nd) : 'Etiquetas de todo o acervo'}</h2><span class="ea-cab" id="eaCab">${cab}</span>
      ${disc ? '<button class="bt ea-todas" title="Mostrar as etiquetas de todas as disciplinas">Todas as disciplinas</button>' : ''}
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
/* etq: undefined (página inicial comum), '' (todas, de A a Z) ou o termo procurado; disc: a disciplina do filtro ('' = todas) */
const rotaDe = t => (A.disc ? '#/etiquetas/:' + A.disc : '#/etiquetas') + (t ? '/' + encodeURIComponent(t) : '');
A.liga = function (etq, disc) {
  const q = $('#qEtqIni'); if (!q) return;
  A.docs = new Map();                       // os textos podem ter mudado desde a última vez
  A.todas = etq === '' && !disc;
  A.disc = disc || '';
  const sel = $('#qEtqDisc');
  const poeDica = () => { q.placeholder = A.disc ? `Procurar etiqueta em ${nomeDisc(A.disc)} (ex.: prescrição, competência)` : 'Procurar etiqueta em todo o acervo (ex.: prescrição, honorários, CF, art. 5º)'; };
  if (sel) { sel.value = A.disc; if (sel.value !== A.disc) A.disc = ''; }
  poeDica();
  const atualiza = () => {
    const t = q.value.trim();
    const qi = $('#qIni'); if ((t || A.disc) && qi && qi.value) { qi.value = ''; ['#iniLeis', '#iniNada'].forEach(s => { const el = $(s); if (el) el.classList.add('oculto'); }); }
    if (t || A.todas || A.disc) { history.replaceState(null, '', rotaDe(t)); A.mostra(t); }
    else { history.replaceState(null, '', '#/'); A.fecha(); }
  };
  q.oninput = deb(atualiza, 200);
  if (sel) sel.onchange = () => { A.disc = sel.value; poeDica(); atualiza(); };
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
  const sel = $('#qEtqDisc'); if (sel) sel.value = '';
  history.replaceState(null, '', '#/'); A.todas = false; A.disc = ''; A.fecha();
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
  if (t.closest('.ea-todas')) { const sel = $('#qEtqDisc'); if (sel) { sel.value = ''; A.todas = true; sel.onchange(); } return; }
  const fb = t.closest('.ea-filtra');
  if (fb) { e.preventDefault(); A.volta = { h: location.hash, y: window.scrollY }; PainelLei.abreFiltrada(fb.dataset.lei, fb.closest('details.ea-tg').dataset.c, fb.dataset.k); return; }
  const a = t.closest('a[href^="#/lei/"]');
  if (a) A.volta = { h: location.hash, y: window.scrollY };
});
window.EtqAcervo = A;
})();
