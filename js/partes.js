/* Leis em Tabelas — funções puras usadas pela página e pelo trabalhador em segundo plano (js/fundo-w.js):
   impressões digitais, divisão das anotações de uma lei em pedaços (para juntar as mudanças de dois aparelhos)
   e a extração dos vínculos (links para artigos). */
'use strict';
(function (G) {
const P = {};
P.hash = t => { let h = 2166136261; t = String(t || ''); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };

/* ---------- juntar as mudanças dos dois aparelhos ----------
   Cada registro vira pedaços pequenos (uma célula, uma estrela, uma etiqueta, um título...). Comparando com a
   última versão sincronizada (guardada como "impressões" de cada pedaço), cada pedaço fica com quem o mudou;
   se os dois mudaram o mesmo pedaço, fica o mais novo e o outro vai para "versões substituídas". */
const SEP = '\u0001';
const MAPAS_UD = ['est', 'hl', 'mapas', 'alt', 'sp', 'st', 'orf', 'pk', 'hd', 'rt', 'tg'];
const CFG_MAPAS = ['disc', 'leiDisc', 'leiEd', 'gNome', 'pacotes'];
P.SO_AQUI = ['fs', 'sumW', 'voz', 'tema', 'bk', 'mudou', 'regT'];      // configurações deste aparelho (não vão para o Drive)
P.unidades = function (tipo, u) {
  const m = new Map(); if (!u) return m;
  if (tipo === 'ud') {
    Object.entries(u.c || {}).forEach(([k, cols]) => Object.entries(cols || {}).forEach(([col, v]) => m.set('c' + SEP + k + SEP + col, v)));
    MAPAS_UD.forEach(f => Object.entries(u[f] || {}).forEach(([k, v]) => m.set(f + SEP + k, v)));
    (u.ins || []).forEach(x => m.set('ins' + SEP + x.id, x));
    (u.hn || []).forEach(x => m.set('hn' + SEP + x.id, x));
    Object.keys(u).forEach(f => { if (!['c', 'ins', 'hn', 't'].includes(f) && !MAPAS_UD.includes(f)) m.set('$' + f, u[f]); });
  } else {
    Object.entries(u).forEach(([k, v]) => {
      if (P.SO_AQUI.includes(k)) return;
      if (CFG_MAPAS.includes(k) && v && typeof v === 'object' && !Array.isArray(v)) Object.entries(v).forEach(([kk, vv]) => m.set(k + SEP + kk, vv));
      else if (k === 'custom' && Array.isArray(v)) v.forEach(x => m.set('custom' + SEP + x.id, x));
      else m.set('$' + k, v);
    });
  }
  return m;
};
P.deUnidades = function (tipo, m, novo) {
  if (tipo === 'ud') {
    const u = novo || { c: {}, ins: [], hn: [] };
    for (const [ch, v] of m) {
      const p = ch.split(SEP);
      if (p[0] === 'c') (u.c[p[1]] = u.c[p[1]] || {})[p[2]] = v;
      else if (MAPAS_UD.includes(p[0])) (u[p[0]] = u[p[0]] || {})[p[1]] = v;
      else if (p[0] === 'ins') u.ins.push(v);
      else if (p[0] === 'hn') u.hn.push(v);
      else if (ch[0] === '$') u[ch.slice(1)] = v;
    }
    return u;
  }
  const c = { custom: [] }; CFG_MAPAS.forEach(k => { c[k] = {}; });
  for (const [ch, v] of m) { const p = ch.split(SEP); if (p.length > 1) { if (p[0] === 'custom') c.custom.push(v); else c[p[0]][p[1]] = v; } else c[ch.slice(1)] = v; }
  return c;
};
const H = v => P.hash(JSON.stringify(v === undefined ? null : v));
P.impressoes = m => { const o = {}; m.forEach((v, k) => { o[k] = H(v); }); return o; };
P.junta = function (mL, mR, base, localMaisNovo, perdidos) {
  const out = new Map();
  for (const k of new Set([...mL.keys(), ...mR.keys()])) {
    const l = mL.get(k), r = mR.get(k);
    const hl = l === undefined ? null : H(l), hr = r === undefined ? null : H(r), hb = base[k] === undefined ? null : base[k];
    let v;
    if (hl === hr) v = l;
    else if (hl === hb) v = r;                       // só o outro aparelho mudou
    else if (hr === hb) v = l;                       // só este mudou
    else { v = localMaisNovo ? l : r; perdidos.push([k, localMaisNovo ? r : l]); }   // os dois mudaram: fica o mais novo
    if (v !== undefined) out.set(k, v);
  }
  return out;
};

/* ---------- vínculos ---------- */
const RX_LINK = /<a\b[^>]*?href="#\/lei\/([^"\/?#]+)(?:\/([^"]*))?"[^>]*>([\s\S]*?)<\/a>/gi;
P.chave = (lei, art) => lei + SEP + (art || '');
P.decod = s => { try { return decodeURIComponent(s || ''); } catch (e) { return s || ''; } };
/* links de um registro de dados do usuário (uma lei ou uma tabela por tema); com "cache", só relê a célula que mudou */
P.vinculos = function (lei, ud, cache) {
  const out = [];
  Object.entries((ud && ud.c) || {}).forEach(([k, cols]) => {
    Object.entries(cols || {}).forEach(([col, h]) => {
      if (typeof h !== 'string') return;
      const cc = k + SEP + col, g = cache && cache.get(cc);
      if (g && g[0] === h) { for (const x of g[1]) out.push(x); return; }
      const aqui = [];
      if (h.indexOf('#/lei/') >= 0) {
        RX_LINK.lastIndex = 0; let m; const vistos = new Set();
        while ((m = RX_LINK.exec(h))) {
          const alvo = m[1], art = P.decod(m[2]);
          if (alvo === lei && art === k) continue;           // link para o próprio artigo
          const ch = P.chave(alvo, art); if (vistos.has(ch)) continue; vistos.add(ch);
          aqui.push([k, col, alvo, art, m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)]);
        }
      }
      if (cache) cache.set(cc, [h, aqui]);
      for (const x of aqui) out.push(x);
    });
  });
  return out;
};
P.etiquetas = ud => { const o = {}; Object.entries((ud && ud.tg) || {}).forEach(([k, ts]) => { if (ts && ts.length) o[k] = ts.slice(); }); return o; };
P.gz = async obj => new Response(new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'))).blob();
P.ungz = async blob => JSON.parse(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text());
G.Partes = P;
})(typeof self !== 'undefined' ? self : globalThis);
