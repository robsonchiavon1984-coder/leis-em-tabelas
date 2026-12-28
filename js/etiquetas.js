/* =====================================================================
   Leis em Tabelas — etiquetas (tags)
   Palavras ou frases que você põe numa linha (artigo, tema, súmula ou
   linha de anotação). Aparecem na primeira coluna; um clique numa
   etiqueta mostra todas as linhas, de todas as leis e tabelas, com ela.
   Ficam nos seus dados (ud.tg) e entram na cópia de segurança; o índice
   para a busca rápida fica no IndexedDB (kv "etiquetas").
   ===================================================================== */
'use strict';
(function () {
const Etq = { idx: null, rev: 0 };
const ch = t => semAcento(t).replace(/\s+/g, ' ').trim();
/* ordem alfabética: sem acento e sem as aspas ou sinais do começo (“Quorum” fica no Q) */
const COL = new Intl.Collator('pt', { numeric: true, sensitivity: 'base' });
Etq.chave = ch;
Etq.ordem = c => c.replace(/^[^0-9a-z]+/, '') || c;
Etq.cmp = (a, b) => COL.compare(Etq.ordem(a), Etq.ordem(b)) || COL.compare(a, b);
Etq.normal = t => String(t || '').replace(/[\u200b\s]+/g, ' ').replace(/^[#\s,;]+|[\s,;]+$/g, '').trim().slice(0, 80);
Etq.daLinha = (k, ud) => (((ud || APP.ud || {}).tg || {})[k] || []);

/* ---------- índice: { m: { lei: { linha: [etiquetas] } } } ---------- */
Etq.indice = async function () {
  let x = await DB.get('kv', 'etiquetas');
  if (!x || !x.m) x = await Etq.reconstroi();
  Etq.idx = x;
  return x;
};
Etq.reconstroi = async function (vez) {
  let m; const n0 = ((await DB.get('kv', 'etiquetas')) || {}).n || 0;
  try { m = (await Fundo.chama('indices')).etq; }
  catch (e) { m = {}; for (const lei of await DB.chaves('ud')) { const o = Partes.etiquetas(await DB.get('ud', lei)); if (Object.keys(o).length) m[lei] = o; } }
  let ficou = false; const x = { v: 1, m, n: n0 + 1 };
  await DB.muda('kv', 'etiquetas', y => { if (((y && y.n) || 0) !== n0 && (vez || 0) < 5) return undefined; ficou = true; return x; });
  if (!ficou) return Etq.reconstroi((vez || 0) + 1);      // alguém mudou uma etiqueta enquanto lia tudo: lê de novo
  Etq.idx = x; Etq.rev++;
  if (window.Assuntos) Assuntos.mudouEtq();
  return x;
};
/* muda só o que é preciso no índice gravado (outra aba pode ter mudado o resto) */
const gravaM = async fn => { Etq.idx = await DB.muda('kv', 'etiquetas', x => { x = x && x.m ? x : { v: 1, m: {} }; fn(x); x.n = (x.n || 0) + 1; return x; }); Etq.rev++; };
/* as etiquetas de uma lei que chegou de outro aparelho */
Etq.atualizaLei = async function (lei, ud) {
  const x = await Etq.indice(), o = Partes.etiquetas(ud);
  if (JSON.stringify(x.m[lei] || {}) === JSON.stringify(o)) return;
  await gravaM(y => { if (Object.keys(o).length) y.m[lei] = o; else delete y.m[lei]; });
  if (window.Assuntos) Assuntos.mudouEtq();
};
Etq.gravaIndice = async function (lei, k, ts) {
  await Etq.indice();
  await gravaM(x => {
    if (ts && ts.length) (x.m[lei] = x.m[lei] || {})[k] = ts.slice();
    else if (x.m[lei]) { delete x.m[lei][k]; if (!Object.keys(x.m[lei]).length) delete x.m[lei]; }
  });
  if (window.Assuntos) Assuntos.mudouEtq();
};
/* na tabela "Julgados por assunto", a etiqueta é da linha da tabela de origem */
const chaveIdx = (lei, k) => window.Assuntos && lei === Assuntos.ID ? Assuntos.chaveIdx(k) : [lei, k];
/* todas as etiquetas, com a forma escrita mais usada e o número de linhas */
Etq.todas = function (x) {
  const cont = new Map();
  Object.values((x || Etq.idx || { m: {} }).m).forEach(linhas => Object.values(linhas).forEach(ts => ts.forEach(t => {
    const c = ch(t); const e = cont.get(c) || { n: 0, formas: {} };
    e.n++; e.formas[t] = (e.formas[t] || 0) + 1; cont.set(c, e);
  })));
  return [...cont.entries()].map(([c, e]) => ({ c, t: Object.entries(e.formas).sort((a, b) => b[1] - a[1])[0][0], n: e.n }))
    .sort((a, b) => Etq.cmp(a.c, b.c));
};

/* ---------- na tabela ---------- */
Etq.html = function (k, ud) {
  const ts = Etq.daLinha(k, ud);
  return ts.length ? `<div class="tgs">${ts.map(t => `<button class="tg" data-tg="${esc(t)}" title="Ver todas as linhas com a etiqueta “${esc(t)}”">${esc(t)}</button>`).join('')}</div>` : '';
};
Etq.pinta = function (k) {
  const row = document.querySelector(`#tab .ln[data-k="${CSS.escape(k)}"]`); if (!row) return;
  const corpo = Folga.corpo(row), art = corpo && corpo.querySelector('.c.art'); if (!art) return;      // ainda não montada: já virá com a etiqueta
  const v = art.querySelector('.tgs'); if (v) v.remove();
  const h = Etq.html(k); if (!h) return;
  const ops = art.querySelector('.estr') || art.querySelector('.ops');
  if (ops) ops.insertAdjacentHTML('beforebegin', h); else art.insertAdjacentHTML('beforeend', h);
};
Etq.poe = async function (k, ts) {
  const ud = APP.ud, lei = APP.lei && APP.lei.id; if (!ud || !lei) return;
  ud.tg = ud.tg || {};
  if (ts.length) ud.tg[k] = ts; else delete ud.tg[k];
  const [li, ki] = chaveIdx(lei, k);
  await Vinc.durante(async () => { await APP.salvaUDJa(); await Etq.gravaIndice(li, ki, ts); });
  Etq.pinta(k);
  if (window.PainelLei) PainelLei.mudouEtq();
};
/* diálogo da linha: incluir e tirar etiquetas */
Etq.edita = async function (k) {
  const lei = APP.lei; if (!lei) return;
  const l = lei.linhas.find(x => x.id === k);
  const ins = k.startsWith('u:') ? (APP.ud.c[k] || {}).rot || 'nota' : null;
  const nome = l ? (l.r || k) : k === '_geral' ? 'Visão geral' : 'linha de ' + ins;
  const x = await Etq.indice();
  let ts = Etq.daLinha(k).slice();
  const desenha = () => {
    $('#etqAtuais').innerHTML = ts.length ? ts.map((t, i) => `<span class="tg on">${esc(t)}<button data-i="${i}" title="Tirar esta etiqueta">×</button></span>`).join('') : '<span class="mini">Nenhuma etiqueta nesta linha.</span>';
    const ja = new Set(ts.map(ch));
    $('#etqSug').innerHTML = Etq.todas(x).filter(e => !ja.has(e.c)).sort((a, b) => b.n - a.n || a.c.localeCompare(b.c, 'pt', { numeric: true })).slice(0, 60).map(e => `<button class="tg" data-t="${esc(e.t)}" title="${e.n} linha(s)">${esc(e.t)}</button>`).join('');
    $('#etqSugT').style.display = $('#etqSug').innerHTML ? '' : 'none';
  };
  const inclui = async v => {
    const novas = String(v || '').split(/[,;\n]/).map(Etq.normal).filter(Boolean);
    let mudou = false;
    novas.forEach(t => { if (!ts.some(y => ch(y) === ch(t))) { ts.push(t); mudou = true; } });
    if (mudou) { await Etq.poe(k, ts); desenha(); }
  };
  Dlg.abre(`Etiquetas — ${nome}`, `
    <p class="mini">Palavras ou frases para achar esta linha depois (ex.: câncer, medicamentos, prova oral). Separe várias com vírgula. Um clique numa etiqueta, na tabela, mostra todas as linhas com ela, de todas as leis e tabelas.</p>
    <div class="etq-lin"><input type="text" id="etqN" list="etqLista" placeholder="Nova etiqueta" autocomplete="off" style="flex:1"><button class="bt pri" id="etqOk">Incluir</button></div>
    <datalist id="etqLista">${Etq.todas(x).map(e => `<option value="${esc(e.t)}">`).join('')}</datalist>
    <h4>Nesta linha</h4><div class="tgs grandes" id="etqAtuais"></div>
    <h4 id="etqSugT">Etiquetas que você já usa</h4><div class="tgs grandes" id="etqSug"></div>`, [{ t: 'Pronto', pri: true }]);
  desenha();
  const inp = $('#etqN');
  $('#etqOk').onclick = async () => { await inclui(inp.value); inp.value = ''; inp.focus(); };
  inp.onkeydown = async e => { if (e.key === 'Enter') { e.preventDefault(); await inclui(inp.value); inp.value = ''; } };
  $('#etqAtuais').onclick = async e => { const b = e.target.closest('button[data-i]'); if (!b) return; ts.splice(+b.dataset.i, 1); await Etq.poe(k, ts); desenha(); };
  $('#etqSug').onclick = async e => { const b = e.target.closest('button[data-t]'); if (!b) return; await inclui(b.dataset.t); };
  setTimeout(() => inp.focus(), 50);
};

/* ---------- busca por etiqueta, em todas as leis e tabelas ---------- */
const trechoDe = async (lei, k) => {
  try {
    const meta = APP.leis[lei]; if (!meta) return null;
    const ud = (APP.lei && APP.lei.id === lei && APP.ud && !APP.lei.virtual) ? APP.ud : await APP.udDe(lei);
    if (k.startsWith('_g:')) return { nome: meta.nome + ' · ' + k.slice(3), r: 'Anotação geral', tx: Object.values(ud.c[k] || {}).map(v => Parser.textoDe(v)).join(' · ') };
    if (k.startsWith('u:')) {
      if (!(ud.ins || []).some(x => 'u:' + x.id === k)) return null;
      const c = ud.c[k] || {};
      return { nome: meta.nome, r: c.rot || 'nota', tx: Object.entries(c).filter(([kk]) => kk !== 'rot').map(([, v]) => Parser.textoDe(v)).join(' · ') };
    }
    if (k === '_geral') return { nome: meta.nome, r: 'Visão geral', tx: Object.values(ud.c._geral || {}).map(v => Parser.textoDe(v)).join(' · ') };
    const doc = await APP.docDe(lei); const l = doc.linhas.find(x => x.id === k); if (!l) return null;
    return { nome: meta.nome, r: l.r || k, tx: Parser.textoDe((ud.c[k] || {}).txt || l.h || '') };
  } catch (e) { return null; }
};
Etq.abre = async function (sel) {
  const x = await Etq.indice();
  let atual = sel ? ch(sel) : '';
  const lista = () => {
    const f = ch($('#etqF').value);
    let todas = Etq.todas(x).filter(e => !f || temTermo(e.c, f));
    /* sem filtro, só as mais usadas (e a escolhida): com as etiquetas automáticas a lista inteira passa de mil */
    const total = todas.length, LIM = 80;
    if (!f && total > LIM) {
      const top = todas.slice().sort((a, b) => b.n - a.n).slice(0, LIM);
      if (atual && !top.some(e => e.c === atual)) { const e = todas.find(y => y.c === atual); if (e) top.push(e); }
      todas = top.sort((a, b) => Etq.cmp(a.c, b.c));
    }
    $('#etqTodasN').textContent = !f && total > LIM ? `As ${LIM} etiquetas mais usadas, de ${total}. Escreva acima para procurar entre todas.` : '';
    $('#etqTodas').innerHTML = todas.length ? todas.map(e => `<button class="tg${e.c === atual ? ' on' : ''}" data-c="${esc(e.c)}">${esc(e.t)} <small>${e.n}</small></button>`).join('')
      : `<span class="mini">${Etq.todas(x).length ? 'Nenhuma etiqueta com esse nome.' : 'Você ainda não pôs etiquetas. Use “🏷 Etiquetas” no menu ⋮ de uma linha.'}</span>`;
  };
  const mostra = async c => {
    atual = c; lista();
    const box = $('#etqRes'); if (!c) { box.innerHTML = ''; return; }
    const achados = [];
    Object.entries(x.m).forEach(([lei, linhas]) => Object.entries(linhas).forEach(([k, ts]) => { if (ts.some(t => ch(t) === c)) achados.push([lei, k]); }));
    box.innerHTML = `<p class="mini">Procurando ${achados.length} linha(s)…</p>`;
    const grupos = {};
    for (const [lei, k] of achados) { const t = await trechoDe(lei, k); if (t) (grupos[lei] = grupos[lei] || []).push(Object.assign({ k }, t)); }
    const leis = Object.keys(grupos).sort((a, b) => semAcento(APP.leis[a].nome).localeCompare(semAcento(APP.leis[b].nome), 'pt'));
    const n = leis.reduce((s, l) => s + grupos[l].length, 0);
    const nome = (Etq.todas(x).find(e => e.c === c) || { t: c }).t;
    const assunto = window.Assuntos && APP.leis[Assuntos.ID] && !/, arts?\. /i.test(nome) && achados.some(([lei]) => Assuntos.ehFonte(lei))
      ? `<p><a class="bt etq-ass" href="#/lei/${Assuntos.ID}/${encodeURIComponent('@' + nome)}">Ver “${esc(nome)}” em Julgados por assunto →</a></p>` : '';
    box.innerHTML = `<h4>${n} linha${n === 1 ? '' : 's'} com “${esc(nome)}”</h4>` + assunto + leis.map(lei => `<div class="etq-g"><b>${esc(APP.leis[lei].nome)}</b>${grupos[lei].map(it =>
      `<a class="it" href="#/lei/${esc(lei)}/${encodeURIComponent(it.k)}"><span class="r">${esc(it.r)}</span> ${esc(it.tx.slice(0, 220))}${it.tx.length > 220 ? '…' : ''}</a>`).join('')}</div>`).join('');
  };
  Dlg.abre('Etiquetas', `
    <div class="etq-lin"><input type="search" id="etqF" placeholder="Procurar etiqueta" autocomplete="off" style="flex:1"></div>
    <p class="mini" id="etqTodasN"></p><div class="tgs grandes etq-todas" id="etqTodas"></div>
    <div id="etqRes" class="etq-res"></div>`, [{ t: 'Fechar' }]);
  lista();
  $('#etqF').oninput = () => lista();
  $('#etqF').onkeydown = e => { if (e.key === 'Enter') { const b = $('#etqTodas button'); if (b) mostra(b.dataset.c); } };
  $('#etqTodas').onclick = e => { const b = e.target.closest('button[data-c]'); if (b) mostra(b.dataset.c); };
  $('#etqRes').onclick = e => { const a = e.target.closest('a.it, a.etq-ass'); if (a) Dlg.fecha(); };
  if (atual) await mostra(atual); else setTimeout(() => $('#etqF').focus(), 50);
};
/* linha excluída: as etiquetas dela saem do índice */
Etq.esquece = async function (lei, k) {
  const ud = (APP.lei && APP.lei.id === lei && APP.ud) ? APP.ud : null;
  if (ud && ud.tg) delete ud.tg[k];
  const [li, ki] = chaveIdx(lei, k);
  await Etq.gravaIndice(li, ki, []);
};
/* clique numa etiqueta da tabela */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('#tab .tgs .tg');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  Etq.abre(b.dataset.tg);
}, true);
window.Etq = Etq;
})();
