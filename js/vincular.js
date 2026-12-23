/* Leis em Tabelas — janela "Vincular": escolher a lei e o artigo de destino de um link.
   Uma caixa de procura entende nome, número, sigla e o artigo junto ("cc 186", "art. 5º cf", "8.245", "súmula 7 stj",
   "tema 1.076"); abaixo dela, a lei aberta, as usadas há pouco e todas as outras por disciplina, em ordem de espécie e número.
   Ao lado, o destino escolhido com o texto do artigo, para conferir antes de vincular. */
'use strict';
(function () {
const REC = 'lt-vinc-rec';
const recentes = () => { try { return (JSON.parse(localStorage.getItem(REC) || '[]') || []).filter(id => APP.leis[id] && !APP.leis[id].virtual); } catch (e) { return []; } };
const lembra = id => { try { localStorage.setItem(REC, JSON.stringify([id, ...recentes().filter(x => x !== id)].slice(0, 8))); } catch (e) { } };
const toque = () => matchMedia('(hover: none)').matches;
const ehTabela = l => !!(l && l.rotulo);
const unidade = l => !ehTabela(l) ? 'Artigo' : { temas: 'Tema', 'súmulas': 'Súmula', enunciados: 'Enunciado' }[l.rotulo] || 'Número';
let area = '', aberta = '';

/* o que o trecho selecionado diz: "art. 186 do Código Civil", "Súmula 7/STJ", "Tema 1.076 do STJ" */
function palpite(texto) {
  const g = window.Vinc ? Vinc.adivinha(texto) : { art: '', lei: '' };
  if (!g.lei && /s[úu]mula|\bSV\b|\btema\b|enunciado/i.test(texto) && texto.trim().length < 80) {
    const t = texto.replace(/[()[\].;,]+\s*$/, '').replace(/\/|\s-\s/g, ' ').replace(/\bn[.º°o]*\s*(?=\d)/i, '').trim();
    const d = window.Rapida ? Rapida.destinos(t) : []; if (d.length === 1) return { lei: d[0].lei, art: d[0].art };
  }
  return g;
}

Editor.dialogoLink = function (op) {
  op = op || {};
  const texto = op.texto || '', g = palpite(texto);
  const leiAqui = APP.lei && !APP.lei.virtual && APP.leis[APP.lei.id] ? APP.lei.id : '';
  const est = { lei: g.lei || leiAqui, vez: 0, itens: [], ativo: -1 };
  aberta = '';
  Dlg.abre(op.fixo ? 'Vincular o trecho selecionado' : 'Vincular a um artigo', `<div class="lk">
    <div class="lk-esq">
      <input type="search" id="lkQ" class="lk-q" placeholder="cc 186 · art. 5º cf · locações · 8.245 · súmula 7 stj" autocomplete="off" spellcheck="false" aria-label="Procurar a lei, o artigo, a súmula ou o tema">
      <div class="lk-areas" role="group" aria-label="Área"></div>
      <div class="lk-lista" role="listbox" aria-label="Leis e tabelas"></div>
    </div>
    <div class="lk-dir">
      <div class="lk-rot">Destino do link</div>
      <div class="lk-lei" id="lkLeiNome"></div><input type="hidden" id="lkLei">
      <label class="lin"><span id="lkUni">Artigo</span> <input type="text" id="lkArt" value="${esc(g.art)}" placeholder="ex.: 5, 1.358-A, ADCT 3" autocomplete="off"></label>
      <div class="lk-prev" id="lkPrev" aria-live="polite"></div>
      ${op.fixo ? `<p class="mini">O trecho selecionado vira o link: “${esc(texto.length > 120 ? texto.slice(0, 117) + '…' : texto)}”.</p>` : `<label class="lin">Texto do link <input type="text" id="lkTxt" value="${esc(texto)}" placeholder="ex.: art. 5º da CF"></label>`}
      <label class="lin">ou site <input type="text" id="lkUrl" placeholder="https://…" autocomplete="off"></label>
      <p class="mini lk-err" id="lkErr" role="alert"></p>
    </div></div>`,
  [{ t: 'Cancelar' }, { t: 'Vincular', pri: true, fn: vincula }]);
  const dlg = $('#dlgCorpo'), q = $('#lkQ'), lista = $('.lk-lista', dlg), art = $('#lkArt'), pri = $('#dlgRod .bt.pri');
  delete dlg.dataset.ok;
  const err = m => { const p = $('#lkErr'); if (p) { p.textContent = m; p.style.display = m ? '' : 'none'; } return false; };
  const limpaErr = () => { delete dlg.dataset.ok; err(''); };
  err('');

  /* ---------- destino e conferência do texto ---------- */
  const mostraLei = () => {
    const l = APP.leis[est.lei]; $('#lkLei').value = l ? l.id : '';
    $('#lkLeiNome').innerHTML = l ? `<i style="background:${APP.corLei(l.id)}"></i><b>${esc(l.nome)}</b>` : '<span class="mini">Escolha a lei na lista ao lado.</span>';
    $('#lkUni').textContent = unidade(l);
    art.placeholder = ehTabela(l) ? 'ex.: 7' : 'ex.: 5, 1.358-A, ADCT 3';
  };
  const confere = async () => {
    const minha = ++est.vez, p = $('#lkPrev'), l = APP.leis[est.lei]; if (!p) return;
    if (!l) { p.innerHTML = ''; return; }
    const a = art.value.trim();
    let c = null; const t = setTimeout(() => { if (minha === est.vez) p.innerHTML = '<p class="mini">Carregando o texto…</p>'; }, 180);
    try { c = await Previa.conteudo({ lei: l.id, art: a }); } catch (e) { c = { corpo: '<p class="mini">Não consegui abrir o texto agora; o link pode ser feito assim mesmo.</p>' }; }
    clearTimeout(t); if (minha !== est.vez || !p.isConnected) return;
    if (c.falta) { p.innerHTML = `<p class="lk-falta">Não achei “${esc(a)}” em ${esc(l.nome)}.</p>`; return; }
    p.innerHTML = a ? `<div class="lk-tit">${esc(c.tit || '')}</div>${c.corpo}` : `<p class="mini">Sem número, o link abre ${ehTabela(l) ? 'a tabela inteira' : 'a lei inteira'}.</p>`;
    p.scrollTop = 0;
  };
  const confereJa = deb(confere, 220);
  const escolhe = (id, num, teclado) => {
    est.lei = id; if (num != null) art.value = num; else if (id !== (g.lei || leiAqui)) art.value = '';
    limpaErr(); mostraLei(); confere();
    $$('.lk-it', lista).forEach(b => b.classList.toggle('sel', b.dataset.id === id));
    if (!teclado && toque()) { $('.lk-dir', dlg).scrollIntoView({ block: 'nearest' }); return; }
    if (num != null) pri.focus(); else { art.focus(); art.select(); }
  };

  /* ---------- lista ---------- */
  const item = (l, d, num, rot) => { const i = est.itens.push({ id: l.id, num }) - 1; return `<button type="button" class="lk-it${l.id === est.lei && num == null ? ' sel' : ''}" role="option" data-i="${i}" data-id="${esc(l.id)}" title="${esc(l.epi || l.nome)}" style="--ic:${APP.corLei(l.id)}"><i></i><span class="lk-t">${esc(rot || l.nome)}</span>${d ? `<span class="lk-d">${esc(d)}</span>` : ''}</button>`; };
  const nomeDisc = l => (APP.discDe(l.d) || {}).nome || '';
  const grupoDe = l => (APP.discDe(l.d) || {}).g || '';
  const areas = () => [...APP.GRUPOS].sort((a, b) => (a[0] === 'prec') - (b[0] === 'prec'));      // as leis antes dos precedentes
  const daArea = l => !area || grupoDe(l) === area || (l.tb || []).some(k => (APP.discDe(k) || {}).g === area);
  /* as emendas constitucionais (muitas) ficam no fim da disciplina, numa pasta que abre com um toque */
  const porEspecie = (ls0, comDisc, k) => { const { ls, em } = comDisc ? { ls: ls0, em: [] } : APP.comPasta(ls0); let h = '', ult = null; APP.ordenaLeis(ls, k).forEach(l => { const e = APP.especie(l)[0]; if (e !== ult) { ult = e; h += `<div class="lk-esp">${esc(APP.ESPECIES[e])}</div>`; } h += item(l, comDisc ? nomeDisc(l) : ''); }); if (em.length) h += `<button type="button" class="lk-disc lk-ec${abEC ? ' on' : ''}" aria-expanded="${abEC}"><i></i><span class="lk-t">Emendas constitucionais</span><small>${em.length}</small></button>${abEC ? em.map(l => item(l, '')).join('') : ''}`; return h; };
  let abEC = false;
  const monta = () => {
    est.itens = []; est.ativo = -1; const t = q.value.trim(); let h = '';
    if (t) {
      const ir = window.Rapida ? Rapida.destinos(t) : [];
      if (ir.length) h += '<div class="lk-g">Lei e número</div>' + ir.map(x => item(APP.leis[x.lei], '', x.art, x.t.replace(/^Ir para (o art\. )?(.*) nesta (lei|tabela)$/, (m, a, n) => `${a ? 'Art. ' : unidade(APP.leis[x.lei]) + ' '}${n} — ${APP.leis[x.lei].nome}`))).join('');
      const ls = (window.Rapida ? Rapida.achaLeis(t, 400) : []).filter(l => !l.virtual && daArea(l));
      if (ls.length) h += `<div class="lk-g">Leis e tabelas <small>${ls.length}</small></div>` + (ls.length > 10 ? porEspecie(ls, true) : ls.map(l => item(l, nomeDisc(l))).join(''));
      if (!h) h = `<p class="mini lk-mais">Nada encontrado${area ? ' nesta área. Toque em “Todas” para procurar no acervo inteiro' : ''}.</p>`;
    } else {
      if (!area) {
        if (leiAqui) h += `<div class="lk-g">Aberta agora</div>` + item(APP.leis[leiAqui]);
        const usadas = recentes(), rec = [...usadas, ...(CFG.recentes || []).filter(id => APP.leis[id] && !APP.leis[id].virtual && !usadas.includes(id))].filter(id => id !== leiAqui).slice(0, 6);
        if (rec.length) h += '<div class="lk-g">Usadas há pouco</div>' + rec.map(id => item(APP.leis[id], nomeDisc(APP.leis[id]))).join('');
      }
      areas().forEach(([gk, gn]) => {
        if (area && gk !== area) return;
        let b = '';
        APP.disc.filter(d => d.g === gk).forEach(d => {
          const ls = APP.leisDaDisc(d.k).filter(l => !l.virtual); if (!ls.length) return;
          const ab = aberta === d.k;
          b += `<button type="button" class="lk-disc${ab ? ' on' : ''}" data-d="${esc(d.k)}" aria-expanded="${ab}" style="--ic:${d.cor}"><i></i><span class="lk-t">${esc(d.nome)}</span><small>${ls.length}</small></button>${ab ? `<div class="lk-sub">${porEspecie(ls, false, d.k)}</div>` : ''}`;
        });
        if (b) h += `<div class="lk-g">${esc(gn)}</div>${b}`;
      });
    }
    lista.innerHTML = h;
    if (t) marca(0);
  };
  const marca = i => {
    const bs = $$('.lk-it', lista); est.ativo = bs.length ? Math.max(0, Math.min(i, bs.length - 1)) : -1;
    bs.forEach((b, j) => b.classList.toggle('on', j === est.ativo)); const b = bs[est.ativo];
    if (b) { const r = b.getBoundingClientRect(), L = lista.getBoundingClientRect(); if (r.top < L.top) lista.scrollTop -= L.top - r.top + 6; else if (r.bottom > L.bottom) lista.scrollTop += r.bottom - L.bottom + 6; }
  };
  const montaAreas = () => {
    const gs = areas().filter(([gk]) => APP.disc.some(d => d.g === gk && APP.leisDaDisc(d.k).some(l => !l.virtual)));
    if (area && !gs.some(x => x[0] === area)) area = '';
    $('.lk-areas', dlg).innerHTML = [['', 'Todas'], ...gs].map(([k, n]) => `<button type="button" data-g="${esc(k)}" class="${k === area ? 'on' : ''}" aria-pressed="${k === area}">${esc(n)}</button>`).join('');
  };
  lista.onclick = e => {
    const p = e.target.closest('.lk-ec'); if (p) { abEC = !abEC; const y = lista.scrollTop; monta(); lista.scrollTop = y; return; }
    const d = e.target.closest('.lk-disc');
    if (d) {
      aberta = aberta === d.dataset.d ? '' : d.dataset.d; monta();
      const x = lista.querySelector(`.lk-disc[data-d="${CSS.escape(d.dataset.d)}"]`);
      if (x && aberta) lista.scrollTop += x.getBoundingClientRect().top - lista.getBoundingClientRect().top - 4;
      return;
    }
    const b = e.target.closest('.lk-it'); if (b) { const x = est.itens[+b.dataset.i]; escolhe(x.id, x.num); }
  };
  $('.lk-areas', dlg).onclick = e => { const b = e.target.closest('button'); if (!b) return; area = b.dataset.g; aberta = ''; montaAreas(); monta(); lista.scrollTop = 0; };
  q.oninput = deb(() => { if (q.isConnected) { monta(); lista.scrollTop = 0; } }, 80);
  q.onkeydown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); marca(est.ativo + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); marca(est.ativo - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); monta(); const b = $$('.lk-it', lista)[Math.max(0, est.ativo)]; if (b && q.value.trim()) { const x = est.itens[+b.dataset.i]; escolhe(x.id, x.num, true); } }
  };
  q.addEventListener('keydown', e => { if (e.key === 'Escape' && q.value) { e.preventDefault(); e.stopPropagation(); q.value = ''; monta(); } });
  art.oninput = () => { limpaErr(); confereJa(); };
  art.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pri.click(); } };
  ['#lkTxt', '#lkUrl'].forEach(s => { const i = $(s); if (i) i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pri.click(); } }; });
  montaAreas(); mostraLei(); monta(); confere();
  if (!toque()) setTimeout(() => { if (q.isConnected) (g.art ? pri : q).focus(); }, 50);

  /* ---------- criar o link ---------- */
  async function vincula() {
    const url = $('#lkUrl').value.trim(), lei = $('#lkLei').value, artIn = art.value.trim();
    let href, txt = op.fixo ? texto : $('#lkTxt').value.trim();
    if (!op.fixo && txt && !/[\p{L}\p{N}]/u.test(txt)) return err('O texto do link não tem letras nem números (ex.: só uma vírgula). Escreva o texto do link — por exemplo, “art. 1.749” — ou selecione o trecho certo.');
    if (op.fixo && !/[\p{L}\p{N}]/u.test(texto)) return err('O trecho selecionado não tem letras nem números (ex.: só uma vírgula). Feche, selecione o texto que deve virar o link — por exemplo, “art. 1.749” — e tente de novo.');
    if (url) { href = /^https?:\/\//.test(url) ? url : 'https://' + url; txt = txt || url; }
    else {
      const l = APP.leis[lei]; if (!l) return err('Escolha a lei.');
      let id = '';
      if (artIn) {
        try { id = await APP.resolveArt(lei, artIn); }
        catch (e) { id = APP.normArt(artIn); aviso('Não consegui abrir o texto da lei para conferir o artigo; o link foi feito para o art. ' + id + '.', 'aviso'); }
        if (id === null) return err(ehTabela(l) ? `Não existe “${artIn}” em ${l.nome}. Confira o número.` : `Não existe o art. “${artIn}” em ${l.nome}. Confira o número (use ponto ou nada para o milhar: 1.749 ou 1749; vírgula não).`);
      }
      // o trecho fala de um artigo e o número indicado é outro (ex.: texto "art. 1.749" e artigo 1794)?
      const fala = g.art ? APP.normArt(g.art) : '', leiFala = g.lei || leiAqui;
      if (id && fala && leiFala === lei && fala !== id && fala.replace(/-/g, '') !== String(id).replace(/-/g, '') && dlg.dataset.ok !== lei + '/' + id) {
        dlg.dataset.ok = lei + '/' + id;
        return err(`O trecho fala em ${ehTabela(l) ? 'nº' : 'art.'} ${g.art}, mas o ${ehTabela(l) ? 'número' : 'artigo'} indicado é ${artIn}. Se é isso mesmo, clique em Vincular de novo.`);
      }
      href = `#/lei/${lei}${id ? '/' + encodeURIComponent(id) : ''}`; txt = txt || ((artIn ? (ehTabela(l) ? unidade(l) + ' ' : 'art. ') + artIn + ' — ' : '') + l.nome);
      lembra(lei);
    }
    op.aoVincular(href, txt);
  }
};
})();
