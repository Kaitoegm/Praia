alter table public.participantes add column chegada_frase timestamp, add column inicio_missoes date;
alter table public.frases_diarias add column inscritos jsonb, add column vaga_sorteada smallint;

update public.participantes p
set chegada_frase = timestamp '2026-12-22 19:00', inicio_missoes = date '2026-12-23'
from public.viagens v
where v.id=p.viagem_id and v.inicio=date '2026-12-21' and v.fim=date '2026-12-27'
  and p.nome in ('Glaucia','Tina','Nina','Nanda');

insert into public.missoes_diarias (viagem_id, vaga, dia, desafio)
select p.viagem_id,p.vaga,cal.dia,cal.desafio
from (values
  ('Juan', date '2026-12-21', 1),
  ('Juan', date '2026-12-22', 2),
  ('Juan', date '2026-12-23', 3),
  ('Juan', date '2026-12-24', 4),
  ('Juan', date '2026-12-25', 5),
  ('Juan', date '2026-12-26', 6),
  ('Juan', date '2026-12-27', 7),
  ('Nina', date '2026-12-23', 4),
  ('Nina', date '2026-12-24', 5),
  ('Nina', date '2026-12-25', 6),
  ('Nina', date '2026-12-26', 7),
  ('Nina', date '2026-12-27', 1),
  ('Tina', date '2026-12-23', 5),
  ('Tina', date '2026-12-24', 6),
  ('Tina', date '2026-12-25', 7),
  ('Tina', date '2026-12-26', 1),
  ('Tina', date '2026-12-27', 2),
  ('Nanda', date '2026-12-23', 6),
  ('Nanda', date '2026-12-24', 7),
  ('Nanda', date '2026-12-25', 1),
  ('Nanda', date '2026-12-26', 2),
  ('Nanda', date '2026-12-27', 3),
  ('Glaucia', date '2026-12-23', 7),
  ('Glaucia', date '2026-12-24', 1),
  ('Glaucia', date '2026-12-25', 2),
  ('Glaucia', date '2026-12-26', 3),
  ('Glaucia', date '2026-12-27', 4),
  ('Jair', date '2026-12-21', 6),
  ('Jair', date '2026-12-22', 7),
  ('Jair', date '2026-12-23', 1),
  ('Jair', date '2026-12-24', 2),
  ('Jair', date '2026-12-25', 3),
  ('Jair', date '2026-12-26', 4),
  ('Jair', date '2026-12-27', 5),
  ('Dora', date '2026-12-21', 7),
  ('Dora', date '2026-12-22', 1),
  ('Dora', date '2026-12-23', 2),
  ('Dora', date '2026-12-24', 3),
  ('Dora', date '2026-12-25', 4),
  ('Dora', date '2026-12-26', 5),
  ('Dora', date '2026-12-27', 6),
  ('Ju', date '2026-12-21', 1),
  ('Ju', date '2026-12-22', 2),
  ('Ju', date '2026-12-23', 3),
  ('Ju', date '2026-12-24', 4),
  ('Ju', date '2026-12-25', 5),
  ('Ju', date '2026-12-26', 6),
  ('Ju', date '2026-12-27', 7),
  ('Sergio', date '2026-12-21', 2),
  ('Sergio', date '2026-12-22', 3),
  ('Sergio', date '2026-12-23', 4),
  ('Sergio', date '2026-12-24', 5),
  ('Sergio', date '2026-12-25', 6),
  ('Sergio', date '2026-12-26', 7),
  ('Sergio', date '2026-12-27', 1),
  ('Murilo', date '2026-12-21', 3),
  ('Murilo', date '2026-12-22', 4),
  ('Murilo', date '2026-12-23', 5),
  ('Murilo', date '2026-12-24', 6),
  ('Murilo', date '2026-12-25', 7),
  ('Murilo', date '2026-12-26', 1),
  ('Murilo', date '2026-12-27', 2),
  ('Paty', date '2026-12-21', 4),
  ('Paty', date '2026-12-22', 5),
  ('Paty', date '2026-12-23', 6),
  ('Paty', date '2026-12-24', 7),
  ('Paty', date '2026-12-25', 1),
  ('Paty', date '2026-12-26', 2),
  ('Paty', date '2026-12-27', 3),
  ('Márcio', date '2026-12-21', 5),
  ('Márcio', date '2026-12-22', 6),
  ('Márcio', date '2026-12-23', 7),
  ('Márcio', date '2026-12-24', 1),
  ('Márcio', date '2026-12-25', 2),
  ('Márcio', date '2026-12-26', 3),
  ('Márcio', date '2026-12-27', 4),
  ('William', date '2026-12-21', 6),
  ('William', date '2026-12-22', 7),
  ('William', date '2026-12-23', 1),
  ('William', date '2026-12-24', 2),
  ('William', date '2026-12-25', 3),
  ('William', date '2026-12-26', 4),
  ('William', date '2026-12-27', 5)
) as cal(nome,dia,desafio)
join public.participantes p using (nome)
join public.viagens v on v.id=p.viagem_id
where v.inicio=date '2026-12-21' and v.fim=date '2026-12-27'
on conflict (viagem_id,vaga,dia) do nothing;

create or replace function public.frase_do_dia() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  viagem public.viagens;
  hoje date;
  frase public.frases_diarias;
  rodada integer;
  escolhida public.participantes;
  inscritos jsonb;
begin
  select * into viagem from public.viagens where id = public.minha_viagem();
  if not found then return null; end if;
  hoje := (now() at time zone viagem.fuso)::date;
  if hoje not between viagem.inicio and viagem.fim then return null; end if;

  select * into frase from public.frases_diarias f where (f.viagem_id, f.dia) = (viagem.id, hoje);
  if not found then
    perform 1 from public.viagens v where v.id = viagem.id for update;
    select * into frase from public.frases_diarias f where (f.viagem_id, f.dia) = (viagem.id, hoje);
    if not found then
      select jsonb_agg(jsonb_build_object('vaga',p.vaga,'nome',p.nome) order by p.vaga) into inscritos
      from public.participantes p where p.viagem_id=viagem.id and p.usuario_id is not null
        and (p.chegada_frase is null or p.chegada_frase <= now() at time zone viagem.fuso);
      if inscritos is null then return null; end if;
      select coalesce(max(f.ciclo), 1) into rodada from public.frases_diarias f where f.viagem_id = viagem.id;
      select p.* into escolhida from public.participantes p
        where p.viagem_id = viagem.id and p.usuario_id is not null and (p.chegada_frase is null or p.chegada_frase <= now() at time zone viagem.fuso) and not exists (
          select 1 from public.frases_diarias f
          where (f.viagem_id, f.ciclo, f.autor) = (viagem.id, rodada, p.usuario_id))
        order by random() limit 1;
      if not found then
        rodada := rodada + 1;
        select p.* into escolhida from public.participantes p
          where p.viagem_id = viagem.id and p.usuario_id is not null and (p.chegada_frase is null or p.chegada_frase <= now() at time zone viagem.fuso) order by random() limit 1;
      end if;
      insert into public.frases_diarias(viagem_id, dia, autor, ciclo, nome, inscritos, vaga_sorteada)
        values (viagem.id, hoje, escolhida.usuario_id, rodada, escolhida.nome, inscritos, escolhida.vaga) returning * into frase;
    end if;
  end if;

  return jsonb_build_object('dia', hoje, 'texto', frase.texto,
    'autor', case when frase.texto is not null then frase.nome end,
     'sorteado', frase.nome, 'inscritos', frase.inscritos, 'vaga_sorteada', frase.vaga_sorteada,
    'minha_vez', frase.autor = auth.uid());
end $$;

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
