/* Leis em Tabelas — folga: só o que está perto da tela fica montado
   Uma lei grande e muito anotada passava de 90 mil elementos na página. O navegador repassa todos eles ao abrir, ao escrever e ao
   concluir; num tablet, ou com o modo de acessibilidade do navegador ligado (outros programas o ligam sem avisar), cada um desses
   passos parava tudo por vários segundos.
   Aqui, cada linha longe da tela é uma caixa vazia com a altura dela. O conteúdo é montado quando ela se aproxima e, quando ela se
   afasta, sai da página e fica guardado na memória (os mesmos elementos: marcas, recolhidos abertos e imagens continuam como estavam).
   - Folga.novas(seq): a tabela acabou de ser desenhada só com as caixas; seq diz o que vai em cada uma (APP.sequencia);
   - Folga.enche(row): monta ou devolve o conteúdo de uma linha (antes de editar, gravar, pintar ou ler em voz alta);
   - Folga.corpo(row): onde está o conteúdo agora (a própria linha, o guardado, ou nada, se ainda não foi montado);
   - Folga.comTexto(t): devolve as linhas em que o texto aparece (busca); Folga.tudo(): todas (impressão, recolhidos);
   - Folga.segura() / Folga.libera(): nada sai da página entre uma e outra;
   - Folga.altura(row, h): altura provável de uma linha vazia. */
'use strict';
const Folga = window.Folga = (() => {
  const F = {};
  const pend = new Map();          // linha → o que vai nela, ainda não montado
  const guardado = new Map();      // linha → caixa com o conteúdo que saiu
  let tab = null, lista = null, presas = 0, tSai = 0, tVem = 0;
  const perto = () => Math.max(2000, window.innerHeight * 2), longe = () => perto() * 2;
  const vazia = row => pend.has(row) || guardado.has(row);
  F.guardadas = () => pend.size + guardado.size;
  F.corpo = row => pend.has(row) ? null : guardado.get(row) || row;
  /* o código da linha ainda não montada */
  F.html = row => { const x = pend.get(row); return !x ? '' : x.ins ? APP.insHTML(x.ins) : APP.linhaHTML(x.l, x.i); };
  F.enche = function (row) {
    if (!row || !vazia(row)) return;
    if (pend.has(row)) {
      const t = document.createElement('template'); t.innerHTML = F.html(row); pend.delete(row); row.style.height = '';
      if (!row.firstChild) row.append(...t.content.firstElementChild.childNodes);
      if (window.Canetas && Canetas.temNaLinha(row.dataset.k)) Canetas.pintaLinha(row);
      if (window.Vinc && Vinc.pintaLinha) Vinc.pintaLinha(row);
      return;
    }
    const cx = guardado.get(row); guardado.delete(row); row.style.height = '';
    if (!row.firstChild) row.append(...cx.childNodes);      // se algo foi escrito na linha, vale o que está nela
  };
  F.altura = (row, h) => { if (vazia(row)) row.style.height = h + 'px'; };
  /* mudanças acima do que se lê não mexem no que está à vista */
  const firme = function (fn) {
    const rs = linhas(), t = Lugar.teto(), i = primeira(rs, t + 1), ref = rs[i], y = ref && ref.getBoundingClientRect().top;
    fn(); if (!ref || !ref.isConnected) return;
    const d = ref.getBoundingClientRect().top - y; if (Math.abs(d) > .5) window.scrollBy({ top: d, left: 0, behavior: 'instant' });
  };
  F.tudo = function () { if (atual() && F.guardadas()) firme(() => { tab.classList.add('cheia'); [...pend.keys(), ...guardado.keys()].forEach(F.enche); }); };
  F.segura = () => { presas++; F.tudo(); };
  F.libera = () => { presas = Math.max(0, presas - 1); agenda(); };
  F.acha = sel => [...guardado.values()].flatMap(cx => [...cx.querySelectorAll(sel)]);
  /* linhas vazias em que o texto (sem acentos) pode estar: na dúvida, volta */
  F.comTexto = function (t) {
    if (!atual()) return; const vem = [];
    pend.forEach((x, row) => { const h = F.html(row).replace(/<[^>]*>/g, '\n').replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); if (/&(?!amp;)#?\w+;/.test(h) || semAcento(h.replace(/&amp;/g, '&')).includes(t)) vem.push(row); });
    guardado.forEach((cx, row) => { if (semAcento(cx.textContent).includes(t)) vem.push(row); });
    if (vem.length) firme(() => { if (vem.length > 150) tab.classList.add('cheia'); vem.forEach(F.enche); });
  };
  const esvazia = function (rs, alt) {
    rs = rs.filter(r => !vazia(r) && r.firstChild && !(window.Editor && Editor.cel && r.contains(Editor.cel)) && !r.contains(document.activeElement) && !r.classList.contains('lendo'));
    rs.forEach(r => { const h = alt.get(r); if (!h) return; const cx = document.createElement('div'); cx.append(...r.childNodes); guardado.set(r, cx); r.style.height = h.toFixed(2) + 'px'; });
  };
  /* quando nada pode sair: busca ligada, impressão, texto selecionado na tabela */
  const parado = () => {
    if (presas || (typeof Busca !== 'undefined' && Busca.marcas.length)) return true;
    const s = getSelection(); return !!(s && s.rangeCount && !s.isCollapsed && s.getRangeAt(0).intersectsNode(tab) && !(window.Editor && Editor.cel && Editor.cel.contains(s.anchorNode)));
  };
  /* as linhas que aparecem (sem as escondidas pelo filtro ou por serem revogadas) */
  const linhas = function () {
    if (!lista) lista = [...tab.children].filter(r => r.classList.contains('ln') && !r.classList.contains('cab'));
    const sr = document.body.classList.contains('sem-revogados');
    return lista.filter(r => { const c = r.classList; return !c.contains('fora') && !(sr && c.contains('rv') && c.contains('a')); });
  };
  const primeira = (rs, y) => { let a = 0, b = rs.length; while (a < b) { const m = (a + b) >> 1; if (rs[m].getBoundingClientRect().bottom > y) b = m; else a = m + 1; } return Math.min(a, Math.max(0, rs.length - 1)); };
  const atual = () => { const t = document.getElementById('tab'); if (t !== tab) liga(t); return !!tab; };
  /* linhas vazias até m pixels da tela, da mais próxima para a mais distante */
  const faltam = function (m) {
    const rs = linhas(), out = [], h = window.innerHeight; if (!rs.length) return out;
    for (let i = primeira(rs, -m); i < rs.length; i++) { const vz = vazia(rs[i]), r = rs[i].getBoundingClientRect(); if (r.top > h + m) break; if (vz) out.push([rs[i], r.bottom < 0 ? -r.bottom : Math.max(0, r.top - h)]); }
    return out.sort((a, b) => a[1] - b[1]).map(x => x[0]);
  };
  /* o que está na tela ou quase volta já, antes de ser desenhado; o resto da volta, aos poucos */
  F.chega = function () {
    if (!atual() || !F.guardadas()) return;
    for (let i = 0; i < 6; i++) { const f = faltam(window.innerHeight * .6); if (!f.length) break; firme(() => f.forEach(F.enche)); }
    if (!tVem) tVem = setTimeout(vem, 30);
  };
  const vem = function () {
    tVem = 0; if (!atual() || !F.guardadas()) return;
    const f = faltam(perto()); if (!f.length) return; const fim = performance.now() + 8;
    firme(() => { for (const r of f) { F.enche(r); if (performance.now() > fim) break; } });
    tVem = setTimeout(vem, 24);
  };
  /* a linha para onde se vai e as vizinhas */
  F.aoRedor = function (row) {
    if (!row) return;
    F.enche(row); let a = row, b = row; for (let i = 0; i < 4; i++) { a = a && a.previousElementSibling; b = b && b.nextElementSibling; if (a) F.enche(a); if (b) F.enche(b); }
  };
  /* parado há um tempo: o que está longe sai, aos poucos, sem travar */
  const sai = function () {
    if (!atual() || parado()) return;
    const rs = linhas(), m = longe(), a = primeira(rs, -m), b = primeira(rs, window.innerHeight + m), fila = [];
    rs.forEach((r, i) => { if ((i < a || i > b) && !vazia(r) && !r.classList.contains('h')) fila.push(r); });
    const alt = new Map(fila.map(r => [r, r.getBoundingClientRect().height]));      // mede todas de uma vez, antes de mexer
    const t = tab; let i = 0; clearTimeout(tSai);
    const passo = () => {
      if (t !== tab || !t.isConnected || parado()) return;
      const fim = performance.now() + 6;
      while (i < fila.length && performance.now() < fim) { esvazia(fila.slice(i, i + 25), alt); i += 25; }
      if (i < fila.length) tSai = setTimeout(passo, 16); else if (t.classList.contains('cheia')) firme(() => t.classList.remove('cheia'));
    };
    passo();
  };
  const agenda = F.agenda = ms => { clearTimeout(tSai); tSai = setTimeout(sai, ms || 900); };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => F.chega()) : null;      // abriu, fechou, filtrou, mudou a letra: as linhas mudaram de lugar
  const mo = new MutationObserver(() => { lista = null; F.chega(); });
  function liga(t) {
    if (tab && ro) ro.unobserve(tab); mo.disconnect(); pend.clear(); guardado.clear(); lista = null; tab = t;
    if (!t) return; if (ro) ro.observe(t); mo.observe(t, { childList: true });
  }
  F.novas = function (seq) {
    liga(document.getElementById('tab')); if (!tab) return;
    let r = tab.firstElementChild; seq.forEach(x => { r = r.nextElementSibling; if (!r.firstChild) { pend.set(r, x); r.style.height = '96px'; } });
    if (!ro) setTimeout(F.chega, 0);
  };
  window.addEventListener('scroll', () => { if (!APP.lei) return; F.chega(); agenda(); }, { passive: true });
  window.addEventListener('resize', () => { F.chega(); agenda(); });
  window.addEventListener('beforeprint', F.segura); window.addEventListener('afterprint', F.libera);
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && !(e.target.closest && e.target.closest('input,textarea,[contenteditable=true]'))) F.tudo(); }, true);      // selecionar tudo
  return F;
})();