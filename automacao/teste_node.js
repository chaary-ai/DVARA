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
const pagos=()=>sent.filter(m=>/^Pagamento aprovado/.test(m.subject));
const leads=sent.filter(m=>/^Mapeamento concluído/.test(m.subject));
const falhas=[];
const ok=(cond,msg)=>{ if(!cond) falhas.push(msg); };
ok(leads.length===1,'devia sair 1 aviso de Mapeamento concluído');
ok(pagos().length===1,'a compra T1 devia gerar 1 e-mail só, mesmo reenviada');
ok(sheets.Pagamentos.rows.length===2,'Pix gerado e token errado não podiam virar linha');
ok(/^sim/.test(sheets.Mapeamentos.rows[1][8]),'o Mapeamento devia ficar marcado como pago (achado pelo telefone)');
ok(/23\/12\/2026 14:00/.test(pagos()[0].subject),'o horário do Calendly devia aparecer no assunto');
ok(/wa\.me\/5519988887777/.test(pagos()[0].htmlBody),'o botão de WhatsApp devia ter o número com 55');
props.CALENDLY_TOKEN=null; post({status:'authorized',token:'tok123',transaction:{hash:'T2'},item:{product_name:'Espelho'},customer:{name:'Bia',email:'bia@x.com',phone:{ddd:'11',number:'91234-5678'}}});
const e2=pagos()[1];
ok(e2 && /Espelho/.test(e2.subject),'a compra do Espelho devia gerar e-mail');
ok(e2 && /não encontrei pelo e-mail/.test(e2.htmlBody),'compra sem quiz devia avisar que não achou o Mapeamento');
if(falhas.length){ console.log('FALHOU:\n - '+falhas.join('\n - ')); process.exit(1); }
console.log('Tudo certo: '+sent.length+' e-mails simulados, nenhum repetido.');
