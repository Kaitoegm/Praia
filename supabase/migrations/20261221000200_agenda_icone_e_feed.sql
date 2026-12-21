-- Ícone compartilhado na agenda (visível para todos os usuários da viagem)
alter table public.atividades
  add column if not exists icone integer not null default 0 check (icone >= 0);

grant update (icone) on public.atividades to authenticated;

-- Exclusão definitiva de publicações no feed (autor ou administrador da viagem)
grant delete on public.feed_posts to authenticated;

create policy feed_apagar on public.feed_posts for delete to authenticated using (
  (autor = (select auth.uid()) and viagem_id = (select public.minha_viagem()))
  or viagem_id = (select public.minha_viagem(true))
);

-- Expansão dos emotes de reação (1..12) mantendo os códigos antigos (1..3)
create or replace function public.feed_escolher(p_post uuid, p_tipo text, p_valor integer)
returns void
language plpgsql security definer set search_path='' as $$
declare item public.feed_posts;
begin
  select * into item from public.feed_posts where id=p_post and viagem_id=public.minha_viagem() and not oculto;
  if not found then raise exception 'Publicação indisponível.'; end if;
  if p_tipo = 'voto' then
    if item.opcoes is null or now() >= item.criado_em + interval '24 hours' or p_valor not between 1 and cardinality(item.opcoes) then
      raise exception 'Votação indisponível.';
    end if;
  elsif p_tipo <> 'reacao' or p_valor not between 1 and 12 then
    raise exception 'Reação inválida.';
  end if;
  insert into public.feed_escolhas (post, autor, tipo, valor) values (p_post, auth.uid(), p_tipo, p_valor)
  on conflict (post, autor, tipo) do update set valor=excluded.valor;
end $$;
