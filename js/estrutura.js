/* Leis em Tabelas — estrutura editável
   Títulos da lei (parte, livro, título, capítulo, seção, subseção), rótulos dos artigos e o cabeçalho da lei
   (nome, epígrafe, ementa) podem ser mudados. O texto oficial guardado não muda: as mudanças ficam nos seus
   dados da lei (ud.hd, ud.hn, ud.rt) e no CFG.leiEd, valem por cima dele e continuam depois de atualizar o texto
   ou reimportar um pacote. "Desfazer" devolve o original. */
const Estr = window.Estr = (() => {
  const E = {};
  const NIVEIS = [[1, 'Parte'], [2, 'Livro'], [3, 'Título'], [4, 'Capítulo'], [5, 'Seção'], [6, 'Subseção']];
  E.NIVEIS = NIVEIS;
  const tabela = () => !!(APP.lei && (APP.lei.rotulo || APP.ehTabelaPropria()));
  const nomeNivel = n => tabela() ? 'nível ' + n : ((NIVEIS.find(x => x[0] === n) || ['', 'nível ' + n])[1]).toLowerCase();
  const base = l => l.n + '|' + semAcento(l.x || '').replace(/\s+/g, ' ').trim();

  /* chave de cada título no texto original: nível, texto e quantas vezes ele já apareceu antes ("CAPÍTULO I" se repete) */
  E.chaves = linhas => { const occ = {}; return linhas.map(l => { if (l.t !== 'h') return null; const b = base(l); occ[b] = (occ[b] || 0) + 1; return b + '|' + occ[b]; }); };
  E.temMudanca = ud => !!(ud && (Object.keys(ud.hd || {}).length || (ud.hn || []).length || Object.keys(ud.rt || {}).length));
  E.nMudancas = ud => !ud ? 0 : Object.keys(ud.hd || {}).length + (ud.hn || []).length + Object.keys(ud.rt || {}).length;

  /* linhas da lei com as suas mudanças: títulos editados, excluídos e incluídos; rótulos corrigidos */
  E.aplica = function (orig, ud) {
    if (!E.temMudanca(ud)) return orig;
    const hd = ud.hd || {}, rt = ud.rt || {};
    const ks = E.chaves(orig);
    const ancora = {};
    (ud.hn || []).forEach(x => { const k = x.antes ? 'a:' + x.antes : x.antesH ? 'hA:' + x.antesH : x.depoisH ? 'hD:' + x.depoisH : null; if (k) (ancora[k] = ancora[k] || []).push(x); });
    const out = [], postos = new Set();
    const poeNovos = k => (ancora[k] || []).forEach(x => {
      if (postos.has(x.id)) return; postos.add(x.id);
      const hk = 'u:' + x.id;
      poeNovos('hA:' + hk); out.push({ t: 'h', n: x.n, x: x.x, hk, nova: true }); poeNovos('hD:' + hk);
    });
    orig.forEach((l, i) => {
      if (l.t === 'h') {
        const k = ks[i], e = hd[k];
        poeNovos('hA:' + k);
        if (!(e && e.del)) {
          const o = Object.assign({}, l, { hk: k });
          if (e && e.x != null && e.x !== l.x) { o.x = e.x; o.xo = l.x; }
          if (e && e.n && e.n !== l.n) { o.n = e.n; o.no = l.n; }
          out.push(o);
        }
        poeNovos('hD:' + k);
      } else {
        poeNovos('a:' + l.id);
        const r = rt[l.id];
        if (!r) { out.push(l); return; }
        const o = Object.assign({}, l);
        if (r.r != null && r.r !== l.r) { o.r = r.r; o.rOrig = l.r; o.rEd = 1; }
        if (r.rb != null && r.rb !== (l.rb || '')) { if (r.rb) o.rb = r.rb; else delete o.rb; o.rEd = 1; }
        out.push(o);
      }
    });
    return out;
  };

  /* chave do título na posição i da tabela desenhada */
  E.chave = i => { const l = APP.lei.linhas[i]; return l.hk || E.chaves(APP.lei.linhas)[i]; };
  const ud = () => { const u = APP.ud; u.hd = u.hd || {}; u.hn = u.hn || []; u.rt = u.rt || {}; return u; };
  const grava = (msg) => { APP.salvaUD(); APP.redesenhaMantendo(); if (msg) aviso(msg, 'ok'); };
  const editavel = () => APP.lei && !APP.lei.virtual;

  /* ---------- menu de um título ---------- */
  E.menu = function (i, ancoraEl) {
    if (!editavel()) return;
    const l = APP.lei.linhas[i]; if (!l || l.t !== 'h') return;
    const mudou = l.nova || l.xo != null || l.no;
    const n = E.nMudancas(APP.ud);
    const itens = [{ tit: l.x }];
    itens.push({ ico: '✎', t: 'Editar este título (texto e nível)…', fn: () => E.edita(i) });
    itens.push({ ico: '＋', t: 'Inserir título acima…', fn: () => E.insere({ antesH: E.chave(i) }, l.n) });
    itens.push({ ico: '＋', t: 'Inserir título abaixo (dentro deste)…', fn: () => E.insere({ depoisH: E.chave(i) }, Math.min(6, l.n + 1)) });
    const row = document.getElementById('h-' + i);
    if (row) {
      itens.push('-');
      itens.push({ ico: '✎', t: 'Inserir linha de anotação abaixo deste título', fn: () => APP.insereLinha(row, 'depois') });
      itens.push({ ico: '🗺', t: 'Inserir mapa mental abaixo deste título', fn: () => Mapas.cria(row, 'depois') });
    }
    itens.push('-');
    if (mudou && !l.nova) itens.push({ ico: '↺', t: 'Voltar ao título original', fn: () => { const u = ud(); delete u.hd[E.chave(i)]; grava('Título original de volta.'); } });
    itens.push({ ico: '✕', t: l.nova ? 'Excluir este título (incluído por você)' : 'Excluir este título (os artigos ficam no título de cima)', fn: () => E.exclui(i) });
    if (n) itens.push({ ico: '↺', t: `Desfazer todas as mudanças na estrutura desta ${tabela() ? 'tabela' : 'lei'} (${n})`, fn: () => E.desfazTudo() });
    Menu.abre(itens, ancoraEl);
  };

  const campos = (n, x) => `<label class="lin">Nível <select id="hdN">${NIVEIS.map(([v, t]) => `<option value="${v}"${v === n ? ' selected' : ''}>${tabela() ? 'Nível ' + v + (v === 1 ? ' (o mais alto)' : '') : t + ' (nível ' + v + ')'}</option>`).join('')}</select></label>
    <label class="lin" style="align-items:flex-start">Texto <textarea id="hdX" rows="3" style="flex:1">${esc(x || '')}</textarea></label>`;
  const lerCampos = () => { const x = $('#hdX').value.replace(/\s+/g, ' ').trim(); const n = +$('#hdN').value; return { x, n }; };
  const erro = t => { let p = $('#hdErr'); if (!p) { $('#dlgCorpo').insertAdjacentHTML('beforeend', '<p class="mini" id="hdErr" style="color:#b03a2e"></p>'); p = $('#hdErr'); } p.textContent = t; return false; };
  const foco = () => setTimeout(() => { const t = $('#hdX'); if (t) { t.focus(); t.select(); } }, 50);

  E.edita = function (i) {
    if (!editavel()) return;
    const l = APP.lei.linhas[i]; if (!l || l.t !== 'h') return;
    const ox = l.xo != null ? l.xo : l.x, on = l.no || l.n;
    Dlg.abre('Editar título', `${campos(l.n, l.x)}
      ${!l.nova && (l.xo != null || l.no) ? `<p class="mini">Original: “${esc(ox)}” (${nomeNivel(on)}).</p>` : ''}
      <p class="mini">A mudança vale só neste aparelho (e na sua cópia de segurança), por cima do ${tabela() ? 'texto da tabela' : 'texto oficial'}, e continua depois de ${tabela() ? 'reimportar o pacote' : 'atualizar a lei'}. O nível define onde o título fica na aba Estrutura do sumário.</p>`,
      [{ t: 'Cancelar' }, { t: 'Salvar', pri: true, fn: () => {
        const v = lerCampos(); if (!v.x) return erro('Escreva o texto do título.');
        const u = ud();
        if (l.nova) { const x = u.hn.find(y => 'u:' + y.id === l.hk); if (x) Object.assign(x, v); }
        else {
          const k = E.chave(i), e = Object.assign({}, u.hd[k] || {});
          if (v.x !== ox) e.x = v.x; else delete e.x;
          if (v.n !== on) e.n = v.n; else delete e.n;
          if (Object.keys(e).length) u.hd[k] = e; else delete u.hd[k];
        }
        grava('Título salvo.');
      } }]);
    foco();
  };

  /* onde: { antes: idDaLinha } | { antesH: chave } | { depoisH: chave } */
  E.insere = function (onde, nivel) {
    if (!editavel()) return;
    Dlg.abre('Inserir título', `${campos(nivel || 4, '')}
      <p class="mini">Ex.: “CAPÍTULO I-A — DOS CONTRATOS DIGITAIS”. O título entra só na sua estrutura (tabela e aba Estrutura do sumário); pode editar ou excluir depois pelo ⋮ do título.</p>`,
      [{ t: 'Cancelar' }, { t: 'Inserir', pri: true, fn: () => {
        const v = lerCampos(); if (!v.x) return erro('Escreva o texto do título.');
        ud().hn.push(Object.assign({ id: APP.novoId() }, onde, v));
        grava('Título inserido.');
      } }]);
    foco();
  };

  E.exclui = function (i) {
    const l = APP.lei.linhas[i]; if (!l || l.t !== 'h') return;
    const u = ud();
    if (l.nova) {
      const x = u.hn.find(y => 'u:' + y.id === l.hk); if (!x) return;
      const anc = { antes: x.antes, antesH: x.antesH, depoisH: x.depoisH };
      u.hn = u.hn.filter(y => y !== x);
      u.hn.forEach(y => { if (y.antesH === l.hk || y.depoisH === l.hk) { delete y.antes; delete y.antesH; delete y.depoisH; Object.keys(anc).forEach(a => { if (anc[a]) y[a] = anc[a]; }); } });
    } else {
      if (!confirm(`Excluir o título “${l.x}”? Os artigos dele passam a ficar no título de cima. Dá para desfazer pelo ⋮ de qualquer título (“Desfazer todas as mudanças”).`)) return;
      const k = E.chave(i); u.hd[k] = Object.assign({}, u.hd[k] || {}, { del: 1 });
    }
    grava('Título excluído.');
  };

  E.desfazTudo = function () {
    const n = E.nMudancas(APP.ud); if (!n) return;
    if (!confirm(`Desfazer as ${n} mudança(s) na estrutura desta ${tabela() ? 'tabela' : 'lei'} (títulos editados, incluídos ou excluídos e rótulos corrigidos)?`)) return;
    const u = ud(); u.hd = {}; u.hn = []; u.rt = {};
    grava('Estrutura original de volta.');
  };

  /* ---------- rótulo do artigo (lei oficial: por cima do texto; tabela própria: APP.mudaRotulo) ---------- */
  E.rotulo = function (k) {
    if (!editavel()) return;
    const l = APP.lei.linhas.find(x => x.id === k); if (!l) return;
    const r0 = l.rOrig != null ? l.rOrig : l.r, rb0 = ((APP.lei._orig || APP.lei.linhas).find(x => x.id === k) || {}).rb || '';
    Dlg.abre('Corrigir o rótulo', `<label class="lin">Rótulo <input type="text" id="rtR" value="${esc(l.r || '')}" style="flex:1" placeholder="ex.: Art. 5º"></label>
      <label class="lin">Subtítulo <input type="text" id="rtB" value="${esc(l.rb || '')}" style="flex:1" placeholder="(opcional) ex.: Homicídio simples"></label>
      <p class="mini">Aparece na primeira coluna e no sumário. Original: “${esc(r0 || '')}”${rb0 ? ' · ' + esc(rb0) : ''}. Vale por cima do texto oficial e continua depois de atualizar a lei.</p>`,
      [{ t: 'Cancelar' }, { t: 'Salvar', pri: true, fn: () => {
        const r = $('#rtR').value.replace(/\s+/g, ' ').trim(), rb = $('#rtB').value.replace(/\s+/g, ' ').trim();
        if (!r) { const p = $('#dlgCorpo .mini'); p.textContent = 'Escreva o rótulo.'; p.style.color = '#b03a2e'; return false; }
        const u = ud(), o = {};
        if (r !== r0) o.r = r; if (rb !== rb0) o.rb = rb;
        if (Object.keys(o).length) u.rt[k] = o; else delete u.rt[k];
        grava('Rótulo salvo.');
      } }]);
    setTimeout(() => { const t = $('#rtR'); if (t) { t.focus(); t.select(); } }, 50);
  };
  E.rotuloOriginal = function (k) { const u = ud(); delete u.rt[k]; grava('Rótulo original de volta.'); };

  /* ---------- cabeçalho da lei: nome, epígrafe e ementa ---------- */
  E.cab = function (id) {
    const meta = APP.leis[id] || {}; const lei = APP.lei && APP.lei.id === id ? APP.lei : {};
    const ed = (CFG.leiEd || {})[id] || {};
    return { nome: meta.nome || id, epi: ed.epi != null ? ed.epi : (lei.epi || ''), ementa: ed.ementa != null ? ed.ementa : (lei.ementa || ''), ed };
  };
  E.editaCab = function () {
    if (!editavel()) return;
    const id = APP.lei.id, meta = APP.leis[id], c = E.cab(id);
    const nome0 = meta.nomeOrig || meta.nome, epi0 = APP.lei.epi || '', em0 = APP.lei.ementa || '';
    Dlg.abre(tabela() ? 'Nome e descrição da tabela' : 'Nome, epígrafe e ementa da lei', `<label class="lin">Nome <input type="text" id="lcN" value="${esc(c.nome)}" style="flex:1"></label>
      <label class="lin" style="align-items:flex-start">${tabela() ? 'Subtítulo' : 'Epígrafe'} <textarea id="lcE" rows="2" style="flex:1">${esc(c.epi)}</textarea></label>
      <label class="lin" style="align-items:flex-start">${tabela() ? 'Descrição' : 'Ementa'} <textarea id="lcM" rows="4" style="flex:1">${esc(c.ementa)}</textarea></label>
      <p class="mini">O nome aparece nas listas, no menu Disciplinas, na busca e no título da página. Original: “${esc(nome0)}”.</p>`,
      [{ t: 'Cancelar' }, { t: '↺ Voltar ao original', fn: () => { if (CFG.leiEd) delete CFG.leiEd[id]; salvaCfg(); APP.montaLeis(); APP.redesenhaMantendo(); aviso('Nome e ementa originais de volta.', 'ok'); } },
        { t: 'Salvar', pri: true, fn: () => {
          const nome = $('#lcN').value.replace(/\s+/g, ' ').trim(), epi = $('#lcE').value.replace(/\s+/g, ' ').trim(), ementa = $('#lcM').value.replace(/\s+/g, ' ').trim();
          const o = {}; if (nome && nome !== nome0) o.nome = nome; if (epi !== epi0) o.epi = epi; if (ementa !== em0) o.ementa = ementa;
          CFG.leiEd = CFG.leiEd || {}; if (Object.keys(o).length) CFG.leiEd[id] = o; else delete CFG.leiEd[id];
          salvaCfg(); APP.montaLeis(); APP.redesenhaMantendo(); aviso('Salvo.', 'ok');
        } }]);
    setTimeout(() => { const t = $('#lcN'); if (t) t.focus(); }, 50);
  };

  /* ---------- ligações: ⋮ e dois cliques no título da tabela; ✎ no título da aba Estrutura ---------- */
  document.addEventListener('click', e => {
    const t = e.target; if (!t.closest) return;
    const b = t.closest('#tab .ln.h .bMnH');
    if (b) { e.stopPropagation(); E.menu(+b.closest('.ln.h').dataset.k.slice(2), b); return; }
    const s = t.closest('#sumLista .sEd');
    if (s) { e.preventDefault(); e.stopPropagation(); E.menu(+s.dataset.h, s); return; }
    const d = t.closest('#sumLista .est-desfaz');
    if (d) { e.preventDefault(); E.desfazTudo(); }
  }, true);
  document.addEventListener('dblclick', e => {
    const h = e.target.closest && e.target.closest('#tab .ln.h');
    if (h && editavel() && !e.target.closest('.bMnH')) { e.preventDefault(); E.edita(+h.dataset.k.slice(2)); }
  });
  return E;
})();
