# Web Relatus

A aba **Web Relatus**, no detalhe do chamado e do cartão sem PR (em Chamados), busca o atendimento pelo número em `https://relatus.solus.inf.br/api`.

## O que é mostrado

Dados do atendimento, descritivo, anexos do chamado, mensagens (com os anexos de cada uma, carregados ao clicar em **Ver anexos**) e documentos Google já criados. PRs e etapa do BusinessMap continuam vindo das outras telas. A consulta só lê dados.

Ações a partir da tela inicial (Pendentes para mim), pela rota `/api/relatus/acao`, que repete o que o Relatus web faz:

- Chamar cliente no Teams: lê `GET /v1/atendimentos/{guid}/contatos-cliente` e abre o chat do Teams com o e-mail do contato; nada é enviado sozinho.
- Abrir BM: link do cartão.
- Complementar: `POST /v1/atendimentos/{guid}/mensagens` com `tipo` E (mensagem ao cliente, exige classificação de `/v1/atendimentos/classificacoes-mensagem`, contato e opção de continuar o atendimento) ou L (laudo interno). O e-mail do contato é resolvido no servidor.
- Fechar chamado: `POST /v1/atendimentos/{guid}/fechar` com `observacao`. O Relatus reatribui o chamado a quem fecha e registra a mensagem de conclusão.

Complementar e fechar só usam a sessão pessoal do Relatus (Perfil > Relatus), nunca a conta do servidor, para a ação ficar no nome do analista.

O HTML do descritivo e das mensagens é exibido como texto simples. Os anexos passam pelo servidor (`/api/relatus/chamado/arquivo`) e são sempre entregues como download, com limite de 55 segundos por arquivo.

## Verificação da fila

Em **Chamados > Verificação da fila** (mesmos e-mails da aba Web Relatus). Lê a lista de operadores e filas do perfil de quem está conectado ao Relatus, consulta os chamados abertos de **todos eles** e a tela de Controle de SLA (até 100 horas, com o perfil informado pela própria tela). Somente leitura: não usa as ações de pausar ou estender SLA.

| Situação | Regra |
|---|---|
| Triagem | sem operador ou fila principal (`.PTU`): Sem triagem, Em triagem ou triado (com status) e Bug sem triagem (modalidade correção) |
| Pronto para corrigir | subfila de correção (`.PTU.CORRECAO`) |
| Outras filas | demais subfilas |
| Com analista | operador que é uma pessoa |

SLA: vencido, até 8 h, de 8 a 24 h e acima de 24 h; sem relógio, quem aguarda o cliente fica pausado e os demais "fora da tela SLA". Se o operador não tiver permissão na tela de SLA (HTTP 403), a fila aparece sem aviso e sem o filtro, o agrupamento, os indicadores e a bomba de SLA.

**Assuntos repetidos** são identificados pelo título (regras em `app/chamados/verificacao/classifica.ts`) quando há mais de um operador. Mostram também chamados já corrigidos no mesmo assunto, tirados dos contextos. Confirme abrindo os chamados.

A leitura fica salva no navegador por 10 minutos.

### Contadores e chamados bomba

Há um contador por grupo (clicar mostra só aquele grupo). As bombas são clicáveis e filtram a lista (`app/chamados/verificacao/bombas.ts`):

| Bomba | Regra |
|---|---|
| Fila cheia | mais de 130 chamados abertos |
| SLA estourado | sem tempo restante na tela de SLA |
| Aberto há muito tempo | acima de 30 dias (ajustável: 15, 30, 60 ou 90) |
| Fechado no BM, aberto no Relatus | todos os cartões do chamado concluídos ou documentados |
| Aberto no BM, fora do Relatus | cartão em andamento sem chamado na fila aberta; pode estar fechado ou em outro perfil |

As comparações usam o quadro do BM sincronizado e ignoram os reports.

## Relatórios

Grupo **Relatórios** no menu lateral (a antiga aba Análise de Chamados foi retirada). Somente leitura.

| Página | Para decidir | Origem |
|---|---|---|
| Visão geral (`/relatorios/geral`) | fluxo do período: pendentes, abertos, fechados, saldo, sem analista, SLA no prazo, frases de leitura e gráficos por cliente e modalidade | análise do período e fila com SLA |
| SLA e fechamento (`/relatorios/sla`) | % no prazo, vencidos, faixas, pausados, antigos (mais de 30 dias), vencidos por analista e os 15 mais atrasados | fila (`indicadores-menu/sla`) |
| Desempenho por pessoa (`/relatorios/pessoas`) | pendentes, abertos e fechados no período, saldo, TMA (dias entre abertura e fechamento dos chamados abertos no período e já fechados) e SLA no prazo e vencido por analista | análise do período e fila com SLA |
| Assuntos repetidos (`/relatorios/assuntos`) | mesmo assunto por pessoa e por cliente; 3 ou mais = atenção, 6 ou mais = investigar a causa | análise do período |

O período é escolhido só por **datas** (início e fim, até 400 dias; abre no mês atual, do dia 1 até hoje); o período anterior tem o mesmo tamanho. Cada leitura fica salva no navegador por 10 minutos (**Atualizar** força).

**Acesso:** o administrador define em **Gestão de usuários**, coluna *Relatórios*: *Sem acesso*, *Só o próprio desempenho* ou *Todos os relatórios* (administradores veem tudo). O nível fica no cadastro da conta (custom claim `relatorios`) e é conferido no servidor a cada consulta. No nível próprio, o servidor devolve só as linhas da pessoa, comparando o nome do Relatus com o do cadastro (primeiro e último nome). Além do nível, é preciso ter acesso ao Relatus.

Fechados no período vêm dos relatórios do Relatus (`/v1/relatorios-sustentacao/chamados-fechados` e `/padrinhos`). Sem permissão neles, os fechados passam a ser contados pelos chamados abertos no período que já saíram da fila, pelo último operador, e a tela avisa.

## Cronograma

A tela **Cronograma** (`/cronograma`, no menu) mostra a visão anual da agenda do Web Relatus, **somente leitura**: compromissos confirmados e reservados, férias, fases de projeto, feriados e marcadores. Clicar num dia mostra os detalhes.

- Cada pessoa vê **a própria agenda**: o servidor a identifica pelo e-mail do login na lista de colaboradores do Relatus. Só para o titular do operador, se o e-mail não for encontrado, vale o nome do operador. Sem correspondência única, nenhuma agenda é mostrada.
- O acesso tem lista própria, `NEXT_PUBLIC_CRONOGRAMA_USUARIOS` (padrão: só o titular). Liberar o cronograma **não** libera os chamados do Relatus. Sem sessão pessoal do Relatus, a consulta usa o operador configurado, então a pessoa liberada precisa estar visível para ele.
- O servidor usa apenas leituras e não devolve valores, cobrança nem dados de outros colaboradores.
- A consulta de cada ano fica salva no navegador: anos anteriores até **Atualizar**; o ano atual e os futuros por 30 minutos.

## Consulta salva

Para evitar requisições repetidas, o resultado fica salvo no navegador (até 30 chamados) e é apagado ao sair do sistema.

| Situação | Quando consulta de novo |
|---|---|
| Chamado com data de fechamento | só em **Atualizar** (use se ele for reaberto) |
| Chamado aberto | após 30 minutos ou em **Atualizar** |
| Consulta com alguma parte não devolvida | na próxima abertura |
| Anexos de uma mensagem já vistos | não consulta de novo |

Os arquivos baixados não são guardados. No servidor, o identificador interno do chamado é reaproveitado em memória.

## Como o token é obtido

Cada pessoa entra no Relatus em **Perfil > Relatus** com o próprio login e senha (e o código, se o Relatus pedir dois fatores). A rota `POST /api/relatus/login` só repassa ao Relatus: a senha não é gravada nem registrada. A sessão (token e token de renovação) fica só no navegador da pessoa, vai no cabeçalho `x-relatus-token` de cada consulta, é renovada sozinha quando vence e é apagada ao sair do sistema.

Sem sessão pessoal, só o titular consulta com o operador configurado; os demais recebem o aviso para entrar no Relatus. O Cronograma, que já filtra pelo e-mail da pessoa, continua aceitando o operador configurado.

Para o operador configurado, o servidor entra no Relatus (`POST /v1/login`), guarda o token em memória e gera outro quando ele vence ou é recusado. O token não vai para o navegador e não há token fixo para renovar. Depois de um login recusado, aquela instância do servidor espera 5 minutos antes de tentar de novo.

## Configuração na Vercel

Em **Settings > Environment Variables**, no ambiente **Production**:

| Variável | Valor |
|---|---|
| `RELATUS_LOGIN` | operador com que se entra em relatus.solus.inf.br |
| `RELATUS_SENHA` | senha desse operador, marcada como **Sensitive** |

O endereço é fixo no código; `RELATUS_API_BASE_URL` e `RELATUS_SERVICE_TOKEN` não são usadas e podem ser apagadas.

Depois, faça um **Redeploy**. Nunca use `NEXT_PUBLIC_` nessas variáveis. Ao trocar a senha no Solus, atualize `RELATUS_SENHA` e publique de novo, antes de consultar, para não acumular tentativas recusadas.

## Quem enxerga

Todos os usuários com e-mail `@solus.inf.br` (contas novas precisam confirmar o e-mail). Se `NEXT_PUBLIC_RELATUS_USUARIOS` for definida, **somente** os e-mails dela. Vale para a aba Web Relatus e para a Verificação da fila; o Cronograma tem lista própria. Cada pessoa consulta com o **próprio usuário do Relatus** e enxerga o que ele enxerga (ver [Como o token é obtido](#como-o-token-é-obtido)).
