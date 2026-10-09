# Ativar IA e avisos na Vercel

**Para usar Gemini, siga [ATIVAR-GEMINI.md](ATIVAR-GEMINI.md).** O envio por Resend e o código da gestão são os mesmos.

Esta versão acrescenta análise por OpenAI e envio por Resend, sem substituir o motor de conflitos. Os serviços externos não estão ativos até você cadastrar suas próprias credenciais. Nunca envie as chaves no chat ou no GitHub.

## 1. OpenAI

1. Acesse https://platform.openai.com/ e crie um projeto.
2. Configure o faturamento/créditos da API. A assinatura do ChatGPT não inclui créditos da API.
3. Em API keys, crie uma chave para esse projeto.
4. Cadastre a chave como `OPENAI_API_KEY` na Vercel, seguindo o passo 4 abaixo.
5. O modelo padrão é `gpt-4.1-mini`. Use `OPENAI_MODEL` se desejar um modelo compatível com Chat Completions, streaming e `max_completion_tokens`.

A IA recebe somente o nome da escola, o conflito selecionado, nomes das aulas/professores/turmas/salas envolvidos e as alternativas validadas. Não recebe senhas, lista de usuários, e-mails ou o backup inteiro. A resposta é exibida como texto, nunca como HTML executável. Não substitui decisão pedagógica nem cria alterações automaticamente.

## 2. Resend

1. Crie sua conta em https://resend.com/.
2. Em **Domains**, adicione um domínio seu e configure os registros DNS solicitados. Aguarde a verificação.
3. Em **API Keys**, crie uma chave de envio.
4. Escolha um remetente nesse domínio, por exemplo `Escola <avisos@seu-dominio.com.br>`.
5. Use a chave como `RESEND_API_KEY` e esse remetente como `MAIL_FROM` na Vercel.

Para testar sem domínio próprio, o Resend oferece o remetente de teste `onboarding@resend.dev`, com envio limitado ao endereço da sua própria conta. Para enviar aos professores e gestores, use um domínio verificado. Seu endereço `.vercel.app` não fornece uma caixa postal ou um domínio de e-mail verificável para esse propósito.

## 3. Código privado da gestão

Como o login original é de demonstração e funciona no navegador, ele não autentica a gestão no servidor. As APIs novas exigem uma autorização adicional.

No terminal do seu PC com Node.js instalado, gere um código:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Guarde o resultado em um gerenciador de senhas e configure-o como `AI_ADMIN_SECRET` na Vercel. Não use as senhas demo. Não coloque esse código no JavaScript do site. Ele deve ter de 32 a 256 caracteres.

O código dá acesso às análises e ao envio para a lista de e-mails autorizados. A sessão dura 8 horas, usa cookie HttpOnly e SameSite=Strict, com Secure em HTTPS. Sair do sistema ou clicar em **Encerrar autorização** remove esse cookie do navegador. Trocar `AI_ADMIN_SECRET` invalida todas as sessões assinadas com o valor anterior. Esta autorização compartilhada da gestão não substitui contas individuais autenticadas no servidor.

## 4. Variáveis da Vercel

No projeto, abra **Settings → Environment Variables**. Adicione para **Production**:

| Nome | Valor que você fornece |
|---|---|
| `AI_PROVIDER` | `openai`, para selecionar explicitamente OpenAI |
| `OPENAI_API_KEY` | Chave da API OpenAI |
| `OPENAI_MODEL` | `gpt-4.1-mini` (opcional, já é o padrão) |
| `RESEND_API_KEY` | Chave de envio do Resend |
| `MAIL_FROM` | Remetente verificado, como `Escola <avisos@seu-dominio.com.br>` |
| `MAIL_ALLOWED_RECIPIENTS` | E-mails reais dos professores e gestores autorizados, separados por vírgula |
| `AI_ADMIN_SECRET` | Código privado aleatório gerado no passo 3 |

Depois de salvar, abra **Deployments**, selecione o deployment mais recente e use **Redeploy**. Variáveis novas só ficam disponíveis para novos deployments.

Mantenha **Application Preset: Other**, raiz `./`, Output Directory `.` e comandos de build/instalação vazios. O `vercel.json` registra a função Node.js em `/api/school-ai`, com duração máxima de 60 segundos. Não há pacotes externos para instalar.

## 5. Cadastros e uso

1. Abra o site publicado e entre como gestão.
2. Em **Professores**, edite os e-mails para os endereços reais dos envolvidos.
3. Em **Configurações → Usuários**, edite os e-mails dos usuários de perfil **Equipe gestora**.
4. Coloque esses mesmos endereços em `MAIL_ALLOWED_RECIPIENTS` na Vercel e faça Redeploy se a lista mudou.
5. Abra **Conflitos → Autorizar IA e e-mails** e informe somente o código privado da gestão. As chaves dos provedores ficam exclusivamente na Vercel.
6. Em um conflito, clique em **Analisar com IA**. A análise aparece progressivamente. As alternativas disponíveis continuam vindo do motor original e são filtradas para não introduzir conflitos na aula alterada.
7. Para mudar a grade, abra as alternativas e use **Revisar e aplicar**. Confirme a alteração; o sistema verifica novamente se a proposta ainda está livre.
8. Para avisar a equipe, clique em **Revisar aviso por e-mail**. Confira a prévia e os destinatários marcados e clique em **Confirmar envio**.

Se uma análise da IA já terminou para a mesma grade, o aviso inclui esse texto completo. Caso contrário, inclui o diagnóstico e as alternativas do motor de horários. O envio pode ser feito mesmo quando a OpenAI não está configurada, desde que o Resend esteja configurado.

O aviso só lista professores envolvidos e gestores cujos e-mails do cadastro também estejam na lista autorizada do servidor. O perfil professor não recebe controles de autorização ou envio. Não há disparos automáticos, agendamentos ou envios sem confirmação.

Se a grade mudar, a análise/prévia aberta é marcada como desatualizada; a aplicação e o envio são bloqueados até uma nova revisão. O botão **Atualizar análise** refaz o contexto. Análises concluídas de uma mesma grade são reaproveitadas em memória durante a página atual.

## 6. Verificar o envio real

- O resultado informa quantos avisos foram **aceitos pelo Resend** e quais falharam. Aceitação não garante entrega na caixa de entrada.
- Abra o painel **Emails** do Resend para conferir entrega, rejeições e mensagens devolvidas. Confira também spam.
- Cada pessoa recebe um e-mail separado, sem divulgar a lista de destinatários.
- Em falha parcial, use o botão para repetir somente os envios que falharam.
- A chave de idempotência do Resend evita repetir o mesmo conteúdo para o mesmo destinatário por 24 horas, conforme a garantia do provedor. Uma grade/análise alterada gera outra chave. Isso não é um histórico permanente de notificações.

## 7. Rodar no PC

Instale Node.js 22 ou superior. Na pasta do projeto:

1. Copie `.env.example` para `.env.local`.
2. Preencha as variáveis localmente. Esse arquivo é ignorado pelo Git.
3. Execute:

```bash
npm run dev
```

Abra http://localhost:3000. O Live Server continua funcionando para as telas, mas não executa a API da IA/e-mail. Não é necessário `npm install`, pois o projeto não tem dependências externas.

Para verificar as APIs com provedores simulados, sem enviar e-mail nem consumir IA:

```bash
npm test
```

## Limites desta versão

- A grade continua em localStorage, por navegador. Não existe banco compartilhado, sincronização entre computadores ou monitoramento quando o site está fechado. "Ao vivo" significa resposta progressiva da IA e invalidação da análise quando a grade desse navegador muda.
- As regras originais de detecção, os horários e os dados existentes são preservados. A IA não amplia a capacidade do motor de busca de alternativas; explica e compara o que o motor encontrou.
- Não envie dados de alunos ou informações sensíveis neste sistema de demonstração. As contas locais não protegem um sistema escolar em produção. Uso institucional com dados reais requer autenticação individual no servidor, banco de dados compartilhado e política de acesso.
- Não há auditoria permanente de envios no aplicativo. O Resend mantém os registros do provedor conforme seu plano.
- Para avisos automáticos e acompanhamento contínuo no futuro, é necessário um backend com dados compartilhados, fila de notificações e controle de destinatários. Esta versão exige confirmação, conforme solicitado.
