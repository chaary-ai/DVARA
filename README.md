# Mapeamento Visceral · DVÄRA

Questionário de autoconhecimento que devolve, na hora, uma leitura personalizada e leva a pessoa a agendar e pagar a primeira sessão, sem nenhuma etapa manual no meio.

**No ar:** [dvara-theta.vercel.app](https://dvara-theta.vercel.app)

## O contexto, com honestidade

O DVÄRA é o meu trabalho com hipnose e meditação guiada. Montei este funil **antes de atender o primeiro cliente**: ainda não existe histórico de uso real nem número de conversão para mostrar. O que o projeto mostra é como eu desenhei, testei e corrigi o sistema antes de abrir a porta.

## O problema

Quem chega a um trabalho como esse quase nunca sabe dizer o que procura. Uma página de vendas comum pede que a pessoa escolha um serviço logo de cara. O Mapeamento faz o caminho inverso: primeiro devolve à pessoa uma leitura do que ela está vivendo, explica por que o próximo passo faz sentido no caso dela e só então mostra a agenda.

## Como funciona

1. **Perguntas.** 8 perguntas, mais 2 extras que só aparecem para quem diz estar num impasse prático (dinheiro, sustento, outra pessoa envolvida).
2. **Classificação.** Cada resposta soma pontos em cinco padrões. A combinação decide entre nove resultados possíveis. Respostas que indicam crise levam a um resultado de acolhimento, que não pede contato nem empurra venda.
3. **Leitura.** O texto é montado a partir de blocos escritos e revisados por mim. Algumas frases trocam sozinhas quando contradiriam o que a pessoa respondeu. Exemplo: quem diz "não consigo nomear o que me incomoda" não lê "você já entendeu esse padrão inteiro".
4. **Agenda e pagamento.** Calendly embutido na própria página, já preenchido com nome, e-mail, WhatsApp e resultado. A pessoa escolhe ali o horário e o local (online pelo Zoom ou presencial). Depois de marcar, o botão leva ao checkout da Ticto.
5. **Aviso automático** (pasta `automacao/`). Um Google Apps Script guarda cada Mapeamento numa planilha. Quando a Ticto avisa que um pagamento foi aprovado, ele junta a compra, o Mapeamento e o horário marcado no Calendly num único e-mail para mim, com um botão que abre o WhatsApp da pessoa com a mensagem pronta. Depois, manda para a cliente um lembrete por e-mail para confirmar a sessão: 24 horas antes, ou 3 horas antes se ela comprou para o mesmo dia. Antes de mandar, confere no Calendly se a sessão não foi cancelada ou remarcada.

```
quiz (index.html) ──► Apps Script ──► planilha "Mapeamentos"
Ticto (webhook) ────► Apps Script ──► planilha "Pagamentos"
                                  ├─► API do Calendly (dia e horário)
                                  ├─► e-mail único + link de WhatsApp
gatilho a cada 15 min ──► Apps Script ──► lembrete de confirmação para a cliente
```

## Decisões técnicas e por quê

| Decisão | Motivo |
|---|---|
| Leitura montada com textos prontos, sem IA gerando na hora | A primeira versão (junho/2026) chamava a API da Anthropic. Troquei porque a voz da marca precisa ser sempre a mesma, o custo por pessoa vira zero e não sobra nenhuma chave para proteger. A IA não acrescentava nada que os textos revisados já não fizessem. |
| Apagar o endpoint `api/interpret.js` | A chave estava em variável de ambiente, mas o endpoint aceitava qualquer instrução vinda do navegador. Qualquer pessoa podia usar os meus créditos através dele. Com a leitura sem IA, o endpoint deixou de ser necessário e foi removido. |
| Uma página HTML só, sem framework | O quiz é um fluxo linear de telas. React acrescentava build, dependências e um ponto a mais para quebrar, sem ganho real. |
| Google Apps Script em vez de n8n | Não tem período de teste que vence nem mensalidade, e o código fica versionado aqui. Já perdi um sistema inteiro no n8n quando o teste grátis acabou. |
| Aviso da Ticto processado uma vez só | A Ticto pode reenviar o mesmo aviso. O script guarda o código da transação e ignora repetidos, para não mandar dois e-mails da mesma compra. |
| Token da Ticto conferido | O endereço do script é público. Sem conferir o token, qualquer um poderia simular uma compra. |
| Segredos fora do código | Os tokens da Ticto e do Calendly ficam nas Propriedades do script, nunca no repositório. |

## Testes

```
python3 tests/testar_combinacoes.py   # percorre as 14.000 combinações de respostas
node automacao/teste_node.js          # simula planilha, e-mail, Ticto e Calendly
```

O primeiro confere que toda combinação chega a um resultado, que os nove resultados aparecem, que os textos seguem as regras de voz da marca e que as frases com variação continuam batendo com o texto original. O segundo testa a automação com os serviços do Google simulados: aviso de Pix gerado (ignorado), token errado (ignorado), compra aprovada, o mesmo aviso reenviado (não duplica), compra de quem não passou pelo quiz, sessão online e presencial, lembrete na hora certa e sem repetir, e sessão cancelada (não manda lembrete).

## O que ainda não faz

- **Sem dados de uso.** Ainda não houve nenhum atendimento.
- **Regra de pontuação duplicada.** O teste em Python reescreve a regra do `index.html` em vez de executar a mesma função. Se uma mudar, a outra precisa mudar junto. Próximo passo: testar a própria função do site.
- **Agendar antes de pagar.** O horário fica reservado no Calendly antes do pagamento. Quem marcar e não pagar ocupa a agenda até eu cancelar.
- **Mensagem de WhatsApp com um clique.** A mensagem para a cliente vai com um toque meu, não sozinha. Mandar automaticamente exigiria uma API de WhatsApp paga.

## Configuração

Os passos para colocar os links da Ticto, do Calendly e da automação estão em [CONFIGURACAO.md](CONFIGURACAO.md).
