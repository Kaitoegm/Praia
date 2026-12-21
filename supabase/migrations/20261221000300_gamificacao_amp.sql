-- Detalhamento de pontos (missões vs. bônus de palpites)
create or replace function public.pontos_detalhados() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(vaga, jsonb_build_object('missoes', missoes, 'bonus', bonus)), '{}'::jsonb)
  from (
    select
      vaga,
      sum(case when origem = 'missao' then pontos else 0 end)::integer as missoes,
      sum(case when origem = 'bonus' then pontos else 0 end)::integer as bonus
    from (
      select vaga, 'missao' as origem, 5 as pontos
      from public.missoes_diarias
      where viagem_id = public.minha_viagem() and arquivo is not null and retirada_em is null
      union all
      select vaga, 'bonus' as origem, pontos::integer
      from public.feed_bonus
      where viagem_id = public.minha_viagem()
    ) creditos
    group by vaga
  ) resumo;
$$;

-- Palpites já premiados de uma publicação
create or replace function public.feed_bonus_do_post(p_post uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(b.comentario::text, b.pontos), '{}'::jsonb)
  from public.feed_bonus b
  join public.feed_comentarios c on c.id = b.comentario
  where c.post = p_post and b.viagem_id = public.minha_viagem();
$$;

-- Termômetro coletivo de memórias criadas pela família
create or replace function public.memorias_da_viagem() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'missoes_concluidas', (
      select count(*)::integer from public.missoes_diarias
      where viagem_id = public.minha_viagem() and arquivo is not null
    ),
    'participantes_ativos', (
      select count(distinct vaga)::integer from public.missoes_diarias
      where viagem_id = public.minha_viagem() and arquivo is not null
    ),
    'total_posts', (
      select count(*)::integer from public.feed_posts
      where viagem_id = public.minha_viagem() and not oculto
    )
  );
$$;

revoke execute on function
  public.pontos_detalhados(),
  public.feed_bonus_do_post(uuid),
  public.memorias_da_viagem()
from public, anon, authenticated;

grant execute on function
  public.pontos_detalhados(),
  public.feed_bonus_do_post(uuid),
  public.memorias_da_viagem()
to authenticated;
