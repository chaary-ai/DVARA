/**
 * DVÄRA · Automação do Mapeamento e da Sessão Panorama
 *
 * O que faz:
 * 1. Recebe cada Mapeamento concluído (enviado pelo quiz) e guarda na aba "Mapeamentos".
 * 2. Recebe da Ticto o aviso de compra aprovada, guarda na aba "Pagamentos",
 *    procura o Mapeamento da pessoa e o agendamento dela no Calendly,
 *    e manda para a Charlotte um e-mail só, com tudo junto e um botão de WhatsApp.
 * 2b. Manda para a pessoa a cópia da leitura do Mapeamento, com o botão da Panorama.
 * 2c. Recebe a ficha de anamnese da página de obrigado, guarda na aba "Anamneses" e avisa a Charlotte.
 * 2d. Logo depois do pagamento, manda para a cliente a confirmação da sessão, o link da anamnese (Panorama) e as dicas pro dia.
 * 2e. Para quem fez o Mapeamento e não fechou: um e-mail no dia seguinte e outro 3 dias depois (das 9h às 21h).
 * 3. Manda para a cliente um lembrete por e-mail para confirmar a sessão:
 *    3 horas antes, se a sessão for no mesmo dia da compra; 24 horas antes, nos outros casos.
 *    (Rode uma vez a função instalarLembretes para ligar a checagem a cada 15 minutos.)
 *
 * Segredos (nunca escritos aqui no código):
 *   Configurações do projeto (ícone de engrenagem) > Propriedades do script
 *   TICTO_TOKEN    = o token do webhook da Ticto (confere que o aviso veio mesmo da Ticto)
 *   CALENDLY_TOKEN = token de acesso pessoal do Calendly (para buscar dia e horário)
 */

// ===== CONFIGURAÇÃO =====
const EMAIL_AVISO = 'dvara.medicinaviva@gmail.com';
const AVISAR_CADA_MAPEAMENTO = false;  // true = também manda e-mail a cada Mapeamento concluído
const CALENDLY_USER = 'https://api.calendly.com/users/1664ff87-f9d2-4779-aa27-6c228bc410ca';
const FUSO = 'America/Sao_Paulo';
const PLANILHA_ID = '1mfjpQeJc7Ups1gChC6-SFkMr9QYvu3PmGBIlqY7YkBo'; // planilha DVÄRA · Mapeamentos
const WHATS_CHARLOTTE = '5519989278989';
const ENDERECO = 'R. Hilário Magro Junior, 113, Bosque, Campinas';
const SITE_URL = 'https://dvara.com.br'; // endereço oficial do site (Mapeamento em /mapeamento)
const COR_BOTAO = '#8b1e1e';
const WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbzCNlmo9rC4Qy0Neo0WJUIsSS93OVcimLUQHcigZYUzyXv0sIy-DbvMH3JFd31x2_KB/exec'; // o endereço deste próprio script
const SEGUIMENTO_DESDE = new Date('2026-12-22T03:00:00Z'); // só Mapeamentos a partir de 22/12/2026
// Reserva sem pagamento: quem escolheu horário no Calendly e não pagou.
const RESERVA_DESDE = new Date('2026-12-22T06:00:00Z');   // só reservas feitas a partir de 22/12/2026, 3h
const DEPOIMENTO_ATIVO = true;    // liga o pedido de depoimento depois da sessão (só pra quem topou na ficha)
const DEPOIMENTO_DIAS = 3;        // quantos dias depois da sessão o pedido sai
const LEMBRAR_RESERVA_HORAS = 2;    // lembrete pra pessoa, X horas depois de reservar
const LIBERAR_RESERVA_HORAS = 24;
const MAX_REMARCACOES = 2; // depois disso, a pessoa fala com a Charlotte   // libera o horário, X horas depois de reservar
const TICTO_PANORAMA = { '222': 'https://payment.ticto.app/O34C09B72', '177': 'https://payment.ticto.app/O2D231177' };
// Mensagem que já vem escrita no botão de WhatsApp. Os campos entre chaves são preenchidos sozinhos.
const MSG_WHATS = 'Oi, {nome}. Aqui é a Charlotte, do DVÄRA. Recebi a confirmação da sua {sessao} pra {dia}, às {hora}, {local}. Já estou com as suas respostas do Mapeamento. {lembrete} Qualquer coisa, é só me chamar aqui. Até lá.';
const MSG_WHATS_SEM_DATA = 'Oi, {nome}. Aqui é a Charlotte, do DVÄRA. Recebi a confirmação do seu pagamento. Já estou com as suas respostas do Mapeamento. Qualquer coisa, é só me chamar aqui.';
// ========================

const CAB_MAP = ['Data', 'Nome', 'WhatsApp', 'E-mail', 'Resultado', 'Frase', 'Emoção', 'Respostas', 'Pago', 'Seguimento 1', 'Seguimento 2', 'Origem'];
const CAB_ANA = ['Data', 'Nome', 'E-mail', 'WhatsApp', 'Nascimento', 'Cidade', 'Já foi hipnotizada(o)', 'O que trouxe', 'Intensidade (0 a 10)', 'Como afeta a vida', 'Há quanto tempo', 'Medicação contínua', 'Acompanhamento médico ou psicológico', 'Terapias e práticas', 'Como chegou', 'Concordou', 'Condições de saúde', 'Sobre as condições', 'Responsável (menor de 18)', 'WhatsApp do responsável', 'Topa pedido de depoimento'];
const CAB_SAIR = ['Data', 'E-mail'];
const CAB_FUN = ['Dia', 'Etapa', 'Pessoas'];
const CAB_RES = ['Reservado em', 'Evento', 'Nome', 'E-mail', 'Início', 'Valor', 'Lembrete em', 'Liberar em', 'Lembrete enviado', 'Situação'];
const CAB_PAG = ['Data', 'Transação', 'Produto', 'Nome', 'E-mail', 'WhatsApp', 'Status', 'Mapeamento encontrado', 'Agendamento', 'Início', 'Lembrete em', 'Lembrete enviado', 'Presença', 'Depoimento pedido'];

function doPost(e) {
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    const dados = lerCorpo_(e);
    if (dados.origem === 'mapeamento') salvarMapeamento_(dados);
    else if (dados.origem === 'anamnese') salvarAnamnese_(dados);
    else if (dados.origem === 'etapa') registrarEtapa_(dados.etapa);
    else if (dados.status && dados.customer) tratarTicto_(dados);
    return ContentService.createTextOutput('ok');
  } catch (erro) {
    console.error(erro);
    return ContentService.createTextOutput('erro');
  } finally {
    trava.releaseLock();
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.sair) return sairDaLista_(p.sair, p.k);
  if (p.manter) return manterReserva_(p.manter, p.k);
  return ContentService.createTextOutput('DVÄRA: automação no ar.');
}

// ---------- Descadastro: link "não quero mais receber" nos e-mails de seguimento ----------

function assinatura_(email) {
  const props = PropertiesService.getScriptProperties();
  let segredo = props.getProperty('SEGREDO_SAIR');
  if (!segredo) { segredo = Utilities.getUuid(); props.setProperty('SEGREDO_SAIR', segredo); }
  const bytes = Utilities.computeHmacSha256Signature(String(email).toLowerCase(), segredo);
  return Utilities.base64EncodeWebSafe(bytes).slice(0, 16);
}

function linkSair_(email) {
  return WEBAPP_URL + '?sair=' + encodeURIComponent(email) + '&k=' + assinatura_(email);
}

function descadastrados_() {
  const aba = aba_('Descadastros', CAB_SAIR);
  const n = aba.getLastRow();
  if (n < 2) return {};
  const m = {};
  aba.getRange(2, 2, n - 1, 1).getValues().forEach(function (l) { m[String(l[0]).toLowerCase()] = true; });
  return m;
}

function sairDaLista_(email, k) {
  email = String(email || '').toLowerCase().trim();
  let texto = 'Esse link não é válido.';
  if (email && k === assinatura_(email)) {
    if (!descadastrados_()[email]) aba_('Descadastros', CAB_SAIR).appendRow([new Date(), email]);
    texto = 'Pronto. Você não vai mais receber esses e-mails. A porta continua aberta: quando quiser, é só me chamar.';
  }
  return HtmlService.createHtmlOutput('<div style="max-width:520px;margin:60px auto;font-family:Arial,sans-serif;font-size:17px;line-height:1.6;color:#1a1a1a;padding:0 20px"><p>' + texto + '</p><p>Charlotte · DVÄRA</p></div>').setTitle('DVÄRA');
}

// ---------- Funil: quantas pessoas chegaram em cada etapa, por dia (sem nome nem e-mail) ----------

function registrarEtapa_(etapa) {
  etapa = String(etapa || '');
  if (!/^[a-z0-9_]{1,30}$/.test(etapa)) return;
  const aba = aba_('Funil', CAB_FUN);
  const dia = formatar_(new Date(), 'dd/MM/yyyy');
  const n = aba.getLastRow();
  const ini = Math.max(2, n - 300);
  if (n >= 2) {
    const linhas = aba.getRange(ini, 1, n - ini + 1, 3).getValues();
    for (let i = linhas.length - 1; i >= 0; i--) {
      const d = linhas[i][0] instanceof Date ? formatar_(linhas[i][0], 'dd/MM/yyyy') : String(linhas[i][0]);
      if (d === dia && linhas[i][1] === etapa) { aba.getRange(ini + i, 3).setValue(Number(linhas[i][2] || 0) + 1); return; }
    }
  }
  aba.appendRow([dia, etapa, 1]);
}

// ---------- Relatório diário do funil (chega pra Charlotte às 8h) ----------
const HORA_RELATORIO = 8;
const ETAPAS_RELATORIO = [
  ['abertura', 'Abriram o Mapeamento'],
  ['q0', 'Responderam a pergunta 1'], ['q1', 'Pergunta 2'], ['q2', 'Pergunta 3'],
  ['q3', 'Pergunta 4'], ['q4', 'Pergunta 5'], ['q5', 'Pergunta 6'],
  ['frase', 'Chegaram na pergunta escrita'], ['emocao', 'Chegaram na última pergunta'],
  ['contato', 'Chegaram no pedido de contato'], ['leitura', 'Viram a leitura'],
  ['agenda_aberta', 'Abriram a agenda'], ['horario_reservado', 'Reservaram horário']
];

function contagensFunil_(desde, ate) {
  const aba = aba_('Funil', CAB_FUN);
  const n = aba.getLastRow();
  const total = {};
  if (n < 2) return total;
  aba.getRange(2, 1, n - 1, 3).getValues().forEach(function (l) {
    const d = l[0] instanceof Date ? l[0] : (function (t) { const p = String(t).split('/'); return new Date(+p[2], +p[1] - 1, +p[0]); })(l[0]);
    if (d >= desde && d < ate) total[l[1]] = (total[l[1]] || 0) + Number(l[2] || 0);
  });
  return total;
}

function pagamentosEntre_(desde, ate) {
  const aba = aba_('Pagamentos', CAB_PAG);
  const n = aba.getLastRow();
  if (n < 2) return 0;
  return aba.getRange(2, 1, n - 1, 1).getValues().filter(function (l) { const d = new Date(l[0]); return d >= desde && d < ate; }).length;
}

function tabelaFunil_(c, pagos) {
  const linhas = ETAPAS_RELATORIO.map(function (e) { return [e[1], c[e[0]] || 0]; });
  linhas.push(['Pagaram', pagos]);
  const base = linhas[0][1];
  let maior = null;
  let html = '<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px"><tr><th style="text-align:left;padding:6px 12px 6px 0">Etapa</th><th style="text-align:right;padding:6px 12px">Pessoas</th><th style="text-align:right;padding:6px 12px">Do início</th><th style="text-align:right;padding:6px 0 6px 12px">Perdeu da etapa anterior</th></tr>';
  linhas.forEach(function (l, i) {
    const doInicio = base ? Math.round(100 * l[1] / base) + '%' : '-';
    let perda = '';
    if (i > 0 && linhas[i - 1][1] > 0) {
      const p = Math.round(100 * (linhas[i - 1][1] - l[1]) / linhas[i - 1][1]);
      perda = p + '%';
      if (p > 0 && (!maior || p > maior.p)) maior = { p: p, de: linhas[i - 1][0], para: l[0] };
    }
    html += '<tr><td style="padding:4px 12px 4px 0;border-top:1px solid #ddd">' + l[0] + '</td><td style="text-align:right;padding:4px 12px;border-top:1px solid #ddd">' + l[1] + '</td><td style="text-align:right;padding:4px 12px;border-top:1px solid #ddd">' + doInicio + '</td><td style="text-align:right;padding:4px 0 4px 12px;border-top:1px solid #ddd">' + perda + '</td></tr>';
  });
  html += '</table>';
  return { html: html, maior: maior, base: base };
}

function relatorioDiario_() {
  const agora = new Date();
  if (Number(formatar_(agora, 'H')) < HORA_RELATORIO) return;
  const props = PropertiesService.getScriptProperties();
  const hoje = formatar_(agora, 'dd/MM/yyyy');
  if (props.getProperty('RELATORIO_FUNIL') === hoje) return;
  props.setProperty('RELATORIO_FUNIL', hoje);
  const p = hoje.split('/');
  const inicioHoje = new Date(+p[2], +p[1] - 1, +p[0]);
  const ontem = new Date(inicioHoje.getTime() - 24 * 3600 * 1000);
  const semana = new Date(inicioHoje.getTime() - 7 * 24 * 3600 * 1000);
  const d1 = tabelaFunil_(contagensFunil_(ontem, inicioHoje), pagamentosEntre_(ontem, inicioHoje));
  const d7 = tabelaFunil_(contagensFunil_(semana, inicioHoje), pagamentosEntre_(semana, inicioHoje));
  const frase = function (t) { return t.maior ? '<p><b>Onde mais gente parou:</b> entre "' + t.maior.de + '" e "' + t.maior.para + '" (' + t.maior.p + '% não seguiram).</p>' : ''; };
  const html = '<div style="max-width:640px;font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a1a1a">' +
    '<h3 style="margin:0 0 8px">Ontem, ' + formatar_(ontem, 'dd/MM') + '</h3>' + (d1.base ? frase(d1) + d1.html : '<p>Ninguém abriu o Mapeamento ontem.</p>') +
    '<h3 style="margin:28px 0 8px">Últimos 7 dias</h3>' + (d7.base ? frase(d7) + d7.html : '<p>Ninguém abriu o Mapeamento nos últimos 7 dias.</p>') +
    '<p style="margin-top:24px;color:#666;font-size:13px">Cada pessoa conta uma vez por etapa em cada visita. "Pagaram" vem da aba Pagamentos. Quem cai no acolhimento não passa pelo pedido de contato.</p></div>';
  MailApp.sendEmail({ to: EMAIL_AVISO, subject: 'Funil do Mapeamento · ' + formatar_(ontem, 'dd/MM') + ': ' + (d1.base || 0) + ' abriram, ' + pagamentosEntre_(ontem, inicioHoje) + ' pagaram', htmlBody: html });
}

// ---------- Limpeza mensal (política de privacidade: 12 meses pra quem não agendou) ----------
const GUARDA_MESES = 12;

function apagarAntigas_(aba, limite, manter) {
  const n = aba.getLastRow();
  if (n < 2) return 0;
  const linhas = aba.getRange(2, 1, n - 1, aba.getLastColumn ? aba.getLastColumn() : 12).getValues();
  let apagadas = 0;
  for (let i = linhas.length - 1; i >= 0; i--) {
    const d = linhas[i][0] instanceof Date ? linhas[i][0] : new Date(linhas[i][0]);
    if (isNaN(d.getTime()) || d >= limite || manter(linhas[i])) continue;
    aba.deleteRow(i + 2); apagadas++;
  }
  return apagadas;
}

function limpezaMensal_() {
  const props = PropertiesService.getScriptProperties();
  const mes = formatar_(new Date(), 'MM/yyyy');
  if (props.getProperty('LIMPEZA_MES') === mes) return;
  props.setProperty('LIMPEZA_MES', mes);
  const limite = new Date(); limite.setMonth(limite.getMonth() - GUARDA_MESES);
  // Mapeamento: apaga quem passou de 12 meses sem pagar. Quem pagou fica (registro de atendimento).
  const m = apagarAntigas_(aba_('Mapeamentos', CAB_MAP), limite, function (l) { return /^sim/i.test(String(l[8] || '')); });
  // Reservas não pagas: mesmo prazo.
  const r = apagarAntigas_(aba_('Reservas', CAB_RES), limite, function () { return false; });
  if (m + r) console.log('Limpeza mensal: ' + m + ' Mapeamentos e ' + r + ' reservas apagados.');
}

// ---------- Mapeamento ----------

function salvarMapeamento_(d) {
  const aba = aba_('Mapeamentos', CAB_MAP);
  aba.appendRow([
    new Date(), d.nome || '', d.whatsapp || '', (d.email || '').toLowerCase(),
    d.resultado || '', d.frase || '', d.emocao || '', JSON.stringify(d.respostas || {}), '', '', '', String(d.origemVisita || '').slice(0, 200)
  ]);
  if (AVISAR_CADA_MAPEAMENTO || /acolhimento/i.test(String(d.resultado || ''))) { // acolhimento sempre avisa: essa pessoa fica com a Charlotte
    MailApp.sendEmail({
      to: EMAIL_AVISO,
      subject: 'Mapeamento concluído: ' + (d.resultado || '') + ' · ' + (d.nome || ''),
      htmlBody: '<p><b>' + esc_(d.nome) + '</b> concluiu o Mapeamento.</p>' +
        '<p>Resultado: ' + esc_(d.resultado) + '<br>WhatsApp: ' + esc_(d.whatsapp) +
        '<br>E-mail: ' + esc_(d.email) + '</p>' +
        '<p>Ainda não pagou. Está tudo na aba Mapeamentos da planilha.</p>'
    });
  }
  if (d.email && d.leitura) enviarLeitura_(d);
}

function enviarLeitura_(d) {
  if (cota_() <= 5) { alarmeCota_(cota_()); return; } // os últimos envios do dia ficam pra quem pagou
  const primeiro = String(d.nome || '').split(' ')[0];
  const corpo = String(d.leitura).split(/\n{2,}/).map(function (bloco) {
    const t = bloco.trim();
    if (!t) return '';
    if (t.length < 60 && t === t.toUpperCase()) return '<p style="margin:28px 0 8px;font-weight:bold;letter-spacing:.06em">' + esc_(t) + '</p>';
    return '<p style="margin:0 0 14px">' + esc_(t).replace(/\n/g, '<br>') + '</p>';
  }).join('');
  const html =
    '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">' +
    '<p>Oi, ' + esc_(primeiro) + '.</p>' +
    '<p>Como prometido, aqui está a sua leitura do Mapeamento Visceral.</p>' +
    '<div style="border-left:3px solid ' + COR_BOTAO + ';padding-left:16px;margin:24px 0">' + corpo + '</div>' +
    '<p>Quando quiser dar o próximo passo, a Sessão Panorama é onde a gente olha pra isso junto. Eu já li as suas respostas, então você não começa do zero.</p>' +
    '<p><a href="' + SITE_URL + '/mapeamento?agendar" style="background:' + COR_BOTAO + ';color:#fff;padding:14px 22px;text-decoration:none;display:inline-block;font-weight:bold;letter-spacing:.06em">AGENDAR A SESSÃO PANORAMA</a></p>' +
    '<p>Se ficou alguma dúvida antes de agendar, me chama no WhatsApp.</p>' +
    '<p><a href="https://wa.me/' + WHATS_CHARLOTTE + '?text=' + encodeURIComponent('Olá, Charlotte. Fiz o Mapeamento Visceral e fiquei com uma dúvida.') + '" style="border:2px solid ' + COR_BOTAO + ';color:' + COR_BOTAO + ';padding:12px 20px;text-decoration:none;display:inline-block;font-weight:bold;letter-spacing:.06em">FALAR COM A CHARLOTTE</a></p>' +
    '<p>Charlotte · DVÄRA</p></div>';
  MailApp.sendEmail({ to: d.email, subject: 'A sua leitura do Mapeamento Visceral', htmlBody: html,
    name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
}

// ---------- Anamnese ----------

function salvarAnamnese_(d) {
  const aba = aba_('Anamneses', CAB_ANA);
  const linha = [new Date(), d.nome, d.email, d.whatsapp, d.nascimento, d.cidade, d.hipnose, (d.motivos || []).join(', '),
    d.intensidade, d.afeta, d.tempo, d.medicacao, d.acompanhamento, d.praticas, d.chegou, d.concordo ? 'sim' : 'não',
    (d.condicoes || []).join(', '), d.condicoesDetalhe, d.responsavel, d.responsavelWhats, d.depoimento ? 'sim' : 'não']
    .map(function (v, i) { return i === 0 ? v : (v == null ? '' : String(v).slice(0, 3000)); });
  aba.appendRow(linha);
  const itens = CAB_ANA.slice(1).map(function (c, i) {
    return '<tr><td style="padding:6px 12px 6px 0;color:#555;vertical-align:top">' + esc_(c) + '</td><td style="padding:6px 0">' + esc_(linha[i + 1]).replace(/\n/g, '<br>') + '</td></tr>';
  }).join('');
  MailApp.sendEmail({ to: EMAIL_AVISO, subject: 'Anamnese recebida · ' + (d.nome || '') + (d.responsavel ? ' · menor de idade' : '') + (/psicose/i.test((d.condicoes || []).join(' ')) ? ' · conferir antes da sessão: psicose' : ''),
    htmlBody: '<p><b>' + esc_(d.nome) + '</b> preencheu a ficha de anamnese.</p><table style="font-family:Arial,sans-serif;font-size:14px">' + itens + '</table><p>Está tudo na aba Anamneses da planilha.</p>' });
}


// ---------- Pedido de depoimento ----------
// Só pra quem marcou na ficha que topa o pedido. Sai DEPOIMENTO_DIAS depois da sessão, uma vez só,
// em horário comercial, e nunca pra quem faltou ou pediu pra sair da lista.
function topouDepoimento_() {
  const aba = aba_('Anamneses', CAB_ANA);
  const n = aba.getLastRow();
  const m = {};
  if (n < 2) return m;
  aba.getRange(2, 1, n - 1, CAB_ANA.length).getValues().forEach(function (l) {
    const email = String(l[2] || '').trim().toLowerCase();
    if (email) m[email] = /^sim/i.test(String(l[CAB_ANA.length - 1] || ''));
  });
  return m;
}

function pedirDepoimentos_() {
  if (!DEPOIMENTO_ATIVO) return;
  const agora = new Date();
  const hora = Number(Utilities.formatDate(agora, FUSO, 'H'));
  if (hora < 9 || hora >= 21) return;
  const aba = aba_('Pagamentos', CAB_PAG);
  const n = aba.getLastRow();
  if (n < 2) return;
  const linhas = aba.getRange(2, 1, n - 1, CAB_PAG.length).getValues();
  const topou = topouDepoimento_(), sairam = descadastrados_();
  const DIA = 24 * 60 * 60 * 1000, ja = {};
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i], email = String(l[4] || '').trim().toLowerCase();
    if (!email) continue;
    if (l[13]) { ja[email] = true; continue; }
    const inicio = l[9] instanceof Date ? l[9] : new Date(l[9]);
    if (isNaN(inicio)) continue;
    const passou = agora - inicio;
    if (passou < DEPOIMENTO_DIAS * DIA || passou > (DEPOIMENTO_DIAS + 7) * DIA) continue; // janela de uma semana: não pede pra sessões antigas
    if (/faltou/i.test(String(l[12] || ''))) { aba.getRange(i + 2, 14).setValue('não: faltou'); continue; }
    if (!topou[email]) continue;
    if (sairam[email] || ja[email]) { aba.getRange(i + 2, 14).setValue(ja[email] ? 'não: já pedido antes' : 'não: saiu da lista'); continue; }
    if (!podeVender_()) break;
    enviarPedidoDepoimento_({ nome: l[3], email: email, sessao: nomeSessao_(l[2]) });
    aba.getRange(i + 2, 14).setValue(formatar_(agora, 'dd/MM/yyyy HH:mm'));
    ja[email] = true;
  }
}

function enviarPedidoDepoimento_(x) {
  const primeiro = String(x.nome || '').split(' ')[0];
  const whats = 'https://wa.me/' + WHATS_CHARLOTTE + '?text=' + encodeURIComponent('Olá, Charlotte. Quero te contar como estou depois da sessão.');
  const html = '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">' +
    '<p>Oi, ' + esc_(primeiro) + '.</p>' +
    '<p>Faz alguns dias da nossa ' + esc_(x.sessao) + '. Nos dias seguintes, muita coisa ainda está se assentando, e eu gosto de saber como isso chegou na sua vida.</p>' +
    '<p>Na sua ficha, você topou que eu te pedisse um depoimento. Se fizer sentido pra você, me conta em poucas linhas o que ficou com você desde a sessão. Pode ser respondendo este e-mail ou pelo <a href="' + whats + '">WhatsApp</a>.</p>' +
    '<p>Você decide como ele aparece: com o seu nome, só com as iniciais ou sem identificação. Nada é publicado sem você aprovar o texto final.</p>' +
    '<p>Se não quiser escrever, tudo bem. Esse pedido não se repete.</p>' +
    '<p>Charlotte · DVÄRA</p></div>';
  MailApp.sendEmail({ to: x.email, subject: 'Como você está depois da sessão?', htmlBody: html, name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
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

  const lembrete = agenda ? horaDoLembrete_(agenda.inicio, new Date()) : null;
  pag.appendRow([new Date(), transacao, produto, c.name || '', emailTicto, fone, d.status,
    map ? 'sim' : 'não', agenda ? agenda.dia + ' ' + agenda.hora + ' · ' + agenda.localCurto : '',
    agenda ? agenda.inicio : '', lembrete || '', '']);
  if (map) aba_('Mapeamentos', CAB_MAP).getRange(map.linha, 9).setValue('sim · ' + formatar_(new Date(), 'dd/MM/yyyy'));

  enviarResumo_({ produto: produto, nome: c.name || (map && map.nome) || '', email: emailTicto,
    whats: (map && map.whatsapp) || fone, map: map, agenda: agenda, lembrete: lembrete });
  confirmarCliente_({ produto: produto, nome: c.name || (map && map.nome) || '', email: emailTicto, agenda: agenda });
}

function confirmarCliente_(x) {
  if (!x.email) return;
  const sessao = nomeSessao_(x.produto);
  const primeiro = String(x.nome || '').split(' ')[0];
  const a = x.agenda;
  const quando = a ? ': ' + a.dia + ', às ' + a.hora : '';
  const local = !a ? '' : (a.presencial
    ? '<p>Vai ser presencial, na ' + esc_(ENDERECO) + '.</p>'
    : '<p>Vai ser online, pelo Zoom.' + (a.link ? ' O link da sala: <a href="' + a.link + '">' + a.link + '</a>' : ' O link da sala está no e-mail de confirmação do agendamento.') + '</p>');
  const botao = function (texto, url) {
    return '<p><a href="' + url + '" style="background:' + COR_BOTAO + ';color:#fff;padding:14px 22px;text-decoration:none;display:inline-block;font-weight:bold;letter-spacing:.06em">' + texto + '</a></p>';
  };
  const ficha = /panorama/i.test(String(x.produto || '')) ?
    '<p><b>Próximo passo: a sua ficha de anamnese.</b> Leva uns 5 minutos e me ajuda a te receber com segurança. Eu leio antes da nossa sessão.</p>' +
    botao('PREENCHER MINHA FICHA', SITE_URL + '/obrigado.html#ficha') : '';
  const html =
    '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">' +
    '<p>Oi, ' + esc_(primeiro) + '.</p>' +
    '<p>O seu pagamento foi aprovado e a sua ' + sessao + ' está confirmada' + quando + '.</p>' + local + ficha +
    '<p><b>Pra aproveitar a sessão</b></p><ul style="padding-left:20px;margin:0 0 14px">' +
    '<li>Se for online: um lugar silencioso onde ninguém te interrompa, fone de ouvido e uma conexão estável.</li>' +
    '<li>Celular no silencioso durante toda a sessão.</li>' +
    '<li>Roupa confortável e chegue alimentada ou alimentado.</li>' +
    '<li>Evite bebida alcoólica no dia anterior.</li></ul>' +
    '<p><b>Se precisar mudar</b></p><ul style="padding-left:20px;margin:0 0 14px">' +
    '<li>Você pode remarcar até 2 vezes, com pelo menos 24 horas de antecedência, pelo botão Reagendar do e-mail de lembrete.</li>' +
    '<li>Se desistir em até 7 dias depois da compra, antes da sessão, o valor volta inteiro.</li>' +
    '<li>Depois da primeira remarcação, o valor não é mais devolvido.</li>' +
    '<li>Falta sem aviso com 24 horas de antecedência conta como sessão realizada, sem reembolso.</li></ul>' +
    '<p>Está tudo na <a href="' + SITE_URL + '/remarcacao.html">política de remarcação</a>.</p>' +
    '<p>Um dia antes, chega um lembrete pra você confirmar. Qualquer dúvida, é só me chamar no <a href="https://wa.me/' + WHATS_CHARLOTTE + '">WhatsApp</a>.</p>' +
    '<p>Charlotte · DVÄRA</p></div>';
  MailApp.sendEmail({ to: x.email, subject: 'A sua ' + sessao + ' está confirmada', htmlBody: html,
    name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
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
    if (ev) return descreverEvento_(ev);
  }
  return null;
}

function descreverEvento_(ev) {
  const inicio = new Date(ev.start_time);
  const loc = ev.location || {};
  const presencial = loc.type === 'physical' || (loc.location && !loc.join_url && !/zoom/i.test(loc.type || ''));
  return {
    uri: ev.uri, inicio: inicio, dia: formatar_(inicio, 'dd/MM/yyyy'), hora: formatar_(inicio, 'HH:mm'),
    presencial: presencial, link: loc.join_url || '',
    localCurto: presencial ? 'presencial' : 'online (Zoom)',
    localFrase: presencial ? 'presencial, na ' + ENDERECO : 'online, pelo Zoom'
  };
}

// Mesmo dia da compra: 3 horas antes. Outro dia: 24 horas antes (ou 3 horas, se as 24 já passaram).
function horaDoLembrete_(inicio, compra) {
  const mesmoDia = formatar_(inicio, 'yyyy-MM-dd') === formatar_(compra, 'yyyy-MM-dd');
  const h24 = new Date(inicio.getTime() - 24 * 3600 * 1000);
  const h3 = new Date(inicio.getTime() - 3 * 3600 * 1000);
  if (!mesmoDia && h24 > compra) return h24;
  if (h3 > compra) return h3;
  return null; // menos de 3 horas para a sessão: não manda lembrete
}

// ---------- Lembretes ----------

function instalarLembretes() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarLembretes') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('enviarLembretes').timeBased().everyMinutes(15).create();
}

function enviarLembretes() {
  try { enviarSeguimentos_(); } catch (e) { console.error(e); }
  try { pedirDepoimentos_(); } catch (e) { console.error(e); }
  try { verificarReservas_(); } catch (e) { console.error(e); }
  try { relatorioDiario_(); } catch (e) { console.error(e); }
  try { limpezaMensal_(); } catch (e) { console.error(e); }
  const aba = aba_('Pagamentos', CAB_PAG);
  const n = aba.getLastRow();
  if (n < 2) return;
  const linhas = aba.getRange(2, 1, n - 1, CAB_PAG.length).getValues();
  const agora = new Date();
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const quando = l[10], enviado = l[11], email = String(l[4] || '');
    if (!quando || enviado || !email || new Date(quando) > agora) continue;
    // Confere no Calendly se a sessão continua marcada (pode ter sido cancelada ou remarcada)
    const agenda = acharAgendamento_([email]);
    if (!agenda) { aba.getRange(i + 2, 12).setValue('não enviado: sessão não encontrada'); continue; }
    if (Math.abs(agenda.inicio.getTime() - new Date(l[9]).getTime()) > 60000) {
      const novo = horaDoLembrete_(agenda.inicio, new Date(l[0]));
      aba.getRange(i + 2, 9, 1, 3).setValues([[agenda.dia + ' ' + agenda.hora + ' · ' + agenda.localCurto, agenda.inicio, novo || '']]);
      if (!novo || novo > agora) continue;
    }
    lembrarCliente_({ nome: l[3], email: email, agenda: agenda, sessao: nomeSessao_(l[2]) });
    aba.getRange(i + 2, 12).setValue(formatar_(agora, 'dd/MM/yyyy HH:mm'));
  }
}

function lembrarCliente_(x) {
  const a = x.agenda;
  const primeiro = String(x.nome || '').split(' ')[0];
  const hoje = formatar_(a.inicio, 'yyyy-MM-dd') === formatar_(new Date(), 'yyyy-MM-dd');
  const quando = hoje ? 'hoje, às ' + a.hora : 'amanhã, ' + a.dia + ', às ' + a.hora;
  const local = a.presencial
    ? 'Vai ser presencial, na ' + esc_(ENDERECO) + '.'
    : 'Vai ser online, pelo Zoom.' + (a.link ? ' O link: <a href="' + a.link + '">' + a.link + '</a>' : '');
  const confirma = 'Oi, Charlotte. Confirmo a minha ' + x.sessao + ' de ' + a.dia + ', às ' + a.hora + '.';
  let reagendar = '', sobreRemarcar = '';
  if (!hoje) {
    const conv = a.uri ? calendly_(a.uri + '/invitees?status=active&count=1') : null;
    const p = conv && conv.collection && conv.collection[0];
    const feitas = p ? remarcacoes_(p) : 0;
    if (p && p.reschedule_url && feitas < MAX_REMARCACOES) {
      reagendar = ' <a href="' + SITE_URL + '/remarcacao.html?r=' + encodeURIComponent(p.reschedule_url) + '" style="border:2px solid ' + COR_BOTAO + ';color:' + COR_BOTAO + ';padding:10px 18px;text-decoration:none;display:inline-block;margin-top:8px">Reagendar</a>';
      sobreRemarcar = ' Se precisar de outro horário, o botão Reagendar leva pra agenda.';
    } else if (p) {
      sobreRemarcar = ' Você já remarcou ' + feitas + ' vezes. Se precisar mudar de novo, me chama no WhatsApp.';
    }
  }
  const html =
    '<p>Oi, ' + esc_(primeiro) + '.</p>' +
    '<p>Passando pra lembrar da sua ' + x.sessao + ': ' + quando + '.</p>' +
    '<p>' + local + '</p>' +
    '<p>Me confirma que está tudo certo? É só tocar no botão.</p>' +
    '<p><a href="https://wa.me/' + WHATS_CHARLOTTE + '?text=' + encodeURIComponent(confirma) +
    '" style="background:' + COR_BOTAO + ';color:#fff;padding:12px 20px;text-decoration:none;display:inline-block">Confirmar pelo WhatsApp</a>' + reagendar + '</p>' +
    '<p>Se precisar falar comigo antes, é pelo mesmo WhatsApp.' + sobreRemarcar + '</p>' +
    '<p>Charlotte · DVÄRA</p>';
  MailApp.sendEmail({ to: x.email, subject: 'Lembrete: sua ' + x.sessao + ' ' + (hoje ? 'é hoje, às ' + a.hora : 'é amanhã, às ' + a.hora),
    htmlBody: html, name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
}

// ---------- Reserva sem pagamento ----------
// A cada 15 minutos: olha as Panoramas marcadas no Calendly. Quem reservou e não pagou recebe um
// lembrete (LEMBRAR_RESERVA_HORAS depois) e, se continuar sem pagar, o horário é liberado
// (LIBERAR_RESERVA_HORAS depois, ou 2 horas antes da sessão, o que vier primeiro).
// A Charlotte é avisada no lembrete, com um botão pra manter a reserva se ela combinou o pagamento por fora.

function calendly_(url, metodo, corpo) {
  const token = PropertiesService.getScriptProperties().getProperty('CALENDLY_TOKEN');
  if (!token) return null;
  const op = { method: metodo || 'get', headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (corpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  const r = UrlFetchApp.fetch(url, op);
  const c = r.getResponseCode();
  if (c < 200 || c >= 300) { console.warn('Calendly respondeu ' + c + ' em ' + url); return null; }
  const t = r.getContentText();
  return t ? JSON.parse(t) : {};
}

function horariosDaReserva_(reservado, inicio) {
  const H = 3600 * 1000;
  let liberar = Math.min(reservado.getTime() + LIBERAR_RESERVA_HORAS * H, inicio.getTime() - 2 * H);
  liberar = Math.max(liberar, reservado.getTime() + 1 * H);           // nunca antes de 1 hora
  let lembrar = Math.min(reservado.getTime() + LEMBRAR_RESERVA_HORAS * H, liberar - 1 * H);
  lembrar = Math.max(lembrar, reservado.getTime() + 0.5 * H);          // nunca antes de 30 minutos
  return { lembrar: new Date(lembrar), liberar: new Date(liberar) };
}

function reservaPaga_(pagamentos, email, inicio, reservado) {
  return pagamentos.some(function (p) {
    const mesmoEmail = email && String(p[4]).toLowerCase() === email;
    const mesmoHorario = p[9] && Math.abs(new Date(p[9]).getTime() - inicio.getTime()) < 60000;
    return mesmoHorario || (mesmoEmail && new Date(p[0]) >= new Date(reservado.getTime() - 3600 * 1000));
  });
}

function verificarReservas_() {
  const agora = new Date();
  const res = aba_('Reservas', CAB_RES);
  const pagAba = aba_('Pagamentos', CAB_PAG);
  const pagamentos = pagAba.getLastRow() < 2 ? [] : pagAba.getRange(2, 1, pagAba.getLastRow() - 1, CAB_PAG.length).getValues();

  // 1) Panoramas ativas e futuras no Calendly
  const lista = calendly_('https://api.calendly.com/scheduled_events?user=' + encodeURIComponent(CALENDLY_USER) +
    '&status=active&sort=start_time:asc&count=100&min_start_time=' + encodeURIComponent(agora.toISOString()));
  if (!lista) return; // Calendly fora do ar: não mexe em nada
  const ativos = {};
  (lista.collection || []).forEach(function (ev) {
    if (/panorama/i.test(ev.name || '') && new Date(ev.created_at) >= RESERVA_DESDE) ativos[ev.uri] = ev;
  });

  // 2) Registra as reservas novas
  const n0 = res.getLastRow();
  const conhecidos = {};
  if (n0 >= 2) res.getRange(2, 2, n0 - 1, 1).getValues().forEach(function (l) { conhecidos[l[0]] = true; });
  Object.keys(ativos).forEach(function (uri) {
    if (conhecidos[uri]) return;
    const ev = ativos[uri];
    const conv = calendly_(uri + '/invitees?status=active&count=1');
    const p = conv && conv.collection && conv.collection[0];
    if (!p) return;
    const reservado = new Date(ev.created_at), inicio = new Date(ev.start_time);
    const h = horariosDaReserva_(reservado, inicio);
    const valor = (p.tracking && p.tracking.utm_content) === '177' ? '177' : '222';
    const email = String(p.email || '').toLowerCase();
    const feitas = p.old_invitee ? remarcacoes_(p) : 0;
    const pagouAntes = feitas > 0 && pagamentos.some(function (pg) { return String(pg[4]).toLowerCase() === email; });
    const pago = pagouAntes || reservaPaga_(pagamentos, email, inicio, reservado);
    let situacao = pago ? (feitas ? 'paga · remarcada ' + feitas + 'x' : 'paga') : 'aguardando pagamento';
    if (pagouAntes) moverPagamento_(pagAba, pagamentos, email, ev);
    if (feitas > MAX_REMARCACOES) {
      situacao = 'conferir: remarcou ' + feitas + ' vezes';
      avisarCharlotteRemarcacao_({ nome: p.name || '', email: email, inicio: inicio, vezes: feitas });
    }
    res.appendRow([reservado, uri, p.name || '', email, inicio, valor, h.lembrar, h.liberar, '', situacao]);
  });

  // 3) Lembra ou libera
  const n = res.getLastRow();
  if (n < 2) return;
  const linhas = res.getRange(2, 1, n - 1, CAB_RES.length).getValues();
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const situacao = String(l[9]);
    if (situacao !== 'aguardando pagamento' && situacao !== 'lembrete enviado') continue;
    const linha = i + 2;
    const x = { reservado: new Date(l[0]), uri: l[1], nome: l[2], email: String(l[3]).toLowerCase(), inicio: new Date(l[4]),
      valor: String(l[5]), lembrar: new Date(l[6]), liberar: new Date(l[7]) };
    if (reservaPaga_(pagamentos, x.email, x.inicio, x.reservado)) { res.getRange(linha, 10).setValue('paga'); continue; }
    if (!ativos[x.uri]) { res.getRange(linha, 10).setValue('cancelada ou remarcada no Calendly'); continue; }

    if (agora >= x.liberar) {
      // Segurança: se entrou um pagamento depois da reserva que não achou agendamento, não cancela. A Charlotte confere.
      const solto = pagamentos.some(function (p) { return new Date(p[0]) >= x.reservado && !p[8]; });
      if (solto) {
        res.getRange(linha, 10).setValue('conferir: tem pagamento sem agendamento');
        avisarCharlotteReserva_(x, 'conferir');
        continue;
      }
      const uuid = String(x.uri).split('/').pop();
      const ok = calendly_('https://api.calendly.com/scheduled_events/' + uuid + '/cancellation', 'post',
        { reason: 'O pagamento não foi concluído, então o horário foi liberado. Se ainda quiser, é só agendar de novo.' });
      if (!ok) continue; // tenta de novo na próxima volta
      res.getRange(linha, 10).setValue('liberada · ' + formatar_(agora, 'dd/MM/yyyy HH:mm'));
      avisarClienteLiberada_(x);
      avisarCharlotteReserva_(x, 'liberada');
    } else if (situacao === 'aguardando pagamento' && agora >= x.lembrar) {
      lembrarReserva_(x);
      avisarCharlotteReserva_(x, 'lembrete');
      res.getRange(linha, 9, 1, 2).setValues([[formatar_(agora, 'dd/MM/yyyy HH:mm'), 'lembrete enviado']]);
    }
  }

  // 4) Falta marcada pela Charlotte no Calendly: anota na reserva e no pagamento
  marcarFaltas_(res, linhas, pagAba, pagamentos, agora);
}

// Olha só as sessões pagas que aconteceram nos últimos 3 dias e ainda não têm falta anotada
function marcarFaltas_(res, linhas, pagAba, pagamentos, agora) {
  const prazo = 3 * 24 * 3600 * 1000;
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i], situacao = String(l[9]), inicio = new Date(l[4]);
    if (!/^paga/.test(situacao) || /faltou/.test(situacao)) continue;
    if (inicio > agora || agora - inicio > prazo) continue;
    const conv = calendly_(l[1] + '/invitees?count=1');
    const p = conv && conv.collection && conv.collection[0];
    if (!p || !p.no_show) continue;
    const dia = formatar_(new Date(p.no_show.created_at || agora), 'dd/MM/yyyy');
    res.getRange(i + 2, 10).setValue(situacao + ' · faltou');
    const email = String(l[3]).toLowerCase();
    for (let j = pagamentos.length - 1; j >= 0; j--) {
      if (String(pagamentos[j][4]).toLowerCase() !== email) continue;
      if (Math.abs(new Date(pagamentos[j][9]).getTime() - inicio.getTime()) > 60000) continue;
      pagAba.getRange(j + 2, 13).setValue('faltou · marcado em ' + dia);
      break;
    }
  }
}

// Quantas vezes esse agendamento já foi remarcado (segue o rastro de old_invitee no Calendly)
function remarcacoes_(convidado) {
  let n = 0, atual = convidado;
  while (atual && atual.old_invitee && n < 6) {
    n++;
    const r = calendly_(atual.old_invitee);
    atual = r && r.resource;
  }
  return n;
}

// Quem já pagou e remarcou: o pagamento passa pro horário novo e o lembrete é refeito
function moverPagamento_(pagAba, pagamentos, email, ev) {
  for (let i = pagamentos.length - 1; i >= 0; i--) {
    if (String(pagamentos[i][4]).toLowerCase() !== email) continue;
    const a = descreverEvento_(ev);
    const novo = horaDoLembrete_(a.inicio, new Date());
    pagAba.getRange(i + 2, 9, 1, 4).setValues([[a.dia + ' ' + a.hora + ' · ' + a.localCurto, a.inicio, novo || '', '']]);
    pagamentos[i][9] = a.inicio;
    return;
  }
}

function avisarCharlotteRemarcacao_(x) {
  MailApp.sendEmail({ to: EMAIL_AVISO, subject: 'Remarcação além do limite: ' + x.nome + ' · ' + formatar_(x.inicio, 'dd/MM HH:mm'),
    htmlBody: '<p><b>' + esc_(x.nome) + '</b> (' + esc_(x.email) + ') remarcou pela ' + x.vezes + 'ª vez. O limite é ' + MAX_REMARCACOES + '.</p>' +
      '<p>Novo horário: ' + formatar_(x.inicio, 'dd/MM/yyyy HH:mm') + '. A automação não mexeu em nada: você decide se mantém.</p>' });
}

function botaoVermelho_(texto, url) {
  return '<p><a href="' + url + '" style="background:' + COR_BOTAO + ';color:#fff;padding:14px 22px;text-decoration:none;display:inline-block;font-weight:bold;letter-spacing:.06em">' + texto + '</a></p>';
}

function lembrarReserva_(x) {
  const primeiro = String(x.nome || '').split(' ')[0];
  const dia = formatar_(x.inicio, 'dd/MM'), hora = formatar_(x.inicio, 'HH:mm');
  const ate = formatar_(x.liberar, 'dd/MM') + ', às ' + formatar_(x.liberar, 'HH:mm');
  const html = '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">' +
    '<p>Oi, ' + esc_(primeiro) + '.</p>' +
    '<p>O seu horário da Sessão Panorama, dia ' + dia + ' às ' + hora + ', está guardado pra você. Só falta o pagamento pra ele ficar confirmado.</p>' +
    '<p>Eu seguro esse horário até ' + ate + '. Depois disso ele volta pra agenda e fica livre pra outra pessoa.</p>' +
    botaoVermelho_('CONCLUIR O PAGAMENTO', TICTO_PANORAMA[x.valor] || TICTO_PANORAMA['222']) +
    '<p>Se travou alguma coisa no pagamento, ou se você quer outro horário, me chama no <a href="https://wa.me/' + WHATS_CHARLOTTE + '?text=' +
    encodeURIComponent('Oi, Charlotte. Reservei a Sessão Panorama de ' + dia + ', às ' + hora + ', e fiquei com uma dúvida no pagamento.') + '">WhatsApp</a>.</p>' +
    '<p>Charlotte · DVÄRA</p></div>';
  MailApp.sendEmail({ to: x.email, subject: 'O seu horário de ' + dia + ' às ' + hora + ' está guardado', htmlBody: html,
    name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
}

function avisarClienteLiberada_(x) {
  const primeiro = String(x.nome || '').split(' ')[0];
  const dia = formatar_(x.inicio, 'dd/MM'), hora = formatar_(x.inicio, 'HH:mm');
  const html = '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">' +
    '<p>Oi, ' + esc_(primeiro) + '.</p>' +
    '<p>Como o pagamento não foi concluído, o horário de ' + dia + ' às ' + hora + ' voltou pra agenda.</p>' +
    '<p>Se você ainda quiser fazer a Panorama, é só escolher um novo horário.</p>' +
    botaoVermelho_('ESCOLHER UM NOVO HORÁRIO', SITE_URL + '/mapeamento?agendar') +
    '<p>E se aconteceu alguma coisa no meio do caminho, me chama no <a href="https://wa.me/' + WHATS_CHARLOTTE + '">WhatsApp</a>.</p>' +
    '<p>Charlotte · DVÄRA</p></div>';
  MailApp.sendEmail({ to: x.email, subject: 'O seu horário de ' + dia + ' voltou pra agenda', htmlBody: html,
    name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
}

function avisarCharlotteReserva_(x, tipo) {
  const quando = formatar_(x.inicio, 'dd/MM') + ' às ' + formatar_(x.inicio, 'HH:mm');
  const quem = '<p><b>' + esc_(x.nome) + '</b> · ' + esc_(x.email) + '<br>Panorama de ' + quando + ' · R$ ' + x.valor + '</p>';
  let assunto, corpo;
  if (tipo === 'lembrete') {
    assunto = 'Reserva sem pagamento: ' + x.nome + ' · ' + quando;
    corpo = quem + '<p>Reservou e ainda não pagou. Mandei o lembrete. Se não pagar, o horário é liberado em ' +
      formatar_(x.liberar, 'dd/MM, HH:mm') + '.</p>' +
      '<p>Se você combinou o pagamento por fora e quer segurar esse horário:</p>' +
      botaoVermelho_('MANTER ESTA RESERVA', WEBAPP_URL + '?manter=' + encodeURIComponent(String(x.uri).split('/').pop()) + '&k=' + assinatura_(String(x.uri).split('/').pop()));
  } else if (tipo === 'liberada') {
    assunto = 'Horário liberado: ' + x.nome + ' · ' + quando;
    corpo = quem + '<p>Não pagou. Cancelei a reserva no Calendly e avisei a pessoa.</p>';
  } else {
    assunto = 'Conferir reserva: ' + x.nome + ' · ' + quando;
    corpo = quem + '<p>Era a hora de liberar esse horário, mas entrou um pagamento que não encontrou agendamento. Pode ser essa pessoa pagando com outro e-mail. Não cancelei nada: confira na aba Pagamentos.</p>';
  }
  MailApp.sendEmail({ to: EMAIL_AVISO, subject: assunto, htmlBody: corpo });
}

function manterReserva_(uuid, k) {
  uuid = String(uuid || '');
  let texto = 'Esse link não é válido.';
  if (uuid && k === assinatura_(uuid)) {
    const res = aba_('Reservas', CAB_RES);
    const n = res.getLastRow();
    const linhas = n < 2 ? [] : res.getRange(2, 2, n - 1, 1).getValues();
    texto = 'Não encontrei essa reserva.';
    for (let i = 0; i < linhas.length; i++) {
      if (String(linhas[i][0]).split('/').pop() === uuid) {
        res.getRange(i + 2, 10).setValue('mantida pela Charlotte · ' + formatar_(new Date(), 'dd/MM/yyyy HH:mm'));
        texto = 'Pronto. Essa reserva fica mantida e não vai ser liberada.';
        break;
      }
    }
  }
  return HtmlService.createHtmlOutput('<div style="max-width:520px;margin:60px auto;font-family:Arial,sans-serif;font-size:17px;line-height:1.6;color:#1a1a1a;padding:0 20px"><p>' + texto + '</p><p>DVÄRA</p></div>').setTitle('DVÄRA');
}

// ---------- Cota de e-mail ----------
// O Gmail comum manda pra 100 destinatários por dia pelo Apps Script. Os últimos COTA_RESERVA envios do dia
// ficam guardados pra confirmação de pagamento e lembretes; e-mail de venda espera o dia seguinte.
const COTA_RESERVA = 15;

function cota_() {
  try { return MailApp.getRemainingDailyQuota(); } catch (e) { return 999; }
}

function alarmeCota_(restam) {
  const props = PropertiesService.getScriptProperties();
  const hoje = formatar_(new Date(), 'dd/MM/yyyy');
  if (props.getProperty('ALARME_COTA') === hoje || restam < 1) return;
  props.setProperty('ALARME_COTA', hoje);
  MailApp.sendEmail({ to: EMAIL_AVISO, subject: 'Cota de e-mail do dia quase no fim',
    htmlBody: '<p>Restam ' + restam + ' envios de e-mail hoje.</p><p>Os e-mails de acompanhamento ficam pra amanhã. Confirmação de pagamento, lembretes e reservas continuam saindo.</p><p>Se isso começar a acontecer com frequência, é hora de passar os envios pra uma conta Google Workspace.</p>' });
}

function podeVender_() {
  const restam = cota_();
  if (restam <= COTA_RESERVA) { alarmeCota_(restam); return false; }
  return true;
}

// ---------- E-mail ----------

function enviarResumo_(x) {
  const primeiro = String(x.nome || '').split(' ')[0];
  const aviso = !x.lembrete ? '' :
    (formatar_(x.agenda.inicio, 'yyyy-MM-dd') === formatar_(new Date(), 'yyyy-MM-dd') ? '3 horas antes' : '24 horas antes') +
    ', chega no seu e-mail um lembrete pra você confirmar.';
  const texto = (x.agenda ? MSG_WHATS : MSG_WHATS_SEM_DATA)
    .replace('{nome}', primeiro).replace('{sessao}', nomeSessao_(x.produto)).replace('{dia}', x.agenda ? x.agenda.dia : '').replace('{hora}', x.agenda ? x.agenda.hora : '')
    .replace('{local}', x.agenda ? x.agenda.localFrase : '').replace('{lembrete} ', aviso ? aviso.charAt(0).toUpperCase() + aviso.slice(1) + ' ' : '');
  const numero = foneWhats_(x.whats);
  const botao = numero
    ? '<p><a href="https://wa.me/' + numero + '?text=' + encodeURIComponent(texto) +
      '" style="background:' + COR_BOTAO + ';color:#fff;padding:12px 20px;text-decoration:none;display:inline-block">Abrir WhatsApp com a mensagem pronta</a></p>'
    : '<p>Sem WhatsApp no cadastro.</p>';
  const m = x.map;
  const html =
    '<h2 style="margin:0 0 12px">Pagamento aprovado: ' + esc_(x.produto) + '</h2>' +
    '<p><b>Agendamento:</b> ' + (x.agenda ? x.agenda.dia + ', às ' + x.agenda.hora + ' (horário de Brasília), ' + x.agenda.localFrase +
      (x.lembrete ? '<br>Lembrete pra pessoa: ' + formatar_(x.lembrete, 'dd/MM HH:mm') : '') +
      (x.agenda.link ? '<br><a href="' + x.agenda.link + '">Link da chamada</a>' : '')
      : 'não encontrei agendamento no Calendly com esse e-mail. Confira o e-mail do Calendly.') + '</p>' +
    '<p><b>Nome:</b> ' + esc_(x.nome) + '<br><b>E-mail:</b> ' + esc_(x.email) + '<br><b>WhatsApp:</b> ' + esc_(x.whats) + '</p>' +
    (m ? '<p><b>Resultado do Mapeamento:</b> ' + esc_(m.resultado) + '<br><b>Frase que a pessoa escreveu:</b> ' + esc_(m.frase) +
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
  const planilha = SpreadsheetApp.openById(PLANILHA_ID);
  let aba = planilha.getSheetByName(nome);
  if (!aba) { aba = planilha.insertSheet(nome); aba.appendRow(cab); aba.setFrozenRows(1); }
  else if (aba.getLastColumn && aba.getLastColumn() < cab.length) aba.getRange(1, 1, 1, cab.length).setValues([cab]); // colunas novas ganham título
  return aba;
}
function nomeSessao_(produto) {
  const p = String(produto || '');
  if (/espelho/i.test(p)) return 'Sessão Espelho';
  if (/panorama/i.test(p)) return 'Sessão Panorama';
  if (/reset/i.test(p)) return 'sessão do DVÄRA Reset';
  if (/medicina/i.test(p)) return 'sessão de Medicina a Seco';
  if (/descida/i.test(p)) return 'sessão de Descida para Si';
  if (/expans/i.test(p)) return 'sessão de Expansão a Seco';
  return p || 'sessão';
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

// ---------- Seguimento de quem fez o Mapeamento e não fechou ----------
// 1 dia depois e 3 dias depois, só para quem deixou e-mail, não pagou e não caiu em Acolhimento.

function enviarSeguimentos_() {
  const aba = aba_('Mapeamentos', CAB_MAP);
  if (!aba.getRange(1, 10).getValue()) aba.getRange(1, 10, 1, 2).setValues([['Seguimento 1', 'Seguimento 2']]);
  const n = aba.getLastRow();
  if (n < 2) return;
  const agora = new Date();
  const hora = Number(Utilities.formatDate(agora, FUSO, 'H'));
  if (hora < 9 || hora >= 21) return; // e-mail de venda só em horário comercial
  const linhas = aba.getRange(2, 1, n - 1, 11).getValues();
  const DIA = 24 * 60 * 60 * 1000;
  const sairam = descadastrados_();
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const data = l[0] instanceof Date ? l[0] : new Date(l[0]);
    const email = String(l[3] || '').trim();
    if (!email || isNaN(data) || data < SEGUIMENTO_DESDE) continue;
    if (String(l[8] || '').indexOf('sim') === 0) continue;   // já pagou
    if (sairam[email.toLowerCase()]) continue;               // pediu pra não receber
    if (/acolhimento/i.test(String(l[4] || ''))) continue;   // não recebe e-mail de venda
    const passou = agora - data;
    if ((!l[9] && passou >= DIA) || (l[9] && !l[10] && passou >= 3 * DIA)) { if (!podeVender_()) break; } // cota no fim: fica pra amanhã
    const x = { nome: l[1], email: email, resultado: l[4], frase: desfazerEsc_(l[5]), emocao: desfazerEsc_(l[6]) };
    if (!l[9] && passou >= DIA) {
      enviarSeguimento_(x, 1);
      aba.getRange(i + 2, 10).setValue(formatar_(agora, 'dd/MM/yyyy HH:mm'));
    } else if (l[9] && !l[10] && passou >= 3 * DIA) {
      enviarSeguimento_(x, 2);
      aba.getRange(i + 2, 11).setValue(formatar_(agora, 'dd/MM/yyyy HH:mm'));
    }
  }
}

function enviarSeguimento_(x, qual) {
  const primeiro = String(x.nome || '').split(' ')[0];
  const botao = '<p><a href="' + SITE_URL + '/mapeamento?agendar" style="background:' + COR_BOTAO + ';color:#fff;padding:14px 22px;text-decoration:none;display:inline-block;font-weight:bold;letter-spacing:.06em">AGENDAR A SESSÃO PANORAMA</a></p>';
  const botaoCupom = '<p><a href="' + SITE_URL + '/mapeamento?agendar&c=eumeescolho" style="background:' + COR_BOTAO + ';color:#fff;padding:14px 22px;text-decoration:none;display:inline-block;font-weight:bold;letter-spacing:.06em">AGENDAR COM A CONDIÇÃO DE R$ 177</a></p>';
  const whats = '<p>Se ficou alguma dúvida, me chama no <a href="https://wa.me/' + WHATS_CHARLOTTE + '?text=' +
    encodeURIComponent('Olá, Charlotte. Fiz o Mapeamento Visceral e fiquei com uma dúvida.') + '">WhatsApp</a>.</p>';
  const sair = '<p style="font-size:13px;color:#777">Se não quiser receber mais e-mails como este, <a href="' + linkSair_(x.email) + '" style="color:#777">toque aqui</a>.</p>';
  let assunto, miolo;
  if (qual === 1) {
    assunto = 'Sobre o que você escreveu no Mapeamento';
    miolo =
      (x.frase ? '<p>Ontem, no Mapeamento, você escreveu: "' + esc_(x.frase) + '".' + (x.emocao ? ' E deu nome ao que sente: "' + esc_(x.emocao) + '".' : '') + '</p>' : '<p>Ontem você fez o Mapeamento Visceral.</p>') +
      '<p>Vale reler isso hoje, com um dia de distância. O que incomoda de forma desproporcional quase sempre aponta pra um registro antigo, e ele continua decidindo por você até alguém olhar pra ele.</p>' +
      '<p>É isso que a gente faz na Sessão Panorama: olhar junto pra esse padrão, entender de onde ele vem e sentir, na experiência, como ele pode se desfazer. Eu já li as suas respostas.</p>';
  } else {
    assunto = 'Três dias depois do seu Mapeamento';
    miolo =
      '<p>Faz três dias que você viu o seu ' + esc_(x.resultado && /^Filtro/.test(x.resultado) ? x.resultado : 'Filtro') + '. Depois de ver, fica difícil não ver: talvez você já tenha reparado nele em ação desde então.</p>' +
      '<p>Entender é o primeiro passo. O que muda o padrão é ir até onde ele foi gravado, e é pra isso que existe a Panorama: 1h50, online ou presencial em Campinas, com um teste de imersão pra você sentir na experiência antes de decidir qualquer processo.</p>' +
      '<p>Quando você fechou a página, o valor da Panorama voltou pra R$ 222. Mas eu não quero que o valor seja o que te separa desse passo. Por isso eu liberei pra você a condição de R$ 177, uma vez só. Ela se chama EUMEESCOLHO e já vem aplicada no botão abaixo.</p>';
  }
  const html = '<div style="max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1a1a1a">' +
    '<p>Oi, ' + esc_(primeiro) + '.</p>' + miolo + (qual === 2 ? botaoCupom : botao) +
    (qual === 2 ? '<p>Se não for o momento, tudo bem. A porta continua aberta, e a sua leitura está guardada no seu e-mail.</p>' : '') +
    whats + '<p>Charlotte · DVÄRA</p>' + sair + '</div>';
  MailApp.sendEmail({ to: x.email, subject: assunto, htmlBody: html, name: 'Charlotte · DVÄRA', replyTo: EMAIL_AVISO });
}

function desfazerEsc_(t) { return String(t || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'); }
