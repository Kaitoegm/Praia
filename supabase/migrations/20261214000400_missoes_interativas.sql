insert into public.catalogo_missoes (id,titulo,instrucao) values
(101,'Cena de filme','Recrie com outra pessoa uma pose de filme. Envie a cena e indique o filme para a revelação.'),
(102,'Castelo impossível','Construa um castelo de areia com um detalhe absurdo e fotografe o resultado.'),
(103,'Gigante de bolso','Em dupla, faça uma ilusão de perspectiva. Nos dias 21 e 22, cada pessoa tem três tentativas.'),
(104,'Álbum de família, versão praia','Escolha uma foto antiga da família, recrie a pose na praia e envie as duas versões.'),
(105,'Capa de disco','Em trio, inventem uma banda e façam a foto da capa. Incluam o nome da banda.'),
(106,'Objeto com cara','Ache algo com cara de personagem. Fotografe e dê um nome a ele.'),
(107,'História em três cliques','Em trio, conte uma história com começo, problema e final surpresa, usando três fotos.'),
(108,'A mesma pose, do seu jeito','Escolham uma pose. Cada pessoa recria a pose separadamente e envia sua versão.'),
(109,'Propaganda de chinelo','Fotografe um objeto banal como produto de luxo e escreva um slogan.'),
(116,'Caça ao zoom','Envie um detalhe de perto e uma foto do objeto inteiro. A família revela o objeto após enviar o palpite.'),
(117,'Para onde foi o chinelo?','Esconda um chinelo à vista numa foto. Envie uma segunda foto mostrando onde ele estava.'),
(120,'Jornal urgente da praia','Em trio, façam uma notícia absurda. Uma pessoa é repórter, outra é testemunha e a terceira fotografa. Escrevam a manchete.'),
(121,'Museu de férias','Fotografe um objeto comum como peça de museu. Dê um título e escreva uma descrição de uma linha.');

-- Pareamentos de missão serão vinculados por data e desafio.
create table public.missao_detalhes (
  missao uuid primary key references public.missoes_diarias on delete cascade,
  complemento text not null default '' check (char_length(complemento) <= 500),
  fotos text[] not null default '{}'
);
alter table public.missao_detalhes enable row level security;
revoke all on public.missao_detalhes from public, anon, authenticated;

create function public.preparar_missao_feed(p_missao uuid,p_complemento text,p_fotos text[]) returns void
language plpgsql security definer set search_path='' as $$
declare desafio_id smallint;
begin
  select m.desafio into desafio_id from public.missoes_diarias m join public.participantes p using (viagem_id,vaga)
  join public.viagens v on v.id=m.viagem_id
  where m.id=p_missao and p.usuario_id=auth.uid() and m.arquivo is null and m.dia=(now() at time zone v.fuso)::date
  for update of m;
  if not found then raise exception 'Missão indisponível.'; end if;
  if coalesce(cardinality(p_fotos),-1) <> (case desafio_id when 107 then 2 when 104 then 1 when 116 then 1 when 117 then 1 else 0 end)
     or exists (select 1 from unnest(p_fotos) caminho where split_part(caminho,'/',1) <> auth.uid()::text or not exists (
       select 1 from storage.objects where bucket_id='feed-privado' and name=caminho
     ))
  then raise exception 'Confira as fotos complementares.'; end if;
  if desafio_id in (101,105,106,109,120,121) and char_length(trim(coalesce(p_complemento,'')))=0
  then raise exception 'Preencha a informação da missão.'; end if;
  insert into public.missao_detalhes values (p_missao,trim(coalesce(p_complemento,'')),p_fotos)
  on conflict (missao) do update set complemento=excluded.complemento,fotos=excluded.fotos;
end $$;

alter table public.feed_comentarios add column palpite boolean not null default false;
create unique index feed_um_palpite on public.feed_comentarios(post,autor) where palpite;

create function public.feed_palpite(p_post uuid,p_texto text) returns void
language plpgsql security definer set search_path='' as $$
begin
  insert into public.feed_comentarios(post,autor,texto,palpite)
  select p.id,auth.uid(),trim(p_texto),true from public.feed_posts p join public.missoes_diarias m on m.id=p.missao
  where p.id=p_post and p.viagem_id=public.minha_viagem() and not p.oculto and p.autor<>auth.uid() and m.desafio in (101,116,117)
  on conflict (post,autor) where palpite do nothing;
end $$;

create function public.feed_detalhes_missao(p_post uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('instrucao',c.instrucao,'desafio',c.id,'complemento',case when acesso.ver then d.complemento end,
    'fotos',case when acesso.ver then d.fotos end, 'revelado',acesso.ver)
  from public.feed_posts p join public.missoes_diarias m on m.id=p.missao
  join public.catalogo_missoes c on c.id=m.desafio
  left join public.missao_detalhes d on d.missao=m.id
  cross join lateral (select c.id not in (101,116,117) or p.autor=auth.uid() or exists (
    select 1 from public.feed_comentarios a where a.post=p.id and a.autor=auth.uid() and a.palpite
  ) as ver) acesso
  where p.id=p_post and p.viagem_id=public.minha_viagem() and not p.oculto;
$$;

create function public.feed_foto_complementar(p_caminho text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from public.missao_detalhes d join public.feed_posts p on p.missao=d.missao
    where p_caminho=any(d.fotos) and coalesce((public.feed_detalhes_missao(p.id)->>'revelado')::boolean,false)
  );
$$;
create policy feed_complemento_ler on storage.objects for select to authenticated
using (bucket_id='feed-privado' and (select public.feed_foto_complementar(storage.objects.name)));
revoke execute on function public.feed_palpite(uuid,text),public.preparar_missao_feed(uuid,text,text[]),public.feed_detalhes_missao(uuid),public.feed_foto_complementar(text) from public,anon,authenticated;
grant execute on function public.feed_palpite(uuid,text),public.preparar_missao_feed(uuid,text,text[]),public.feed_detalhes_missao(uuid),public.feed_foto_complementar(text) to authenticated;

-- A ordem de cada pessoa é sorteada deterministicamente e não repete desafios.
with sorteio as (
  select m.id, c.desafio
  from public.missoes_diarias m
  join public.viagens v on v.id=m.viagem_id
  join public.participantes p using (viagem_id,vaga)
  cross join lateral (
    select id as desafio from public.catalogo_missoes
    where id >= 101
    order by md5(v.id::text || ':' || p.vaga::text || ':' || id::text)
    offset (m.dia - v.inicio) limit 1
  ) c
  where v.inicio=date '2026-12-21' and v.fim=date '2026-12-27'
    and m.arquivo is null and m.dia >= (now() at time zone v.fuso)::date
)
update public.missoes_diarias m set desafio=sorteio.desafio from sorteio where m.id=sorteio.id;

update public.atividades a set cancelada=true
from public.viagens v
where v.id=a.viagem_id and v.inicio=date '2026-12-21' and v.fim=date '2026-12-27'
  and a.inicio > now()
  and a.id=md5(v.id::text || ':jogo:' || (a.inicio at time zone v.fuso)::text)::uuid;
