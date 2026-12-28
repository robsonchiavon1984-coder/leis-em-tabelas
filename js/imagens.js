/* Leis em Tabelas — imagens nas anotações.
   Colar (Ctrl+V), arrastar para a célula ou escolher o arquivo (botão 🖼 Imagem). A imagem aparece dentro da anotação;
   clicando nela com a edição aberta, dá para mudar o tamanho e a posição; fora da edição, o clique amplia.
   O arquivo (reduzido para caber bem) fica guardado à parte, uma vez só, neste navegador; na anotação vai só a referência
   (<img class="im" data-im="código">), para a gravação da lei continuar leve. Com o Google ligado, vai também para o seu Drive. */
'use strict';
const Imagem = window.Imagem = (() => {
  const I = {};
  const LARG = 1800, ALT = 5000, PIXELS = 8e6, MAXB = 4.2e6;
  const chave = id => 'img:' + id;
  const RX_ID = /^[a-f0-9]{8,64}$/;
  I.RX_ID = RX_ID;

  /* ================= guardar e ler ================= */
  const abreImg = blob => new Promise((res, rej) => {
    const u = URL.createObjectURL(blob), im = new Image();
    im.onload = () => { im._u = u; res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('formato')); };
    im.src = u;
  });
  const paraBlob = (cv, tipo, q) => new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('não foi possível preparar a imagem')), tipo, q));
  const codigo = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  /* reduz ao necessário, tira os dados ocultos da foto (local, aparelho) e põe fundo branco, para ler bem também no tema escuro */
  async function prepara(blob) {
    let im; try { im = await abreImg(blob); }
    catch (e) { throw new Error(/hei[cf]/i.test(blob.type + ' ' + (blob.name || '')) ? 'este navegador não abre fotos HEIC do iPhone; no iPhone ou iPad, insira por lá, ou converta para JPG' : 'o arquivo não é uma imagem que o navegador consiga abrir'); }
    try {
      let w = im.naturalWidth, h = im.naturalHeight; if (!w || !h) { w = 1200; h = 900; }
      if (/gif/.test(blob.type) && blob.size <= 4e6) return { tipo: 'image/gif', w, h, b: await blob.arrayBuffer() };      // pode ser animada
      const f = Math.min(1, LARG / w, ALT / h, Math.sqrt(PIXELS / (w * h))); w = Math.max(1, Math.round(w * f)); h = Math.max(1, Math.round(h * f));
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const c = cv.getContext('2d'); if (!c) throw new Error('memória insuficiente para abrir a imagem');
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w, h);
      let q = .9, b = await paraBlob(cv, 'image/jpeg', q);
      const png = /jpe?g/.test(blob.type) ? null : await paraBlob(cv, 'image/png');      // tela, quadro, texto: PNG fica mais nítido
      if (png && png.size <= MAXB && png.size <= Math.max(4e5, b.size * 1.4)) b = png;
      while (b.size > MAXB && q > .4) { q -= .15; b = await paraBlob(cv, 'image/jpeg', q); }
      cv.width = cv.height = 0;
      return { tipo: b.type, w, h, b: await b.arrayBuffer() };
    } finally { URL.revokeObjectURL(im._u); }
  }
  /* guarda um arquivo de imagem e devolve a referência */
  I.guarda = async function (blob) {
    const x = await prepara(blob), id = await codigo(x.b);
    if (!await DB.get('kv', chave(id))) { await DB.put('kv', chave(id), Object.assign(x, { t: Date.now() })); if (window.Nuvem) Nuvem.imagemNova(id); }
    return { id, w: x.w, h: x.h };
  };
  I.ids = async () => { const d = await DB.abre(); return new Promise((res, rej) => { const q = d.transaction('kv').objectStore('kv').getAllKeys(IDBKeyRange.bound('img:', 'img:\uffff')); q.onsuccess = () => res(q.result.map(k => k.slice(4))); q.onerror = () => rej(q.error); }); };
  I.le = id => DB.get('kv', chave(id));
  I.poe = (id, x) => DB.put('kv', chave(id), x);
  I.tira = id => { const u = urls.get(id); if (u) { urls.delete(id); } return DB.del('kv', chave(id)); };
  const urls = new Map();      // id → endereço temporário, válido enquanto a página estiver aberta
  I.url = id => {
    if (!urls.has(id)) urls.set(id, I.le(id).then(x => { if (!x) { urls.delete(id); return ''; } return URL.createObjectURL(new Blob([x.b], { type: x.tipo })); }).catch(() => { urls.delete(id); return ''; }));
    return urls.get(id);
  };

  /* ================= mostrar ================= */
  const poeSrc = async im => {
    const id = im.dataset.im, u = await I.url(id); if (im.dataset.im !== id) return;
    if (u) { im.classList.remove('falta'); im.removeAttribute('title'); im.src = u; if (im.decode) await im.decode().catch(() => { }); }
    else { im.classList.add('falta'); im.title = 'Esta imagem ainda não chegou a este aparelho: ela vem na próxima sincronização com o Google.'; }
  };
  /* só carrega o que está perto da tela */
  const perto = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { perto.unobserve(e.target); poeSrc(e.target); } }), { rootMargin: '900px 0px' }) : null;
  const vistas = new WeakSet();
  const arruma = im => {
    if (im.getAttribute('src') || vistas.has(im)) return; vistas.add(im);
    const w = +im.getAttribute('width'), h = +im.getAttribute('height'); if (w && h) im.style.aspectRatio = `${w} / ${h}`;      // o lugar já fica reservado: a página não pula quando ela carrega
    im.draggable = !!im.closest('[contenteditable=true]');
    if (perto && im.closest('#tab')) perto.observe(im); else poeSrc(im);
  };
  const SEL = 'img[data-im]';
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches(SEL)) arruma(n); else if (n.firstElementChild) n.querySelectorAll(SEL).forEach(arruma); } }).observe(document.body, { childList: true, subtree: true });
  $$(SEL).forEach(arruma);
  /* chegou do outro aparelho */
  I.chegou = id => { const s = `img.falta[data-im="${id}"]`; $$(s).concat(Folga.acha(s)).forEach(poeSrc); };
  /* antes de imprimir: todas, mesmo as que ainda não apareceram na tela */
  I.todas = () => Promise.all($$('#tab ' + SEL).map(poeSrc));

  /* ================= inserir ================= */
  const nomeDaCel = cel => { const r = cel && APP.linhaDe(cel); return r ? { lei: APP.lei.id, k: r.dataset.k, col: cel.dataset.k, lt: Editor.textoLei } : null; };
  const htmlDe = x => `<img class="im" data-im="${x.id}" width="${x.w}" height="${x.h}" alt="imagem">`;
  const mudou = () => { if (Editor.cel) Editor.cel.dispatchEvent(new Event('input', { bubbles: true })); };
  /* volta à célula em que se estava (a página pode ter sido redesenhada enquanto a imagem era preparada) */
  function reabre(onde, faixa) {
    if (!onde || !APP.lei || APP.lei.id !== onde.lei) return false;
    if (!Editor.cel || nomeDaCel(Editor.cel).k !== onde.k || Editor.cel.dataset.k !== onde.col) {
      const cel = $$('#tab .ln').filter(r => r.dataset.k === onde.k).map(r => { Folga.enche(r); return $(`.c[data-k="${onde.col}"]`, r); })[0]; if (!cel) return false;
      Editor.edita(cel, onde.lt); faixa = null;
    }
    const cel = Editor.cel, s = getSelection(); cel.focus({ preventScroll: true });
    if (faixa && cel.contains(faixa.startContainer)) { s.removeAllRanges(); s.addRange(faixa); }
    else if (!s.rangeCount || !cel.contains(s.anchorNode)) { const r = document.createRange(); r.selectNodeContents(cel); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
    return true;
  }
  const poeNaCel = html => {
    document.execCommand('insertHTML', false, html);
    $$(SEL, Editor.cel).forEach(poeSrc); mudou();
  };
  I.insere = async function (arqs, faixa) {
    if (!Editor.cel) { aviso('Para inserir a imagem, abra a anotação com dois cliques.', 'aviso'); return; }
    const onde = nomeDaCel(Editor.cel); faixa = faixa || (Editor.faixa && Editor.faixa.cloneRange());
    const prontas = [], erros = [];
    const demora = setTimeout(() => aviso('Preparando a imagem…', 'ok'), 700);
    for (const a of arqs) { try { const x = await I.guarda(a); await I.url(x.id); prontas.push(x); } catch (e) { erros.push((a.name ? a.name + ': ' : '') + e.message); } }
    clearTimeout(demora);
    if (prontas.length) {
      if (!reabre(onde, faixa)) { aviso('A lei mudou antes de a imagem ficar pronta. Abra a anotação e insira de novo.', 'aviso'); return; }
      /* a imagem fica num parágrafo só dela, logo depois do ponto em que se está escrevendo */
      const s = getSelection(); if (!s.isCollapsed) s.collapseToEnd();      // nunca no lugar de um texto selecionado
      const r = s.getRangeAt(0), no = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement, bl = no.closest('p,li,td,th,div,h4,blockquote,summary') || Editor.cel;
      const q = document.createRange(); q.selectNodeContents(bl); q.setEnd(r.startContainer, r.startOffset); const f = q.cloneContents();
      if (bl.tagName === 'P' && (f.textContent.replace(/[\s\u00a0\u200b]/g, '') || f.querySelector(SEL))) document.execCommand('insertParagraph');
      poeNaCel(prontas.map(x => `<p style="text-align:center">${htmlDe(x)}</p>`).join('') + '<p><br></p>');
    }
    if (erros.length) aviso('Não consegui inserir — ' + erros.join('; ') + '.', 'erro', 8000);
  };
  const ehImg = f => f && (/^image\//.test(f.type) || /\.(png|jpe?g|gif|webp|bmp|svg|hei[cf]|avif)$/i.test(f.name || ''));
  I.arquivos = dt => { const out = [...(dt.files || [])].filter(ehImg); if (!out.length) [...(dt.items || [])].forEach(i => { if (i.kind === 'file' && /^image\//.test(i.type)) { const f = i.getAsFile(); if (f) out.push(f); } }); return out; };
  /* colar: devolve true quando cuidou da colagem */
  I.cola = function (dt, html) {
    const arqs = I.arquivos(dt);
    if (!html) { if (!arqs.length || dt.getData('text/plain').trim()) return false; I.insere(arqs); return true; }
    const d = new DOMParser().parseFromString(html.replace(/<!--[\s\S]*?-->/g, ''), 'text/html').body;      // documento à parte: nada é baixado só de olhar
    const fora = [...d.querySelectorAll('img')].filter(i => !RX_ID.test(i.dataset.im || ''));
    if (!d.textContent.trim() && !d.querySelector('table') && arqs.length && fora.length === d.querySelectorAll('img').length) { I.insere(arqs); return true; }      // "copiar imagem" de um site ou do Word
    if (!fora.length) return false;
    colaMista(d, fora); return true;
  };
  /* texto com imagens no meio (página da internet, Word): traz também as imagens que o site deixar */
  async function colaMista(d, fora) {
    const onde = nomeDaCel(Editor.cel), faixa = Editor.faixa && Editor.faixa.cloneRange(); let faltou = 0;
    await Promise.all(fora.slice(0, 40).map(async i => {
      const s = i.getAttribute('src') || '', w = +i.getAttribute('width') || 99, h = +i.getAttribute('height') || 99;
      if (w <= 3 || h <= 3) return;      // ponto invisível de contagem de visitas
      try {
        if (!/^(data:image\/|https?:)/i.test(s)) throw new Error('fora do alcance');
        const r = await fetch(s, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
        if (!r.ok) throw new Error('recusada');
        const x = await I.guarda(await r.blob()); await I.url(x.id);
        const n = d.ownerDocument.createElement('div'); n.innerHTML = htmlDe(x); i.replaceWith(n.firstChild);
      } catch (e) { faltou++; }
    }));
    if (!reabre(onde, faixa)) { aviso('A lei mudou antes de a colagem terminar. Abra a anotação e cole de novo.', 'aviso'); return; }
    poeNaCel(Editor.limpaHTML(d));      // limpo ainda no documento à parte: nada do que veio de fora chega a rodar
    if (faltou) aviso(`${faltou > 1 ? faltou + ' imagens não puderam ser trazidas' : 'Uma imagem não pôde ser trazida'} junto com o texto. Na origem, clique com o botão direito na imagem, escolha “Copiar imagem” e cole aqui.`, 'aviso', 9000);
  }

  /* botão da barra */
  const inp = $('#edImgArq');
  $('#edImg').addEventListener('click', () => { inp.value = ''; inp.click(); });
  inp.addEventListener('change', () => { const f = [...inp.files]; if (f.length) I.insere(f); });

  /* arrastar um arquivo para a anotação */
  let interno = false, alvoD = null;
  document.addEventListener('dragstart', () => { interno = true; }, true);
  document.addEventListener('dragend', () => { interno = false; marcaAlvo(null); }, true);
  const deFora = e => !interno && e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const celEm = e => { const c = e.target.closest && e.target.closest('#tab .ln:not(.cab) .c'); return c && (c.classList.contains('ed') || c.isContentEditable || (c.classList.contains('txt') && APP.ehTabelaPropria() && c.closest('.ln.a'))) ? c : null; };
  const marcaAlvo = c => { if (alvoD === c) return; if (alvoD) alvoD.classList.remove('solta-im'); alvoD = c; if (c) c.classList.add('solta-im'); };
  document.addEventListener('dragover', e => { if (!deFora(e)) return; if (e.target.closest && e.target.closest('input[type=file]')) return; const c = celEm(e); e.preventDefault(); e.dataTransfer.dropEffect = c ? 'copy' : 'none'; marcaAlvo(c); });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) marcaAlvo(null); });
  document.addEventListener('drop', e => {
    if (!deFora(e) || (e.target.closest && e.target.closest('input[type=file]'))) return;
    const c = celEm(e); e.preventDefault(); marcaAlvo(null); if (!c) return;      // fora de uma anotação: o navegador não troca a página pela imagem
    const arqs = I.arquivos(e.dataTransfer); if (!arqs.length) { aviso('Só imagens podem ser soltas na anotação.', 'aviso'); return; }
    if (Editor.cel !== c) Editor.edita(c, c.classList.contains('txt'));
    let r = null;
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(e.clientX, e.clientY); if (p) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); } }
    else if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(e.clientX, e.clientY);
    if (r) r.collapse(true);
    I.insere(arqs, r && c.contains(r.startContainer) ? r : null);
  });
  document.addEventListener('paste', e => {      // colou a imagem sem abrir a anotação
    if (Editor.cel || !APP.lei || e.defaultPrevented || (e.target.closest && e.target.closest('input,textarea,[contenteditable=true],#dlg'))) return;
    if (e.clipboardData && I.arquivos(e.clipboardData).length) aviso('Para colar a imagem, abra a anotação com dois cliques e cole de novo.', 'aviso');
  });

  /* ================= tamanho e posição (na edição) ================= */
  const barra = document.createElement('div'); barra.id = 'imBar'; barra.className = 'vidro'; barra.setAttribute('role', 'toolbar'); barra.setAttribute('aria-label', 'Imagem');
  barra.innerHTML = '<span class="im-rot">Largura</span>' + [25, 50, 75, 100].map(n => `<button type="button" data-w="${n}" title="${n}% da largura da coluna">${n}%</button>`).join('') + '<button type="button" data-w="0" title="Tamanho original (até a largura da coluna)">original</button><span class="sep"></span><button type="button" data-p="left" title="À esquerda">⇤</button><button type="button" data-p="center" title="No centro">↔</button><button type="button" data-p="right" title="À direita">⇥</button><span class="sep"></span><button type="button" data-a="ver" title="Ampliar">⤢ Ampliar</button><button type="button" data-a="tira" title="Tirar a imagem da anotação">✕ Tirar</button>';
  const pega = document.createElement('div'); pega.id = 'imPega'; pega.title = 'Arraste para mudar o tamanho'; document.body.append(barra, pega);
  let sel = null;
  const pai = im => im.closest('p,td,th,li,div,blockquote') || im.parentElement;
  const util = im => { const p = pai(im), s = getComputedStyle(p); return Math.max(40, p.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)); };
  const situa = () => {
    if (!sel || !sel.isConnected || !Editor.cel || !Editor.cel.contains(sel)) { solta(); return; }
    const r = sel.getBoundingClientRect(), eb = $('#edbar').getBoundingClientRect(), teto = (eb.height && eb.top < innerHeight / 2 ? eb.bottom : 60) + 6;
    const some = r.bottom < teto || r.top > innerHeight; barra.classList.toggle('on', !some); pega.classList.toggle('on', !some && r.bottom < innerHeight + 10);
    if (some) return;
    const bh = barra.offsetHeight, bw = barra.offsetWidth; let y = r.top - bh - 8; if (y < teto) y = Math.min(Math.max(teto, r.bottom + 10), innerHeight - bh - 8); if (r.bottom + 10 + bh > innerHeight && r.top - bh - 8 < teto) y = teto;
    barra.style.left = Math.max(8, Math.min(innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)) + 'px'; barra.style.top = y + 'px';
    pega.style.left = (r.right - 9) + 'px'; pega.style.top = (r.bottom - 9) + 'px';
    const w = (sel.style.width.match(/^(\d+)%$/) || [])[1] || '0'; $$('[data-w]', barra).forEach(b => b.classList.toggle('on', b.dataset.w === w));
  };
  const solta = () => { if (sel) sel.classList.remove('sel'); sel = null; barra.classList.remove('on'); pega.classList.remove('on'); };
  I.solta = solta;
  const escolhe = im => {
    if (sel !== im) solta(); sel = im; im.classList.add('sel');
    const r = document.createRange(); r.selectNode(im); const s = getSelection(); s.removeAllRanges(); s.addRange(r); situa();
  };
  const largura = n => { if (!sel) return; if (n) sel.style.width = Math.max(5, Math.min(100, Math.round(n))) + '%'; else sel.style.width = ''; mudou(); situa(); };
  [barra, pega].forEach(x => ['pointerdown', 'mousedown'].forEach(t => x.addEventListener(t, e => e.preventDefault())));
  barra.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !sel) return;
    if (b.dataset.w != null) largura(+b.dataset.w);
    else if (b.dataset.p) { let p = pai(sel); if (p === Editor.cel) { p = document.createElement('p'); sel.before(p); p.append(sel); } p.style.textAlign = b.dataset.p; mudou(); situa(); }
    else if (b.dataset.a === 'ver') I.amplia(sel);
    else { const im = sel; escolhe(im); solta(); document.execCommand('delete'); if (im.isConnected) im.remove(); mudou(); }
  });
  pega.addEventListener('pointerdown', e => {
    if (!sel) return; const im = sel, r0 = im.getBoundingClientRect(), x0 = e.clientX, U = util(im), centro = getComputedStyle(pai(im)).textAlign === 'center' ? 2 : 1;
    pega.setPointerCapture(e.pointerId);
    const vai = ev => { im.style.width = Math.max(5, Math.min(100, Math.round((r0.width + (ev.clientX - x0) * centro) / U * 100))) + '%'; situa(); };
    const fim = () => { pega.removeEventListener('pointermove', vai); pega.removeEventListener('pointerup', fim); pega.removeEventListener('pointercancel', fim); mudou(); situa(); };
    pega.addEventListener('pointermove', vai); pega.addEventListener('pointerup', fim); pega.addEventListener('pointercancel', fim);
  });
  window.addEventListener('scroll', () => { if (sel) situa(); }, { passive: true }); window.addEventListener('resize', () => { if (sel) situa(); });
  document.addEventListener('input', () => { if (sel) setTimeout(() => sel && situa(), 0); });
  document.addEventListener('keydown', e => { if (sel && !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && Editor.cel) { const im = sel; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); escolhe(im); solta(); document.execCommand('delete'); if (im.isConnected) im.remove(); mudou(); } else solta(); } });

  /* ================= ampliar ================= */
  const ver = document.createElement('div'); ver.id = 'imVer'; ver.setAttribute('role', 'dialog'); ver.setAttribute('aria-label', 'Imagem ampliada');
  ver.innerHTML = '<div class="iv-cab"><button type="button" class="bt" data-a="zoom">Tamanho real</button><button type="button" class="bt" data-a="baixa">Baixar</button><button type="button" class="bt" data-a="x" aria-label="Fechar">✕ Fechar</button></div><div class="iv-area"><img alt="imagem ampliada"></div>'; document.body.append(ver);
  const vi = $('img', ver); let vid = '', tVer = 0;
  const zoom = lig => { ver.classList.toggle('real', lig); $('[data-a=zoom]', ver).textContent = lig ? 'Ajustar à tela' : 'Tamanho real'; };
  I.amplia = async im => { const u = await I.url(im.dataset.im); if (!u) { aviso('Esta imagem ainda não chegou a este aparelho.', 'aviso'); return; } vid = im.dataset.im; zoom(false); vi.src = u; ver.classList.add('on'); };
  I.fecha = () => { ver.classList.remove('on'); vi.removeAttribute('src'); };
  ver.addEventListener('click', async e => {
    e.stopPropagation(); const a = (e.target.closest('[data-a]') || {}).dataset;
    if (a && a.a === 'baixa') { const x = await I.le(vid); if (!x) return; const l = document.createElement('a'); l.href = await I.url(vid); l.download = `imagem-${vid.slice(0, 6)}.${ext(x.tipo)}`; document.body.append(l); l.click(); l.remove(); }
    else if (a && a.a === 'zoom') zoom(!ver.classList.contains('real'));
    else if (e.target === vi) { const r = vi.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height, lig = !ver.classList.contains('real'); zoom(lig); if (lig) { const ar = $('.iv-area', ver); ar.scrollLeft = vi.offsetWidth * fx - ar.clientWidth / 2; ar.scrollTop = vi.offsetHeight * fy - ar.clientHeight / 2; } }
    else I.fecha();
  });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && ver.classList.contains('on')) { e.preventDefault(); e.stopImmediatePropagation(); I.fecha(); } }, true);
  window.addEventListener('hashchange', () => { if (ver.classList.contains('on')) I.fecha(); });
  document.addEventListener('click', e => {
    const im = e.target.closest && e.target.closest(SEL);
    if (!im) { if (sel && !(e.target.closest && e.target.closest('#imBar,#imPega,#imVer,#edbar,#edPal'))) solta(); return; }
    if (im.closest('[contenteditable=true]')) { escolhe(im); return; }
    if (document.body.classList.contains('anotando') && im.closest('#tab .c.ed')) return;      // modo de anotar: o clique abre a edição
    if (im.closest('a')) return;
    e.preventDefault(); clearTimeout(tVer); if (e.detail > 1) return;
    tVer = setTimeout(() => I.amplia(im), im.closest('#tab') ? 260 : 0);      // espera para saber se é clique duplo (que abre a edição)
  });
  document.addEventListener('dblclick', () => clearTimeout(tVer), true);

  /* ================= levar para fora: cópia de segurança e Word ================= */
  const ext = t => ({ 'image/png': 'png', 'image/gif': 'gif' }[t] || 'jpg');
  I.ext = ext;
  const b64 = buf => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).replace(/^data:[^,]*,/, '')); f.onerror = () => rej(f.error); f.readAsDataURL(new Blob([buf])); });
  I.paraCopia = async function () { const o = {}; for (const id of await I.ids()) { const x = await I.le(id); if (x) o[id] = { tipo: x.tipo, w: x.w, h: x.h, t: x.t, d: await b64(x.b) }; } return o; };
  I.daCopia = async function (o) {
    for (const [id, x] of Object.entries(o || {})) {
      if (!RX_ID.test(id) || !x || !x.d || !/^image\/(png|jpeg|gif)$/.test(x.tipo) || await I.le(id)) continue;
      const s = atob(x.d), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      await I.poe(id, { tipo: x.tipo, w: x.w, h: x.h, t: x.t || Date.now(), b: b.buffer }); if (window.Nuvem) Nuvem.imagemNova(id); I.chegou(id);
    }
  };
  /* Word: o documento e as imagens num arquivo só (formato "página da Web em arquivo único", que o Word abre como .doc) */
  I.temNo = h => /<img[^>]+data-im=/.test(h);
  I.paraWord = async function (h, larguras) {
    const d = new DOMParser().parseFromString(h, 'text/html'), partes = [], ja = new Map();
    for (const im of d.querySelectorAll(SEL)) {
      const id = im.dataset.im, x = await I.le(id); if (!x) { im.replaceWith(d.createTextNode('[imagem]')); continue; }
      if (!ja.has(id)) { ja.set(id, `imagem${ja.size + 1}.${ext(x.tipo)}`); partes.push([ja.get(id), x.tipo, await b64(x.b)]); }
      const td = im.closest('body > table > tbody > tr > td'), col = td ? [...td.parentElement.children].slice(0, [...td.parentElement.children].indexOf(td)).reduce((n, c) => n + (c.colSpan || 1), 0) : 0;
      let util = td ? larguras.slice(col, col + (td.colSpan || 1)).reduce((a, b) => a + b, 0) - 14 : 600; const mini = im.closest('td'); if (mini && mini !== td) util /= Math.max(1, mini.parentElement.children.length);
      const pc = +(im.style.width.match(/^(\d+)%/) || [])[1] || 0, w = Math.round(Math.max(20, pc ? util * pc / 100 : Math.min(util, x.w)));
      const n = d.createElement('img'); n.setAttribute('src', ja.get(id)); n.setAttribute('width', w); n.setAttribute('height', Math.round(w * x.h / x.w)); n.setAttribute('alt', 'imagem'); im.replaceWith(n);
    }
    const F = '----=_LeisEmTabelas', q = s => s.replace(/.{76}/g, '$&\r\n'), raiz = 'file:///C:/leis/';
    const corpo = await b64(await new Blob(['\ufeff<!DOCTYPE html>' + d.documentElement.outerHTML]).arrayBuffer());
    return new Blob([`MIME-Version: 1.0\r\nContent-Type: multipart/related; type="text/html"; boundary="${F}"\r\n\r\n--${F}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ${raiz}documento.htm\r\n\r\n${q(corpo)}\r\n`,
      ...partes.map(([n, t, b]) => `--${F}\r\nContent-Type: ${t}\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ${raiz}${n}\r\n\r\n${q(b)}\r\n`), `--${F}--\r\n`], { type: 'application/msword' });
  };

  /* ================= limpeza =================
     Imagem que nenhuma anotação usa há 30 dias sai deste navegador e do Drive (o prazo permite desfazer e recuperar). */
  I.emUso = async () => new Set(await Fundo.chama('imagensUsadas'));
  I.limpeza = async function (agora) {
    const ids = await I.ids(); if (!ids.length) return 0;
    const uso = await I.emUso(), orf = (await DB.get('kv', 'img-orfas')) || {}, t = agora || Date.now(), novo = {}; let n = 0;
    for (const id of ids) {
      if (uso.has(id) || $(`img[data-im="${id}"]`)) continue;
      novo[id] = orf[id] || t;
      if (t - novo[id] > 30 * 864e5) { await I.tira(id); if (window.Nuvem) Nuvem.imagemFora(id); delete novo[id]; n++; }
    }
    await DB.put('kv', 'img-orfas', novo); return n;
  };
  setTimeout(async () => { try { if (localStorage.getItem('lt-img-conf') === hoje()) return; await I.limpeza(); localStorage.setItem('lt-img-conf', hoje()); } catch (e) { } }, 20000);
  return I;
})();
