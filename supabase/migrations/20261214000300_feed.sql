create table public.feed_posts (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null references public.viagens on delete cascade,
  autor uuid not null,
  vaga smallint not null,
  texto text not null default '' check (char_length(texto) <= 500),
  foto text,
  missao uuid unique references public.missoes_diarias on delete cascade,
  opcoes text[],
  criado_em timestamptz not null default now(),
  oculto boolean not null default false,
  check (num_nonnulls(foto, missao, opcoes) = 1)
);
create index feed_ordem on public.feed_posts (viagem_id, criado_em desc, id desc);
create table public.feed_comentarios (
  id uuid primary key default gen_random_uuid(),
  post uuid not null references public.feed_posts on delete cascade,
  autor uuid not null default auth.uid(),
  texto text not null check (char_length(trim(texto)) between 1 and 500),
  criado_em timestamptz not null default now()
);
create index feed_comentarios_post on public.feed_comentarios(post, criado_em);
create table public.feed_escolhas (
  post uuid not null references public.feed_posts on delete cascade,
  autor uuid not null default auth.uid(),
  tipo text not null check (tipo in ('voto','reacao')),
  valor integer not null,
  primary key (post, autor, tipo)
);
alter table public.feed_posts enable row level security;
alter table public.feed_comentarios enable row level security;
alter table public.feed_escolhas enable row level security;
revoke all on public.feed_posts, public.feed_comentarios, public.feed_escolhas from public, anon, authenticated;
grant select on public.feed_posts, public.feed_comentarios, public.feed_escolhas to authenticated;
grant update (oculto) on public.feed_posts to authenticated;
grant insert (post, texto), delete on public.feed_comentarios to authenticated;

create policy feed_ver on public.feed_posts for select to authenticated using (viagem_id = (select public.minha_viagem()) and not oculto);
create policy feed_moderar on public.feed_posts for update to authenticated using (viagem_id = (select public.minha_viagem(true))) with check (viagem_id = (select public.minha_viagem(true)));
create policy feed_comentario_ver on public.feed_comentarios for select to authenticated using (exists (select 1 from public.feed_posts p where p.id = post));
create policy feed_comentario_enviar on public.feed_comentarios for insert to authenticated with check (autor = (select auth.uid()) and exists (select 1 from public.feed_posts p where p.id = post));
create policy feed_comentario_apagar on public.feed_comentarios for delete to authenticated using (exists (select 1 from public.feed_posts p where p.id = post and (feed_comentarios.autor = (select auth.uid()) or p.viagem_id = (select public.minha_viagem(true)))));
create policy feed_escolha_ver on public.feed_escolhas for select to authenticated using (
  exists (select 1 from public.feed_posts p where p.id = post)
  and (tipo = 'reacao' or autor = (select auth.uid()))
);
create function public.feed_escolher(p_post uuid, p_tipo text, p_valor integer) returns void
language plpgsql security definer set search_path='' as $$
declare item public.feed_posts;
begin
  select * into item from public.feed_posts where id=p_post and viagem_id=public.minha_viagem() and not oculto;
  if not found then raise exception 'Publicação indisponível.'; end if;
  if p_tipo = 'voto' then
    if item.opcoes is null or now() >= item.criado_em + interval '24 hours' or p_valor not between 1 and cardinality(item.opcoes) then
      raise exception 'Votação indisponível.';
    end if;
  elsif p_tipo <> 'reacao' or p_valor not between 1 and 3 then
    raise exception 'Reação inválida.';
  end if;
  insert into public.feed_escolhas (post, autor, tipo, valor) values (p_post, auth.uid(), p_tipo, p_valor)
  on conflict (post, autor, tipo) do update set valor=excluded.valor;
end $$;
create function public.feed_resultado(p_post uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(valor, total), '{}'::jsonb)
  from (
    select e.valor, count(*) total from public.feed_escolhas e join public.feed_posts p on p.id=e.post
    where p.id=p_post and p.viagem_id=public.minha_viagem() and not p.oculto and e.tipo='voto'
      and (now() >= p.criado_em + interval '24 hours' or exists (
        select 1 from public.feed_escolhas meu where meu.post=p.id and meu.tipo='voto' and meu.autor=auth.uid()
      ))
    group by e.valor
  ) votos;
$$;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('feed-privado','feed-privado',false,15728640,array['image/jpeg','image/png','image/webp']);
create policy feed_arquivo_enviar on storage.objects for insert to authenticated with check (
  bucket_id='feed-privado' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.minha_viagem()) is not null
);
create policy feed_arquivo_ler on storage.objects for select to authenticated using (
  bucket_id='feed-privado' and exists (select 1 from public.feed_posts p where p.foto=storage.objects.name)
);
create policy feed_arquivo_descartar on storage.objects for delete to authenticated using (
  bucket_id='feed-privado' and (storage.foldername(name))[1]=(select auth.uid())::text
  and not exists (select 1 from public.feed_posts p where p.foto=storage.objects.name)
);
create function public.feed_publicar(p_id uuid, p_texto text, p_foto text, p_opcoes text[]) returns void
language plpgsql security definer set search_path='' as $$
declare pessoa public.participantes;
begin
  select * into pessoa from public.participantes where usuario_id=auth.uid();
  if not found then raise exception 'Entre na viagem.'; end if;
  if p_foto is not null and (split_part(p_foto,'/',1) <> pessoa.usuario_id::text or not exists (
    select 1 from storage.objects where bucket_id='feed-privado' and name=p_foto
  )) then raise exception 'Foto indisponível.'; end if;
  if p_opcoes is not null and (char_length(trim(coalesce(p_texto,'')))=0 or cardinality(p_opcoes) not between 2 and 4
    or exists (select 1 from unnest(p_opcoes) o where o is null or char_length(trim(o)) not between 1 and 100)
    or (select count(distinct lower(trim(o))) from unnest(p_opcoes) o) <> cardinality(p_opcoes))
  then raise exception 'Confira as opções da enquete.'; end if;
  insert into public.feed_posts(id,viagem_id,autor,vaga,texto,foto,opcoes)
  values (p_id,pessoa.viagem_id,pessoa.usuario_id,pessoa.vaga,trim(coalesce(p_texto,'')),p_foto,p_opcoes)
  on conflict (id) do nothing;
end $$;
create function public.feed_publicar_missao() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.feed_posts(viagem_id,autor,vaga,texto,missao)
  select new.viagem_id,p.usuario_id,new.vaga,c.titulo,new.id
  from public.participantes p, public.catalogo_missoes c
  where p.viagem_id=new.viagem_id and p.vaga=new.vaga and p.usuario_id is not null and c.id=new.desafio
  on conflict (missao) do nothing;
  return new;
end $$;
create trigger feed_missao_concluida after update of arquivo on public.missoes_diarias
for each row when (old.arquivo is null and new.arquivo is not null)
execute function public.feed_publicar_missao();
insert into public.feed_posts(viagem_id,autor,vaga,texto,missao,criado_em)
select m.viagem_id,p.usuario_id,m.vaga,c.titulo,m.id,coalesce(m.enviada_em,now())
from public.missoes_diarias m join public.participantes p using (viagem_id,vaga)
join public.catalogo_missoes c on c.id=m.desafio
where m.arquivo is not null and p.usuario_id is not null;
revoke execute on function public.feed_publicar(uuid,text,text,text[]),public.feed_escolher(uuid,text,integer),public.feed_resultado(uuid),public.feed_publicar_missao() from public, anon, authenticated;
grant execute on function public.feed_publicar(uuid,text,text,text[]), public.feed_escolher(uuid,text,integer), public.feed_resultado(uuid) to authenticated;
