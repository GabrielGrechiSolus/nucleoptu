# Plano de desenvolvimento: módulo Plantão no nucleoptu

Rascunho de 14/12/2026, para aprovação. Nada foi implementado.

## Por que

No plantão (uma semana 24h, 1 a 3 vezes por ano por analista) o analista aplica o SolusUpdate, acompanha atualização de API, script e módulo e atende o que quebra. Hoje o conhecimento está em manuais soltos (`base_compartilhada/ambientes/docker-cliente-solusupdate`), em conversas e na cabeça de quem já fez. Como cada pessoa faz plantão poucas vezes ao ano, ela esquece o procedimento entre um plantão e outro. O módulo deve dar ao plantonista: quem está de plantão, o que vai atualizar, o passo a passo com registro de quem fez o quê e quando, e o que o plantonista anterior deixou pendente.

## O que foi lido

- `solussaude/solusupdate` (Delphi): aplica scripts SQL na base Oracle (`UAplica.pas`), ignora uma lista fixa de erros ORA que considera inofensivos (ORA-00955, 01430, 02275, 04043, 00942, 01408, 01418, 01442, 01451, 01452, 02441, 02443, 02260, 02264, 02268, 02273, 02289, 02429, 04080, 04081, 00001), recompila o banco com tentativas, e já tem entidade de histórico de atualização (`statusAtualizacao` S/E, `Log_Resultado.txt`, `tempo_gasto.txt`, `confirmaUpdate.json`).
- `solussaude/api_solus_update` (Java 21, porta 21040): hoje só tem health check e o ordenador de scripts (`SqlScriptOrderer`: DDL de pacote, campos, menu, parâmetros, direitos, domínio, type, sequence, function, package, procedure, trigger, view). Os endpoints de negócio ainda não existem, então o nucleoptu não pode depender dela agora.
- Procedimento de imagens Docker (Unimed Salto, 21/10/2026): banco antes das imagens, tag mais nova que exista por imagem e que não passe da revision do banco, imagens fora do esquema de revision (`api_obrigacao_fiscal`, `api_integ_transparencia`, `japi_pagamentoprestador`), `docker service update` um serviço por vez com rollback, `.env_java` em UTF-8, nunca `service rm` nem `--prune`, testar `/v1/statusapi`, alinhar as tags nos `.yml` no fim.
- Chamado 567.735 (Limeira): scripts não executados na revision 40126; faltou prova de qual versão do script rodou.
- Não li o `Configuração do Solus Update 2020.docx` nem o Confluence.

## O que o nucleoptu já tem e será reaproveitado

Login e perfis, Firestore, observações por chamado com menção de pessoas, mural de avisos, chat, escritório com presença, integração Relatus e BM, previsão de revisão (`previsao.ts`), tela de relatórios.

## Módulos (em ordem de entrega)

### Fase 1: escala e agenda (MVP)

1. **Escala de plantão.** A escala continua no Relatus; o nucleoptu só lê, sem cadastro paralelo. A home e o escritório mostram o plantonista da semana e o próximo, com contador de semanas por pessoa no ano. A escala fica no Cronograma do Relatus (confirmado por Gabriel em 14/12/2026). O nucleoptu já consulta `/v1/cronograma` por colaborador; falta ler o da equipe toda e separar os compromissos de plantão pela descrição, o que precisa ser conferido com dados reais.
2. **Agenda de atualizações.** Cada item tem cliente, tipo (banco/SolusUpdate, imagens Docker, scripts), revision de origem e de destino, janela (início e fim), responsável, chamado vinculado e status (agendada, em andamento, concluída, revertida). Visão de semana e de lista, aviso de duas janelas no mesmo horário e de janela fora do plantão de quem foi designado. Coleção `plantao_atualizacoes`.

### Fase 2: execução com registro

3. **Checklist de atualização por tipo**, gerado a partir dos manuais, com cada passo marcado com autor e horário. Exemplo para imagens Docker: confirmar banco na revision; conferir quais imagens têm a tag nova; baixar imagens; foto do ambiente e cópia dos `.yml`; `.env_java` em UTF-8; atualizar um serviço por vez; testar `/v1/statusapi`; pedir teste real ao cliente; alinhar as tags; registrar. Isso fecha a lacuna dos dossiês anteriores ("quem executou e quando não é comprovável"). Os comandos aparecem prontos para copiar e o site nunca executa nada no servidor do cliente.
4. **Diário e passagem de plantão.** Notas por cliente e por atualização (o que analisei, o que falta, pendência para o próximo), reaproveitando o componente de observações. Ao fim da semana, resumo automático do que ficou aberto.

### Fase 3: conhecimento

5. **Ficha do ambiente do cliente:** servidor, pasta do compose, qual `.yml` é de qual stack, portas, imagens fora do esquema de revision, particularidades e contatos. Sem senha, token nem chave, nunca.
6. **Biblioteca de procedimentos:** os manuais em markdown versionados no próprio repositório e exibidos no site, com busca.
7. **Modelos de mensagem:** aviso de janela ao cliente e resposta pós-atualização.

### Fase 4: visão de revisions

8. **Painel de revisions:** revision por cliente contra a última publicada, clientes defasados, imagens que têm tag em cada revision. Usa a API de revisões que já consultamos por repositório.

### Fase 5: triagem de scripts

9. **Ocorrência de script não executado:** cliente, revision, script, erro Oracle, chamado. O site informa se o erro está na lista que o SolusUpdate ignora. Quando a `api_solus_update` ganhar os endpoints de histórico, ler `Log_Resultado` e `statusAtualizacao` direto dela.

## Dados e segurança

Coleções novas no Firestore com regras por perfil (qualquer analista lê; só quem está na escala ou o administrador edita escala; o registro de passo é imutável depois de gravado). As regras ficam no console do Firebase, então precisam ser publicadas junto com cada fase. Avisos de início e fim de janela usam o mural existente.

## Fora do escopo

Executar comando em servidor de cliente, guardar credencial, substituir o SolusUpdate, alterar o Relatus ou o BM além do que já se faz.

## Riscos

- Checklists dependem de os manuais estarem certos: o procedimento Docker foi validado em um cliente (Salto, Swarm); outros clientes podem usar Compose ou ter outra pasta, por isso a ficha do ambiente vem antes de o checklist ser tratado como único.
- A `api_solus_update` ainda não tem endpoints; a fase 5 pode ficar só manual.
