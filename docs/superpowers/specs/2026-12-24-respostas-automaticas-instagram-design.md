# Desenho: respostas automáticas no Instagram para várias contas

## Context

Você quer um sistema próprio que responda sozinho a directs, comentários e curtidas nas suas contas do Instagram: atender clientes, captar leads por palavra-chave e engajar. O repositório `many` é a casa do projeto.

**Suas decisões:** tudo igual ao ManyChat · tudo automático · 4 ou 5 contas, algumas de sócios · app próprio na Meta · um módulo por negócio · só você usa o painel · piloto na conta de menor risco.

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

Um único aplicativo, com um seletor de negócio no topo. Cada negócio é um **workspace** do OpenReply, com dados separados. O OpenReply já tem workspaces e papéis, mas **não tem como criar um segundo nem alternar**: `getPrimaryWorkspace` (`lib/workspace.ts`) e `getCurrentWorkspaceContext` (`lib/workspace-access.ts`) abrem sempre o mais antigo. O seletor e a criação de negócios serão construídos na etapa 3, nesses dois pontos.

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

### Propriedade das contas

- Um único app na Meta atende todas as contas; não é preciso um app por negócio.
- Transferir a propriedade **não é pré-requisito do teste**: cada conta precisa ser Profissional e aceitar o convite de testadora do app.
- Reunir tudo num portfólio empresarial seu (Meta Business) simplifica a gestão. Antes de mover cada conta, conferir anúncios, pixel, página do Facebook e quem administra hoje. Mover uma por vez, depois do teste da etapa 1.
- **Contas de sócios:** o sócio precisa concordar e ele mesmo aceitar o convite ou autorizar a conexão. Combinar por escrito quem fica dono da conta, quem responde pelas mensagens e como desconectar. Se ele não quiser transferir, a conta continua dele e é apenas conectada; se a Meta não aceitar assim, avaliar a revisão do app.

**Proteções que proponho, sem tirar o automático:**
- Reclamação, saúde ou dado de paciente, e o que não estiver na base recebem a mensagem padrão, também automática. A IA não inventa preço nem dá orientação clínica.
- Se uma pessoa da equipe responder no direct, a IA se cala naquela conversa por 12 h.
- Máximo de respostas da IA por pessoa/dia e por conta/hora; botão de pausa geral.
- Nunca responde às próprias mensagens nem a outra conta sua (evita loop).
- Primeira resposta da IA no direct se identifica como atendimento automático.

## Etapas

### 1. Teste de viabilidade com 1 conta (antes de programar a IA)
Há uma contradição: a documentação da Meta diz que notificações de comentário exigem "Advanced Access" (revisão do app); o OpenReply diz que contas próprias, cadastradas como testadoras, dispensam revisão. Além disso, apps novos usam o "Unified login", e há relatos abertos de directs que não chegam nesse modo (issues #138 e #141).

- Trazer o OpenReply para `many`, numa versão fixada, mantendo a licença MIT.
- Subir a infraestrutura, criar o app na Meta e conectar **uma** conta: a de menor risco.
- Testar comentário, direct, resposta a story e toque em botão.
- **Se passar:** seguir. **Se só comentário falhar:** usar a varredura periódica que o OpenReply já tem (a cada 5 min). **Se direct falhar** (provável, pelos relatos): paro e trago as opções, nesta ordem: consultar as conversas periodicamente, pedir a revisão da Meta ou usar o Zernio.

### 2. Camada de IA (com testes antes do código)
- `prisma/schema.prisma`: novos `AiProfile` (por `Workspace`, com ajuste opcional por `InstagramAccount`), `AiReplyLog` e `AiConversationState`. O `DmLog` atual exige uma campanha, por isso o registro da IA é separado.
- `lib/ai/reply.ts` (novo): monta o contexto, chama o Claude e recebe resposta estruturada (`responder`, `mensagem padrão` ou `ignorar`). Texto do seguidor é tratado como dado, nunca como instrução. Se a IA falhar, manda a mensagem padrão.
- `lib/ai/guards.ts` (novo): limites, silêncio após resposta humana, contas próprias, janela de 24 h.
- `lib/queue/dm-worker.ts`: acionar a IA em `processMessage` e `processComment` **só quando nenhuma campanha casar**. Um único registro por mensagem impede resposta dupla.
- `lib/meta/webhook.ts`: hoje descarta o eco das mensagens enviadas; passar a usá-lo para detectar resposta humana, sem confundir com o envio do próprio sistema.
- Varredura de comentários: incluir contas com IA ligada, não só posts com campanha.
- **Reaproveitar:** `matchKeywords`, `reserveDMSlot`/`releaseDMSlot`, `createInstagramContext`, `claimCommentDelivery`, `recordWorkerAlert`.

### 3. Painel
- Módulo por negócio, como no desenho acima: seletor, voz e estilo, base de conhecimento, regras, pausa e **simulador** (digita uma pergunta e vê a resposta sem enviar).
- Só o seu login no início. Não crio telas de equipe; os convites que o OpenReply já tem ficam disponíveis para depois.
- Histórico das respostas da IA e lista "precisa de você".

### 4. Entrada gradual das contas
- Conta de menor risco por alguns dias, revisando o histórico; depois as demais, uma por vez.
- Desconectar ManyChat ou similar de cada conta, senão os botões do direct falham.
- Começar em até 90 mensagens/hora por conta (`COMMENT_DM_MAX_PER_HOUR`): há relato de bloqueio perto de 85 a 134/hora.

## Infraestrutura

- **Vercel:** painel e recebimento dos eventos.
- **Railway:** processo de envio sempre ligado, Redis e PostgreSQL. Plano Hobby: US$ 5/mês, com US$ 5 de uso incluídos (consultado em 24/12/2026).
- **Banco no Railway, não no Supabase** (mudança em relação ao plano): o Supabase pode expor tabelas públicas pela API de dados, e aqui ficam tokens e conversas. Além disso, é o arranjo já documentado pelo OpenReply.
- **E-mail de login:** SMTP do Brevo, que você já usa, em `EMAIL_SERVER`; acesso restrito por `ALLOWED_EMAILS`.
- **IA:** API da Anthropic, paga por uso, com modelo rápido e econômico e teto de gasto mensal.

## O que depende de você

- Contas em modo Profissional e públicas; aceitar o convite de testador em cada uma.
- Criar o app na Meta com seu login (eu guio passo a passo).
- Criar as contas no Railway e na Anthropic. As chaves vão direto nos painéis, nunca no chat.
- Uma lista das contas: @, negócio, dono atual e se há anúncios ativos; e qual é a de menor risco.
- O acordo dos sócios, antes de conectar as contas deles.
- Me passar, por negócio: tom, perguntas frequentes com respostas e contato para encaminhar.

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
