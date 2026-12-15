create table public.feed_bonus (
  comentario uuid primary key references public.feed_comentarios on delete cascade,
  viagem_id uuid not null references public.viagens on delete cascade,
  vaga smallint not null,
  pontos smallint not null check (pontos between 1 and 100)
);
alter table public.feed_bonus enable row level security;
revoke all on public.feed_bonus from public,anon,authenticated;

create function public.feed_premiar_palpite(p_comentario uuid,p_pontos smallint) returns void
language plpgsql security definer set search_path='' as $$
begin
  insert into public.feed_bonus(comentario,viagem_id,vaga,pontos)
  select c.id,p.viagem_id,m.vaga,p_pontos
  from public.feed_comentarios c join public.feed_posts p on p.id=c.post
  join public.participantes m on m.viagem_id=p.viagem_id and m.usuario_id=c.autor
  where c.id=p_comentario and c.palpite and not p.oculto and p.viagem_id=public.minha_viagem(true)
  on conflict (comentario) do nothing;
  if not found then raise exception 'Palpite já premiado ou indisponível.'; end if;
end $$;
revoke execute on function public.feed_premiar_palpite(uuid,smallint) from public,anon,authenticated;
grant execute on function public.feed_premiar_palpite(uuid,smallint) to authenticated;

create or replace function public.pontos_das_missoes() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(vaga,total),'{}')
  from (
    select vaga,sum(pontos) total from (
      select vaga,5 as pontos from public.missoes_diarias
      where viagem_id=public.minha_viagem() and arquivo is not null and retirada_em is null
      union all
      select vaga,pontos from public.feed_bonus where viagem_id=public.minha_viagem()
    ) creditos group by vaga
  ) totais;
$$;

create function public.missao_exigir_detalhes() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.desafio >= 101 and not exists (select 1 from public.missao_detalhes where missao=new.id)
  then raise exception 'Complete os detalhes da missão antes de enviar.'; end if;
  return new;
end $$;
create trigger missao_exigir_detalhes before update of arquivo on public.missoes_diarias
for each row when (old.arquivo is null and new.arquivo is not null)
execute function public.missao_exigir_detalhes();

-- Um palpite premiado mantém o crédito mesmo que o comentário seja apagado.
alter table public.feed_bonus drop constraint feed_bonus_comentario_fkey;
