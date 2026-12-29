# DVÄRA · funil de agendamento e pagamento

[![testes](https://github.com/chaary-ai/DVARA/actions/workflows/testes.yml/badge.svg)](https://github.com/chaary-ai/DVARA/actions/workflows/testes.yml)

![Topo da página de vendas em dvara.com.br](docs/capa.jpg)

Sistema que leva a pessoa da primeira visita até a sessão paga e confirmada, sem nenhuma etapa manual no meio: página de vendas, questionário com leitura personalizada, agenda, pagamento e toda a comunicação por e-mail funcionando sozinhos.

**No ar:** [dvara.com.br](https://dvara.com.br) · Desenvolvido pela [Charkali](https://charkali.pages.dev)

## O contexto, com honestidade

O DVÄRA é o meu trabalho com hipnose e meditação guiada. Construí este sistema **antes de atender o primeiro cliente**: ainda não existe histórico de uso real nem número de conversão para mostrar. O que o projeto mostra é como eu desenhei, testei e corrigi o sistema antes de abrir a porta.

Construí usando IA como ferramenta. Eu defini o problema, as regras de negócio e a voz da marca, tomei as decisões técnicas registradas abaixo e conferi cada parte funcionando antes de publicar.

## O problema

Quem chega a um trabalho como esse quase nunca sabe dizer o que procura. Uma página de vendas comum pede que a pessoa escolha um serviço logo de cara. O Mapeamento faz o caminho inverso: primeiro devolve à pessoa uma leitura do que ela está vivendo, explica por que o próximo passo faz sentido no caso dela e só então mostra a agenda.

## O que tem no sistema

| Parte | O que faz |
|---|---|
| Página de vendas (`index.html`) | Apresenta o método, a história e a oferta, em rolagem contínua com atalhos no topo. |
| Mapeamento (`mapeamento.html`) | 8 perguntas, mais 2 que só aparecem para quem está num impasse prático. As respostas somam pontos em cinco padrões e chegam a um de nove resultados. Quem sinaliza crise recebe um resultado de acolhimento, que não pede contato nem oferece venda. |
| Leitura personalizada | Montada com blocos de texto escritos e revisados à mão. Frases trocam sozinhas quando contradiriam o que a pessoa respondeu. Uma cópia vai por e-mail. |
| Agenda e pagamento | Calendly dentro da página, já preenchido com os dados da pessoa. Depois de marcar, o checkout da Ticto. Agendando na hora, a primeira sessão sai com desconto. |
| Páginas de serviço | `espelho.html` e `expansao.html`, para os atendimentos que não passam pelo Mapeamento. |
| Depois da compra | `obrigado.html` com a ficha de anamnese e o consentimento da LGPD; `remarcacao.html` para remarcar dentro das regras. |
| Privacidade | `privacidade.html`. A medição de uso roda só na página de vendas, nunca nas páginas com dados sensíveis. |

## A automação (`automacao/Codigo.gs`)

Um Google Apps Script que roda sozinho, sem servidor e sem mensalidade:

- Guarda cada Mapeamento numa planilha e manda a leitura por e-mail.
- Manda dois e-mails de acompanhamento: no dia seguinte e três dias depois.
- Recebe o aviso de pagamento da Ticto, confere o token, ignora avisos repetidos e junta compra, Mapeamento e horário do Calendly num único e-mail para mim, com um botão que abre o WhatsApp da pessoa com a mensagem pronta.
- Confirma a sessão para a cliente e manda lembrete na véspera e no dia.
- Lembra quem reservou e não pagou em 2 horas e libera o horário em 24 horas.
- Limita as remarcações e guarda a ficha de anamnese.
- Pede depoimento três dias depois da sessão, só para quem autorizou na ficha.
- Manda um relatório diário do funil, apaga os Mapeamentos sem compra e as reservas com mais de 12 meses e avisa quando a cota de e-mails do dia está perto do fim.

```
página e Mapeamento ──► Apps Script ──► planilha (Mapeamentos, Anamneses)
                                   └──► leitura por e-mail + 2 acompanhamentos
Ticto (aviso, token conferido) ──► Apps Script ──► planilha (Pagamentos)
                                            ├──► API do Calendly (dia e horário)
                                            └──► e-mail único + WhatsApp pronto
gatilho a cada 15 min ──► lembretes, reservas sem pagamento, depoimentos,
                          relatório diário e limpeza de dados antigos
```

## Decisões técnicas e por quê

| Decisão | Motivo |
|---|---|
| Leitura montada com textos prontos, sem IA gerando na hora | A primeira versão (junho/2026) chamava a API da Anthropic. Troquei porque a voz da marca precisa ser sempre a mesma, o custo por pessoa vira zero e não sobra nenhuma chave para proteger. A IA não acrescentava nada que os textos revisados já não fizessem. |
| Apagar o endpoint `api/interpret.js` | A chave estava em variável de ambiente, mas o endpoint aceitava qualquer instrução vinda do navegador. Qualquer pessoa podia usar os meus créditos através dele. Com a leitura sem IA, o endpoint deixou de ser necessário e foi removido. |
| HTML, CSS e JavaScript, sem framework | Cada página é um fluxo simples. React acrescentava build, dependências e um ponto a mais para quebrar, sem ganho real. |
| Google Apps Script em vez de n8n | Não tem período de teste que vence nem mensalidade, e o código fica versionado aqui. Já perdi um sistema inteiro no n8n quando o teste grátis acabou. |
| Aviso da Ticto processado uma vez só | A Ticto pode reenviar o mesmo aviso. O script guarda o código da transação e ignora repetidos, para não mandar dois e-mails da mesma compra. |
| Token da Ticto conferido | O endereço do script é público. Sem conferir o token, qualquer um poderia simular uma compra. |
| Segredos fora do código | Os tokens da Ticto e do Calendly ficam nas Propriedades do script, nunca no repositório. |
| Horário reservado tem prazo | Quem marca e não paga recebe um lembrete em 2 horas. Em 24 horas a automação libera o horário, para a agenda não ficar presa. |
| Medição longe de dado sensível | A ferramenta que grava a navegação roda só na página de vendas. Nas páginas com respostas pessoais ou ficha de saúde, ela nem carrega. |
| Dado com prazo de validade | Mapeamentos de quem não comprou e reservas com mais de 12 meses são apagados automaticamente, uma vez por mês. O que não existe mais não vaza. |
| Cloudflare Pages com domínio próprio | Publica direto deste repositório a cada atualização, sem custo de hospedagem. |

## Design: o que observei e ajustei

Revisei a página usando de verdade, no celular e no computador. Cada ajuste partiu de algo que atrapalhava a leitura, o alinhamento ou a imersão.

| O que observei | O que mudou |
|---|---|
| Um elemento alinhado no celular saía do lugar no monitor. | Conferi a página em 12 larguras de tela, de 320 a 2560 px. O logo acompanha o texto, e a geometria fica no centro em qualquer aparelho (design responsivo). |
| As molduras dos blocos quebravam a imersão. | Retirei as bordas, e os blocos se fundem ao fundo. |
| A foto do topo parecia recortada e colada. | O retrato se funde a uma nebulosa nas cores da marca, o que dá profundidade sem atrapalhar o texto. |
| O efeito de água distorcia o retrato e dava um tom de humor. Era uma leitura literal do conceito visual, um aquário vazio iluminado por dentro. | Retirei a água e mantive o essencial da referência: a luz, a profundidade e as três cores. |
| O movimento do topo precisava ter relação com o método, a Desintegração Visceral. | Ao toque, o retrato se solta em partículas e se forma de novo mais abaixo. O efeito traduz a ideia de desfazer e refazer. |
| As partículas disputavam atenção com o texto. | Ficaram menores, mais translúcidas e concentradas nas laterais. |
| As fotos dos cartões tinham tamanhos e cortes diferentes, o que deixava buracos e quebrava a simetria. | As fotos aparecem inteiras, em tamanho médio e com bordas suaves, numa grade simétrica e fácil de comparar. |
| Alguns botões no meio do texto faziam a pessoa pular a leitura. | Retirei os desvios, e a leitura segue contínua até a decisão. |
| A página abria no meio do texto. O problema estava no link: os atalhos internos deixavam um marcador no endereço (`#`). | Mantive os atalhos e retirei o marcador. Quem recebe o link começa do início. |

No celular, ampliei a área de toque dos links. Quem prefere menos movimento no aparelho vê a página sem animações (acessibilidade).

## O que deu errado e como corrigi

| O que aconteceu | Como corrigi |
|---|---|
| A primeira versão tinha um endereço que repassava qualquer instrução do navegador para a API paga. A chave estava escondida, mas qualquer pessoa podia gastar os meus créditos. | Troquei a leitura por textos revisados e apaguei o endpoint. |
| Escrevi a política de privacidade e os redirecionamentos pensando na Vercel, e o domínio era servido pela Cloudflare. | Conferi o cabeçalho da resposta do site no ar e refiz o que dependia disso. |
| Percebi no meu celular que a parte de baixo da geometria do topo estava cortada. O teste automático media a posição e não via o corte. | Ajustei o `overflow` da seção e a conferência passou a detectar corte. |
| Em outro projeto, um agente no WhatsApp feito em n8n se perdeu quando o período de teste acabou, sem cópia dos fluxos. | Refiz o agente do zero, com o código e o fluxo guardados no GitHub: [cfo-abundancia](https://github.com/chaary-ai/cfo-abundancia). |

## Testes

```
python3 tests/testar_combinacoes.py   # percorre as 14.000 combinações de respostas
node automacao/teste_node.js          # simula planilha, e-mail, Ticto e Calendly
node automacao/teste_reservas.js      # reserva sem pagamento: lembrete e liberação
node automacao/teste_depoimento.js    # pedido de depoimento só para quem autorizou
node automacao/teste_cota.js          # cota de e-mails e limpeza mensal
python3 tests/teste_clarity.py        # medição só na página de vendas
```

O teste das combinações confere que toda combinação chega a um resultado, que os nove resultados aparecem, que os textos seguem as regras de voz da marca e que as frases com variação continuam batendo com o texto original. Os testes da automação rodam com os serviços do Google simulados.

## O que ainda não faz

- **Sem dados de uso.** Ainda não houve nenhum atendimento.
- **Regra de pontuação duplicada.** O teste em Python reescreve a regra do `mapeamento.html` em vez de executar a mesma função. Se uma mudar, a outra precisa mudar junto. Próximo passo: testar a própria função do site.
- **WhatsApp com um toque meu.** A mensagem para a cliente sai com um toque, não sozinha. A integração com a API oficial do WhatsApp está em análise na Meta.

## Configuração

Os passos para colocar os links da Ticto, do Calendly e da automação estão em [CONFIGURACAO.md](CONFIGURACAO.md).

---

Charlotte Venditti Hebling · [Charkali](https://charkali.pages.dev) · [chaarkali@gmail.com](mailto:chaarkali@gmail.com)
