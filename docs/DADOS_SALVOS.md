# Consultas salvas entre telas

Para não repetir requisições, o que já foi lido é reaproveitado entre as telas. A regra fica em `app/chamados/dadosSalvos.ts`.

| Consulta | Onde é usada | Reaproveitada por | Guardada em |
|---|---|---|---|
| Chamados (`chamados`) | Contexto de chamados, Processos do BM, revisions, menções do chat | 5 minutos | memória |
| Registros do BM (`chamados_bm`) | Contexto de chamados, Processos do BM, menções do chat | 5 minutos | memória |
| Quadro do BM (`bm_quadro`) | Contexto de chamados, Processos do BM, menções do chat | 5 minutos | memória |
| Cartão no Businessmap (tela do processo) | Processos do BM | concluído ou documentado: até **Reler do BM**; aberto: 10 minutos | navegador |
| Permissão da tela de processos | Processos do BM | 10 minutos, só quando permitido | memória |
| Checks do GitHub | tela do processo | 5 minutos | memória |
| Revisions publicadas | início | 10 minutos, só sem falhas | memória |
| Web Relatus | detalhe do chamado e consulta em lote | aberto: 30 minutos; concluído: sem prazo (ver `RELATUS.md`) | navegador (localStorage e IndexedDB) |
| Perfil do GitHub (`git-perfil`) | aba Git do perfil e consulta de PRs | 15 minutos | memória |
| Avisos do mural (`mural-avisos`) | Mural de avisos | 10 minutos; marcar lido/não lido atualiza a lista sem reler | navegador |
| Tipo de aviso do usuário | Mural de avisos | 1 hora | navegador |

## Listas salvas no navegador

Chamados, registros e quadro do BM também ficam no banco local do navegador (IndexedDB, `app/chamados/cacheLocal.ts`). As leituras seguintes trazem **só o que mudou**, mesmo depois de `F5`:

| Lista | Como acha o que mudou |
|---|---|
| Chamados | `importadoEm` maior que o último lido |
| Registros do BM | `sincronizadoEm` maior que o último lido |
| Quadro do BM | lê o documento de controle; se houve sincronização nova, busca os cartões com `gravadoEm` posterior |

Uma vez por dia a lista é relida inteira, para retirar o que foi excluído. Sair do sistema apaga tudo. A fila do Relatus não oferece "mudou desde": a última leitura aparece na hora enquanto a nova é feita.

## Quando o que foi salvo é descartado

- Importar contextos ou gerar contextos pelo Git descarta os chamados.
- Sincronizar o BM descarta os registros e o quadro.
- Gravar ou mover um cartão descarta o cartão, os registros e o quadro.
- Trocar a chave do BM ou sair do sistema descarta tudo.
- **Atualizar dados** (listas) e **Reler do BM** (cartão) forçam uma nova leitura. F5 também relê o que está só em memória.

Alterações feitas por outra pessoa aparecem quando o prazo vence ou ao forçar a leitura. A sincronização automática, a geração pelo Git e a ação de mover cartão sempre leem o estado atual antes de gravar. A gravação no BM relê o cartão no servidor.

O Mural grava de novo no Firestore e relê os avisos ao criar, editar, excluir, ativar ou importar.

Telas em tempo real (`onSnapshot`) não usam esta regra.
