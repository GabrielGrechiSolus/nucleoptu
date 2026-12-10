# Funcionamento

## Acesso

1. **Login** (`/login`) com e-mail e senha pelo Firebase. **Cadastrar Agora** (`/register`) aceita e-mails `@solus.inf.br`.
2. Contas novas precisam confirmar o e-mail (a tela oferece "Já confirmei", "Reenviar e-mail" e "Sair").
3. Sem sessão, as telas protegidas levam ao login.

### Perfis

O tipo de perfil é o campo **Tipo de Aviso Padrão** do Perfil: Todos, Análise, Desenvolvimento, Liderança ou Sustentação.

| Perfil ou permissão | Efeito |
|---|---|
| Desenvolvimento e Análise | acessam **Processos do BM** |
| Sustentação | sem Git: não vê PRs, branches nem links do GitHub; sem Processos |
| Administrador | **Gestão de usuários** e importação de conexões sem a trava de dados sensíveis |
| Lista do Web Relatus | vê a aba Web Relatus |
| Lista do Cronograma | vê a própria agenda |

O tipo de perfil é editado pelo próprio usuário; não use como barreira de segurança. Detalhes em [GIT_PERFIL.md](GIT_PERFIL.md).

## Menu e telas

### Início (`/home`)
- Menus favoritos de cada pessoa.
- **Dashboard** de revisions publicadas, cruzadas com os chamados.
- **Unimed - Rede Credenciada:** quadro de homologação das Unimeds. A lista inicial está no código e **as alterações nesse quadro não são gravadas**: recarregar a página volta à lista inicial.

### Mural (`/notice-board`)
Avisos (título, descrição, link, tipo, importância e público) junto com notificações de BM e PR. Permite filtrar, marcar como lido ou não lido, ver quem leu, editar, inativar, reativar e excluir. Cada aviso tem página própria em `/notice-board/<id>`.

### Chat da equipe (`/chat`)
Conversa geral, conversas diretas e salas de reunião, status, elogios e referências a contextos, PRs, cartões do BM, avisos, links e conexões. Há um **assistente** (Gemini) para dúvidas gerais. Ele recebe só o texto da conversa (até 12 mensagens) e não consulta dados do sistema. Não digite nele dados sensíveis, pois o texto é enviado ao Google.

### Escritório virtual (`/escritorio`)
- **Lousa da equipe:** metas da semana, salgadinhos pendentes (com **Marcar pago**) e observações da semana, do mês ou do ano. Cada período mostra só o que foi escrito nele. Os salgadinhos antigos de férias, experiência e meta mensal batida continuam aparecendo até serem pagos.
- **Quadros:** Copa (quem está lá e há quanto tempo: 15 min por pessoa, com 5 min de margem; acima de 20 min fica registrado em `office_copa_registros`), Chamados agora (o chamado consultado no Relatus e os chamados em atendimento na fila, com "Em standby" para quem está na copa) e Reuniões em andamento.
- **Copa automática:** ir para a copa abre o registro de tempo e deixa o chamado em standby no escritório; abrir um chamado no Web Relatus traz a pessoa de volta e fecha o registro. O status do chamado no próprio Relatus não é alterado.
- **Lugares:** planta em perspectiva, feita só com CSS e as cores do site, com mesas, cadeiras e monitores. Em **Configurar escritório** dá para pôr ou tirar cadeiras de cada lado, adicionar e remover mesas, **eliminar** quem saiu da equipe (some dos lugares, da copa e dos convites; dá para restaurar) e programar reuniões.
- **Chamado em tempo real:** ao consultar um chamado na aba Web Relatus, ele aparece num balão sobre o lugar da pessoa, com link para o Relatus.
- **Salas de reunião:** abrem sozinhas nos dias da semana ou datas avulsas e no horário configurados. Também dá para chamar todos para uma reunião na hora.
- **Copa:** botão Ir para a copa / Voltar à mesa e convites para café.
- Configuração em `office_layout/planta` (`mesas`, `removidos`, `reunioes`) e registros da lousa em `office_celebrations` (`tipo` `meta-semana`, `salgadinho` ou `observacao`). Confira se as regras do Firestore aceitam esses campos.

### Tela inicial (`/home`)
Mostra no topo os avisos do Mural de importância alta ainda não lidos, as reuniões programadas em andamento e os convites para café sem resposta. Logo abaixo, o chamado que você está consultando no Relatus e os seus chamados pendentes na fila do Relatus, ordenáveis por tempo de SLA, prioridade ou dias aberto (para quem tem acesso ao Relatus). Cada chamado mostra a coluna no BM (e se está bloqueado), se tem PR, o último comentário do cartão e um ou mais planos de ação sugeridos: encerrar (cliente confirmou), responder o cliente, cobrar retorno, ajustar o review, completar evidência e plano de testes, fazer o merge, testar, abrir o PR, aplicar na base do cliente, tratar junto com o chamado relacionado, iniciar a análise ou priorizar por SLA vencido. As regras ficam em `app/home/planoAcao.ts`, montadas a partir de um estudo dos cartões do Núcleo PTU no BM.

### Cronograma (`/cronograma`)
Visão anual da própria agenda do Web Relatus, somente leitura, para os e-mails liberados. Ver [RELATUS.md](RELATUS.md#cronograma).

### Chamados (`/chamados`)
Histórico de cada chamado: situação, revision ou previsão, regra de negócio, PRs, evidências, plano de testes e documentos.

Os chamados entram pelo Git, nas Consultas manuais e na atualização automática (modelo do `REGRA.md` em [MODELO_REGRA.md](MODELO_REGRA.md)).

**Abas:** Todos, **Em correção** e **Corrigidos** (somente com PR) e **Regras e orientações**, que reúne **tudo o que ainda não tem PR**: contextos sem PR e os cartões do quadro do BM sem contexto, **na mesma lista e com a mesma busca e os mesmos filtros** (também aparecem em Todos). O filtro **Situação** usa os mesmos nomes da coluna: Em correção, Corrigido, Encerrado, Sem PR, Concluído no BM e Sem situação. Os cartões mostram etiquetas de atenção (report, bloqueio, prazo, prioridade, tempo parado e falta de responsável); cartão sem número de chamado só aparece quando buscado. No detalhe há a aba Web Relatus para usuários liberados; quando o chamado é complementar, ela avisa e traz os PRs, a revision, a evidência, o plano de testes e os documentos do chamado anterior, marcados como do chamado anterior. **Quando o chamado ganha um PR** (contexto gerado ou atualizado), sai dessa aba e vai para Em correção ou Corrigidos. O endereço antigo `/chamados-bm` redireciona para ela.

**Relatórios:** grupo próprio no menu lateral, com visão geral, SLA, desempenho por pessoa e assuntos repetidos. Ver [RELATUS.md](RELATUS.md#relatórios).

**Verificação da fila:** visão ao vivo dos chamados abertos no Relatus, com indicadores, filtros e agrupamento, para usuários liberados. Ver [RELATUS.md](RELATUS.md#verificação-da-fila).

A busca é profunda e há busca ao vivo no GitHub e no BM. Ver [BUSCA.md](BUSCA.md).

No detalhe há as abas **Resumo**, **Regra de negócio**, **Businessmap**, **Web Relatus** (usuários liberados) e **Documentos**. A aba Resumo também permite **Vincular chamado** e pedir aplicação.

### Fila de aplicação (`/fila`)
Pedidos para aplicar uma correção no cliente antes da revision. Status: Aberto, Aplicando, Aplicado, Concluído e Cancelado, com histórico. Ver [FILA_APLICACAO.md](FILA_APLICACAO.md).

### Processos do BM (`/processos`)
Ajuda a preencher texto de conclusão e links, marcar critérios de saída, comentar e mover cartões, em lista ou kanban. O kanban mostra **todas as colunas do quadro**, agrupadas por fase, e cada cartão traz tipo, prioridade, prazo, dias na coluna, responsável e a lista de todas as colunas para onde pode ir (também dá para arrastar). **Toda gravação no BM pede confirmação**, com simulação do que será enviado, e usa a chave pessoal de quem está logado.

### Conexões de clientes (`/client-connections`)
AnyDesk, TeamViewer, Terminal Service, VPN e contatos do Teams. Senhas são criptografadas e cada consulta é auditada. Ver [CONEXOES_CLIENTES.md](CONEXOES_CLIENTES.md).

### Links úteis (`/links`)
Links por público, com favoritos e curtidas.

### Perfil (`/profile`)
- **Informações do Perfil:** nome, bio, foto, cores, habilidades, dias de home office e tipo de perfil.
- **Git:** vínculo do GitHub e lista de PRs.
- **Businessmap:** chave pessoal.

### Usuários (`/users`)
Pessoas e habilidades, com reconhecimento de skills.

### Gestão de usuários (`/admin/usuarios`)
Somente administradores: criar, trocar senha, inativar, reativar e conceder administração. Ver [ADMIN_USUARIOS.md](ADMIN_USUARIOS.md).

### Outras rotas
`/` é a página de apresentação; `/celebracoes` redireciona para o Escritório; `/analist` é uma tela antiga de avisos (coleção `avisos`), fora do menu; `/components` não exibe nada.

## Web Relatus

Na aba **Web Relatus** do chamado: resumo com status, situação e prioridade, dados do atendimento, prazos e horas, descritivo, anexos para download, documentos Google e mensagens com seus anexos. O servidor entra no Relatus, gera e renova o token sozinho. A consulta é **somente leitura**. Ver [RELATUS.md](RELATUS.md).

## Rotinas automáticas

### Atualização automática de hora em hora
Com o sistema aberto e a aba visível, as integrações são atualizadas sozinhas **a cada 1 hora**, na ordem BM, Relatus, PRs e Revision, para todos os chamados (no Relatus, só os que não estão encerrados). Roda ao entrar se a última atualização bem-sucedida passou de 1 hora; depois de uma falha, tenta de novo após 5 minutos; uma trava de 20 minutos evita duas abas atualizando ao mesmo tempo. Só entram as fontes que a pessoa pode usar: chave do BM no perfil, acesso ao Relatus e usuário do Git (exceto Sustentação). O andamento aparece no canto inferior direito. Vale a mesma regra das consultas manuais: só o que está desatualizado é lido de novo.

### Consultas manuais
Além da atualização automática, em Chamados > **Consultas**, cada fonte tem o seu botão, na ordem: **1. Businessmap**, **2. Relatus**, **3. PRs** e **4. Revision**. Há também **Consultar tudo, em ordem** e **Parar**.

O escopo vale para todas as fontes: **Um chamado**, **Todos** ou **Período** (datas inicial e final, pela data de atualização do contexto).

| Fonte | O que não é lido de novo |
|---|---|
| Businessmap | cartão que não mudou; chamado concluído e documentado |
| Relatus | chamado salvo há menos de 30 minutos; chamado já concluído no Relatus (salvo no navegador, sem prazo) |
| PRs | perfil do GitHub salvo por 15 minutos; só grava o contexto que mudou |
| Revision | chamado que já tem revision e cujos PRs mesclados já eram conhecidos |

**Ignorar o que está salvo** força a leitura de tudo no escopo escolhido. O Relatus precisa de acesso liberado; o BM, da chave no perfil; os PRs, do usuário do Git no perfil.

### Previsão de revision
Correção sem revision recebe como previsão a revision seguinte à última publicada nos repositórios de `REVISAO_REPOS`.

### Notificações
PRs mergeados e mudanças nos cartões do BM aparecem no sino. Ver [NOTIFICACOES_PRS.md](NOTIFICACOES_PRS.md).

### Presença
O status e a última atividade são gravados a cada 2 minutos enquanto o sistema está aberto. A pessoa aparece como presente por até 5 minutos depois do último sinal (`app/presenca.ts`).

### Consultas salvas
Para evitar requisições repetidas, listas e consultas são reaproveitadas por alguns minutos; itens concluídos, até pedir atualização. Use **Atualizar dados**, **Reler do BM** ou **Atualizar** (Relatus). Ver [DADOS_SALVOS.md](DADOS_SALVOS.md).

## Tema
Claro ou escuro pelo botão do topo, guardado no navegador. O perfil permite escolher cores.
