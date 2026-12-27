// Testa o pedido de depoimento: só quem topou, só depois de DEPOIMENTO_DIAS, uma vez, nunca pra quem faltou.
const fs=require('fs'), vm=require('vm');
const sent=[], sheets={};
function Sheet(n){this.rows=[];}
Sheet.prototype.appendRow=function(r){this.rows.push(r.slice());};
Sheet.prototype.setFrozenRows=function(){};
Sheet.prototype.getLastRow=function(){return this.rows.length;};
Sheet.prototype.getRange=function(r,c,nr,nc){const s=this;nr=nr||1;nc=nc||1;return{getValue:()=>(s.rows[r-1]||[])[c-1],getValues:()=>s.rows.slice(r-1,r-1+nr).map(x=>{const y=x.slice(c-1,c-1+nc);while(y.length<nc)y.push('');return y;}),setValue:v=>{s.rows[r-1][c-1]=v;},setValues:vs=>{vs.forEach((row,k)=>row.forEach((v,q)=>{s.rows[r-1+k][c-1+q]=v;}));}};};
const AGORA0=new Date('2026-12-27T15:00:00Z'); // 12h em Brasília
const Fixo=class extends Date{constructor(...a){super(...(a.length?a:[AGORA0]));} static now(){return +AGORA0;}};
const ctx={console,JSON,Date:Fixo,String,encodeURIComponent,Math,
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){}})},
 SpreadsheetApp:{openById:()=>({getSheetByName:n=>sheets[n]||null,insertSheet:n=>(sheets[n]=new Sheet(n))})},
 MailApp:{sendEmail:o=>sent.push(o),getRemainingDailyQuota:()=>100},
 Utilities:{formatDate:(d,tz,p)=>{const s=new Date(d).toLocaleString('sv-SE',{timeZone:tz});const [D,T]=s.split(' ');const [y,m,dd]=D.split('-');return p==='H'?String(Number(T.slice(0,2))):p==='HH:mm'?T.slice(0,5):`${dd}/${m}/${y}`;}}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname,'Codigo.gs'),'utf8').replace('const DEPOIMENTO_ATIVO = false','const DEPOIMENTO_ATIVO = true'),ctx);
const CAB_ANA=vm.runInContext('CAB_ANA',ctx), CAB_PAG=vm.runInContext('CAB_PAG',ctx);
const DIA=864e5, d=n=>new Date(+AGORA0-n*DIA);
const ana=ctx.aba_('Anamneses',CAB_ANA);
const fila=(email,topa)=>{const l=new Array(CAB_ANA.length).fill('');l[0]=d(5);l[1]='Pessoa';l[2]=email;l[CAB_ANA.length-1]=topa;ana.appendRow(l);};
fila('a@x.com','sim'); fila('b@x.com','não'); fila('c@x.com','sim'); fila('d@x.com','sim'); fila('e@x.com','sim');
const pag=ctx.aba_('Pagamentos',CAB_PAG);
const pg=(email,dias,presenca)=>{const l=new Array(CAB_PAG.length).fill('');l[0]=d(dias+2);l[2]='Sessão Panorama';l[3]='Ana Souza';l[4]=email;l[9]=d(dias);l[12]=presenca||'';pag.appendRow(l);};
pg('A@x.com',4); pg('b@x.com',4); pg('c@x.com',4,'faltou · marcado em 24/12/2026'); pg('d@x.com',1); pg('e@x.com',20); pg('a@x.com',3.5);
ctx.pedirDepoimentos_();
const falhas=[], ok=(c,m)=>{if(!c)falhas.push(m);};
ok(sent.length===1,'devia sair 1 pedido só, saíram '+sent.length);
ok(sent[0]&&sent[0].to==='a@x.com','o pedido devia ir pra quem topou e já passou 3 dias');
ok(sent[0]&&!/!/.test(sent[0].htmlBody),'sem exclamação no e-mail');
ok(/^\d\d\/\d\d\/\d{4}/.test(pag.rows[1][13]),'linha de a@x devia ficar marcada com a data');
ok(!pag.rows[2][13],'quem não topou fica sem marca e sem e-mail');
ok(pag.rows[3][13]==='não: faltou','quem faltou fica marcado e não recebe');
ok(!pag.rows[4][13],'sessão de ontem ainda não pede');
ok(!pag.rows[5][13],'sessão antiga (fora da janela) não pede');
ok(pag.rows[6][13]==='não: já pedido antes','segunda sessão da mesma pessoa não repete o pedido');
const n=sent.length; ctx.pedirDepoimentos_(); ok(sent.length===n,'rodar de novo não reenvia');
if(falhas.length){console.log('FALHOU:\n- '+falhas.join('\n- '));process.exit(1);} console.log('Depoimento: tudo certo (1 pedido, faltou e repetição barrados).');
