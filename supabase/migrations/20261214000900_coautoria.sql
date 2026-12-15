create table public.feed_coautores (
  post uuid not null references public.feed_posts on delete cascade,
  missao uuid unique not null references public.missoes_diarias on delete cascade,
  vaga smallint not null,
  primary key(post,vaga)
);
alter table public.feed_coautores enable row level security;
revoke all on public.feed_coautores from public,anon,authenticated;
grant select on public.feed_coautores to authenticated;
create policy feed_coautores_ver on public.feed_coautores for select to authenticated
using (exists (select 1 from public.feed_posts p where p.id=post));

create function public.feed_confirmar_grupo(p_post uuid) returns void
language plpgsql security definer set search_path='' as $$
declare minha public.missoes_diarias;
declare original public.missoes_diarias;
declare pessoa public.participantes;
begin
  select * into pessoa from public.participantes where usuario_id=auth.uid();
  select m.* into original from public.feed_posts p join public.missoes_diarias m on m.id=p.missao
  join public.viagens v on v.id=p.viagem_id
  where p.id=p_post and p.viagem_id=pessoa.viagem_id and not p.oculto and m.retirada_em is null
    and m.desafio in (101,103,104,105,107,120) and m.dia=(now() at time zone v.fuso)::date;
  if not found then raise exception 'Missão em grupo indisponível.'; end if;
  select * into minha from public.missoes_diarias m
  where (m.viagem_id,m.vaga,m.dia,m.desafio)=(original.viagem_id,pessoa.vaga,original.dia,original.desafio) for update;
  if not found or minha.arquivo is not null then raise exception 'Missão já concluída ou indisponível.'; end if;
  insert into public.feed_coautores values (p_post,minha.id,minha.vaga);
  insert into public.missao_detalhes select minha.id,complemento,fotos from public.missao_detalhes where missao=original.id
    on conflict (missao) do update set complemento=excluded.complemento,fotos=excluded.fotos;
  update public.missoes_diarias set arquivo=original.arquivo,enviada_em=now() where id=minha.id;
end $$;
revoke execute on function public.feed_confirmar_grupo(uuid) from public,anon,authenticated;
grant execute on function public.feed_confirmar_grupo(uuid) to authenticated;

create or replace function public.feed_publicar_missao() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists (select 1 from public.feed_coautores where missao=new.id) then return new; end if;
  insert into public.feed_posts(viagem_id,autor,vaga,texto,missao)
  select new.viagem_id,p.usuario_id,new.vaga,c.titulo,new.id
  from public.participantes p, public.catalogo_missoes c
  where p.viagem_id=new.viagem_id and p.vaga=new.vaga and p.usuario_id is not null and c.id=new.desafio
  on conflict (missao) do nothing;
  return new;
end $$;

create function public.feed_pode_confirmar(p_post uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.feed_posts p join public.missoes_diarias m on m.id=p.missao
    join public.missoes_diarias minha on (minha.viagem_id,minha.dia,minha.desafio)=(m.viagem_id,m.dia,m.desafio)
    join public.participantes eu on (eu.viagem_id,eu.vaga)=(minha.viagem_id,minha.vaga)
    join public.viagens v on v.id=m.viagem_id
    where p.id=p_post and not p.oculto and eu.usuario_id=auth.uid() and minha.arquivo is null
      and m.desafio in (101,103,104,105,107,120) and m.retirada_em is null and m.dia=(now() at time zone v.fuso)::date
  );
$$;
revoke execute on function public.feed_pode_confirmar(uuid) from public,anon,authenticated;
grant execute on function public.feed_pode_confirmar(uuid) to authenticated;
