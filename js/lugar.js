/* Leis em Tabelas — o lugar da leitura
   A tabela de uma lei tem milhares de linhas, e as que estão fora da tela só ganham a altura real quando aparecem.
   Por isso, voltar "à mesma distância do alto, em pixels" depois de redesenhar a tabela levava a outro artigo.
   Aqui a posição é guardada pela LINHA que está à vista (e a quantos pixels do alto ela está), nunca pela distância:
   - Lugar.mantendo(fn): faz a mudança e devolve a mesma linha ao mesmo ponto da tela;
   - Lugar.fixa(el, y): põe um elemento a y pixels do alto e corrige enquanto as alturas se acertam;
   - Lugar.estima(): dá a cada linha ainda não desenhada uma altura próxima da real (pela quantidade de texto).
   Ao voltar (‹ do navegador) ou recarregar, a página reabre no ponto exato em que estava. */
'use strict';
const Lugar = window.Lugar = (() => {
  const L = {};
  let vez = 0, ult = null, acao = null;
  const raiz = document.documentElement;
  const topo = () => parseInt(getComputedStyle(raiz).getPropertyValue('--topo')) || 60;
  /* até onde vai o que cobre o alto da tela: a barra e o cabeçalho da tabela */
  L.teto = () => { const c = $('#tab > .ln.cab'); const b = topo(); if (!c) return b; const r = c.getBoundingClientRect(); return r.height && r.top < b + 60 ? Math.max(b, r.bottom) : b; };
  const linhas = () => $$('#tab > .ln:not(.cab)');
  const alto = r => r.height > 0;
  const chaves = () => { const ls = APP.lei.linhas; return ls.some(l => l.hk) || !window.Estr ? ls.map(l => l.hk) : Estr.chaves(ls); };
  /* chave que continua a mesma depois de redesenhar (a dos títulos na tabela é a posição, que muda) */
  const nomeDe = (row, ks) => { const k = row.dataset.k || ''; return k.startsWith('h:') ? 'hk ' + (ks[+k.slice(2)] || '') : k; };
  const acha = nome => {
    if (nome.startsWith('hk ')) { const i = chaves().indexOf(nome.slice(3)); return i < 0 ? null : document.getElementById('h-' + i); }
    return document.querySelector(`#tab > .ln[data-k="${CSS.escape(nome)}"]`);
  };

  /* linhas que aparecem (sem as escondidas pelo filtro ou por serem revogadas) e a primeira que passa de y: busca binária,
     para não medir milhares de linhas */
  const aparecem = () => { const semRev = document.body.classList.contains('sem-revogados'); return linhas().filter(r => { const c = r.classList; return !c.contains('fora') && !(semRev && c.contains('rv') && c.contains('a')); }); };
  const primeira = (rs, y) => { let a = 0, b = rs.length; while (a < b) { const m = (a + b) >> 1; if (rs[m].getBoundingClientRect().bottom > y) b = m; else a = m + 1; } return a; };
  L.artigoNoAlto = function () {
    const rs = aparecem(), t = topo() + 54, lim = window.innerHeight * .45;
    for (let i = primeira(rs, t); i < rs.length; i++) { const r = rs[i].getBoundingClientRect(); if (r.top >= lim) return null; if (rs[i].classList.contains('a')) return rs[i].dataset.k; }
    return null;
  };
  /* o que está à vista agora: primeiro a linha em que você mexeu, depois as que estão na tela, e as vizinhas (se elas sumirem) */
  L.captura = function () {
    if (!APP.lei || !$('#tab')) return null;
    const rs = aparecem(); if (!rs.length) return null;
    const t = L.teto(), h = window.innerHeight; const ks = chaves();
    const i0 = Math.min(primeira(rs, t + 4), rs.length - 1), r0 = rs[i0].getBoundingClientRect();
    const alvos = []; const poe = row => { const r = row.getBoundingClientRect(); if (alto(r)) alvos.push({ k: nomeDe(row, ks), y: r.top }); return r; };
    if (acao && acao.isConnected) { const r = acao.getBoundingClientRect(); if (alto(r) && r.bottom > t && r.top < h) poe(acao); }
    const prim = alvos.length;
    for (let i = i0; i < rs.length && alvos.length < 60; i++) if (poe(rs[i]).top > h + 1500) break;
    for (let i = i0 - 1, n = 0; i >= 0 && n < 12; i--, n++) poe(rs[i]);
    /* no alto da página (o cartão da lei à vista), basta voltar ao alto */
    return { lei: APP.lei.id, y: window.scrollY, noAlto: i0 === 0 && r0.top > t + 40, alvos, prim };
  };
  /* põe el a y pixels do alto da tela e o mantém ali até o navegador ter desenhado a página e nada mais se mexer; para se você
     rolar, tocar ou digitar. Conta quadros desenhados, não só tempo: numa aba em segundo plano, coberta ou com a máquina ocupada,
     passam segundos sem um quadro, e é quando a página volta a ser desenhada que as alturas mudam */
  let preso = null;
  L.fixa = function (el, y, umaVez) {
    const minha = ++vez; const alvo = () => typeof y === 'function' ? y() : y;
    /* a linha é desenhada já: enquanto só tem a altura provável, uma linha comprida lida pelo meio ficaria fora da tela */
    Folga.aoRedor(el.closest('#tab > .ln'));
    const linha = el.classList.contains('ln') ? el : el.closest('#tab > .ln'), larga = () => { if (linha) linha.style.contentVisibility = ''; if (preso && preso.vez === minha) preso = null; };
    if (linha) linha.style.contentVisibility = 'visible';
    const vai = () => { const d = el.getBoundingClientRect().top - alvo(); if (Math.abs(d) <= 1) return false; const y0 = window.scrollY; window.scrollBy({ top: d, left: 0, behavior: 'instant' }); return Math.abs(window.scrollY - y0) > 1; };
    vai(); if (umaVez) { preso = null; requestAnimationFrame(() => setTimeout(larga, 60)); return; }
    preso = { vez: minha, el, alvo };
    let ini = 0, antes = 0, quadros = 0, quietos = 0;
    const passo = agora => {
      if (minha !== vez || !el.isConnected) { larga(); return; }
      if (!ini) ini = agora;
      const lento = antes && agora - antes > 250; antes = agora; quadros++;      // quadro demorado: a página ainda não está sendo desenhada normalmente
      quietos = vai() || lento ? 0 : quietos + 1;
      if (agora - ini > 520 && quadros >= 10 && quietos >= 6) { larga(); return; }
      requestAnimationFrame(t => setTimeout(() => passo(t), 0));
    };
    requestAnimationFrame(t => passo(t));
  };
  L.solta = () => { vez++; preso = null; };
  L.preso = () => !!(preso && preso.vez === vez && preso.el.isConnected);
  L.repoe = function (lug, umaVez) {
    if (!lug) return;
    if (lug.noAlto || !APP.lei || APP.lei.id !== lug.lei) { vez++; window.scrollTo({ top: lug.y, behavior: 'instant' }); return; }
    for (const a of lug.alvos) { const el = acha(a.k); if (el && alto(el.getBoundingClientRect())) { L.fixa(el, a.y, umaVez); return; } }
    window.scrollTo({ top: lug.y, behavior: 'instant' });
  };
  L.mantendo = function (fn) {
    const lug = L.captura();
    if (lug && L.preso()) { lug.noAlto = false; lug.alvos.unshift({ k: nomeDe(preso.el, chaves()), y: preso.alvo() }); }      // ainda a caminho do lugar: vale o destino, não o que passa pela tela agora
    const r = fn();
    if (r && r.then) return r.then(v => { L.repoe(lug); return v; });
    L.repoe(lug); return r;
  };
  /* traz a linha à vista, se ela não estiver (logo abaixo do cabeçalho) */
  L.mostra = function (el) {
    if (!el) return; const r = el.getBoundingClientRect(), t = L.teto();
    if (r.top >= t && r.top < window.innerHeight - 90) return;
    L.fixa(el, () => L.teto() + 10);
  };
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, () => { vez++; }, { passive: true, capture: true }));
  document.addEventListener('pointerdown', e => { const r = e.target.closest && e.target.closest('#tab > .ln:not(.cab)'); if (r) acao = r; else if (!(e.target.closest && e.target.closest('#menu,#dlg,#selpop,#edbar,#edPal,#sbPop'))) acao = null; }, true);

  /* ---------- alturas ---------- */
  const mem = new Map();        // lei → { sinal, h: Map(linha → altura) }
  const sinal = () => (CFG.fs || 15) + '|' + $$('#tab > .ln.cab > .c').map(c => c.clientWidth).join(',');
  L.guardaAlturas = function () {
    if (!APP.lei || !$('#tab')) return;
    const h = new Map(); linhas().forEach(r => { if (!r.classList.contains('h')) { const x = r.getBoundingClientRect().height; if (x) h.set(r.dataset.k, Math.round(x)); } });
    mem.clear(); mem.set(APP.lei.id + '|' + (APP.lei.k || ''), { sinal: sinal(), h });
  };
  /* altura provável de uma linha, pela quantidade de texto de cada célula */
  /* linha ainda não montada: a conta é feita no código dela, sem criar nada na página */
  const provavelTexto = (r, cab) => {
    const fs = CFG.fs || 15, lh = fs * 1.55, porLetra = fs * 0.48; let max = 74, j = 0;
    for (const p of Folga.html(r).split(/<div class="c (?=art|txt|ed)/).slice(1)) {
      const cl = p.slice(0, p.indexOf('"')), span = +((cl.match(/\bsp(\d+)\b/) || [])[1]) || 1;
      let w = 0; for (let q = 0; q < span; q++) w += cab[j + q] || 0; j += span;
      if (!w || cl.startsWith('art')) continue;
      let s = p.slice(p.indexOf('>') + 1), v;
      while (s !== v && s.includes('<details')) { v = s; s = s.replace(/<details(?![^>]*\sopen)[^>]*>((?:(?!<details|<\/details>)[\s\S])*)<\/details>/g, (_, d) => (d.match(/<summary[\s\S]*?<\/summary>/) || [''])[0]); }
      let im = 0; (s.match(/<img [^>]*data-im[^>]*>/g) || []).forEach(x => { const n = a => +((x.match(new RegExp('\\b' + a + '="(\\d+)"')) || [])[1]) || 0, a = n('width') || 1, b = n('height'), pc = +((x.match(/width:\s*(\d+)%/) || [])[1]) || 0, l = pc ? (w - 20) * pc / 100 : Math.min(a, w - 20); im += l * b / a + 10; });
      const n = s.replace(/<[^>]*>/g, '').length; if (n < 60 && !im) continue;
      const ps = (s.match(/<(?:p|li|br|tr)\b/g) || []).length;
      max = Math.max(max, (n * porLetra / Math.max(40, w - 20) + ps * .7) * lh + 18 + im);
    }
    return Math.round(max);
  };
  /* mapa mental: pelo tamanho do desenho (cabe na largura da tabela e em 80% da altura da tela) */
  const provavelMapa = (r, cab) => {
    const mp = (APP.ud.mapas || {})[r.dataset.ins] || {}, t = ((mp.svg || '').match(/<svg\b[^>]*>/) || [''])[0], n = a => parseFloat((t.match(new RegExp('\\s' + a + '="([\\d.]+)')) || [])[1]) || 0;
    const vb = ((t.match(/viewBox="([^"]+)"/) || [])[1] || '').trim().split(/[\s,]+/).map(Number), w = n('width') || vb[2] || 0, h = n('height') || vb[3] || 0;
    if (!w || !h) return 110; const larg = cab.reduce((a, b) => a + b, 0) - 40;
    return Math.round(Math.min(window.innerHeight * .8, h * Math.min(1, larg / w) + 18) + 54);
  };
  const provavel = (r, cab) => {
    if (r.classList.contains('m')) return provavelMapa(r, cab);
    const corpo = Folga.corpo(r); if (!corpo) return provavelTexto(r, cab);
    const fs = CFG.fs || 15, lh = fs * 1.55, porLetra = fs * 0.48; let max = 74, j = 0;
    for (const c of corpo.children) {      // o conteúdo pode estar guardado (js/folga.js)
      const d0 = c;
      const span = +((c.className.match(/\bsp(\d+)\b/) || [])[1]) || 1;
      let w = 0; for (let q = 0; q < span; q++) w += cab[j + q] || 0; j += span;
      if (!w || c.classList.contains('art')) continue;
      let im = 0; d0.querySelectorAll('img[data-im]').forEach(x => { if (x.closest('details:not([open])')) return; const a = +x.getAttribute('width') || 1, b = +x.getAttribute('height') || 0, pc = parseFloat(x.style.width) || 0, l = pc ? (w - 20) * pc / 100 : Math.min(a, w - 20); im += l * b / a + 10; });
      let n = d0.textContent.length; if (n < 60 && !im) continue;
      d0.querySelectorAll('details:not([open])').forEach(d => { if (!d.parentElement.closest('details:not([open])')) { const s = d.firstElementChild; n -= d.textContent.length - (s ? s.textContent.length : 0); } });
      const ps = d0.querySelectorAll('p,li,br,tr').length;
      max = Math.max(max, (n * porLetra / Math.max(40, w - 20) + ps * .7) * lh + 18 + im);
    }
    return Math.round(max);
  };
  const poeAlturas = pares => pares.forEach(([r, h]) => { r.style.containIntrinsicSize = `auto ${h}px`; Folga.altura(r, h); });
  let vezE = 0, rolou = 0;
  window.addEventListener('scroll', () => { rolou = performance.now(); }, { passive: true });
  /* as já medidas entram na hora; as outras são calculadas aos poucos, sem travar a página */
  L.estimaDepois = function () {
    const minha = ++vezE, tab = $('#tab'); if (!tab || !APP.lei) return; Folga.agenda(1500);
    const m = mem.get(APP.lei.id + '|' + (APP.lei.k || '')); const vale = m && m.sinal === sinal() ? m.h : null;
    const rs = linhas().filter(r => !r.classList.contains('h')), faltam = [], prontas = [];
    rs.forEach(r => { const g = vale && vale.get(r.dataset.k); if (g) prontas.push([r, g]); else faltam.push(r); });
    poeAlturas(prontas); if (!faltam.length) return;
    const feitas = []; let i = 0, cab = null;
    const passo = () => {
      if (minha !== vezE || !tab.isConnected) return;
      cab = cab || $$('.ln.cab > .c', tab).map(c => c.clientWidth); if (!cab[0]) return;
      const fim = performance.now() + 7;
      while (i < faltam.length && performance.now() < fim) { feitas.push([faltam[i], provavel(faltam[i], cab)]); i++; }
      if (i < faltam.length) { setTimeout(passo, 16); return; }
      const poe = () => { if (minha !== vezE || !tab.isConnected) return; if (performance.now() - rolou < 250) { setTimeout(poe, 200); return; } L.mantendo(() => poeAlturas(feitas)); };
      poe();
    };
    setTimeout(passo, 350);
  };
  /* mudou a letra ou a largura das colunas: recalcula */
  L.estima = function () { mem.clear(); L.estimaDepois(); };

  /* ---------- voltar e recarregar no mesmo ponto ---------- */
  try { history.scrollRestoration = 'manual'; } catch (e) { }
  const guarda = deb(() => {
    try {
      if (L.preso()) { guarda(); return; }      // só registra o ponto depois de a página parar
      if (!APP.lei || !$('#tab')) { if (document.getElementById('main')) history.replaceState({ lt: { y: window.scrollY } }, '', location.href); return; }
      const c = L.captura(); if (!c) return; ult = c;
      const a = c.alvos[c.prim] || c.alvos[0];
      let url = location.href;
      if (!APP.lei.virtual && APP.artAtual && !c.noAlto && !/^u:|^h:/.test(APP.artAtual)) url = `#/lei/${APP.lei.id}/${encodeURIComponent(APP.artAtual)}`;
      else if (!APP.lei.virtual && c.noAlto) url = `#/lei/${APP.lei.id}`;
      history.replaceState({ lt: { lei: APP.lei.id, k: a && !c.noAlto ? a.k : '', top: a ? Math.round(a.y) : 0, y: window.scrollY } }, '', url);
    } catch (e) { }
  }, 450);
  window.addEventListener('scroll', guarda, { passive: true });
  /* o ponto guardado na entrada do histórico em que se está (nada, quando se chegou por um link) */
  L.doHistorico = () => { const s = history.state && history.state.lt; return s || null; };
  L.volta = function (s) {
    if (!s) return false;
    if (s.lei) {
      if (!APP.lei || APP.lei.id !== s.lei) return false;
      const el = s.k && acha(s.k); if (!el) { if (s.k) return false; window.scrollTo({ top: 0, behavior: 'instant' }); return true; }
      if (!alto(el.getBoundingClientRect())) return false;
      L.fixa(el, s.top); return true;
    }
    if (s.y) { window.scrollTo({ top: s.y, behavior: 'instant' }); return true; }
    return false;
  };
  /* clicar num link para o ponto em que o endereço já está não muda o endereço: vai até lá mesmo assim */
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || a.closest('[contenteditable=true]')) return;
    const n = h => { try { return decodeURIComponent(h); } catch (x) { return h; } };
    if (n(a.getAttribute('href')) === n(location.hash)) { e.preventDefault(); history.replaceState(null, '', location.href); APP.rota(); }
  });
  /* saiu desta aba e voltou: continua no mesmo ponto, ainda que a página tenha sido refeita enquanto não era desenhada */
  let aoSair = null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { aoSair = L.preso() ? null : L.captura(); return; }
    if (aoSair && !L.preso() && !(window.Editor && Editor.cel) && APP.lei && APP.lei.id === aoSair.lei) L.repoe(aoSair); aoSair = null;
  });
  /* girar o tablet ou mudar a largura da janela: continua na mesma linha */
  let larg = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === larg) return; larg = window.innerWidth; if (ult && APP.lei && APP.lei.id === ult.lei) L.repoe(ult); });
  return L;
})();
