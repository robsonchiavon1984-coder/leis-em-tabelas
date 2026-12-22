/* =====================================================================
   Leis em Tabelas — edição das células (como no Word) e tabelas dentro
   das células (como no Excel: linhas, colunas, mesclar e dividir).
   ===================================================================== */
'use strict';
const Editor = { cel: null, orig: '', textoLei: false, faixa: null };
const PERMITE = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUP', 'SUB', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'A', 'SPAN', 'FONT', 'DIV', 'H4', 'BLOCKQUOTE', 'MARK', 'SMALL', 'HR', 'DETAILS', 'SUMMARY']);
const ESTILOS_OK = ['color', 'background-color', 'text-align', 'font-weight', 'font-style', 'text-decoration', 'font-size'];

Editor.limpaHTML = function (el, textoLei) {
  const c = el.cloneNode(true);
  c.querySelectorAll('mark.bs').forEach(m => m.replaceWith(...m.childNodes));
  c.querySelectorAll('a.rem').forEach(a => a.replaceWith(...a.childNodes));   // links de remissão: postos só na hora de mostrar
  if (textoLei) c.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes));
  c.querySelectorAll('script,style,meta,link,iframe,object,embed,input,button,select,textarea,svg').forEach(x => x.remove());
  for (const t of [...c.querySelectorAll('*')].reverse()) {
    if (!PERMITE.has(t.tagName)) { t.replaceWith(...t.childNodes); continue; }
    [...t.attributes].forEach(a => {
      const n = a.name.toLowerCase();
      if (n === 'style') {
        const ok = String(a.value).split(';').map(s => s.trim()).filter(s => ESTILOS_OK.some(p => s.toLowerCase().startsWith(p + ':')));
        if (ok.length) t.setAttribute('style', ok.join(';')); else t.removeAttribute('style');
      } else if (n === 'href' && t.tagName === 'A') {
        if (/^\s*javascript:/i.test(a.value)) t.removeAttribute('href');
      } else if (['class', 'colspan', 'rowspan', 'color', 'data-pk', 'data-src', 'data-pkg', 'data-h'].includes(n)) {
        if (n === 'class' && !/^(r|nt|pk|pk-h|hl (?:m[1-8]|f[1-8]|u[12]|n1|i1)|vinc|rec|sb|sb sb-[a-z]+|sb sb-[a-z]+ selo)$/.test(a.value)) t.removeAttribute('class');
      } else t.removeAttribute(a.name);
    });
    if (t.tagName === 'A' && t.getAttribute('href') && !/^#\/lei\//.test(t.getAttribute('href'))) { t.setAttribute('target', '_blank'); t.setAttribute('rel', 'noopener'); }
  }
  let h = c.innerHTML.replace(/\u200b/g, '').trim();
  const vazio = !c.textContent.replace(/\s|\u00a0/g, '') && !c.querySelector('table,img,hr');
  return vazio ? '' : h;
};

Editor.edita = function (cel, textoLei) {
  if (!cel || !APP.lei) return;
  if (Editor.cel === cel) return;
  if (Editor.cel) Editor.conclui();
  if (Busca.marcas.length) Busca.limpa();
  Editor.cel = cel; Editor.textoLei = !!textoLei; Editor.histT = []; Editor.selT = null; Editor.pick = null;
  if (textoLei) { $$('mark.hl', cel).forEach(m => m.replaceWith(...m.childNodes)); cel.normalize(); }
  cel.querySelectorAll('details').forEach(d => { d.open = true; });
  cel.querySelectorAll('.sb').forEach(s => { s.contentEditable = 'false'; });
  Editor.orig = cel.innerHTML;
  cel.contentEditable = 'true';
  cel.spellcheck = true;
  $('#edbar').classList.add('on');
  // célula vazia: começa num parágrafo, para cada linha ser um parágrafo (síntese, recolher, listas)
  const vazia = !textoLei && !cel.textContent.trim() && !cel.querySelector('table,img,hr,details');
  if (vazia) cel.innerHTML = '<p><br></p>';
  cel.focus({ preventScroll: true });
  const s = getSelection();
  if (vazia) { const r = document.createRange(); r.setStart(cel.firstChild, 0); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
  else if (!cel.contains(s.anchorNode)) { const r = document.createRange(); r.selectNodeContents(cel); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
  try { document.execCommand('styleWithCSS', false, false); document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { }
  Editor.descobre();
  Editor.estadoTabela();
  Editor.estadoRec();
};
/* a barra de edição não cobre o ponto em que se escreve: a página desce o que faltar */
Editor.descobre = function () {
  const cel = Editor.cel, bar = $('#edbar').getBoundingClientRect(); if (!cel || !bar.height || bar.top > window.innerHeight / 2) return;
  const c = cel.getBoundingClientRect(); if (c.right < bar.left || c.left > bar.right) return;
  const s = getSelection(); let y = c.top;
  if (c.top < bar.top && s.rangeCount && cel.contains(s.anchorNode)) { const r = s.getRangeAt(0).cloneRange(); const q = r.getClientRects()[0] || (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement).getBoundingClientRect(); y = q.top; }
  const falta = bar.bottom + 8 - y;
  if (falta > 0 && falta < window.innerHeight / 2) { const row = APP.linhaDe(cel); Lugar.fixa(row, row.getBoundingClientRect().top + falta); }
};
Editor.salva = function () {
  const cel = Editor.cel; if (!cel) return;
  const row = APP.linhaDe(cel); if (!row) return;
  const k = row.dataset.k, col = cel.dataset.k;
  const ud = APP.ud;
  const html = Editor.limpaHTML(cel, Editor.textoLei);
  ud.c[k] = ud.c[k] || {};
  if (col === 'txt') {
    const l = APP.lei.linhas.find(x => x.id === k);
    const orig = l ? Editor.limpaHTML(Object.assign(document.createElement('div'), { innerHTML: l.h }), true) : '';
    if (html === orig) delete ud.c[k].txt; else ud.c[k].txt = html;
  } else if (html) ud.c[k][col] = html; else delete ud.c[k][col];
  if (!Object.keys(ud.c[k]).length) delete ud.c[k];
  APP.salvaUD();
};
const salvaDepois = deb(() => Editor.salva(), 600);
Editor.conclui = function () {
  const cel = Editor.cel; if (!cel) return;
  Editor.salva();
  cel.removeAttribute('contenteditable');
  cel.querySelectorAll('.tsel').forEach(x => x.classList.remove('tsel'));
  if (!Editor.textoLei) cel.querySelectorAll('details').forEach(d => { d.open = false; });
  cel.querySelectorAll('.sb[contenteditable]').forEach(s => s.removeAttribute('contenteditable'));
  Editor.selT = null; Editor.pick = null; Editor.histT = [];
  const row = APP.linhaDe(cel);
  Editor.cel = null;
  $('#edbar').classList.remove('on', 'em-tabela', 'em-rec'); sbPop.classList.remove('on');
  if (Editor.textoLei && row && window.Canetas) Canetas.pintaLinha(row);
  Editor.textoLei = false;
  // marca no sumário que o artigo tem anotação
  if (row && APP.ud) {
    const a = $(`#sumLista a[data-id="${CSS.escape(row.dataset.k)}"]`);
    if (a) { const tem = APP.ud.c[row.dataset.k] && Object.values(APP.ud.c[row.dataset.k]).some(v => v); const p = $('.an', a); if (tem && !p) { const d = $('.vn, .ok', a); if (d) d.insertAdjacentHTML('beforebegin', '<span class="an" title="tem anotação"></span>'); else a.insertAdjacentHTML('beforeend', '<span class="an" title="tem anotação"></span>'); } if (!tem && p) p.remove(); }
  }
};
document.addEventListener('input', e => { if (Editor.cel && Editor.cel.contains(e.target)) salvaDepois(); });
document.addEventListener('dblclick', e => {
  const cel = e.target.closest && e.target.closest('#tab .ln:not(.cab) .c.ed');
  if (cel && !cel.isContentEditable) { e.preventDefault(); Editor.edita(cel); return; }
  // tabelas de pacote ou suas (precedentes, temas): a coluna do meio também se edita com dois cliques; nas leis, pelo menu ⋮
  const tx = e.target.closest && e.target.closest('#tab .ln.a:not(.cab) .c.txt');
  if (tx && !tx.isContentEditable && APP.ehTabelaPropria() && !e.target.closest('a,summary,button')) { e.preventDefault(); Editor.edita(tx, true); }
});
document.addEventListener('click', e => {
  if (!e.target.closest) return;
  const cel = e.target.closest('#tab .ln:not(.cab) .c.ed');
  if (cel && document.body.classList.contains('anotando') && !cel.isContentEditable) { Editor.edita(cel); return; }
  if (Editor.cel && !Editor.cel.contains(e.target) && !e.target.closest('#edbar,#menu,#dlg,#selpop,#sbPop,#edPal')) Editor.conclui();
  const a = e.target.closest('#tab .c.ed[contenteditable=true] a');
  if (a && (e.ctrlKey || e.metaKey)) { location.hash = a.getAttribute('href'); }
});
document.addEventListener('keydown', e => {
  if (!Editor.cel) return;
  if (e.key === 'Escape') { e.preventDefault(); Editor.conclui(); return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); Editor.salva(); aviso('Salvo.', 'ok'); }
});
document.addEventListener('selectionchange', () => { if (Editor.cel) { const s = getSelection(); if (s.rangeCount && Editor.cel.contains(s.anchorNode)) Editor.faixa = s.getRangeAt(0).cloneRange(); Editor.estadoTabela(); Editor.estadoRec(); } });
/* colar: mantém a formatação útil e descarta o resto */
document.addEventListener('paste', e => {
  if (!Editor.cel || !Editor.cel.contains(e.target)) return;
  const dt = e.clipboardData; if (!dt) return;
  const html = dt.getData('text/html');
  e.preventDefault();
  if (html) {
    const d = document.createElement('div'); d.innerHTML = html.replace(/<!--[\s\S]*?-->/g, '');
    document.execCommand('insertHTML', false, Editor.limpaHTML(d));
  } else {
    const t = dt.getData('text/plain');
    document.execCommand('insertHTML', false, t.split(/\n{2,}/).map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join(''));
  }
  salvaDepois();
});

/* ---------------- barra de formatação ---------------- */
function devolveSelecao() {
  if (!Editor.cel) return;
  Editor.cel.focus({ preventScroll: true });
  const s = getSelection();
  if (Editor.faixa && (!s.rangeCount || !Editor.cel.contains(s.anchorNode))) { s.removeAllRanges(); s.addRange(Editor.faixa); }
}
$('#edbar').addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
$('#edbar').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
$$('#edbar [data-cmd]').forEach(b => b.addEventListener('click', () => {
  devolveSelecao();
  const c = b.dataset.cmd;
  if (c === 'foreColor') document.execCommand('foreColor', false, $('#edCor').value);
  else if (c === 'hiliteColor') { try { document.execCommand('styleWithCSS', false, true); } catch (e) { } document.execCommand('hiliteColor', false, $('#edFundo').value); try { document.execCommand('styleWithCSS', false, false); } catch (e) { } }
  else document.execCommand(c, false, null);
  salvaDepois();
}));
/* paleta de cores da barra (sem preto): ▾ ao lado do A (letra) e do marca-texto */
Editor.cor = function (tipo, cor) {
  const inp = $(tipo === 'f' ? '#edCor' : '#edFundo'); inp.value = cor;
  if (tipo === 'f') $('#edCorBt').style.color = cor; else $('#edFundoBt .ed-mt').style.background = cor;
  $(tipo === 'f' ? '#edCorBt' : '#edFundoBt').click();
};
(function () {
  const pal = document.createElement('div'); pal.id = 'edPal'; pal.className = 'vidro'; pal.setAttribute('role', 'menu'); document.body.appendChild(pal);
  const fecha = () => pal.classList.remove('on');
  $$('#edbar .ed-seta').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    const tipo = b.dataset.pal, P = (window.Canetas && Canetas.PALETA) || { m: [], f: [] };
    if (pal.classList.contains('on') && pal.dataset.tipo === tipo) { fecha(); return; }
    pal.dataset.tipo = tipo;
    pal.innerHTML = `<div class="ep-t">${tipo === 'f' ? 'Cor da letra' : 'Marca-texto'}</div><div class="ep-g">${P[tipo].map(([c, cor, n]) => `<button type="button" class="pal-${c}" data-cor="${cor}" title="${tipo === 'f' ? 'Letra ' : 'Marca-texto '}${n}">${tipo === 'f' ? 'A' : ''}</button>`).join('')}</div>`;
    const r = b.getBoundingClientRect(); pal.classList.add('on');
    pal.style.left = Math.max(8, Math.min(innerWidth - pal.offsetWidth - 8, r.left - 40)) + 'px'; pal.style.top = (r.bottom + 6) + 'px';
  }));
  pal.addEventListener('pointerdown', e => e.preventDefault());
  pal.addEventListener('mousedown', e => e.preventDefault());
  pal.addEventListener('click', e => { const x = e.target.closest('[data-cor]'); if (!x) return; Editor.cor(pal.dataset.tipo, x.dataset.cor); fecha(); });
  document.addEventListener('click', e => { if (pal.classList.contains('on') && !e.target.closest('#edPal, .ed-seta')) fecha(); });
})();
$('#edTam').addEventListener('change', () => { const v = $('#edTam').value; if (!v) return; devolveSelecao(); document.execCommand('fontSize', false, v); $('#edTam').value = ''; salvaDepois(); });
$('#edOk').addEventListener('click', () => Editor.conclui());
$('#edTabela').addEventListener('click', () => {
  devolveSelecao(); const f = Editor.faixa && Editor.faixa.cloneRange();
  Dlg.abre('Inserir tabela na célula', `<label class="lin">Linhas <input type="number" id="tbL" min="1" max="40" value="3" style="width:70px"></label><label class="lin">Colunas <input type="number" id="tbC" min="1" max="12" value="2" style="width:70px"></label><label class="lin"><input type="checkbox" id="tbCab" checked> primeira linha como cabeçalho</label>`,
    [{ t: 'Cancelar' }, { t: 'Inserir', pri: true, fn: () => {
      const L = Math.max(1, Math.min(40, +$('#tbL').value || 3)), C = Math.max(1, Math.min(12, +$('#tbC').value || 2)); const cab = $('#tbCab').checked;
      let h = '<table><tbody>'; for (let i = 0; i < L; i++) { h += '<tr>' + Array.from({ length: C }, () => (cab && i === 0 ? '<th><br></th>' : '<td><br></td>')).join('') + '</tr>'; } h += '</tbody></table><p><br></p>';
      setTimeout(() => { Editor.cel.focus(); const s = getSelection(); if (f) { s.removeAllRanges(); s.addRange(f); } document.execCommand('insertHTML', false, h); salvaDepois(); Editor.estadoTabela(); }, 30);
    } }]);
});
/* ---------------- vincular a um artigo ---------------- */
Editor.dialogoLink = function (op) {
  const texto = (op && op.texto) || '';
  const g = window.Vinc ? Vinc.adivinha(texto) : { art: '', lei: '' };
  const leiSel = g.lei || (APP.lei && APP.lei.id);
  const ops = Object.values(APP.leis).sort((a, b) => a.nome.localeCompare(b.nome)).map(l => `<option value="${l.id}"${l.id === leiSel ? ' selected' : ''}>${esc(l.nome)}</option>`).join('');
  Dlg.abre('Vincular a um artigo', `<label class="lin">Lei <select id="lkLei" style="max-width:520px">${ops}</select></label>
    <label class="lin">Artigo <input type="text" id="lkArt" value="${esc(g.art)}" placeholder="ex.: 5, 1.358-A, ADCT 3" style="width:180px"></label>
    ${op.fixo ? `<p class="mini">O trecho selecionado vira o link: “${esc(texto.length > 120 ? texto.slice(0, 117) + '…' : texto)}”.</p>` : `<label class="lin">Texto do link <input type="text" id="lkTxt" value="${esc(texto)}" placeholder="ex.: art. 5º da CF" style="width:320px"></label>`}
    <label class="lin">ou endereço da internet <input type="text" id="lkUrl" placeholder="https://…" style="width:320px"></label>
    <p class="mini">No artigo de destino aparece a marca ↩; passando o mouse nela, você vê este quadro inteiro.</p>
    <p class="mini" id="lkErr" style="color:#b03a2e;display:none"></p>`,
    [{ t: 'Cancelar' }, { t: 'Vincular', pri: true, fn: async () => {
      const err = m => { const p = $('#lkErr'); p.textContent = m; p.style.display = m ? '' : 'none'; return false; };
      const url = $('#lkUrl').value.trim(); const lei = $('#lkLei').value;
      const artIn = $('#lkArt').value.trim();
      let href, txt = op.fixo ? texto : ($('#lkTxt').value.trim());
      if (!op.fixo && txt && !/[\p{L}\p{N}]/u.test(txt)) return err('O texto do link não tem letras nem números (ex.: só uma vírgula). Escreva o texto do link — por exemplo, “art. 1.749” — ou selecione o trecho certo.');
      if (op.fixo && !/[\p{L}\p{N}]/u.test(texto)) return err('O trecho selecionado não tem letras nem números (ex.: só uma vírgula). Feche, selecione o texto que deve virar o link — por exemplo, “art. 1.749” — e tente de novo.');
      if (url) { href = /^https?:\/\//.test(url) ? url : 'https://' + url; txt = txt || url; }
      else {
        if (!APP.leis[lei]) return err('Escolha a lei.');
        let id = '';
        if (artIn) {
          try { id = await APP.resolveArt(lei, artIn); }
          catch (e) { id = APP.normArt(artIn); aviso('Não consegui abrir o texto da lei para conferir o artigo; o link foi feito para o art. ' + id + '.', 'aviso'); }
          if (id === null) return err(`Não existe o art. “${artIn}” em ${APP.leis[lei].nome}. Confira o número (use ponto ou nada para o milhar: 1.749 ou 1749; vírgula não).`);
        }
        // o trecho fala de um artigo e o número indicado é outro (ex.: texto "art. 1.749" e artigo 1794)?
        const fala = g.art ? APP.normArt(g.art) : '';
        const leiFala = g.lei || (APP.lei && APP.lei.id);
        const dlg = $('#dlgCorpo');
        if (id && fala && leiFala === lei && fala !== id && fala.replace(/-/g, '') !== String(id).replace(/-/g, '') && dlg.dataset.ok !== lei + '/' + id) {
          dlg.dataset.ok = lei + '/' + id;
          return err(`O trecho fala em art. ${g.art}, mas o artigo indicado é ${artIn}. Se é isso mesmo, clique em Vincular de novo.`);
        }
        href = `#/lei/${lei}${id ? '/' + encodeURIComponent(id) : ''}`; txt = txt || ((artIn ? 'art. ' + artIn + ' — ' : '') + APP.leis[lei].nome);
      }
      op.aoVincular(href, txt);
    } }]);
  delete $('#dlgCorpo').dataset.ok;
  ['#lkArt', '#lkLei'].forEach(q => $(q).addEventListener('input', () => { delete $('#dlgCorpo').dataset.ok; const p = $('#lkErr'); if (p) p.style.display = 'none'; }));
  setTimeout(() => { const i = $('#lkArt'); if (i && !i.value) i.focus(); }, 50);
};
$('#edLink').addEventListener('click', () => {
  devolveSelecao(); const f = Editor.faixa && Editor.faixa.cloneRange(); const txtSel = f ? f.toString() : '';
  Editor.dialogoLink({ texto: txtSel, fixo: false, aoVincular: (href, txt) => {
    setTimeout(() => {
      Editor.cel.focus(); const s = getSelection(); if (f) { s.removeAllRanges(); s.addRange(f); }
      if (f && !f.collapsed && txt === txtSel) {
        const n = f.commonAncestorContainer; const dentro = (n.nodeType === 1 ? n : n.parentElement).closest('a');
        if (dentro && Editor.cel.contains(dentro)) { dentro.setAttribute('href', href); dentro.classList.add('vinc'); }
        else { document.execCommand('createLink', false, href); Editor.cel.querySelectorAll(`a[href="${CSS.escape(href)}"]`).forEach(a => { if (/^#\/lei\//.test(href)) a.classList.add('vinc'); }); }
      } else document.execCommand('insertHTML', false, `<a class="vinc" href="${esc(href)}">${esc(txt)}</a>&nbsp;`);
      salvaDepois();
    }, 30);
  } });
});
/* link a partir de um trecho selecionado fora da edição (texto da lei, anotação ou julgado) */
function faixaDe(raiz, ini, fim) {
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let x, pos = 0, comecou = false; const r = document.createRange();
  while ((x = w.nextNode())) {
    const L = x.nodeValue.length;
    if (!comecou && ini <= pos + L && (ini < pos + L || !L)) { r.setStart(x, ini - pos); comecou = true; }
    if (comecou && fim <= pos + L) { r.setEnd(x, fim - pos); return r; }
    pos += L;
  }
  return null;
}
function envolveLink(raiz, ini, fim, href) {
  const r = faixaDe(raiz, ini, fim); if (!r) return false;
  const n = r.commonAncestorContainer; const dentro = (n.nodeType === 1 ? n : n.parentElement).closest('a');
  if (dentro && raiz.contains(dentro)) { dentro.setAttribute('href', href); if (/^#\/lei\//.test(href)) dentro.classList.add('vinc'); return true; }
  const a = document.createElement('a'); a.setAttribute('href', href); if (/^#\/lei\//.test(href)) a.className = 'vinc';
  a.appendChild(r.extractContents()); r.insertNode(a);
  a.querySelectorAll('a').forEach(x => x.replaceWith(...x.childNodes));
  return true;
}
Editor.vinculaTrecho = function (cel, ini, fim, href) {
  const row = APP.linhaDe(cel); if (!row) return;
  const k = row.dataset.k, ud = APP.ud;
  if (cel.classList.contains('txt')) {
    const l = APP.lei.linhas.find(x => x.id === k);
    const base = (ud.c[k] && ud.c[k].txt != null) ? ud.c[k].txt : (l ? l.h : cel.innerHTML);
    const d = document.createElement('div'); d.innerHTML = base;
    if (!envolveLink(d, ini, fim, href)) { aviso('Não foi possível vincular este trecho.', 'aviso'); return; }
    const html = Editor.limpaHTML(d, true);
    const orig = l ? Editor.limpaHTML(Object.assign(document.createElement('div'), { innerHTML: l.h }), true) : '';
    ud.c[k] = ud.c[k] || {};
    if (html === orig) delete ud.c[k].txt; else ud.c[k].txt = html;
    if (!Object.keys(ud.c[k]).length) delete ud.c[k];
    cel.innerHTML = html;
    if (window.Canetas) Canetas.pintaLinha(row);
  } else {
    if (!envolveLink(cel, ini, fim, href)) { aviso('Não foi possível vincular este trecho.', 'aviso'); return; }
    const col = cel.dataset.k; ud.c[k] = ud.c[k] || {};
    const h = Editor.limpaHTML(cel); if (h) ud.c[k][col] = h; else delete ud.c[k][col];
  }
  APP.salvaUD(); aviso('Vínculo criado.', 'ok');
};

/* ---------------- recolher: a síntese fica à vista, o resto abre ao clicar ----------------
   Guardado como <details class="rec"><summary>síntese</summary>conteúdo</details>, sempre fechado;
   na edição todos ficam abertos. */
const SINTESE = 'Síntese';
const BLOCO = new Set(['P', 'DIV', 'UL', 'OL', 'TABLE', 'H4', 'BLOCKQUOTE', 'DETAILS', 'HR']);
const elDe = n => n && (n.nodeType === 1 ? n : n.parentElement);
function recDe(n) { const el = elDe(n); const d = el && el.closest('details'); return d && Editor.cel && Editor.cel.contains(d) ? d : null; }
function sintDe(n) { const el = elDe(n); const s = el && el.closest('summary'); return s && Editor.cel && Editor.cel.contains(s) ? s : null; }
Editor.estadoRec = function () {
  const b = $('#edRec'); if (!b) return;
  const s = getSelection(); const dentro = !!(Editor.cel && s.rangeCount && recDe(s.anchorNode) && (s.isCollapsed || sintDe(s.anchorNode)));
  b.classList.toggle('on', dentro); b.textContent = dentro ? '▾ Desfazer' : '▸ Recolher';
  b.title = dentro ? 'Desfazer este recolhido: a síntese volta a ser uma linha comum e o conteúdo fica sempre à vista' : 'Recolher: a 1ª linha (síntese ou número do recurso) fica à vista e o resto abre ao clicar. Selecione a síntese e o conteúdo; ou ponha o cursor na linha da síntese.';
  b.style.display = Editor.textoLei ? 'none' : '';
};
/* blocos da seleção dentro do contêiner mais próximo (célula, bloco de pacote, citação ou corpo de outro recolhido) */
function contDe(cel, n) {
  let c = elDe(n);
  while (c && c !== cel) {
    if (['DIV', 'BLOCKQUOTE', 'DETAILS'].includes(c.tagName) && [...c.children].some(x => BLOCO.has(x.tagName))) return c;
    c = c.parentElement;
  }
  return cel;
}
function unidades(cont, r) {
  const us = []; let run = [];
  const fim = () => { if (run.length) us.push({ run }); run = []; };
  [...cont.childNodes].forEach(n => {
    if (n.nodeType === 8) return;
    if (n.nodeType === 1 && n.tagName === 'SUMMARY') return;
    if (n.nodeType === 1 && BLOCO.has(n.tagName)) { fim(); us.push({ el: n }); return; }
    if (n.nodeType === 1 && n.tagName === 'BR') { run.push(n); fim(); return; }
    if (n.nodeType === 3 && !n.nodeValue.trim() && !run.length) return;
    run.push(n);
  });
  fim();
  return us.filter(u => (u.el ? [u.el] : u.run).some(n => r.intersectsNode(n)));
}
function paraBloco(u) {
  if (u.el) return u.el;
  const p = document.createElement('p'); u.run[0].before(p);
  u.run.forEach((n, i) => { if (n.nodeType === 1 && n.tagName === 'BR' && i === u.run.length - 1) n.remove(); else p.appendChild(n); });
  return p;
}
const linhaCurta = el => el && ['P', 'H4', 'DIV'].includes(el.tagName) && ![...el.children].some(x => BLOCO.has(x.tagName)) && el.textContent.trim().length > 0 && el.textContent.trim().length <= 250 && !el.querySelector('table,img');
function caretEm(el, noFim) { const r = document.createRange(); r.selectNodeContents(el); if (noFim !== undefined) r.collapse(!noFim); const s = getSelection(); s.removeAllRanges(); s.addRange(r); Editor.faixa = r.cloneRange(); }
function desfazRec(d) {
  const s = d.querySelector(':scope > summary');
  const frag = document.createDocumentFragment(); let foco = null;
  if (s && s.textContent.trim() && s.textContent.trim() !== SINTESE) { const p = document.createElement('p'); p.append(...s.childNodes); frag.appendChild(p); foco = p; }
  if (s) s.remove();
  const resto = [...d.childNodes]; frag.append(...resto);
  foco = foco || resto.find(n => n.nodeType === 1) || null;
  d.replaceWith(frag);
  if (foco) caretEm(foco, true);
}
Editor.recolher = function () {
  const cel = Editor.cel; if (!cel) return;
  if (Editor.textoLei) { aviso('Recolher é para as anotações e os julgados; o texto da lei fica sempre à vista.', 'aviso'); return; }
  let r = Editor.faixa && cel.contains(Editor.faixa.startContainer) ? Editor.faixa.cloneRange() : null;
  if (!r) { r = document.createRange(); r.selectNodeContents(cel); r.collapse(false); }
  const d0 = recDe(r.startContainer);
  if (d0 && d0 === recDe(r.endContainer) && (r.collapsed || (sintDe(r.startContainer) && sintDe(r.endContainer)))) { desfazRec(d0); salvaDepois(); Editor.estadoRec(); return; }
  if (sintDe(r.startContainer) || sintDe(r.endContainer)) { aviso('A seleção começa ou termina na síntese de um recolhido; selecione só o conteúdo.', 'aviso'); return; }
  const cont = contDe(cel, r.commonAncestorContainer);
  const us = unidades(cont, r);
  const det = document.createElement('details'); det.className = 'rec'; det.open = true;
  const sum = document.createElement('summary'); det.appendChild(sum);
  let marcaSint = false;
  if (!us.length) {
    // célula vazia ou cursor entre blocos: recolhido novo
    sum.textContent = SINTESE; marcaSint = true;
    const p = document.createElement('p'); p.appendChild(document.createElement('br')); det.appendChild(p);
    let alvo = elDe(r.startContainer); while (alvo && alvo.parentElement !== cont && alvo !== cont) alvo = alvo.parentElement;
    if (alvo && alvo !== cont) alvo.after(det); else cont.appendChild(det);
  } else {
    const els = us.map(paraBloco);
    els[0].before(det);
    if (els.length === 1 && r.collapsed && linhaCurta(els[0])) {
      // cursor numa linha curta: ela vira a síntese e o conteúdo vem abaixo
      sum.append(...els[0].childNodes); els[0].remove();
      const p = document.createElement('p'); p.appendChild(document.createElement('br')); det.appendChild(p);
      caretEm(p, false); salvaDepois(); Editor.estadoRec(); return;
    }
    if (els.length > 1 && linhaCurta(els[0])) { sum.append(...els[0].childNodes); els[0].remove(); els.shift(); }
    else { sum.textContent = SINTESE; marcaSint = true; }
    els.forEach(x => det.appendChild(x));
  }
  if (marcaSint) caretEm(sum); else caretEm(sum, true);
  salvaDepois(); Editor.estadoRec();
};
$('#edRec').addEventListener('click', () => { devolveSelecao(); Editor.recolher(); });
/* na edição: clicar na síntese põe o cursor (não abre nem fecha); Enter na síntese vai para o conteúdo */
document.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('summary');
  if (!s) return;
  if (Editor.cel && Editor.cel.contains(s)) { e.preventDefault(); return; }
  // na leitura: selecionar texto da síntese não abre nem fecha
  const sel = getSelection();
  if (s.closest('#tab .c, #vpop') && sel && !sel.isCollapsed && s.contains(sel.anchorNode) && sel.toString().trim()) e.preventDefault();
});
document.addEventListener('keydown', e => {
  if (!Editor.cel) return;
  const s = getSelection(); if (!s.rangeCount) return;
  const sum = sintDe(s.anchorNode); if (!sum) return;
  if (e.key === 'Enter') {
    e.preventDefault();
    const d = sum.parentElement; let p = [...d.children].find(x => x !== sum);
    if (!p) { p = document.createElement('p'); p.appendChild(document.createElement('br')); d.appendChild(p); }
    d.open = true; caretEm(p, false); salvaDepois();
  } else if ((e.key === 'Backspace' || e.key === 'Delete') && !sum.textContent.length) e.preventDefault();
  else if (e.key === ' ' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); document.execCommand('insertText', false, ' '); }
}, true);
document.addEventListener('keyup', e => { if (e.key === ' ' && Editor.cel && sintDe(getSelection().anchorNode)) e.preventDefault(); }, true);
/* abrir ou fechar todos os recolhidos (da lei ou de uma célula) */
Editor.recolhidos = function (raiz, abrir) {
  const ds = [...(raiz || document).querySelectorAll('#tab .c details, .c details')].filter(d => !Editor.cel || !Editor.cel.contains(d));
  if (abrir === undefined) abrir = ds.some(d => !d.open);
  ds.forEach(d => { d.open = abrir; });
  return { n: ds.length, abrir };
};

/* ---------------- símbolos de alerta (caiu em prova, regra, exceção, súmula…) ----------------
   Guardados como texto dentro de <span class="sb sb-chave"> (a busca acha, a leitura em voz lê,
   o Word e a impressão mostram). Os seus ficam na configuração (entram na cópia de segurança). */
const SIMBOLOS = [
  ['prova', '✎', 'CAIU EM PROVA', '#b03a2e'], ['regra', '✓', 'REGRA', '#2e7d4f'], ['excecao', '✗', 'EXCEÇÃO', '#c8641e'],
  ['atencao', '⚠\uFE0E', 'ATENÇÃO', '#a8730a'], ['importante', '★', 'IMPORTANTE', '#a0336e'], ['julgado', '⚖\uFE0E', 'JULGADO', '#2e6f73'],
  ['vinculante', '⚖\uFE0E', 'JULGADO VINCULANTE', '#5b3a9a'], ['sumula', '◆', 'SÚMULA', '#2f5d8a'], ['sv', '◆', 'SÚMULA VINCULANTE', '#3d2a7a'],
  ['doutrina', '❝', 'DOUTRINA', '#7a5230'], ['divergencia', '⇄', 'DIVERGÊNCIA', '#5f6b7a'], ['prazo', '⏱\uFE0E', 'PRAZO', '#1f6fb2'],
  ['info', 'ℹ\uFE0E', 'INFORMATIVO', '#2b8aa0'], ['superado', '⊘', 'SUPERADO', '#7d7d7d']];
Editor.SIMBOLOS = SIMBOLOS;
const sbHTML = (k, s, t, cor) => k ? `<span class="sb sb-${k}">${esc(s)} ${esc(t)}</span>` : `<span class="sb" style="background-color:${esc(cor)}">${s ? esc(s) + ' ' : ''}${esc(t)}</span>`;
const sbPop = document.createElement('div'); sbPop.id = 'sbPop'; sbPop.className = 'vidro'; sbPop.setAttribute('role', 'menu');
document.body.appendChild(sbPop);
sbPop.addEventListener('pointerdown', e => { if (!e.target.closest('input,select')) e.preventDefault(); });
sbPop.addEventListener('mousedown', e => { if (!e.target.closest('input,select')) e.preventDefault(); });
function montaSbPop() {
  const meus = CFG.simbolos || [];
  sbPop.innerHTML = `<div class="sb-tt">Inserir símbolo no ponto do cursor</div>
    <div class="sb-grade">${SIMBOLOS.map(([k, s, t]) => `<button type="button" data-sb="${k}">${sbHTML(k, s, t)}</button>`).join('')}
    ${meus.map(m => `<span class="sb-meu"><button type="button" data-sbu="${esc(m.id)}">${sbHTML('', m.s, m.t, m.c)}</button><button type="button" class="sb-x" data-sbx="${esc(m.id)}" title="Excluir este símbolo da lista (os já inseridos continuam)">×</button></span>`).join('')}</div>
    <div class="sb-rod"><button type="button" class="bt" data-sbnovo="1">+ Criar o meu símbolo…</button><span class="mini">Para achar todos depois, use a busca da lei (ex.: “caiu em prova”).</span></div>`;
}
let sbFaixa = null;
Editor.abreSimbolos = function (b) {
  if (!Editor.cel) return;
  if (sbPop.classList.contains('on')) { sbPop.classList.remove('on'); return; }
  // guarda o ponto do cursor: a janela de criar símbolo tira o foco da célula
  const s0 = getSelection();
  sbFaixa = s0.rangeCount && Editor.cel.contains(s0.anchorNode) ? s0.getRangeAt(0).cloneRange() : (Editor.faixa ? Editor.faixa.cloneRange() : null);
  montaSbPop(); sbPop.classList.add('on');
  const r = (b || $('#edSb')).getBoundingClientRect(); const w = Math.min(470, window.innerWidth - 16);
  sbPop.style.width = w + 'px';
  sbPop.style.left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)) + 'px';
  sbPop.style.top = (r.bottom + 6) + 'px';
};
const fechaSb = () => sbPop.classList.remove('on');
Editor.insereSimbolo = function (html) {
  if (!Editor.cel) return false;
  Editor.cel.focus({ preventScroll: true });
  const s = getSelection();
  if (sbFaixa && Editor.cel.contains(sbFaixa.startContainer)) { s.removeAllRanges(); s.addRange(sbFaixa); } else devolveSelecao();
  sbFaixa = null; if (!s.rangeCount || !Editor.cel || !Editor.cel.contains(s.anchorNode)) return false;
  const r = s.getRangeAt(0);
  const tmp = document.createElement('div'); tmp.innerHTML = html; const sb = tmp.firstChild; sb.contentEditable = 'false';
  // dentro de um símbolo: põe depois dele
  const dentro = elDe(r.startContainer) && elDe(r.startContainer).closest('.sb');
  if (dentro && Editor.cel.contains(dentro)) { r.setStartAfter(dentro); r.collapse(true); }
  r.deleteContents();
  const esp = document.createTextNode('\u00a0');
  r.insertNode(esp); r.insertNode(sb);
  // espaço antes, se colado no texto anterior
  const ant = sb.previousSibling;
  if (ant && ant.nodeType === 3 && ant.nodeValue && !/[\s\u00a0]$/.test(ant.nodeValue)) ant.nodeValue += ' ';
  const r2 = document.createRange(); r2.setStart(esp, 1); r2.collapse(true); s.removeAllRanges(); s.addRange(r2); Editor.faixa = r2.cloneRange();
  salvaDepois();
  return true;
};
sbPop.addEventListener('click', e => {
  e.stopPropagation(); // a paleta não conclui a edição nem se fecha sozinha ao ser redesenhada
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.sb) { const d = SIMBOLOS.find(x => x[0] === b.dataset.sb); fechaSb(); Editor.insereSimbolo(sbHTML(d[0], d[1], d[2])); return; }
  if (b.dataset.sbu) { const m = (CFG.simbolos || []).find(x => x.id === b.dataset.sbu); fechaSb(); if (m) Editor.insereSimbolo(sbHTML('', m.s, m.t, m.c)); return; }
  if (b.dataset.sbx) { CFG.simbolos = (CFG.simbolos || []).filter(x => x.id !== b.dataset.sbx); salvaCfg(); montaSbPop(); return; }
  if (b.dataset.sbnovo) {
    fechaSb();
    Dlg.abre('Criar um símbolo', `<label class="lin">Texto <input type="text" id="sbT" maxlength="28" placeholder="ex.: PEGADINHA, LEI SECA, STF" style="width:240px"></label>
      <label class="lin">Sinal <input type="text" id="sbS" maxlength="4" placeholder="ex.: ! ✦ ☛ 🔥" style="width:90px"> <span class="mini">opcional</span></label>
      <label class="lin">Cor <input type="color" id="sbC" value="#2f5d8a"></label>
      <p class="mini">Como fica: <span id="sbPrev"></span></p>
      <p class="mini" id="sbErr" style="color:#b03a2e;display:none"></p>`,
      [{ t: 'Cancelar' }, { t: 'Criar e inserir', pri: true, fn: () => {
        const t = $('#sbT').value.trim().toUpperCase(), s = $('#sbS').value.trim(), c = $('#sbC').value;
        if (!t) { const p = $('#sbErr'); p.textContent = 'Escreva o texto do símbolo.'; p.style.display = ''; return false; }
        CFG.simbolos = (CFG.simbolos || []).concat([{ id: 'u' + Date.now().toString(36), s, t, c }]); salvaCfg();
        Editor.insereSimbolo(sbHTML('', s, t, c));
      } }]);
    const prev = () => { $('#sbPrev').innerHTML = sbHTML('', $('#sbS').value.trim(), $('#sbT').value.trim().toUpperCase() || 'TEXTO', $('#sbC').value); };
    ['#sbT', '#sbS', '#sbC'].forEach(q => $(q).addEventListener('input', prev)); prev();
    setTimeout(() => $('#sbT').focus(), 50);
  }
});
$('#edSb').addEventListener('click', e => Editor.abreSimbolos(e.currentTarget));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sbPop.classList.contains('on')) { e.stopImmediatePropagation(); e.preventDefault(); fechaSb(); } }, true);
document.addEventListener('click', e => { if (sbPop.classList.contains('on') && !e.target.closest('#sbPop,#edSb')) fechaSb(); });
window.addEventListener('scroll', () => { if (sbPop.classList.contains('on')) fechaSb(); }, { passive: true });

/* ---------------- tabelas dentro da célula ---------------- */
Editor.celTab = function () {
  const s = getSelection(); if (!s.rangeCount || !Editor.cel) return null;
  let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentElement;
  const td = n && n.closest && n.closest('td,th');
  return td && Editor.cel.contains(td) ? td : null;
};
Editor.estadoTabela = function () { $('#edbar').classList.toggle('em-tabela', !!Editor.celTab()); };
function grade(tab) {
  const linhas = [...tab.rows]; const m = [];
  linhas.forEach((tr, r) => {
    m[r] = m[r] || []; let c = 0;
    [...tr.cells].forEach(td => {
      while (m[r][c]) c++;
      const rs = td.rowSpan || 1, cs = td.colSpan || 1;
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) { m[r + i] = m[r + i] || []; m[r + i][c + j] = { td, r, c, topo: i === 0 && j === 0 }; }
      c += cs;
    });
  });
  const larg = Math.max(...m.map(l => l.length));
  return { m, larg, alt: m.length };
}
function posDe(g, td) { for (let r = 0; r < g.alt; r++) for (let c = 0; c < g.larg; c++) if (g.m[r][c] && g.m[r][c].td === td) return { r, c }; return null; }
function novaCel(tipo) { const d = document.createElement(tipo || 'td'); d.innerHTML = '<br>'; return d; }
const OPS = {
  linAcima: td => insLinha(td, 0), linAbaixo: td => insLinha(td, 1),
  colEsq: td => insCol(td, 0), colDir: td => insCol(td, 1),
  mesclaDir(td) {
    const tab = td.closest('table'), g = grade(tab), p = posDe(g, td); const c2 = p.c + (td.colSpan || 1);
    const viz = g.m[p.r] && g.m[p.r][c2]; if (!viz || !viz.topo || viz.r !== p.r || (viz.td.rowSpan || 1) !== (td.rowSpan || 1)) return 'Não há célula do mesmo tamanho à direita.';
    if (viz.td.textContent.trim()) td.insertAdjacentHTML('beforeend', ' ' + viz.td.innerHTML);
    td.colSpan = (td.colSpan || 1) + (viz.td.colSpan || 1); viz.td.remove();
  },
  mesclaBaixo(td) {
    const tab = td.closest('table'), g = grade(tab), p = posDe(g, td); const r2 = p.r + (td.rowSpan || 1);
    const viz = g.m[r2] && g.m[r2][p.c]; if (!viz || !viz.topo || viz.c !== p.c || (viz.td.colSpan || 1) !== (td.colSpan || 1)) return 'Não há célula do mesmo tamanho embaixo.';
    if (viz.td.textContent.trim()) td.insertAdjacentHTML('beforeend', '<br>' + viz.td.innerHTML);
    td.rowSpan = (td.rowSpan || 1) + (viz.td.rowSpan || 1); viz.td.remove();
  },
  divide(td) {
    const rs = td.rowSpan || 1, cs = td.colSpan || 1; if (rs === 1 && cs === 1) return 'A célula não está mesclada.';
    const tab = td.closest('table'), g = grade(tab), p = posDe(g, td);
    for (let j = 1; j < cs; j++) td.after(novaCel(td.tagName.toLowerCase()));
    td.colSpan = 1; td.rowSpan = 1;
    for (let i = 1; i < rs; i++) {
      const tr = tab.rows[p.r + i]; if (!tr) continue;
      // acha onde inserir: antes da primeira célula que começa depois da coluna p.c
      let ref = null; for (let c = p.c + cs; c < g.larg; c++) { const x = g.m[p.r + i][c]; if (x && x.topo && x.r === p.r + i) { ref = x.td; break; } }
      for (let j = 0; j < cs; j++) { const n = novaCel(); if (ref) tr.insertBefore(n, ref); else tr.appendChild(n); }
    }
  },
  delLin(td) {
    const tab = td.closest('table'), g = grade(tab), p = posDe(g, td); const r = p.r; const tr = tab.rows[r];
    if (tab.rows.length === 1) { tab.remove(); return; }
    for (let c = 0; c < g.larg; c++) {
      const x = g.m[r][c]; if (!x || (c > 0 && g.m[r][c - 1] && g.m[r][c - 1].td === x.td)) continue;
      const rs = x.td.rowSpan || 1;
      if (x.r < r) x.td.rowSpan = rs - 1;
      else if (rs > 1) { const prox = tab.rows[r + 1]; x.td.rowSpan = rs - 1; let ref = null; for (let cc = c + (x.td.colSpan || 1); cc < g.larg; cc++) { const y = g.m[r + 1][cc]; if (y && y.topo && y.r === r + 1) { ref = y.td; break; } } if (ref) prox.insertBefore(x.td, ref); else prox.appendChild(x.td); }
    }
    tr.remove();
  },
  delCol(td) {
    const tab = td.closest('table'), g = grade(tab), p = posDe(g, td); const c = p.c;
    if (g.larg === 1) { tab.remove(); return; }
    const vistos = new Set();
    for (let r = 0; r < g.alt; r++) { const x = g.m[r][c]; if (!x || vistos.has(x.td)) continue; vistos.add(x.td); if ((x.td.colSpan || 1) > 1) x.td.colSpan -= 1; else x.td.remove(); }
  },
  delTab(td) { td.closest('table').remove(); },
};
function insLinha(td, depois) {
  const tab = td.closest('table'), g = grade(tab), p = posDe(g, td);
  const r = depois ? p.r + (td.rowSpan || 1) - 1 : p.r; const alvoR = depois ? r + 1 : r;
  const tr = document.createElement('tr'); const vistos = new Set();
  for (let c = 0; c < g.larg; c++) {
    const x = g.m[r] && g.m[r][c];
    const atravessa = x && (depois ? (x.r <= r && x.r + (x.td.rowSpan || 1) - 1 > r) : (x.r < r));
    if (atravessa) { if (!vistos.has(x.td)) { x.td.rowSpan = (x.td.rowSpan || 1) + 1; vistos.add(x.td); } }
    else tr.appendChild(novaCel());
  }
  const ref = tab.rows[alvoR];
  if (ref) ref.parentNode.insertBefore(tr, ref); else tab.rows[tab.rows.length - 1].parentNode.appendChild(tr);
}
function insCol(td, depois) {
  const tab = td.closest('table'), g = grade(tab), p = posDe(g, td);
  const c = depois ? p.c + (td.colSpan || 1) : p.c; const vistos = new Set();
  for (let r = 0; r < g.alt; r++) {
    const tr = tab.rows[r]; if (!tr) continue;
    const x = g.m[r][c]; const ant = g.m[r][c - 1];
    if (x && ant && x.td === ant.td) { if (!vistos.has(x.td)) { x.td.colSpan = (x.td.colSpan || 1) + 1; vistos.add(x.td); } continue; }
    const n = novaCel(x && x.td.tagName === 'TH' ? 'th' : 'td');
    // primeira célula que começa nesta linha a partir da coluna c
    let ref = null; for (let cc = c; cc < g.larg; cc++) { const y = g.m[r][cc]; if (y && y.topo && y.r === r) { ref = y.td; break; } }
    if (x && x.r < r && !ref) { tr.appendChild(n); continue; }
    if (ref) tr.insertBefore(n, ref); else tr.appendChild(n);
  }
}
/* ---------------- várias células: selecionar, mesclar e dividir (como no Word) ---------------- */
Editor.selT = null; Editor.pick = null; Editor.histT = [];
function modelo(tab) {
  const g = grade(tab); const cels = []; const vistos = new Set();
  for (let r = 0; r < g.alt; r++) for (let c = 0; c < g.larg; c++) {
    const x = g.m[r] && g.m[r][c]; if (!x || vistos.has(x.td)) continue; vistos.add(x.td);
    cels.push({ el: x.td, r: x.r, c: x.c, rs: x.td.rowSpan || 1, cs: x.td.colSpan || 1 });
  }
  return { tab, trs: [...tab.rows], cels, H: g.alt, W: g.larg };
}
function compacta(M) {
  for (let r = M.H - 1; r >= 0; r--) {
    if (M.cels.some(x => x.r === r)) continue;
    M.cels.forEach(x => { if (x.r < r && x.r + x.rs - 1 >= r) x.rs--; else if (x.r > r) x.r--; });
    const tr = M.trs.splice(r, 1)[0]; if (tr) tr.remove(); M.H--;
  }
  for (let c = M.W - 1; c >= 0; c--) {
    if (M.cels.some(x => x.c === c)) continue;
    M.cels.forEach(x => { if (x.c < c && x.c + x.cs - 1 >= c) x.cs--; else if (x.c > c) x.c--; });
    M.W--;
  }
}
function monta(M) {
  while (M.trs.length < M.H) { const tr = document.createElement('tr'); const ref = M.trs[M.trs.length - 1]; if (ref) ref.after(tr); else (M.tab.tBodies[0] || M.tab).appendChild(tr); M.trs.push(tr); }
  M.trs.forEach(tr => [...tr.cells].forEach(td => td.remove()));
  M.cels.sort((a, b) => a.r - b.r || a.c - b.c).forEach(x => {
    if (x.rs > 1) x.el.rowSpan = x.rs; else x.el.removeAttribute('rowspan');
    if (x.cs > 1) x.el.colSpan = x.cs; else x.el.removeAttribute('colspan');
    M.trs[x.r].appendChild(x.el);
  });
  M.trs.slice(M.H).forEach(tr => tr.remove());
}
const temConteudo = el => !!(el.textContent.replace(/\s|\u00a0/g, '') || el.querySelector('table,img,hr'));
function mesclaRet(M, r1, c1, r2, c2) {
  let mudou = true;
  while (mudou) {
    mudou = false;
    M.cels.forEach(x => {
      const er = x.r + x.rs - 1, ec = x.c + x.cs - 1;
      if (!(x.r <= r2 && er >= r1 && x.c <= c2 && ec >= c1)) return;
      if (x.r < r1) { r1 = x.r; mudou = true; } if (x.c < c1) { c1 = x.c; mudou = true; }
      if (er > r2) { r2 = er; mudou = true; } if (ec > c2) { c2 = ec; mudou = true; }
    });
  }
  const dentro = M.cels.filter(x => x.r >= r1 && x.r <= r2 && x.c >= c1 && x.c <= c2).sort((a, b) => a.r - b.r || a.c - b.c);
  if (dentro.length < 2) return 'Selecione duas ou mais células para mesclar.';
  const alvo = dentro[0];
  dentro.slice(1).forEach(x => {
    if (temConteudo(x.el)) { if (temConteudo(alvo.el)) alvo.el.insertAdjacentHTML('beforeend', '<br>' + x.el.innerHTML); else alvo.el.innerHTML = x.el.innerHTML; }
    x.el.remove();
  });
  M.cels = M.cels.filter(x => x === alvo || !dentro.includes(x));
  alvo.rs = r2 - r1 + 1; alvo.cs = c2 - c1 + 1;
  compacta(M);
  return alvo.el;
}
function divideCel(M, x, C, R) {
  C = Math.max(1, Math.min(20, C | 0)); R = Math.max(1, Math.min(50, R | 0));
  if (C > x.cs) {
    const add = C - x.cs, k = x.c + x.cs;
    M.cels.forEach(o => { if (o === x) return; if (o.c >= k) o.c += add; else if (o.c + o.cs - 1 >= k - 1) o.cs += add; });
    x.cs += add; M.W += add;
  }
  if (R > x.rs) {
    const add = R - x.rs, k = x.r + x.rs;
    M.cels.forEach(o => { if (o === x) return; if (o.r >= k) o.r += add; else if (o.r + o.rs - 1 >= k - 1) o.rs += add; });
    x.rs += add; M.H += add;
    for (let i = 0; i < add; i++) { const tr = document.createElement('tr'); M.trs[k - 1 + i].after(tr); M.trs.splice(k + i, 0, tr); }
  }
  const parte = (tot, n) => { const b = Math.floor(tot / n), resto = tot % n; return Array.from({ length: n }, (_, i) => b + (i < resto ? 1 : 0)); };
  const cg = parte(x.cs, Math.min(C, x.cs)), rg = parte(x.rs, Math.min(R, x.rs));
  const tag = x.el.tagName.toLowerCase(); let rr = x.r;
  rg.forEach((h, i) => { let cc = x.c; cg.forEach((w, j) => { if (i === 0 && j === 0) { x.rs = h; x.cs = w; } else M.cels.push({ el: novaCel(tag), r: rr, c: cc, rs: h, cs: w }); cc += w; }); rr += h; });
}
function celsDoRet(S) { const g = grade(S.tab); const out = new Set(); for (let r = S.r1; r <= S.r2; r++) for (let c = S.c1; c <= S.c2; c++) { const x = g.m[r] && g.m[r][c]; if (x) out.add(x.td); } return out; }
function retEntre(a, b) {
  const tab = a.closest('table'); if (!tab || tab !== b.closest('table')) return null;
  const g = grade(tab), pa = posDe(g, a), pb = posDe(g, b); if (!pa || !pb) return null;
  return { tab, r1: Math.min(pa.r, pb.r), c1: Math.min(pa.c, pb.c), r2: Math.max(pa.r + (a.rowSpan || 1) - 1, pb.r + (b.rowSpan || 1) - 1), c2: Math.max(pa.c + (a.colSpan || 1) - 1, pb.c + (b.colSpan || 1) - 1) };
}
function selValida() { const S = Editor.selT; return S && document.body.contains(S.tab) && Editor.cel && Editor.cel.contains(S.tab) ? S : null; }
function marcaSel() {
  document.querySelectorAll('#tab td.tsel, #tab th.tsel').forEach(x => x.classList.remove('tsel'));
  const S = selValida(); if (!S) { Editor.selT = null; return; }
  celsDoRet(S).forEach(td => td.classList.add('tsel'));
}
Editor.limpaSelTab = () => { Editor.selT = null; Editor.pick = null; marcaSel(); };
function cursorEm(el) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); Editor.faixa = r.cloneRange(); }
/* muda a estrutura guardando o estado anterior (Desfazer da tabela) */
function opTab(fn) {
  if (!Editor.cel) return;
  const antes = Editor.cel.innerHTML;
  const r = fn();
  if (typeof r === 'string') { aviso(r, 'aviso'); return; }
  Editor.histT.push(antes); if (Editor.histT.length > 40) Editor.histT.shift();
  Editor.selT = null; marcaSel();
  if (r && r.nodeType === 1 && Editor.cel.contains(r)) cursorEm(r);
  salvaDepois(); Editor.estadoTabela();
}
Editor.opLinhaCol = function (nome, td) {
  td = td || Editor.celTab(); if (!td) { aviso('Ponha o cursor numa célula da tabela.', 'aviso'); return; }
  opTab(() => OPS[nome](td));
};
Editor.mesclar = function () {
  const S = selValida();
  if (!S || celsDoRet(S).size < 2) {
    const td = Editor.celTab(); if (!td) { aviso('Ponha o cursor numa célula da tabela.', 'aviso'); return; }
    Editor.pick = { de: td, acao: 'mesclar' }; aviso('Agora clique (ou toque) na célula até onde vai a mesclagem. Esc cancela.', 'aviso'); return;
  }
  opTab(() => { const M = modelo(S.tab); const r = mesclaRet(M, S.r1, S.c1, S.r2, S.c2); if (typeof r === 'string') return r; monta(M); return r; });
};
Editor.dividir = function () {
  const S = selValida(); const varias = S && celsDoRet(S).size > 1;
  const td = Editor.celTab() || (S ? [...celsDoRet(S)][0] : null);
  if (!td) { aviso('Ponha o cursor numa célula da tabela.', 'aviso'); return; }
  const rs = td.rowSpan || 1, cs = td.colSpan || 1, mesc = rs > 1 || cs > 1;
  Dlg.abre('Dividir a célula', `<label class="lin">Número de colunas <input type="number" id="dvC" min="1" max="20" value="${mesc ? cs : 2}" style="width:70px"></label>
    <label class="lin">Número de linhas <input type="number" id="dvR" min="1" max="50" value="${mesc ? rs : 1}" style="width:70px"></label>
    ${varias ? '<label class="lin"><input type="checkbox" id="dvM" checked> mesclar antes as células selecionadas</label>' : ''}
    ${mesc && !varias ? '<p class="mini">A célula está mesclada: com os números já indicados, ela volta a ser as células de antes.</p>' : ''}`,
    [{ t: 'Cancelar' }, { t: 'Dividir', pri: true, fn: () => {
      const C = +$('#dvC').value || 1, R = +$('#dvR').value || 1; const juntar = varias && $('#dvM') && $('#dvM').checked;
      setTimeout(() => {
        devolveSelecao();
        opTab(() => {
          let M = modelo(td.closest('table')), x;
          if (juntar) { const r = mesclaRet(M, S.r1, S.c1, S.r2, S.c2); if (typeof r === 'string') return r; monta(M); M = modelo(r.closest('table')); x = M.cels.find(c => c.el === r); }
          else x = M.cels.find(c => c.el === td);
          if (!x) return 'Célula não encontrada.';
          if (C === 1 && R === 1 && x.rs === 1 && x.cs === 1) return 'Indique mais de uma coluna ou linha.';
          divideCel(M, x, C, R); compacta(M); monta(M); return x.el;
        });
      }, 30);
    } }]);
};
Editor.desfazTab = function () {
  if (!Editor.cel) return;
  const h = Editor.histT.pop(); if (h == null) { aviso('Não há mudança de tabela para desfazer.', 'aviso'); return; }
  Editor.cel.innerHTML = h; Editor.selT = null; marcaSel(); salvaDepois(); Editor.estadoTabela();
};
$$('#edbar [data-t]').forEach(b => b.addEventListener('click', () => { devolveSelecao(); Editor.opLinhaCol(b.dataset.t); }));
$$('#edbar [data-x]').forEach(b => b.addEventListener('click', () => {
  devolveSelecao(); const x = b.dataset.x;
  if (x === 'mesclar') Editor.mesclar(); else if (x === 'dividir') Editor.dividir(); else if (x === 'desfaz') Editor.desfazTab();
}));
/* arrastar sobre as células, ou clicar na primeira e, com Shift, na última */
let arrasto = null;
document.addEventListener('pointerdown', e => {
  if (!Editor.cel || e.button > 0) return;
  const td = e.target.closest && e.target.closest('td,th');
  if (!td || !Editor.cel.contains(td)) { if (!(e.target.closest && e.target.closest('#edbar,#menu,#dlg'))) { Editor.selT = null; marcaSel(); } return; }
  if (Editor.pick) {
    const p = Editor.pick; Editor.pick = null; const R = retEntre(p.de, td);
    if (R) { e.preventDefault(); Editor.selT = R; marcaSel(); if (p.acao === 'mesclar') Editor.mesclar(); }
    return;
  }
  if (e.shiftKey) { const de = Editor.celTab(); if (de && de !== td && de.closest('table') === td.closest('table')) { e.preventDefault(); Editor.selT = retEntre(de, td); marcaSel(); return; } }
  arrasto = { de: td }; if (Editor.selT) { Editor.selT = null; marcaSel(); }
});
document.addEventListener('pointermove', e => {
  if (!arrasto || !(e.buttons & 1) || e.pointerType === 'touch') return;
  const el = document.elementFromPoint(e.clientX, e.clientY); const td = el && el.closest && el.closest('td,th');
  if (!td || !Editor.cel || !Editor.cel.contains(td) || td.closest('table') !== arrasto.de.closest('table')) return;
  if (td === arrasto.de) { if (Editor.selT) { Editor.selT = null; marcaSel(); } return; }
  const R = retEntre(arrasto.de, td); if (!R) return;
  Editor.selT = R; marcaSel();
});
document.addEventListener('pointerup', () => { if (arrasto && Editor.selT) cursorEm(arrasto.de); arrasto = null; });
document.addEventListener('keydown', e => { if (Editor.pick && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); Editor.pick = null; aviso('Mesclagem cancelada.', 'ok'); } }, true);
/* botão direito numa célula de tabela: menu da tabela (Shift + botão direito abre o do navegador) */
document.addEventListener('contextmenu', e => {
  if (e.shiftKey) return;
  const td = e.target.closest && e.target.closest('#tab .c.ed td, #tab .c.ed th');
  if (!td) return;
  e.preventDefault();
  const cel = td.closest('.c.ed');
  if (Editor.cel !== cel) Editor.edita(cel);
  const S = selValida(); const naSel = S && celsDoRet(S).has(td);
  if (!naSel) { Editor.selT = null; marcaSel(); }
  cursorEm(td);
  const n = naSel ? celsDoRet(S).size : 1;
  const itens = [{ tit: n > 1 ? `Tabela · ${n} células selecionadas` : 'Tabela' },
    { ico: '↥', t: 'Inserir linha acima', fn: () => Editor.opLinhaCol('linAcima', td) }, { ico: '↧', t: 'Inserir linha abaixo', fn: () => Editor.opLinhaCol('linAbaixo', td) },
    { ico: '⇠', t: 'Inserir coluna à esquerda', fn: () => Editor.opLinhaCol('colEsq', td) }, { ico: '⇢', t: 'Inserir coluna à direita', fn: () => Editor.opLinhaCol('colDir', td) }, '-',
    { ico: '⬚', t: n > 1 ? 'Mesclar as células selecionadas' : 'Mesclar células…', fn: () => { if (n > 1) Editor.selT = S; cursorEm(td); Editor.mesclar(); } },
    { ico: '◫', t: 'Dividir a célula…', fn: () => { if (n > 1) Editor.selT = S; cursorEm(td); Editor.dividir(); } }, '-',
    { ico: '⌫', t: 'Excluir a linha', fn: () => Editor.opLinhaCol('delLin', td) }, { ico: '⌫', t: 'Excluir a coluna', fn: () => Editor.opLinhaCol('delCol', td) },
    { ico: '⌫', t: 'Excluir a tabela', fn: () => Editor.opLinhaCol('delTab', td) }, '-',
    { ico: '↶', t: 'Desfazer a última mudança na tabela', off: !Editor.histT.length, fn: () => Editor.desfazTab() }];
  if (n > 1) marcaSel();
  Menu.abre(itens, { getBoundingClientRect: () => ({ left: e.clientX, right: e.clientX, top: e.clientY, bottom: e.clientY, width: 0, height: 0 }) });
});
window.Editor = Editor; window.OPS_TAB = OPS; window.gradeTab = grade;
