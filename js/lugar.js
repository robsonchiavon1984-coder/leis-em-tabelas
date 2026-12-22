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

  /* o que está à vista agora: primeiro a linha em que você mexeu, depois as que estão na tela, e as vizinhas (se elas sumirem) */
  L.captura = function () {
    if (!APP.lei || !$('#tab')) return null;
    const rs = linhas(); if (!rs.length) return null;
    const t = L.teto(), h = window.innerHeight; const ks = chaves(); const cx = rs.map(r => r.getBoundingClientRect());
    let i0 = cx.findIndex(r => alto(r) && r.bottom > t + 4); if (i0 < 0) i0 = cx.length - 1;
    const alvos = []; const poe = (row, r) => { if (alto(r)) alvos.push({ k: nomeDe(row, ks), y: r.top }); };
    if (acao && acao.isConnected) { const r = acao.getBoundingClientRect(); if (alto(r) && r.bottom > t && r.top < h) poe(acao, r); }
    const prim = alvos.length;
    for (let i = i0; i < rs.length && alvos.length < 60; i++) { if (alto(cx[i]) && cx[i].top > h + 1500) break; poe(rs[i], cx[i]); }
    for (let i = i0 - 1, n = 0; i >= 0 && n < 12; i--) { if (alto(cx[i])) { poe(rs[i], cx[i]); n++; } }
    /* no alto da página (o cartão da lei à vista), basta voltar ao alto */
    return { lei: APP.lei.id, y: window.scrollY, noAlto: cx[i0].top > t + 40 && i0 === cx.findIndex(alto), alvos, prim };
  };
  /* põe el a y pixels do alto da tela e corrige por meio segundo; para se você rolar, tocar ou digitar */
  L.fixa = function (el, y, umaVez) {
    const minha = ++vez; const alvo = () => typeof y === 'function' ? y() : y;
    const vai = () => { const d = el.getBoundingClientRect().top - alvo(); if (Math.abs(d) > 1) window.scrollBy({ top: d, left: 0, behavior: 'instant' }); };
    vai(); if (umaVez) return;
    const fim = performance.now() + 520;
    const passo = () => { if (minha !== vez || !el.isConnected) return; vai(); if (performance.now() < fim) requestAnimationFrame(() => setTimeout(passo, 30)); };
    requestAnimationFrame(passo);
  };
  L.solta = () => { vez++; };
  L.repoe = function (lug, umaVez) {
    if (!lug) return;
    if (lug.noAlto || !APP.lei || APP.lei.id !== lug.lei) { vez++; window.scrollTo({ top: lug.y, behavior: 'instant' }); return; }
    for (const a of lug.alvos) { const el = acha(a.k); if (el && alto(el.getBoundingClientRect())) { L.fixa(el, a.y, umaVez); return; } }
    window.scrollTo({ top: lug.y, behavior: 'instant' });
  };
  L.mantendo = function (fn) {
    const lug = L.captura(); const r = fn();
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
  L.estima = function () {
    const tab = $('#tab'); if (!tab || !APP.lei) return;
    const cab = $$('.ln.cab > .c', tab).map(c => c.clientWidth); if (!cab.length || !cab[0]) return;
    const m = mem.get(APP.lei.id + '|' + (APP.lei.k || '')); const vale = m && m.sinal === sinal() ? m.h : null;
    const fs = CFG.fs || 15, lh = fs * 1.55, porLetra = fs * 0.48;
    const alts = [];
    const rs = linhas().filter(r => !r.classList.contains('h') && !r.classList.contains('m'));
    rs.forEach(r => {
      const g = vale && vale.get(r.dataset.k); if (g) { alts.push(g); return; }
      let max = 74, j = 0;
      for (const c of r.children) {
        const span = +((c.className.match(/\bsp(\d+)\b/) || [])[1]) || 1;
        let w = 0; for (let q = 0; q < span; q++) w += cab[j + q] || 0; j += span;
        if (!w || c.classList.contains('art')) continue;
        let n = c.textContent.length; if (n < 60) continue;
        const ds = c.querySelectorAll('details:not([open])'); ds.forEach(d => { if (!d.parentElement.closest('details:not([open])')) { const s = d.firstElementChild; n -= d.textContent.length - (s ? s.textContent.length : 0); } });
        const ps = c.querySelectorAll('p,li,br,tr').length;
        max = Math.max(max, (n * porLetra / Math.max(40, w - 20) + ps * .7) * lh + 18);
      }
      alts.push(Math.round(max));
    });
    rs.forEach((r, i) => { r.style.containIntrinsicSize = `auto ${alts[i]}px`; });
  };

  /* ---------- voltar e recarregar no mesmo ponto ---------- */
  try { history.scrollRestoration = 'manual'; } catch (e) { }
  const guarda = deb(() => {
    try {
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
  /* girar o tablet ou mudar a largura da janela: continua na mesma linha */
  let larg = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth === larg) return; larg = window.innerWidth; if (ult && APP.lei && APP.lei.id === ult.lei) L.repoe(ult); });
  return L;
})();
