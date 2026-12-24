# many

Respostas automáticas no Instagram para vários negócios, em um só painel, pela API oficial da Meta.

Baseado no [OpenReply](https://github.com/diwennee/openreply) (licença MIT), importado no commit `553bd17`.

**Situação:** etapa 1 de 4, teste de viabilidade com uma conta. Hoje o sistema responde por palavra-chave. A IA e o seletor de negócios ainda não existem.

| Documento | Para quê |
|---|---|
| [Guia da etapa 1](docs/guia-etapa-1.md) | Colocar no ar e conectar a primeira conta |
| [Desenho do projeto](docs/superpowers/specs/2026-12-24-respostas-automaticas-instagram-design.md) | O que será construído e por quê |
| [Setup do OpenReply](docs/setup.md) | Referência técnica completa, em inglês |
| [README original](docs/openreply-upstream-README.md) | Recursos do OpenReply |

## Desenvolvimento

```bash
npm ci
cp .env.example .env
docker compose up -d
npm run db:generate && npm run db:migrate
npm run dev       # painel
npm run worker    # processo de envio, em outro terminal
```

Verificações: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Os testes que usam banco só rodam com `TEST_DATABASE_URL` e `TEST_REDIS_URL` definidos.

Senhas, tokens e chaves nunca entram no repositório.
