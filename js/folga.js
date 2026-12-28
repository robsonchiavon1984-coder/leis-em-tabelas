/* Leis em Tabelas — folga: só o que está perto da tela fica montado
   Uma lei grande e muito anotada passava de 90 mil elementos na página, e o navegador repassa todos eles enquanto se escreve.
   Aqui, o conteúdo das células longe da tela sai da página e fica guardado na memória (os mesmos elementos: marcas, recolhidos
   abertos e imagens continuam como estavam) e volta antes de a linha chegar à tela. A linha continua no lugar, com a altura dela.
   Durante a edição, as linhas longe da tela também saem do desenho: um espaço único, da mesma altura, fica no lugar delas. A cada
   letra, negrito ou cor, o navegador reconferia uma a uma as milhares de linhas (negrito num trecho grande parava tudo por 2 s).
   - Folga.mostra(): traz de volta essas linhas (ao rolar até perto delas, ao concluir a edição, ao ir para outro artigo);
   - Folga.enche(row): devolve o conteúdo de uma linha (antes de editar, gravar, pintar ou ler em voz alta);
   - Folga.tudo(): devolve o de todas (busca, filtro, recolhidos, impressão);
   - Folga.segura() / Folga.libera(): nada sai da página entre uma e outra;
   - Folga.de(cel): onde está o conteúdo da célula agora (ela mesma ou o guardado). */
'use strict';
const Folga = window.Folga = (() => {
  const F = {};
  const ok = !!(window.CSS && CSS.supports && CSS.supports('content-visibility', 'auto') && 'ResizeObserver' in window);      // sem isto, a linha vazia perderia a altura
  const SEL = '.c.txt,.c.ed,.estr,.ops';
  const guardado = new Map();      // linha → [[célula, caixa com o conteúdo]]
  let tab = null, lista = null, semRev = false, presas = 0, tSai = 0;
  const perto = () => Math.max(2500, window.innerHeight * 3), longe = () => perto() * 2;
  F.de = cel => { const g = guardado.get(cel.closest('.ln')); const x = g && g.find(y => y[0] === cel); return x && !cel.firstChild ? x[1] : cel; };
  F.enche = function (row) {
    const g = row && guardado.get(row); if (!g) return;
    guardado.delete(row);
    g.forEach(([cel, cx]) => { if (!cel.firstChild) cel.append(...cx.childNodes); });      // se algo foi escrito na célula, vale o que está nela
  };
  F.tudo = function () { F.mostra(); [...guardado.keys()].forEach(F.enche); };
  F.segura = () => { presas++; F.tudo(); };
  F.libera = () => { presas = Math.max(0, presas - 1); agenda(); };
  F.acha = sel => [...guardado.values()].flatMap(g => g.flatMap(([, cx]) => [...cx.querySelectorAll(sel)]));
  F.guardadas = () => guardado.size;
  /* ---- durante a edição: as linhas longe viram um espaço só (um acima, um abaixo) ---- */
  let vaos = null;
  F.mostra = function () {
    if (!vaos) return; const v = vaos; vaos = null; lista = null;
    const ref = v.ref.isConnected ? v.ref : null, y = ref && ref.getBoundingClientRect().top;
    v.vao.forEach(x => x.remove()); v.rows.forEach(r => r.classList.remove('longe'));
    if (ref) { const d = ref.getBoundingClientRect().top - y; if (Math.abs(d) > .5) window.scrollBy({ top: d, left: 0, behavior: 'instant' }); }
  };
  const recolhe = function () {
    if (vaos || !(window.Editor && Editor.cel) || !tab.contains(Editor.cel) || document.querySelector('#leitor.on')) return;
    const ref = Editor.cel.closest('.ln'), rs = linhas(), m = longe(), ie = rs.indexOf(ref); if (ie < 0 || Lugar.preso()) { if (ie >= 0) agenda(300); return; }
    const a = Math.min(primeira(rs, -m), ie), b = Math.max(primeira(rs, window.innerHeight + m), ie), y = ref.getBoundingClientRect().top;
    const grupos = [rs.slice(0, a), rs.slice(b + 1)].filter(g => g.length > 40); if (!grupos.length) return;
    const med = grupos.map(g => g.map(r => r.getBoundingClientRect())), vao = [];
    grupos.forEach((g, i) => {
      const x = document.createElement('div'); x.className = 'vao'; x.style.height = (med[i][g.length - 1].bottom - med[i][0].top) + 'px'; vao.push([x, g[0]]);
      g.forEach((r, j) => { const h = med[i][j].height; if (h && !r.classList.contains('h') && !r.classList.contains('m')) r.style.containIntrinsicSize = `auto ${h.toFixed(2)}px`; });
    });
    vao.forEach(([x, r]) => r.before(x)); const rows = grupos.flat(); rows.forEach(r => r.classList.add('longe'));
    vaos = { vao: vao.map(x => x[0]), rows, ref };
    const d = ref.getBoundingClientRect().top - y; if (Math.abs(d) > .5) window.scrollBy({ top: d, left: 0, behavior: 'instant' });
    mo.takeRecords(); lista = null;
  };
  const pertoDoVao = () => vaos && vaos.vao.some(x => { const r = x.getBoundingClientRect(); return r.bottom > -perto() && r.top < window.innerHeight + perto(); });
  const esvazia = function (row) {
    if (guardado.has(row) || row.style.contentVisibility === 'visible' || (window.Editor && Editor.cel && row.contains(Editor.cel)) || row.contains(document.activeElement) || row.classList.contains('lendo')) return;
    const g = []; row.querySelectorAll(SEL).forEach(cel => { if (!cel.firstChild) return; const cx = document.createElement('div'); cx.append(...cel.childNodes); g.push([cel, cx]); });
    if (g.length) guardado.set(row, g);
  };
  /* quando nada pode sair: busca ou filtro ligado, impressão, texto selecionado na tabela */
  const parado = () => {
    if (presas || (typeof Busca !== 'undefined' && Busca.marcas.length) || tab.querySelector(':scope > .ln.fora')) return true;
    const s = getSelection(); return !!(s && s.rangeCount && !s.isCollapsed && s.getRangeAt(0).intersectsNode(tab) && !(window.Editor && Editor.cel && Editor.cel.contains(s.anchorNode)));
  };
  const linhas = function () {
    const sr = document.body.classList.contains('sem-revogados');
    if (!lista || sr !== semRev) { semRev = sr; lista = [...tab.children].filter(r => r.classList.contains('ln') && !r.classList.contains('cab') && !r.classList.contains('longe') && !(sr && r.classList.contains('rv') && r.classList.contains('a'))); }
    return lista;
  };
  const primeira = (rs, y) => { let a = 0, b = rs.length; while (a < b) { const m = (a + b) >> 1; if (rs[m].getBoundingClientRect().bottom > y) b = m; else a = m + 1; } return a; };
  const atual = () => { const t = document.getElementById('tab'); if (t !== tab) liga(t); return !!tab; };
  /* o que está perto da tela volta já, antes de ser desenhado */
  F.chega = function () {
    if (!ok || !atual()) return;
    if (pertoDoVao()) { F.mostra(); agenda(); }
    if (!guardado.size) return;
    if (tab.querySelector(':scope > .ln.fora')) { F.tudo(); return; }      // filtro: as linhas mudam muito de lugar
    const rs = linhas(), m = perto(), fim = window.innerHeight + m;
    for (let i = primeira(rs, -m); i < rs.length; i++) { if (guardado.has(rs[i])) F.enche(rs[i]); if (rs[i].getBoundingClientRect().top > fim) break; }
  };
  /* a linha para onde se vai e as vizinhas */
  F.aoRedor = function (row) {
    if (!row) return; if (row.classList.contains('longe')) F.mostra();
    F.enche(row); let a = row, b = row; for (let i = 0; i < 12; i++) { a = a && a.previousElementSibling; b = b && b.nextElementSibling; if (a) F.enche(a); if (b) F.enche(b); }
  };
  /* parado há um tempo: o que está longe sai, aos poucos, sem travar */
  const sai = function () {
    if (!atual() || parado()) return;
    const rs = linhas(), m = longe(), a = primeira(rs, -m), b = primeira(rs, window.innerHeight + m), fila = [];
    rs.forEach((r, i) => { if ((i < a || i > b) && !guardado.has(r) && !r.classList.contains('h') && !r.classList.contains('m')) fila.push(r); });
    const t = tab; let i = 0; clearTimeout(tSai);
    const passo = () => {
      if (t !== tab || !t.isConnected || parado()) return;
      const fim = performance.now() + 6;
      while (i < fila.length && performance.now() < fim) esvazia(fila[i++]);
      if (i < fila.length) tSai = setTimeout(passo, 16); else recolhe();
    };
    passo();
  };
  const agenda = F.agenda = ms => { if (!ok) return; clearTimeout(tSai); tSai = setTimeout(sai, ms || 900); };
  const ro = ok ? new ResizeObserver(() => F.chega()) : null;      // abriu, fechou, filtrou, mudou a letra: as linhas mudaram de lugar
  const mo = new MutationObserver(() => { lista = null; F.chega(); });
  function liga(t) {
    if (tab && ro) ro.unobserve(tab); mo.disconnect(); guardado.clear(); lista = null; vaos = null; tab = t;
    if (!t || !ok) return; ro.observe(t); mo.observe(t, { childList: true });
  }
  if (ok) {
    window.addEventListener('scroll', () => { if (!APP.lei) return; F.chega(); agenda(); }, { passive: true });
    window.addEventListener('resize', () => { F.chega(); agenda(); });
    window.addEventListener('beforeprint', F.segura); window.addEventListener('afterprint', F.libera);
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A') && !(e.target.closest && e.target.closest('input,textarea,[contenteditable=true]'))) F.tudo(); }, true);      // selecionar tudo
  }
  return F;
})();