insert into public.catalogo_missoes (id, titulo, instrucao) values
  (8, 'Duelo de perspectiva', 'Em dupla, cada pessoa tem três tentativas para criar uma ilusão de tamanho usando um objeto e o enquadramento. Comparem e enviem a melhor foto.'),
  (9, 'Espelho cronometrado', 'Em dupla, inventem uma pose assimétrica com dois objetos. Cada pessoa tem 60 segundos para montar a pose espelhada. Enviem uma foto do resultado sem montagem.');

update public.missoes_diarias m
set desafio = case m.dia when date '2026-12-21' then 8 else 9 end
from public.viagens v
where v.id = m.viagem_id and v.inicio = date '2026-12-21' and v.fim = date '2026-12-27'
  and m.dia between date '2026-12-21' and date '2026-12-22' and m.arquivo is null;

insert into public.atividades (id, viagem_id, titulo, inicio, local, observacao)
select md5(v.id::text || ':jogo:' || j.horario::text)::uuid, v.id, j.titulo,
  j.horario at time zone v.fuso, j.local, j.regras
from public.viagens v
cross join (values
  (timestamp '2026-12-23 16:00', 'Frescobol em duplas', 'Praia', 'Três tentativas por dupla. Vence quem fizer a maior sequência sem deixar a bola cair.'),
  (timestamp '2026-12-24 16:00', 'Vôlei de praia', 'Praia', 'Partidas até 7 pontos, com rodízio entre equipes.'),
  (timestamp '2026-12-25 16:00', 'Caça às cores', 'Praia', 'Em equipes, encontrem e fotografem algo vermelho, amarelo, verde, azul e branco em até 15 minutos. Vence quem completar primeiro.'),
  (timestamp '2026-12-26 16:00', 'Mímica da viagem', 'A combinar', 'Cada equipe tem 60 segundos por turno para adivinhar cenas, lugares ou atividades da viagem. Cada acerto vale um ponto na partida.'),
  (timestamp '2026-12-27 10:00', 'Quiz OHANA', 'A combinar', 'Perguntas sobre momentos da viagem. Vence a equipe com mais acertos. Em caso de empate, façam uma pergunta extra.')
) as j(horario, titulo, local, regras)
where v.inicio = date '2026-12-21' and v.fim = date '2026-12-27'
on conflict (id) do nothing;
