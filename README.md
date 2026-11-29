# Escola Inteligente

Central de salas, professores, turmas e horários com detecção de conflitos e visão da escola em tempo real.
Não precisa instalar nada: é HTML, CSS e JavaScript puro.

## Acesso

Sem Supabase configurado, o site abre um ambiente demonstrativo local com dados fictícios. A demonstração não protege dados e não deve conter informações reais. Com Supabase configurado, o login usa Supabase Auth e cada conta precisa de um perfil ativo criado pela gestão.

## O que o sistema faz (mapa do projeto)

- **Monitoramento de salas, turmas e professores**: Painel, Salas, Professores e Turmas mostram quem está em aula, quem está livre e a próxima aula, pelo relógio.
- **Programação e gerenciamento de horários**: Horários (grade semanal por turma, professor ou sala). Clique em um espaço vazio para criar uma aula, ou em uma aula para editar.
- **Identificação de conflitos**: professor em duas aulas, sala reservada duas vezes, turma com aulas sobrepostas, sala pequena para a turma e professor em dia em que não atende. Detecção a cada alteração, com sugestões de solução (trocar de sala ou mover de horário) e histórico.
- **Visão geral em tempo real**: Painel com números do momento, linha do tempo das salas e próximas aulas. Atualiza sozinho a cada minuto.
- **Métricas**: conflitos identificados, salas/professores/turmas acompanhados, tempo para identificar e para resolver conflitos, ocupação das salas e carga dos professores.
- **Segmentos e canais**: perfis de acesso (gestão, coordenação, professor) em painel web.
- **Dados compartilhados**: Supabase Auth e Postgres com Row Level Security; sincronização entre usuários e proteção contra gravação concorrente.
- **Chats especializados**: um chat restrito a contas autorizadas para dúvidas sobre o sistema e outro, na tela Conflitos, para explicar alertas e orientar a comparação de sugestões. Ambos usam a API xKiro no servidor e recebem apenas as mensagens digitadas, sem enviar automaticamente a grade ou os cadastros.

## Dicas de uso

- Clique no relógio no topo para **simular um horário** (por exemplo, 09:40 de uma terça) e ver o painel funcionando fora do horário de aula.
- Os dados de exemplo incluem 3 conflitos de propósito, para você ver a detecção. Resolva com as sugestões na tela Conflitos.
- Sem configuração do Supabase, os dados ficam no navegador. No modo conectado, as alterações são compartilhadas pelo banco. Exporte backups periódicos.
- A demonstração local usa contas fictícias e não é autenticação de produção.

## Estrutura

```
index.html
css/style.css
img/login-ilustracao.png   ilustração da tela de login
js/core.js    dados, conflitos, sugestões, métricas
js/ui.js      ícones, formatação, modais
js/views.js   telas
js/app.js     login, rotas, relógio, eventos
```

## Rodar no VS Code

1. Extraia este ZIP e abra a pasta `escola-inteligente` no VS Code.
2. Instale a extensão **Live Server**, de Ritwick Dey.
3. Clique com o botão direito em `index.html` e escolha **Open with Live Server**.
4. Na tela de entrada, escolha uma conta de demonstração. O botão entra diretamente no sistema.

Alternativa, com Python instalado: execute `python -m http.server 8080` no terminal desta pasta e abra `http://localhost:8080` no navegador. No Windows também pode usar `py -m http.server 8080`. Não precisa de npm, compilação ou banco de dados.

As fontes do Google são opcionais: se não houver internet, a interface usa fontes do sistema. Mantenha a mesma origem/porta para continuar acessando os dados salvos no navegador.

## O que mudou nesta edição

- Identidade visual em verde petróleo, superfícies suaves e hierarquia mais clara nas telas.
- Templates de login, painel e central de conflitos com orientações contextualizadas.
- Alternativas de resolução com comparação entre sala/dia/horário atuais e propostos. Abra **Comparar alteração** e use **Aplicar esta solução** quando decidir.
- Guia interativo de resolução; as alternativas continuam sendo geradas pelo motor original. Nenhuma regra de detecção ou geração de sugestões foi adicionada.
- Animações de entrada, transições de controles e abertura de diálogos. A preferência de movimento reduzido do sistema desativa as animações.
- Temas claro/escuro, ajustes para dispositivos móveis e link de acesso direto ao conteúdo pelo teclado.

`js/school-auth.js` conecta login Supabase, perfis, sincronização compartilhada e proteção contra sobrescrita. `supabase/schema.sql` cria as tabelas e políticas de acesso. Sem configurar o projeto e executar o SQL, o app permanece em modo de demonstração local.

## Assistente de IA e avisos por e-mail

### Chat de dúvidas

A navegação inclui **Tirar dúvidas**, atendido pelo xKiro. O chat exige uma conta autenticada e ativa no Supabase, envia ao provedor somente as mensagens digitadas e não inclui automaticamente cadastros ou horários. Configure `XKIRO_API_KEY` somente nas variáveis privadas da Vercel; a variável `API_KEY` existente também funciona se ela guardar a chave xKiro. O modelo gratuito `qwen/qwen3.8-omni-flash:free` é o padrão, configurável por `XKIRO_MODEL`. Não inclua dados pessoais de estudantes nas perguntas.

A central de conflitos agora oferece **Analisar com IA** e, para a gestão, **Revisar aviso por e-mail**. As análises são apresentadas progressivamente; a aplicação de alternativas e o envio dependem de confirmação. As novas APIs exigem autorização privada da gestão e limitam os avisos a destinatários configurados no servidor.

O assistente de conflitos legado mantém a configuração descrita nos guias `ATIVAR-GEMINI.md` e `ATIVAR-IA.md`. Veja **[CONFIGURAR-SUPABASE-XKIRO.md](CONFIGURAR-SUPABASE-XKIRO.md)** para criar o Supabase, selecionar modelo e configurar as variáveis da Vercel. A chave xKiro é usada exclusivamente na função de servidor.

Novos arquivos: `js/ai.js` (interface), `api/school-ai.js` e `server/school-ai.js` (API protegida), `vercel.json` (função), `scripts/dev.js` (servidor local) e `tests/ai.test.js` (testes sem serviços reais). O motor `js/core.js` permanece inalterado.
