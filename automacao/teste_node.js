// Simula os serviços do Google para testar a lógica do Codigo.gs
const fs=require('fs'); const vm=require('vm');
const sent=[]; const fetched=[]; const props={TICTO_TOKEN:'tok123',CALENDLY_TOKEN:'cal456'};
function Sheet(name){ this.name=name; this.rows=[]; }
Sheet.prototype.appendRow=function(r){this.rows.push(r.slice());};
Sheet.prototype.setFrozenRows=function(){};
Sheet.prototype.getLastRow=function(){return this.rows.length;};
Sheet.prototype.getRange=function(r,c,nr,nc){ const s=this; nr=nr||1; nc=nc||1;
  return {getValues:()=>s.rows.slice(r-1,r-1+nr).map(x=>x.slice(c-1,c-1+nc)), setValue:v=>{s.rows[r-1][c-1]=v;}}; };
const sheets={};
const ctx={console, JSON, Date, String, encodeURIComponent,
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{createTextOutput:t=>t},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null})},
 SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n]||null, insertSheet:n=>(sheets[n]=new Sheet(n))})},
 MailApp:{sendEmail:o=>sent.push(o)},
 Utilities:{formatDate:(d,tz,p)=>{const s=new Date(d).toLocaleString('sv-SE',{timeZone:tz}); const [D,T]=s.split(' '); const [y,m,dd]=D.split('-'); return p==='HH:mm'?T.slice(0,5):`${dd}/${m}/${y}`;}},
 UrlFetchApp:{fetch:(u,o)=>{fetched.push([u,o.headers.Authorization]); return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({collection:[{start_time:'2026-12-23T17:00:00.000000Z',location:{join_url:'https://meet.google.com/abc'}}]})};}}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(require('path').join(__dirname,'Codigo.gs'),'utf8'),ctx);
const post=o=>ctx.doPost({postData:{contents:JSON.stringify(o)}});
// 1 quiz envia (sem e-mail, so whatsapp)
console.log('quiz:',post({origem:'mapeamento',nome:'Ana Souza',whatsapp:'(19) 98888-7777',email:'',resultado:'Filtro Busca',frase:'me olha',emocao:'medo',respostas:{trava:1}}));
// 2 ticto pix gerado (deve ignorar)
post({status:'pix_created',token:'tok123',customer:{name:'Ana'},transaction:{hash:'T1'}});
// 3 token errado (deve ignorar)
post({status:'authorized',token:'x',customer:{name:'Ana'},transaction:{hash:'T1'}});
// 4 aprovado, achar pelo telefone
const pago={status:'authorized',token:'tok123',transaction:{hash:'T1'},item:{product_name:'Sessão Panorama'},customer:{name:'Ana Souza',email:'Ana@Mail.com',phone:{ddi:'55',ddd:'19',number:'988887777'}}};
post(pago); post(pago); // reenviado: nao duplica
console.log('mapeamentos:',JSON.stringify(sheets.Mapeamentos.rows));
console.log('pagamentos:',JSON.stringify(sheets.Pagamentos.rows.map(r=>r.slice(1))));
console.log('emails:',sent.length, sent[0]&&sent[0].subject);
console.log((sent[0].htmlBody.match(/wa\.me\/[^"]+/)||[''])[0].slice(0,140));
console.log('calendly url:',decodeURIComponent(fetched[0][0]).slice(0,170), fetched[0][1]);
// 5 compra sem quiz e sem calendly token
props.CALENDLY_TOKEN=null; post({status:'authorized',token:'tok123',transaction:{hash:'T2'},item:{product_name:'Espelho'},customer:{name:'Bia',email:'bia@x.com',phone:{ddd:'11',number:'91234-5678'}}});
console.log('email2:',sent[1].subject,'|',/não encontrei pelo e-mail/.test(sent[1].htmlBody),/Calendly/.test(sent[1].htmlBody));
