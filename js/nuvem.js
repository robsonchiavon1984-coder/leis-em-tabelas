/* Leis em Tabelas — salvamento e Google Drive
   1) Indicador no alto: "Salvo" quando tudo o que você escreveu já está gravado neste aparelho; "Salvando…"
      enquanto há algo a gravar; "Erro ao salvar" se o navegador recusar. Ctrl+S (⌘+S) grava na hora.
      Se fechar a página com algo ainda por gravar, o navegador pergunta antes.
   2) Google Drive: com o seu ID de cliente OAuth (Configurações › Salvar no Google), cada lei ou tabela anotada
      vira um arquivo .json.gz na pasta "Leis em Tabelas — dados (não apague)" do seu Drive, e as configurações
      outro. Entrando com a mesma conta no PC e no tablet, cada aparelho baixa o que mudou no outro e envia o que
      mudou nele (vale a versão mais nova de cada lei; a substituída fica guardada para recuperar).
      O ID de cliente e o acesso ficam só neste navegador: não vão para a cópia de segurança nem para o site. */
'use strict';
const Nuvem = window.Nuvem = (() => {
  const N = {};
  const LS = 'lt-nuvem';
  const ESCOPO = 'https://www.googleapis.com/auth/drive.file';
  const API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
  const PASTA = 'Leis em Tabelas — dados (não apague)';
  const SO_AQUI = Partes.SO_AQUI;
  let est = {}; try { est = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { est = {}; }
  est.base = est.base || {}; est.loc = est.loc || {}; est.apaga = est.apaga || {};
  est.imgP = est.imgP || {}; est.imgE = est.imgE || {}; est.imgX = est.imgX || {};      // imagens: por enviar, enviadas e retiradas
  const grava = () => { try { localStorage.setItem(LS, JSON.stringify(est)); } catch (e) { } };
  N.est = est;
  /* o que outra aba registrou (o que mudou, o que já foi enviado, o acesso) */
  const mescla = () => {
    let o; try { o = JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return; }
    ['loc', 'base'].forEach(f => Object.entries(o[f] || {}).forEach(([k, t]) => { if (t > (est[f][k] || 0)) est[f][k] = t; }));
    Object.keys(o.apaga || {}).forEach(k => { if (!est.loc[k] || est.loc[k] <= (est.base[k] || 0)) { est.apaga[k] = 1; delete est.loc[k]; } });
    Object.keys(o).forEach(f => { if (!['loc', 'base', 'apaga'].includes(f)) est[f] = o[f]; });
  };
  window.addEventListener('storage', e => { if (e.key === LS && e.newValue) { mescla(); if (N.desenha) N.desenha(); } });

  /* ================= salvamento local ================= */
  const S = { pend: 0, sujoT: 0, okT: 0, erro: '' };
  N.S = S;
  const sincLei = k => !!((APP.leis[k] && APP.leis[k].custom && !APP.leis[k].virtual) || (CFG.custom || []).some(x => x.id === k));   // tabelas suas e leis que você incluiu
  const chaveDe = (st, k) => st === 'ud' ? 'ud/' + k : st === 'leis' && sincLei(k) ? 'lei/' + k : null;
  let tVigia = 0;
  N.marcaSujo = function () {
    const ja = S.sujoT && !S.erro; S.sujoT = Date.now(); if (!ja) desenha();
    clearTimeout(tVigia);
    tVigia = setTimeout(async () => { if (S.sujoT && !S.pend) { try { if (window.Editor && Editor.cel) Editor.salva(); await APP.salvaUDJa(); } catch (e) { } S.sujoT = 0; desenha(); } }, 6000);
  };
  const put0 = DB.put.bind(DB), del0 = DB.del.bind(DB), doDrive = new WeakSet();
  DB.put = async function (st, k, v, esperada) {
    const ch = chaveDe(st, k);
    const daqui = !(v && typeof v === 'object' && doDrive.has(v));      // falso quando é o que acabou de vir do Drive
    if (ch && daqui && v && typeof v === 'object') { if (st === 'ud') v.t = Date.now(); else v.st = Date.now(); }
    if (st === 'kv' || (st === 'leis' && !ch)) return put0(st, k, v);     // índices e textos oficiais guardados: não são anotações suas
    const t0 = Date.now(); S.pend++; desenha();
    try { await put0(st, k, v, esperada); }
    catch (e) { if (e && e.conflito) { S.pend--; desenha(); throw e; } S.pend--; S.erro = (e && e.message) || String(e); desenha(); throw e; }
    S.pend--; S.okT = Date.now(); S.erro = ''; if (t0 >= S.sujoT) S.sujoT = 0;
    if (ch && daqui) { est.loc[ch] = st === 'ud' ? v.t : v.st; delete est.apaga[ch]; grava(); N.agenda(); }
    desenha();
  };
  DB.del = async function (st, k) {
    const ch = st === 'ud' ? 'ud/' + k : st === 'leis' && (est.loc['lei/' + k] || sincLei(k)) ? 'lei/' + k : null;
    await del0(st, k);
    if (ch && !N.aplicando) { delete est.loc[ch]; if (est.base[ch]) est.apaga[ch] = 1; grava(); N.agenda(); }
  };
  const salvaCfg0 = window.salvaCfg;
  /* leve: só o lugar da leitura e coisas assim (última lei, abertas há pouco); vai junto na próxima sincronização, não provoca uma */
  window.salvaCfg = function (leve) { salvaCfg0(); if (N.aplicando || leve === true) return; est.cfgT = CFG.regT; grava(); N.agenda(); };
  const cfgT = () => est.cfgT != null ? est.cfgT : (CFG.regT || 0);
  const levaLeves = () => { if ((CFG.regT || 0) > cfgT()) est.cfgT = CFG.regT; };
  document.addEventListener('input', e => { const t = e.target; if (t && t.closest && t.closest('[contenteditable="true"]')) N.marcaSujo(); }, true);
  const salvaUD0 = APP.salvaUD;
  APP.salvaUD = (...a) => { N.marcaSujo(); return salvaUD0(...a); };
  N.salvaJa = async function (mostrar) {
    try {
      if (window.Editor && Editor.cel) Editor.salva();
      if (APP.lei && APP.ud) await APP.salvaUDJa();
      S.sujoT = 0; desenha();
      if (N.ligado()) await N.sincroniza('manual');
      if (mostrar) aviso(N.ligado() && !est.erro ? 'Salvo neste aparelho e no Google Drive.' : 'Salvo neste aparelho.', 'ok');
    } catch (e) { aviso('Não foi possível salvar: ' + e.message, 'erro'); }
  };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 's' || e.key === 'S')) { e.preventDefault(); e.stopPropagation(); N.salvaJa(true); }
  }, true);
  window.addEventListener('beforeunload', e => {
    if (S.sujoT || S.pend) { try { if (window.Editor && Editor.cel) Editor.salva(); APP.salvaUDJa(); } catch (er) { } e.preventDefault(); e.returnValue = ''; }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (S.sujoT) { try { if (window.Editor && Editor.cel) Editor.salva(); APP.salvaUDJa(); } catch (e) { } } if (N.ligado()) { if (Date.now() - (est.ult || 0) > 60000) levaLeves(); if (pendentes()) N.sincroniza('saida'); } }
    else if (N.ligado() && Date.now() - (est.ult || 0) > 60000) N.sincroniza('volta');
  });

  /* ================= Google Drive ================= */
  N.ligado = () => !!(est.cid && est.on);
  const pendentes = () => {
    let n = Object.keys(est.apaga).length;
    Object.entries(est.loc).forEach(([ch, t]) => { if (t > (est.base[ch] || 0)) n++; });
    if (cfgT() > (est.base.cfg || 0)) n++;
    return n + Object.keys(est.imgP).length;
  };
  N.pendentes = pendentes;
  N.imagemNova = id => { est.imgP[id] = 1; delete est.imgX[id]; grava(); N.agenda(); };
  N.imagemFora = id => { delete est.imgP[id]; if (est.imgE[id]) est.imgX[id] = 1; grava(); };
  let gisP = null;
  const carregaGIS = () => gisP || (gisP = new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error('não foi possível carregar o login do Google (sem internet?)')); };
    document.head.appendChild(s);
  }));
  const precisaConectar = () => Object.assign(new Error('é preciso reconectar a conta Google'), { reconectar: true });
  /* acesso: vale 1 hora; renová-lo abre a janelinha do Google (fecha sozinha), por isso só com um clique seu */
  N.token = async function (interativo) {
    if (est.tok && est.texp > Date.now() + 60000) return est.tok;
    if (!interativo) throw precisaConectar();
    await carregaGIS();
    return new Promise((res, rej) => {
      const cli = google.accounts.oauth2.initTokenClient({
        client_id: est.cid, scope: ESCOPO, hint: est.email || undefined, prompt: est.email ? '' : 'consent',
        callback: r => { if (!r || r.error) return rej(new Error((r && (r.error_description || r.error)) || 'acesso negado')); est.tok = r.access_token; est.texp = Date.now() + (+r.expires_in || 3600) * 1000; grava(); res(est.tok); },
        error_callback: er => rej(new Error(er && er.type === 'popup_closed' ? 'a janela do Google foi fechada antes de terminar' : er && er.type === 'popup_failed_to_open' ? 'o navegador bloqueou a janela do Google (permita janelas para este site)' : (er && er.message) || 'login cancelado')),
      });
      cli.requestAccessToken();
    });
  };
  async function api(url, op) {
    const tok = await N.token(false);
    const o = Object.assign({}, op || {}); o.headers = Object.assign({ Authorization: 'Bearer ' + tok }, (op && op.headers) || {});
    let r;
    try { r = await fetch(url, o); } catch (e) { throw Object.assign(new Error('sem conexão com o Google'), { offline: true }); }
    if (r.status === 401) { est.tok = null; grava(); throw precisaConectar(); }
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) { } throw Object.assign(new Error('Google Drive: ' + (m || 'erro ' + r.status)), { status: r.status }); }
    return r;
  }
  /* compactar e abrir: em segundo plano; se não der, na página */
  const compacta = async (ch, st, k) => {
    try { return await Fundo.chama('compacta', { ch, st, k }); }
    catch (e) { const v = await DB.get(st, k); return v ? { blob: await Partes.gz(v), v } : null; }
  };
  const abreArq = async (ch, blob, tipo) => { try { return await Fundo.chama('abreArquivo', { ch, blob, tipo }); } catch (e) { return Partes.ungz(blob); } };
  const confirma = async (ch, tipo, v) => { try { if (await Fundo.chama('confirma', { ch })) return; } catch (e) { } if (v) await guardaBase(ch, unidades(tipo, v)); };
  const q = s => encodeURIComponent(s);
  async function pasta() {
    if (est.pasta) {
      try { const r = await api(`${API}/files/${est.pasta}?fields=id,trashed`); const j = await r.json(); if (!j.trashed) return est.pasta; } catch (e) { if (e.reconectar || e.offline) throw e; }
    }
    const r = await api(`${API}/files?q=${q("mimeType='application/vnd.google-apps.folder' and appProperties has { key='lt' and value='pasta' } and trashed=false")}&fields=files(id)&spaces=drive`);
    const j = await r.json();
    if (j.files && j.files.length) est.pasta = j.files[0].id;
    else {
      const c = await api(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: PASTA, mimeType: 'application/vnd.google-apps.folder', appProperties: { lt: 'pasta' } }) });
      est.pasta = (await c.json()).id; est.base = {}; est.imgE = {};      // pasta nova: tudo sobe de novo
    }
    grava(); return est.pasta;
  }
  async function lista(p) {
    const out = {}, imgs = {}; let tk = '';
    do {
      const r = await api(`${API}/files?q=${q(`'${p}' in parents and trashed=false`)}&fields=${q('nextPageToken,files(id,appProperties)')}&pageSize=1000&spaces=drive${tk ? '&pageToken=' + q(tk) : ''}`);
      const j = await r.json();
      (j.files || []).forEach(f => { const a = f.appProperties || {}; if (a.lt) out[a.lt] = { id: f.id, t: +a.t || 0 }; else if (a.ltimg) imgs[a.ltimg] = { id: f.id, tipo: a.tipo, w: +a.w || 0, h: +a.h || 0 }; });
      tk = j.nextPageToken || '';
    } while (tk);
    return { rem: out, imgs };
  }
  const sobe = async (ch, valor, t, id) => envia(ch, await Partes.gz(valor), t, id);
  async function envia(ch, blob, t, id) {
    const meta = { name: ch.replace('/', '-') + '.json.gz', mimeType: 'application/gzip', appProperties: { lt: ch, t: String(t) } };
    if (!id) meta.parents = [est.pasta];
    if (blob.size < 4.5e6) {
      const b = 'lt' + Math.random().toString(36).slice(2);
      const corpo = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: application/gzip\r\n\r\n`, blob, `\r\n--${b}--`]);
      const r = await api(`${UP}/files${id ? '/' + id : ''}?uploadType=multipart&fields=id`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: corpo });
      return (await r.json()).id;
    }
    const r1 = await api(`${UP}/files${id ? '/' + id : ''}?uploadType=resumable&fields=id`, { method: id ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'application/gzip' }, body: JSON.stringify(meta) });
    const loc = r1.headers.get('Location'); if (!loc) throw new Error('Google Drive: envio grande recusado');
    const r2 = await fetch(loc, { method: 'PUT', body: blob });
    if (!r2.ok) throw new Error('Google Drive: erro ' + r2.status + ' ao enviar arquivo grande');
    return (await r2.json()).id;
  }
  /* cada imagem é um arquivo de imagem comum na pasta do Drive */
  async function enviaImg(id, x) {
    const b = 'lt' + Math.random().toString(36).slice(2), meta = { name: `imagem-${id}.${Imagem.ext(x.tipo)}`, mimeType: x.tipo, parents: [est.pasta], appProperties: { ltimg: id, tipo: x.tipo, w: String(x.w), h: String(x.h) } };
    const corpo = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${x.tipo}\r\n\r\n`, x.b, `\r\n--${b}--`]);
    return (await (await api(`${UP}/files?uploadType=multipart&fields=id`, { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: corpo })).json()).id;
  }
  /* antes das anotações: sobem as que faltam no Drive */
  async function sobeImagens(imgs, sairam) {
    const aqui = await Imagem.ids(); let uso = null, n = 0; const faltam = aqui.filter(id => !imgs[id]);
    for (const id of faltam) {
      const saiu = est.imgE[id] && !est.imgP[id]; if (saiu !== !!sairam && (saiu || sairam)) continue;
      if (saiu) {      // já esteve no Drive e saiu: o outro aparelho a retirou; só volta se alguma anotação daqui (já em dia) ainda a usa
        if (!uso) { try { uso = await Imagem.emUso(); } catch (e) { continue; } }
        if (!uso.has(id)) { await Imagem.tira(id); delete est.imgE[id]; grava(); continue; }
      }
      const x = await Imagem.le(id); if (!x) { delete est.imgP[id]; continue; }
      if (faltam.length > 3) { N.prog = `imagem ${++n}/${faltam.length}`; desenha(); }
      imgs[id] = { id: await enviaImg(id, x), tipo: x.tipo, w: x.w, h: x.h }; est.imgE[id] = 1; delete est.imgP[id]; grava();
    }
    aqui.forEach(id => { if (imgs[id]) { est.imgE[id] = 1; delete est.imgP[id]; } });
    Object.keys(est.imgP).forEach(id => { if (!aqui.includes(id)) delete est.imgP[id]; }); grava();
  }
  /* depois das anotações: vêm as que faltam aqui; as retiradas (sem uso há 30 dias) saem do Drive */
  async function baixaImagens(imgs) {
    const aqui = new Set(await Imagem.ids()), fora = Object.keys(est.imgX);
    if (fora.length) {
      let uso = null; try { uso = await Imagem.emUso(); } catch (e) { }
      if (uso) for (const id of fora) { if (!uso.has(id) && imgs[id]) { try { await api(`${API}/files/${imgs[id].id}`, { method: 'DELETE' }); } catch (e) { if (e.status !== 404) throw e; } delete imgs[id]; } delete est.imgX[id]; delete est.imgE[id]; grava(); }
    }
    const faltam = Object.keys(imgs).filter(id => !aqui.has(id) && !est.imgX[id] && Imagem.RX_ID.test(id)); let n = 0;
    for (const id of faltam) {
      const g = imgs[id]; if (!/^image\/(png|jpeg|gif)$/.test(g.tipo || '')) continue;
      if (faltam.length > 3) { N.prog = `imagem ${++n}/${faltam.length}`; desenha(); }
      const b = await (await api(`${API}/files/${g.id}?alt=media`)).arrayBuffer();
      await Imagem.poe(id, { tipo: g.tipo, w: g.w, h: g.h, b, t: Date.now() }); est.imgE[id] = 1; grava(); Imagem.chegou(id);
    }
  }
  const baixa = async (id, ch, tipo) => abreArq(ch, await (await api(`${API}/files/${id}?alt=media`)).blob(), tipo);
  /* índice local (quando foi a última mudança de cada lei); na primeira vez, lido do aparelho */
  async function indiceLocal() {
    if (est.locPronto) {
      /* uma vez por dia, confere o registro com o que está gravado: nada fica sem ir para o Drive */
      if (est.conf === hoje()) return;
      try { const { t } = await Fundo.chama('indices'); Object.entries(t).forEach(([k, x]) => { if (x > (est.loc['ud/' + k] || 0)) est.loc['ud/' + k] = x; }); est.conf = hoje(); grava(); } catch (e) { }
      return;
    }
    try { const { t } = await Fundo.chama('indices'); Object.entries(t).forEach(([k, x]) => { est.loc['ud/' + k] = x; }); }
    catch (e) { for (const k of await DB.chaves('ud')) { const v = await DB.get('ud', k); if (v) est.loc['ud/' + k] = v.t || 1; } }
    for (const k of await DB.chaves('leis')) { if (sincLei(k)) { const v = await DB.get('leis', k); if (v) est.loc['lei/' + k] = v.st || 1; } }
    est.locPronto = 1; grava();
  }
  const cfgParaDrive = () => { const c = JSON.parse(JSON.stringify(CFG)); SO_AQUI.forEach(k => delete c[k]); return c; };

  /* juntar as mudanças dos dois aparelhos, pedaço a pedaço: js/partes.js */
  const { unidades, junta } = Partes;
  const deUnidades = (tipo, m) => Partes.deUnidades(tipo, m, tipo === 'ud' ? udNovo() : null);
  const guardaBase = (ch, m) => put0('kv', 'nh:' + ch, Partes.impressoes(m)).catch(() => { });
  async function guardaSubstituida(ch, v) {
    try { const kv = (await DB.get('kv', 'nuvem-subst')) || {}; kv[ch + '@' + Date.now()] = { em: Date.now(), v }; const ks = Object.keys(kv).sort((a, b) => kv[b].em - kv[a].em); ks.slice(40).forEach(k => delete kv[k]); await put0('kv', 'nuvem-subst', kv); } catch (e) { }
  }
  const editandoAqui = k => { const l = APP.lei; if (!l || !(l.id === k || (l.virtual && window.Assuntos && (k === Assuntos.ID || Assuntos.uds[k])))) return false; return (window.Editor && Editor.cel) || S.sujoT || APP.temPendente() || document.querySelector('#mapa-ed.on'); };
  /* a lei aberta recebeu a versão nova: já na tela, para a próxima gravação partir dela */
  const naTela = (tipo, k, v) => {
    if (!APP.lei || APP.lei.virtual || APP.lei.id !== k) return;
    if (tipo === 'lei') APP.lei = Object.assign({}, v.doc, { id: k }); else APP.ud = APP.acertaUD(Object.assign(udNovo(), v));
    APP.redesenhaMantendo();
  };
  /* duas abas mudaram a mesma lei: junta as duas versões (sem saber quem mudou o quê: o que só uma tem, fica) */
  N.juntaAbas = async function (id, daqui, fresco) {
    const perdidos = []; const m = junta(unidades('ud', daqui), unidades('ud', fresco), {}, true, perdidos);
    if (perdidos.length) await guardaSubstituida('ud/' + id, deUnidades('ud', new Map(perdidos)));
    return deUnidades('ud', m);
  };
  const VOLATEIS = new Set(['$ultima', '$recentes', '$assAtual', '$assNome', '$qFiltra', '$mudou', '$assN']);
  async function aplicaLocal(st, k, v, esperada) {
    if (st !== 'cfg') { doDrive.add(v); await DB.put(st, k, v, esperada); return; }
    N.aplicando = true;
    try { const manter = {}; SO_AQUI.forEach(x => { if (x in CFG) manter[x] = CFG[x]; }); Object.assign(CFG, v, manter); salvaCfg0(); } finally { N.aplicando = false; }
  }

  let rodando = false, denovo = false, tAg = 0;
  N.agenda = function (ms) {
    desenha();
    if (!N.ligado()) return;
    clearTimeout(tAg); tAg = setTimeout(() => N.sincroniza('auto'), ms || 45000);
  };
  N.sincroniza = async function (motivo) {
    if (!N.ligado()) return;
    if (rodando) { denovo = true; return; }
    if (!(est.tok && est.texp > Date.now() + 60000)) { est.erro = 'reconectar'; desenha(); return; }
    if (navigator.locks && !N.comTrava) {       // com várias abas abertas, uma sincroniza de cada vez
      return navigator.locks.request('lt-nuvem', { ifAvailable: true }, async t => { if (!t) { N.agenda(20000); return; } mescla(); N.comTrava = true; try { await N.sincroniza(motivo); } finally { N.comTrava = false; } });
    }
    rodando = true; est.erro = ''; N.prog = ''; desenha();
    let recebidos = 0; const indexar = []; if (motivo !== 'saida') levaLeves();
    try {
      await indiceLocal();
      await pasta();
      const { rem, imgs } = await lista(est.pasta);
      if (window.Imagem) await sobeImagens(imgs);
      /* 1) o que você apagou aqui sai do Drive */
      for (const ch of Object.keys(est.apaga)) {
        if (rem[ch]) { try { await api(`${API}/files/${rem[ch].id}`, { method: 'DELETE' }); } catch (e) { if (e.status !== 404) throw e; } delete rem[ch]; }
        delete est.apaga[ch]; delete est.base[ch]; grava();
      }
      const decide = (ch, lt) => {
        const r = rem[ch], bt = est.base[ch] || 0, rt = r ? r.t : 0, br = ch === 'cfg' && est.cfgR != null ? est.cfgR : bt;
        if (r && !lt) return 'baixa';
        if (!r) return lt ? 'sobe' : '';
        if (rt > br && lt <= bt) return 'baixa';
        if (lt > bt && rt <= br) return 'sobe';
        if (rt > br && lt > bt) return 'junta';
        return '';
      };
      /* um registro: configurações ('cfg'), tabela sua ('lei/...') ou anotações de uma lei ('ud/...') */
      const um = async (ch) => {
        const tipo = ch === 'cfg' ? 'cfg' : ch.split('/')[0], k = ch === 'cfg' ? 'cfg' : ch.slice(ch.indexOf('/') + 1);
        const st = tipo === 'ud' ? 'ud' : tipo === 'lei' ? 'leis' : 'cfg';
        const lt = tipo === 'cfg' ? cfgT() : (est.loc[ch] || 0);
        const mudouAqui = () => tipo !== 'cfg' && (editandoAqui(k) || (est.loc[ch] || 0) !== lt);      // você escreveu nela enquanto baixava
        if (tipo === 'lei' && !rem[ch] && est.base[ch] && !(CFG.custom || []).some(x => x.id === k)) {      // tabela apagada no outro aparelho
          N.aplicando = true; try { await del0('leis', k); } finally { N.aplicando = false; }
          delete est.loc[ch]; delete est.base[ch]; grava(); return;
        }
        let d = decide(ch, lt);
        if (!d) return;
        const ver = tipo === 'ud' && d !== 'sobe' ? await DB.verDe(k) : undefined;      // se alguém gravar esta lei daqui até o fim, nada é posto por cima
        if (d === 'baixa' && tipo !== 'cfg') { const cur = await DB.get(st, k); if (cur && (!lt || (tipo === 'ud' && (cur.t || 0) > lt))) d = 'junta'; }      // existe aqui também (sem registro de quando mudou) ou acabou de mudar noutra aba: junta, não substitui
        if (d !== 'sobe' && tipo !== 'cfg' && editandoAqui(k)) { denovo = true; return; }      // você está escrevendo nela: fica para a próxima
        const local = () => tipo === 'cfg' ? cfgParaDrive() : DB.get(st, k);
        const tipoU = tipo === 'cfg' ? 'cfg' : 'ud';
        if (d === 'sobe' && tipo !== 'cfg') {
          const r = await compacta(ch, st, k); if (!r) { delete est.loc[ch]; grava(); return; }
          const id = await envia(ch, r.blob, lt, rem[ch] && rem[ch].id); rem[ch] = { id, t: lt }; est.base[ch] = lt; grava();
          if (tipo === 'ud') await confirma(ch, 'ud', r.v);
          return;
        }
        if (d === 'sobe') {
          const v = await local(); if (!v) { delete est.loc[ch]; grava(); return; }
          const t = lt || Date.now();
          const id = await sobe(ch, v, t, rem[ch] && rem[ch].id); rem[ch] = { id, t }; est.base[ch] = t; if (tipo === 'cfg') { est.cfgR = t; if (est.cfgT == null) est.cfgT = t; } grava();
          if (tipo !== 'lei') guardaBase(ch, unidades(tipoU, v));
          return;
        }
        const vr = await baixa(rem[ch].id, ch, tipo === 'lei' ? '' : tipoU);
        if (mudouAqui()) { denovo = true; return; }
        if (d === 'baixa') {
          try { await aplicaLocal(st, k, vr, ver); } catch (e) { if (e.conflito) { denovo = true; return; } throw e; }
          if (tipo === 'cfg') { est.cfgT = CFG.regT; est.cfgR = rem[ch].t; } else naTela(tipo, k, vr);
          if (tipo !== 'cfg') est.loc[ch] = rem[ch].t;
          est.base[ch] = tipo === 'cfg' ? CFG.regT : rem[ch].t; grava(); recebidos++;
          if (tipo !== 'lei') await confirma(ch, tipoU, vr);
          if (tipo === 'ud') indexar.push([k, vr]); else if (tipo === 'lei') indexar.push([k, null]);
          return;
        }
        /* junta: os dois aparelhos mudaram desde a última vez */
        const vl = await local();
        if (tipo === 'lei') {     // tabela: vale a mais nova inteira; a outra fica guardada
          const localNovo = (vl && vl.st || 0) >= rem[ch].t;
          await guardaSubstituida(ch, localNovo ? vr : vl);
          if (localNovo) { const id = await sobe(ch, vl, lt, rem[ch].id); rem[ch] = { id, t: lt }; est.base[ch] = lt; }
          else { await aplicaLocal(st, k, vr); est.loc[ch] = rem[ch].t; est.base[ch] = rem[ch].t; naTela('lei', k, vr); recebidos++; }
          grava(); return;
        }
        const base = (await DB.get('kv', 'nh:' + ch)) || {};
        const perdidos = [];
        const m = junta(unidades(tipoU, vl), unidades(tipoU, vr), base, lt >= rem[ch].t, perdidos);
        const vj = deUnidades(tipoU, m);
        const t = Date.now();
        if (tipo === 'ud') vj.t = t;
        if (mudouAqui()) { denovo = true; return; }
        try { await aplicaLocal(st, k, vj, ver); } catch (e) { if (e.conflito) { denovo = true; return; } throw e; }
        if (tipo === 'ud') naTela('ud', k, vj);
        const guardar = perdidos.filter(x => !VOLATEIS.has(x[0]));
        if (guardar.length) await guardaSubstituida(ch, deUnidades(tipoU, new Map(guardar)));
        const tl = tipo === 'cfg' ? CFG.regT : t;
        if (tipo === 'cfg') { est.cfgT = tl; est.cfgR = tl; }
        if (tipo !== 'cfg') est.loc[ch] = tl;
        const id = await sobe(ch, tipo === 'cfg' ? cfgParaDrive() : vj, tl, rem[ch].id); rem[ch] = { id, t: tl }; est.base[ch] = tl; grava();
        guardaBase(ch, unidades(tipoU, tipo === 'cfg' ? cfgParaDrive() : vj));
        if (tipo === 'ud') indexar.push([k, vj]);
        recebidos++;
      };
      /* configurações primeiro (o registro das tabelas vem nelas), depois tabelas, depois anotações */
      await um('cfg');
      if (recebidos) APP.montaLeis();
      const chaves = [...new Set([...Object.keys(rem), ...Object.keys(est.loc)])].filter(ch => ch !== 'cfg').sort((a, b) => (a.startsWith('lei/') ? 0 : 1) - (b.startsWith('lei/') ? 0 : 1));
      let feito = 0;
      for (const ch of chaves) {
        feito++; if (chaves.length > 20) { N.prog = `${feito}/${chaves.length}`; if (feito % 5 === 0) desenha(); }
        await um(ch);
      }
      if (window.Imagem && motivo !== 'saida') { await sobeImagens(imgs, true); await baixaImagens(imgs); }
      est.ult = Date.now(); est.erro = ''; N.prog = ''; grava();
      if (recebidos) {
        APP.montaLeis();
        if (APP.lei && APP.lei.virtual) { if (!editandoAqui(APP.lei.id)) await APP.recarregaUD(); }
        else if (!APP.lei && ![...document.querySelectorAll('#main input[type=search]')].some(i => i.value || i === document.activeElement)) { const y = window.scrollY; APP.paginaAtual(); window.scrollTo(0, y); }      // não refaz a página enquanto você procura
        /* índices: só das leis que chegaram (antes, todas as anotações eram relidas a cada sincronização) */
        const uds = indexar.filter(x => x[1]);
        if (uds.length > 12) { if (window.Vinc) Vinc.reconstroi(); if (window.Etq) Etq.reconstroi(); }
        else for (const [k, v] of uds) { if (window.Vinc) Vinc.atualiza(k, v); if (window.Etq) await Etq.atualizaLei(k, v); }
        if (motivo !== 'auto') aviso(`Google Drive: ${recebidos} ${recebidos > 1 ? 'itens atualizados' : 'item atualizado'} com o outro aparelho.`, 'ok');
      }
      APP.pontoBackup();
    } catch (e) {
      est.erro = e.reconectar ? 'reconectar' : e.offline ? 'offline' : (e.message || String(e)); grava();
    } finally {
      rodando = false; N.prog = ''; desenha();
      if (denovo) { denovo = false; N.agenda(8000); }
    }
  };
  N.conecta = async function () {
    if (!est.cid) { Config.abre('nuvem'); return; }
    try {
      await N.token(true);
      if (!est.email) { try { const r = await api(`${API}/about?fields=user(emailAddress,displayName)`); const j = await r.json(); est.email = j.user.emailAddress; est.nome = j.user.displayName; } catch (e) { } }
      est.on = 1; est.erro = ''; grava(); desenha();
      await N.sincroniza('conecta');
      if (!est.erro) aviso('Google Drive conectado' + (est.email ? ' (' + est.email + ')' : '') + '. Suas anotações estão sincronizadas.', 'ok', 6000);
      else aviso('Google Drive: ' + textoErro(), 'erro', 8000);
    } catch (e) { est.erro = e.message; grava(); desenha(); aviso('Google: ' + e.message, 'erro', 8000); }
  };
  N.desliga = function () {
    if (est.tok && window.google && google.accounts && google.accounts.oauth2) { try { google.accounts.oauth2.revoke(est.tok, () => { }); } catch (e) { } }
    est.on = 0; est.tok = null; est.texp = 0; grava(); desenha();
    aviso('Google Drive desligado neste aparelho. Os arquivos continuam no seu Drive.', 'ok');
  };
  N.baixaSubstituidas = async function () {
    const kv = (await DB.get('kv', 'nuvem-subst')) || {};
    const ud = {}, outros = {};
    Object.entries(kv).sort((a, b) => a[1].em - b[1].em).forEach(([ch, x]) => { const c = ch.replace(/@\d+$/, ''); if (c.startsWith('ud/')) ud[c.slice(3)] = Object.assign(ud[c.slice(3)] || {}, x.v); else outros[ch] = x.v; });   // "juntar" devolve o que foi substituído
    if (!Object.keys(ud).length && !Object.keys(outros).length) { aviso('Nenhuma versão substituída guardada.', 'ok'); return; }
    const b = new Blob([JSON.stringify({ app: 'leis-em-tabelas', v: 1, em: new Date().toISOString(), ud, substituidas: outros })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `leis-em-tabelas-versoes-substituidas-${hoje()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const textoErro = () => est.erro === 'reconectar' ? 'clique para reconectar a conta Google (o acesso vale 1 hora)' : est.erro === 'offline' ? 'sem conexão; envia quando a internet voltar' : est.erro;

  /* ================= indicador no alto ================= */
  let fmtH = null; const hora = t => t ? (fmtH = fmtH || new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })).format(new Date(t)) : '';
  function estado() {
    const local = S.erro ? 'erro' : (S.sujoT || S.pend) ? 'grava' : 'ok';
    let nuvem = '';
    if (N.ligado()) nuvem = rodando ? 'envia' : est.erro === 'reconectar' ? 'reconecta' : est.erro === 'offline' ? 'offline' : est.erro ? 'erro' : pendentes() ? 'pend' : 'ok';
    return { local, nuvem };
  }
  function desenha() {
    const b = document.getElementById('bSalvo'); if (!b) return;
    const e = estado();
    b.dataset.local = e.local; b.dataset.nuvem = e.nuvem;
    const tx = e.local === 'erro' ? 'Erro ao salvar' : e.local === 'grava' ? 'Salvando…' : 'Salvo';
    b.querySelector('.sv-tx').textContent = tx;
    const nv = b.querySelector('.sv-nv'); nv.hidden = !e.nuvem;
    nv.textContent = e.nuvem === 'envia' ? '☁' + (N.prog ? ' ' + N.prog : '') : '☁';
    let tit = e.local === 'erro' ? 'Não foi possível gravar neste aparelho: ' + S.erro : e.local === 'grava' ? 'Gravando o que você escreveu…' : 'Tudo salvo neste aparelho' + (S.okT ? ' (última gravação às ' + hora(S.okT) + ')' : '');
    if (e.nuvem) tit += '\nGoogle Drive: ' + ({ envia: 'sincronizando…', reconecta: 'clique para reconectar', offline: 'sem conexão — envia quando voltar', erro: est.erro, pend: pendentes() + ' item(ns) a enviar', ok: 'em dia' + (est.ult ? ' (às ' + hora(est.ult) + ')' : '') })[e.nuvem];
    b.title = tit + '\nCtrl+S grava na hora.';
    if (document.getElementById('svPop') && document.getElementById('svPop').classList.contains('on')) painel();
  }
  N.desenha = desenha;
  function painel() {
    const p = document.getElementById('svPop'); const e = estado();
    const per = N.persistente;
    p.innerHTML = `<div class="sv-l ${e.local}"><b>${e.local === 'erro' ? '⚠ Erro ao salvar neste aparelho' : e.local === 'grava' ? '… Gravando o que você escreveu' : '✓ Tudo salvo neste aparelho'}</b>
      <span class="mini">${e.local === 'erro' ? esc(S.erro) : S.okT ? 'Última gravação às ' + new Date(S.okT).toLocaleTimeString('pt-BR') + '.' : 'Nada novo desde que a página abriu.'} ${per === true ? 'Armazenamento permanente: o navegador não apaga estes dados sozinho.' : per === false ? 'O navegador pode apagar estes dados se faltar espaço — guarde no Google ou baixe a cópia.' : ''}</span></div>
      <div class="sv-l ${e.nuvem || 'off'}"><b>${!N.ligado() ? '☁ Google Drive: não conectado' : e.nuvem === 'ok' ? '☁ Google Drive: em dia' : e.nuvem === 'envia' ? '☁ Google Drive: sincronizando' + (N.prog ? ' (' + N.prog + ')' : '') + '…' : e.nuvem === 'pend' ? '☁ Google Drive: ' + pendentes() + ' item(ns) a enviar' : '☁ Google Drive: ' + esc(textoErro())}</b>
      <span class="mini">${N.ligado() ? (est.email ? esc(est.email) + ' · ' : '') + (est.ult ? 'última sincronização às ' + new Date(est.ult).toLocaleTimeString('pt-BR') + '.' : 'ainda não sincronizou.') : est.cid ? 'Conecte para guardar tudo no seu Drive e ver no PC e no tablet.' : 'Para guardar tudo no seu Drive e ver no PC e no tablet, informe o ID de cliente do Google nas Configurações.'}</span></div>
      <div class="sv-bts"><button class="bt pri" data-sv="salvar">Salvar agora <kbd>Ctrl+S</kbd></button>
      ${!N.ligado() ? `<button class="bt" data-sv="conectar">☁ ${est.cid ? 'Conectar Google Drive' : 'Configurar Google Drive…'}</button>` : e.nuvem === 'reconecta' ? '<button class="bt pri" data-sv="conectar">☁ Reconectar</button>' : '<button class="bt" data-sv="sinc">☁ Sincronizar agora</button>'}
      <button class="bt" data-sv="copia">⤓ Baixar cópia</button>${N.ligado() ? '<button class="bt" data-sv="cfg">Configurar…</button>' : ''}</div>`;
  }
  N.liga = function () {
    const b = document.getElementById('bSalvo'); if (!b) return;
    const p = document.createElement('div'); p.id = 'svPop'; p.className = 'vidro'; p.setAttribute('role', 'dialog'); document.body.appendChild(p);
    b.onclick = e => {
      e.stopPropagation();
      if (N.ligado() && est.erro === 'reconectar' && !p.classList.contains('on')) { N.conecta(); return; }     // um clique reconecta
      if (p.classList.toggle('on')) { painel(); const r = b.getBoundingClientRect(); p.style.top = (r.bottom + 6) + 'px'; p.style.right = Math.max(8, innerWidth - r.right) + 'px'; }
    };
    p.onclick = e => {
      const x = e.target.closest('[data-sv]'); if (!x) return;
      const a = x.dataset.sv;
      if (a === 'salvar') N.salvaJa(true);
      else if (a === 'conectar') { p.classList.remove('on'); N.conecta(); }
      else if (a === 'sinc') { N.sincroniza('manual').then(() => { if (est.erro) aviso('Google Drive: ' + textoErro(), 'erro'); else aviso('Sincronizado com o Google Drive.', 'ok'); }); }
      else if (a === 'copia') APP.backup();
      else if (a === 'cfg') { p.classList.remove('on'); Config.abre('nuvem'); }
    };
    document.addEventListener('click', e => { if (p.classList.contains('on') && !e.target.closest('#svPop, #bSalvo')) p.classList.remove('on'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') p.classList.remove('on'); });
    desenha();
  };

  /* ================= Configurações ================= */
  N.configHTML = function () {
    const origem = location.origin;
    return `<section id="cfg-nuvem"><h4>Salvar no Google (PC e tablet)</h4>
   <p class="mini">Com a sua conta Google ligada, as anotações, tabelas e configurações ficam também no seu Google Drive (pasta “${esc(PASTA)}”). No outro aparelho, abra o site, faça o mesmo aqui com a mesma conta e tudo aparece; depois disso, cada um envia o que mudou nele e recebe o que mudou no outro, sozinho. Vale a versão mais nova de cada lei; a substituída fica guardada (“Baixar versões substituídas”).</p>
   <label class="lin">ID de cliente OAuth <input type="text" id="nvCid" value="${esc(est.cid || '')}" placeholder="000000000000-xxxx.apps.googleusercontent.com" style="flex:1;min-width:240px" autocomplete="off" spellcheck="false"></label>
   <p class="mini">O ID fica só neste navegador (não vai para a cópia de segurança nem para o site); informe-o uma vez em cada aparelho. Ele vem do Google Cloud Console › APIs e serviços › Credenciais › “ID do cliente OAuth” do tipo Aplicativo da Web, com <b>${esc(origem)}</b> em “Origens JavaScript autorizadas”, a Google Drive API ativada e, se o app estiver em teste, o seu e-mail entre os usuários de teste. Pode ser o mesmo ID que você já usa no Códex, se tiver essas permissões.</p>
   <div style="display:flex;gap:8px;flex-wrap:wrap">${N.ligado() ? `<button class="bt" id="nvSinc">☁ Sincronizar agora</button><button class="bt" id="nvSai">Desligar neste aparelho</button>` : `<button class="bt pri" id="nvLiga">☁ Conectar Google Drive</button>`}<button class="bt" id="nvSubst">⤓ Baixar versões substituídas</button></div>
   <p class="st" id="nvSt">${N.ligado() ? 'Conectado' + (est.email ? ' como ' + esc(est.email) : '') + '. ' + (est.ult ? 'Última sincronização: ' + new Date(est.ult).toLocaleString('pt-BR') + '.' : '') + (est.erro ? ' ' + esc(textoErro()) : '') : ''}</p>
  </section>`;
  };
  N.ligaConfig = function () {
    const cid = document.getElementById('nvCid'); if (!cid) return;
    cid.onchange = () => { const v = cid.value.trim(); if (v && !/\.apps\.googleusercontent\.com$/.test(v)) { $('#nvSt').textContent = 'Isso não parece um ID de cliente do Google (termina em .apps.googleusercontent.com).'; return; } if (v !== est.cid) { est.cid = v; est.tok = null; est.texp = 0; est.email = ''; grava(); } $('#nvSt').textContent = v ? 'ID guardado neste navegador.' : ''; };
    const liga = document.getElementById('nvLiga'); if (liga) liga.onclick = () => { cid.onchange(); if (!est.cid) { $('#nvSt').textContent = 'Informe o ID de cliente primeiro.'; return; } Dlg.fecha(); N.conecta(); };
    const sinc = document.getElementById('nvSinc'); if (sinc) sinc.onclick = () => { Dlg.fecha(); if (est.erro === 'reconectar' || !(est.tok && est.texp > Date.now() + 60000)) N.conecta(); else N.sincroniza('manual').then(() => aviso(est.erro ? 'Google Drive: ' + textoErro() : 'Sincronizado com o Google Drive.', est.erro ? 'erro' : 'ok')); };
    const sai = document.getElementById('nvSai'); if (sai) sai.onclick = () => { N.desliga(); Dlg.fecha(); };
    document.getElementById('nvSubst').onclick = () => N.baixaSubstituidas();
  };

  /* ================= início ================= */
  N.inicia = async function () {
    N.liga();
    try { if (navigator.storage && navigator.storage.persist) N.persistente = (await navigator.storage.persisted()) || (await navigator.storage.persist()); } catch (e) { }
    if (!N.ligado()) return;
    carregaGIS().catch(() => { });
    if (est.tok && est.texp > Date.now() + 60000) N.sincroniza('inicio');
    else { est.erro = 'reconectar'; grava(); desenha(); aviso('Google Drive: clique em “☁” no alto para sincronizar (o acesso do Google vale 1 hora).', '', 7000); }
  };
  /* acesso perto de vencer com coisa a enviar: avisa no indicador */
  setInterval(() => { if (N.ligado() && !rodando && est.tok && est.texp < Date.now() + 60000) { est.erro = 'reconectar'; desenha(); } }, 30000);
  /* a cada 5 minutos com a página à vista: busca o que mudou no outro aparelho */
  setInterval(() => { if (N.ligado() && document.visibilityState === 'visible' && est.tok && est.texp > Date.now() + 60000) N.sincroniza('auto'); }, 300000);
  return N;
})();
