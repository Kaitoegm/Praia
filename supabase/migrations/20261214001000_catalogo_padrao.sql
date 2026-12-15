create or replace function public.missao_do_dia() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  membro public.participantes;
  viagem public.viagens;
  hoje date;
  missao public.missoes_diarias;
  item public.catalogo_missoes;
begin
  select * into membro from public.participantes where usuario_id = auth.uid();
  if not found then return null; end if;
  select * into viagem from public.viagens where id = membro.viagem_id;
  hoje := (now() at time zone viagem.fuso)::date;
  if hoje not between viagem.inicio and viagem.fim or hoje < membro.inicio_missoes then return null; end if;

  select * into missao from public.missoes_diarias m
    where (m.viagem_id, m.vaga, m.dia) = (viagem.id, membro.vaga, hoje);
  if not found then
    insert into public.missoes_diarias(viagem_id, vaga, dia, desafio)
      select viagem.id, membro.vaga, hoje, c.id
      from public.catalogo_missoes c
      where c.id < 101
      order by (select count(*) from public.missoes_diarias a
        where (a.viagem_id, a.vaga, a.desafio) = (viagem.id, membro.vaga, c.id)), random()
      limit 1
      on conflict (viagem_id, vaga, dia) do nothing;
    select * into missao from public.missoes_diarias m
      where (m.viagem_id, m.vaga, m.dia) = (viagem.id, membro.vaga, hoje);
  end if;

  select * into item from public.catalogo_missoes where id = missao.desafio;
  return jsonb_build_object('id', missao.id, 'dia', hoje, 'titulo', item.titulo,
    'instrucao', item.instrucao, 'referencia', item.referencia,
    'concluida', missao.arquivo is not null, 'pontos', case when missao.arquivo is not null
      and missao.retirada_em is null then 5 else 0 end);
end $$;
