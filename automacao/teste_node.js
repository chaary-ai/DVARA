// Simula os serviços do Google para testar a lógica do Codigo.gs
const fs=require('fs'); const vm=require('vm');
const sent=[]; const fetched=[]; const props={TICTO_TOKEN:'tok123',CALENDLY_TOKEN:'cal456'};
function Sheet(name){ this.name=name; this.rows=[]; }
Sheet.prototype.appendRow=function(r){this.rows.push(r.slice());};
Sheet.prototype.setFrozenRows=function(){};
Sheet.prototype.getLastRow=function(){return this.rows.length;};
Sheet.prototype.getRange=function(r,c,nr,nc){ const s=this; nr=nr||1; nc=nc||1;
  return {getValue:()=>(s.rows[r-1]||[])[c-1], getValues:()=>s.rows.slice(r-1,r-1+nr).map(x=>{const y=x.slice(c-1,c-1+nc); while(y.length<nc) y.push(''); return y;}), setValue:v=>{s.rows[r-1][c-1]=v;}, setValues:vs=>{vs.forEach((row,k)=>row.forEach((v,q)=>{s.rows[r-1+k][c-1+q]=v;}));}}; };
const sheets={}; let eventos=[{start_time:'2026-12-23T17:00:00.000000Z',location:{type:'zoom',join_url:'https://zoom.us/j/123'}}];
// Relógio fixo: o teste não pode depender da hora em que roda
const AGORA0=new Date('2026-12-22T12:00:00Z'); const Fixo=class extends Date{constructor(...a){ super(...(a.length?a:[AGORA0])); } static now(){return +AGORA0;}};
const ctx={console, JSON, Date: Fixo, String, encodeURIComponent,
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{createTextOutput:t=>t}, HtmlService:{createHtmlOutput:h=>({h, setTitle(){return this;}})}, ScriptApp:{getService:()=>({getUrl:()=>'https://script.google.com/exec'}), getProjectTriggers:()=>[],deleteTrigger(){},newTrigger:()=>({timeBased:()=>({everyMinutes:()=>({create(){}})})})}, Math, Buffer,
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null, setProperty:(k,v)=>{props[k]=v;}})},
 SpreadsheetApp:{openById:()=>({getSheetByName:n=>sheets[n]||null, insertSheet:n=>(sheets[n]=new Sheet(n))})},
 MailApp:{sendEmail:o=>sent.push(o)},
 Utilities:{getUuid:()=>'segredo-teste', computeHmacSha256Signature:(m,k)=>Array.from(require('crypto').createHmac('sha256',k).update(m).digest()), base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),formatDate:(d,tz,p)=>{const s=new Date(d).toLocaleString('sv-SE',{timeZone:tz}); const [D,T]=s.split(' '); const [y,m,dd]=D.split('-'); return p==='H'?String(Number(T.slice(0,2))):p==='HH:mm'?T.slice(0,5):`${dd}/${m}/${y}`;}},
 UrlFetchApp:{fetch:(u,o)=>{fetched.push([u,o.headers.Authorization]); return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({collection:eventos})};}}};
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
ok(leads.length===0,'Mapeamento comum não avisa mais a Charlotte (aviso desligado pra poupar cota)');
{ const n=sent.length; ctx.salvarMapeamento_({nome:'Bia',email:'b@x.com',resultado:'acolhimento',respostas:{}}); ok(sent.slice(n).filter(m=>/^Mapeamento concluído: acolhimento/.test(m.subject)).length===1,'acolhimento continua avisando a Charlotte'); }
ok(pagos().length===1,'a compra T1 devia gerar 1 e-mail só, mesmo reenviada');
ok(sheets.Pagamentos.rows.length===2,'Pix gerado e token errado não podiam virar linha');
ok(/^sim/.test(sheets.Mapeamentos.rows[1][8]),'o Mapeamento devia ficar marcado como pago (achado pelo telefone)');
ok(/23\/12\/2026 14:00/.test(pagos()[0].subject),'o horário do Calendly devia aparecer no assunto');
ok(/wa\.me\/5519988887777/.test(pagos()[0].htmlBody),'o botão de WhatsApp devia ter o número com 55');
props.CALENDLY_TOKEN=null; post({status:'authorized',token:'tok123',transaction:{hash:'T2'},item:{product_name:'Espelho'},customer:{name:'Bia',email:'bia@x.com',phone:{ddd:'11',number:'91234-5678'}}});
const e2=pagos()[1];
ok(e2 && /Espelho/.test(e2.subject),'a compra do Espelho devia gerar e-mail');
ok(e2 && /não encontrei pelo e-mail/.test(e2.htmlBody),'compra sem quiz devia avisar que não achou o Mapeamento');
// Lembretes
const linhaT1=sheets.Pagamentos.rows[1];
ok(linhaT1[10] instanceof Date && linhaT1[10].toISOString()==='2026-12-22T17:00:00.000Z','sessão em outro dia: lembrete 24h antes');
ok(/24 horas antes, chega no seu e-mail/.test(decodeURIComponent(pagos()[0].htmlBody)),'a mensagem de WhatsApp devia avisar do lembrete de 24h');
ok(/online, pelo Zoom/.test(decodeURIComponent(pagos()[0].htmlBody)),'a mensagem devia dizer o local');
props.CALENDLY_TOKEN='cal456'; linhaT1[10]=new Date(+AGORA0-60000);
const antes=sent.length; ctx.enviarLembretes();
const lemb=sent.slice(antes).filter(m=>!/^Funil do Mapeamento/.test(m.subject));
ok(lemb.length===1 && lemb[0].to==='ana@mail.com','devia mandar 1 lembrete para a cliente');
ok(lemb[0] && /zoom\.us\/j\/123/.test(lemb[0].htmlBody) && /wa\.me\/5519989278989/.test(lemb[0].htmlBody),'lembrete com link do Zoom e WhatsApp da Charlotte');
ctx.enviarLembretes(); ok(sent.slice(antes).filter(m=>!/^Funil do Mapeamento/.test(m.subject)).length===1,'lembrete não pode sair duas vezes');
// sessão cancelada antes do lembrete
const comp=new Date(); const ini=new Date(comp.getTime()+5*3600*1000);
ok(+ctx.horaDoLembrete_(ini,comp)===ini.getTime()-3*3600*1000 || ctx.formatar_(ini,'yyyy-MM-dd')!==ctx.formatar_(comp,'yyyy-MM-dd'),'mesmo dia: lembrete 3h antes');
ok(ctx.horaDoLembrete_(new Date(comp.getTime()+2*3600*1000),comp)===null,'menos de 3h: sem lembrete');
eventos=[{start_time:'2026-12-24T13:00:00Z',location:{type:'physical',location:'R. Hilário'}}];
post({status:'authorized',token:'tok123',transaction:{hash:'T3'},item:{product_name:'Sessão Panorama'},customer:{name:'Cris',email:'cris@x.com',phone:{ddd:'19',number:'97777-1111'}}});
ok(/presencial, na R\. Hilário Magro Junior/.test(decodeURIComponent(pagos()[pagos().length-1].htmlBody)),'presencial devia trazer o endereço');
const l3=sheets.Pagamentos.rows[sheets.Pagamentos.rows.length-1]; l3[10]=new Date(+AGORA0-60000); eventos=[];
const a2=sent.length; ctx.enviarLembretes(); ok(sent.length===a2 && /não enviado/.test(l3[11]),'sessão cancelada: não manda lembrete');
// leitura por e-mail: só sai quando tem e-mail e texto
const b4=sent.length;
post({origem:'mapeamento',nome:'Caio Lima',whatsapp:'(19) 97777-6666',email:'caio@x.com',resultado:'Filtro Busca',frase:'x',emocao:'medo',respostas:{},leitura:'O SEU FILTRO: BUSCA\n\nVocê já fez muita coisa.\n\n<script>x</script>'});
const lei=sent.slice(b4).filter(m=>m.to==='caio@x.com');
ok(lei.length===1 && /A sua leitura/.test(lei[0].subject),'a pessoa devia receber 1 e-mail com a leitura');
ok(lei.length && /wa\.me\/5519989278989\?text=/.test(lei[0].htmlBody),'o e-mail da leitura devia ter o botão de WhatsApp');
ok(lei.length && /\?agendar/.test(lei[0].htmlBody) && !/<script>/.test(lei[0].htmlBody),'o e-mail da leitura devia ter o botão de agendar e escapar HTML');
// anamnese
const b5=sent.length;
post({origem:'anamnese',nome:'Caio Lima',email:'caio@x.com',whatsapp:'19977776666',nascimento:'1990-01-01',cidade:'Campinas',hipnose:'Não',motivos:['Ansiedade','Insônia'],intensidade:'7',afeta:'durmo mal',tempo:'2 a 4 anos',medicacao:'nenhuma',acompanhamento:'não',praticas:'meditação',chegou:'Instagram',concordo:true,condicoes:['Diabetes'],condicoesDetalhe:'tipo 2, controlado',responsavel:'Rita Lima',responsavelWhats:'(19) 97777-1111'});
ok(sheets.Anamneses.rows[1][16]==='Diabetes'&&sheets.Anamneses.rows[1][18]==='Rita Lima'&&sheets.Anamneses.rows[0].length===21&&sheets.Anamneses.rows[1][20]==='não','condições, responsável e depoimento deviam ir pra planilha');
ok(sent.some(m=>/^Anamnese recebida · Caio Lima · menor de idade/.test(m.subject)),'menor de idade devia aparecer no assunto do aviso');
post({origem:'anamnese',nome:'Lia',email:'lia@x.com',motivos:['Ansiedade'],condicoes:['Psicose ou esquizofrenia'],concordo:true});
ok(sent.some(m=>/^Anamnese recebida · Lia · conferir antes da sessão: psicose/.test(m.subject)),'psicose devia aparecer no assunto do aviso');
ok(sheets.Anamneses && sheets.Anamneses.rows.length===3 && sheets.Anamneses.rows[1][7]==='Ansiedade, Insônia','a anamnese devia virar linha com os motivos juntos');
ok(sent.slice(b5).some(m=>/^Anamnese recebida/.test(m.subject)&&m.to==='dvara.medicinaviva@gmail.com'),'a Charlotte devia receber o aviso da anamnese');
ok(!sent.some(m=>/9d86c9/.test(m.htmlBody||'')),'nenhum e-mail pode ter o lilás antigo');
// confirmação para a cliente depois do pagamento
const conf=sent.filter(m=>/está confirmada$/.test(m.subject));
ok(conf.some(m=>m.to==='ana@mail.com' && /Sessão Panorama/.test(m.subject) && /obrigado\.html#ficha/.test(m.htmlBody)),'a cliente da Panorama devia receber a confirmação com o link da ficha');
ok(conf.some(m=>m.to==='bia@x.com' && /Sessão Espelho/.test(m.subject) && !/obrigado\.html/.test(m.htmlBody)),'Espelho confirma sem a ficha');
// seguimento: 1 dia e 3 dias depois, só pra quem não pagou e não é Acolhimento
{ const M=sheets.Mapeamentos; const DIA=864e5; const RealDate=Date;
  M.rows=[M.rows[0]]; // só o cabeçalho
  const base=new RealDate('2026-12-23T15:00:00Z'); // 12h em São Paulo
  M.appendRow([new RealDate(base-DIA-1000),'Dani Rocha','19 9','dani@x.com','Filtro Controle','me &quot;ignora&quot;','raiva','{}','']);
  M.appendRow([new RealDate(base-DIA-1000),'Eva Paga','19 9','eva@x.com','Filtro Busca','x','y','{}','sim · 22/12/2026']);
  M.appendRow([new RealDate(base-DIA-1000),'Fábio','19 9','fabio@x.com','Acolhimento','x','y','{}','']);
  M.appendRow([new RealDate('2026-12-20T15:00:00Z'),'Antigo','19 9','velho@x.com','Filtro Busca','x','y','{}','']);
  const b6=sent.length; ctx.Date=class extends RealDate{constructor(...a){ super(...(a.length?a:[base])); } static now(){return +base;}};
  ctx.enviarSeguimentos_();
  let novos=sent.slice(b6); ok(novos.length===1 && novos[0].to==='dani@x.com' && /Sobre o que você escreveu/.test(novos[0].subject),'dia 1: só a Dani recebe');
  ok(novos.length && /me "ignora"/.test(novos[0].htmlBody.replace(/&quot;/g,'"')) && !/&amp;quot;/.test(novos[0].htmlBody),'a frase volta sem escape dobrado');
  ok(M.rows[0][9]==='Seguimento 1' && M.rows[1][9],'o cabeçalho e a data do seguimento 1 deviam ser gravados');
  ctx.enviarSeguimentos_(); ok(sent.length===b6+1,'não pode repetir o seguimento 1');
  const tres=new RealDate(+base+2*DIA+5000); ctx.Date=class extends RealDate{constructor(...a){ super(...(a.length?a:[tres])); } static now(){return +tres;}};
  ctx.enviarSeguimentos_(); novos=sent.slice(b6+1); ok(novos.length===1 && /A sua escolha ficou pela metade/.test(novos[0].subject),'dia 3: segundo e-mail');
  ok(novos.length && /c=eumeescolho/.test(novos[0].htmlBody) && /EUMEESCOLHO/.test(novos[0].htmlBody),'dia 3: botão com a condição de R$ 177');
  ctx.enviarSeguimentos_(); ok(sent.length===b6+2,'não pode repetir o seguimento 2');
  const noite=new RealDate('2026-12-24T02:00:00Z'); M.rows[1][9]=''; M.rows[1][10]=''; ctx.Date=class extends RealDate{constructor(...a){ super(...(a.length?a:[noite])); } static now(){return +noite;}};
  ctx.enviarSeguimentos_(); ok(sent.length===b6+2,'de madrugada não manda');
  // descadastro: link válido grava, link inválido não; quem saiu não recebe mais
  ctx.Date=Fixo;
  const lk=(sent[sent.length-1].htmlBody.match(/href="(https:\/\/script\.google\.com\/macros\/s\/[^"]+\/exec\?sair=[^"]+)"/)||[])[1];
  ok(!!lk,'o seguimento devia ter o link de descadastro');
  const q=new URL(lk.replace(/&amp;/g,'&')).searchParams;
  const r1=ctx.doGet({parameter:{sair:q.get('sair'),k:'errado'}}); ok(/não é válido/.test(r1.h),'link adulterado não descadastra');
  const r2=ctx.doGet({parameter:{sair:q.get('sair'),k:q.get('k')}}); ok(/Pronto/.test(r2.h) && sheets.Descadastros.rows.length===2,'link certo descadastra uma vez');
  ctx.doGet({parameter:{sair:q.get('sair'),k:q.get('k')}}); ok(sheets.Descadastros.rows.length===2,'clicar duas vezes não duplica');
  M.rows[1][9]=''; M.rows[1][10]=''; const b7=sent.length;
  const dia2=new RealDate('2026-12-27T15:00:00Z'); ctx.Date=class extends RealDate{constructor(...a){ super(...(a.length?a:[dia2])); } static now(){return +dia2;}};
  ctx.enviarSeguimentos_(); ok(sent.length===b7,'quem se descadastrou não recebe mais');
  ctx.Date=Fixo; }
if(falhas.length){ console.log('FALHOU:\n - '+falhas.join('\n - ')); process.exit(1); }
console.log('Tudo certo: '+sent.length+' e-mails simulados, nenhum repetido.');
