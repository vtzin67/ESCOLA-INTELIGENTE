# Ativar o Gemini na Escola Inteligente

O projeto suporta Gemini e OpenAI. Para usar o Gemini, selecione explicitamente `AI_PROVIDER=gemini`. A OpenAI não será chamada, mesmo que a chave antiga continue cadastrada. O envio de e-mails continua sendo feito pelo Resend, após confirmação da gestão.

## 1. Criar chave no Google AI Studio

1. Abra https://aistudio.google.com/apikey e entre com sua conta Google.
2. Aceite os termos aplicáveis, se solicitado.
3. Use **Create API key / Criar chave de API**.
4. Crie ou selecione o projeto Google apropriado. Confira no painel se sua conta, região e o modelo oferecem **Free tier / camada gratuita**. Para testar sem cobrança, use um projeto da camada gratuita e não habilite faturamento pago.
5. Copie a chave e guarde com segurança. Não envie a chave em chats, capturas de tela ou commits.

A oferta gratuita depende da elegibilidade, dos modelos e das condições vigentes do Google. Ela não é ilimitada; o aplicativo não contorna cotas. Confira https://ai.google.dev/gemini-api/docs/pricing e https://ai.google.dev/gemini-api/docs/rate-limits antes de ativar faturamento.

## 2. Configurar na Vercel

No projeto existente, abra **Settings → Environment Variables**. Adicione em **Production**:

| Nome | Tipo | Valor |
|---|---|---|
| `AI_PROVIDER` | Config | `gemini` |
| `GEMINI_API_KEY` | Secret | Chave do Google AI Studio |
| `GEMINI_MODEL` | Config | `gemini-2.5-flash` |

`GEMINI_MODEL` é opcional: esse é o padrão do código. Se não estiver mais disponível ou não oferecer camada gratuita para seu projeto, escolha no AI Studio um modelo de texto disponível para sua conta e informe apenas seu identificador, sem `models/` ou URL. O modelo precisa suportar `streamGenerateContent`.

Mantenha `AI_ADMIN_SECRET` com seu código privado existente. As variáveis do Resend não mudam. Você pode remover `OPENAI_API_KEY` se não pretende mais usar OpenAI; a seleção explícita `AI_PROVIDER=gemini` já impede chamadas à OpenAI.

## 3. Publicar e testar

1. Confira em **Deployments** se a publicação mais recente inclui a integração Gemini.
2. Depois de salvar as variáveis, use **⋯ → Redeploy** nessa publicação.
3. Aguarde **Ready**.
4. Abra o site e atualize com Ctrl + Shift + R.
5. Entre como gestão, abra **Conflitos → Autorizar IA e e-mails** e informe seu código `AI_ADMIN_SECRET`.
6. Clique em **Analisar com IA** e aguarde o texto progressivo.
7. Revise as alternativas validadas antes de aplicar. Para enviar a análise, conclua-a, feche e abra **Revisar aviso por e-mail** no mesmo conflito. O envio ainda exige configuração do Resend e sua confirmação.

## 4. Limites e dados enviados

A IA recebe o nome da escola, o conflito selecionado, nomes dos professores/turmas/salas e horários envolvidos, além de alternativas do motor original. Não recebe senhas, lista de usuários ou e-mails. A camada gratuita pode ter condições de uso de dados diferentes da paga; confira os termos do Google em https://ai.google.dev/gemini-api/terms. Use dados fictícios para demonstração e avalie essas condições antes de enviar informações reais da escola.

O motor original continua responsável por encontrar alternativas e verificar conflitos. A IA explica e compara; não cria alterações automaticamente. Respostas interrompidas, bloqueadas ou truncadas são indicadas como incompletas. A grade continua local por navegador; não há monitoramento com o site fechado nem sincronização entre computadores.

## 5. Erros comuns

- **Chave rejeitada:** confira se é uma chave Gemini ativa, as restrições da API e a variável `GEMINI_API_KEY`. Após trocar, faça Redeploy.
- **Cota atingida:** consulte os limites de uso no AI Studio e aguarde o período de renovação. Não é necessário habilitar pagamento para simplesmente aguardar a cota gratuita.
- **Modelo indisponível:** confira os modelos de texto disponíveis no seu projeto e altere `GEMINI_MODEL`, depois faça Redeploy.
- **Permissão negada:** confira disponibilidade para sua região, API habilitada e restrições da chave. Uma restrição por HTTP referrer não é adequada para uma chave usada no servidor da Vercel.
- **Mensagem ainda menciona OpenAI:** confira `AI_PROVIDER=gemini` em Production, o commit publicado e o Redeploy após salvar variáveis.

## Desenvolvimento local

Em `.env.local`, use `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, o modelo escolhido e o código privado da gestão. Execute `npm run dev`. O arquivo é ignorado pelo Git. `npm test` exercita Gemini, OpenAI e Resend com provedores simulados, sem consumo de APIs reais.
