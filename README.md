    B --> F[Agenda]
    B --> G[Jogos e ranking]
    B --> H[Álbum pessoal e da família]
    B --> I[Perfil e avisos]
```

## Construção e arquitetura

A interface usa **React 19, TypeScript e Vite**, com CSS por funcionalidade, ícones Lucide e fontes Barlow, DM Sans e DM Serif Text. A identidade visual combina ondas, areia e ilustrações ligadas à viagem.

O **Supabase** fornece autenticação, PostgreSQL, funções RPC e armazenamento de arquivos. Os serviços **Node.js** cuidam de cadastro, processamento de imagens e entrega de avisos. A configuração da **Vercel** inclui funções em `api/` e rotas da interface em `vercel.json`.

```mermaid
flowchart TD
    UI[React no navegador] --> AUTH[Supabase Auth]
    UI --> DATA[PostgreSQL e funções RPC]
    UI --> STORAGE[Supabase Storage]
    UI --> API[API Node de perfil e fotos]
    API --> DATA
    API --> STORAGE
    API --> PUSH[Fila de avisos e Web Push]
```

| Diretório | Responsabilidade |
| --- | --- |
| `src/app/` | Estrutura visual, marca e estilos compartilhados. |
| `src/features/acesso/` | Entrada, sessão, perfil e navegação autenticada. |
| `src/features/feed/` | Publicações, stories, câmera, interações e rascunhos. |
| `src/features/agenda/` | Programação e administração das atividades. |
| `src/features/jogos/` | Missões, jogos e ranking. |
| `src/features/album/` | Cores, fotos, livro e avisos. |
| `src/features/viagem/` | Configuração administrativa. |
| `server/` e `api/` | Serviços Node e pontos de entrada da hospedagem. |
| `supabase/` | Migrações, funções e configuração do banco. |
| `public/` | Imagens, manifesto e service worker de avisos. |
| `tests/` | Testes de integração e de interface. |
| `docs/` | Planos de implementação e documentação complementar. |

## Executar localmente

Use Node.js 24, npm, Git e Docker em execução para o Supabase local. A CLI do Supabase está nas dependências de desenvolvimento.

```bash
git clone https://github.com/Kaitoegm/praia.git
cd praia
npm ci
npx supabase start
npm run viagem:local
node scripts/ensaio-viajantes.mjs
npm run dev
```

Abra a URL exibida pelo Vite e use os convites de ensaio gerados pelo script. `viagem:local` prepara o organizador de desenvolvimento e grava as configurações públicas em `.env.development.local`. Os scripts obtêm as credenciais locais pela CLI do Supabase.

Para preparar uma viagem com os próprios nomes e datas, crie uma cópia pessoal de `viagem.modelo.json`, valide-a e execute o provisionamento no ambiente desejado.

```bash
npm run viagem:validar -- caminho/viagem.json
node scripts/ensaio-viajantes.mjs caminho/viagem.json
```

A configuração aceita de um a treze nomes distintos. A primeira posição corresponde ao organizador. Os convites são guardados pelo script na pasta `PraiaEnsaio` do diretório de dados do usuário. Preserve esses arquivos ao repetir o provisionamento.

> [!IMPORTANT]
> Use uma viagem de ensaio para testes. Guarde convites, senhas e credenciais fora do Git. A chave `SUPABASE_SERVICE_ROLE_KEY` pertence exclusivamente ao ambiente do servidor.

### Variáveis de ambiente

Use `.env.example` como referência. Variáveis prefixadas com `VITE_` são incorporadas ao cliente durante a compilação.

| Variável | Ambiente | Finalidade |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Compilação | URL do Supabase ou `/servicos` quando houver proxy configurado. |
| `VITE_SUPABASE_ANON_KEY` | Compilação | Chave pública do projeto Supabase. |
| `SUPABASE_URL` | Servidor | URL do projeto utilizado pela API. |
| `SUPABASE_SERVICE_ROLE_KEY` | Servidor | Credencial das operações administrativas. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Servidor | Configuração de Web Push e contato do responsável. |
| `OHANA_SENHA_JUAN` | Servidor | Senha adicional da entrada do organizador. |
| `OHANA_PUSH_TOKEN` | Servidor | Autenticação do endpoint de reentrega de avisos. |
| `PORT` | Servidor Node | Porta do processo de hospedagem. |

## Desenvolvimento e verificação

| Comando | Uso |
| --- | --- |
| `npm run dev` | Interface e endpoints locais de fotos e perfil pelo Vite. |
| `npm run build` | Verificação TypeScript e build em `dist/`. |
| `npm run test:integracao` | Testes de integração com Vitest. |
| `npx playwright install` | Instalação dos navegadores dos testes. |
| `npm run test:e2e` | Testes de interface com Playwright. |
| `npm run ensaio:feed` | Ensaio local específico do feed. |
| `npm start` | Servidor Node de produção para o build existente. |

Os testes que preparam participantes, fotos e jogos dependem do Supabase local ativo. O Playwright inicia servidores nas portas 4173 e 4174. O modo `navegacao`, usado na porta 4173, é uma prévia simplificada com dados de exemplo. A aplicação autenticada roda no modo padrão.

O fluxo de desenvolvimento consiste em preparar uma viagem de ensaio, implementar a funcionalidade em sua pasta, conferir os estados da interface, executar as verificações pertinentes e gerar o build antes da publicação.

## Publicação

O projeto contém duas opções de execução.

- **Vercel** — configure Vite, comando `npm run build` e saída `dist`. Publique também `api/`, `server/` e suas dependências, incluindo `scripts/supabase-local.mjs`, importado pelos serviços. `vercel.json` encaminha as rotas da interface para `index.html`.
- **Servidor Node com HTTPS** — gere o build, configure as variáveis de execução e inicie `npm start`. O servidor fornece `dist`, os endpoints da aplicação e o proxy `/servicos`.

Aplique as migrações do Supabase em ordem e configure autenticação e armazenamento no mesmo projeto usado pelo frontend. Na Vercel com acesso direto ao Supabase, informe a URL HTTPS do projeto em `VITE_SUPABASE_URL`. O caminho `/servicos` depende do proxy presente no servidor Node.

A entrega contínua de avisos exige um processo ativo ou um mecanismo de reentrega adequado à hospedagem. Na Vercel, `POST /api/reentregar` aceita o token definido em `OHANA_PUSH_TOKEN`. Confira cadastro, foto, story, álbum e notificações em uma viagem de ensaio após publicar.

Os detalhes de banco, convites, Web Push e execução Node estão no [guia do Supabase](supabase/README.md). Os [planos de implementação](docs/superpowers/plans/) registram decisões e etapas de construção do projeto.
