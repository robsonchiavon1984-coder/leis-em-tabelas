/* Leis em Tabelas — busca rápida (Ctrl+K / ⌘+K), de qualquer tela:
   leis e tabelas pelo nome, número, sigla ou nome conhecido; ir direto a um artigo, súmula ou tema
   ("cc 186", "art. 5º cf", "súmula 7 stj", "sv 13", "tema 1076"); disciplinas e áreas; etiquetas do acervo;
   buscar o termo no texto de todas as leis (ou só na lei aberta); e as ações do aplicativo. */
const Rapida = window.Rapida = (() => {
  const R = {};
  let caixa = null, itens = [], ativo = 0, vez = 0, etqLista = null;

  /* siglas para "cc 186": só valem se a lei estiver no catálogo */
  const SIGLAS = { cc: 'l10406', cp: 'dl2848', cpc: 'l13105', cpp: 'dl3689', cf: 'cf', crfb: 'cf', cf88: 'cf', adct: 'cf', ctn: 'l5172', cdc: 'l8078', eca: 'l8069',
    lep: 'l7210', lindb: 'dl4657', licc: 'dl4657', ctb: 'l9503', lrf: 'lc101', lia: 'l8429', lacp: 'l7347', loman: 'lc35', lef: 'l6830', lgpd: 'l13709', lai: 'l12527',
    lbi: 'l13146', ce: 'l4737', lsa: 'l6404', ppp: 'l11079', loas: 'l8742', jecrim: 'l9099', mrosc: 'l13019' };
  const TAB = { sumSTJ: 'ts-sumulas-stj', sumSTF: 'ts-sumulas-stf', sv: 'ts-sumulas-vinculantes-stf', sumTJSC: 'ts-sumulas-tjsc', rep: 'ts-teses-de-recursos-repetitivos-stj',
    rg: 'ts-teses-de-repercuss-o-geral-stf', rqf: 'ts-relevancia-questao-federal-stj', irdr: 'ts-irdr-tjsc', iac: 'ts-iac-tjsc' };
  const existe = id => id && APP.leis[id] ? id : null;

  /* ---------- fontes ---------- */
  let idxLeis = null, idxVer = null;
  const leis = () => {
    if (idxLeis && idxVer === APP.leis) return idxLeis;
    idxVer = APP.leis;
    idxLeis = Object.values(APP.leis).map(l => {
      const d = APP.discDe(l.d) || {};
      return { l, nome: semAcento(l.nome).replace(/\./g, ''), resto: semAcento([l.id, l.epi, l.ementa, (APP.ALCUNHAS || {})[l.id], d.nome].filter(Boolean).join(' ')).replace(/\./g, '') };
    });
    return idxLeis;
  };
  const achaLeis = (ps, max) => {
    if (!ps.length) return [];
    const out = [];
    leis().forEach(e => {
      const tudo = e.nome + ' ' + e.resto;
      if (!casaPalavras(tudo, ps)) return;
      const noNome = casaPalavras(e.nome, ps);
      const sig = ps.length === 1 && SIGLAS[ps[0]] === e.l.id;
      const ini = e.nome.startsWith(ps[0]) || e.nome.includes(' ' + ps[0]);
      out.push({ e, p: (sig ? 0 : 10) + (noNome ? 0 : 4) + (ini ? 0 : 2) + (e.l.pk ? 1 : 0) + e.l.nome.length / 1000 });
    });
    return out.sort((a, b) => a.p - b.p).slice(0, max).map(x => x.e.l);
  };
  /* "ec 45", "emenda constitucional nº 45", "ec 45/2004", "ecr 3" → a emenda */
  const emenda = t => { const m = t.match(/^(?:(ecr|emenda(?:\s+constitucional)?\s+de\s+revisao)|ec|emenda(?:\s+constitucional)?)\s*(?:n[º°o.]*)?\s*(\d{1,3})(?:\s*\/\s*(?:\d{4}|\d{2})|\s+\d{4})?$/); return m ? existe((m[1] ? 'ecr' : 'ec') + +m[2]) : null; };
  /* "cc", "código civil", "lei 8.078", "súmulas do stj" → a lei (ou nada, se ambíguo) */
  const leiDe = (txt, filtro) => {
    const t = semAcento(txt).replace(/[.,;:]+$/, '').trim();
    if (!t) return null;
    const ec = emenda(t); if (ec && (!filtro || filtro(APP.leis[ec]))) return APP.leis[ec];
    const sg = SIGLAS[t.replace(/\s+/g, '')];
    if (sg && existe(sg) && (!filtro || filtro(APP.leis[sg]))) return APP.leis[sg];
    return achaLeis(palavrasBusca(t), filtro ? 60 : 2).filter(l => !filtro || filtro(l))[0] || null;
  };

  /* ---------- "ir para": artigo, súmula, tema, enunciado ---------- */
  const NUM = '(\\d[\\d.]*(?:-[a-z]{1,2})?)\\s*[ºo°ª]?';
  const irPara = q => {
    const t = semAcento(q).replace(/\s+/g, ' ').trim(); const out = [];
    const ir = (id, num, rot) => { if (existe(id)) out.push({ tipo: 'ir', ico: '→', lei: id, art: APP.leis[id].rotulo ? num.replace(/\./g, '') : num, t: `${rot} — ${APP.leis[id].nome}`, d: 'ir direto', fn: () => vai(id, num) }); };
    let m; const ec = emenda(t);
    if (ec) out.push({ tipo: 'ir', ico: '→', lei: ec, art: '', t: APP.leis[ec].nome, d: 'ir direto', fn: () => { location.hash = '#/lei/' + ec; } });
    else if ((m = t.match(new RegExp('^(?:sumula\\s+vinculante|sv)\\s*n?\\.?\\s*' + NUM + '$')))) ir(TAB.sv, m[1], 'Súmula vinculante ' + m[1]);
    else if ((m = t.match(new RegExp('^(?:sumula|sum\\.?)\\s*n?\\.?\\s*' + NUM + '(?:\\s+(?:d[oa]\\s+)?(stj|stf|tjsc))?$')))) {
      const tb = { stj: TAB.sumSTJ, stf: TAB.sumSTF, tjsc: TAB.sumTJSC }[m[2]];
      if (tb) ir(tb, m[1], 'Súmula ' + m[1]); else { ir(TAB.sumSTJ, m[1], 'Súmula ' + m[1]); ir(TAB.sumSTF, m[1], 'Súmula ' + m[1]); }
    } else if ((m = t.match(new RegExp('^tema\\s*n?\\.?\\s*' + NUM + '(?:\\s+(?:d[oa]\\s+)?(stj|stf|rg|repetitivos?|repercussao(?: geral)?|tjsc|irdr|iac|relevancia))?$')))) {
      const k = m[2] || '';
      const tb = /stj|repetitiv/.test(k) ? [TAB.rep] : /stf|rg|repercuss/.test(k) ? [TAB.rg] : /irdr|tjsc/.test(k) ? [TAB.irdr] : /iac/.test(k) ? [TAB.iac] : /relevancia/.test(k) ? [TAB.rqf] : [TAB.rep, TAB.rg];
      tb.forEach(id => ir(id, m[1], 'Tema ' + m[1]));
    } else if ((m = t.match(new RegExp('^enunciado\\s*n?\\.?\\s*' + NUM + '\\s+(?:d[oa]\\s+)?(.+)$')))) {
      const l = leiDe(m[2], x => x.rotulo === 'enunciados'); if (l) ir(l.id, m[1], 'Enunciado ' + m[1]);
    } else {
      let lei = null, num = null, art = false;
      if ((m = t.match(new RegExp('^(?:art(?:igo)?s?\\.?\\s*)' + NUM + '\\s*,?\\s+(?:d[aoe]s?\\s+)?(.+)$')))) { num = m[1]; lei = leiDe(m[2]); }
      else if ((m = t.match(new RegExp('^(.+?)\\s*,?\\s+(art(?:igo)?s?\\.?\\s*)?' + NUM + '$')))) {
        num = m[3]; art = !!m[2];
        const eca = !art && emenda(m[1]); if (eca) art = true;      // "ec 45 2": o art. 2º da EC 45
        const sig = SIGLAS[m[1].replace(/\s+/g, '')];
        lei = sig ? APP.leis[existe(sig)] : art ? leiDe(m[1]) : null;
        /* "código civil 186", "lei 8.245 5": o nome (ou o número) da lei e, depois, o artigo — se a frase inteira não for o nome de uma lei */
        const outras = palavrasBusca(m[1]).filter(w => !/^(lei|lc|ec|dl|mp|decreto|decreto-lei|complementar|emenda|medida|provisoria|resolucao|provimento|recomendacao|normativa|cnj|tse|sc|rs|n|no|anatel|aneel|tema|sumula|enunciado|codigo|estatuto)$/.test(w));
        if (!sig && !art && /\d{2}/.test(m[1])) { lei = leiDe(m[1]); if (lei && semAcento(lei.nome).includes('/' + num)) lei = null; }      // "lei 8.245 1991": é o ano
        else if (!sig && !art && outras.length && !achaLeis(palavrasBusca(t), 1).length) lei = leiDe(m[1]);
        if (/^adct$/.test(m[1])) num = 'adct ' + num;
      }
      if (lei && num) ir(lei.id, num, /^adct /.test(num) ? 'ADCT, art. ' + num.slice(5) : (lei.rotulo ? (lei.rotulo === 'temas' ? 'Tema ' : lei.rotulo === 'súmulas' ? 'Súmula ' : lei.rotulo === 'enunciados' ? 'Enunciado ' : '') : 'Art. ') + num);
    }
    /* número sozinho, com uma lei aberta: ir nela */
    if (!out.length && APP.lei && !APP.lei.virtual && (m = t.match(new RegExp('^(?:art(?:igo)?\\.?\\s*|tema\\s*|sumula\\s*|enunciado\\s*)?' + NUM + '$'))) && APP.achaArt(APP.lei.linhas, APP.lei.rotulo ? m[1].replace(/\./g, '') : m[1])) {
      out.push({ tipo: 'ir', ico: '→', lei: APP.lei.id, art: APP.lei.rotulo ? m[1].replace(/\./g, '') : m[1], t: `Ir para ${/^\d/.test(t) && !APP.lei.rotulo ? 'o art. ' : ''}${m[1]} nesta ${APP.lei.rotulo ? 'tabela' : 'lei'}`, d: APP.leis[APP.lei.id].nome, fn: () => APP.vaiPara(APP.lei.rotulo ? m[1].replace(/\./g, '') : m[1]) });
    }
    return out;
  };
  const vai = (id, num) => {
    if (APP.leis[id] && APP.leis[id].rotulo) num = num.replace(/\./g, '');      // tabelas: "tema 1.076" → 1076
    const alvo = `#/lei/${id}/${encodeURIComponent(num)}`;
    if (location.hash === alvo && APP.lei && APP.lei.id === id) APP.vaiPara(num); else location.hash = alvo;
  };

  /* ---------- ações ---------- */
  const acoes = () => {
    const a = [
      { t: 'Página inicial', k: 'inicio home', ico: '⌂', fn: () => { location.hash = '#/'; } },
      { t: 'Todas as etiquetas, de A a Z', k: 'etiquetas tags', ico: '🏷', fn: () => { location.hash = '#/etiquetas'; } },
      { t: 'Emendas constitucionais', k: 'emendas constitucionais ec reforma', ico: '📁', fn: () => { location.hash = '#/emendas'; } },
      { t: 'Configurações', k: 'configuracoes preferencias ajustes', ico: '⚙', fn: () => Config.abre() },
      { t: 'Importar anotações (pacote)', k: 'importar pacote anotacoes', ico: '⇪', fn: () => Config.abre('pacotes') },
      { t: 'Verificar atualizações do texto das leis', k: 'verificar atualizacoes atualizar', ico: '⟳', fn: () => Atualiza.verifica(true) },
      { t: 'Incluir lei (colando o texto)', k: 'incluir lei nova colar', ico: '＋', fn: () => Atualiza.dialogoColar(null) },
      { t: 'Baixar meus dados (cópia de segurança)', k: 'backup copia seguranca baixar dados', ico: '⤓', fn: () => APP.backup() },
      { t: CFG.tema === 'dark' ? 'Tema claro' : 'Tema escuro', k: 'tema escuro claro dark noturno', ico: '◐', fn: () => { CFG.tema = CFG.tema === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = CFG.tema; salvaCfg(); } },
    ];
    if (APP.lei && !APP.lei.virtual) a.push(
      { t: 'Imprimir ou salvar em PDF (esta lei)', k: 'imprimir pdf', ico: '⎙', fn: () => APP.imprimir() },
      { t: 'Baixar esta lei em Word', k: 'word docx baixar', ico: '⤓', fn: () => APP.exportaWord() },
      { t: 'Anotação geral desta lei', k: 'anotacao geral visao', ico: '✎', fn: () => { const b = $('#bLeiGeral'); if (b) b.click(); } },
      { t: 'Colunas desta lei', k: 'colunas', ico: '▥', fn: () => Config.colunas(true) },
      { t: 'Editar o nome e a ementa desta lei', k: 'editar nome ementa epigrafe renomear', ico: '✎', fn: () => Estr.editaCab() },
      { t: 'Estrutura desta lei (títulos, capítulos…)', k: 'estrutura arvore titulos capitulos secoes editar', ico: '§', fn: () => { document.body.classList.add('sum-aberto'); const b = $('#sum .abas button[data-aba="est"]'); if (b) b.click(); } });
    return a;
  };

  /* ---------- montar a lista ---------- */
  const monta = async q => {
    const minha = ++vez;
    const t = q.trim(); const ps = palavrasBusca(t);
    const grupos = [];
    if (!t) {
      const rec = (CFG.recentes || []).filter(id => APP.leis[id]).slice(0, 7);
      if (rec.length) grupos.push(['Abertas há pouco', rec.map(id => itemLei(APP.leis[id]))]);
      grupos.push(['Ações', acoes().slice(0, 6).map(a => ({ tipo: 'acao', ico: a.ico, t: a.t, fn: a.fn }))]);
      return desenha(grupos, minha);
    }
    const ir = irPara(t); if (ir.length) grupos.push(['Ir para', ir]);
    const ls = achaLeis(ps, 7); if (ls.length) grupos.push(['Leis e tabelas', ls.map(itemLei)]);
    const ds = [];
    APP.GRUPOS.forEach(([g, nome]) => { if (casaPalavras(semAcento(nome), ps)) ds.push({ tipo: 'area', ico: '▦', t: nome, d: 'área', cor: APP.CORES_G[g], fn: () => { location.hash = '#/g/' + g; } }); });
    APP.disc.forEach(d => { if (casaPalavras(semAcento(d.nome), ps) && APP.leisDaDisc(d.k).length) ds.push({ tipo: 'disc', ico: '●', t: d.nome, d: (APP.GRUPOS.find(x => x[0] === d.g) || [])[1] || '', cor: d.cor, fn: () => irDisc(d) }); });
    if (ds.length) grupos.push(['Áreas e disciplinas', ds.slice(0, 5)]);
    const ac = acoes().filter(a => casaPalavras(semAcento(a.t + ' ' + a.k), ps)).slice(0, 4).map(a => ({ tipo: 'acao', ico: a.ico, t: a.t, fn: a.fn }));
    const busca = [];
    if (APP.lei && !APP.lei.virtual) busca.push({ tipo: 'busca', ico: '⌕', t: `Buscar “${t}” nesta ${APP.lei.rotulo || APP.ehTabelaPropria() ? 'tabela' : 'lei'}`, d: 'Ctrl+F', fn: () => buscaNaLei(t) });
    busca.push({ tipo: 'busca', ico: '⌕', t: `Buscar “${t}” no texto e nas anotações de todas as leis`, fn: () => buscaTodas(t) });
    desenha(grupos.concat(ac.length ? [['Ações', ac]] : [], [['Buscar', busca]]), minha);
    /* etiquetas: a lista vem do índice (pode levar um instante na primeira vez) */
    if (t.length >= 2 && window.EtqAcervo) {
      try { etqLista = await EtqAcervo.agrega(); } catch (e) { etqLista = null; }
      if (minha !== vez || !etqLista) return;
      const fs = Etq.chave(t).replace(/[^0-9a-z]+/g, ' ').trim();
      const es = etqLista.filter(e => temTermo(e.s, fs)).sort((a, b) => (a.s.startsWith(fs) ? 0 : 1) - (b.s.startsWith(fs) ? 0 : 1) || b.n - a.n).slice(0, 5);
      if (es.length) {
        const gEtq = ['Etiquetas', es.map(e => ({ tipo: 'etq', ico: '🏷', t: e.t, d: `${e.n} ${e.n === 1 ? 'linha' : 'linhas'}`, fn: () => irEtq(e) }))];
        const i = grupos.length;    // depois de leis e disciplinas, antes das ações e da busca
        desenha(grupos.slice(0, i).concat([gEtq], ac.length ? [['Ações', ac]] : [], [['Buscar', busca]]), minha, true);
      }
    }
  };
  const itemLei = l => ({ tipo: 'lei', ico: l.pk || l.custom ? '▤' : '§', t: l.nome, d: ((APP.discDe(l.d) || {}).nome || '') + (l.n ? ` · ${(l.n || 0).toLocaleString('pt-BR')} ${l.rotulo || 'art.'}` : ''), cor: APP.corLei(l.id), fn: () => { location.hash = '#/lei/' + l.id; } });
  const irDisc = d => {
    location.hash = '#/g/' + d.g;
    setTimeout(() => { const c = document.querySelector(`#grLeis .disc[data-d="${CSS.escape(d.k)}"]`); if (c) { c.scrollIntoView({ block: 'start', behavior: 'smooth' }); c.classList.add('pisca'); setTimeout(() => c.classList.remove('pisca'), 1600); } }, 250);
  };
  const irEtq = e => {
    if (EtqAcervo.abertas) EtqAcervo.abertas.add(e.c);
    location.hash = '#/etiquetas/' + encodeURIComponent(e.t);
    const acha = (n) => { const el = document.querySelector(`#iniEtq details.ea-tg[data-c="${CSS.escape(e.c)}"]`); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -120); } else if (n < 20) setTimeout(() => acha(n + 1), 150); };
    setTimeout(() => acha(0), 200);
  };
  const buscaNaLei = t => { const q = $('#qLei'); if (!q) return; $('#busca-lei').classList.add('on'); q.value = t; q.dispatchEvent(new Event('input', { bubbles: true })); q.focus(); };
  const buscaTodas = t => {
    const faz = () => { const q = $('#qIni'); if (q) q.value = t; APP.buscaTodas(t); };
    if (location.hash === '#/' || location.hash === '' ) { if ($('#qIni')) faz(); else { location.hash = '#/'; setTimeout(faz, 300); } }
    else { location.hash = '#/'; const espera = n => { if ($('#qIni') && !APP.lei) faz(); else if (n < 30) setTimeout(() => espera(n + 1), 100); }; setTimeout(() => espera(0), 50); }
  };

  /* ---------- desenho e teclado ---------- */
  const desenha = (grupos, minha, manter) => {
    if (minha !== vez || !caixa) return;
    const atualAntes = manter && itens[ativo] ? itens[ativo].t : null;
    itens = []; let h = '';
    grupos.forEach(([tit, its]) => {
      if (!its.length) return;
      h += `<div class="rp-g">${esc(tit)}</div>`;
      its.forEach(it => { const i = itens.length; itens.push(it); h += `<button type="button" class="rp-it" data-i="${i}" role="option"${it.cor ? ` style="--ic:${it.cor}"` : ''}><span class="rp-ic">${it.ico || ''}</span><span class="rp-t">${esc(it.t)}</span>${it.d ? `<span class="rp-d">${esc(it.d)}</span>` : ''}</button>`; });
    });
    $('.rp-lista', caixa).innerHTML = h || '<p class="rp-vazio">Nada encontrado.</p>';
    ativo = 0;
    if (atualAntes) { const j = itens.findIndex(x => x.t === atualAntes); if (j >= 0) ativo = j; }
    marca(false);
  };
  const marca = rolar => {
    $$('.rp-it', caixa).forEach(b => b.classList.toggle('on', +b.dataset.i === ativo));
    const b = $(`.rp-it[data-i="${ativo}"]`, caixa); if (b && rolar !== false) b.scrollIntoView({ block: 'nearest' });
  };
  const executa = i => { const it = itens[i]; if (!it) return; R.fecha(); if ($('#dlg').classList.contains('on') && it.tipo !== 'acao') Dlg.fecha(); setTimeout(() => it.fn(), 0); };

  R.abre = function (texto) {
    if (!caixa) {
      caixa = document.createElement('div'); caixa.id = 'rapida'; caixa.className = 'rp-fundo';
      caixa.innerHTML = `<div class="rp vidro" role="dialog" aria-label="Busca rápida"><div class="rp-cab"><span class="rp-lupa" aria-hidden="true">⌕</span><input type="search" class="rp-q" placeholder="Lei, artigo (cc 186, súmula 7 stj, tema 1076), disciplina, etiqueta ou ação" autocomplete="off" spellcheck="false" aria-label="Busca rápida"><kbd>Esc</kbd></div>
        <div class="rp-lista" role="listbox"></div>
        <div class="rp-rod"><span><kbd>↑</kbd><kbd>↓</kbd> escolher</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span><span class="rp-dica">Ctrl+K abre de qualquer tela</span></div></div>`;
      document.body.appendChild(caixa);
      const q = $('.rp-q', caixa);
      q.oninput = deb(() => monta(q.value), 90);
      q.onkeydown = e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (itens.length) { ativo = (ativo + 1) % itens.length; marca(); } }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (itens.length) { ativo = (ativo - 1 + itens.length) % itens.length; marca(); } }
        else if (e.key === 'Enter') { e.preventDefault(); executa(ativo); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); R.fecha(); }
      };
      caixa.addEventListener('mousedown', e => { if (e.target === caixa) R.fecha(); });
      caixa.addEventListener('mousemove', e => { const b = e.target.closest('.rp-it'); if (b && +b.dataset.i !== ativo) { ativo = +b.dataset.i; marca(false); } });
      caixa.addEventListener('click', e => { const b = e.target.closest('.rp-it'); if (b) executa(+b.dataset.i); });
    }
    if (window.Nav) Nav.fecha();
    Menu.fecha();
    caixa.classList.add('on'); document.body.classList.add('rp-aberta');
    const q = $('.rp-q', caixa); q.value = texto || ''; monta(q.value); q.focus(); q.select();
  };
  /* para a janela de vincular: leis por nome, número ou sigla; e lei + artigo, súmula ou tema */
  R.achaLeis = (t, max) => achaLeis(palavrasBusca(t), max || 60);
  R.destinos = t => irPara(t).filter(x => x.lei);
  R.fecha = function () { if (caixa) caixa.classList.remove('on'); document.body.classList.remove('rp-aberta'); vez++; };
  R.aberta = () => !!(caixa && caixa.classList.contains('on'));

  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#bRapida')) { e.preventDefault(); R.abre(); } });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
      e.preventDefault(); e.stopPropagation();
      if (R.aberta()) R.fecha(); else R.abre();
    }
  }, true);
  return R;
})();
