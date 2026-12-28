/* =====================================================================
   Leis em Tabelas — emendas constitucionais
   - a página "Emendas constitucionais" (#/emendas), dentro de Direito Constitucional: todas as emendas, por data ou por artigo mudado,
     com busca por número, ano, assunto ou artigo ("art. 40", "adct 97");
   - na Constituição, as notas "(Redação dada pela Emenda Constitucional nº 45, de 2004)" viram links para a emenda (com prévia do
     trecho), e cada artigo mostra quantas emendas o mudaram (marca "EC");
   - na emenda, "Art. 40." transcrito é link para o artigo da Constituição; cada artigo da emenda ganha uma rubrica ("Altera a CF...").
   O texto guardado não muda: tudo isso é posto só na hora de mostrar. O que cada emenda muda vem de dados/emendas.json, montado do
   próprio texto dela (js/emendas-mapa.js, ferramentas/emendas.py).
   ===================================================================== */
'use strict';
(function () {
const M = window.EmendasMapa;
const E = window.Emendas = { mapa: {}, por: {} };
E.eh = M.eh;
const rev = id => /^ecr/.test(id), nEC = id => +String(id).replace(/\D/g, '');
const dataDe = id => ((E.mapa[id] || {}).d) || '';
E.sigla = id => (rev(id) ? 'ECR ' : 'EC ') + nEC(id);
/* "EC 45/2004 — Reforma do Judiciário" → "Reforma do Judiciário" (ou o nome que você deu a ela) */
const assunto = l => { const p = String(l.nome).split(/\s+—\s+/); return p.length > 1 ? p.slice(1).join(' — ') : l.nome; };
const ano = l => dataDe(l.id).slice(0, 4) || (String(l.nomeOrig || l.nome).match(/\/(\d{4})/) || ['', ''])[1];
E.lista = () => Object.values(APP.leis).filter(l => E.eh(l.id) && !l.custom).sort((a, b) => rev(a.id) - rev(b.id) || nEC(a.id) - nEC(b.id));

/* ---------- o quadro do que cada emenda muda ---------- */
let pronto = null;
E.carrega = function () {
  if (pronto) return pronto;
  pronto = (async () => {
    let j = null;
    try { const r = await fetch('dados/emendas.json'); if (r.ok) { j = await r.json(); DB.put('kv', 'emendas', j).catch(() => { }); } } catch (e) { }
    if (!j) { try { j = await DB.get('kv', 'emendas'); } catch (e) { } }
    if (!j || !j.ec) { pronto = null; return; }
    E.mapa = j.ec; E.col = j.col; E.por = {};
    Object.entries(j.ec).forEach(([ec, x]) => Object.entries(x.m).forEach(([art, ls]) => ls.forEach(s => {
      const m = /^(.*?)([*~]?)$/.exec(s); (E.por[m[1]] = E.por[m[1]] || []).push({ ec, art, tipo: m[2] });
    })));
    Object.values(E.por).forEach(v => v.sort((a, b) => (dataDe(a.ec) < dataDe(b.ec) ? -1 : dataDe(a.ec) > dataDe(b.ec) ? 1 : nEC(a.ec) - nEC(b.ec))));
  })();
  return pronto;
};
/* a chave de cada linha: "cf:40", "adct:97", "ec41:6" */
const chaves = new WeakMap();
function chavesDe(lei, linhas) {
  let m = chaves.get(linhas); if (m) return m;
  m = new Map(); let adct = false;
  if (lei === 'cf') linhas.forEach(l => {
    if (l.t === 'h') { if (/ATO DAS DISPOSI[ÇC][ÕO]ES/i.test(l.xo || l.x || '')) adct = true; } else if (l.t === 'a') m.set(l.id, (adct ? 'adct:' : 'cf:') + String(l.id).replace(/^ADCT-|~\d+$/g, ''));
  });
  else linhas.forEach(l => { if (l.t === 'a') m.set(l.id, lei + ':' + l.id); });
  chaves.set(linhas, m); return m;
}
const chaveDe = (lei, linhas, id) => (lei === 'cf' || E.eh(lei)) && linhas ? chavesDe(lei, linhas).get(id) || '' : '';
/* endereço de "cf:40", "adct:97" ou "ec41:6" */
const ir = ch => { const [d, a] = ch.split(':'); return d === 'cf' ? '#/lei/cf/' + a : d === 'adct' ? '#/lei/cf/ADCT-' + a : `#/lei/${d}/${a}`; };
const rotN = a => /^\d$/.test(a) ? a + 'º' : /^\d-/.test(a) ? a.replace('-', 'º-') : a;
const ordArt = (a, b) => parseInt(a, 10) - parseInt(b, 10) || (a < b ? -1 : a > b ? 1 : 0);

/* ---------- texto com os links ---------- */
const RX_EC = /(?:Emendas?\s+Constituciona(?:l|is)(\s+de\s+Revis[ãa]o)?|\bE(R)?C(R)?)\s*(?:n\s*[º°o.]*\s*)?(\d{1,3})(?!\d)(?:\s*,?\s*(?:de\s+)?\d[\d.\/º]*\d{2})?/gi;
function linkaNotas(h, chave) {
  return h.replace(/<span class="nt">([^<]*)<\/span>/g, (tudo, nt) => {
    if (!/Emenda|\bECR?\b/i.test(nt)) return tudo;
    return '<span class="nt">' + nt.replace(RX_EC, (t, r1, r2, r3, n) => {
      const id = (r1 || r2 || r3 ? 'ecr' : 'ec') + n; if (!APP.leis[id]) return t;
      const xs = chave ? (E.por[chave] || []).filter(x => x.ec === id) : [];
      const quer = /revogad/i.test(nt) ? '*' : /^\W*vide/i.test(nt) ? '~' : '';
      const x = xs.find(y => y.tipo === quer) || xs.find(y => y.tipo !== '~') || xs[0];
      return `<a class="rem ecl" href="#/lei/${id}${x ? '/' + x.art : ''}"${x ? ` data-cita="${chave}"` : ''}>${t}</a>`;
    }) + '</span>';
  });
}
/* "Art. 40." no começo de cada dispositivo transcrito na emenda */
function linkaRotulos(h) {
  const tr = new Map(M.transcritos(h).map(x => [x.ini, x])); if (!tr.size) return h;
  let i = -1, fora = h.indexOf('<details class="rec">'); if (fora < 0) fora = h.length;
  return h.slice(0, fora).replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi, p => {
    const x = tr.get(++i); if (!x) return p;
    const ch = x.doc + ':' + x.art; if (/^ecr?\d/.test(x.doc) && !APP.leis[x.doc]) return p;
    return p.replace(/^(<p\b[^>]*>(?:\s|<[^>]+>|&quot;|["“”'‘’«])*)(Art\.?\s*\d+\s*[º°o]?(?:-\s?[A-Z]{1,2}(?![a-zà-ú]))?)/, (m, a, r) => `${a}<a class="rem" href="${ir(ch)}">${r}</a>`);
  }) + h.slice(fora);
}
/* linhas pontilhadas do texto transcrito ("Art. 37. ......................"): só o começo aparece; o texto é o mesmo */
const pontos = h => h.includes('.........') ? h.replace(/\.{9,}/g, m => `<span class="pon">${m}</span>`) : h;
E.pontos = pontos;
const vestido = new WeakMap();
E.veste = function (lei, linhas, l, h) {
  if (!h || l.t === 'h') return h || '';
  const g = vestido.get(l); if (g && g.h === h && g.m === E.por) return g.r;
  let r = h;
  if (!/^(?:sc|cesc|rs)/.test(lei) && r.includes('class="nt"')) r = linkaNotas(r, chaveDe(lei, linhas, l.id));
  if (E.eh(lei) && l.t === 'a') r = linkaRotulos(r);
  r = pontos(r);
  vestido.set(l, { h, r, m: E.por }); return r;
};

/* ---------- rubrica dos artigos da emenda: "Altera a CF (arts. 7º e 39)", "Revoga...", "Vigência" ---------- */
const NOME_DOC = d => d === 'cf' ? 'a CF' : d === 'adct' ? 'o ADCT' : 'a ' + E.sigla(d);
const junta = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1];
E.rubrica = function (l, id) {
  const txt = String(l.h || '').replace(/<[^>]+>/g, '').trim();
  if (/^Est[ae]\s+[Ee]menda.{0,40}?\s+entra(?:rá)?\s+em\s+vigor/i.test(txt)) return 'Vigência';
  const xs = M.muda(l.h); if (!xs.length) return (((E.mapa[id] || {}).r) || {})[l.id] || '';      // regra própria: rubrica do quadro (ferramentas/emendas-rubricas.txt)
  const g = new Map(); xs.forEach(x => { const k = (x.rv ? '*' : '') + x.doc; if (!g.has(k)) g.set(k, []); g.get(k).push(rotN(x.art)); });
  const f = rv => { const p = [...g].filter(([k]) => k.startsWith('*') === rv).map(([k, as]) => `${NOME_DOC(k.replace('*', ''))} (${as.length > 3 ? as.length + ' artigos' : (as.length > 1 ? 'arts. ' : 'art. ') + junta(as)})`); return p.length ? (rv ? 'Revoga: ' : 'Altera ') + (rv ? p.map(x => x.replace(/^[ao] /, '')) : p).join(rv ? '; ' : ' e ') : ''; };
  return [f(false), f(true)].filter(Boolean).join('. ');
};
E.rubricas = doc => { if (doc && E.eh(doc.id) && !doc._rub && E.col) { Object.defineProperty(doc, '_rub', { value: 1, enumerable: false }); doc.linhas.forEach(l => { if (l.t === 'a' && !l.rb && !l.rv) { const r = E.rubrica(l, doc.id); if (r) l.rb = r; } }); } return doc; };

/* ---------- cartão da emenda: o que ela muda; anterior e seguinte ---------- */
const listaMuda = id => {
  const por = {}; Object.values((E.mapa[id] || {}).m || {}).flat().forEach(s => { const m = /^([^:]+):(.*?)([*~]?)$/.exec(s); if (m[3] === '~') return; const o = por[m[1]] = por[m[1]] || {}; if (!(m[2] in o) || !m[3]) o[m[2]] = m[3]; });
  const ord = d => d === 'cf' ? 0 : d === 'adct' ? 1 : 2 + nEC(d);
  return Object.keys(por).sort((a, b) => ord(a) - ord(b)).map(d => [d, Object.keys(por[d]).sort(ordArt).map(a => [a, por[d][a]])]);
};
const RDOC = d => d === 'cf' ? 'Constituição' : d === 'adct' ? 'ADCT' : E.sigla(d);
const chips = (id, max) => { let n = 0; return listaMuda(id).map(([d, as]) => { const vis = as.filter(() => n++ < max), resto = as.length - vis.length; if (!vis.length && !resto) return ''; const a = ([x, t]) => `<a href="${ir(d + ':' + x)}"${t === '*' ? ' class="rvg" title="revogado (no todo ou em parte) por esta emenda"' : ''}>${rotN(x)}</a>`; return `<span class="ec-doc"><b>${RDOC(d)}</b>${vis.map(a).join('')}${resto ? `<span class="ec-res" hidden>${as.slice(vis.length).map(a).join('')}</span><button type="button" class="ec-mais" aria-label="Mostrar mais ${resto}">+${resto}</button>` : ''}</span>`; }).join(''); };
E.cab = function (lei) {
  if (!E.eh(lei.id)) return '';
  const ls = E.lista().filter(l => rev(l.id) === rev(lei.id)), i = ls.findIndex(l => l.id === lei.id), a = ls[i - 1], b = ls[i + 1];
  const ch = chips(lei.id, 40);
  const viz = (l, t) => l ? `<a class="bt" href="#/lei/${l.id}" title="${esc(l.nome)}">${t === 'a' ? '‹ ' : ''}${esc(E.sigla(l.id))}${t === 'b' ? ' ›' : ''}</a>` : '';
  return `<div class="ec-cab">${ch ? `<p class="ec-mu"><span class="ec-q">Artigos mudados</span>${ch}</p>` : ''}<p class="ec-viz">${viz(a, 'a')}<a class="bt" href="#/emendas">Todas as emendas</a>${viz(b, 'b')}</p></div>`;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.ec-mais'); if (!b) return;
  const r = b.previousElementSibling; r.hidden = false; b.remove(); if (r.firstElementChild) r.firstElementChild.focus({ preventScroll: true });
});

/* ---------- aba "Estrutura" da emenda: os artigos por função e, nos que alteram, cada dispositivo transcrito ---------- */
E.estrutura = function (lei, arts, lk) {
  const gs = [['Alterações no texto constitucional', []], ['Regras próprias da emenda', []], ['Revogações', []], ['Vigência', []], ['Artigos revogados', []]];
  arts.forEach(l => {
    if (l.rv) { gs[4][1].push(lk(l)); return; }
    const txt = String(l.h || '').replace(/<[^>]+>/g, '').trim(); if (/^Est[ae]\s+[Ee]menda.{0,40}?\s+entra(?:rá)?\s+em\s+vigor/i.test(txt)) { gs[3][1].push(lk(l)); return; }
    const tr = M.transcritos(l.h), mu = M.muda(l.h); if (!mu.length) { gs[1][1].push(lk(l)); return; }
    if (!tr.length) { gs[mu.every(x => x.rv) ? 2 : 0][1].push(lk(l)); return; }
    const vis = new Set(), ls = tr.filter(x => { const k = x.doc + ':' + x.art; return !vis.has(k) && vis.add(k); });
    gs[0][1].push(lk(l) + (ls.length > 1 ? `<div class="ec-tre">${ls.map(x => `<a href="#/lei/${lei}/${encodeURIComponent(l.id)}" data-cita="${x.doc}:${x.art}" title="Ir ao trecho desta emenda que trata do artigo">${x.doc === 'cf' ? 'CF' : x.doc === 'adct' ? 'ADCT' : E.sigla(x.doc)}, art. ${rotN(x.art)}</a>`).join('')}</div>` : ''));
  });
  return gs.filter(g => g[1].length).map(g => `<details class="n3" open><summary>${g[0]}</summary><div>${g[1].join('')}</div></details>`).join('');
};

/* ---------- marca "EC" no artigo da Constituição (ou de outra emenda) ---------- */
const mudaram = ch => { const v = new Set(); return (E.por[ch] || []).filter(x => x.tipo !== '~' && APP.leis[x.ec] && !v.has(x.ec) && v.add(x.ec)); };
E.selo = function (l) {
  if (!APP.lei || APP.lei.virtual) return '';
  const ch = chaveDe(APP.lei.id, APP.lei.linhas, l.id); if (!ch) return '';
  const n = mudaram(ch).length; if (!n) return '';
  const t = `${n} ${n > 1 ? 'emendas mudaram' : 'emenda mudou'} este artigo — passe o mouse (ou toque) para ver`;
  return `<button type="button" class="ecb" data-ch="${esc(ch)}" title="${t}" aria-label="${t}">EC ${n}</button>`;
};
/* o trecho da emenda que trata de um artigo ("cf:40"): os parágrafos transcritos; null se ela o muda sem transcrever */
E.trecho = function (h, ch) {
  const ps = M.paragrafos(h), tr = M.transcritos(h).filter(x => x.doc + ':' + x.art === ch); if (!tr.length || ps.length < 3) return null;
  return tr.flatMap(x => ps.slice(x.ini, x.fim)).map(p => `<p>${p.html}</p>`).join('');
};
const pop = document.createElement('div'); pop.id = 'epop'; pop.className = 'vidro'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Emendas que mudaram o artigo');
document.body.appendChild(pop);
let de = null, fixo = false, tAbre = null, tFecha = null;
const fecha = () => { pop.classList.remove('on'); de = null; fixo = false; };
function posiciona(b) {
  const r = b.getBoundingClientRect(), w = Math.min(560, innerWidth - 16); pop.style.width = w + 'px';
  let x = r.right + 8; if (x + w > innerWidth - 8) x = Math.max(8, innerWidth - w - 8);
  pop.style.left = x + 'px'; pop.style.top = Math.max(8, Math.min(r.top - 10, innerHeight - pop.offsetHeight - 8)) + 'px';
}
function abre(b, fixar) {
  const ch = b.dataset.ch, xs = mudaram(ch); if (!xs.length) return;
  clearTimeout(tFecha); de = b; fixo = !!fixar;
  const arts = ec => E.por[ch].filter(x => x.ec === ec && x.tipo !== '~');
  const [d, a] = ch.split(':');
  pop.innerHTML = `<div class="vp-cab"><span>${xs.length > 1 ? xs.length + ' emendas mudaram' : 'Uma emenda mudou'} o art. ${rotN(a)}${d === 'adct' ? ' do ADCT' : d === 'cf' ? ' da Constituição' : ' da ' + E.sigla(d)}</span><button class="vp-x" title="Fechar" aria-label="Fechar">×</button></div>` +
    xs.slice().reverse().map(x => { const as = arts(x.ec), l = APP.leis[x.ec]; return `<details class="ec-d" data-ec="${x.ec}"><summary><b>${esc(E.sigla(x.ec))}/${esc(ano(l))}</b> ${esc(assunto(l))}<small>${dataBR(dataDe(x.ec))}</small></summary><div class="ec-tr" data-arts="${esc(as.map(y => y.art).join(' '))}"><p class="mini">Carregando…</p></div></details>`; }).join('');
  pop.classList.add('on'); pop.scrollTop = 0; posiciona(b);
}
pop.addEventListener('toggle', async e => {
  const d = e.target; if (!d.matches || !d.matches('details.ec-d') || !d.open || d.dataset.ok) return;
  fixo = true; d.dataset.ok = 1; const box = d.querySelector('.ec-tr'), ch = de ? de.dataset.ch : '', ec = d.dataset.ec;
  try {
    const doc = await APP.docDe(ec);
    box.innerHTML = box.dataset.arts.split(' ').filter((x, i, v) => v.indexOf(x) === i).map(art => {
      const l = doc.linhas.find(y => y.id === art); if (!l) return '';
      return `<a class="vp-de" href="#/lei/${ec}/${encodeURIComponent(art)}" data-cita="${esc(ch)}">${esc(E.sigla(ec))}, ${esc(String(l.r).replace(/^A/, 'a'))} ↗</a><div class="vp-cel">${pontos(E.trecho(l.h, ch) || String(l.h).replace(/<details class="rec">[\s\S]*?<\/details>/g, ''))}</div>`;
    }).join('') || '<p class="mini">Não achei o trecho.</p>';
  } catch (er) { delete d.dataset.ok; box.innerHTML = `<p class="mini">Não foi possível abrir o texto agora (${esc(er.message || 'erro')}).</p>`; }
  if (de) posiciona(de);
}, true);
document.addEventListener('mouseover', e => {
  const t = e.target; if (!t.closest) return; const b = t.closest('#tab .ecb');
  if (b && matchMedia('(hover:hover)').matches) { clearTimeout(tFecha); if (de !== b && !fixo) { clearTimeout(tAbre); tAbre = setTimeout(() => { if (b.matches(':hover')) abre(b, false); }, 160); } return; }
  if (t.closest('#epop')) { clearTimeout(tFecha); return; }
  clearTimeout(tAbre); if (de && !fixo) { clearTimeout(tFecha); tFecha = setTimeout(fecha, 300); }
});
document.addEventListener('click', e => {
  const t = e.target; if (!t.closest) return;
  const c = t.closest('a[data-cita]'); if (c && !(e.ctrlKey || e.metaKey || e.shiftKey)) alvo = { h: c.getAttribute('href'), ch: c.dataset.cita, t: Date.now() };
  const b = t.closest('#tab .ecb');
  if (b) { e.preventDefault(); e.stopPropagation(); if (de === b && fixo) fecha(); else abre(b, true); return; }
  if (t.closest('#epop .vp-x')) { fecha(); return; }
  if (t.closest('#epop')) { if (t.closest('a')) setTimeout(fecha, 0); else fixo = true; return; }
  if (de && !t.closest('#lpop')) fecha();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && de) fecha(); });
window.addEventListener('hashchange', fecha);
window.addEventListener('scroll', () => { if (de && !fixo) fecha(); }, { passive: true });

/* ---------- link para um trecho: abre a emenda com o trecho no alto, e não no começo do artigo ---------- */
let alvo = null;
E.mira = function (row) {
  const a = alvo; if (!a || !row || Date.now() - a.t > 20000 || !APP.lei) return null;
  if (decodeURIComponent(a.h) !== `#/lei/${APP.lei.id}/${row.dataset.k}`) return null;
  alvo = null;
  const l = APP.lei.linhas.find(x => x.id === row.dataset.k), x = l && M.transcritos(l.h).find(y => y.doc + ':' + y.art === a.ch); if (!x) return null;
  Folga.enche(row);
  const p = [...row.querySelectorAll('.c.txt p')].filter(q => !q.closest('details'))[x.ini]; if (!p) return null;
  document.querySelectorAll('.ec-alvo').forEach(x => x.classList.remove('ec-alvo')); void p.offsetWidth; p.classList.add('ec-alvo'); return p;
};

/* ---------- a pasta "Emendas constitucionais" nas listas da disciplina ---------- */
/* { ls: as outras leis; em: as emendas } — a pasta só existe onde há muitas (Direito Constitucional) */
E.separa = function (ls) {
  const em = ls.filter(l => E.eh(l.id) && !l.custom); if (em.length < 10) return { ls, em: [] };
  return { ls: ls.filter(l => !E.eh(l.id) || l.custom), em: em.sort((a, b) => rev(a.id) - rev(b.id) || nEC(a.id) - nEC(b.id)) };
};
E.conta = ls => { const s = E.separa(ls); return s.em.length ? `${s.ls.length} norma${s.ls.length === 1 ? '' : 's'} e ${s.em.length} emendas` : ''; };
/* lugar da pasta: logo depois da Constituição */
E.lugar = ls => { const i = ls.findIndex(l => l.id === 'cf'); return i < 0 ? 0 : i + 1; };
/* (sem os números da ementa: "ec 103" não é a que "altera o art. 103") */
E.nomeBusca = l => semAcento(`${l.nome} ${E.sigla(l.id)} emenda constitucional ${rev(l.id) ? 'de revisao ' : ''}${l.id} ${(l.ementa || '').replace(/\d+/g, ' ')}`);

/* ---------- a página ---------- */
/* o que se procura: "45", "ec 45", "2019", "precatórios", "art. 40", "cf 5", "adct 97" */
function filtro(q) {
  const t = semAcento(q).replace(/\s+/g, ' ').trim(); if (!t) return null;
  let m;
  if ((m = t.match(/^(?:art(?:igo)?s?\.?\s*|cf\s*(?:art\.?\s*)?)(\d{1,3})\s*[ºo]?(?:\s*-\s*([a-z]{1,2}))?(?:\s*,?\s*(?:d[aoe]\s+)?(adct|cf|constituicao)?)?$/))) { const a = m[1] + (m[2] ? '-' + m[2].toUpperCase() : ''), dc = m[3] === 'adct' ? ['adct'] : m[3] || /^cf/.test(t) ? ['cf'] : ['cf', 'adct']; return { arts: dc.map(d => d + ':' + a) }; }
  if ((m = t.match(/^(\d{1,3})\s*[ºo]?\s*-\s*([a-z]{1,2})$/))) { const n = m[1] + '-' + m[2].toUpperCase(); return { arts: ['cf:' + n, 'adct:' + n] }; }
  if ((m = t.match(/^adct\s*,?\s*(?:art\.?\s*)?(\d{1,3})\s*[ºo]?(?:\s*-\s*([a-z]{1,2}))?$/))) return { arts: ['adct:' + m[1] + (m[2] ? '-' + m[2].toUpperCase() : '')] };
  if ((m = t.match(/^(?:(ecr)|ec|emenda(?:\s+constitucional)?(?:\s+n[º.o]*)?)?\s*(\d{1,3})$/))) return { num: +m[2], rev: !!m[1], ps: palavrasBusca(t) };
  return { ps: palavrasBusca(t) };
}
const casa = (l, f) => {
  if (!f) return true;
  if (f.arts) return f.arts.some(c => (E.por[c] || []).some(x => x.ec === l.id && x.tipo !== '~'));
  if (f.num != null) return nEC(l.id) === f.num && (!f.rev || rev(l.id));
  return casaPalavras((E.nomeBusca(l) + ' ' + semAcento(l.epi || '')).replace(/\./g, ''), f.ps);
};
const PERIODOS = [[2020, 2029], [2010, 2019], [2000, 2009], [1990, 1999]];
let ordem = 'novas';
const item = l => {
  const r = APP.resumo[l.id] || {}, pct = r.n ? Math.round(100 * r.e / r.n) : 0, ch = chips(l.id, 16), d = dataDe(l.id);
  return `<article class="ec-it" data-id="${l.id}"><a class="ec-n" href="#/lei/${l.id}"><b>${esc(E.sigla(l.id))}</b><small>${d ? dataBR(d) : esc(ano(l))}</small></a>
    <div class="ec-c"><a class="ec-t" href="#/lei/${l.id}">${esc(assunto(l))}</a><p class="ec-em">${esc(l.ementa || '')}</p>${ch ? `<p class="ec-mu">${ch}</p>` : ''}</div>
    <span class="ec-pg">${l.n} art.${r.a ? '<br>' + r.a + ' anotado' + (r.a > 1 ? 's' : '') : ''}${pct ? '<br>' + pct + '% estudado' : ''}</span></article>`;
};
function porData(f) {
  const ls = E.lista().filter(l => casa(l, f)), em = ls.filter(l => !rev(l.id)), rv = ls.filter(l => rev(l.id));
  if (ordem === 'novas') { em.reverse(); }
  const gs = (ordem === 'novas' ? PERIODOS : PERIODOS.slice().reverse()).map(([a, b]) => [a, b, em.filter(l => +ano(l) >= a && +ano(l) <= b)]).filter(x => x[2].length);
  const sec = (id, t, xs) => `<section class="cartao ec-sec" id="ec-${id}"><h2>${t} <small>${xs.length}</small></h2>${xs.map(item).join('')}</section>`;
  const anos = E.lista().filter(l => !rev(l.id)).map(l => +ano(l)), ini = Math.min(...anos), fim = Math.max(...anos), tit = (a, b) => `${Math.max(a, ini)} a ${Math.min(b, fim)}`;
  return { n: ls.length, h: gs.map(([a, b, xs]) => sec(a, tit(a, b), xs)).join('') + (rv.length ? sec('rev', 'Emendas de revisão (1994)', rv) : '') };
}
function porArtigo(f) {
  const docs = { cf: 'Constituição', adct: 'Ato das Disposições Constitucionais Transitórias', ec: 'Outras emendas' }; let n = 0, h = '';
  Object.entries(docs).forEach(([d, nome]) => {
    const ks = Object.keys(E.por).filter(k => (d === 'ec' ? /^ec/.test(k) : k.startsWith(d + ':'))).filter(k => !f || (f.arts ? f.arts.includes(k) : mudaram(k).some(x => casa(APP.leis[x.ec], f))));
    ks.sort((a, b) => { const [x, y] = a.split(':'), [z, w] = b.split(':'); return nEC(x) - nEC(z) || ordArt(y, w); });
    const ls = ks.map(k => { const xs = mudaram(k).filter(x => !f || f.arts || casa(APP.leis[x.ec], f)); if (!xs.length) return ''; n++; const [x, a] = k.split(':'); return `<div class="ec-ar"><a class="ec-an" href="${ir(k)}">${d === 'ec' ? esc(E.sigla(x)) + ', art. ' : 'Art. '}${rotN(a)}</a><span class="ec-es">${xs.map(y => `<a href="#/lei/${y.ec}/${encodeURIComponent(y.art)}" data-cita="${k}" title="${esc(APP.leis[y.ec].nome)}"${y.tipo === '*' ? ' class="rvg"' : ''}>${esc(E.sigla(y.ec))}<small>/${esc(ano(APP.leis[y.ec]))}</small></a>`).join('')}</span></div>`; }).filter(Boolean);
    if (ls.length) h += `<section class="cartao ec-sec" id="ec-${d}"><h2>${nome} <small>${ls.length} artigo${ls.length > 1 ? 's' : ''}</small></h2>${ls.join('')}</section>`;
  });
  return { n, h };
}
E.pagina = async function (q) {
  APP.limpaTopo();
  const arts = /^:artigos/.test(q || ''), txt = arts ? String(q).replace(/^:artigos\/?/, '') : String(q || '');
  $('#tTit').textContent = 'Emendas constitucionais'; document.title = 'Emendas constitucionais — Leis em Tabelas';
  if (window.Nav) Nav.atualiza({ pag: 'emendas', g: 'publico' });
  await E.carrega();
  if (!/^#\/emendas/.test(location.hash)) return;
  const todas = E.lista(), nE = todas.filter(l => !rev(l.id)).length, nR = todas.length - nE;
  let e = 0, n = 0; todas.forEach(l => { const r = APP.resumo[l.id] || {}; e += r.e || 0; n += l.n || 0; }); const pct = n ? Math.round(100 * e / n) : 0;
  const d = APP.discDe('constitucional') || { nome: 'Direito Constitucional', cor: '#22407a' };
  $('#main').innerHTML = `<div id="ecPag" style="--dc:${d.cor}"><section class="gcab" style="--gc:${d.cor}"><div class="gcab-t"><h1>Emendas constitucionais</h1>
      <p>${nE} emendas e ${nR} emendas de revisão · ${n.toLocaleString('pt-BR')} artigos · texto do Portal da Legislação de ${dataBR(E.col || '')}${pct ? ' · ' + pct + '% estudado' : ''}</p></div>
      <input type="search" id="qEC" placeholder="Número, ano, assunto ou artigo (ex.: 45, art. 40, ADCT 97)" autocomplete="off" value="${esc(txt)}"></section>
    <div class="ec-barra vidro"><div class="ec-abas" role="tablist"><button type="button" role="tab" data-v="data" aria-selected="${!arts}">Por data</button><button type="button" role="tab" data-v="artigos" aria-selected="${arts}">Por artigo mudado</button></div>
      <nav class="ec-salta" aria-label="Ir para"></nav>${arts ? '' : `<button type="button" class="bt ec-ord">${ordem === 'novas' ? 'Mais novas primeiro' : 'Mais antigas primeiro'}</button>`}</div>
    <div id="ecLista"></div></div>`;
  const inp = $('#qEC'), box = $('#ecLista');
  const desenha = () => {
    const f = filtro(inp.value), r = (arts ? porArtigo : porData)(f);
    box.innerHTML = r.h || `<p class="cartao ec-nada">Nenhuma emenda encontrada para “${esc(inp.value.trim())}”.</p>`;
    $('.ec-salta').innerHTML = $$('.ec-sec', box).map(s => `<a href="#" data-i="${s.id}">${esc(s.querySelector('h2').firstChild.textContent.trim().replace(/^Ato das.*/, 'ADCT').replace(/^Emendas de revisão.*/, 'Revisão'))} <small>${esc((s.querySelector('h2 small').textContent.match(/\d+/) || [''])[0])}</small></a>`).join('');
  };
  desenha();
  inp.oninput = deb(() => { if (!inp.isConnected) return; desenha(); const v = inp.value.trim(); history.replaceState(history.state, '', '#/emendas' + (arts ? '/:artigos' : '') + (v ? '/' + encodeURIComponent(v) : '')); }, 140);
  inp.onkeydown = ev => { if (ev.key === 'Enter') { const a = box.querySelector(arts ? '.ec-an' : '.ec-t'); if (a && inp.value.trim()) location.hash = a.getAttribute('href'); } };
  $$('.ec-abas button').forEach(b => b.onclick = () => { const v = inp.value.trim(); location.hash = '#/emendas' + (b.dataset.v === 'artigos' ? '/:artigos' : '') + (v ? '/' + encodeURIComponent(v) : ''); });
  const o = $('.ec-ord'); if (o) o.onclick = () => { ordem = ordem === 'novas' ? 'antigas' : 'novas'; o.textContent = ordem === 'novas' ? 'Mais novas primeiro' : 'Mais antigas primeiro'; desenha(); };
  $('.ec-salta').onclick = ev => { const a = ev.target.closest('a'); if (!a) return; ev.preventDefault(); const s = document.getElementById(a.dataset.i); if (s) scrollTo({ top: s.getBoundingClientRect().top + scrollY - $('.ec-barra').getBoundingClientRect().height - parseInt(getComputedStyle(document.documentElement).getPropertyValue('--topo')) - 14, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  window.scrollTo(0, 0);
  if (window.Lugar) Lugar.volta(Lugar.doHistorico());
};
})();
