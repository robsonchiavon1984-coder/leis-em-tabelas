/* =====================================================================
   Leis em Tabelas — edição das células (como no Word) e tabelas dentro
   das células (como no Excel: linhas, colunas, mesclar e dividir).
   ===================================================================== */
'use strict';
const Editor = { cel: null, orig: '', textoLei: false, faixa: null };
const PERMITE = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SUP', 'SUB', 'UL', 'OL', 'LI', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'A', 'SPAN', 'FONT', 'DIV', 'H4', 'BLOCKQUOTE', 'MARK', 'SMALL', 'HR']);
const ESTILOS_OK = ['color', 'background-color', 'text-align', 'font-weight', 'font-style', 'text-decoration', 'font-size'];

Editor.limpaHTML = function (el, textoLei) {
  const c = el.cloneNode(true);
  c.querySelectorAll('mark.bs').forEach(m => m.replaceWith(...m.childNodes));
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
      } else if (['class', 'colspan', 'rowspan', 'color', 'data-pk', 'data-src', 'data-pkg'].includes(n)) {
        if (n === 'class' && !/^(r|nt|pk|pk-h|hl m[1-4]|hl f[1-3]|hl u1|vinc)$/.test(a.value)) t.removeAttribute('class');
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
  Editor.cel = cel; Editor.textoLei = !!textoLei;
  if (textoLei) { $$('mark.hl', cel).forEach(m => m.replaceWith(...m.childNodes)); cel.normalize(); }
  Editor.orig = cel.innerHTML;
  cel.contentEditable = 'true';
  cel.spellcheck = true;
  $('#edbar').classList.add('on');
  cel.focus({ preventScroll: true });
  const s = getSelection();
  if (!cel.contains(s.anchorNode)) { const r = document.createRange(); r.selectNodeContents(cel); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
  try { document.execCommand('styleWithCSS', false, false); document.execCommand('defaultParagraphSeparator', false, 'p'); } catch (e) { }
  Editor.estadoTabela();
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
  const row = APP.linhaDe(cel);
  Editor.cel = null;
  $('#edbar').classList.remove('on', 'em-tabela');
  if (Editor.textoLei && row && window.Canetas) Canetas.pintaLinha(row);
  Editor.textoLei = false;
  // marca no sumário que o artigo tem anotação
  if (row && APP.ud) {
    const a = $(`#sumLista a[data-id="${CSS.escape(row.dataset.k)}"]`);
    if (a) { const tem = APP.ud.c[row.dataset.k] && Object.values(APP.ud.c[row.dataset.k]).some(v => v); const p = $('.an', a); if (tem && !p) a.insertAdjacentHTML('beforeend', '<span class="an" title="tem anotação"></span>'); if (!tem && p) p.remove(); }
  }
};
document.addEventListener('input', e => { if (Editor.cel && Editor.cel.contains(e.target)) salvaDepois(); });
document.addEventListener('dblclick', e => {
  const cel = e.target.closest && e.target.closest('#tab .ln:not(.cab) .c.ed');
  if (cel && !cel.isContentEditable) { e.preventDefault(); Editor.edita(cel); }
});
document.addEventListener('click', e => {
  if (!e.target.closest) return;
  const cel = e.target.closest('#tab .ln:not(.cab) .c.ed');
  if (cel && document.body.classList.contains('anotando') && !cel.isContentEditable) { Editor.edita(cel); return; }
  if (Editor.cel && !Editor.cel.contains(e.target) && !e.target.closest('#edbar,#menu,#dlg,#selpop')) Editor.conclui();
  const a = e.target.closest('#tab .c.ed[contenteditable=true] a');
  if (a && (e.ctrlKey || e.metaKey)) { location.hash = a.getAttribute('href'); }
});
document.addEventListener('keydown', e => {
  if (!Editor.cel) return;
  if (e.key === 'Escape') { e.preventDefault(); Editor.conclui(); return; }
  if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); Editor.salva(); aviso('Salvo.', 'ok'); }
});
document.addEventListener('selectionchange', () => { if (Editor.cel) { const s = getSelection(); if (s.rangeCount && Editor.cel.contains(s.anchorNode)) Editor.faixa = s.getRangeAt(0).cloneRange(); Editor.estadoTabela(); } });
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
$('#edLink').addEventListener('click', () => {
  devolveSelecao(); const f = Editor.faixa && Editor.faixa.cloneRange(); const txtSel = f ? f.toString() : '';
  const ops = Object.values(APP.leis).sort((a, b) => a.nome.localeCompare(b.nome)).map(l => `<option value="${l.id}"${l.id === APP.lei.id ? ' selected' : ''}>${esc(l.nome)}</option>`).join('');
  Dlg.abre('Vincular a um artigo', `<label class="lin">Lei <select id="lkLei" style="max-width:520px">${ops}</select></label>
    <label class="lin">Artigo <input type="text" id="lkArt" placeholder="ex.: 5, 1.358-A, ADCT 3" style="width:180px"></label>
    <label class="lin">Texto do link <input type="text" id="lkTxt" value="${esc(txtSel)}" placeholder="ex.: art. 5º da CF" style="width:320px"></label>
    <label class="lin">ou endereço da internet <input type="text" id="lkUrl" placeholder="https://…" style="width:320px"></label>`,
    [{ t: 'Cancelar' }, { t: 'Vincular', pri: true, fn: () => {
      const url = $('#lkUrl').value.trim(); const lei = $('#lkLei').value; const art = $('#lkArt').value.trim().replace(/^art\.?\s*/i, '').replace(/\s+/g, '').replace(/º|°/g, '');
      let href, txt = $('#lkTxt').value.trim();
      if (url) { href = /^https?:\/\//.test(url) ? url : 'https://' + url; txt = txt || url; }
      else { href = `#/lei/${lei}${art ? '/' + encodeURIComponent(art.replace(/\./g, '').toUpperCase().replace(/^ADCT/, 'ADCT-').replace('--', '-')) : ''}`; txt = txt || ((art ? 'art. ' + art + ' — ' : '') + APP.leis[lei].nome); }
      setTimeout(() => { Editor.cel.focus(); const s = getSelection(); if (f) { s.removeAllRanges(); s.addRange(f); } document.execCommand('insertHTML', false, `<a class="vinc" href="${esc(href)}">${esc(txt)}</a>&nbsp;`); salvaDepois(); }, 30);
    } }]);
});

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
$$('#edbar [data-t]').forEach(b => b.addEventListener('click', () => {
  devolveSelecao(); const td = Editor.celTab(); if (!td) { aviso('Ponha o cursor numa célula da tabela.', 'aviso'); return; }
  const r = OPS[b.dataset.t](td);
  if (typeof r === 'string') aviso(r, 'aviso');
  salvaDepois(); Editor.estadoTabela();
}));
window.Editor = Editor; window.OPS_TAB = OPS; window.gradeTab = grade;
