/* =====================================================================
   Leitura das tabelas do TJSC em PDF (IRDR-COMPLETA e IAC-COMPLETA, do
   NUGEPNAC): cada linha da tabela vira um tema, pela posição das palavras
   nas colunas e pelas linhas horizontais que separam os temas.
   Usa o pdf.js (pasta vendor/pdfjs). É a mesma regra do script que montou
   o pacote; os testes comparam as duas leituras.
   ===================================================================== */
(function (raiz) {
  'use strict';
  const CAMPOS = ['tema', 'proc', 'questao', 'sit', 'susp', 'orgao', 'relator', 'tese', 'materia'];
  /* limites das colunas (pontos, da esquerda): o NUGEPNAC usa o mesmo modelo em todas as páginas */
  const BORDAS = { irdr: [55, 132, 300, 351, 518, 578, 638, 914], iac: [87, 163, 358, 416, 542, 605, 657, 880] };

  const mul = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3], m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5]];

  /* linhas horizontais largas (separam o cabeçalho e os temas), em y a partir do topo */
  function linhas(pdfjs, ol, H) {
    const O = pdfjs.OPS, PINTA = new Set([O.fill, O.eoFill, O.fillStroke, O.eoFillStroke, O.stroke, O.closeStroke]);
    let ctm = [1, 0, 0, 1, 0, 0], ult = null; const pilha = [], ys = [];
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      if (fn === O.save) pilha.push(ctm);
      else if (fn === O.restore) ctm = pilha.pop() || ctm;
      else if (fn === O.transform) ctm = mul(a, ctm);
      else if (fn === O.constructPath) ult = a;
      else if (PINTA.has(fn) && ult) {
        const mm = ult[2]; ult = null;
        if (!mm || mm.length < 4) continue;
        const pt = (x, y) => [ctm[0] * x + ctm[2] * y + ctm[4], ctm[1] * x + ctm[3] * y + ctm[5]];
        const A = pt(mm[0], mm[2]), B = pt(mm[1], mm[3]);
        const w = Math.abs(B[0] - A[0]), h = Math.abs(B[1] - A[1]);
        if (h < 2.5 && w > 300) ys.push(H - Math.max(A[1], B[1]));
      } else if (fn !== O.setFillRGBColor && fn !== O.setStrokeRGBColor && fn !== O.setLineWidth) ult = null;
    }
    ys.sort((a, b) => a - b);
    const out = [];
    ys.forEach(y => { if (!out.length || y - out[out.length - 1] > 3) out.push(y); });
    return out;
  }

  /* palavras com caixa aproximada: [x0, topo, x1, base, texto] */
  function palavras(tc, H) {
    /* o pdf.js às vezes parte uma palavra em pedaços colados: junta os pedaços da mesma linha sem espaço entre eles */
    const runs = [];
    tc.items.forEach(it => {
      if (!it.str) return;
      const x = it.transform[4], yb = H - it.transform[5], fs = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10;
      const u = runs[runs.length - 1];
      if (u && Math.abs(u.yb - yb) < 1 && !/\s$/.test(u.s) && !/^\s/.test(it.str) && x - u.x1 < fs * 0.12 && x - u.x1 > -fs * 0.5) {
        u.parts.push({ s: it.str, x0: x, x1: x + it.width }); u.s += it.str; u.x1 = x + it.width;
      } else runs.push({ s: it.str, yb, fs, x1: x + it.width, parts: [{ s: it.str, x0: x, x1: x + it.width }] });
    });
    const ws = [];
    runs.forEach(r => {
      if (!r.s.trim()) return;
      const top = r.yb - r.fs * 0.8, bot = r.yb + r.fs * 0.2;
      /* posição de cada caractere, pedaço a pedaço */
      const pos = []; r.parts.forEach(p => { const L = p.s.length || 1; for (let i = 0; i < p.s.length; i++) pos.push([p.x0 + (p.x1 - p.x0) * (i / L), p.x0 + (p.x1 - p.x0) * ((i + 1) / L)]); });
      const re = /\S+/g; let m;
      while ((m = re.exec(r.s))) ws.push([pos[m.index][0], top, pos[m.index + m[0].length - 1][1], bot, m[0]]);
    });
    return ws;
  }

  function celula(ws) {
    if (!ws.length) return [];
    ws = ws.slice().sort((a, b) => ((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2) || (a[0] - b[0]));
    const lin = [];
    ws.forEach(w => {
      const yc = (w[1] + w[3]) / 2, u = lin[lin.length - 1];
      if (u && Math.abs(u.y - yc) < 3.5) u.w.push(w); else lin.push({ y: yc, w: [w] });
    });
    lin.forEach(l => l.w.sort((a, b) => a[0] - b[0]));
    const dirMax = Math.max(...lin.map(l => l.w[l.w.length - 1][2]));
    const pars = []; let cur = '';
    lin.forEach((l, i) => {
      const t = l.w.map(w => w[4]).join(' ');
      if (!cur) cur = t;
      else if (/\d-$/.test(cur) && /^(\d|[A-Z]\b)/.test(t)) cur += t;
      else if (/[A-Za-zÀ-ú]-$/.test(cur) && /^[a-zà-ú]/.test(t)) cur += t;
      else cur += ' ' + t;
      const prox = lin[i + 1], curta = l.w[l.w.length - 1][2] < dirMax - 25;
      if (prox && curta && /[.:;!?"”)]$/.test(t)) { pars.push(cur); cur = ''; }
    });
    if (cur) pars.push(cur);
    return pars;
  }

  async function lePdf(pdfjs, dados, tipo) {
    const bordas = BORDAS[tipo]; if (!bordas) throw new Error('tipo de tabela desconhecido: ' + tipo);
    const doc = await pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
    const rows = [];
    for (let pn = 1; pn <= doc.numPages; pn++) {
      const p = await doc.getPage(pn);
      const H = p.getViewport({ scale: 1 }).height;
      const ws = palavras(await p.getTextContent(), H).filter(w => !(w[1] > H - 45 && /^\d+$/.test(w[4])));
      const hl = linhas(pdfjs, await p.getOperatorList(), H);
      const th = ws.find(w => w[4] === 'TEMA');
      const abaixo = th ? hl.filter(y => y > th[3]) : hl;
      if (!abaixo.length) continue;
      const topo = Math.min(...abaixo);
      const cortes = hl.filter(y => y > topo + 1).concat([H]);
      let ini = topo;
      cortes.forEach(fim => {
        const seg = ws.filter(w => { const yc = (w[1] + w[3]) / 2; return yc > ini && yc < fim && w[1] > topo - 2; });
        ini = fim;
        if (!seg.length) return;
        const cel = {}; CAMPOS.forEach(k => { cel[k] = []; });
        seg.forEach(w => { const xc = (w[0] + w[2]) / 2; cel[CAMPOS[bordas.filter(b => xc > b).length]].push(w); });
        if (cel.tema.some(w => /^\d+$/.test(w[4]))) rows.push(Object.assign({ pag: [pn] }, cel));
        else if (rows.length) {
          const u = rows[rows.length - 1];
          CAMPOS.forEach(k => { u[k] = u[k].concat(cel[k].map(w => [w[0], w[1] + 10000 * pn, w[2], w[3] + 10000 * pn, w[4]])); });
          if (!u.pag.includes(pn)) u.pag.push(pn);
        }
      });
    }
    return rows.map(r => { const o = { pag: r.pag }; CAMPOS.forEach(k => { o[k] = celula(r[k]); }); return o; });
  }


  /* ---------- texto corrido de um PDF (súmulas): linhas -> parágrafos ---------- */
  const MARCA = /^(-|•|“|"|\(|\d+ª\s+C[âa]mara|Grupo de C[âa]maras|Precedentes?\b|PRECEDENTES|Refer[êe]ncias?\s*:|Publica[çc][ãa]o|Observa[çc][ãa]o|Disponibiliza|Florian[óo]polis|Texto publicado|Di[áa]rio d[ae] Justi[çc]a|Aprovada|Des\.|Desa\.|Desª|TJSC,|Apela[çc][ãa]o|Agravo|AgInt|AgRg|Aglnt|EDcl|REsp|RE\s|Recurso|Embargos|Conflito|AC n|AI n|ED n|Superior Tribunal|Supremo Tribunal|STJ|STF|Presidente|PRESIDENTE|Relator|RELATOR)/;
  async function linhasPdf(pdfjs, dados) {
    const doc = await pdfjs.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, verbosity: 0 }).promise;
    const out = [];
    for (let pn = 1; pn <= doc.numPages; pn++) {
      const p = await doc.getPage(pn);
      const H = p.getViewport({ scale: 1 }).height;
      const ws = palavras(await p.getTextContent(), H).sort((a, b) => ((a[1] + a[3]) / 2 - (b[1] + b[3]) / 2) || (a[0] - b[0]));
      const ls = [];
      ws.forEach(w => { const yc = (w[1] + w[3]) / 2, u = ls[ls.length - 1]; if (u && Math.abs(u.y - yc) < 3) u.w.push(w); else ls.push({ y: yc, w: [w] }); });
      ls.forEach(l => { l.w.sort((a, b) => a[0] - b[0]); out.push({ t: l.w.map(w => w[4]).join(' '), x1: l.w[l.w.length - 1][2] }); });
    }
    return out;
  }
  function paragrafos(ls) {
    if (!ls.length) return [];
    const dir = Math.max(...ls.map(l => l.x1));
    const pars = []; let cur = '', prev = null;
    ls.forEach(l => {
      const t = l.t.trim(); if (!t) return;
      const cheia = prev && prev.x1 >= dir - 30, term = prev && /[.;:!?”")]$/.test(prev.t.trim());
      const novo = !cur || (MARCA.test(t) && (!cheia || term)) || (term && !cheia);
      if (novo) { if (cur) pars.push(cur); cur = t; }
      else if (/\d-$/.test(cur) && /^\d/.test(t)) cur += t;
      else if (/[A-Za-zÀ-ú]-$/.test(cur) && /^[a-zà-ú]/.test(t)) cur += t;
      else cur += ' ' + t;
      prev = l;
    });
    if (cur) pars.push(cur);
    return pars;
  }
  async function textoPdf(pdfjs, dados) { return paragrafos(await linhasPdf(pdfjs, dados)); }

  /* ---------- tema (IRDR/IAC) -> células da tabela ---------- */
  const ESC = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const semAc = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function limpa(t) {
    return String(t || '').replace(/\s+/g, ' ').replace(/\bDes[ªa]?\.(?=[A-ZÀ-Ú])/g, m => m + ' ')
      .replace(/([a-zà-ú]{3,})\.([A-ZÀ-Ú][a-zà-ú])/g, '$1. $2').replace(/\s*\*+$/, '').replace(/\s+([,.;:])(?=\s|$)/g, '$1').trim();
  }
  const MATERIAS = [['administrativo', 'Direito administrativo'], ['tributario', 'Direito tributário'], ['processual civil', 'Direito processual civil'],
    ['processual penal', 'Direito processual penal'], ['previdenciario', 'Direito previdenciário'], ['consumidor', 'Direito do consumidor'],
    ['civil', 'Direito civil'], ['penal', 'Direito penal'], ['registros publicos', 'Registros públicos'], ['ambiental', 'Direito ambiental'],
    ['constitucional', 'Direito constitucional'], ['empresarial', 'Direito empresarial'], ['comercial', 'Direito empresarial'], ['familia', 'Direito de família'],
    ['eleitoral', 'Direito eleitoral'], ['trabalho', 'Direito do trabalho'], ['bancario', 'Direito bancário']];
  /* a matéria da tabela do TJSC ("administrativo processual civil") -> o ramo do direito (a primeira que aparece) */
  function ramo(materia) {
    const m = semAc(materia).replace(/\s+/g, ' ').trim(); if (!m) return 'Outros temas';
    let best = null;
    MATERIAS.forEach(([k, v]) => { const i = m.indexOf(k); if (i >= 0 && (!best || i < best.i || (i === best.i && k.length > best.k.length))) best = { i, k, v }; });
    return best ? best.v : 'Direito ' + m;
  }
  function situacao(sit) {
    let s = limpa(sit).replace(/^Transito/i, 'Trânsito').replace(/\bResp\b/g, 'REsp').replace(/\bAresp\b/gi, 'AREsp');
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  const pars = a => (a || []).map(limpa).filter(Boolean);
  const ps = a => a.map(x => `<p>${ESC(x)}</p>`).join('');
  function blocos(o, tipo) {
    const sig = tipo === 'iac' ? 'IAC' : 'IRDR';
    const tema = +String((o.tema || []).join('')).replace(/\D/g, '');
    const sit = situacao((o.sit || []).join(' ')), s = semAc(sit);
    const tese = pars(o.tese), questao = pars(o.questao), susp = pars(o.susp);
    const canc = /cancelad/.test(s), naoAdm = /nao admitid|inadmitid/.test(s);
    const fora = canc || naoAdm, pend = !fora && !tese.length;
    let h;
    if (fora) h = `<p><span class="sb sb-superado">⊘ ${canc ? 'CANCELADO' : 'NÃO ADMITIDO'}</span></p><p>Questão submetida a julgamento:</p>` + ps(questao);
    else if (pend) h = `<p><span class="sb sb-prazo">⏱\ufe0e ${ESC(sit.toUpperCase() || 'PENDENTE')}, SEM TESE</span></p><p>Questão submetida a julgamento:</p>` + ps(questao);
    else h = (/revisad/i.test(s) || tese.some(t => /^Revis[ãa]o\b|\(tese atual/i.test(t)) ? '<p><span class="sb sb-atencao">⚠\ufe0e TESE REVISADA</span></p>' : '') + ps(tese);
    const proc = limpa((o.proc || []).join(' ')), org = limpa((o.orgao || []).join(' ')), rel = limpa((o.relator || []).join(' '));
    let jur = `<p>${ESC([sig + ' n. ' + proc, org, rel ? 'rel. ' + rel : ''].filter(Boolean).join(', '))}.</p><p>Situação no TJSC: ${ESC(sit || 'não informada')}.</p>`;
    if (fora && tese.length) jur += `<details class="rec"><summary>Decisão</summary>${ps(tese)}</details>`;
    if (susp.length) jur += `<details class="rec"><summary>Suspensão de processos</summary>${ps(susp)}</details>`;
    const an = (!fora && !pend && questao.length) ? `<details class="rec"><summary>Questão submetida a julgamento</summary>${ps(questao)}</details>` : '';
    return { tema, sit, pend, fora, canc, naoAdm, h, an, jur, ramo: ramo((o.materia || []).join(' ')), materia: limpa((o.materia || []).join(' ')),
      tese: tese.join('\n'), questao: questao.join('\n') };
  }

  const api = { lePdf, CAMPOS, BORDAS, textoPdf, paragrafos, blocos, ramo, situacao, limpa };
  raiz.TJSCPdf = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
