/**
 * DVÄRA · Automação do Mapeamento e da Sessão Panorama
 *
 * O que faz:
 * 1. Recebe cada Mapeamento concluído (enviado pelo quiz) e guarda na aba "Mapeamentos".
 * 2. Recebe da Ticto o aviso de compra aprovada, guarda na aba "Pagamentos",
 *    procura o Mapeamento da pessoa e o agendamento dela no Calendly,
 *    e manda para a Charlotte um e-mail só, com tudo junto e um botão de WhatsApp.
 *
 * Segredos (nunca escritos aqui no código):
 *   Configurações do projeto (ícone de engrenagem) > Propriedades do script
 *   TICTO_TOKEN    = o token do webhook da Ticto (confere que o aviso veio mesmo da Ticto)
 *   CALENDLY_TOKEN = token de acesso pessoal do Calendly (para buscar dia e horário)
 */

// ===== CONFIGURAÇÃO =====
const EMAIL_AVISO = 'dvara.medicinaviva@gmail.com';
const AVISAR_CADA_MAPEAMENTO = false; // true = também manda e-mail a cada Mapeamento concluído
const CALENDLY_USER = 'https://api.calendly.com/users/1664ff87-f9d2-4779-aa27-6c228bc410ca';
const FUSO = 'America/Sao_Paulo';
// Mensagem que já vem escrita no botão de WhatsApp. {nome}, {dia} e {hora} são preenchidos sozinhos.
const MSG_WHATS = 'Oi, {nome}. Aqui é a Charlotte, do DVÄRA. Recebi a confirmação da sua Sessão Panorama para {dia}, às {hora}. Já estou com as suas respostas do Mapeamento. Até lá.';
const MSG_WHATS_SEM_DATA = 'Oi, {nome}. Aqui é a Charlotte, do DVÄRA. Recebi a confirmação do seu pagamento. Já estou com as suas respostas do Mapeamento.';
// ========================

const CAB_MAP = ['Data', 'Nome', 'WhatsApp', 'E-mail', 'Resultado', 'Frase', 'Emoção', 'Respostas', 'Pago'];
const CAB_PAG = ['Data', 'Transação', 'Produto', 'Nome', 'E-mail', 'WhatsApp', 'Status', 'Mapeamento encontrado', 'Agendamento'];

function doPost(e) {
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    const dados = lerCorpo_(e);
    if (dados.origem === 'mapeamento') salvarMapeamento_(dados);
    else if (dados.status && dados.customer) tratarTicto_(dados);
    return ContentService.createTextOutput('ok');
  } catch (erro) {
    console.error(erro);
    return ContentService.createTextOutput('erro');
  } finally {
    trava.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('DVÄRA: automação no ar.');
}

// ---------- Mapeamento ----------

function salvarMapeamento_(d) {
  const aba = aba_('Mapeamentos', CAB_MAP);
  aba.appendRow([
    new Date(), d.nome || '', d.whatsapp || '', (d.email || '').toLowerCase(),
    d.resultado || '', d.frase || '', d.emocao || '', JSON.stringify(d.respostas || {}), ''
  ]);
  if (AVISAR_CADA_MAPEAMENTO) {
    MailApp.sendEmail({
      to: EMAIL_AVISO,
      subject: 'Mapeamento concluído: ' + (d.resultado || '') + ' · ' + (d.nome || ''),
      htmlBody: '<p><b>' + esc_(d.nome) + '</b> concluiu o Mapeamento.</p>' +
        '<p>Resultado: ' + esc_(d.resultado) + '<br>WhatsApp: ' + esc_(d.whatsapp) +
        '<br>E-mail: ' + esc_(d.email) + '</p>' +
        '<p>Ainda não pagou. Está tudo na aba Mapeamentos da planilha.</p>'
    });
  }
}

// ---------- Ticto ----------

function tratarTicto_(d) {
  const tokenEsperado = PropertiesService.getScriptProperties().getProperty('TICTO_TOKEN');
  if (tokenEsperado && d.token !== tokenEsperado) {
    console.warn('Aviso ignorado: token diferente do cadastrado.');
    return;
  }
  if (d.status !== 'authorized') return; // só compra aprovada

  const transacao = String((d.transaction && d.transaction.hash) || (d.order && (d.order.hash || d.order.id)) || '');
  const pag = aba_('Pagamentos', CAB_PAG);
  if (transacao && jaRegistrada_(pag, transacao)) return; // a Ticto pode reenviar o mesmo aviso

  const c = d.customer || {};
  const fone = c.phone ? String(c.phone.ddi || '') + String(c.phone.ddd || '') + String(c.phone.number || '') : '';
  const produto = (d.item && (d.item.product_name || d.item.offer_name)) || '';
  const emailTicto = String(c.email || '').toLowerCase();

  const map = acharMapeamento_(emailTicto, fone);
  const emails = [emailTicto];
  if (map && map.email && map.email !== emailTicto) emails.push(map.email);
  const agenda = acharAgendamento_(emails);

  pag.appendRow([new Date(), transacao, produto, c.name || '', emailTicto, fone, d.status,
    map ? 'sim' : 'não', agenda ? agenda.dia + ' ' + agenda.hora : '']);
  if (map) aba_('Mapeamentos', CAB_MAP).getRange(map.linha, 9).setValue('sim · ' + formatar_(new Date(), 'dd/MM/yyyy'));

  enviarResumo_({ produto: produto, nome: c.name || (map && map.nome) || '', email: emailTicto,
    whats: (map && map.whatsapp) || fone, map: map, agenda: agenda });
}

function jaRegistrada_(aba, transacao) {
  const n = aba.getLastRow();
  if (n < 2) return false;
  return aba.getRange(2, 2, n - 1, 1).getValues().some(function (l) { return String(l[0]) === transacao; });
}

function acharMapeamento_(email, fone) {
  const aba = aba_('Mapeamentos', CAB_MAP);
  const n = aba.getLastRow();
  if (n < 2) return null;
  const linhas = aba.getRange(2, 1, n - 1, CAB_MAP.length).getValues();
  const fim = ultimosDigitos_(fone);
  for (let i = linhas.length - 1; i >= 0; i--) { // do mais recente para o mais antigo
    const l = linhas[i];
    const bateEmail = email && String(l[3]).toLowerCase() === email;
    const bateFone = fim && ultimosDigitos_(l[2]) === fim;
    if (bateEmail || bateFone) {
      return { linha: i + 2, nome: l[1], whatsapp: String(l[2]), email: String(l[3]).toLowerCase(),
        resultado: l[4], frase: l[5], emocao: l[6] };
    }
  }
  return null;
}

// ---------- Calendly ----------

function acharAgendamento_(emails) {
  const token = PropertiesService.getScriptProperties().getProperty('CALENDLY_TOKEN');
  if (!token) return null;
  const agora = new Date().toISOString();
  for (let i = 0; i < emails.length; i++) {
    if (!emails[i]) continue;
    const url = 'https://api.calendly.com/scheduled_events?user=' + encodeURIComponent(CALENDLY_USER) +
      '&invitee_email=' + encodeURIComponent(emails[i]) + '&status=active&sort=start_time:asc' +
      '&min_start_time=' + encodeURIComponent(agora) + '&count=1';
    const r = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) { console.warn('Calendly respondeu ' + r.getResponseCode()); continue; }
    const ev = (JSON.parse(r.getContentText()).collection || [])[0];
    if (ev) {
      const inicio = new Date(ev.start_time);
      return { dia: formatar_(inicio, 'dd/MM/yyyy'), hora: formatar_(inicio, 'HH:mm'),
        link: (ev.location && ev.location.join_url) || '' };
    }
  }
  return null;
}

// ---------- E-mail ----------

function enviarResumo_(x) {
  const primeiro = String(x.nome || '').split(' ')[0];
  const texto = (x.agenda ? MSG_WHATS : MSG_WHATS_SEM_DATA)
    .replace('{nome}', primeiro).replace('{dia}', x.agenda ? x.agenda.dia : '').replace('{hora}', x.agenda ? x.agenda.hora : '');
  const numero = foneWhats_(x.whats);
  const botao = numero
    ? '<p><a href="https://wa.me/' + numero + '?text=' + encodeURIComponent(texto) +
      '" style="background:#9d86c9;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">Abrir WhatsApp com a mensagem pronta</a></p>'
    : '<p>Sem WhatsApp no cadastro.</p>';
  const m = x.map;
  const html =
    '<h2 style="margin:0 0 12px">Pagamento aprovado: ' + esc_(x.produto) + '</h2>' +
    '<p><b>Agendamento:</b> ' + (x.agenda ? x.agenda.dia + ', às ' + x.agenda.hora + ' (horário de Brasília)' +
      (x.agenda.link ? '<br><a href="' + x.agenda.link + '">Link da chamada</a>' : '')
      : 'não encontrei agendamento no Calendly com esse e-mail. Confira o e-mail do Calendly.') + '</p>' +
    '<p><b>Nome:</b> ' + esc_(x.nome) + '<br><b>E-mail:</b> ' + esc_(x.email) + '<br><b>WhatsApp:</b> ' + esc_(x.whats) + '</p>' +
    (m ? '<p><b>Resultado do Mapeamento:</b> ' + esc_(m.resultado) + '<br><b>Frase que ela escreveu:</b> ' + esc_(m.frase) +
      '<br><b>Emoção:</b> ' + esc_(m.emocao) + '</p>'
      : '<p><b>Mapeamento:</b> não encontrei pelo e-mail nem pelo WhatsApp. Ela pode ter comprado sem passar pelo quiz.</p>') +
    botao + '<p style="color:#888;font-size:12px">As respostas completas estão na planilha, aba Mapeamentos.</p>';
  MailApp.sendEmail({ to: EMAIL_AVISO, subject: 'Pagamento aprovado · ' + (x.produto || 'DVÄRA') + ' · ' + x.nome + (x.agenda ? ' · ' + x.agenda.dia + ' ' + x.agenda.hora : ''), htmlBody: html });
}

// ---------- Utilidades ----------

function lerCorpo_(e) {
  const bruto = e && e.postData ? e.postData.contents : '';
  try { return JSON.parse(bruto || '{}'); } catch (_) { return (e && e.parameter) || {}; }
}
function aba_(nome, cab) {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(nome);
  if (!aba) { aba = planilha.insertSheet(nome); aba.appendRow(cab); aba.setFrozenRows(1); }
  return aba;
}
function ultimosDigitos_(t) { const d = String(t || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-8) : ''; }
function foneWhats_(t) { let d = String(t || '').replace(/\D/g, ''); if (!d) return ''; if (d.length <= 11) d = '55' + d; return d; }
function formatar_(data, padrao) { return Utilities.formatDate(data, FUSO, padrao); }
function esc_(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

// ---------- Testes: rode pelo editor (botão Executar) ----------

function testarMapeamento() {
  salvarMapeamento_({ origem: 'mapeamento', nome: 'Teste DVÄRA', whatsapp: '19999990000', email: 'teste@exemplo.com',
    resultado: 'Filtro Controle', frase: 'frase de teste', emocao: 'medo', respostas: { trava: 2 } });
}
function testarPagamento() {
  tratarTicto_({ status: 'authorized', token: PropertiesService.getScriptProperties().getProperty('TICTO_TOKEN'),
    transaction: { hash: 'TESTE-' + Date.now() }, item: { product_name: 'Sessão Panorama' },
    customer: { name: 'Teste DVÄRA', email: 'teste@exemplo.com', phone: { ddi: '55', ddd: '19', number: '999990000' } } });
}
