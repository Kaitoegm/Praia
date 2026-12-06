# Pendências do Supabase no Praia

## Gamificação de Jogos

- [ ] Vincular o projeto Supabase de produção do **Praia** ao ambiente Codex. Confirmar o destino e a autenticação pelo segredo `SUPABASE_ACCESS_TOKEN` nas configurações do ambiente.
- [ ] Atualizar a branch `jogos/gamificacao` com a versão atual da `main` e repetir os testes afetados pela integração.
- [ ] Conferir o histórico remoto e a simulação de aplicação. A migração prevista é `supabase/migrations/20261206000100_gamificacao.sql`, validada no banco local. Ela cria o armazenamento privado das fotos das missões e as operações da frase diária, das missões e dos pontos.
- [ ] Aplicar a migração confirmada ao Supabase de produção do Praia. Verificar o histórico remoto, integrar a branch à `main` e confirmar na Vercel que a frase, as fotos compartilhadas e o ranking estão disponíveis.

## Ícones da Agenda

- [ ] Avaliar a sincronização entre aparelhos quando retomarmos o Supabase. A escolha do ícone já funciona e fica salva no aparelho. Para um ícone compartilhado pela viagem, ainda é preciso definir a regra de edição e implementar a persistência. Essa melhoria não bloqueia a Agenda atual.
