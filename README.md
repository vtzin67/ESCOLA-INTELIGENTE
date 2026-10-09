# Escola Inteligente

Central de salas, professores, turmas e horários com detecção de conflitos e visão da escola em tempo real.
Não precisa instalar nada: é HTML, CSS e JavaScript puro.

## Contas de demonstração

| Perfil | E-mail | Senha | Pode |
|---|---|---|---|
| Equipe gestora | gestor@escola.com | admin123 | Tudo, incluindo usuários e configurações |
| Coordenação pedagógica | coordenacao@escola.com | coord123 | Cadastrar e editar horários |
| Professor | professor@escola.com | prof123 | Consultar (com "Minhas aulas" no painel) |

## O que o sistema faz (mapa do projeto)

- **Monitoramento de salas, turmas e professores**: Painel, Salas, Professores e Turmas mostram quem está em aula, quem está livre e a próxima aula, pelo relógio.
- **Programação e gerenciamento de horários**: Horários (grade semanal por turma, professor ou sala). Clique em um espaço vazio para criar uma aula, ou em uma aula para editar.
- **Identificação de conflitos**: professor em duas aulas, sala reservada duas vezes, turma com aulas sobrepostas, sala pequena para a turma e professor em dia em que não atende. Detecção a cada alteração, com sugestões de solução (trocar de sala ou mover de horário) e histórico.
- **Visão geral em tempo real**: Painel com números do momento, linha do tempo das salas e próximas aulas. Atualiza sozinho a cada minuto.
- **Métricas**: conflitos identificados, salas/professores/turmas acompanhados, tempo para identificar e para resolver conflitos, ocupação das salas e carga dos professores.
- **Segmentos e canais**: perfis de acesso (gestão, coordenação, professor) em painel web.
- **Integração futura**: exportar e importar backup em JSON (Configurações).

## Dicas de uso

- Clique no relógio no topo para **simular um horário** (por exemplo, 09:40 de uma terça) e ver o painel funcionando fora do horário de aula.
- Os dados de exemplo incluem 3 conflitos de propósito, para você ver a detecção. Resolva com as sugestões na tela Conflitos.
- Os dados ficam salvos no navegador (localStorage). Use Exportar backup para guardar ou levar para outro computador.
- Senhas ficam salvas em texto no navegador: é um sistema de demonstração, sem servidor.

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

`js/core.js` (regras, dados, persistência e permissões) e `js/ui.js` foram preservados integralmente. Os handlers de aplicação de sugestões, login e edição também permanecem iguais. O novo arquivo `css/experience.css` concentra o acabamento visual; os templates estão em `js/app.js` e `js/views.js`.

O projeto continua sendo uma demonstração local, sem servidor de autenticação. Antes de usar dados reais, é necessário um projeto separado para backend, autenticação e segurança.

## Assistente de IA e avisos por e-mail

A central de conflitos agora oferece **Analisar com IA** e, para a gestão, **Revisar aviso por e-mail**. As análises são apresentadas progressivamente; a aplicação de alternativas e o envio dependem de confirmação. As novas APIs exigem autorização privada da gestão e limitam os avisos a destinatários configurados no servidor.

Para usar Gemini, consulte **[ATIVAR-GEMINI.md](ATIVAR-GEMINI.md)**. A camada gratuita depende das condições e cotas do Google. Para usar OpenAI, consulte **[ATIVAR-IA.md](ATIVAR-IA.md)** para configurar OpenAI, Resend e as variáveis da Vercel, verificar entregas e rodar a API no PC. Sem essas credenciais, a interface explica o requisito ausente e os fluxos originais continuam disponíveis. O sistema mantém os dados por navegador; a integração não acrescenta sincronização entre computadores.

Novos arquivos: `js/ai.js` (interface), `api/school-ai.js` e `server/school-ai.js` (API protegida), `vercel.json` (função), `scripts/dev.js` (servidor local) e `tests/ai.test.js` (testes sem serviços reais). O motor `js/core.js` permanece inalterado.
