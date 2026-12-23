/* Leis em Tabelas — o que cada emenda constitucional muda: lê o texto da emenda e diz, artigo por artigo, que dispositivos da
   Constituição, do ADCT ou de outra emenda ela altera, acrescenta ou revoga. Usado na página (js/emendas.js) e na montagem
   do quadro (ferramentas/emendas.py → dados/emendas.json). */
'use strict';
(function (G) {
  const M = {};
  const semTags = h => String(h || '').replace(/<details class="rec">[\s\S]*?<\/details>/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\u00a0/g, ' ');
  M.eh = id => /^ecr?\d+$/.test(id || '');
  const num = (n, s) => String(parseInt(n.replace(/\./g, ''), 10)) + (s ? '-' + s.toUpperCase() : '');
  /* rótulo de artigo transcrito, no começo do parágrafo: "Art. 40., “Art. 103-B., Art. 72. (sem aspas, ECR 1) */
  const RX_ROT = /^[\s]*(["“”'‘’«]?)[\s]*Art\.?[\s]*(\d{1,3})(?:[\s]*[º°o.])?(?:[-–]\s?([A-Z]{1,2})(?![a-zà-úA-Z]))?/;
  const RX_DOC = /Emendas?\s+(?:Constituciona(?:l|is)|à\s+Constituição)(?:\s+de\s+Revisão)?\s*(?:n\s*[.º°o]*\s*)?(\d+)|(Ato\s+das\s+Disposi[çc][õo]es|\bADCT\b)|(Constitui[çc][ãa]o|texto\s+permanente)/gi;
  /* documento da primeira menção: 'cf', 'adct', 'ecN' ou '' */
  const docs = t => { const out = []; let m; RX_DOC.lastIndex = 0; while ((m = RX_DOC.exec(t))) out.push({ i: m.index, d: m[1] ? (/Revis/i.test(m[0]) ? 'ecr' : 'ec') + m[1] : m[2] ? 'adct' : 'cf' }); return out; };
  M.docDe = t => { const d = docs(t); return d.length ? d[0].d : ''; };
  /* parágrafos do artigo */
  const paragrafos = h => { const out = []; const rx = /<p\b[^>]*>([\s\S]*?)<\/p>/gi; let m; const s = String(h || '').replace(/<details class="rec">[\s\S]*?<\/details>/g, ''); while ((m = rx.exec(s))) out.push({ html: m[1], t: semTags(m[1]) }); return out; };
  M.paragrafos = paragrafos;
  const RX_ALTERA = /(?:passam?\s+a|vigora|acrescid|acrescent|acresc[ae]|reda[çc][ãa]o|altera|inclu|insere|d[áa]-se|enumerad)/i;
  /* fim da frase que abre a transcrição: ":" (e, depois dele, nada, ou só a marca "Vigência") */
  const abre = t => /[:.]\s*(?:\(?\s*(?:Vig[êe]ncia|Produ[çc][ãa]o de efeitos?)\s*\)?\s*)*$/.test(t);
  /* dispositivos transcritos num artigo da emenda: [{ doc:'cf'|'adct'|'ecN', art, ini, fim }] (ini e fim: parágrafos) */
  M.transcritos = function (h) {
    const ps = paragrafos(h), out = []; let alvo = '', aberto = null;
    ps.forEach((p, i) => {
      const m = p.t.match(RX_ROT);
      if (m && i > 0) { if (aberto) aberto.fim = i; aberto = { doc: alvo || 'cf', art: num(m[2], m[3]), ini: i, fim: ps.length }; out.push(aberto); return; }
      /* frase da própria emenda ("O Ato das Disposições... passa a vigorar...:"): muda o texto que se altera */
      if (RX_ALTERA.test(p.t) && !/^\s*["“]/.test(p.t) && !/\(NR\)|["”]\s*$/.test(p.t) && (i === 0 || /:\s*$/.test(p.t.trim()) && !/^\s*(?:§|[IVXLC]+\s*[-–]|[a-z]\))/.test(p.t)) && (i === 0 || abre(p.t))) {
        const d = /Constitui[çc][ãa]o\s+Federal,\s+(?:nas\s+Disposi[çc][õo]es\s+(?:Constitucionais\s+)?Transit|no\s+Ato\s+das\s+Disposi)/i.test(p.t) ? 'adct' : M.docDe(p.t); if (d) { if (aberto) { aberto.fim = i; aberto = null; } alvo = d; }
      }
    });
    return out;
  };
  const N = '(\\d{1,3})\\s*[º°o]?(?:-\\s?([A-Z]{1,2})(?![A-Za-zà-ú]))?';
  /* o que a emenda revoga ou muda sem transcrever ("Fica revogado o art. 171 da Constituição Federal", "É acrescentada a expressão ...
     no art. 50", "Inclui o art. 74 no ADCT", "Prorrogam-se ... a que se refere o art. 79"): [{ doc, art, rv? }] */
  const RX_REVOGA = /^\s*(?:§\s*\d+[º°]?\s*)?(?:Ficam?\s+(?:tamb[ée]m\s+)?revogad|S[ãa]o\s+revogad|É\s+revogad|Revoga)/i;
  const RX_MEXE = /^\s*(?:(?:É|S[ãa]o|Ficam?)\s+(?:acrescid|acrescentad|inclu[íi]d|substitu[íi]d|suprimid|alterad)|Inclui|Acrescent|Prorroga(?:m-se|-se|m)|N[oa]\s+art.{0,40}\s(?:fica|é)\s+(?:substitu|suprim|acresc))/i;
  M.citados = function (h) {
    const ps = paragrafos(h); if (!ps.length) return [];
    const cab = ps[0].t, rv = RX_REVOGA.test(cab); if (!rv && !RX_MEXE.test(cab) && !(/passam?\s+a\s+vigorar|seguintes?\s+(?:nova\s+)?reda[çc]|nova\s+reda[çc]/i.test(cab) && (/:/.test(cab.slice(-24)) && abre(cab) || /reda[çc][ãa]o\s*$/i.test(cab)))) return [];
    /* prorrogação: só a primeira frase até "e, igualmente" (o resto cita uma lei) */
    const T = rv ? ps.map(p => p.t).join('\n') : cab.split(/\s+e,\s+igualmente/)[0], out = [];
    const ds = docs(T), rx = new RegExp('\\barts?\\.?\\s*' + N + '((?:\\s*(?:,|e|a)\\s*' + N + '(?!\\d))*)', 'gi'); let m;
    const aspas = []; { const ra = /["“][^"”\n]*["”]/g; let q; while ((q = ra.exec(T))) if (q[0].length > 6) aspas.push([q.index, q.index + q[0].length]); }
    while ((m = rx.exec(T))) {
      if (aspas.some(([a, b]) => m.index > a && m.index < b)) continue;
      const fim = m.index + m[0].length, seg = (T.slice(fim).match(/^[^;\n]*/) || [''])[0];
      /* "do art. 2º desta Emenda", "do art. 14 da Lei nº...": não é da Constituição */
      if (/^[^;\n]{0,30}?\b(?:d[ae]st[ae]\s+(?:Emenda|artigo)|da\s+(?:Lei|Medida)|do\s+Decreto)/i.test(seg)) continue;
      /* o documento citado depois, no mesmo item; senão, o do começo da lista ("dispositivos da Constituição Federal: a) ...; b) ...") */
      const dep = ds.find(x => x.i >= fim - 1 && x.i < fim + seg.length), ant = ds.filter(x => x.i < m.index).pop();
      const doc = (dep || ant || ds[0] || { d: 'cf' }).d;
      const poe = (n, s) => out.push(rv ? { doc, art: num(n, s), rv: 1 } : { doc, art: num(n, s) });
      poe(m[1], m[2]);
      /* "os arts. 155, II, e §§ 2º a 5º, 156, III, e § 3º, 158, IV, ..., e 161, I, da Constituição" (EC 132, art. 22): os números soltos */
      if (rv && /^arts/i.test(m[0]) && /^\s*,\s*(?:[IVXLC]+|§)/.test(seg)) seg.split(',').forEach(x => { const q = x.match(/^\s*(?:e\s+)?(\d{1,3})(?:-([A-Z]))?(?:\s+d[oa]\b.*)?$/); if (q) poe(q[1], q[2]); });
      if (m[3]) { const rn = new RegExp('(,|e|a)\\s*' + N, 'gi'); let k, a0 = parseInt(m[1], 10); while ((k = rn.exec(m[3]))) { if (k[1].toLowerCase() === 'a' && !k[3]) for (let j = a0 + 1; j < +k[2]; j++) poe(String(j)); poe(k[2], k[3]); a0 = +k[2]; } }
    }
    return out;
  };
  /* tudo o que um artigo da emenda muda, sem repetir: [{ doc, art, rv?, ini?, fim? }] */
  M.muda = function (h) {
    const tr = M.transcritos(h), out = [], vis = new Set();
    tr.forEach(x => { const k = x.doc + ':' + x.art; if (!vis.has(k)) { vis.add(k); out.push(x); } });
    M.citados(h).forEach(x => { const k = x.doc + ':' + x.art; if (!vis.has(k) && (x.rv || !tr.length)) { vis.add(k); out.push(x); } });
    return out;
  };
  G.EmendasMapa = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof window !== 'undefined' ? window : globalThis);
