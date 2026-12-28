/* =====================================================================
   Leis em Tabelas — leitura em voz alta (voz Faber ou do sistema)
   A voz Faber usa os mesmos arquivos do Resumo em Tabelas (mesmo site),
   então, se já foi instalada lá, vale aqui também.
   ===================================================================== */
'use strict';
const Voz = (() => {
  const VOZ = 'pt_BR-faber-medium';
  const BASEV = 'https://robsonchiavon1984-coder.github.io/resumo-em-tabelas/voz/';
  const CAM = { onnxWasm: BASEV, piperData: BASEV + 'piper_phonemize.data', piperWasm: BASEV + 'piper_phonemize.wasm' };
  const web = location.protocol === 'https:' && location.host === 'robsonchiavon1984-coder.github.io';
  const L = $('#leitor'), tPlay = $('#tPlay'), tVel = $('#tVel'), tSt = $('#tSt'), tInst = $('#tInst'), tBar = $('#tBar'), tInstTx = $('#tInstTx');
  const cfg = () => CFG.voz;
  tVel.value = cfg().vel || '1';
  tVel.onchange = () => { CFG.voz.vel = tVel.value; salvaCfg(); audio.playbackRate = +tVel.value; };
  let linhas = [], li = 0, fila = [], idx = 0, tocando = false, gen = 0;
  let vozAtual = () => (web ? cfg().voz : 'sis');

  function textoLinha(row) {
    Folga.enche(row);
    const pegar = el => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('button,input,svg,.estr,.ops').forEach(x => x.remove()); if (cfg().par !== false) c.querySelectorAll('.nt').forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    if (row.classList.contains('h')) return pegar(row);
    if (row.classList.contains('m')) return '';
    let t = '';
    const rot = $('.c.art .rot', row); if (rot) t += pegar(rot) + '. ';
    const rb = $('.c.art .rub', row); if (rb) t += pegar(rb) + '. ';
    const tx = $('.c.txt', row); if (tx) t += pegar(tx);
    if (cfg().an) $$('.c.ed', row).forEach(c => { const x = pegar(c); if (x) t += ' Anotação: ' + x; });
    else if (!tx) $$('.c.ed', row).forEach(c => { const x = pegar(c); if (x) t += ' ' + x; });
    if (cfg().par !== false) t = t.replace(/\((?:[^()]|\([^()]*\))*\)/g, ' ').replace(/\s+/g, ' ');
    return t.trim();
  }
  function pedacos(txt, el) {
    if (!txt) return [];
    const fr = window.Frases ? Frases.dividirEmFrases(txt, 300) : [txt]; const out = []; let buf = '';
    fr.forEach(f => { if ((buf + ' ' + f).length > 320 && buf) { out.push(buf); buf = f; } else buf = buf ? buf + ' ' + f : f; });
    if (buf) out.push(buf);
    return out.map(t => ({ el, t }));
  }
  function visivelOk(el) { return el.offsetParent !== null; }
  function mais() { while (li < linhas.length && fila.length - idx < 6) { const r = linhas[li++]; if (visivelOk(r)) fila.push(...pedacos(textoLinha(r), r)); } }
  function lerDe(row) {
    if (!row) return;
    parar(true);
    Folga.mostra();
    linhas = $$('#tab .ln:not(.cab)'); li = Math.max(0, linhas.indexOf(row));
    fila = []; idx = 0; mais(); L.classList.add('on'); tocar();
  }
  function lerTexto(t) { parar(true); linhas = []; li = 0; fila = pedacos(String(t || '').replace(/\s+/g, ' ').trim(), null); idx = 0; L.classList.add('on'); tocar(); }
  const fala = t => window.Abreviaturas ? Abreviaturas.paraFala(t) : t;
  let marcado = null;
  function marca(el) {
    if (marcado) marcado.classList.remove('lendo'); marcado = el;
    if (el) { el.classList.add('lendo'); if (cfg().seg !== false) { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > window.innerHeight - 110) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }
  }
  function status(t) { tSt.textContent = t || ''; L.title = t || ''; }
  function vozSistema() { const vs = speechSynthesis.getVoices().filter(v => /^pt(-|_)?BR/i.test(v.lang)); return vs.find(v => /google|francisca|antonio|natural/i.test(v.name)) || vs[0] || null; }
  let W = null, wInst = null, nid = 1, esperaEstado = null, desb = false;
  const ped = new Map(), cache = new Map(); const audio = new Audio(); audio.preservesPitch = true;
  function worker() {
    if (W) return W;
    try { W = new Worker(BASEV + 'sintetizador.js', { type: 'module' }); } catch (e) { CFG.voz.voz = 'sis'; status('A voz Faber não abre neste endereço; usando a voz do sistema.'); return null; }
    W.onmessage = ev => {
      const m = ev.data || {};
      if (m.tipo === 'estado') { wInst = (m.vozesGuardadas || []).includes(VOZ); if (esperaEstado) { const f = esperaEstado; esperaEstado = null; f(); } }
      else if (m.tipo === 'falaPronta') { const p = ped.get(m.id); if (!p) return; ped.delete(m.id); if (m.vazio) { p.res(null); return; } const u = URL.createObjectURL(m.wav); cache.set(p.k, u); p.res(u); }
      else if (m.tipo === 'falaFalhou') { const p = ped.get(m.id); if (p) { ped.delete(m.id); p.rej(new Error(m.mensagem)); } }
      else if (m.tipo === 'progressoModelo') { tBar.style.width = (m.total ? 100 * m.carregado / m.total : 0).toFixed(1) + '%'; tInstTx.textContent = 'Instalando a voz Faber… ' + (m.carregado / 1048576).toFixed(0) + (m.total ? ' de ' + (m.total / 1048576).toFixed(0) : '') + ' MB'; }
      else if (m.tipo === 'modeloPronto') { wInst = true; tInst.classList.remove('on'); tocar(); }
      else if (m.tipo === 'erro') { status('Voz Faber: ' + m.mensagem + ' · usando a voz do sistema'); tInst.classList.remove('on'); CFG.voz.voz = 'sis'; tocar(); }
    };
    W.onerror = () => { status('Não foi possível iniciar a voz Faber; usando a voz do sistema.'); CFG.voz.voz = 'sis'; W = null; tocar(); };
    return W;
  }
  const SIL = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
  document.addEventListener('click', e => { if (desb || !e.target.closest || !e.target.closest('.bLer,#leitor,#selpop,#bLer')) return; desb = true; try { audio.src = SIL; const p = audio.play(); if (p) p.catch(() => { }); } catch (x) { } }, true);
  const chave = i => i + '|' + (fila[i] ? fila[i].t : '');
  function sintetiza(i) {
    if (i < 0 || i >= fila.length) return Promise.resolve(null);
    const k = chave(i); if (cache.has(k)) return Promise.resolve(cache.get(k));
    return new Promise((res, rej) => { const id = nid++; ped.set(id, { res, rej, k }); const w = worker(); if (!w) { rej(new Error('sem voz Faber')); return; } w.postMessage({ tipo: 'falar', id, texto: fala(fila[i].t), vozId: VOZ, caminhos: CAM }); });
  }
  function limpaCache() { for (const u of cache.values()) URL.revokeObjectURL(u); cache.clear(); ped.clear(); }
  $('#tInstOk').onclick = () => { tInstTx.textContent = 'Instalando a voz Faber…'; const w = worker(); if (w) w.postMessage({ tipo: 'instalarModeloDaRede', vozId: VOZ, urls: [{ nome: VOZ + '.onnx.json', url: BASEV + VOZ + '.onnx.json' }, { nome: VOZ + '.onnx', url: BASEV + VOZ + '.onnx' }] }); };
  $('#tInstNo').onclick = () => { tInst.classList.remove('on'); CFG.voz.voz = 'sis'; salvaCfg(); tocar(); };
  async function tocar() {
    const g = ++gen; mais();
    if (idx >= fila.length) { fim(); return; }
    tocando = true; tPlay.textContent = '⏸'; const tr = fila[idx]; marca(tr.el);
    status((idx + 1) + ' · ' + tr.t.slice(0, 140));
    if (vozAtual() === 'faber') {
      if (wInst === null) { esperaEstado = () => { if (g === gen) tocar(); }; const w = worker(); if (w) w.postMessage({ tipo: 'estado' }); status('Preparando a voz Faber…'); return; }
      if (!wInst) { tInst.classList.add('on'); tocando = false; tPlay.textContent = '▶'; status('Instale a voz Faber ou escolha a voz do sistema.'); return; }
      try {
        if (!cache.has(chave(idx))) status('Preparando a voz Faber… (a primeira frase demora um pouco)');
        const u = await sintetiza(idx); if (g !== gen) return;
        mais(); sintetiza(idx + 1).catch(() => { }); sintetiza(idx + 2).catch(() => { });
        if (!u) { idx++; tocar(); return; }
        status((idx + 1) + ' · ' + tr.t.slice(0, 140)); audio.src = u; audio.playbackRate = +tVel.value;
        audio.onended = () => { if (g !== gen) return; const k = chave(idx); if (cache.has(k)) { URL.revokeObjectURL(cache.get(k)); cache.delete(k); } idx++; tocar(); };
        await audio.play();
      } catch (e) {
        if (g !== gen) return;
        if (e && e.name === 'NotAllowedError') { tocando = false; tPlay.textContent = '▶'; status('O navegador bloqueou o som. Toque em ▶ para continuar.'); return; }
        status('Falha na voz Faber (' + e.message + '); usando a voz do sistema.'); CFG.voz.voz = 'sis'; tocar();
      }
    } else {
      if (!('speechSynthesis' in window)) { status('Este navegador não tem síntese de voz.'); tocando = false; tPlay.textContent = '▶'; return; }
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(fala(tr.t)); u.lang = 'pt-BR'; const v = vozSistema(); if (v) u.voice = v; u.rate = +tVel.value;
      u.onend = () => { if (g !== gen) return; idx++; tocar(); }; u.onerror = () => { };
      speechSynthesis.speak(u);
    }
  }
  function pausar() { if (!tocando) return; tocando = false; tPlay.textContent = '▶'; gen++; if (vozAtual() === 'faber') audio.pause(); else if (window.speechSynthesis) speechSynthesis.cancel(); }
  function parar(manter) {
    gen++; tocando = false; tPlay.textContent = '▶'; try { audio.pause(); } catch (e) { }
    if (window.speechSynthesis) speechSynthesis.cancel(); marca(null); limpaCache();
    if (!manter) { fila = []; idx = 0; L.classList.remove('on'); }
  }
  function fim() { tocando = false; tPlay.textContent = '▶'; marca(null); status('Fim da leitura.'); }
  tPlay.onclick = () => {
    if (tocando) pausar();
    else {
      if (!fila.length) { const r = APP.artAtual && document.getElementById(domId(APP.artAtual)); lerDe(r || $('#tab .ln.a')); return; }
      if (vozAtual() === 'faber' && audio.src && audio.paused && audio.currentTime > 0 && !audio.ended) { tocando = true; tPlay.textContent = '⏸'; gen++; const g = gen; audio.onended = () => { if (g !== gen) return; idx++; tocar(); }; audio.play(); }
      else tocar();
    }
  };
  $('#tNext').onclick = () => { gen++; try { audio.pause(); } catch (e) { } if (window.speechSynthesis) speechSynthesis.cancel(); idx = Math.min(idx + 1, fila.length); tocar(); };
  $('#tPrev').onclick = () => { gen++; try { audio.pause(); } catch (e) { } if (window.speechSynthesis) speechSynthesis.cancel(); idx = Math.max(0, idx - 1); tocar(); };
  $('#tStop').onclick = () => parar(false);
  setInterval(() => { if (tocando && vozAtual() === 'sis' && window.speechSynthesis && speechSynthesis.speaking) { speechSynthesis.pause(); speechSynthesis.resume(); } }, 12000);
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => { };
  return { lerDe, lerTexto, parar, pausar, web, textoLinha };
})();
window.Voz = Voz;
