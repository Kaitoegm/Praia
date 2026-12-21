grant delete on public.atividades to authenticated;
create policy exclusao on public.atividades for delete to authenticated using (viagem_id=public.minha_viagem(true));
