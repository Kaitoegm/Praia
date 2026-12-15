create table public.feed_revelacoes (
  post uuid not null references public.feed_posts on delete cascade,
  autor uuid not null,
  primary key (post,autor)
);
alter table public.feed_revelacoes enable row level security;
revoke all on public.feed_revelacoes from public,anon,authenticated;
insert into public.feed_revelacoes
select post,autor from public.feed_comentarios where palpite
on conflict do nothing;

create or replace function public.feed_palpite(p_post uuid,p_texto text) returns void
language plpgsql security definer set search_path='' as $$
declare usuario uuid := auth.uid();
begin
  insert into public.feed_revelacoes(post,autor)
  select p.id,usuario from public.feed_posts p join public.missoes_diarias m on m.id=p.missao
  where p.id=p_post and p.viagem_id=public.minha_viagem() and not p.oculto and p.autor<>usuario and m.desafio in (101,116,117)
  on conflict do nothing;
  if found then
    insert into public.feed_comentarios(post,autor,texto,palpite) values (p_post,usuario,trim(p_texto),true);
  end if;
end $$;

create or replace function public.feed_detalhes_missao(p_post uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('instrucao',c.instrucao,'desafio',c.id,'complemento',case when acesso.ver then d.complemento end,
    'fotos',case when acesso.ver then d.fotos end,'revelado',acesso.ver)
  from public.feed_posts p join public.missoes_diarias m on m.id=p.missao
  join public.catalogo_missoes c on c.id=m.desafio
  left join public.missao_detalhes d on d.missao=m.id
  cross join lateral (select c.id not in (101,116,117) or p.autor=auth.uid() or exists (
    select 1 from public.feed_revelacoes a where a.post=p.id and a.autor=auth.uid()
  ) as ver) acesso
  where p.id=p_post and p.viagem_id=public.minha_viagem() and not p.oculto;
$$;
