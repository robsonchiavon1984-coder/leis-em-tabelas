/* Leis em Tabelas — trabalhador em segundo plano: o serviço pesado (ler todas as anotações, compactar e abrir os
   arquivos do Google Drive) é feito aqui, fora da página, para a edição não travar. */
'use strict';
importScripts('partes.js');
let bd = null;
const abre = () => bd || (bd = new Promise((res, rej) => {
  const r = indexedDB.open('leis-em-tabelas', 1);
  r.onupgradeneeded = () => { const d = r.result; ['ud', 'leis', 'kv'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }); };
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); bd = null; }; res(r.result); }; r.onerror = () => { bd = null; rej(r.error); };
}));
const pede = async (st, fn, modo) => { const d = await abre(); return new Promise((res, rej) => { const q = fn(d.transaction(st, modo || 'readonly').objectStore(st)); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
const impr = new Map();        // impressões do que foi compactado ou aberto, à espera da confirmação
const OPS = {
  /* todas as anotações: vínculos, etiquetas e a hora da última mudança de cada lei */
  async indices() {
    const vinc = {}, etq = {}, t = {};
    for (const k of await pede('ud', s => s.getAllKeys())) {
      const ud = await pede('ud', s => s.get(k)); if (!ud) continue;
      const v = Partes.vinculos(k, ud); if (v.length) vinc[k] = v;
      const e = Partes.etiquetas(ud); if (Object.keys(e).length) etq[k] = e;
      t[k] = ud.t || 1;
    }
    return { vinc, etq, t };
  },
  /* códigos das imagens citadas em alguma anotação (ou numa versão substituída que ainda pode ser recuperada) */
  async imagensUsadas() {
    const out = new Set(), acha = v => { for (const m of JSON.stringify(v || '').matchAll(/data-im=\\?"([a-f0-9]+)/g)) out.add(m[1]); };
    for (const k of await pede('ud', s => s.getAllKeys())) acha(await pede('ud', s => s.get(k)));
    acha(await pede('kv', s => s.get('nuvem-subst')));
    return [...out];
  },
  async compacta({ ch, st, k }) {
    const v = await pede(st, s => s.get(k)); if (!v) return null;
    if (st === 'ud') impr.set(ch, Partes.impressoes(Partes.unidades('ud', v)));
    return { blob: await Partes.gz(v) };
  },
  async abreArquivo({ ch, blob, tipo }) {
    const v = await Partes.ungz(blob);
    if (tipo) impr.set(ch, Partes.impressoes(Partes.unidades(tipo, v)));
    return v;
  },
  /* o que foi enviado ou recebido passa a ser a base da próxima comparação */
  async confirma({ ch }) { const i = impr.get(ch); if (!i) return false; impr.delete(ch); await pede('kv', s => s.put(i, 'nh:' + ch), 'readwrite'); return true; },
};
self.onmessage = async e => {
  const { n, op, d } = e.data;
  try { self.postMessage({ n, r: await OPS[op](d || {}) }); } catch (er) { self.postMessage({ n, erro: (er && er.message) || String(er) }); }
};
