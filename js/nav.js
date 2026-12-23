/* ================== Leis em Tabelas — navegação ==================
   Em todas as páginas: as abas das áreas (Precedentes, Privado, Público, Penal) e o menu "Disciplinas", que mostra
   as disciplinas de cada área e, ao lado, as leis (ou tabelas) da disciplina escolhida.
   Na página da lei: a trilha "Área › Disciplina ▾" no alto; a disciplina abre a lista das outras leis dela.
   Na página da área: a lista das disciplinas ao lado, que leva direto a cada uma e marca a que está na tela. */
'use strict';
const Nav = window.Nav = (() => {
  const N = {};
  const CURTO = { prec: 'Precedentes', privado: 'Privado', publico: 'Público', penal: 'Penal' };
  const curto = g => ((CFG.gNome || {})[g] && nomeG(g)) || CURTO[g] || nomeG(g);   // área renomeada nas Configurações: vale o nome novo
  const nomeG = g => (APP.GRUPOS.find(x => x[0] === g) || ['', ''])[1];
  const corG = g => APP.CORES_G[g] || '#1f3a5f';
  /* disciplinas de uma área que têm alguma lei ou tabela, cada uma com as leis (a principal primeiro) */
  N.discs = g => APP.disc.filter(d => d.g === g).map(d => [d, APP.leisDaDisc(d.k).sort((a, b) => (a.d === d.k ? 0 : 1) - (b.d === d.k ? 0 : 1))]).filter(([, ls]) => ls.length);
  const areas = () => APP.GRUPOS.filter(([g]) => N.discs(g).length);
  const rot = (d, ls) => { const ec = window.Emendas && Emendas.conta(ls); if (ec) return ec; const tab = d.g === 'prec' || ls.every(l => l.pk); return `${ls.length} ${tab ? 'tabela' : 'norma'}${ls.length === 1 ? '' : 's'}`; };
  const qtd = l => l.virtual && !l.n ? 'por assunto' : `${(l.n || 0).toLocaleString('pt-BR')} ${l.rotulo ? (l.n === 1 ? l.rotulo.replace(/s$/, '') : l.rotulo) : 'art.'}`;
  /* as linhas de uma disciplina: as leis, a pasta das emendas (Direito Constitucional) e as emendas, que só aparecem quando procuradas */
  const itens = ls0 => {
    const { ls, em } = APP.comPasta(ls0), li = (l, x) => `<li data-nome="${esc(x ? Emendas.nomeBusca(l) : semAcento(l.nome + ' ' + l.id + ' ' + (l.epi || '') + ' ' + (APP.ALCUNHAS[l.id] || '')))}"${x ? ' class="emd oculta"' : ''}><a href="#/lei/${esc(l.id)}" class="${l.id === ctx.lei ? 'on' : ''}"><span>${esc(l.nome)}</span><small>${qtd(l)}</small></a></li>`;
    const hs = ls.map(l => li(l));
    if (em.length) hs.splice(Emendas.lugar(ls), 0, `<li class="emd-p" data-nome="emendas constitucionais ec ecr"><a href="#/emendas" class="${ctx.pag === 'emendas' || em.some(l => l.id === ctx.lei) ? 'on' : ''}"><span>📁 Emendas constitucionais</span><small>${em.length} emendas</small></a></li>`);
    return hs.join('') + em.map(l => li(l, 1)).join('');
  };
  const filtraItens = (box, v) => { const ps = palavrasBusca(v); $$('li', box).forEach(li => li.classList.toggle('oculta', ps.length ? !casaPalavras(li.dataset.nome.replace(/\./g, ''), ps) : li.classList.contains('emd'))); };
  let ctx = { pag: 'inicio' };

  /* ---------- barra do alto ---------- */
  N.atualiza = function (c) {
    ctx = Object.assign({ pag: 'inicio' }, c || {});
    N.fecha();
    const nav = $('#navTopo'); if (!nav) return;
    const emLei = ctx.pag === 'lei';
    const gAt = ctx.g || (ctx.lei && (APP.discDe((APP.leis[ctx.lei] || {}).d) || {}).g) || '';
    nav.innerHTML = `<div class="nav-abas">${areas().map(([g]) =>
      `<a href="#/g/${g}" class="nav-aba${g === gAt && (ctx.pag === 'grupo' || ctx.pag === 'emendas' || emLei) ? ' on' : ''}" style="--gc:${corG(g)}" title="${esc(nomeG(g))}"${g === gAt && ctx.pag === 'grupo' ? ' aria-current="page"' : ''}>${esc(curto(g))}</a>`).join('')}</div>`;
    const bt = $('#bDiscs');
    if (bt) { bt.classList.toggle('so-icone', emLei); bt.setAttribute('aria-expanded', 'false'); }
    if (emLei) N.trilha(ctx.lei); else if (ctx.pag === 'emendas') N.trilha('cf', true);
  };

  /* ---------- menu "Disciplinas" ---------- */
  let aberto = null;            // 'menu' | 'pop'
  N.fecha = function () {
    const m = $('#navMenu'); if (m) m.remove();
    const p = $('#navPop'); if (p) p.remove();
    const b = $('#bDiscs'); if (b) b.setAttribute('aria-expanded', 'false');
    aberto = null;
  };
  const discAtual = () => {
    if (ctx.lei && APP.leis[ctx.lei]) return APP.leis[ctx.lei].d;
    if (ctx.pag === 'emendas') return 'constitucional';
    if (ctx.g) { const on = $('#grLado a.on'); if (on) return on.dataset.d; const ds = N.discs(ctx.g); return ds.length ? ds[0][0].k : ''; }
    const ult = CFG.ultima && APP.leis[CFG.ultima.lei];   // na página inicial: a disciplina da última lei aberta
    return ult && APP.discDe(ult.d) ? ult.d : '';
  };
  N.menu = function (dk) {
    if (aberto === 'menu' && !dk) { N.fecha(); return; }
    N.fecha();
    dk = dk || discAtual() || ((N.discs('privado')[0] || N.discs(areas()[0][0])[0] || [{}])[0].k);
    const m = document.createElement('div');
    m.id = 'navMenu'; m.className = 'vidro'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-label', 'Disciplinas e leis');
    m.innerHTML = `<div class="nm-lado">${areas().map(([g, nome]) => `<section style="--gc:${corG(g)}"><a class="nm-area" href="#/g/${g}" title="Abrir a página da área">${esc(nome)} <span>→</span></a>
        ${N.discs(g).map(([d, ls]) => `<button class="nm-d" data-d="${esc(d.k)}" style="--dc:${d.cor}"><i></i><span>${esc(d.nome)}</span><small>${ls.length}</small></button>`).join('')}</section>`).join('')}</div>
      <div class="nm-leis"></div>`;
    document.body.appendChild(m);
    aberto = 'menu';
    const b = $('#bDiscs'); if (b) b.setAttribute('aria-expanded', 'true');
    const mostra = k => {
      const d = APP.discDe(k); if (!d) return;
      const ls = APP.leisDaDisc(k).sort((a, b) => (a.d === k ? 0 : 1) - (b.d === k ? 0 : 1));
      $$('.nm-d', m).forEach(x => x.classList.toggle('on', x.dataset.d === k));
      const box = $('.nm-leis', m);
      box.style.setProperty('--dc', d.cor);
      box.innerHTML = `<header><div><b>${esc(d.nome)}</b><small>${esc(nomeG(d.g))} · ${rot(d, ls)}</small></div>
          ${ls.length > 8 ? `<input type="search" class="nm-q" placeholder="Filtrar ${ls.every(l => l.pk || l.virtual) ? 'tabelas' : 'leis'} de ${esc(d.nome)}" autocomplete="off">` : ''}
          <a class="nm-etq" href="#/etiquetas/:${esc(d.k)}" title="As etiquetas desta disciplina, de A a Z">🏷 Etiquetas</a></header>
        <ul>${itens(ls)}</ul>`;
      const q = $('.nm-q', box);
      if (q) q.oninput = () => filtraItens(box, q.value);
      const on = $('a.on', box); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    $$('.nm-d', m).forEach(x => {
      x.onclick = () => mostra(x.dataset.d);
      x.onmouseenter = () => { if (matchMedia('(hover:hover)').matches) { clearTimeout(x._t); x._t = setTimeout(() => { if (x.matches(':hover')) mostra(x.dataset.d); }, 140); } };
    });
    m.addEventListener('click', e => { if (e.target.closest('a[href]')) N.fecha(); });
    mostra(dk);
    const sel = $(`.nm-d[data-d="${CSS.escape(dk)}"]`, m); if (sel) sel.scrollIntoView({ block: 'nearest' });
  };

  /* ---------- trilha na página da lei ---------- */
  N.trilha = function (id, naLista) {
    const meta = APP.leis[id]; const el = $('#tSub'); if (!meta || !el) return;
    const d = APP.discDe(meta.d);
    if (!d) { el.textContent = ''; return; }
    el.innerHTML = `<nav class="trilha" aria-label="Você está em"><a href="#/g/${esc(d.g)}" title="${esc(nomeG(d.g))}: ver a área">${esc(curto(d.g))}</a><span aria-hidden="true">›</span><button type="button" class="tr-d" title="Outras ${d.g === 'prec' ? 'tabelas' : 'leis'} de ${esc(d.nome)}" aria-haspopup="true">${esc(d.nome)} <b aria-hidden="true">▾</b></button>${naLista ? '' : window.Emendas && Emendas.eh(id) ? '<span aria-hidden="true">›</span><a href="#/emendas" title="Todas as emendas constitucionais">Emendas</a>' : ''}</nav>`;
    $('.tr-d', el).onclick = e => { e.stopPropagation(); N.pop(d.k, e.currentTarget); };
  };
  N.pop = function (k, alvo) {
    if (aberto === 'pop') { N.fecha(); return; }
    N.fecha();
    const d = APP.discDe(k); if (!d) return;
    const ls = APP.leisDaDisc(k).sort((a, b) => (a.d === k ? 0 : 1) - (b.d === k ? 0 : 1));
    const p = document.createElement('div');
    p.id = 'navPop'; p.className = 'vidro'; p.style.setProperty('--dc', d.cor);
    p.innerHTML = `<header><b>${esc(d.nome)}</b><small>${rot(d, ls)}</small></header>
      ${ls.length > 10 ? `<input type="search" class="nm-q" placeholder="Filtrar" autocomplete="off">` : ''}
      <ul>${itens(ls)}</ul>
      <footer><a href="#/g/${esc(d.g)}">Ver ${esc(nomeG(d.g))}</a><button type="button" class="np-outras">Outras disciplinas…</button></footer>`;
    document.body.appendChild(p);
    const r = alvo.getBoundingClientRect();
    p.style.left = Math.max(8, Math.min(r.left - 10, innerWidth - p.offsetWidth - 8)) + 'px';
    aberto = 'pop';
    const q = $('.nm-q', p);
    if (q) { q.oninput = () => filtraItens(p, q.value); q.focus(); }
    $('.np-outras', p).onclick = () => N.menu(k);
    p.addEventListener('click', e => { if (e.target.closest('a[href]')) N.fecha(); });
    const on = $('a.on', p); if (on) on.scrollIntoView({ block: 'nearest' });
  };

  /* ---------- lateral da página da área ---------- */
  let obs = null;
  N.lateral = function (g) {
    if (obs) { obs.disconnect(); obs = null; }
    const lado = $('#grLado'); if (!lado) return;
    const ds = N.discs(g);
    lado.innerHTML = `<p class="gl-t">${g === 'prec' ? 'Espécies' : 'Disciplinas'}</p>${ds.map(([d, ls]) =>
      `<a href="#" data-d="${esc(d.k)}" style="--dc:${d.cor}"><i></i><span>${esc(d.nome)}</span><small>${ls.length}</small></a>`).join('')}`;
    $$('a', lado).forEach(a => a.onclick = e => {
      e.preventDefault();
      const art = $(`#grLeis .disc[data-d="${CSS.escape(a.dataset.d)}"]`); if (!art) return;
      if (art.classList.contains('oculto')) { const q = $('#qGr'); if (q) { q.value = ''; q.dispatchEvent(new Event('input')); } }
      const y = art.getBoundingClientRect().top + scrollY - parseInt(getComputedStyle(document.documentElement).getPropertyValue('--topo')) - 14;
      scrollTo({ top: y, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      trava = Date.now() + 1000; marca(a.dataset.d); art.classList.remove('pisca'); void art.offsetWidth; art.classList.add('pisca');
    });
    const marca = k => { $$('a', lado).forEach(x => x.classList.toggle('on', x.dataset.d === k)); const on = $('a.on', lado); if (on && lado.scrollHeight > lado.clientHeight) on.scrollIntoView({ block: 'nearest' }); };
    const vis = new Map(); let trava = 0;
    obs = new IntersectionObserver(ents => {
      ents.forEach(e => { if (e.isIntersecting) vis.set(e.target, 1); else vis.delete(e.target); });
      if (Date.now() < trava) return;   // logo depois do clique na lateral, fica marcada a disciplina clicada
      let melhor = null, top = Infinity;
      vis.forEach((_, el) => { const t = el.getBoundingClientRect().top; if (t < top) { top = t; melhor = el; } });
      if (melhor) marca(melhor.dataset.d);
    }, { rootMargin: `-${parseInt(getComputedStyle(document.documentElement).getPropertyValue('--topo')) + 10}px 0px -45% 0px` });
    $$('#grLeis .disc').forEach(el => obs.observe(el));
    if (ds.length) marca(ds[0][0].k);
  };

  N.liga = function () {
    const b = $('#bDiscs'); if (b) b.onclick = e => { e.stopPropagation(); N.menu(); };
    document.addEventListener('click', e => {
      if (!aberto) return;
      if (e.target.closest('#navMenu, #navPop, #bDiscs, .tr-d')) return;
      N.fecha();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && aberto) { N.fecha(); e.stopPropagation(); } }, true);
    window.addEventListener('resize', () => { if (aberto === 'pop') N.fecha(); });
  };
  return N;
})();
