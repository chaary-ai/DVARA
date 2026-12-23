// Testa o lembrete e a liberação de reservas sem pagamento (Codigo.gs), com o Calendly simulado
const fs=require('fs'); const vm=require('vm'); const path=require('path');
const sent=[]; const props={TICTO_TOKEN:'tok123',CALENDLY_TOKEN:'cal456'}; const falhas=[]; const ok=(c,m)=>{ if(!c) falhas.push(m); };
function Sheet(){ this.rows=[]; }
Sheet.prototype.appendRow=function(r){this.rows.push(r.slice());};
Sheet.prototype.setFrozenRows=function(){};
Sheet.prototype.getLastRow=function(){return this.rows.length;};
Sheet.prototype.getRange=function(r,c,nr,nc){ const s=this; nr=nr||1; nc=nc||1;
  return {getValue:()=>(s.rows[r-1]||[])[c-1], getValues:()=>s.rows.slice(r-1,r-1+nr).map(x=>{const y=x.slice(c-1,c-1+nc); while(y.length<nc) y.push(''); return y;}), setValue:v=>{s.rows[r-1][c-1]=v;}, setValues:vs=>{vs.forEach((row,k)=>row.forEach((v,q)=>{s.rows[r-1+k][c-1+q]=v;}));}}; };
const sheets={};
// Calendly simulado
let eventos=[]; const convidados={}; const convidadosPorUri={}; const cancelados=[]; let calendlyFora=false;
const RealDate=Date; let agora=new RealDate('2026-12-23T13:00:00Z');
const ctx={console, JSON, String, encodeURIComponent, Math, Buffer,
 Date: class extends RealDate{constructor(...a){ super(...(a.length?a:[agora])); } static now(){return +agora;}},
 LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{createTextOutput:t=>t}, HtmlService:{createHtmlOutput:h=>({h, setTitle(){return this;}})},
 ScriptApp:{getProjectTriggers:()=>[],deleteTrigger(){},newTrigger:()=>({timeBased:()=>({everyMinutes:()=>({create(){}})})})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null, setProperty:(k,v)=>{props[k]=v;}})},
 SpreadsheetApp:{openById:()=>({getSheetByName:n=>sheets[n]||null, insertSheet:n=>(sheets[n]=new Sheet())})},
 MailApp:{sendEmail:o=>sent.push(o)},
 Utilities:{getUuid:()=>'segredo-teste', computeHmacSha256Signature:(m,k)=>Array.from(require('crypto').createHmac('sha256',k).update(m).digest()), base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url'),formatDate:(d,tz,p)=>{const s=new RealDate(d).toLocaleString('sv-SE',{timeZone:tz}); const [D,T]=s.split(' '); const [y,m,dd]=D.split('-'); return p==='H'?String(Number(T.slice(0,2))):p==='HH:mm'?T.slice(0,5):p==='dd/MM'?`${dd}/${m}`:p==='dd/MM, HH:mm'?`${dd}/${m}, ${T.slice(0,5)}`:p==='dd/MM/yyyy HH:mm'?`${dd}/${m}/${y} ${T.slice(0,5)}`:`${dd}/${m}/${y}`;}},
 UrlFetchApp:{fetch:(u,o)=>{
   if(calendlyFora) return {getResponseCode:()=>503,getContentText:()=>''};
   let body={};
   if(/\/cancellation$/.test(u)){ cancelados.push(u.split('/').slice(-2)[0]); const uuid=u.split('/').slice(-2)[0]; eventos=eventos.filter(e=>!e.uri.endsWith(uuid)); return {getResponseCode:()=>201,getContentText:()=>'{"resource":{}}'}; }
   const mi=u.match(/\/invitees\/([^/?]+)$/); if(mi){ return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({resource:convidadosPorUri[u]||{}})}; }
   const m=u.match(/scheduled_events\/([^/?]+)\/invitees/); if(m) body={collection:convidados[m[1]]?[convidados[m[1]]]:[]};
   else if(/scheduled_events\?/.test(u)) body={collection:eventos};
   return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(body)}; }}};
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname,'Codigo.gs'),'utf8'),ctx);
const H=3600*1000;
function reserva(uuid,nome,email,criado,inicio,valor,nomeEv){
  eventos.push({uri:'https://api.calendly.com/scheduled_events/'+uuid,name:nomeEv||'Sessão Panorama',created_at:new RealDate(criado).toISOString(),start_time:new RealDate(inicio).toISOString(),location:{type:'zoom'}});
  convidados[uuid]={name:nome,email:email,tracking:{utm_content:valor||null}}; }
const T0=+new RealDate('2026-12-23T13:00:00Z');
reserva('A','Ana Lima','ana@x.com',T0,T0+3*24*H,'177');           // não paga: lembra e libera
reserva('B','Bia Paga','bia@x.com',T0,T0+3*24*H+2*H,'222');            // paga
reserva('C','Caio Cedo','caio@x.com',T0,T0+4*H,null);              // sessão daqui a 4h: horários encurtam
reserva('D','Dora Antiga','dora@x.com','2026-12-20T10:00:00Z',T0+48*H,'222'); // reserva antiga: fica de fora
reserva('E','Outro Evento','e@x.com',T0,T0+48*H,'222','Mentoria');  // outro tipo de evento: fica de fora
reserva('F','Fê Mantida','fe@x.com',T0,T0+3*24*H+4*H,'222');           // Charlotte mantém
sheets.Pagamentos=new Sheet(); sheets.Pagamentos.appendRow(ctx.CAB_PAG||['h']);
const PAG=sheets.Pagamentos;
const at=t=>{ agora=new RealDate(t); };

at(T0+10*60*1000); ctx.verificarReservas_();
const R=()=>sheets.Reservas.rows; const sit=n=>(R().find(r=>r[2]===n)||[])[9]; const sit2=u=>(R().find(r=>String(r[1]).endsWith('/'+u))||[])[9];
ok(R().length===5,'devia registrar 4 Panoramas novas (A, B, C, F), fora o cabeçalho; registrou '+(R().length-1));
ok(!R().some(r=>r[2]==='Dora Antiga'||r[2]==='Outro Evento'),'reserva antiga e outro evento ficam de fora');
ok(R().find(r=>r[2]==='Ana Lima')[5]==='177' && R().find(r=>r[2]==='Caio Cedo')[5]==='222','valor vem do utm, e sem utm vale 222');
const c=R().find(r=>r[2]==='Caio Cedo'); ok(+c[7]===T0+2*H && +c[6]===T0+1*H,'sessão em 4h: libera 2h antes da sessão e lembra 1h antes de liberar');
ok(sent.length===0,'em 10 minutos ninguém recebe nada');

// Bia paga (o pagamento achou o agendamento pelo horário)
PAG.appendRow([new RealDate(T0+20*60*1000),'T9','Sessão Panorama','Bia Paga','bia@x.com','','authorized','sim','23/12 · online',new RealDate(T0+3*24*H+2*H),'','']);
at(T0+1*H+60000); ctx.verificarReservas_();
ok(sit('Bia Paga')==='paga','Bia pagou: fica como paga');
ok(sent.some(m=>m.to==='caio@x.com' && /está guardado/.test(m.subject)),'Caio recebe o lembrete 1h depois');
ok(!sent.some(m=>m.to==='ana@x.com'),'Ana ainda não recebe (2h)');

at(T0+2*H+60000); ctx.verificarReservas_();
const lemAna=sent.find(m=>m.to==='ana@x.com'); ok(lemAna && /O2D231177/.test(lemAna.htmlBody),'Ana recebe o lembrete com o link de R$ 177');
ok(!sent.some(m=>m.to==='bia@x.com'),'quem pagou nunca recebe lembrete');
const avisoAna=sent.find(m=>m.to==='dvara.medicinaviva@gmail.com' && /Reserva sem pagamento: Ana/.test(m.subject)); ok(!!avisoAna,'Charlotte é avisada com o botão de manter');
ok(cancelados.includes('C'),'Caio libera 2h antes da sessão');
ok(sent.some(m=>m.to==='caio@x.com' && /voltou pra agenda/.test(m.subject)),'Caio recebe o aviso de horário liberado');
const n1=sent.length; ctx.verificarReservas_(); ok(sent.length===n1,'rodar de novo não repete nada');

// Charlotte mantém a reserva da Fê pelo link do aviso
const avFe=sent.find(m=>/Reserva sem pagamento: Fê/.test(m.subject)); const lk=avFe&&avFe.htmlBody.match(/href="([^"]+manter=[^"]+)"/)[1].replace(/&amp;/g,'&');
const q=new URL(lk).searchParams;
ok(/não é válido/.test(ctx.doGet({parameter:{manter:q.get('manter'),k:'errado'}}).h),'link adulterado não mantém');
ok(/mantida/.test(ctx.doGet({parameter:{manter:q.get('manter'),k:q.get('k')}}).h) && /^mantida/.test(sit('Fê Mantida')),'link certo mantém');

// Calendly fora do ar: não mexe em nada
at(T0+25*H); calendlyFora=true; const n2=sent.length; ctx.verificarReservas_(); ok(sent.length===n2 && !cancelados.includes('A'),'Calendly fora: não cancela nem manda nada'); calendlyFora=false;

// Pagamento solto (sem agendamento) depois da reserva: não cancela, pede pra conferir
PAG.appendRow([new RealDate(T0+5*H),'T10','Sessão Panorama','Ana L.','outro@x.com','','authorized','não','',' ','','']);
PAG.rows[PAG.rows.length-1][8]=''; ctx.verificarReservas_();
ok(!cancelados.includes('A') && /^conferir/.test(sit('Ana Lima')),'pagamento sem agendamento: não cancela, marca pra conferir');
ok(sent.some(m=>/Conferir reserva: Ana/.test(m.subject)),'Charlotte recebe o pedido de conferência');
ok(!cancelados.includes('F'),'reserva mantida pela Charlotte nunca é liberada');

// Sem pagamento solto: libera às 24h
PAG.rows.pop(); R().find(r=>r[2]==='Ana Lima')[9]='lembrete enviado'; ctx.verificarReservas_();
ok(cancelados.includes('A') && /^liberada/.test(sit('Ana Lima')),'24h sem pagar: libera');
const lib=sent.find(m=>m.to==='ana@x.com' && /voltou pra agenda/.test(m.subject)); ok(lib && /\?agendar/.test(lib.htmlBody),'Ana recebe o aviso com o botão pra escolher outro horário');

// Pessoa cancelou ou remarcou ela mesma no Calendly
reserva('G','Gil','gil@x.com',T0+24*H,T0+5*24*H,'222'); ctx.verificarReservas_();
eventos=eventos.filter(e=>!e.uri.endsWith('/G')); ctx.verificarReservas_();
ok(/^cancelada ou remarcada/.test(sit('Gil')),'se a pessoa cancelou, só registra');

// Remarcação: Bia (paga) remarca duas vezes; Gil remarca três vezes
{ const base='https://api.calendly.com/scheduled_events/';
  convidadosPorUri[base+'B/invitees/b1']={email:'bia@x.com'};
  reserva('B2','Bia Paga','bia@x.com',agora.getTime(),T0+5*24*H,'222'); convidados['B2'].old_invitee=base+'B/invitees/b1'; convidados['B2'].reschedule_url='https://calendly.com/reschedulings/b2';
  convidadosPorUri[base+'G0/invitees/g0']={email:'gil@x.com'};
  convidadosPorUri[base+'G1/invitees/g1']={email:'gil@x.com',old_invitee:base+'G0/invitees/g0'};
  convidadosPorUri[base+'G2/invitees/g2']={email:'gil@x.com',old_invitee:base+'G1/invitees/g1'};
  reserva('G3','Gil Muda','gil@x.com',agora.getTime(),T0+6*24*H,'222'); convidados['G3'].old_invitee=base+'G2/invitees/g2';
  PAG.appendRow([new RealDate(T0),'T7','Sessão Panorama','Gil Muda','gil@x.com','','authorized','sim','x',new RealDate(T0+24*H),'','enviado']);
  const n0=sent.length; ctx.verificarReservas_();
  ok(/^paga · remarcada 1x/.test(sit2('B2')),'Bia remarcou: continua paga ('+sit2('B2')+')');
  const pb=PAG.rows.find(r=>r[4]==='bia@x.com'); ok(+new RealDate(pb[9])===T0+5*24*H && pb[11]==='','pagamento da Bia passa pro horário novo e o lembrete é refeito');
  ok(/^conferir: remarcou 3/.test(sit2('G3')),'Gil passou do limite: fica pra Charlotte conferir ('+sit2('G3')+')');
  ok(sent.slice(n0).some(m=>/Remarcação além do limite: Gil/.test(m.subject)),'Charlotte é avisada da 3ª remarcação');
  ok(!sent.slice(n0).some(m=>m.to==='bia@x.com'||m.to==='gil@x.com'),'ninguém que pagou recebe cobrança');
  ok(!cancelados.includes('B2')&&!cancelados.includes('G3'),'nada remarcado é cancelado');
  const n1=sent.length; const ev=eventos.find(e=>e.uri.endsWith('/B2'));
  ctx.lembrarCliente_({nome:'Bia Paga',email:'bia@x.com',sessao:'Sessão Panorama',agenda:ctx.descreverEvento_(ev)});
  const lm=sent[n1]; ok(lm && /remarcacao\.html\?r=https%3A%2F%2Fcalendly\.com%2Freschedulings%2Fb2/.test(lm.htmlBody) && /Reagendar/.test(lm.htmlBody),'lembrete traz o botão Reagendar com o link da pessoa');
  convidados['B2'].old_invitee=base+'G2/invitees/g2';
  ctx.lembrarCliente_({nome:'Bia Paga',email:'bia@x.com',sessao:'Sessão Panorama',agenda:ctx.descreverEvento_(ev)});
  const lm2=sent[n1+1]; ok(lm2 && !/reschedulings/.test(lm2.htmlBody) && /me chama no WhatsApp/.test(lm2.htmlBody),'depois de 2 remarcações, o lembrete tira o botão e manda falar com a Charlotte');
}
// Falta: a Charlotte marca no Calendly que a Bia não veio; a automação anota na reserva e no pagamento
{ at(T0+5*24*H+3*H); convidados['B2'].no_show={uri:'x',created_at:new RealDate(T0+5*24*H+2*H).toISOString()};
  ctx.verificarReservas_();
  ok(/faltou$/.test(sit2('B2')),'falta marcada no Calendly aparece na reserva ('+sit2('B2')+')');
  const pb=PAG.rows.find(r=>r[4]==='bia@x.com'); ok(/^faltou/.test(pb[12]||''),'e no pagamento, na coluna Presença');
  ok(!/faltou/.test(sit('Bia Paga')||''),'a outra sessão da Bia, sem falta, fica como estava');
  ctx.verificarReservas_(); ok((sit2('B2').match(/faltou/g)||[]).length===1,'rodar de novo não repete');
}
if(falhas.length){ console.log('FALHOU:\n - '+falhas.join('\n - ')); process.exit(1); }
console.log('Reservas: tudo certo ('+sent.length+' e-mails simulados, '+cancelados.length+' horários liberados).');
