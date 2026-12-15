with agenda(dia,vaga,desafio) as (values
  (date '2026-12-23', 2, 102),
  (date '2026-12-23', 8, 117),
  (date '2026-12-23', 4, 109),
  (date '2026-12-23', 6, 104),
  (date '2026-12-23', 7, 104),
  (date '2026-12-23', 12, 108),
  (date '2026-12-23', 11, 108),
  (date '2026-12-23', 9, 107),
  (date '2026-12-23', 10, 107),
  (date '2026-12-23', 13, 107),
  (date '2026-12-23', 3, 105),
  (date '2026-12-23', 1, 105),
  (date '2026-12-23', 5, 105),
  (date '2026-12-24', 9, 117),
  (date '2026-12-24', 13, 116),
  (date '2026-12-24', 1, 102),
  (date '2026-12-24', 6, 103),
  (date '2026-12-24', 10, 103),
  (date '2026-12-24', 12, 101),
  (date '2026-12-24', 3, 101),
  (date '2026-12-24', 7, 107),
  (date '2026-12-24', 2, 107),
  (date '2026-12-24', 5, 107),
  (date '2026-12-24', 8, 120),
  (date '2026-12-24', 11, 120),
  (date '2026-12-24', 4, 120),
  (date '2026-12-25', 5, 109),
  (date '2026-12-25', 3, 106),
  (date '2026-12-25', 4, 102),
  (date '2026-12-25', 12, 103),
  (date '2026-12-25', 2, 103),
  (date '2026-12-25', 8, 104),
  (date '2026-12-25', 11, 104),
  (date '2026-12-25', 10, 120),
  (date '2026-12-25', 7, 120),
  (date '2026-12-25', 1, 120),
  (date '2026-12-25', 13, 105),
  (date '2026-12-25', 9, 105),
  (date '2026-12-25', 6, 105),
  (date '2026-12-26', 6, 109),
  (date '2026-12-26', 4, 106),
  (date '2026-12-26', 11, 116),
  (date '2026-12-26', 8, 103),
  (date '2026-12-26', 7, 103),
  (date '2026-12-26', 10, 104),
  (date '2026-12-26', 13, 104),
  (date '2026-12-26', 12, 107),
  (date '2026-12-26', 1, 107),
  (date '2026-12-26', 3, 107),
  (date '2026-12-26', 5, 120),
  (date '2026-12-26', 9, 120),
  (date '2026-12-26', 2, 120),
  (date '2026-12-27', 9, 102),
  (date '2026-12-27', 1, 121),
  (date '2026-12-27', 2, 109),
  (date '2026-12-27', 5, 108),
  (date '2026-12-27', 10, 108),
  (date '2026-12-27', 8, 101),
  (date '2026-12-27', 6, 101),
  (date '2026-12-27', 3, 120),
  (date '2026-12-27', 12, 120),
  (date '2026-12-27', 13, 120),
  (date '2026-12-27', 4, 105),
  (date '2026-12-27', 11, 105),
  (date '2026-12-27', 7, 105)
)
update public.missoes_diarias m set desafio=a.desafio
from agenda a, public.viagens v
where m.viagem_id=v.id and v.inicio=date '2026-12-21' and v.fim=date '2026-12-27'
  and (m.dia,m.vaga)=(a.dia,a.vaga) and m.arquivo is null and m.dia >= (now() at time zone v.fuso)::date;

with iniciais as (
  select m.id, sorteada.id as desafio
  from public.missoes_diarias m join public.viagens v on v.id=m.viagem_id
  cross join lateral (
    select c.id from public.catalogo_missoes c
    where c.id in (102,106,109,116,117,121) and not exists (
      select 1 from public.missoes_diarias posterior
      where posterior.viagem_id=m.viagem_id and posterior.vaga=m.vaga and posterior.dia >= date '2026-12-23' and posterior.desafio=c.id
    )
    order by md5(v.id::text || ':' || m.vaga::text || ':' || c.id::text)
    offset (m.dia - date '2026-12-21') limit 1
  ) sorteada
  where v.inicio=date '2026-12-21' and v.fim=date '2026-12-27' and m.arquivo is null
    and m.dia between (now() at time zone v.fuso)::date and date '2026-12-22'
)
update public.missoes_diarias m set desafio=i.desafio from iniciais i where m.id=i.id;

create function public.missao_parceiros(p_missao uuid) returns setof text
language sql stable security definer set search_path='' as $$
  select p.nome from public.missoes_diarias m join public.missoes_diarias outra
    on (m.viagem_id,m.dia,m.desafio)=(outra.viagem_id,outra.dia,outra.desafio) and m.vaga<>outra.vaga
  join public.participantes p on (p.viagem_id,p.vaga)=(outra.viagem_id,outra.vaga)
  where m.id=p_missao and m.viagem_id=public.minha_viagem() and m.desafio in (101,103,104,105,107,108,120)
  order by p.vaga;
$$;
revoke execute on function public.missao_parceiros(uuid) from public,anon,authenticated;
grant execute on function public.missao_parceiros(uuid) to authenticated;
