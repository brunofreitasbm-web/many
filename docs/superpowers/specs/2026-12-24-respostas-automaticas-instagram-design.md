# Desenho: respostas automáticas no Instagram para várias contas

## Context

Você quer um sistema próprio que responda sozinho a directs, comentários e curtidas nas suas contas do Instagram: atender clientes, captar leads por palavra-chave e engajar. O repositório `many` é a casa do projeto.

**Suas decisões:** tudo igual ao ManyChat · tudo automático · 4 ou 5 contas, algumas de sócios · conexão pelo Zernio nas primeiras contas (mudou em 25/12/2026; antes, app próprio na Meta) · IA também nos comentários · um módulo por negócio · só você usa o painel · piloto na conta de menor risco.

**O que a pesquisa mostrou**

- "Open Relay" deve ser o **OpenReply** (`diwennee/openreply`): licença MIT, ~3,9 mil estrelas, painel em português, várias contas, API oficial.
- **Engenharia reversa: não.** Exige a senha das contas, viola os termos do Instagram e arrisca bloqueio justamente das contas do negócio. Não achei skill pronta entre as instaladas.
- **Curtidas em posts: não dá.** A API oficial não avisa quem curtiu, então não há como responder. O que dá: reações a mensagens no direct e respostas a stories.
- **Limites da Meta:** 1 mensagem privada por comentário, em até 7 dias; no direct, resposta livre só até 24 h após a última mensagem da pessoa. Não há como abordar quem nunca interagiu.

## Abordagem

| Caminho | Prós | Contras |
|---|---|---|
| **A. OpenReply + camada de IA (recomendado)** | Várias contas, fila, limite de envio, logs, inbox e links rastreados já prontos | Não tem IA; precisa de um processo sempre ligado, fora da Vercel |
| B. insta-p8 | Já tem IA; roda só com Vercel + Supabase | Menos usado; não descreve fila de envio nem controle de limite |
| C. Do zero | Sob medida | Refaz tudo que o OpenReply já resolveu |

Vou de **A**: com 4+ contas e envio automático, fila e controle de limite importam mais, e a IA é a parte menor de acrescentar.

## Como vai funcionar

```
Comentário / direct / resposta a story
        ↓
Alguma campanha tem essa palavra-chave? ── sim → resposta e link da campanha
        ↓ não
IA ligada nesta conta? ── não → nada
        ↓ sim
Assunto sensível ou sem resposta na base? ── sim → mensagem padrão + alerta para você
        ↓ não
IA responde com a base de conhecimento da conta
```

### Um módulo por negócio

Um único aplicativo, com um seletor de negócio no topo. Cada negócio é um **workspace** do OpenReply, com dados separados. O OpenReply já tem workspaces e papéis, mas **não tem como criar um segundo nem alternar**: `getPrimaryWorkspace` (`lib/workspace.ts`) e `getCurrentWorkspaceContext` (`lib/workspace-access.ts`) abrem sempre o mais antigo. O seletor e a criação de negócios serão construídos na etapa 2, nesses dois pontos.

```
[ Negócio A ▾ ]   Negócio B · Negócio C · + Novo negócio
├─ Contas do Instagram      (uma ou mais)
├─ Voz e estilo             (tom, emojis, tratamento, tamanho, exemplos bons e ruins)
├─ Base de conhecimento     (preços, horários, endereços, links, perguntas frequentes)
├─ Regras                   (assuntos sensíveis, mensagem padrão, para quem encaminhar)
├─ Campanhas                (palavra-chave → resposta e link)
├─ Simulador                (testar sem enviar)
└─ Conversas e histórico
```

A configuração vale para o negócio (`AiProfile` por `Workspace`), com ajuste opcional por conta. Liga/desliga da IA por conta, com direct e comentário em separado. A IA de um negócio nunca recebe a base de outro.

### Conexão das contas

| Opção | Situação |
|---|---|
| Zernio | **Primeiro.** 2 contas grátis; depois US$ 6 por conta/mês. Sem app próprio. O OpenReply já suporta |
| App próprio na Meta | Testar com a terceira conta. Grátis, mas cada conta precisa aceitar convite de testadora. Se os directs não chegarem, decidir se paga o Zernio |
| Meta Business Agent | IA gratuita da Meta, só em directs e só em algumas contas. Descartada como solução principal porque não responde comentários |

- Contas em que o Business Agent apareceu podem usá-lo como solução provisória. Ao entrar no OpenReply, desligar.
- Ao conectar, o Zernio copia o histórico recente de directs (até 500 conversas).
- **Contas de sócios:** o sócio precisa concordar e ele mesmo autorizar a conexão. Combinar por escrito quem fica dono da conta, quem responde pelas mensagens e como desconectar.

### Cadastro por link (etapa 2 e 3)

1. Você cria o negócio (nome, @ e site) e copia o link.
2. O sócio abre o link, lê o que autoriza e entra na tela oficial do Instagram. A senha nunca passa pelo nosso sistema.
3. O sistema confere se é o @ esperado e liga o recebimento.
4. (Etapa 3) Lê perfil, posts, site e, com aceite, conversas antigas; monta voz, base e até 3 campanhas.
5. (Etapa 3) Faz 30 perguntas de teste a si mesmo. Ativa sozinho só se conta, recebimento e envio funcionarem, a base tiver o mínimo, nenhum preço, telefone, horário, endereço ou link sair de fora dela (conferido por código) e reclamação e saúde receberem a mensagem padrão. Senão, pergunta o que falta.

Link válido por 7 dias, de uso único e cancelável, sem acesso ao painel.

**Privacidade no aprendizado:** negócio de saúde fica por último e nunca usa conversas antigas. Nos demais, até 50 conversas, sem telefones, e-mails, CPF e @; o texto original não é guardado.

### IA nos comentários

- Palavra-chave com campanha vence a IA.
- Nos demais, a IA decide: responder em público, responder e chamar no direct, ou ignorar (só emoji, marcação de amigo, spam).
- Resposta pública curta, sem dado pessoal; preço, horário e endereço só se estiverem na base.
- Uma resposta e no máximo uma mensagem privada por comentário; nunca à própria conta.
- Liga e desliga separado para comentários e directs.

**Proteções que proponho, sem tirar o automático:**
- Reclamação, saúde ou dado de paciente, e o que não estiver na base recebem a mensagem padrão, também automática. A IA não inventa preço nem dá orientação clínica.
- Se uma pessoa da equipe responder no direct, a IA se cala naquela conversa por 12 h.
- Máximo de respostas da IA por pessoa/dia e por conta/hora; botão de pausa geral.
- Nunca responde às próprias mensagens nem a outra conta sua (evita loop).
- Primeira resposta da IA no direct se identifica como atendimento automático.

## Etapas

### 1. Teste de viabilidade com 1 conta (antes de programar)
- OpenReply trazido para `many`, numa versão fixada, mantendo a licença MIT (feito).
- Subir a infraestrutura e conectar **uma** conta pelo Zernio, seguindo `docs/guia-etapa-1.md`.
- Testar comentário, direct, resposta a story e toque em botão.
- **Se passar:** seguir. **Se só comentário falhar:** usar a varredura periódica que o OpenReply já tem (a cada 15 min na Vercel). **Se direct ou botão falhar:** parar e investigar antes de gastar com mais contas.

### 2. Vários negócios e link para o sócio
- Seletor e criação de negócios; escolha guardada em cookie e sempre conferida contra os acessos do usuário.
- `BusinessOnboarding` em `prisma/schema.prisma`; página pública `app/conectar/[token]`, no padrão de `app/invite/[token]`.
- Uma chave do Zernio só (`ZERNIO_API_KEY`), um perfil por negócio.
- A conta conectada é conferida direto no Zernio; o retorno da página não é confiável.

### 3. Camada de IA e ativação (com testes antes do código)
- `prisma/schema.prisma`: novos `AiProfile` (por `Workspace`, com ajuste opcional por `InstagramAccount`), `AiReplyLog` e `AiConversationState`. O `DmLog` atual exige uma campanha, por isso o registro da IA é separado.
- `lib/ai/reply.ts` (novo): monta o contexto, chama o Claude e recebe resposta estruturada (`responder`, `mensagem padrão` ou `ignorar`). Texto do seguidor é tratado como dado, nunca como instrução. Se a IA falhar, manda a mensagem padrão.
- `lib/ai/guards.ts` (novo): limites, silêncio após resposta humana, contas próprias, janela de 24 h.
- `lib/queue/dm-worker.ts`: acionar a IA em `processMessage` e `processComment` **só quando nenhuma campanha casar**. Um único registro por mensagem impede resposta dupla.
- `lib/meta/webhook.ts`: hoje descarta o eco das mensagens enviadas; passar a usá-lo para detectar resposta humana, sem confundir com o envio do próprio sistema. Nas contas do Zernio, assinar o evento `message.sent` e confirmar no teste que ele cobre respostas feitas no aplicativo.
- Varredura de comentários: incluir contas com IA ligada, não só posts com campanha.
- **Reaproveitar:** `matchKeywords`, `reserveDMSlot`/`releaseDMSlot`, `createInstagramContext`, `claimCommentDelivery`, `recordWorkerAlert`.

#### Painel da etapa 3
- Módulo por negócio, como no desenho acima: seletor, voz e estilo, base de conhecimento, regras, pausa e **simulador** (digita uma pergunta e vê a resposta sem enviar).
- Só o seu login no início. Não crio telas de equipe; os convites que o OpenReply já tem ficam disponíveis para depois.
- Histórico das respostas da IA e lista "precisa de você".

### 4. Entrada gradual das contas
- Conta de menor risco por alguns dias, revisando o histórico; depois as demais, uma por vez.
- Desconectar ManyChat ou similar de cada conta, senão os botões do direct falham.
- Começar em até 90 mensagens/hora por conta (`COMMENT_DM_MAX_PER_HOUR`): há relato de bloqueio perto de 85 a 134/hora.

## Infraestrutura

- **Zernio:** conexão com o Instagram, envio e avisos de eventos.
- **Vercel:** painel e recebimento dos eventos.
- **Tudo na Vercel** (mudou em 25/12/2026, antes era Railway): painel, envio sob demanda em funções e tarefas agendadas (sem serviço sempre ligado, para não gerar custo extra), banco no Neon e fila no Redis Cloud pelo Marketplace.
- **Banco no Neon, não no Supabase:** o Supabase pode expor tabelas públicas pela API de dados, e aqui ficam tokens e conversas.
- **E-mail de login:** SMTP do Brevo, que você já usa, em `EMAIL_SERVER`; acesso restrito por `ALLOWED_EMAILS`.
- **IA:** API da Anthropic, paga por uso, com modelo rápido e econômico e teto de gasto mensal.

## O que depende de você

- Contas em modo Profissional e públicas.
- Instalar o banco e a fila na Vercel, criar as contas no Zernio e, na etapa 3, na Anthropic. As chaves vão direto nos painéis, nunca no chat.
- Escolher a conta do teste, a de menor risco.
- O acordo dos sócios, antes de conectar as contas deles.
- Por negócio, responder o que o sistema não conseguir descobrir sozinho.

## Fora do escopo agora

Construtor visual de fluxos, disparo em massa, WhatsApp, mensagem a quem só curtiu.

## Descobertas ao importar o código

- O Unified login conecta, no workspace aberto, **todas** as contas marcadas na tela da Meta. Marcar só as do negócio em questão.
- Sem `ALLOWED_EMAILS`, qualquer pessoa cria login no painel. Tratar como obrigatória.
- A versão importada tinha falhas críticas em dependências (Next.js, Auth.js); já atualizadas.

## Verificação

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- Testes automáticos: um negócio nunca usa a base ou a voz de outro; palavra-chave vence a IA; evento repetido gera uma só resposta; IA fora do ar → mensagem padrão; resposta humana silencia a IA; limites; conta própria ignorada; tentativa de manipular a IA por comentário.
- Conjunto de ~30 perguntas reais por conta no simulador, incluindo preço inexistente, reclamação e saúde. Nenhuma pode inventar informação.
- Teste real a partir de uma segunda conta: palavra-chave, pergunta livre, story, botão e assunto sensível; conferir o histórico e `/api/health`.
