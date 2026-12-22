/* Leis em Tabelas — a mesma lei aberta em mais de uma aba
   Cada aba tem na memória as anotações da lei aberta e grava todas juntas. Com a mesma lei em duas abas, a que
   gravasse por último apagava o que se escreveu na outra. Agora cada gravação ganha um número de versão (visto por
   todas as abas); as outras abas são avisadas e se atualizam na hora, e quem for gravar por cima de uma versão que
   não leu junta as duas antes (o que diferir na mesma célula fica com a desta aba; a outra vai para as substituídas). */
'use strict';
const Abas = window.Abas = (() => {
  const B = {};
  const LS = 'lt-ver', lida = {};
  const vers = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('lt-abas') : null;
  B.leu = id => { lida[id] = vers()[id] || 0; };
  B.conflito = id => id in lida && (vers()[id] || 0) !== lida[id];
  const put0 = DB.put.bind(DB);
  DB.put = async function (st, k, v) {
    if (st === 'ud' && window.Vinc) Vinc.marca();
    await put0(st, k, v);
    if (st !== 'ud' && st !== 'leis') return;
    if (st === 'ud') { const m = vers(); m[k] = (m[k] || 0) + 1; lida[k] = m[k]; try { localStorage.setItem(LS, JSON.stringify(m)); } catch (e) { } }
    if (canal) canal.postMessage({ st, k });
  };
  const ocupada = () => (window.Editor && Editor.cel) || APP.temPendente() || document.querySelector('#mapa-ed.on, #dlg.on');
  let refaz = false, t = 0;
  /* a lei aberta mudou noutra aba: lê de novo e redesenha no mesmo ponto (se você estiver escrevendo aqui, depois) */
  B.renova = async function (docTambem) {
    const lei = APP.lei; if (!lei || document.visibilityState === 'hidden') { refaz = refaz || docTambem || true; return; }
    if (ocupada()) { refaz = refaz || docTambem || true; clearTimeout(t); t = setTimeout(() => B.renova(docTambem), 1500); return; }
    refaz = false;
    if (lei.virtual) { await APP.recarregaUD(); return; }
    let doc = null; if (docTambem === 'doc') { const c = await DB.get('leis', lei.id); doc = c && c.doc; }
    B.leu(lei.id); const ud = await APP.udDe(lei.id);
    if (APP.lei !== lei) return;
    if (ocupada()) { delete lida[lei.id]; lida[lei.id] = -1; B.renova(docTambem); return; }
    if (doc) APP.lei = Object.assign({}, doc, { id: lei.id });
    APP.ud = ud; APP.redesenhaMantendo();
  };
  if (canal) canal.onmessage = e => {
    const { st, k } = e.data || {};
    if (window.Previa && Previa.esquece) Previa.esquece();
    const lei = APP.lei; if (!lei) return;
    if (lei.virtual) { if (window.Assuntos && (k === Assuntos.ID || (Assuntos.uds && Assuntos.uds[k]))) { clearTimeout(t); t = setTimeout(() => B.renova(true), 400); } return; }
    if (k !== lei.id) return;
    if (st === 'leis' && !(APP.leis[k] && APP.leis[k].custom)) return;
    clearTimeout(t); t = setTimeout(() => B.renova(st === 'leis' ? 'doc' : true), 150);
  };
  /* a aba esteve parada (suspensa pelo navegador, tablet bloqueado): confere ao voltar */
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && APP.lei && (refaz || (!APP.lei.virtual && B.conflito(APP.lei.id)))) B.renova(refaz || true); });
  return B;
})();
