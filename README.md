# DVÄRA · Mapeamento Visceral (v5)

Quiz do Mapeamento Visceral com leitura automática. Arquivo único (`index.html`), sem servidor e sem chave de API. A leitura sai das próprias respostas, com os textos aprovados pela Charlotte.

## O que mudou em relação à versão de junho/2026

- O app React antigo (4 letras, 5 perfis, leitura gerada pela API da Anthropic) foi substituído pelo Mapeamento v5.
- Saiu a função `api/interpret.js`. Ela aceitava qualquer pedido, de qualquer pessoa, e usava a chave da Anthropic da Charlotte. Apague a variável `ANTHROPIC_API_KEY` nas configurações do projeto na Vercel e revogue essa chave no console da Anthropic.
- Arquivos que saem do repositório: `src/`, `api/`, `package.json`, `vite.config.js`, `DVARA_Formulario_Deploy.zip`.
- Arquivos que ficam: `index.html`, `vercel.json` e este `README.md`.

## Configuração: três linhas no topo do script do `index.html`

```
const CALENDLY_URL='https://calendly.com/dvara-medicinaviva/sessao-panorama';
const TICTO_URL='https://pay.ticto.com.br/SEU-CHECKOUT';
const FORMSPREE_URL='https://formspree.io/f/SEU-ID';
```

## Calendly

No evento Sessão Panorama, crie três perguntas para o convidado, **nesta ordem**:

1. WhatsApp
2. Resultado do Mapeamento
3. Formato

O quiz preenche as três sozinho (campos a1, a2 e a3 do Calendly), além do nome e do e-mail. Assim o e-mail de agendamento que o Calendly manda para a Charlotte já traz o dia, o horário, o nome, o e-mail, o WhatsApp, o resultado e o formato.

## O que chega para a Charlotte

1. **Formspree**: um e-mail a cada Mapeamento concluído, com o nome, o WhatsApp, o e-mail, o resultado e todas as respostas. No resultado Acolhimento, nada é enviado, porque a pessoa não passa pela tela de autorização.
2. **Calendly**: um e-mail a cada agendamento, com os dados acima.
3. **Ticto**: a notificação de venda aprovada.

O mesmo e-mail da pessoa aparece nos três, e é por ele que a Charlotte cruza as informações.

## Fluxo da pessoa

Mapeamento → tela de contato → leitura → escolhe Online ou Presencial → agenda no Calendly → o botão AGENDAR SUA SESSÃO PANORAMA fica liberado → checkout da Ticto.

## Publicação

O `vercel.json` publica o `index.html` como página estática, sem instalar dependências.
