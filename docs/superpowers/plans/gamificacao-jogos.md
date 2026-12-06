# Plano de implementação da gamificação em Jogos

A aba Jogos reúne a missão do dia e as fotos enviadas pelos participantes. A frase do dia aparece no cabeçalho da viagem. Os pontos das missões entram no ranking existente.

## Decisões confirmadas

- A aba inferior **Jogos** abre no modo **Jogos**. Um controle compacto e centralizado no topo alterna entre **Jogos** e **Ranking**.
- Em cada dia da viagem, uma pessoa cadastrada é sorteada para escrever a frase do dia. O sorteio percorre todos os elegíveis antes de repetir alguém. A frase padrão continua até a publicação. A frase escolhida e o nome de quem escreveu aparecem no cabeçalho para todos os participantes.
- Cada participante recebe uma missão opcional por dia. Enviar a foto conclui a missão e credita **5 pontos** imediatamente, uma vez por dia. O organizador pode retirar esses pontos com a correção registrada no histórico.
- As fotos concluídas ficam visíveis para todos os participantes da mesma viagem no histórico de **Jogos**. A publicação no **Álbum da Família** é uma ação separada, escolhida pelo autor.
- O desenho da interface de Jogos, do histórico e da exibição das fotos será esquematizado com a skill `design-mobile-apps` na etapa de implementação.

## 1. Esquematizar Jogos para celular

- [ ] Usar `design-mobile-apps` para prototipar o seletor central, a missão aberta, a missão concluída e o histórico compartilhado, com a linguagem visual atual do Praia.
- [ ] Organizar Jogos na ordem seletor, missão do dia e fotos de missões. Para a pessoa sorteada, mostrar o campo da frase do dia na tela de Jogos.
- [ ] Mostrar nas fotos do histórico o autor, a missão e a data. Usar miniaturas com enquadramento consistente e abrir a imagem inteira no toque, sem esticá-la. Preservar a barra inferior, a área segura e a possibilidade de fechar a foto por teclado.
- [ ] Definir os estados de dia sem foto, envio, falha com nova tentativa e pontos retirados. Validar a aparência a 320, 390 e 430 px, com texto ampliado.

## 2. Frase do dia

- [ ] Usar a data no fuso da viagem, entre as datas configuradas em `viagens.inicio` e `viagens.fim`. Manter uma escolha persistida por viagem e data local, com sorteio transacional e sem repetir participantes do mesmo ciclo.
- [ ] Liberar edição e publicação apenas para a pessoa sorteada daquele dia. Mostrar a frase e seu autor no cabeçalho em qualquer aba, mantendo `Férias em família a beira-mar` antes da publicação, na virada do dia e fora do período.
- [ ] Atualizar a frase ao abrir ou retornar ao app e enquanto a página estiver visível. Testar dois aparelhos no mesmo dia, virada de data no fuso da viagem e entrada de participante depois do início.

## 3. Missão diária e fotos compartilhadas

- [ ] Definir um catálogo inicial de missões de foto e persistir uma missão por participante, viagem e data local. Exibir o mesmo desafio ao recarregar ou trocar de aparelho.
- [ ] Começar com desafios executáveis sem arte extra, como imitar uma pose de filme com outra pessoa, fotografar um detalhe curioso da praia ou montar uma foto engraçada com um objeto. Permitir uma imagem de referência opcional no catálogo para receber as artes futuras. Em missões de foto-surpresa, pedir o aval da pessoa fotografada antes de publicar.
- [ ] Reaproveitar a validação de arquivos e o processamento de imagens do projeto. Guardar originais processados e miniaturas num espaço privado de missões, com acesso restrito à viagem e links temporários. Compartilhar a foto em Jogos assim que for enviada com sucesso e dar a opção separada de publicá-la no álbum pelo fluxo do álbum.
- [ ] Confirmar o envio e o crédito em uma operação idempotente. Repetir uma requisição ou enviar de dois aparelhos no mesmo dia deve produzir uma única conclusão e um único crédito de 5 pontos.
- [ ] Testar falha no envio, repetição, carregamento das miniaturas, acesso por outro participante e bloqueio de acesso por outra viagem. Confirmar que o histórico de Jogos continua visível mesmo quando o organizador retira os pontos.

## 4. Ranking e retirada de pontos

- [ ] Preservar as rodadas atuais do ranking em `src/features/jogos/Ranking.tsx`. Somar os créditos válidos das missões ao placar e identificar sua origem no histórico.
- [ ] Expor ao organizador a ação **Retirar pontos** junto à conclusão, com confirmação. Registrar autor, horário e motivo da correção. Atualizar o ranking sem excluir a foto compartilhada. Impedir retirada duplicada e bloquear a ação para outros participantes no servidor.
- [ ] Validar a soma com rodadas existentes, a atualização após publicação e retirada, a concorrência e a proteção por viagem. Verificar a restauração da seleção do modo Ranking ao usar voltar e avançar no navegador.

## 5. Verificação e publicação

- [ ] Rodar a compilação, os testes de integração com Supabase e os fluxos de ponta a ponta da frase, do envio compartilhado, da troca de modo e da retirada de pontos.
- [ ] Conferir o protótipo e a implementação em celular, com texto ampliado e fotos verticais e horizontais.
- [ ] Aplicar eventuais migrações compatíveis com a versão em produção antes do deploy da interface. Depois do envio à `main`, confirmar a versão em produção e exercitar o fluxo com dados de teste.

## Registro da implementação

- A conta Sleek não estava conectada. O desenho foi aplicado diretamente ao Praia com referência à `design-mobile-apps` e revisado no Chromium.
- A galeria usa miniaturas 4:3 e abre o original processado com a proporção preservada. O botão **Usar foto no álbum** leva o autor ao fluxo existente de escolher uma moldura e confirmar a publicação.
- A compilação, sete testes de integração e os fluxos de ponta a ponta de gamificação, ranking e perfil passaram no ambiente local.
- O release depende da migração `supabase/migrations/20261206000100_gamificacao.sql` no Supabase de produção. O ambiente de desenvolvimento tem acesso apenas ao banco local.
