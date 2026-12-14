create table public.frases_diarias (
  viagem_id uuid not null references public.viagens on delete cascade,
  dia date not null,
  autor uuid not null,
  ciclo integer not null check (ciclo > 0),
  nome text not null,
  texto text check (char_length(texto) between 1 and 100),
  primary key (viagem_id, dia),
  unique (viagem_id, ciclo, autor)
);

create table public.catalogo_missoes (
  id smallint primary key,
  titulo text not null,
  instrucao text not null,
  referencia text
);
insert into public.catalogo_missoes (id,titulo,instrucao) values
  (1,'Cena de cinema','Convide alguém para recriar com você uma pose de filme em uma foto.'),
  (2,'Tesouro da praia','Fotografe um detalhe curioso da praia que quase passa despercebido.'),
  (3,'Pose improvável','Monte uma foto engraçada usando um objeto que você encontrou na viagem.'),
  (4,'Dupla espelhada','Chame alguém para fazer poses espelhadas com você em uma foto.'),
  (5,'Cartão-postal','Fotografe um cantinho da viagem como se fosse a capa de um cartão-postal.'),
  (6,'Retrato surpresa','Capture um momento espontâneo de alguém da viagem e peça o aval da pessoa antes de enviar.'),
  (7,'Três da mesma cor','Enquadre três detalhes da mesma cor em uma única foto.');

create table public.missoes_diarias (
  id uuid primary key default gen_random_uuid(),
  viagem_id uuid not null,
  vaga smallint not null,
  dia date not null,
  desafio smallint not null references public.catalogo_missoes,
  arquivo uuid unique,
  enviada_em timestamptz,
  retirada_em timestamptz,
  retirada_por uuid,
  motivo text check (char_length(motivo) between 1 and 160),
  unique (viagem_id, vaga, dia),
  foreign key (viagem_id, vaga) references public.participantes on delete cascade,
  check ((arquivo is null) = (enviada_em is null)),
  check ((retirada_em is null and retirada_por is null and motivo is null)
    or (retirada_em is not null and retirada_por is not null and motivo is not null and arquivo is not null))
);

create index missoes_diarias_galeria on public.missoes_diarias(viagem_id, enviada_em desc, id desc)
  where arquivo is not null;

alter table public.frases_diarias enable row level security;
alter table public.catalogo_missoes enable row level security;
alter table public.missoes_diarias enable row level security;
revoke all on public.frases_diarias, public.catalogo_missoes, public.missoes_diarias from public, anon, authenticated;
grant select on public.catalogo_missoes, public.missoes_diarias to service_role;

insert into storage.buckets (id, name, public)
values ('missoes-privadas', 'missoes-privadas', false);

create function public.frase_do_dia() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  viagem public.viagens;
  hoje date;
  frase public.frases_diarias;
  rodada integer;
  escolhida public.participantes;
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
      select coalesce(max(f.ciclo), 1) into rodada from public.frases_diarias f where f.viagem_id = viagem.id;
      select p.* into escolhida from public.participantes p
        where p.viagem_id = viagem.id and p.usuario_id is not null and not exists (
          select 1 from public.frases_diarias f
          where (f.viagem_id, f.ciclo, f.autor) = (viagem.id, rodada, p.usuario_id))
        order by random() limit 1;
      if not found then
        rodada := rodada + 1;
        select p.* into escolhida from public.participantes p
          where p.viagem_id = viagem.id and p.usuario_id is not null order by random() limit 1;
      end if;
      insert into public.frases_diarias(viagem_id, dia, autor, ciclo, nome)
        values (viagem.id, hoje, escolhida.usuario_id, rodada, escolhida.nome) returning * into frase;
    end if;
  end if;

  return jsonb_build_object('dia', hoje, 'texto', frase.texto,
    'autor', case when frase.texto is not null then frase.nome end,
    'minha_vez', frase.autor = auth.uid());
end $$;

create function public.publicar_frase_diaria(frase_dia date, conteudo text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  viagem public.viagens;
  novo_texto text := btrim(conteudo);
begin
  select * into viagem from public.viagens where id = public.minha_viagem();
  if viagem.id is null or frase_dia is distinct from (now() at time zone viagem.fuso)::date
    or frase_dia not between viagem.inicio and viagem.fim then
    raise exception 'O dia da frase mudou.';
  end if;
  if novo_texto is null or char_length(novo_texto) not between 1 and 100 then
    raise exception 'Escreva uma frase de até 100 caracteres.';
  end if;
  update public.frases_diarias f set texto = novo_texto
    where (f.viagem_id, f.dia, f.autor) = (viagem.id, frase_dia, auth.uid());
  if not found then raise exception 'A frase do dia está com outro participante.'; end if;
  return public.frase_do_dia();
end $$;

create function public.missao_do_dia() returns jsonb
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
  if hoje not between viagem.inicio and viagem.fim then return null; end if;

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

create function public.concluir_missao_diaria(p_usuario uuid, p_missao uuid, p_arquivo uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  missao public.missoes_diarias;
  viagem public.viagens;
  hoje date;
begin
  select m.* into missao from public.missoes_diarias m
  join public.participantes p using (viagem_id, vaga)
  where m.id = p_missao and p.usuario_id = p_usuario for update of m;
  if not found or p_arquivo is null then raise exception 'Missão indisponível.'; end if;
  if missao.arquivo is not null then return missao.arquivo; end if;
  select * into viagem from public.viagens where id = missao.viagem_id;
  hoje := (now() at time zone viagem.fuso)::date;
  if missao.dia <> hoje or hoje not between viagem.inicio and viagem.fim then
    raise exception 'Esta missão já terminou.';
  end if;
  update public.missoes_diarias set arquivo = p_arquivo, enviada_em = now() where id = missao.id;
  return p_arquivo;
end $$;

create function public.retirar_pontos_missao(p_missao uuid, p_motivo text) returns void
language plpgsql security definer set search_path='' as $$
declare
  missao public.missoes_diarias;
  justificativa text := btrim(p_motivo);
begin
  select * into missao from public.missoes_diarias
    where id = p_missao and viagem_id = public.minha_viagem(true) and arquivo is not null for update;
  if not found then raise exception 'Missão indisponível para correção.'; end if;
  if missao.retirada_em is not null then return; end if;
  if justificativa is null or char_length(justificativa) not between 1 and 160 then
    raise exception 'Informe o motivo da retirada.';
  end if;
  update public.missoes_diarias m set retirada_em = now(), retirada_por = auth.uid(),
    motivo = justificativa where m.id = missao.id;
end $$;

create function public.pontos_das_missoes() returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(vaga, total), '{}')
  from (select vaga, count(*) * 5 as total
    from public.missoes_diarias
    where viagem_id = public.minha_viagem() and arquivo is not null and retirada_em is null
    group by vaga) totais
$$;

revoke all on function public.frase_do_dia(), public.publicar_frase_diaria(date,text),
  public.missao_do_dia(), public.retirar_pontos_missao(uuid,text), public.pontos_das_missoes(),
  public.concluir_missao_diaria(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.frase_do_dia(), public.publicar_frase_diaria(date,text),
  public.missao_do_dia(), public.retirar_pontos_missao(uuid,text), public.pontos_das_missoes() to authenticated;
grant execute on function public.concluir_missao_diaria(uuid,uuid,uuid) to service_role;
