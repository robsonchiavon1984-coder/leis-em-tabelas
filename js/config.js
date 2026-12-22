/* =====================================================================
   Leis em Tabelas — configurações, disciplinas, colunas, pacotes,
   cópia de segurança e atualização do texto das leis.
   ===================================================================== */
'use strict';
const PORTAL = 'https://portaldalegislacao.presidencia.gov.br';
const SITE = 'https://robsonchiavon1984-coder.github.io/leis-em-tabelas/';

/* ======================= atualização ======================= */
const Atualiza = {};
/* converte o texto; se a norma inteira estiver riscada (revogada), mantém o texto e avisa */
Atualiza.converte = function (html, id, op) {
  const o = Object.assign({ adct: id === 'cf' }, op || {});
  let linhas = Parser.parse(html, o); let aviso = '';
  if (!linhas.some(l => l.t === 'a')) { const l2 = Parser.parse(html, Object.assign({}, o, { manterDel: true })); if (l2.some(l => l.t === 'a')) { linhas = l2; aviso = 'No site oficial, todo o texto desta norma aparece riscado, o que costuma indicar revogação. Conferir a vigência antes de estudar.'; } }
  return { linhas, aviso };
};
const semNotas = h => Parser.textoDe(String(h || '').replace(/<span class="nt">[\s\S]*?<\/span>/g, '')).replace(/\s+/g, ' ').trim();
Atualiza.comparaEMarca = async function (id, antigo, novo, fonte) {
  const ud = (APP.lei && APP.lei.id === id && APP.ud) ? APP.ud : await APP.udDe(id);
  const A = {}; antigo.linhas.forEach(l => { if (l.t !== 'h') A[l.id] = l; });
  const N = {}; novo.linhas.forEach(l => { if (l.t !== 'h') N[l.id] = l; });
  const alt = [], rem = [], nov = [];
  /* versão que só corrige a conversão do texto (o texto oficial é o mesmo): não marca "texto alterado" */
  const corr = !!novo.corrige && novo.corrige !== antigo.corrige;
  /* artigo que tinha duas versões ("12" riscado e "12~2" vigente) e passou a ter uma só ("12"): o que estava em "12~2" passa para "12"
     (blocos de pacote que "12" já tem não se repetem; os grifos valem para o texto vigente) */
  let migrou = false;
  Object.keys(A).forEach(k => {
    const m = /^(.+)~2$/.exec(k); if (!m || N[k] || !N[m[1]] || !A[m[1]] || /~/.test(m[1])) return;
    const b = m[1];
    if (ud.c[k]) {
      const d = ud.c[b] = ud.c[b] || {};
      Object.keys(ud.c[k]).forEach(col => {
        const v = ud.c[k][col]; if (!v) return;
        if (!d[col]) { d[col] = v; return; }
        const t = document.createElement('template'); t.innerHTML = v;
        const ja = document.createElement('template'); ja.innerHTML = d[col];
        t.content.querySelectorAll('.pk[data-pk]').forEach(p => { if (ja.content.querySelector(`.pk[data-pk="${CSS.escape(p.dataset.pk)}"]`)) p.remove(); });
        const resto = t.innerHTML; if (resto.replace(/<[^>]+>|\s|&nbsp;/g, '')) d[col] += resto;
      });
      delete ud.c[k];
    }
    if (ud.sp && ud.sp[k]) { if (!ud.sp[b]) ud.sp[b] = ud.sp[k]; delete ud.sp[k]; }
    ['est', 'st', 'stPk', 'alt'].forEach(t => { if (ud[t] && ud[t][k] !== undefined) { if (ud[t][b] === undefined) ud[t][b] = ud[t][k]; delete ud[t][k]; } });
    if (ud.hl && ud.hl[k]) { ud.hl[b] = ud.hl[k]; delete ud.hl[k]; }
    const une = (x, y) => { const v = (x || []).slice(); (y || []).forEach(t => { if (!v.some(z => semAcento(z) === semAcento(t))) v.push(t); }); return v; };
    if (ud.tg && ud.tg[k]) { ud.tg[b] = une(ud.tg[b], ud.tg[k]); delete ud.tg[k]; }
    Object.values(ud.tgPk || {}).forEach(o => { if (o[k]) { o[b] = une(o[b], o[k]); delete o[k]; } });
    (ud.ins || []).forEach(x => { if (x.antes === k) x.antes = b; if (x.depois === k) x.depois = b; if (x.px === k) x.px = b; });
    migrou = true;
  });
  Object.keys(N).forEach(k => { if (!A[k]) nov.push(k); else if (semNotas(A[k].h) !== semNotas(N[k].h)) { alt.push(k); if (!corr) ud.alt[k] = hoje(); } });
  Object.keys(A).forEach(k => {
    if (N[k]) return; rem.push(k);
    const tem = ud.c[k] && Object.values(ud.c[k]).some(v => v);
    if (tem) ud.orf[k] = { r: A[k].r, h: A[k].h, em: hoje() };
  });
  if (alt.length || rem.length || migrou) { ud.t = Date.now(); await DB.put('ud', id, ud); }
  return { alt, rem, nov, fonte, corr };
};
Atualiza.verifica = async function (manual) {
  const vAntes = APP.cat && APP.cat.versao;
  let cat;
  try { cat = await APP.carregaCatalogo(true); } catch (e) { if (manual) aviso('Sem conexão para verificar atualizações agora.', 'erro'); return; }
  const locais = await DB.tudo('leis');
  const mudaram = Object.entries(locais).filter(([id, v]) => APP.leis[id] && !APP.leis[id].custom && !v.local && v.h !== APP.leis[id].h).map(([id]) => id);
  const rel = [];
  for (const id of mudaram) {
    try {
      const r = await fetch('dados/leis/' + id + '.json?v=' + APP.leis[id].h, { cache: 'no-store' });
      if (!r.ok) continue;
      const doc = await r.json();
      const res = await Atualiza.comparaEMarca(id, locais[id].doc, doc, 'site');
      await DB.put('leis', id, { h: APP.leis[id].h, doc });
      rel.push([id, res]);
    } catch (e) { }
  }
  if (APP.lei && mudaram.includes(APP.lei.id)) { const doc = (await DB.get('leis', APP.lei.id)).doc; APP.lei = Object.assign({}, doc, { id: APP.lei.id }); APP.ud = await APP.udDe(APP.lei.id); APP.redesenhaMantendo(); }
  else if (!APP.lei && manual) APP.paginaAtual();
  if (manual) {
    const linhas = rel.map(([id, r]) => `<li><a href="#/lei/${id}">${esc(APP.leis[id].nome)}</a>: ${r.corr ? `conversão do texto corrigida (${r.alt.length} artigo(s) completado(s), ${r.nov.length} separado(s) de outro, ${r.rem.length} renomeado(s) ou removido(s))` : `${r.alt.length} artigo(s) com texto alterado, ${r.nov.length} novo(s), ${r.rem.length} removido(s)`}</li>`).join('');
    Dlg.abre('Atualização das leis', `<p>Texto oficial publicado no site: <b>${dataBR(cat.versao)}</b>${vAntes && vAntes !== cat.versao ? ` (antes: ${dataBR(vAntes)})` : ''}.</p>
      ${rel.length ? `<p>Leis que você já tinha aberto e mudaram:</p><ul>${linhas}</ul><p class="mini">Os artigos alterados ficam marcados com “texto alterado” e as anotações de artigos que deixaram de existir aparecem no fim da tabela.</p>` : '<p>Nenhuma das leis que você já abriu mudou desde a última vez.</p>'}
      <section><h4>Buscar agora no Portal da Legislação</h4><p>O site é atualizado quando eu recolho o texto de novo. Para trazer na hora o texto do Portal para este aparelho, use “Atualizar pelo Portal” (precisa do favorito “Atualizar Leis em Tabelas”).</p></section>`,
      [{ t: 'Fechar' }, { t: '⟳ Atualizar pelo Portal', pri: true, fn: () => { setTimeout(() => Atualiza.portal(null), 50); } }]);
  } else if (rel.length) aviso(`Texto oficial atualizado em ${rel.length} lei(s) que você já abriu.`, 'ok', 6000);
};
/* --- atualização direta pelo Portal, com o favorito (bookmarklet) --- */
Atualiza.codigoMarcador = function () {
  const f = function () {
    var APPURL = '__SITE__', ORIG = '__ORIG__';
    var alvo = window.opener && !window.opener.closed ? window.opener : null;
    if (!alvo) alvo = window.open(APPURL + '#/receber', 'leis-em-tabelas');
    var st = document.getElementById('lt-st');
    if (!st) { st = document.createElement('div'); st.id = 'lt-st'; st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:360px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; document.body.appendChild(st); }
    var fala = function (t) { st.textContent = 'Leis em Tabelas: ' + t; };
    fala('aguardando a lista de leis…');
    var envia = function (m) { try { alvo.postMessage(m, ORIG); } catch (e) { } };
    var comecou = false;
    var iv = setInterval(function () { envia({ lt: 'pronto' }); }, 600);
    setTimeout(function () { clearInterval(iv); if (!comecou) fala('o site não respondeu. Abra o Leis em Tabelas e use “Atualizar pelo Portal”.'); }, 30000);
    window.addEventListener('message', async function (e) {
      if (e.origin !== ORIG || !e.data || e.data.lt !== 'lista' || comecou) return;
      comecou = true; clearInterval(iv); alvo = e.source;
      var urls = e.data.urls, i = 0;
      for (var k = 0; k < urls.length; k++) {
        var p = urls[k]; i++; fala('baixando ' + i + ' de ' + urls.length + '…');
        try {
          var r = await fetch(p, { cache: 'no-store' });
          if (!r.ok) { envia({ lt: 'lei', p: p, erro: 'HTTP ' + r.status }); continue; }
          var buf = await r.arrayBuffer(); var t = new TextDecoder('utf-8').decode(buf);
          if (/charset=["']?(windows-1252|iso-8859-1)/i.test(t.slice(0, 3000))) t = new TextDecoder('windows-1252').decode(buf);
          var d = new DOMParser().parseFromString(t, 'text/html');
          var tx = d.querySelector('div.texto') || d.querySelector('main#conteudo');
          envia({ lt: 'lei', p: p, html: tx ? tx.innerHTML : '', epi: ((d.querySelector('h1.epigrafe') || {}).textContent || '').replace(/\s+/g, ' ').trim(), ementa: ((d.querySelector('div.ementa') || {}).textContent || '').replace(/^\s*Ementa/, '').replace(/\s+/g, ' ').trim() });
        } catch (x) { envia({ lt: 'lei', p: p, erro: String(x) }); }
      }
      envia({ lt: 'fim' }); fala('pronto: ' + urls.length + ' lei(s) enviada(s). Volte para a aba do Leis em Tabelas.');
    });
  };
  const orig = location.origin === 'null' ? SITE.replace(/\/[^/]*\/$/, '') : location.origin;
  const appUrl = location.origin + location.pathname;
  return 'javascript:(' + f.toString().replace('__SITE__', appUrl).replace('__ORIG__', orig) + ')()';
};
/* anexos que o Portal só publica em PDF (linhas com fx): a atualização pelo Portal ou por texto colado os mantém */
Atualiza.comFixas = (linhas, antigo) => {
  const fx = antigo && Array.isArray(antigo.linhas) ? antigo.linhas.filter(l => l.fx) : [];
  if (!fx.length) return linhas;
  const ids = new Set(linhas.filter(l => l.t !== 'h').map(l => l.id));
  return linhas.filter(l => !l.fx).concat(fx.filter(l => l.t === 'h' || !ids.has(l.id)));
};
Atualiza.avisoFixo = (avisoLei, antigo) => avisoLei || (antigo && Array.isArray(antigo.linhas) && antigo.linhas.some(l => l.fx) ? (antigo.aviso || '') : '');
Atualiza.pathDe = id => { const u = (APP.leis[id] || {}).url || ''; const m = u.match(/\/ccivil_03\/[^?#]+/i); return m ? m[0].toLowerCase() : null; };
let receb = null;
Atualiza.portal = function (ids) {
  const lista = (ids || Object.keys(APP.leis)).map(id => [id, Atualiza.pathDe(id)]).filter(x => x[1]);
  if (!lista.length) { aviso('Esta lei não vem do Portal da Legislação; use “Colar texto” para atualizá-la.', 'aviso'); return; }
  receb = { lista, feitas: 0, rel: [], erros: [], janela: null };
  const url = PORTAL + lista[0][1];
  Dlg.abre('Atualizar pelo Portal da Legislação', `
    <p>${lista.length === 1 ? 'Vou buscar no Portal o texto atual desta lei.' : `Vou buscar no Portal o texto atual de ${lista.length} leis.`} O navegador não deixa um site ler outro sozinho; por isso o pedido sai do próprio Portal, pelo favorito abaixo.</p>
    <ol><li>Se ainda não tem, arraste este botão para a barra de favoritos: <a class="marcador" href="${esc(Atualiza.codigoMarcador())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos (não clique nele aqui).','aviso')">Atualizar Leis em Tabelas</a></li>
    <li>Clique em <b>Abrir o Portal</b>. Na aba do Portal, clique no favorito “Atualizar Leis em Tabelas”.</li>
    <li>Volte para esta aba e acompanhe aqui.</li></ol>
    <p class="st" id="ptSt">Aguardando o Portal…</p>`,
    [{ t: 'Fechar' }, { t: '↗ Abrir o Portal', pri: true, fica: true, fn: () => { receb.janela = window.open(url, 'lt-portal'); } }]);
};
Atualiza.receberPortal = function () {
  if (!receb) receb = { lista: Object.keys(APP.leis).map(id => [id, Atualiza.pathDe(id)]).filter(x => x[1]), feitas: 0, rel: [], erros: [] };
  Dlg.abre('Recebendo o texto do Portal', `<p class="st" id="ptSt">Aguardando o Portal…</p>`, [{ t: 'Fechar' }]);
};
window.addEventListener('message', async e => {
  if (e.origin !== PORTAL || !e.data || !e.data.lt) return;
  const m = e.data;
  if (m.lt === 'pronto') {
    if (!receb) receb = { lista: Object.keys(APP.leis).map(id => [id, Atualiza.pathDe(id)]).filter(x => x[1]), feitas: 0, rel: [], erros: [] };
    if (receb.enviada) return;
    receb.enviada = true;
    e.source.postMessage({ lt: 'lista', urls: receb.lista.map(x => x[1]) }, PORTAL);
    const st = $('#ptSt'); if (st) st.textContent = `Portal conectado. Recebendo 0 de ${receb.lista.length}…`;
    return;
  }
  if (!receb) return;
  if (m.lt === 'lei') {
    receb.feitas++;
    const par = receb.lista.find(x => x[1] === String(m.p).toLowerCase());
    const st = $('#ptSt'); if (st) st.textContent = `Recebendo ${receb.feitas} de ${receb.lista.length}…`;
    if (!par) return;
    const id = par[0];
    if (m.erro || !m.html) { receb.erros.push([id, m.erro || 'texto vazio']); return; }
    try {
      const { linhas, aviso: avisoLei } = Atualiza.converte(m.html, id);
      if (!linhas.some(l => l.t === 'a')) { receb.erros.push([id, 'nenhum artigo reconhecido']); return; }
      const antigo = await APP.docDe(id).catch(() => null);
      const doc = Object.assign({}, antigo || {}, { id, nome: APP.leis[id].nome, epi: m.epi || (antigo && antigo.epi) || '', ementa: m.ementa || (antigo && antigo.ementa) || '', url: PORTAL + par[1], col: hoje(), linhas: Atualiza.comFixas(linhas, antigo), aviso: Atualiza.avisoFixo(avisoLei, antigo), local: true });
      let res = { alt: [], rem: [], nov: [] };
      if (antigo) res = await Atualiza.comparaEMarca(id, antigo, doc, 'portal');
      await DB.put('leis', id, { h: APP.leis[id].h, doc, local: true });
      if (res.alt.length || res.rem.length || res.nov.length) receb.rel.push([id, res]);
    } catch (x) { receb.erros.push([id, x.message]); }
    return;
  }
  if (m.lt === 'fim') {
    const r = receb; receb = null;
    const linhas = r.rel.map(([id, x]) => `<li><a href="#/lei/${id}">${esc(APP.leis[id].nome)}</a>: ${x.alt.length} alterado(s), ${x.nov.length} novo(s), ${x.rem.length} removido(s)</li>`).join('');
    Dlg.abre('Atualização pelo Portal concluída', `<p>${r.feitas} lei(s) recebida(s) do Portal em ${dataBR(hoje())}.</p>
      ${r.rel.length ? `<p>Mudanças em relação ao texto que você tinha:</p><ul>${linhas}</ul>` : '<p>Nenhum artigo mudou.</p>'}
      ${r.erros.length ? `<p>Não foi possível atualizar: ${r.erros.map(([id, er]) => esc(APP.leis[id].nome) + ' (' + esc(er) + ')').join('; ')}.</p>` : ''}`, [{ t: 'Fechar' }]);
    if (APP.lei) { const c = await DB.get('leis', APP.lei.id); if (c && c.doc) { APP.lei = Object.assign({}, c.doc, { id: APP.lei.id }); APP.ud = await APP.udDe(APP.lei.id); APP.redesenhaMantendo(); } }
  }
});
/* --- incluir uma lei nova ou atualizar uma lei pelo texto (colado ou mandado pelo favorito) --- */
Atualiza.opcoesDisc = sel => APP.disc.map(d => `<option value="${d.k}"${d.k === sel ? ' selected' : ''}>${esc(d.nome)}</option>`).join('') + '<option value="__nova">＋ nova disciplina…</option>';
Atualiza.discEscolhida = async function (selId) {
  const v = $(selId).value;
  if (v !== '__nova') return v;
  const n = (prompt('Nome da nova disciplina:') || '').trim(); if (!n) return null;
  const ja = APP.disc.find(d => semAcento(d.nome) === semAcento(n)); if (ja) return ja.k;
  const k = 'u' + APP.novoId(); CFG.discNovas = CFG.discNovas || []; CFG.discNovas.push({ k, nome: n, g: 'publico' }); salvaCfg(); APP.montaLeis();
  return k;
};
Atualiza.incluiLei = async function ({ nome, d, linhas, aviso: avisoLei, url, epi, ementa }) {
  const nid = 'u' + APP.novoId(); const n = linhas.filter(l => l.t === 'a').length;
  const doc = { id: nid, nome, epi: epi || '', ementa: ementa || '', url: url || '', col: hoje(), linhas, aviso: avisoLei || '', local: true };
  await DB.put('leis', nid, { h: 'local', doc, local: true });
  CFG.custom = CFG.custom || []; CFG.custom.push({ id: nid, nome, d, n, col: hoje(), h: 'local', url: url || '', epi: epi || '', ementa: ementa || '' }); marcaMudanca();
  APP.montaLeis(); aviso(`Lei incluída com ${n} artigos.`, 'ok'); location.hash = '#/lei/' + nid;
  return nid;
};
Atualiza.atualizaLei = async function (id, linhas, avisoLei) {
  const n = linhas.filter(l => l.t === 'a').length;
  const antigo = await APP.docDe(id).catch(() => null);
  const doc = Object.assign({}, antigo || {}, { id, linhas: Atualiza.comFixas(linhas, antigo), aviso: Atualiza.avisoFixo(avisoLei, antigo), col: hoje(), local: true });
  const res = antigo ? await Atualiza.comparaEMarca(id, antigo, doc, 'colado') : { alt: [], nov: [], rem: [] };
  await DB.put('leis', id, { h: (APP.leis[id] || {}).h || 'local', doc, local: true });
  if (APP.lei && APP.lei.id === id) { APP.lei = Object.assign({}, doc, { id }); APP.ud = await APP.udDe(id); APP.redesenhaMantendo(); }
  aviso(`Texto atualizado: ${n} artigos (${res.alt.length} alterados, ${res.nov.length} novos, ${res.rem.length} removidos).`, 'ok', 7000);
};
Atualiza.dialogoColar = function (id) {
  const nova = !id;
  Dlg.abre(nova ? 'Incluir uma lei' : 'Atualizar com o texto colado', `
    <p>Abra a lei no <a href="${esc(nova ? PORTAL + '/' : (APP.leis[id].url || PORTAL))}" target="_blank" rel="noopener">Portal da Legislação</a> ou em outro site oficial (CNJ, assembleia legislativa, tribunal), selecione todo o texto (Ctrl+A) e copie (Ctrl+C). Depois clique na caixa abaixo e cole (Ctrl+V).</p>
    ${nova ? `<p class="mini">Atalho: com o favorito <a class="marcador" href="${esc(Atualiza.codigoIncluir())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos.','aviso')">Incluir no Leis em Tabelas</a> na barra de favoritos, basta abrir a lei no site oficial e clicar nele.</p>
    <label class="lin">Nome <input type="text" id="cNome" placeholder="ex.: Lei 13.140/2015 — Mediação" style="flex:1"></label><label class="lin">Disciplina <select id="cDisc">${Atualiza.opcoesDisc()}</select></label>` : ''}
    <div class="colar" id="cArea" contenteditable="true" data-vazio="Cole aqui"></div>
    <p class="st" id="cSt"></p>`,
    [{ t: 'Cancelar' }, { t: nova ? 'Incluir' : 'Atualizar', pri: true, fn: async () => {
      const area = $('#cArea'); const html = area.innerHTML; const st = $('#cSt');
      if (!area.textContent.trim()) { st.textContent = 'Cole o texto primeiro.'; st.className = 'st erro'; return false; }
      const nome = nova ? ($('#cNome').value || '').trim() : '';
      if (nova && !nome) { st.textContent = 'Dê um nome à lei.'; st.className = 'st erro'; return false; }
      const { linhas, aviso: avisoLei } = Atualiza.converte(html, id, { centroEstilo: true, adct: id === 'cf' || /constitui/i.test(nome || (APP.leis[id] || {}).nome || '') });
      if (!linhas.some(l => l.t === 'a')) { st.textContent = 'Não reconheci nenhum artigo no texto colado.'; st.className = 'st erro'; return false; }
      if (nova) { const d = await Atualiza.discEscolhida('#cDisc'); if (!d) return false; await Atualiza.incluiLei({ nome, d, linhas, aviso: avisoLei }); return; }
      await Atualiza.atualizaLei(id, linhas, avisoLei);
    } }]);
  setTimeout(() => $('#cArea') && $('#cArea').focus(), 60);
};
/* favorito "Incluir no Leis em Tabelas": manda o texto da página aberta para o aplicativo */
Atualiza.codigoIncluir = function () {
  const f = function () {
    var APPURL = '__APP__', ORIG = '__ORIG__';
    var maior = function (sel) { var l = document.querySelectorAll(sel), m = null; for (var i = 0; i < l.length; i++) if (!m || l[i].innerHTML.length > m.innerHTML.length) m = l[i]; return m; };
    var tx = document.querySelector('div.texto') || document.querySelector('main#conteudo') || maior('.dsc_conteudo') || document.querySelector('div.item-page') || document.querySelector('div.leg-compilada-corpo') || document.querySelector('main') || document.body;
    var limpa = function (t) { return (t || '').replace(/\s+/g, ' ').trim(); };
    var msg = { lt: 'incluir', url: location.href, titulo: limpa((document.querySelector('h1.epigrafe') || {}).textContent) || limpa(document.title), ementa: limpa((document.querySelector('div.ementa') || {}).textContent).replace(/^Ementa\s*/, ''), html: tx.innerHTML };
    var alvo = window.open(APPURL + '#/incluir', 'leis-em-tabelas');
    var st = document.createElement('div'); st.style.cssText = 'position:fixed;z-index:2147483647;top:12px;right:12px;max-width:360px;background:#1f3a5f;color:#fff;padding:12px 16px;border-radius:12px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)'; st.textContent = 'Leis em Tabelas: enviando o texto desta página…'; document.body.appendChild(st);
    var ok = false;
    window.addEventListener('message', function (e) { if (e.origin === ORIG && e.data && e.data.lt === 'recebido') { ok = true; st.textContent = 'Leis em Tabelas: texto enviado. Confira e confirme na aba do aplicativo.'; setTimeout(function () { st.remove(); }, 6000); } });
    var n = 0, iv = setInterval(function () { if (ok || ++n > 40) { clearInterval(iv); if (!ok) st.textContent = 'Leis em Tabelas: o aplicativo não respondeu. Abra o Leis em Tabelas e tente de novo.'; return; } try { alvo.postMessage(msg, ORIG); } catch (x) { } }, 700);
  };
  const orig = location.origin === 'null' ? 'https://robsonchiavon1984-coder.github.io' : location.origin;
  return 'javascript:(' + f.toString().replace('__APP__', location.origin + location.pathname).replace('__ORIG__', orig) + ')()';
};
window.addEventListener('message', e => {
  const m = e.data;
  if (!m || m.lt !== 'incluir' || typeof m.html !== 'string' || !/^https:\/\//.test(e.origin)) return;
  try { e.source.postMessage({ lt: 'recebido' }, e.origin); } catch (x) { }
  if ($('#dlg.on') && /recebid/.test($('#dlgTit').textContent)) return;
  const host = (() => { try { return new URL(m.url).host; } catch (x) { return e.origin; } })();
  const ehPortal = e.origin === PORTAL;
  const { linhas, aviso: avisoLei } = Atualiza.converte(m.html, null, { centroEstilo: !ehPortal, adct: /constitui/i.test(m.titulo || '') });
  const n = linhas.filter(l => l.t === 'a').length;
  const caminho = (String(m.url).match(/\/ccivil_03\/[^?#]+/i) || [''])[0].toLowerCase();
  const existe = Object.values(APP.leis).find(l => l.url && (l.url === m.url || (caminho && Atualiza.pathDe(l.id) === caminho)));
  const nomeSug = String(m.titulo || '').replace(/\s*[—-]\s*Presidência da República\s*$/i, '').slice(0, 120);
  Dlg.abre(existe ? 'Atualizar lei com o texto recebido' : 'Incluir lei recebida', `
    <p>Texto recebido de <b>${esc(host)}</b>: ${n ? n + ' artigos reconhecidos' : 'nenhum artigo reconhecido'}.</p>
    ${existe ? `<p>Esta lei já está no aplicativo: <b>${esc(existe.nome)}</b>. Confirme para trocar o texto pelo recebido (as anotações continuam; artigos alterados ficam marcados).</p>`
      : `<label class="lin">Nome <input type="text" id="oNome" value="${esc(nomeSug)}" style="flex:1"></label><label class="lin">Disciplina <select id="oDisc">${Atualiza.opcoesDisc()}</select></label>`}
    ${m.ementa ? `<p class="mini">${esc(m.ementa)}</p>` : ''}<p class="st" id="oSt"></p>`,
    [{ t: 'Cancelar' }, { t: existe ? 'Atualizar' : 'Incluir', pri: true, fn: async () => {
      if (!n) { $('#oSt').textContent = 'Não há artigos para incluir. Tente copiar e colar o texto em “Incluir lei”.'; $('#oSt').className = 'st erro'; return false; }
      if (existe) { await Atualiza.atualizaLei(existe.id, linhas, avisoLei); location.hash = '#/lei/' + existe.id; return; }
      const nome = ($('#oNome').value || '').trim(); if (!nome) { $('#oSt').textContent = 'Dê um nome à lei.'; $('#oSt').className = 'st erro'; return false; }
      const d = await Atualiza.discEscolhida('#oDisc'); if (!d) return false;
      await Atualiza.incluiLei({ nome, d, linhas, aviso: avisoLei, url: m.url, epi: m.titulo, ementa: m.ementa });
    } }]);
});
window.Atualiza = Atualiza;

/* ======================= configurações ======================= */
const Config = {};
Config.abre = function (secao) {
  const v = CFG.voz;
  const pacs = Object.entries(CFG.pacotes || {});
  const corpo = `
  <nav class="cfg-ind" aria-label="Seções">${[['cfg-atu', 'Atualizar e incluir leis'], ['cfg-pac', 'Importar anotações'], ['cfg-nuvem', 'Salvar no Google'], ['cfg-dados', 'Meus dados'], ['cfg-apar', 'Aparência'], ['cfg-cols', 'Colunas'], ['cfg-disc', 'Disciplinas e áreas'], ['cfg-voz', 'Leitura em voz'], ['cfg-atalhos', 'Atalhos']].map(([a, t]) => `<button type="button" data-ir="${a}">${t}</button>`).join('')}</nav>
  <section id="cfg-atu"><h4>Atualizar e incluir leis</h4>
   <p class="mini">Texto oficial publicado no site: ${dataBR(APP.cat.versao)}. O site confere sozinho quando abre; você também pode buscar na hora no Portal da Legislação.</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="bt" id="cfVerif">⟳ Verificar atualizações do site</button><button class="bt" id="cfPortal">⟳ Atualizar todas pelo Portal</button><button class="bt" id="cfColar">＋ Incluir lei (colando o texto)</button></div>
   <p class="mini" style="margin-top:8px">Favoritos (arraste para a barra de favoritos): <a class="marcador" href="${esc(Atualiza.codigoMarcador())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos.','aviso')">Atualizar Leis em Tabelas</a> — usado no Portal para atualizar todas as leis; <a class="marcador" href="${esc(Atualiza.codigoIncluir())}" onclick="event.preventDefault();aviso('Arraste o botão para a barra de favoritos.','aviso')">Incluir no Leis em Tabelas</a> — usado em qualquer página oficial de lei para incluí-la aqui (ou atualizá-la, se já estiver).</p>
  </section>
  <section id="cfg-pac"><h4>Importar anotações (pacotes)</h4>
   <p class="mini">Anotações prontas (por exemplo, as do JusLegis e do Santo Graal) entram nas colunas Anotações e Jurisprudência de cada artigo. O arquivo do pacote fica no seu Google Drive; ele não vai para o site.</p>
   <label class="bt"><input type="file" id="cfPac" accept=".json,.gz,application/json,application/gzip" hidden>⇪ Importar pacote (.json ou .json.gz)</label>
   <p class="st" id="cfPacSt"></p>
   ${pacs.length ? `<table class="tbl-cfg">${pacs.map(([pid, p]) => `<tr><td>${esc(p.nome)}</td><td class="mini">${esc(p.versao || '')} · importado em ${dataBR(p.em)} · ${p.n} anotações</td><td><button data-rmpac="${esc(pid)}">Remover</button></td></tr>`).join('')}</table>` : ''}
  </section>
${window.Nuvem ? Nuvem.configHTML() : ''}
  <section id="cfg-dados"><h4>Meus dados (cópia de segurança)</h4>
   <p class="mini">Anotações, canetas, estudados, mapas e configurações ficam neste navegador. Baixe a cópia de vez em quando e carregue-a no iPad ou em outro computador. ${CFG.bk ? 'Última cópia: ' + new Date(CFG.bk).toLocaleString('pt-BR') + '.' : 'Nenhuma cópia baixada ainda.'}</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="bt pri" id="cfBk">⤓ Baixar meus dados</button>
   <label class="bt"><input type="file" id="cfRest" accept=".json,application/json" hidden>⇪ Carregar uma cópia (juntar)</label>
   <label class="bt warn"><input type="file" id="cfRestS" accept=".json,application/json" hidden>⇪ Carregar uma cópia (substituir tudo)</label></div>
   <p class="st" id="cfBkSt"></p>
  </section>
  <section id="cfg-apar"><h4>Aparência</h4>
   <label class="lin"><input type="checkbox" id="cfTema" ${CFG.tema === 'dark' ? 'checked' : ''}> tema escuro</label>
   <label class="lin">Tamanho da letra <input type="range" id="cfFs" min="12" max="24" step="1" value="${CFG.fs || 15}"> <span id="cfFsV">${CFG.fs || 15}</span></label>
   <label class="lin"><input type="checkbox" id="cfNotas" ${CFG.notas ? 'checked' : ''}> mostrar as notas de alteração no texto (Redação dada pela…, Incluído pela…)</label>
   <label class="lin"><input type="checkbox" id="cfRev" ${CFG.revogados ? 'checked' : ''}> mostrar os artigos revogados e vetados</label>
  </section>
  <section id="cfg-cols"><h4>Colunas da tabela (todas as leis)</h4><div id="cfColsBox"></div></section>
  <section id="cfg-disc"><h4>Disciplinas e áreas</h4><div id="cfDiscBox"></div></section>
  <section id="cfg-voz"><h4>Leitura em voz</h4>
   <label class="lin">Voz <select id="cfVoz"><option value="faber" ${v.voz === 'faber' ? 'selected' : ''}>Faber (natural; instalada uma vez, cerca de 93 MB)</option><option value="sis" ${v.voz === 'sis' ? 'selected' : ''}>voz do sistema</option></select></label>
   <label class="lin"><input type="checkbox" id="cfSeg" ${v.seg !== false ? 'checked' : ''}> acompanhar a leitura (a tela rola junto)</label>
   <label class="lin"><input type="checkbox" id="cfPar" ${v.par !== false ? 'checked' : ''}> não ler o que está entre parênteses (notas de alteração, remissões)</label>
   <label class="lin"><input type="checkbox" id="cfAn" ${v.an ? 'checked' : ''}> ler também as anotações</label>
  </section>
  <section id="cfg-atalhos"><h4>Atalhos de teclado</h4>
   <p class="mini"><kbd>Ctrl</kbd>+<kbd>K</kbd> (no Mac, <kbd>⌘</kbd>+<kbd>K</kbd>): busca rápida em qualquer tela — leis, artigos (ex.: cc 186, art. 5º cf, súmula 7 stj, tema 1076), disciplinas, etiquetas e ações. <kbd>Ctrl</kbd>+<kbd>F</kbd> na lei: buscar nesta lei. <kbd>Alt</kbd>+<kbd>↑</kbd>/<kbd>↓</kbd>: artigo anterior ou seguinte. <kbd>Esc</kbd>: fecha menus e janelas.</p>
  </section>
  <section><h4>Sobre</h4><p class="mini">Leis em Tabelas · textos oficiais do Portal da Legislação (Presidência da República), do CNJ e das Assembleias Legislativas. Mapas mentais desenhados com viz.js (Graphviz). Voz Faber (Piper, licença MIT).</p></section>`;
  Dlg.abre('⚙ Configurações', corpo, [{ t: 'Fechar' }]);
  Config.ligaAparencia(); Config.desenhaCols(); Config.desenhaDisc(); Config.ligaVoz(); Config.ligaResto(); if (window.Nuvem) Nuvem.ligaConfig();
  if (secao) { const alvo = { pacotes: '#cfg-pac', colunas: '#cfg-cols', disciplinas: '#cfg-disc', dados: '#cfg-dados', atualizacao: '#cfg-atu', nuvem: '#cfg-nuvem' }[secao]; const el = alvo && $(alvo); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30); }
  $$('#dlgCorpo .cfg-ind button').forEach(b => b.onclick = () => { const el = document.getElementById(b.dataset.ir); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
};
Config.ligaAparencia = function () {
  $('#cfTema').onchange = e => { CFG.tema = e.target.checked ? 'dark' : 'light'; document.documentElement.dataset.theme = CFG.tema; salvaCfg(); };
  $('#cfFs').oninput = e => { CFG.fs = +e.target.value; $('#cfFsV').textContent = CFG.fs; Lugar.mantendo(() => { document.documentElement.style.setProperty('--fs', CFG.fs + 'px'); if (APP.lei) Lugar.estima(); }); salvaCfg(); };
  $('#cfNotas').onchange = e => { CFG.notas = e.target.checked; document.body.classList.toggle('sem-notas', !CFG.notas); salvaCfg(); };
  $('#cfRev').onchange = e => { CFG.revogados = e.target.checked; Lugar.mantendo(() => { document.body.classList.toggle('sem-revogados', !CFG.revogados); }); salvaCfg(); };
};
Config.desenhaCols = function (daLei) {
  const box = $('#cfColsBox'); if (!box) return;
  const propria = daLei && APP.ud && APP.ud.cols;
  const cols = JSON.parse(JSON.stringify(propria ? APP.ud.cols : CFG.cols));
  const grava = () => { if (propria) { APP.ud.cols = cols; APP.salvaUD(); } else { CFG.cols = cols; salvaCfg(); } if (APP.lei) APP.redesenhaMantendo(); Config.desenhaCols(daLei); };
  box.innerHTML = `${propria ? '<p class="mini">Colunas próprias desta lei.</p>' : ''}<table class="tbl-cfg">${cols.map((c, i) => `<tr><td style="width:46%"><input type="text" data-cn="${i}" value="${esc(c.n)}" ${c.k === 'art' || c.k === 'txt' ? 'disabled' : ''}></td>
    <td class="mini">largura <input type="number" data-cw="${i}" value="${c.w}" step="${c.k === 'art' ? 4 : 0.1}" min="${c.k === 'art' ? 56 : 0.3}" style="width:72px"> ${c.k === 'art' ? 'px' : 'partes'}</td>
    <td>${i > 1 ? `<button data-cu="${i}" title="Mover para a esquerda">◂</button>` : ''}${i > 0 && i < cols.length - 1 ? `<button data-cd="${i}" title="Mover para a direita">▸</button>` : ''}${c.k !== 'art' && c.k !== 'txt' ? `<button data-cx="${i}" title="Excluir">✕</button>` : ''}</td></tr>`).join('')}</table>
    <div style="display:flex;gap:8px;margin-top:8px"><button class="bt" id="cfColNova">＋ Nova coluna</button><button class="bt" id="cfColPadrao">↺ Colunas padrão (Art. | Texto | Anotações | Jurisprudência)</button></div>`;
  $$('[data-cn]', box).forEach(inp => inp.onchange = () => { const v = inp.value.trim(); if (v) { cols[+inp.dataset.cn].n = v; grava(); } });
  $$('[data-cw]', box).forEach(inp => inp.onchange = () => { const v = parseFloat(inp.value); if (v > 0) { cols[+inp.dataset.cw].w = v; grava(); } });
  $$('[data-cu]', box).forEach(b => b.onclick = () => { const i = +b.dataset.cu; const [x] = cols.splice(i, 1); cols.splice(i - 1, 0, x); grava(); });
  $$('[data-cd]', box).forEach(b => b.onclick = () => { const i = +b.dataset.cd; const [x] = cols.splice(i, 1); cols.splice(i + 1, 0, x); grava(); });
  $$('[data-cx]', box).forEach(b => b.onclick = () => { const i = +b.dataset.cx; if (confirm(`Excluir a coluna “${cols[i].n}”? O que foi escrito nela fica guardado.`)) { cols.splice(i, 1); grava(); } });
  $('#cfColNova').onclick = () => { const v = prompt('Nome da nova coluna:', 'Questões'); if (v && v.trim()) { cols.push({ k: 'x' + APP.novoId(), n: v.trim(), w: 1.6 }); grava(); } };
  $('#cfColPadrao').onclick = () => { if (!confirm('Voltar às colunas padrão?')) return; cols.splice(0, cols.length, ...JSON.parse(JSON.stringify(COLS0))); grava(); };
};
Config.colunas = function (daLei) {
  Dlg.abre(daLei ? 'Colunas desta lei' : 'Colunas', `<div id="cfColsBox"></div><p class="mini">Também dá para mudar pelo menu ⌄ no cabeçalho de cada coluna e arrastar a divisa entre os títulos para mudar a largura.</p>
    ${daLei && APP.ud && !APP.ud.cols ? '<button class="bt" id="cfColsProp">◧ Usar colunas próprias só nesta lei</button>' : ''}`, [{ t: 'Fechar' }]);
  Config.desenhaCols(daLei);
  const b = $('#cfColsProp'); if (b) b.onclick = () => { APP.ud.cols = JSON.parse(JSON.stringify(CFG.cols)); APP.salvaUD(); Config.colunas(true); };
};
Config.desenhaDisc = function () {
  const box = $('#cfDiscBox'); if (!box) return;
  const grava = () => { salvaCfg(); APP.montaLeis(); marcaMudanca(); Config.desenhaDisc(); if (!APP.lei) APP.paginaAtual(); else if (window.Nav) Nav.atualiza({ pag: 'lei', lei: APP.lei.id }); };
  const set = (k, o) => { CFG.disc[k] = Object.assign({}, CFG.disc[k] || {}, o); };
  let h = '';
  APP.GRUPOS.forEach(([g, nome]) => {
    const ds = APP.disc.filter(d => d.g === g);
    h += `<p style="margin:8px 0 4px;font-weight:600"><input type="text" data-gnome="${g}" value="${esc(nome)}" title="Nome da área (aparece no início, nas abas do alto e nos menus)" style="font-weight:600;min-width:min(340px,100%)"></p><table class="tbl-cfg">`;
    ds.forEach((d, i) => {
      h += `<tr><td><input type="color" data-dcor="${d.k}" value="${d.cor}" title="Cor da disciplina"></td><td style="width:44%"><input type="text" data-dnome="${d.k}" value="${esc(d.nome)}"></td>
       <td><select data-dg="${d.k}">${APP.GRUPOS.map(([gg, nn]) => `<option value="${gg}"${gg === d.g ? ' selected' : ''}>${nn}</option>`).join('')}</select></td>
       <td>${i > 0 ? `<button data-dup="${d.k}" title="Subir">▴</button>` : ''}${i < ds.length - 1 ? `<button data-ddn="${d.k}" title="Descer">▾</button>` : ''}${d.nova ? `<button data-dx="${d.k}" title="Excluir">✕</button>` : ''}</td></tr>`;
    });
    h += '</table>';
  });
  const leis = Object.values(APP.leis).sort((a, b) => a.nome.localeCompare(b.nome));
  h += `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center"><input type="text" id="dNova" placeholder="Nova disciplina" style="border-radius:9px;border:1px solid var(--linha);padding:6px 8px">
     <select id="dNovaG">${APP.GRUPOS.map(([g, n]) => `<option value="${g}">${n}</option>`).join('')}</select><button class="bt" id="dCria">＋ Criar</button>
     <button class="bt" id="dRestaura">↺ Restaurar nomes, grupos, ordem e cores</button></div>
   <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;align-items:center"><span class="mini">Mudar lei de disciplina:</span><select id="mlLei" style="max-width:340px">${leis.map(l => `<option value="${l.id}">${esc(l.nome)}</option>`).join('')}</select>
     <select id="mlDisc">${APP.disc.map(d => `<option value="${d.k}">${esc(d.nome)}</option>`).join('')}</select><button class="bt" id="mlOk">Mudar</button></div>`;
  box.innerHTML = h;
  $$('[data-dcor]', box).forEach(i => i.onchange = () => { set(i.dataset.dcor, { cor: i.value }); grava(); });
  $$('[data-gnome]', box).forEach(i => i.onchange = () => { const g = i.dataset.gnome, v = i.value.replace(/\s+/g, ' ').trim(), orig = ((APP.GRUPOS0 || []).find(x => x[0] === g) || [])[1]; CFG.gNome = CFG.gNome || {}; if (v && v !== orig) CFG.gNome[g] = v; else delete CFG.gNome[g]; grava(); });
  $$('[data-dnome]', box).forEach(i => i.onchange = () => { const v = i.value.trim(); if (v) { set(i.dataset.dnome, { nome: v }); const nv = (CFG.discNovas || []).find(x => x.k === i.dataset.dnome); if (nv) nv.nome = v; grava(); } });
  $$('[data-dg]', box).forEach(s => s.onchange = () => { set(s.dataset.dg, { g: s.value }); const nv = (CFG.discNovas || []).find(x => x.k === s.dataset.dg); if (nv) nv.g = s.value; grava(); });
  const move = (k, dir) => { const d = APP.discDe(k); const ds = APP.disc.filter(x => x.g === d.g); const i = ds.indexOf(d); const o = ds[i + dir]; if (!o) return; ds.forEach((x, j) => set(x.k, { o: j * 10 })); set(d.k, { o: (i + dir) * 10 }); set(o.k, { o: i * 10 }); grava(); };
  $$('[data-dup]', box).forEach(b => b.onclick = () => move(b.dataset.dup, -1));
  $$('[data-ddn]', box).forEach(b => b.onclick = () => move(b.dataset.ddn, 1));
  $$('[data-dx]', box).forEach(b => b.onclick = () => { const k = b.dataset.dx; const usadas = Object.values(APP.leis).filter(l => l.d === k); if (usadas.length && !confirm(`${usadas.length} lei(s) estão nesta disciplina e voltarão para a disciplina de origem. Excluir?`)) return; CFG.discNovas = (CFG.discNovas || []).filter(x => x.k !== k); delete CFG.disc[k]; Object.keys(CFG.leiDisc).forEach(id => { if (CFG.leiDisc[id] === k) delete CFG.leiDisc[id]; }); grava(); });
  $('#dCria').onclick = () => { const n = $('#dNova').value.trim(); if (!n) return; if (APP.disc.some(d => semAcento(d.nome) === semAcento(n))) { aviso('Já existe uma disciplina com esse nome.', 'aviso'); return; } const k = 'u' + APP.novoId(); CFG.discNovas = CFG.discNovas || []; CFG.discNovas.push({ k, nome: n, g: $('#dNovaG').value }); grava(); aviso('Disciplina criada. Mude leis para ela logo abaixo, ou inclua uma lei nova.', 'ok'); };
  $('#dRestaura').onclick = () => { if (!confirm('Restaurar nomes (das disciplinas e das áreas), grupos, ordem e cores originais? (As disciplinas criadas por você continuam.)')) return; CFG.disc = {}; CFG.gNome = {}; grava(); };
  $('#mlOk').onclick = () => { const id = $('#mlLei').value, d = $('#mlDisc').value; if (APP.leis[id] && (APP.cat.leis.find(x => x.id === id) || {}).d === d) delete CFG.leiDisc[id]; else CFG.leiDisc[id] = d; grava(); aviso('Lei mudada de disciplina.', 'ok'); };
};
Config.ligaVoz = function () {
  $('#cfVoz').onchange = e => { CFG.voz.voz = e.target.value; salvaCfg(); };
  $('#cfSeg').onchange = e => { CFG.voz.seg = e.target.checked; salvaCfg(); };
  $('#cfPar').onchange = e => { CFG.voz.par = e.target.checked; salvaCfg(); };
  $('#cfAn').onchange = e => { CFG.voz.an = e.target.checked; salvaCfg(); };
};
Config.ligaResto = function () {
  $('#cfVerif').onclick = () => { Dlg.fecha(); Atualiza.verifica(true); };
  $('#cfPortal').onclick = () => { Atualiza.portal(null); };
  $('#cfColar').onclick = () => Atualiza.dialogoColar(null);
  $('#cfPac').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const st = $('#cfPacSt'); st.className = 'st'; st.textContent = 'Importando…';
    try { const r = await APP.importaPacote(f, (i, n) => { st.textContent = `Importando… ${i} de ${n} leis`; }); st.className = 'st ok'; st.textContent = `Pronto: ${r.novas} anotações e julgados importados (${r.nLeis} leis anotadas${r.nDocs ? ', ' + r.nDocs + ' tabelas de julgados sem artigo' : ''}${r.nMapas ? ', ' + r.nMapas + ' mapas mentais' : ''}${r.nEtq ? ', ' + r.nEtq + ' etiquetas' : ''}).`; }
    catch (x) { st.className = 'st erro'; st.textContent = 'Não foi possível importar: ' + x.message; }
    e.target.value = '';
  };
  $$('[data-rmpac]').forEach(b => b.onclick = async () => { if (!confirm('Remover todas as anotações que vieram deste pacote? O que você escreveu continua.')) return; const n = await APP.removePacote(b.dataset.rmpac); aviso(`${n} anotações removidas.` + (APP.mantidos ? ` ${APP.mantidos} bloco(s) em que você escreveu ou fez vínculos foram mantidos como anotação sua.` : ''), 'ok'); Config.abre('pacotes'); });
  $('#cfBk').onclick = () => APP.backup();
  const rest = modo => async e => {
    const f = e.target.files[0]; if (!f) return; const st = $('#cfBkSt');
    if (modo === 'substituir' && !confirm('Substituir TODOS os dados deste navegador pelos do arquivo?')) { e.target.value = ''; return; }
    try { await APP.restaura(f, modo); st.className = 'st ok'; st.textContent = 'Cópia carregada.'; if (APP.lei) await APP.recarregaUD(); }
    catch (x) { st.className = 'st erro'; st.textContent = 'Não foi possível carregar: ' + x.message; }
    e.target.value = '';
  };
  $('#cfRest').onchange = rest('juntar'); $('#cfRestS').onchange = rest('substituir');
};
window.Config = Config;
