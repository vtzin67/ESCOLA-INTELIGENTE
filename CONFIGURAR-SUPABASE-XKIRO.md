# Configurar Supabase e xKiro

Esta versão integra autenticação, banco compartilhado e chat. As chaves secretas ficam nas variáveis privadas da Vercel. O arquivo SQL configura RLS para que professores só leiam e coordenação/gestão possam editar.

## 1. Criar o banco

1. Crie um projeto Supabase em [supabase.com/dashboard](https://supabase.com/dashboard).
2. No SQL Editor do projeto, execute o arquivo `supabase/schema.sql`.
3. Em **Project Settings → API**, copie a **Project URL** e a chave **Publishable** (`sb_publishable_...`). A publishable key pode ficar disponível ao navegador: ela não substitui as políticas RLS.
4. Em **Authentication → Settings**, desative novos cadastros públicos. As contas serão criadas pela gestão no painel do Supabase.
5. Crie uma conta em **Authentication → Users** com e-mail e senha para a gestão. Confirme o e-mail conforme as opções do projeto.
6. Copie o UUID dessa conta e execute no SQL Editor, substituindo os valores:

```sql
insert into public.profiles (id, display_name, role)
values ('UUID-DA-CONTA', 'Gestão da Escola', 'gestor');
```

7. Adicione contas de coordenação e professores em Authentication. Registre cada UUID em `profiles` com o perfil correspondente. Para associar professor à ficha cadastrada, use `professor_id`, por exemplo `prof_1`.

O primeiro gestor grava a linha inicial do estado compartilhado ao entrar. Se você tiver um backup JSON da escola, importe-o depois de entrar como gestor em **Configurações → Dados compartilhados**.

## 2. Variáveis da Vercel

No projeto Vercel ligado ao domínio, abra **Settings → Environment Variables** e adicione em **Production** (e Preview se quiser testar):

| Nome | Valor |
| --- | --- |
| `SUPABASE_URL` | Project URL do Supabase |
| `SUPABASE_PUBLISHABLE_KEY` | Chave publishable do Supabase |
| `XKIRO_API_KEY` | Sua chave secreta do xKiro (a função também reconhece a variável legada `API_KEY`) |
| `XKIRO_MODEL` | `qwen/qwen3.8-omni-flash:free` (modelo gratuito que estava selecionado no painel xKiro; troque se preferir outro) |

Não use uma chave `sb_secret_...` no navegador. O projeto só necessita da URL e publishable key no cliente; RLS protege as tabelas.

O xKiro usa `https://api.xkiro.com/v1/chat/completions`. O painel tinha o modelo gratuito `qwen/qwen3.8-omni-flash:free` selecionado; confirme se continua disponível para API antes de trocar. O chat limita tamanho de mensagens e aplica uma barreira de frequência por usuário e instância. Como a Vercel pode iniciar várias instâncias, configure também um limite de gasto para a chave no próprio painel xKiro.

## 3. Publicar e conferir

Depois de configurar o projeto, publique este diretório como uma nova produção do projeto Vercel existente. Ao terminar, confirme que a implantação está **Ready** e mantém o domínio da escola. Entre com a conta criada no Supabase; a demonstração local deixa de aparecer quando a configuração está ativa.

Confira login e saída, acesso de professor somente leitura, edição por coordenação/gestão, sincronização em duas sessões e chat com uma conta cadastrada. A chave xKiro não deve aparecer no navegador, em commits ou em screenshots.

## Limites

- A sincronização usa uma revisão otimista para impedir que uma gravação atrasada sobrescreva silenciosamente uma versão mais nova; as telas consultam novas revisões a cada 15 segundos.
- O chat envia as mensagens digitadas ao xKiro. Não envia automaticamente cadastros, horários ou nomes da escola. Não digite dados pessoais de alunos.
- A integração exige que os usuários sejam criados no Supabase Auth e associados a um perfil por um administrador. A tela do sistema não cria contas de autenticação.
- Salve backups periódicos pelo sistema. O conteúdo do banco é separado do backup que existia no armazenamento local do navegador.
