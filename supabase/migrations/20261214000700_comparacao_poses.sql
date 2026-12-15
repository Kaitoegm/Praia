create table public.feed_comparacoes (
  enquete uuid primary key references public.feed_posts on delete cascade,
  viagem_id uuid not null references public.viagens on delete cascade,
  dia date not null,
  primeira uuid not null references public.missoes_diarias on delete cascade,
  segunda uuid not null references public.missoes_diarias on delete cascade,
  unique (viagem_id,dia)
);
alter table public.feed_comparacoes enable row level security;
revoke all on public.feed_comparacoes from public,anon,authenticated;
grant select on public.feed_comparacoes to authenticated;
create policy feed_comparacao_ver on public.feed_comparacoes for select to authenticated
using (exists (select 1 from public.feed_posts p where p.id=enquete));

create function public.feed_comparar_poses() returns trigger
language plpgsql security definer set search_path='' as $$
declare fotos uuid[];
declare nomes text[];
declare publicacao uuid;
begin
  -- Serialize both submissions before checking which photos are present.
  perform 1 from public.viagens where id=new.viagem_id for update;
  select array_agg(m.id order by m.vaga), array_agg(p.nome order by m.vaga) into fotos,nomes
  from public.missoes_diarias m join public.participantes p using (viagem_id,vaga)
  where m.viagem_id=new.viagem_id and m.dia=new.dia and m.desafio=108 and m.arquivo is not null;
  if cardinality(fotos) is distinct from 2 or exists (
    select 1 from public.feed_comparacoes where viagem_id=new.viagem_id and dia=new.dia
  ) then return new; end if;
  insert into public.feed_posts(viagem_id,autor,vaga,texto,opcoes)
  select new.viagem_id,p.usuario_id,new.vaga,'Qual versão da pose você prefere?',nomes
  from public.participantes p where p.viagem_id=new.viagem_id and p.vaga=new.vaga
  returning id into publicacao;
  insert into public.feed_comparacoes values(publicacao,new.viagem_id,new.dia,fotos[1],fotos[2]);
  return new;
end $$;
create trigger feed_comparar_poses after update of arquivo on public.missoes_diarias
for each row when(old.arquivo is null and new.arquivo is not null and new.desafio=108)
execute function public.feed_comparar_poses();

create function public.feed_impedir_voto_proprio() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.tipo='voto' and exists (
    select 1 from public.feed_comparacoes c join public.missoes_diarias m on m.id in (c.primeira,c.segunda)
    join public.participantes p using (viagem_id,vaga)
    where c.enquete=new.post and p.usuario_id=new.autor
  ) then raise exception 'Nesta comparação, só os outros viajantes podem votar.'; end if;
  return new;
end $$;
create trigger feed_impedir_voto_proprio before insert or update on public.feed_escolhas
for each row execute function public.feed_impedir_voto_proprio();
