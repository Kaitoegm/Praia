create table public.feed_stories (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null references public.viagens on delete cascade,
  autor uuid not null,
  vaga smallint not null,
  arquivo text not null unique,
  legenda text not null check (char_length(legenda) <= 180),
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null default (now() + interval '24 hours')
);
create index feed_stories_ativos on public.feed_stories (viagem_id, expira_em);
create table public.feed_story_vistas (
  story uuid not null references public.feed_stories on delete cascade,
  viajante uuid not null,
  primary key (story, viajante)
);
alter table public.feed_stories enable row level security;
alter table public.feed_story_vistas enable row level security;
revoke all on public.feed_stories, public.feed_story_vistas from public,anon,authenticated;
grant select on public.feed_stories, public.feed_story_vistas to authenticated;
create policy stories_ver on public.feed_stories for select to authenticated using (
  viagem_id = (select public.minha_viagem()) and expira_em > now()
);
create policy stories_vistas_ver on public.feed_story_vistas for select to authenticated using (
  viajante = (select auth.uid()) or exists (
    select 1 from public.feed_stories s where s.id=story and s.autor=(select auth.uid())
  )
);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('stories-privados','stories-privados',false,10485760,array['image/jpeg','image/png','image/webp']);
create policy stories_enviar on storage.objects for insert to authenticated with check (
  bucket_id='stories-privados' and (storage.foldername(name))[1]=(select auth.uid())::text
  and (select public.minha_viagem()) is not null
);
create policy stories_foto_ver on storage.objects for select to authenticated using (
  bucket_id='stories-privados' and exists (select 1 from public.feed_stories s where s.arquivo=storage.objects.name)
);
create policy stories_descartar on storage.objects for delete to authenticated using (
  bucket_id='stories-privados' and (storage.foldername(name))[1]=(select auth.uid())::text
  and not exists (select 1 from public.feed_stories s where s.arquivo=storage.objects.name)
);
create function public.story_publicar(p_id uuid,p_legenda text) returns void
language plpgsql security definer set search_path='' as $$
declare pessoa public.participantes; caminho text;
begin
  select * into pessoa from public.participantes where usuario_id=auth.uid();
  if not found then raise exception 'Entre na viagem.'; end if;
  caminho := pessoa.usuario_id::text || '/' || p_id::text;
  if not exists (select 1 from storage.objects where bucket_id='stories-privados' and name=caminho)
  then raise exception 'Foto indisponível.'; end if;
  insert into public.feed_stories(id,viagem_id,autor,vaga,arquivo,legenda)
  values (p_id,pessoa.viagem_id,pessoa.usuario_id,pessoa.vaga,caminho,trim(coalesce(p_legenda,'')))
  on conflict (id) do nothing;
end $$;
create function public.story_marcar_visto(p_story uuid) returns void
language sql security definer set search_path='' as $$
  insert into public.feed_story_vistas
  select s.id,auth.uid() from public.feed_stories s
  where s.id=p_story and s.viagem_id=public.minha_viagem() and s.expira_em > now() and s.autor<>auth.uid()
  on conflict do nothing;
$$;
revoke execute on function public.story_publicar(uuid,text),public.story_marcar_visto(uuid) from public,anon,authenticated;
grant execute on function public.story_publicar(uuid,text),public.story_marcar_visto(uuid) to authenticated;
