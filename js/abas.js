/* Leis em Tabelas — a mesma lei aberta em mais de uma aba
   Cada aba tem na memória as anotações da lei aberta e grava todas juntas. Com a mesma lei em duas abas, a que
   gravasse por último apagava o que se escreveu na outra. Agora cada gravação leva uma marca de versão, posta e conferida na
   própria gravação (DB.put, em js/app.js); as outras abas são avisadas e se atualizam na hora, e quem for gravar por cima de uma versão que
   não leu junta as duas antes (o que diferir na mesma célula fica com a desta aba; a outra vai para as substituídas). */
'use strict';
const Abas = window.Abas = (() => {
  const B = {};
  const lida = {};
  try { localStorage.removeItem('lt-ver'); } catch (e) { }
  const canal = 'BroadcastChannel' in window ? new BroadcastChannel('lt-abas') : null;
  const emCurso = {}, feitas = {};      // gravações desta aba, por lei
  /* lê as anotações e a versão delas, juntas: se esta aba gravar a mesma lei no meio da leitura, lê de novo; se outra gravar,
     a próxima gravação daqui dá conflito e junta as duas */
  B.le = async function (id, soSe) {
    for (;;) {
      if (emCurso[id]) { await new Promise(r => setTimeout(r, 5)); continue; }
      const n = feitas[id], ver = await DB.verDe(id), ud = await APP.udDe(id);
      if (emCurso[id] || feitas[id] !== n) continue;
      if (soSe && !soSe()) return null;
      lida[id] = ver; return ud;
    }
  };
  B.esperada = id => lida[id];
  B.conflito = async id => id in lida && await DB.verDe(id) !== lida[id];
  const put0 = DB.put.bind(DB);
  DB.put = async function (st, k, v, esperada) {
    if (st === 'ud' && window.Vinc) Vinc.marca();
    if (st === 'ud') emCurso[k] = (emCurso[k] || 0) + 1;
    try { await put0(st, k, v, esperada); if (st === 'ud') lida[k] = DB.vers[k]; }
    finally { if (st === 'ud') { emCurso[k]--; feitas[k] = (feitas[k] || 0) + 1; } }
    if (st !== 'ud' && st !== 'leis') return;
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
    const ud = await B.le(lei.id, () => APP.lei === lei && !ocupada());
    if (!ud) { if (APP.lei === lei) B.renova(docTambem); return; }      // você começou a escrever enquanto lia: fica para depois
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
  document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && APP.lei && (refaz || (!APP.lei.virtual && await B.conflito(APP.lei.id)))) B.renova(refaz || true); });
  return B;
})();
