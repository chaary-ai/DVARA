// Testa a reserva de cota de e-mail: venda espera quando a cota do dia está no fim, e o alarme sai uma vez por dia
const fs=require('fs'); const vm=require('vm'); const path=require('path');
const sent=[]; const props={}; const falhas=[]; const ok=(c,m)=>{ if(!c) falhas.push(m); };
let cota=100;
function Sheet(){ this.rows=[]; }
Sheet.prototype.appendRow=function(r){this.rows.push(r.slice());};
Sheet.prototype.setFrozenRows=function(){};
Sheet.prototype.deleteRow=function(r){this.rows.splice(r-1,1);};
Sheet.prototype.getLastRow=function(){return this.rows.length;};
Sheet.prototype.getRange=function(r,c,nr,nc){ const s=this; nr=nr||1; nc=nc||1;
  return {getValue:()=>(s.rows[r-1]||[])[c-1], getValues:()=>s.rows.slice(r-1,r-1+nr).map(x=>{const y=x.slice(c-1,c-1+nc); while(y.length<nc) y.push(''); return y;}), setValue:v=>{s.rows[r-1][c-1]=v;}, setValues:vs=>{vs.forEach((row,k)=>row.forEach((v,q)=>{s.rows[r-1+k][c-1+q]=v;}));}}; };
const sheets={};
const RealDate=Date; let agora=new RealDate('2026-12-24T18:00:00Z'); // 15h em Brasília
const ctx={console, JSON, String, encodeURIComponent, Math, Buffer,
 Date: class extends RealDate{constructor(...a){ super(...(a.length?a:[agora])); } static now(){return +agora;}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{createTextOutput:t=>t}, HtmlService:{createHtmlOutput:h=>({h, setTitle(){return this;}})},
 ScriptApp:{getProjectTriggers:()=>[],deleteTrigger(){},newTrigger:()=>({timeBased:()=>({everyMinutes:()=>({create(){}})})})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null, setProperty:(k,v)=>{props[k]=v;}})},
 SpreadsheetApp:{openById:()=>({getSheetByName:n=>sheets[n]||null, insertSheet:n=>(sheets[n]=new Sheet())})},
 MailApp:{sendEmail:o=>{sent.push(o); cota--;}, getRemainingDailyQuota:()=>cota},
 Utilities:{getUuid:()=>'segredo', computeHmacSha256Signature:(m,k)=>Array.from(require('crypto').createHmac('sha256',k).update(m).digest()), base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),formatDate:(d,tz,p)=>{const s=new RealDate(d).toLocaleString('sv-SE',{timeZone:tz}); const [D,T]=s.split(' '); const [y,m,dd]=D.split('-'); return p==='H'?String(Number(T.slice(0,2))):p==='HH:mm'?T.slice(0,5):p==='dd/MM'?`${dd}/${m}`:p==='dd/MM/yyyy HH:mm'?`${dd}/${m}/${y} ${T.slice(0,5)}`:`${dd}/${m}/${y}`;}},
 UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>'{"collection":[]}'})}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'Codigo.gs'),'utf8'),ctx);
ok(vm.runInContext('AVISAR_CADA_MAPEAMENTO',ctx)===false,'aviso a cada Mapeamento desligado');
const M=new Sheet(); sheets.Mapeamentos=M; M.appendRow(['Data']);
for(let k=0;k<3;k++) M.appendRow([new RealDate('2026-12-23T12:00:00Z'),'Pessoa '+k,'1199','p'+k+'@x.com','Controle','frase','emoção','','','','']);
// cota folgada: manda os três
cota=100; ctx.enviarSeguimentos_();
ok(sent.filter(m=>/@x.com/.test(m.to)).length===3,'com cota, os três acompanhamentos saem');
// cota no fim: não manda venda, alarme uma vez
for(let k=0;k<3;k++) M.appendRow([new RealDate('2026-12-23T12:00:00Z'),'Outra '+k,'1199','o'+k+'@x.com','Controle','frase','emoção','','','','']);
cota=12; const n0=sent.length; ctx.enviarSeguimentos_(); ctx.enviarSeguimentos_();
const novos=sent.slice(n0);
ok(!novos.some(m=>/o\d@x.com/.test(m.to)),'cota no fim: acompanhamento espera');
ok(novos.filter(m=>/Cota de e-mail/.test(m.subject)).length===1,'alarme sai uma vez só no dia');
ok(M.rows.slice(4).every(r=>!r[9]),'quem ficou sem e-mail continua na fila pra amanhã');
// leitura com cota quase zerada não sai
cota=4; const n1=sent.length; ctx.enviarLeitura_({nome:'Ana',email:'ana@x.com',leitura:'Texto'}); ok(sent.length===n1,'com 4 envios restando, a cópia da leitura não sai');
cota=50; ctx.enviarLeitura_({nome:'Ana',email:'ana@x.com',leitura:'Texto'}); ok(sent.some(m=>m.to==='ana@x.com'),'com cota, a cópia da leitura sai');
// Funil
for(const e of ['abertura','abertura','q0','contato','<script>','abertura']) ctx.doPost({postData:{contents:JSON.stringify({origem:'etapa',etapa:e})}});
const F=sheets.Funil.rows; const cont=n=>(F.find(r=>r[1]===n)||[])[2];
ok(cont('abertura')===3 && cont('q0')===1 && cont('contato')===1,'funil conta por etapa e por dia');
ok(!F.some(r=>/script/.test(r[1])),'etapa com nome estranho é ignorada');
// Relatório diário
{ const F=sheets.Funil; F.rows=[F.rows[0]];
  const ontem='23/12/2026';
  [['abertura',100],['q0',80],['q1',75],['q2',70],['q3',68],['q4',66],['q5',65],['frase',50],['emocao',48],['contato',47],['leitura',45],['agenda_aberta',12],['horario_reservado',6]].forEach(r=>F.appendRow([ontem,r[0],r[1]]));
  sheets.Pagamentos=new Sheet(); sheets.Pagamentos.appendRow(['Data']); sheets.Pagamentos.appendRow([new RealDate('2026-12-23T15:00:00Z')]); sheets.Pagamentos.appendRow([new RealDate('2026-12-23T16:00:00Z')]);
  cota=100; agora=new RealDate('2026-12-24T10:30:00Z'); // 7h30: ainda não
  const n0=sent.length; ctx.relatorioDiario_(); ok(sent.length===n0,'antes das 8h não manda relatório');
  agora=new RealDate('2026-12-24T11:05:00Z'); ctx.relatorioDiario_(); ctx.relatorioDiario_();
  const rel=sent.slice(n0).filter(m=>/^Funil do Mapeamento/.test(m.subject));
  ok(rel.length===1,'relatório sai uma vez por dia');
  ok(rel[0] && /100 abriram, 2 pagaram/.test(rel[0].subject),'assunto com abriram e pagaram: '+(rel[0]&&rel[0].subject));
  ok(rel[0] && /Abriram a agenda/.test(rel[0].htmlBody) && /73%/.test(rel[0].htmlBody),'aponta a maior perda (leitura → agenda, 73%)');
}
// Limpeza mensal: só apaga Mapeamento de mais de 12 meses sem pagamento, uma vez por mês
{ const L=new Sheet(); L.appendRow(['Data']); const velho=new RealDate('2025-11-01T12:00:00Z'), novo=new RealDate('2026-06-01T12:00:00Z');
  L.appendRow([velho,'Velho','1','v@x.com','','','','','','','']); L.appendRow([velho,'Velho pago','1','vp@x.com','','','','','sim · 02/11/2025','','']); L.appendRow([novo,'Recente','1','r@x.com','','','','','','','']);
  const guarda=sheets.Mapeamentos; sheets.Mapeamentos=L; delete props.LIMPEZA_MES; ctx.limpezaMensal_();
  ok(L.rows.length===3 && !L.rows.some(r=>r[1]==='Velho') && L.rows.some(r=>r[1]==='Velho pago') && L.rows.some(r=>r[1]==='Recente'),'limpeza apaga só o antigo sem pagamento');
  L.appendRow([velho,'Outro velho','1','o@x.com','','','','','','','']); ctx.limpezaMensal_(); ok(L.rows.some(r=>r[1]==='Outro velho'),'limpeza roda uma vez por mês');
  sheets.Mapeamentos=guarda; }
if(falhas.length){ console.log('FALHOU:\n - '+falhas.join('\n - ')); process.exit(1); }
console.log('Cota: tudo certo.');
