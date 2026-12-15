create or replace function public.feed_impedir_voto_proprio() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.tipo='voto' and exists (
    select 1 from public.feed_comparacoes c join public.missoes_diarias m on m.id in (c.primeira,c.segunda)
    join public.participantes p on (p.viagem_id,p.vaga)=(m.viagem_id,m.vaga)
    where c.enquete=new.post and p.usuario_id=new.autor
  ) then raise exception 'Nesta comparação, só os outros viajantes podem votar.'; end if;
  return new;
end $$;

create function public.feed_avisos() returns table(id uuid,post uuid,nome text,tipo text,criado_em timestamptz)
language sql stable security invoker set search_path='' as $$
  select * from (
    select p.id,p.id as post,m.nome,'foto'::text,p.criado_em
    from public.feed_posts p join public.participantes m on (m.viagem_id,m.vaga)=(p.viagem_id,p.vaga)
    where p.autor<>auth.uid() and (p.foto is not null or p.missao is not null)
    union all
    select c.id,c.post,m.nome,'comentario'::text,c.criado_em
    from public.feed_comentarios c join public.feed_posts p on p.id=c.post
    join public.participantes m on (m.viagem_id,m.usuario_id)=(p.viagem_id,c.autor)
    where p.autor=auth.uid() and c.autor<>auth.uid()
  ) novidades order by criado_em desc limit 30;
$$;
revoke execute on function public.feed_avisos() from public,anon,authenticated;
grant execute on function public.feed_avisos() to authenticated;
