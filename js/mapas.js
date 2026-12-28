/* =====================================================================
   Leis em Tabelas — mapas mentais (editor com Graphviz/viz.js)
   ===================================================================== */
'use strict';
(function(){
const $=id=>document.getElementById(id);

/* ================= mapas mentais: editar, ramificar, recolher e criar =================
   O mapa original (SVG gerado pelo Graphviz) é lido como um modelo (nós, ligações, cores) e redesenhado pelo
   mesmo Graphviz (viz.js, compactado dentro da página). O mapa editado é guardado no navegador (modelo e desenho). */
const ORIGSVG=new Map();const FONTE='Cambria, Caladea, Georgia, serif';
const ESTILOS=[
 {n:'Porta de entrada',fundo:'#1f3a5f',borda:'#1f3a5f',ctit:'#ffffff',ctxt:'#e6eef5',cbase:'#bfe3e5'},
 {n:'Ato, regra ou fase',fundo:'#e8eef6',borda:'#2b4f6f',ctit:'#1b2a38',ctxt:'#3d5566',cbase:'#2e6f73'},
 {n:'Marco de prazo',fundo:'#e6f2f2',borda:'#2e6f73',ctit:'#173b3d',ctxt:'#3d5566',cbase:'#2e6f73'},
 {n:'Decisão ou bifurcação',fundo:'#fff1d6',borda:'#b5651d',ctit:'#5a3208',ctxt:'#3d5566',cbase:'#2e6f73'},
 {n:'Recurso ou impugnação',fundo:'#fce4e1',borda:'#b03a2e',ctit:'#6e1f17',ctxt:'#3d5566',cbase:'#2e6f73'},
 {n:'Solução favorável ou consensual',fundo:'#e3f1e6',borda:'#2e7d4f',ctit:'#17432a',ctxt:'#3d5566',cbase:'#2e6f73'},
 {n:'Observação ou jurisprudência',fundo:'#fffbe6',borda:'#c9a227',ctit:'#4d3d07',ctxt:'#3d5566',cbase:'#2e6f73',forma:'nota'},
 {n:'Encerramento',fundo:'#e9e9e9',borda:'#5f6b73',ctit:'#2e3438',ctxt:'#3d5566',cbase:'#2e6f73'}];
const SETAS=[{n:'Cinza',cor:'#5f7a8c',crot:'#3d5566'},{n:'Vermelha (recurso ou consequência negativa)',cor:'#b03a2e',crot:'#8a2c22'},
 {n:'Verde (solução favorável)',cor:'#2e7d4f',crot:'#1e5a37'},{n:'Azul',cor:'#2f5b8c',crot:'#1f3a5f'},{n:'Laranja',cor:'#b5651d',crot:'#7a3f0c'}];
const tela0=document.createElement('canvas').getContext('2d');
function hex(c){c=String(c||'').trim();if(!c||c==='none'||c==='transparent')return '';if(/^#[0-9a-f]{6}$/i.test(c))return c.toLowerCase();
 if(/^#[0-9a-f]{3}$/i.test(c))return ('#'+c[1]+c[1]+c[2]+c[2]+c[3]+c[3]).toLowerCase();tela0.fillStyle='#000';tela0.fillStyle=c;const v=tela0.fillStyle;return /^#/.test(v)?v:'';}
function numeros(s){return (String(s||'').match(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)||[]).map(Number);}
function caixaDe(el){if(!el)return null;let v=[];if(el.tagName==='ellipse'){const cx=+el.getAttribute('cx'),cy=+el.getAttribute('cy'),rx=+el.getAttribute('rx'),ry=+el.getAttribute('ry');return {x1:cx-rx,x2:cx+rx,y1:cy-ry,y2:cy+ry}}
 v=numeros(el.getAttribute('d')||el.getAttribute('points'));if(v.length<2)return null;let x1=1e9,x2=-1e9,y1=1e9,y2=-1e9;
 for(let i=0;i+1<v.length;i+=2){x1=Math.min(x1,v[i]);x2=Math.max(x2,v[i]);y1=Math.min(y1,v[i+1]);y2=Math.max(y2,v[i+1])}return {x1,x2,y1,y2};}
/* lê um SVG do Graphviz e devolve o modelo */
function lerSVG(svg){const nos=[],lig=[],cx={};
 svg.querySelectorAll('g.node').forEach((g,i)=>{const id=((g.querySelector(':scope>title')||{}).textContent||'n'+i).trim();
  const sh=g.querySelector(':scope>path,:scope>polygon,:scope>ellipse');
  const n={id,tit:[],txt:[],base:[],forma:'rbox',fundo:'#e8eef6',borda:'#2b4f6f',ctit:'#1b2a38',ctxt:'#3d5566',cbase:'#2e6f73'};
  if(sh){n.fundo=hex(sh.getAttribute('fill'))||'#ffffff';n.borda=hex(sh.getAttribute('stroke'))||n.fundo;
   if(sh.tagName==='ellipse')n.forma='elipse';
   else if(sh.tagName==='polygon'){if(g.querySelector(':scope>polyline'))n.forma='nota';else{const v=numeros(sh.getAttribute('points'));const xs=new Set(),ys=new Set();for(let k=0;k+1<v.length;k+=2){xs.add(Math.round(v[k]));ys.add(Math.round(v[k+1]))}n.forma=(xs.size<=2&&ys.size<=2)?'box':'losango'}}
   cx[id]=caixaDe(sh);}
  const ts=[...g.querySelectorAll('text')].map(t=>({t:t.textContent,s:parseFloat(t.getAttribute('font-size'))||10,it:(t.getAttribute('font-style')||'')==='italic',b:/bold|[6-9]00/.test(t.getAttribute('font-weight')||''),c:hex(t.getAttribute('fill'))||'#000000'}));
  const mx=ts.length?Math.max(...ts.map(x=>x.s)):11;
  ts.forEach(x=>{if(x.it){n.base.push(x.t);n.cbase=x.c}else if(x.s>=mx-0.01){n.tit.push(x.t);n.ctit=x.c;if(x.b)n.ntit=true}else{n.txt.push(x.t);n.ctxt=x.c;if(x.b)n.ntxt=true}});
  if(!n.tit.length&&n.txt.length){n.tit=n.txt;n.txt=[];n.ctit=n.ctxt}
  nos.push(n);});
 svg.querySelectorAll('g.edge').forEach(g=>{const t=((g.querySelector(':scope>title')||{}).textContent||'');let k=t.indexOf('->'),sep=2;if(k<0){k=t.indexOf('--')}if(k<0)return;
  const p=g.querySelector(':scope>path');const rt=[...g.querySelectorAll('text')];
  lig.push({de:t.slice(0,k).trim(),para:t.slice(k+sep).trim(),cor:hex(p&&p.getAttribute('stroke'))||'#5f7a8c',trac:!!(p&&p.getAttribute('stroke-dasharray')),
   rot:rt.map(x=>x.textContent),crot:rt.length?(hex(rt[0].getAttribute('fill'))||'#3d5566'):'#3d5566'});});
 const ids=new Set(nos.map(n=>n.id));const lg=lig.filter(e=>ids.has(e.de)&&ids.has(e.para));
 /* direção: a maioria das setas desce (de cima para baixo) ou vai para a direita; setas na horizontal num mapa vertical são ramos no mesmo nível */
 let nv=0,nh=0;const dd=lg.map(e=>{const a=cx[e.de],b=cx[e.para];if(!a||!b)return null;const r=[(b.x1+b.x2)/2-(a.x1+a.x2)/2,(b.y1+b.y2)/2-(a.y1+a.y2)/2];if(Math.abs(r[1])>=Math.abs(r[0]))nv++;else nh++;return r});
 const dir=nh>nv?'LR':'TB';lg.forEach((e,i)=>{const r=dd[i];if(r&&Math.abs(dir==='TB'?r[1]:r[0])<6)e.lado=true});
 return {v:1,dir,esp:'normal',nos,lig:lg};}
function modeloNovo(){return {v:1,dir:'TB',esp:'normal',nos:[Object.assign({id:'n1',tit:['Tema central'],txt:[],base:[],forma:'rbox'},ESTILOS[0])].map(n=>{delete n.n;return n}),lig:[]};}
/* recolhidos: o que não se alcança a partir das raízes sem passar por um nó recolhido fica oculto */
function visiveis(m){const ent={},sai={};m.nos.forEach(n=>{ent[n.id]=0;sai[n.id]=[]});m.lig.forEach(e=>{if(e.para in ent){ent[e.para]++;sai[e.de]&&sai[e.de].push(e.para)}});
 const rec=new Set(m.nos.filter(n=>n.rec).map(n=>n.id));const vis=new Set();const fila=m.nos.filter(n=>!ent[n.id]).map(n=>n.id);
 const anda=()=>{while(fila.length){const id=fila.shift();if(vis.has(id))continue;vis.add(id);if(!rec.has(id))(sai[id]||[]).forEach(f=>fila.push(f))}};anda();
 const escondido=id=>[...rec].some(r=>vis.has(r)&&desc(m,r).has(id));
 m.nos.forEach(n=>{if(!vis.has(n.id)&&!escondido(n.id)){fila.push(n.id);anda()}});/* ciclos sem raiz */
 return vis;}
function desc(m,id){const s=new Set();const p=[id];while(p.length){const x=p.pop();m.lig.forEach(e=>{if(e.de===x&&!s.has(e.para)&&e.para!==id){s.add(e.para);p.push(e.para)}})}return s;}
function filhos(m,id){return m.lig.filter(e=>e.de===id).map(e=>e.para);}
function pai(m,id){const e=m.lig.find(x=>x.para===id);return e?e.de:null;}
function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function quebra(ls,max){const out=[];(ls||[]).forEach(l=>{l=String(l).replace(/\s+$/,'');if(!l.trim())return;if(l.length<=max){out.push(l);return}let cur='';
 l.split(/\s+/).forEach(w=>{if(!cur)cur=w;else if((cur+' '+w).length<=max)cur+=' '+w;else{out.push(cur);cur=w}});if(cur)out.push(cur)});return out;}
function largura(t,pt,it,ng){tela0.font=(it?'italic ':'')+(ng?'bold ':'')+pt+'px '+FONTE;return tela0.measureText(t).width;}
const ESP={compacto:[0.18,0.28],normal:[0.3,0.38],amplo:[0.5,0.6]};
function dotDe(m,op){op=op||{};const vis=visiveis(m);const q=s=>'"'+String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';const [ns,rs]=ESP[m.esp]||ESP.normal;
 let d='digraph M {\ngraph [rankdir='+(m.dir==='LR'?'LR':'TB')+', nodesep='+ns+', ranksep='+rs+', pad=0.12, bgcolor="white", ordering=out, fontname="'+FONTE+'"];\n'+
  'node [fontname="'+FONTE+'", fontsize=11, penwidth=1.2, margin="0.12,0.055"];\nedge [fontname="'+FONTE+'", fontsize=9.5, penwidth=1.1, arrowsize=0.7];\n';
 m.nos.forEach(n=>{if(!vis.has(n.id))return;const ls=[];let w=0;
  const B=(t,ng)=>ng?'<B>'+t+'</B>':t;
  quebra(n.tit,34).forEach(l=>{ls.push('<FONT POINT-SIZE="11" COLOR="'+(n.ctit||'#1b2a38')+'">'+B(esc(l),n.ntit)+'</FONT>');w=Math.max(w,largura(l,11,false,n.ntit))});
  quebra(n.txt,46).forEach(l=>{ls.push('<FONT POINT-SIZE="9" COLOR="'+(n.ctxt||'#3d5566')+'">'+B(esc(l),n.ntxt)+'</FONT>');w=Math.max(w,largura(l,9,false,n.ntxt))});
  quebra(n.base,46).forEach(l=>{ls.push('<FONT POINT-SIZE="9" COLOR="'+(n.cbase||'#2e6f73')+'"><I>'+esc(l)+'</I></FONT>');w=Math.max(w,largura(l,9,true))});
  if(n.rec){const k=[...desc(m,n.id)].filter(x=>!vis.has(x)).length;if(k){const t='▸ mais '+k+' '+(k===1?'ramo':'ramos');ls.push('<FONT POINT-SIZE="8.5" COLOR="#2f5b8c">'+esc(t)+'</FONT>');w=Math.max(w,largura(t,8.5))}}
  if(!ls.length){ls.push('<FONT POINT-SIZE="11"> </FONT>');w=30}
  const fator=n.forma==='losango'?1.9:n.forma==='elipse'?1.4:1;const wi=((w+2*8.64+3)*fator)/72;
  const forma=n.forma==='box'?'shape=box, style="filled"':n.forma==='nota'?'shape=note, style="filled"':n.forma==='losango'?'shape=diamond, style="filled"':n.forma==='elipse'?'shape=ellipse, style="filled"':'shape=box, style="rounded,filled"';
  d+=q(n.id)+' ['+forma+', fillcolor="'+(n.fundo||'#ffffff')+'", color="'+(n.borda||'#2b4f6f')+'", width='+wi.toFixed(3)+', label=<'+ls.join('<BR/>')+'>];\n';});
 m.lig.forEach(e=>{if(e.lado&&vis.has(e.de)&&vis.has(e.para))d+='{rank=same; '+q(e.de)+'; '+q(e.para)+';}\n'});
 m.lig.forEach(e=>{if(!vis.has(e.de)||!vis.has(e.para))return;let a='color="'+(e.cor||'#5f7a8c')+'"'+(e.trac?', style=dashed':'');
  const r=quebra(e.rot,28).filter(x=>x.trim());if(r.length)a+=', label=<'+r.map(l=>'<FONT POINT-SIZE="9.5" COLOR="'+(e.crot||'#3d5566')+'">'+esc(l)+'</FONT>').join('<BR/>')+'>';
  d+=q(e.de)+' -> '+q(e.para)+' ['+a+'];\n';});
 return d+'}\n';}
/* motor: viz.js compactado dentro da página (gzip + base64), aberto só quando um mapa é editado */
let VIZ=null,VIZP=null;
function motor(){if(VIZ)return Promise.resolve(VIZ);if(VIZP)return VIZP;
 VIZP=(async()=>{
  if(!window.Viz){await new Promise((res,rej)=>{const s=document.createElement('script');s.src='vendor/viz-global.js';s.onload=res;s.onerror=()=>rej(new Error('não foi possível carregar o motor dos mapas (vendor/viz-global.js)'));document.head.appendChild(s)});}
  if(document.fonts&&document.fonts.ready)try{await document.fonts.ready}catch(e){}
  VIZ=await window.Viz.instance();return VIZ;})();
 VIZP.catch(()=>{VIZP=null});return VIZP;}
async function gera(m,titulo){const viz=await motor();const svg=viz.renderSVGElement(dotDe(m));
 svg.setAttribute('class','mapa');svg.setAttribute('role','img');svg.setAttribute('aria-label',titulo||'Mapa mental');
 [...svg.childNodes].forEach(x=>{if(x.nodeType===8)x.remove()});svg.querySelectorAll('g').forEach(g=>{[...g.childNodes].forEach(x=>{if(x.nodeType===8)x.remove()})});
 const vis=visiveis(m);
 svg.querySelectorAll('g.node').forEach(g=>{const id=(g.querySelector(':scope>title')||{}).textContent;g.dataset.no=id;const n=m.nos.find(x=>x.id===id);
  if(n&&n.rec&&[...desc(m,id)].some(x=>!vis.has(x)))g.classList.add('rec');if(n&&filhos(m,id).length)g.classList.add('tem');
  const b=caixaDe(g.querySelector(':scope>path,:scope>polygon,:scope>ellipse'));if(b){const c=((b.x1+b.x2)/2).toFixed(2);
   g.querySelectorAll('text').forEach(t=>{t.setAttribute('text-anchor','middle');t.setAttribute('x',c);t.removeAttribute('xml:space')})}});
 svg.querySelectorAll('g.edge').forEach(g=>{const t=(g.querySelector(':scope>title')||{}).textContent||'';const k=t.indexOf('->');if(k>=0){g.dataset.de=t.slice(0,k);g.dataset.para=t.slice(k+2)}});
 return svg;}
function svgTexto(svg){const c=svg.cloneNode(true);c.querySelectorAll('.me-hit').forEach(x=>x.remove());c.querySelectorAll('.sel').forEach(x=>x.classList.remove('sel'));c.removeAttribute('style');
 c.setAttribute('data-ed','1');return c.outerHTML;}
function deSVG(t){const tp=document.createElement('template');tp.innerHTML=String(t||'').trim();return tp.content.querySelector('svg');}
/* ---------- editor de mapas ---------- */
const ME={id:null,art:null,m:null,sel:null,selE:null,hist:[],fut:[],zoom:1,modo:null,sujo:false,svg:null,digitando:false};
const MEo=$('mapa-ed');const tela=$('me-tela');
function meAviso(t,tipo){const s=$('me-st');s.textContent=t||'';s.className=tipo||'';}
function guarda(){ME.hist.push(JSON.stringify(ME.m));if(ME.hist.length>120)ME.hist.shift();ME.fut=[];ME.sujo=true;botoesME();}
let rdT=null;function redesenha(rapido){clearTimeout(rdT);rdT=setTimeout(desenhaME,rapido?0:180);}
async function desenhaME(){if(!ME.m)return;let svg;try{svg=await gera(ME.m,tituloDe(ME.m))}catch(e){console.error(e);meAviso('Não foi possível desenhar o mapa: '+e.message,'erro');return}
 svg.querySelectorAll('g.edge').forEach(g=>{const p=g.querySelector(':scope>path');if(p){const h=p.cloneNode();h.setAttribute('class','me-hit');h.setAttribute('stroke','transparent');h.setAttribute('stroke-width','12');h.removeAttribute('stroke-dasharray');g.insertBefore(h,p)}});
 ME.svg=svg;tela.replaceChildren(svg);aplicaZoom();marcaSelME();}
function aplicaZoom(){const s=ME.svg;if(!s)return;const w=parseFloat(s.getAttribute('width')),h=parseFloat(s.getAttribute('height'));
 s.style.width=(w*1.3333*ME.zoom)+'px';s.style.height=(h*1.3333*ME.zoom)+'px';$('me-zv').textContent=Math.round(ME.zoom*100)+'%';}
function ajusta(){const s=ME.svg;if(!s)return;const w=parseFloat(s.getAttribute('width'))*1.3333,h=parseFloat(s.getAttribute('height'))*1.3333;
 const r=tela.getBoundingClientRect();ME.zoom=Math.max(0.3,Math.min(1.6,Math.min((r.width-30)/w,(r.height-30)/h)));aplicaZoom();}
function marcaSelME(){if(!ME.svg)return;ME.svg.querySelectorAll('.sel').forEach(x=>x.classList.remove('sel'));
 if(ME.sel){const g=[...ME.svg.querySelectorAll('g.node')].find(x=>x.dataset.no===ME.sel);if(g)g.classList.add('sel')}
 if(ME.selE){const g=[...ME.svg.querySelectorAll('g.edge')].find(x=>x.dataset.de===ME.selE.de&&x.dataset.para===ME.selE.para);if(g)g.classList.add('sel')}
 painel(!ME.daDigitacao);ME.daDigitacao=false;botoesME();}
function noSel(){return ME.sel?ME.m.nos.find(n=>n.id===ME.sel):null;}
function ligSel(){return ME.selE?ME.m.lig.find(e=>e.de===ME.selE.de&&e.para===ME.selE.para):null;}
function novoIdNo(){let i=ME.m.nos.length+1;while(ME.m.nos.some(n=>n.id==='n'+i))i++;return 'n'+i;}
function estiloFilho(p){const claro=p&&p.fundo&&lum(p.fundo)>0.45;const base=claro?{fundo:p.fundo,borda:p.borda,ctit:p.ctit,ctxt:p.ctxt,cbase:p.cbase,forma:p.forma==='losango'?'rbox':p.forma}:Object.assign({},ESTILOS[1],{forma:'rbox'});delete base.n;return base;}
function lum(h){h=hex(h)||'#ffffff';const r=parseInt(h.slice(1,3),16)/255,g=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255;return 0.2126*r+0.7152*g+0.0722*b;}
function addNo(paiId,titulo){const p=paiId?ME.m.nos.find(n=>n.id===paiId):null;const n=Object.assign({id:novoIdNo(),tit:[titulo||'Novo ramo'],txt:[],base:[]},estiloFilho(p));ME.m.nos.push(n);
 if(p){const e0=ME.m.lig.find(e=>e.para===paiId);ME.m.lig.push({de:paiId,para:n.id,cor:e0?e0.cor:'#5f7a8c',trac:false,rot:[],crot:e0?e0.crot:'#3d5566'});if(p.rec)p.rec=false;}
 return n;}
function opME(fn,msg){if(!ME.m)return;const antes=JSON.stringify(ME.m);const r=fn();if(r===false){return}if(typeof r==='string'){meAviso(r,'aviso');return}
 ME.hist.push(antes);if(ME.hist.length>120)ME.hist.shift();ME.fut=[];ME.sujo=true;ME.daDigitacao=false;ME.digitando=false;if(msg)meAviso(msg,'ok');redesenha(true);}
const MEA={
 filho:()=>{if(!noSel()){meAviso('Clique antes no nó que vai receber o ramo.','aviso');return}opME(()=>{const n=addNo(ME.sel);ME.sel=n.id;ME.selE=null},'Ramo criado. Escreva o título ao lado.');focoTit(true);},
 irmao:()=>{const s=noSel();if(!s){meAviso('Clique antes num nó.','aviso');return}const p=pai(ME.m,s.id);
  opME(()=>{const n=addNo(p);if(!p){/* sem nó acima: nova raiz */}else{const i=ME.m.lig.findIndex(e=>e.de===p&&e.para===s.id),j=ME.m.lig.findIndex(e=>e.de===p&&e.para===n.id);if(i>=0&&j>=0){const e=ME.m.lig.splice(j,1)[0];ME.m.lig.splice(i+1,0,e)}}ME.sel=n.id;ME.selE=null},'Ramo criado ao lado.');focoTit(true);},
 acima:()=>{const s=noSel();if(!s){meAviso('Clique antes num nó.','aviso');return}opME(()=>{const p=pai(ME.m,s.id);const n=addNo(null,'Novo nível');
  if(p){const pn=ME.m.nos.find(x=>x.id===p);Object.assign(n,estiloFilho(pn));const e=ME.m.lig.find(x=>x.de===p&&x.para===s.id);if(e)e.para=n.id;}
  ME.m.lig.push({de:n.id,para:s.id,cor:'#5f7a8c',trac:false,rot:[],crot:'#3d5566'});ME.sel=n.id;ME.selE=null;},'Nível intermediário criado acima do nó.');focoTit(true);},
 del:()=>{const s=noSel();if(!s){const e=ligSel();if(e){opME(()=>{ME.m.lig=ME.m.lig.filter(x=>x!==e);ME.selE=null},'Ligação excluída.')}return}
  if(ME.m.nos.length<2){meAviso('O mapa precisa de pelo menos um nó.','aviso');return}
  opME(()=>{const p=pai(ME.m,s.id);const fs=ME.m.lig.filter(e=>e.de===s.id);const pos=ME.m.lig.findIndex(e=>e.de===p&&e.para===s.id);
   const sobem=p?fs.filter(e=>e.para!==p&&!ME.m.lig.some(x=>x.de===p&&x.para===e.para)).map(e=>Object.assign({},e,{de:p})):[];
   const resto=ME.m.lig.filter(e=>e.de!==s.id&&e.para!==s.id);const ant=pos>=0?ME.m.lig.slice(0,pos).filter(e=>resto.includes(e)).length:resto.length;
   resto.splice(ant,0,...sobem);ME.m.lig=resto;ME.m.nos=ME.m.nos.filter(n=>n!==s);ME.sel=p||null;ME.selE=null;},'Nó excluído; os ramos dele passaram para o nó de cima.');},
 delramo:()=>{const s=noSel();if(!s)return;const d=desc(ME.m,s.id);if(d.size+1>=ME.m.nos.length){meAviso('Não dá para excluir o mapa inteiro por aqui: para isso, use Excluir na barra de edição.','aviso');return}
  opME(()=>{const fora=new Set([s.id,...d]);const p=pai(ME.m,s.id);ME.m.nos=ME.m.nos.filter(n=>!fora.has(n.id));ME.m.lig=ME.m.lig.filter(e=>!fora.has(e.de)&&!fora.has(e.para));ME.sel=p||null;},'Ramo excluído ('+(d.size+1)+' nó'+(d.size?'s':'')+').');},
 rec:()=>{const s=noSel();if(!s)return;if(!filhos(ME.m,s.id).length){meAviso('Este nó não tem ramos para recolher.','aviso');return}
  opME(()=>{s.rec=!s.rec},s.rec?'Ramo expandido.':'Ramo recolhido: na leitura, toque em “mais … ramos” para abrir.');},
 tudo:()=>opME(()=>{ME.m.nos.forEach(n=>n.rec=false)},'Todos os ramos expandidos.'),
 ligar:()=>{if(!noSel()){meAviso('Clique antes no nó de onde sai a seta.','aviso');return}ME.modo='ligar';meAviso('Agora clique no nó de destino da nova seta (Esc cancela).','aviso');botoesME();},
 mover:()=>{if(!noSel()){meAviso('Clique antes no nó que vai mudar de lugar.','aviso');return}ME.modo='mover';meAviso('Agora clique no nó que vai ficar acima dele (Esc cancela).','aviso');botoesME();},
 antes:()=>reordena(-1),depois:()=>reordena(1),
};
function reordena(d){const s=noSel();if(!s)return;const p=pai(ME.m,s.id);if(!p){meAviso('Só dá para reordenar ramos que saem do mesmo nó.','aviso');return}
 const irm=ME.m.lig.filter(e=>e.de===p);const i=irm.findIndex(e=>e.para===s.id);const j=i+d;if(j<0||j>=irm.length){meAviso(d<0?'Já é o primeiro ramo.':'Já é o último ramo.','aviso');return}
 opME(()=>{const a=ME.m.lig.indexOf(irm[i]),b=ME.m.lig.indexOf(irm[j]);[ME.m.lig[a],ME.m.lig[b]]=[ME.m.lig[b],ME.m.lig[a]]},'Ordem dos ramos alterada.');}
function cliqueNo(id){if(ME.modo==='ligar'){const de=ME.sel;ME.modo=null;if(id===de){meAviso('É o mesmo nó. Ligação cancelada.','aviso');botoesME();return}
  if(ME.m.lig.some(e=>e.de===de&&e.para===id)){meAviso('Essa seta já existe.','aviso');botoesME();return}
  opME(()=>{ME.m.lig.push({de,para:id,cor:'#5f7a8c',trac:true,rot:[],crot:'#3d5566'});ME.sel=null;ME.selE={de,para:id}},'Seta criada (tracejada; mude o estilo ao lado).');return}
 if(ME.modo==='mover'){const s=ME.sel;ME.modo=null;if(id===s||desc(ME.m,s).has(id)){meAviso('Não dá para pôr o nó abaixo dele mesmo. Operação cancelada.','aviso');botoesME();return}
  opME(()=>{const e=ME.m.lig.find(x=>x.para===s);if(e){e.de=id}else ME.m.lig.push({de:id,para:s,cor:'#5f7a8c',trac:false,rot:[],crot:'#3d5566'});
   const vis=new Set();ME.m.lig=ME.m.lig.filter(x=>{const k=x.de+'>'+x.para;if(vis.has(k))return false;vis.add(k);return true});const p=ME.m.nos.find(n=>n.id===id);if(p)p.rec=false;},'Ramo movido.');return}
 ME.sel=id;ME.selE=null;ME.digitando=false;marcaSelME();}
tela.addEventListener('click',e=>{const g=e.target.closest('g.node');if(g){cliqueNo(g.dataset.no);return}
 const ed=e.target.closest('g.edge');if(ed&&!ME.modo){ME.sel=null;ME.selE={de:ed.dataset.de,para:ed.dataset.para};marcaSelME();return}
 if(!ME.modo&&!tela.dataset.arrastou){ME.sel=null;ME.selE=null;marcaSelME();}});
tela.addEventListener('dblclick',e=>{const g=e.target.closest('g.node');if(g){ME.sel=g.dataset.no;marcaSelME();focoTit(true)}});
/* arrastar o fundo para navegar no mapa */
let pan=null;tela.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.target.closest('g.node,g.edge')||e.button!==0)return;pan={x:e.clientX,y:e.clientY,l:tela.scrollLeft,t:tela.scrollTop,m:false};delete tela.dataset.arrastou;});
window.addEventListener('pointermove',e=>{if(!pan)return;const dx=e.clientX-pan.x,dy=e.clientY-pan.y;if(Math.abs(dx)+Math.abs(dy)>4){pan.m=true;tela.dataset.arrastou='1';tela.classList.add('pan')}if(pan.m){tela.scrollLeft=pan.l-dx;tela.scrollTop=pan.t-dy}});
window.addEventListener('pointerup',()=>{if(pan){pan=null;tela.classList.remove('pan');setTimeout(()=>delete tela.dataset.arrastou,0)}});
tela.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();ME.zoom=Math.max(0.3,Math.min(2.5,ME.zoom*(e.deltaY<0?1.1:1/1.1)));aplicaZoom();},{passive:false});
/* painel lateral */
/* o texto fica como foi digitado (espaços e linhas novas inclusive); linhas em branco só são ignoradas no desenho */
function linhas(v){return String(v==null?'':v).replace(/\r/g,'').split('\n');}
/* forca=false (redesenho durante a digitação): o campo em que se está digitando não é reescrito, para não perder espaço, linha nova nem a posição do cursor */
function pv(id,v,forca){const el=$(id);if(!forca&&document.activeElement===el)return;if(el.type==='checkbox')el.checked=!!v;else el.value=v;}
function painel(forca){if(forca===undefined)forca=true;const n=noSel(),e=ligSel();$('me-pno').hidden=!n;$('me-plig').hidden=!e;$('me-pmapa').hidden=!!(n||e);
 if(n){pv('me-tit',n.tit.join('\n'),forca);pv('me-txt',n.txt.join('\n'),forca);pv('me-base',n.base.join('\n'),forca);pv('me-ntit',n.ntit,forca);pv('me-ntxt',n.ntxt,forca);
  pv('me-fundo',hex(n.fundo)||'#ffffff',forca);pv('me-borda',hex(n.borda)||'#2b4f6f',forca);pv('me-ctit',hex(n.ctit)||'#1b2a38',forca);pv('me-ctxt',hex(n.ctxt)||'#3d5566',forca);pv('me-forma',n.forma||'rbox',forca);
  $('me-estilos').querySelectorAll('button').forEach((b,i)=>{const s=ESTILOS[i];b.classList.toggle('on',hex(s.fundo)===hex(n.fundo)&&hex(s.borda)===hex(n.borda))});
  const fs=filhos(ME.m,n.id).length;$('me-rec').textContent=n.rec?'⊕ Expandir ramo':'⊖ Recolher ramo';$('me-rec-b').querySelector('span').textContent=n.rec?'Expandir':'Recolher';$('me-rec-b').querySelector('i').textContent=n.rec?'⊕':'⊖';$('me-rec').disabled=!fs;$('me-delramo').disabled=!fs;}
 if(e){pv('me-erot',(e.rot||[]).join(' '),forca);pv('me-etrac',e.trac,forca);pv('me-elado',e.lado,forca);pv('me-ecor',hex(e.cor)||'#5f7a8c',forca);
  $('me-esetas').querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',hex(SETAS[i].cor)===hex(e.cor)));}
 pv('me-dir',ME.m.dir,forca);pv('me-esp',ME.m.esp||'normal',forca);}
function focoTit(sel){setTimeout(()=>{const t=$('me-tit');if(!t||!noSel())return;t.focus();if(sel)t.select();else{t.setSelectionRange(t.value.length,t.value.length)}},60);}
function campo(id,fn){const el=$(id);el.addEventListener('focus',()=>{ME.digitando=false});
 el.addEventListener('input',()=>{const alvo=el.closest('#me-plig')?ligSel():noSel();if(!alvo&&!el.closest('#me-pmapa'))return;if(!ME.digitando){ME.digitando=true;guarda()}fn(alvo,el);ME.sujo=true;ME.daDigitacao=true;redesenha();});}
campo('me-tit',(n,el)=>{n.tit=linhas(el.value)});campo('me-txt',(n,el)=>{n.txt=linhas(el.value)});campo('me-base',(n,el)=>{n.base=linhas(el.value)});
campo('me-fundo',(n,el)=>{n.fundo=el.value;/* letra legível sobre o fundo escolhido */
 const esc=lum(n.fundo)<0.42;if(esc&&lum(n.ctit)<0.55){n.ctit='#ffffff';n.ctxt='#e6eef5';n.cbase='#bfe3e5';$('me-ctit').value=n.ctit;$('me-ctxt').value=n.ctxt}
 else if(!esc&&lum(n.ctit)>0.7){n.ctit='#1b2a38';n.ctxt='#3d5566';n.cbase='#2e6f73';$('me-ctit').value=n.ctit;$('me-ctxt').value=n.ctxt}});campo('me-borda',(n,el)=>{n.borda=el.value});campo('me-ctit',(n,el)=>{n.ctit=el.value});campo('me-ctxt',(n,el)=>{n.ctxt=el.value;n.cbase=n.cbase||el.value});
campo('me-erot',(e,el)=>{e.rot=el.value.trim()?[el.value]:[]});campo('me-ecor',(e,el)=>{e.cor=el.value});
['ntit','ntxt'].forEach(k=>$('me-'+k).addEventListener('change',()=>{const n=noSel();if(!n)return;const v=$('me-'+k).checked;opME(()=>{n[k]=v})}));
$('me-forma').addEventListener('change',()=>{const n=noSel();if(!n)return;opME(()=>{n.forma=$('me-forma').value})});
$('me-etrac').addEventListener('change',()=>{const e=ligSel();if(!e)return;opME(()=>{e.trac=$('me-etrac').checked})});
$('me-elado').addEventListener('change',()=>{const e=ligSel();if(!e)return;opME(()=>{e.lado=$('me-elado').checked})});
$('me-dir').addEventListener('change',()=>opME(()=>{ME.m.dir=$('me-dir').value},'Direção do mapa alterada.'));
$('me-esp').addEventListener('change',()=>opME(()=>{ME.m.esp=$('me-esp').value}));
ESTILOS.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.title=s.n;b.style.background=s.fundo;b.style.borderColor=s.borda;b.style.color=s.ctit;b.textContent='Aa';
 b.onclick=()=>{const n=noSel();if(!n)return;opME(()=>{Object.assign(n,{fundo:s.fundo,borda:s.borda,ctit:s.ctit,ctxt:s.ctxt,cbase:s.cbase});if(s.forma)n.forma=s.forma;else if(n.forma==='nota')n.forma='rbox'},'Estilo: '+s.n.toLowerCase()+'.')};$('me-estilos').appendChild(b);});
SETAS.forEach((s,i)=>{const b=document.createElement('button');b.type='button';b.title=s.n;b.style.background=s.cor;
 b.onclick=()=>{const e=ligSel();if(!e)return;opME(()=>{e.cor=s.cor;e.crot=s.crot})};$('me-esetas').appendChild(b);void i;});
$('me-edel').onclick=()=>MEA.del();
document.querySelectorAll('#mapa-ed [data-me]').forEach(b=>b.addEventListener('click',()=>{const a=b.dataset.me;if(MEA[a])MEA[a]();}));
function botoesME(){const n=!!noSel();document.querySelectorAll('#mapa-ed [data-me]').forEach(b=>{const a=b.dataset.me;if(['filho','irmao','acima','ligar','mover','antes','depois','rec','delramo'].includes(a))b.disabled=!n;
  if(a==='del')b.disabled=!n&&!ligSel();b.classList.toggle('on',(a==='ligar'&&ME.modo==='ligar')||(a==='mover'&&ME.modo==='mover'))});
 $('me-undo').disabled=!ME.hist.length;$('me-redo').disabled=!ME.fut.length;$('me-orig').disabled=!ME.id;}
$('me-undo').onclick=()=>{if(!ME.hist.length)return;ME.fut.push(JSON.stringify(ME.m));ME.m=JSON.parse(ME.hist.pop());ME.sujo=true;ME.daDigitacao=false;ME.digitando=false;if(ME.sel&&!noSel())ME.sel=null;if(ME.selE&&!ligSel())ME.selE=null;meAviso('Desfeito.','ok');redesenha(true);};
$('me-redo').onclick=()=>{if(!ME.fut.length)return;ME.hist.push(JSON.stringify(ME.m));ME.m=JSON.parse(ME.fut.pop());ME.sujo=true;ME.daDigitacao=false;ME.digitando=false;if(ME.sel&&!noSel())ME.sel=null;meAviso('Refeito.','ok');redesenha(true);};
$('me-zmenos').onclick=()=>{ME.zoom=Math.max(0.3,ME.zoom/1.15);aplicaZoom()};$('me-zmais').onclick=()=>{ME.zoom=Math.min(2.5,ME.zoom*1.15);aplicaZoom()};$('me-zfit').onclick=ajusta;
document.addEventListener('keydown',e=>{if(!MEo.classList.contains('on'))return;e.stopPropagation();const campoTexto=e.target.closest&&e.target.closest('input,textarea,select');
 if(e.key==='Escape'){e.preventDefault();if(ME.modo){ME.modo=null;meAviso('Cancelado.');botoesME();return}if(campoTexto){e.target.blur();return}if(ME.sel||ME.selE){ME.sel=null;ME.selE=null;marcaSelME();return}fechaME();return}
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key==='z'||e.key==='Z')&&!campoTexto){e.preventDefault();(e.shiftKey?$('me-redo'):$('me-undo')).click();return}
 if((e.ctrlKey||e.metaKey)&&(e.key==='y'||e.key==='Y')&&!campoTexto){e.preventDefault();$('me-redo').click();return}
 if(campoTexto){if(e.key==='Tab'&&!e.shiftKey&&e.target.id==='me-tit'&&(e.ctrlKey||e.altKey)){e.preventDefault();MEA.filho()}return}
 if(e.key==='Tab'){e.preventDefault();MEA.filho();return}
 if(e.key==='Enter'){e.preventDefault();if(e.shiftKey)MEA.acima();else MEA.irmao();return}
 if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();MEA.del();return}
 if(e.key==='F2'){e.preventDefault();focoTit(true);return}
 if(e.key===' '&&noSel()){e.preventDefault();MEA.rec();return}},true);
async function abreMapa(id){const ud=APP.ud;if(!ud||!ud.mapas[id]){aviso('Mapa não encontrado.','erro');return}ME.id=id;const r=ud.mapas[id];
 let m=r.m?JSON.parse(JSON.stringify(r.m)):null;
 if((!m||!m.nos||!m.nos.length)&&r.svg){/* mapa importado (só o desenho): lê o modelo a partir do SVG */try{const d=new DOMParser().parseFromString(r.svg,'image/svg+xml');const sv=d.documentElement;if(sv&&sv.nodeName.toLowerCase()==='svg'){const mm=lerSVG(sv);if(mm.nos.length)m=mm}}catch(e){console.error(e)}}
 if(!m||!m.nos||!m.nos.length)m=modeloNovo();
 Object.assign(ME,{m,sel:null,selE:null,hist:[],fut:[],zoom:1,modo:null,sujo:!r.svg,svg:null,digitando:false});
 $('me-titulo').textContent=tituloDe(m);MEo.classList.add('on');try{document.activeElement&&document.activeElement.blur()}catch(e){}MEo.querySelector('.me-box').focus({preventScroll:true});document.documentElement.classList.add('me-aberto');tela.replaceChildren();
 meAviso('Preparando o editor de mapas…');try{await motor()}catch(e){meAviso('Não foi possível abrir o motor dos mapas neste navegador: '+e.message,'erro');return}
 await desenhaME();ajusta();if(ME.zoom>1)ME.zoom=1,aplicaZoom();
 meAviso('Clique num nó para editar. Tab cria um ramo abaixo, Enter um ramo ao lado, Delete exclui, espaço recolhe ou expande. Arraste o fundo para navegar; Ctrl + roda do mouse muda o zoom.');painel();botoesME();}
MEo.addEventListener('mousedown',e=>{if(e.target.closest('button'))e.preventDefault()});
document.addEventListener('keyup',e=>{if(MEo.classList.contains('on')&&e.key===' '&&e.target.closest&&e.target.closest('button'))e.preventDefault()},true);
function fechaME(forcar){if(!forcar&&ME.sujo&&!confirm('Sair sem salvar as mudanças deste mapa?'))return;clearTimeout(rdT);MEo.classList.remove('on');document.documentElement.classList.remove('me-aberto');
 const id=ME.id;ME.id=null;ME.m=null;ME.svg=null;tela.replaceChildren();
 if(id&&APP.ud&&APP.ud.mapas[id]&&!APP.ud.mapas[id].svg){/* mapa novo nunca salvo: some */APP.ud.ins=APP.ud.ins.filter(x=>x.id!==id);delete APP.ud.mapas[id];APP.salvaUD();APP.redesenhaMantendo();}}
$('me-no').onclick=()=>fechaME();
$('me-ok').onclick=async()=>{const id=ME.id;if(!id)return;
 let svg;try{svg=await gera(ME.m,tituloDe(ME.m))}catch(e){meAviso('Não foi possível salvar: '+e.message,'erro');return}
 APP.ud.mapas[id]={m:ME.m,svg:svgTexto(svg),titulo:tituloDe(ME.m)};ME.sujo=false;APP.salvaUD();poeNaLinha(id);fechaME(true);aviso('Mapa salvo.','ok');};
$('me-orig').onclick=()=>{const id=ME.id;if(!id)return;if(!confirm('Excluir este mapa mental?'))return;ME.sujo=false;fechaME(true);APP.ud.ins=APP.ud.ins.filter(x=>x.id!==id);delete APP.ud.mapas[id];APP.salvaUD();APP.redesenhaMantendo();aviso('Mapa excluído.','ok');};

/* ---------- integração com as tabelas ---------- */
function tituloDe(m){const r=m&&m.nos&&m.nos[0];const t=r?(r.tit||[]).filter(x=>String(x).trim()).join(' '):'';return t||'Mapa mental';}
function poeNaLinha(id){const row=document.querySelector('#tab .ln.m[data-ins="'+CSS.escape(id)+'"]');if(!row){APP.redesenhaMantendo();return}
 if(window.Folga)Folga.enche(row);const r=APP.ud.mapas[id];row.querySelector('.dwrap').innerHTML=r.svg||'<p class="mini">Mapa vazio — clique em “editar mapa”.</p>';const t=row.querySelector('.mtt span');if(t)t.textContent='🗺 '+(r.titulo||'Mapa mental');}
const Mapas={
 /* row: a linha (artigo, título, outra linha inserida) junto da qual entra; sem ela, no alto da tabela */
 cria(row,lado){const ud=APP.ud;if(!ud)return;const id=APP.novoId();const ins={id,k:'mapa'};if(row)APP.poeJunto(ins,row,lado||'depois');else{ins.antes='_topo';ud.ins.push(ins)}
  ud.mapas[id]={m:modeloNovo(),svg:'',titulo:'Mapa mental'};APP.redesenhaMantendo();abreMapa(id);},
 abre:abreMapa,
};
document.addEventListener('click',async e=>{const b=e.target.closest&&e.target.closest('#tab .me-abre');if(b){e.preventDefault();abreMapa(b.dataset.mapa);return}
 const g=e.target.closest&&e.target.closest('#tab .ln.m .dwrap svg g.node.rec');if(!g)return;const row=g.closest('.ln.m');const id=row.dataset.ins;const r=APP.ud.mapas[id];if(!r||!r.m)return;
 const n=r.m.nos.find(x=>x.id===g.dataset.no);if(!n)return;n.rec=false;try{const svg=await gera(r.m,tituloDe(r.m));r.svg=svgTexto(svg);APP.salvaUD();poeNaLinha(id)}catch(x){console.error(x)}});
document.addEventListener('dblclick',e=>{const w=e.target.closest&&e.target.closest('#tab .ln.m .dwrap');if(w){abreMapa(w.closest('.ln.m').dataset.ins)}});
window.Mapas=Mapas;
})();
