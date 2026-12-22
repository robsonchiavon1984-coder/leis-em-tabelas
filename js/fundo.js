/* Leis em Tabelas — chamadas ao trabalhador em segundo plano (js/fundo-w.js).
   Fundo.chama(op, dados) devolve uma promessa; se o navegador não abrir o trabalhador, ela falha e quem chamou faz na página. */
'use strict';
const Fundo = window.Fundo = (() => {
  const F = {}; let w = null, morto = false, n = 0; const esp = new Map();
  const abre = () => {
    if (w || morto) return w;
    try {
      w = new Worker('js/fundo-w.js');
      w.onmessage = e => { const x = esp.get(e.data.n); if (!x) return; esp.delete(e.data.n); if (e.data.erro) x[1](new Error(e.data.erro)); else x[0](e.data.r); };
      w.onerror = () => { morto = true; w = null; esp.forEach(x => x[1](new Error('segundo plano indisponível'))); esp.clear(); };
    } catch (e) { morto = true; w = null; }
    return w;
  };
  F.chama = (op, d) => new Promise((res, rej) => { if (!abre()) { rej(new Error('segundo plano indisponível')); return; } const i = ++n; esp.set(i, [res, rej]); w.postMessage({ n: i, op, d }); });
  return F;
})();
