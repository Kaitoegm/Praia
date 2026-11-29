# Plano de implementação da central de notificações

**Objetivo** — Tornar fácil descobrir quais fotos chegaram, abrir a foto certa e entender se os avisos estão ativos no aparelho.

**Escopo proposto** — Interpretei “árvore de notificações” como o fluxo do sino, da lista, do aviso rápido e do Web Push. As fotos do álbum são o primeiro caso. A central pode ter uma estrutura extensível sem introduzir novos tipos de evento nesta etapa.

**Arquitetura** — Reaproveitar React, Supabase e a fila Web Push atuais. Separar o estado da lista da interação visual em `src/features/album`. Manter a leitura por perfil e aparelho no navegador nesta entrega.

## Diagnóstico e proposta

Hoje o sino abre uma caixa de até 295 px, a abertura avança o marcador de leitura, a lista tem até 50 registros e o feed consulta o banco a cada 2,2 segundos. A lista leva à posição da foto, o aviso rápido aponta para o item mais recente da lista no momento do toque, e o push abre o álbum genérico.

A proposta é um painel inferior no celular e um painel ancorado ao sino em telas largas. O painel mostra primeiro os avisos não lidos, depois o histórico, com autor, horário e ação para abrir a foto. O controle de avisos no aparelho fica no rodapé. O sino mostra um indicador quando há pelo menos um aviso não lido.

## Tarefa 1 — Corrigir o estado da lista

**Arquivos** — `src/features/album/Avisos.tsx`, novo `src/features/album/useAvisosAlbum.ts` e novo `tests/e2e/avisos.spec.ts`.

- [ ] Cobrir abertura do painel sem marcar avisos, leitura de um item, marcação em lote e chegada de um novo item depois da marcação.
- [ ] Consultar também `criado_em`. Deduplicar por ID e preservar a ordem decrescente. Usar o cursor crescente para buscar novidades em páginas até concluir a atualização. Preservar os itens já carregados se houver falha.
- [ ] Migrar o marcador de leitura atual como limite inferior e guardar separadamente os IDs lidos acima desse limite. Atualizar o limite somente com “Marcar tudo como lido”, até o último ID exibido. Usar a chave por perfil e preservar o estado ao recarregar.
- [ ] Buscar ao abrir e ao retornar à página. Testar um intervalo de 15 segundos enquanto a página está visível. Preservar o evento `album-atualizado` para alterações no álbum e verificar que a primeira leitura do histórico não dispara aviso rápido.
- [ ] Validar fotos removidas, lotes maiores que uma página, falha de rede com nova tentativa e isolamento entre perfis.

## Tarefa 2 — Reorganizar a interface e a navegação

**Arquivos** — `src/features/album/Avisos.tsx`, `src/features/album/album.css`, `src/app/ohana.css`, `src/features/acesso/ViagemPrivada.tsx` e `tests/e2e/avisos.spec.ts`.

- [ ] Implementar os estados de carregamento, vazio, erro e lista. Usar botões com pelo menos 44 px de área de toque, respeitar a área segura no celular e permitir rolagem interna.
- [ ] No painel modal de celular, conter o foco, fechar com Escape e devolver o foco ao sino. No painel ancorado, posicioná-lo no espaço disponível e fechar com Escape. Preservar `data-guia="avisos"` e conferir o guia do tucano.
- [ ] Passar ao sino uma ação de navegação do fluxo autenticado. Ao selecionar um aviso, marcar aquele ID como lido, fechar o painel e abrir `/album?familia=1&foto=<vaga>-<posicao>` pela navegação existente. Testar a mesma ação em qualquer aba e no próprio Álbum, sem remontar a sessão.
- [ ] Associar o aviso rápido ao ID e à rota definidos quando ele aparece. Um aviso único abre a foto correspondente. Um aviso de lote abre o Álbum da Família. Se a foto tiver sido removida antes do toque, manter o usuário no Álbum da Família.
- [ ] Validar a 320 e 390 px, com teclado, movimento reduzido e gesto de voltar. Confirmar que o guia ainda abre e fecha o painel.

## Tarefa 3 — Esclarecer os avisos no aparelho

**Arquivos** — `src/features/album/Avisos.tsx`, `public/avisos-sw.js`, `server/avisos.mjs`, `tests/integracao/push.test.ts` e migração Supabase para incluir vaga e posição no retorno da fila, se necessário.

- [ ] Mostrar estados distintos para indisponível, bloqueado, disponível para ativação, ativando, ativo e falha. Solicitar permissão somente ao tocar no botão. Manter a lista utilizável em todos os estados.
- [ ] Acrescentar a rota da foto ao payload sem remover os campos atuais. O service worker aceita somente rota local de álbum e usa o Álbum da Família quando a rota estiver ausente ou inválida. Testar payload antigo e novo.
- [ ] Verificar inscrição duplicada, falha temporária, aparelho expirado e troca de perfil. Confirmar que a fila existente ainda entrega e retenta. Validar em Android e, no iPhone, com o site adicionado à Tela de Início.

## Verificação e publicação

- [ ] Rodar `npm run build`, `npm run test:integracao` e `npm run test:e2e -- avisos.spec.ts envio.spec.ts` com o Supabase local ativo. Confirmar os casos no Chromium e a experiência Web Push em aparelhos físicos.
- [ ] Conferir as políticas Supabase e o acesso entre viagens. Se houver migração da fila, usar uma alteração compatível com o servidor anterior e aplicar no Supabase de destino antes do código que usa os campos novos.
- [ ] Enviar a implementação validada para a `main` e conferir o deploy na Vercel. Registrar a confirmação de produção separadamente se o ambiente impedir a consulta.

## Referências de trabalho

- [Superpowers — writing-plans](https://github.com/obra/superpowers/tree/main/skills/writing-plans)
- [Web Interface Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines)

## Registro da implementação

- O painel usa o diálogo nativo em modo modal no celular. Durante o guia, abre em modo não modal para permitir a conclusão do passeio. Ao concluir o guia, passa ao modo modal.
- O servidor busca vaga e posição em lote na tabela existente de avisos. Se essa consulta falhar, o push aponta para o Álbum da Família. Isso dispensa migração e mantém válidos os payloads antigos.
- Compilação, seis testes de integração e os testes de ponta a ponta da central, envio e perfil passaram no Chromium local. O teste do service worker cobre payload antigo, novo e destino externo. A validação do Web Push em Android e iPhone físicos continua pendente.
