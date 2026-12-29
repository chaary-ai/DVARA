# Configuração

## 1. Links do quiz (topo do script no `mapeamento.html`)

```
const CALENDLY_URL='https://calendly.com/dvara-medicinaviva/sessao-panorama';
const TICTO_URL='https://payment.ticto.app/SEU-CHECKOUT';      // link de checkout da Sessão Panorama
const AUTOMACAO_URL='https://script.google.com/macros/s/AKfycbz.../exec'; // já preenchida
```

Enquanto `AUTOMACAO_URL` não começar com `https`, o quiz funciona normalmente e só não envia os dados.

## 2. Automação (Google Apps Script)

1. Em script.google.com, crie um projeto novo ("DVÄRA · Automação"). O código já aponta para a planilha **DVÄRA · Mapeamentos** pelo ID dela.
2. Apague o que estiver no editor, cole o conteúdo de `automacao/Codigo.gs` e salve.
3. Em **Configurações do projeto** (engrenagem) > **Propriedades do script**, crie:
   - `TICTO_TOKEN`: o token que a Ticto mostra na tela de webhook.
   - `CALENDLY_TOKEN`: um token de acesso pessoal do Calendly (Integrações > API e webhooks).
4. Escolha a função `testarMapeamento` e clique em **Executar**. Na primeira vez o Google pede autorização: aceite. Deve aparecer uma aba **Mapeamentos** com uma linha de teste.
5. Rode `testarPagamento`. Deve chegar um e-mail "Pagamento aprovado" em dvara.medicinaviva@gmail.com. Depois apague as linhas de teste.
6. Rode uma vez a função `instalarLembretes`. Ela liga a checagem automática a cada 15 minutos, que manda o lembrete de confirmação para a cliente (24 horas antes, ou 3 horas antes se a sessão for no mesmo dia da compra).
7. **Implantar > Nova implantação > Tipo: App da Web.** Executar como: **eu**. Quem pode acessar: **qualquer pessoa**. Copie a URL que termina em `/exec`.
8. Cole essa URL em `AUTOMACAO_URL` no `mapeamento.html` e no `obrigado.html`.
9. Na Ticto, em **Tictools > Webhook**, cadastre a mesma URL para o produto Sessão Panorama (e para o Espelho, se quiser o aviso dele também).

Quando mudar o código depois, faça **Implantar > Gerenciar implantações > editar > Nova versão**. Assim a URL continua a mesma.

## 3. Calendly

O evento **Sessão Panorama** tem duas perguntas, nesta ordem: WhatsApp e Resultado do Mapeamento. O questionário preenche as duas automaticamente. O local é escolhido pela própria cliente no Calendly: online (Zoom) ou presencial (R. Hilário Magro Junior, 113, Bosque, Campinas).
