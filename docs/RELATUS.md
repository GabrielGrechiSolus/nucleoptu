# Web Relatus

A aba **Web Relatus**, no detalhe do chamado e do cartão sem PR (em Contexto de chamados), busca o atendimento pelo número em `https://relatus.solus.inf.br/api`.

## O que é mostrado

Dados do atendimento, descritivo, anexos do chamado, mensagens (com os anexos de cada uma, carregados ao clicar em **Ver anexos**) e documentos Google já criados. PRs e etapa do BusinessMap continuam vindo das outras telas. A consulta só lê dados.

O HTML do descritivo e das mensagens é exibido como texto simples. Os anexos passam pelo servidor (`/api/relatus/chamado/arquivo`) e são sempre entregues como download, com limite de 55 segundos por arquivo.

## Verificação da fila

Em **Contexto de chamados > Verificação da fila** (mesmos e-mails da aba Web Relatus). Lê a lista de operadores e filas do perfil de quem está conectado ao Relatus, consulta os chamados abertos de **todos eles** e a tela de Controle de SLA (até 100 horas, com o perfil informado pela própria tela). Somente leitura: não usa as ações de pausar ou estender SLA.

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

## Análise

Em **Contexto de chamados > Análise** (mesmos e-mails da Verificação da fila), somente leitura. Abre no período **mensal**; há também bimestral, trimestral e semestral. O período começa no primeiro dia do mês (contando o atual) e vai até hoje; o anterior tem o mesmo número de meses fechados.

| Indicador | Origem |
|---|---|
| Pendentes e sem analista | todos os chamados abertos do perfil; sem analista = operador vazio ou fila (`.PTU`, `.PTU.CORRECAO` etc.) |
| Abertos no período | listagem com `dataAberturaInicio`/`dataAberturaFim`, abertos ou já fechados |
| Fechados no período | relatório **Chamados fechados** do Relatus (`/v1/relatorios-sustentacao/chamados-fechados`) |
| Fechados por analista | relatório **Acompanhamento padrinhos** (`/v1/relatorios-sustentacao/padrinhos`) |
| Por cliente e por modalidade | pendentes e abertos no período |
| Comparação | abertos e fechados do período anterior |

Se o operador não tiver acesso aos relatórios, os fechados passam a ser contados pelos chamados abertos no período que já saíram da fila aberta, pelo último operador, e a tela avisa. A leitura de cada período fica salva no navegador por 10 minutos.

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
