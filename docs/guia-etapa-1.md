# Guia da etapa 1: colocar no ar e testar uma conta

**Objetivo:** descobrir se comentários, directs, respostas a stories e toques em botão chegam ao sistema pelo Zernio. Só depois disso o resto é programado.

O Zernio é um serviço intermediário: a conexão usa o aplicativo dele, já aprovado pela Meta. Você não cria app na Meta nem convida testadores.

**Regras**
- Senhas e chaves vão direto nos painéis dos serviços. Nunca no chat nem no GitHub.
- Comece com **uma** conta: a de menor risco, fora da área de saúde e, de preferência, uma em que a IA da Meta **não** apareceu.
- Contas de sócios ficam para depois do acordo com eles.

**Custo do teste**

| Serviço | Custo |
|---|---|
| Zernio | 2 contas grátis, sem cartão. Da 3ª à 10ª, US$ 6 por conta/mês |
| Vercel (Pro) | Sem serviço sempre ligado: o envio roda só quando há o que enviar. O uso é pequeno, mas conta no crédito do Pro, que é dividido com seus outros projetos |
| Neon (banco) | Plano Free |
| Redis Cloud (fila) | Plano grátis de 30 MB |
| Brevo | Sua conta atual |

Preços consultados em 25/12/2026.

## Andamento (25/12/2026)

| Item | Situação |
|---|---|
| Projeto `many` na Vercel, ligado ao repositório | Feito, ainda não publicado |
| Variáveis do passo 2, menos `EMAIL_SERVER` | Feito |
| Banco e fila (passo 1) | Falta: instalar pelo Marketplace |
| `EMAIL_SERVER` | Falta |
| Repositório privado | Falta, feito à mão no GitHub |
| Conta no Zernio e conexão (passo 4) | Falta |
| Proteção de acesso da Vercel | Conferir depois da primeira publicação: pode barrar o Zernio |

Até o banco existir, é normal a publicação na Vercel falhar.

## 0. Preparar a conta do Instagram

- [ ] Conta **Profissional** (Comercial ou Criador de conteúdo) e **pública**.
- [ ] Se já usou ManyChat ou parecido, desconecte por lá.
- [ ] Se ligou o **Meta Business Agent** nesta conta, desligue.
- [ ] Tenha uma segunda conta do Instagram para fazer os testes.

**Saiba antes:** ao conectar, o Zernio copia o histórico recente de directs da conta (até 500 conversas).

## 1. Banco e fila (Vercel Marketplace)

Instale os dois e, em cada um, escolha o **plano grátis**, a região de **Washington, D.C. (iad1)** ou a mais próxima dela, e ligue ao projeto `many` **somente em Production**, sem prefixo nas variáveis.

1. Banco: [Neon](https://vercel.com/marketplace/neon). Cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED`.
2. Fila: [Redis](https://vercel.com/marketplace/redis) (Redis Cloud). Cria `REDIS_URL`. Se houver a opção de "eviction policy", escolha `noeviction`.

Deixar os dois fora do ambiente Preview evita que um PR mexa no banco de produção.

## 2. Variáveis

No projeto `many`, em **Settings → Environment Variables**, ambiente **Production**:

| Variável | Valor |
|---|---|
| `NEXTAUTH_URL` | endereço do painel, sem barra no final |
| `NEXTAUTH_SECRET` | senha aleatória longa |
| `ENCRYPTION_KEY` | 64 caracteres hexadecimais |
| `CRON_SECRET` | outra senha aleatória |
| `ALLOWED_EMAILS` | **seu e-mail. Obrigatória:** sem ela, qualquer pessoa entra no painel |
| `EMAIL_SERVER` | endereço SMTP do Brevo (abaixo) |
| `EMAIL_FROM` | remetente verificado no Brevo |
| `COMMENT_DM_MAX_PER_HOUR` | `90` |

Nenhuma variável da Meta é necessária. A chave do Zernio é colada no painel, no passo 4.

**Brevo:** em SMTP & API → SMTP, copie o login e crie uma chave SMTP. O formato é:

```
smtp://LOGIN:CHAVE@smtp-relay.brevo.com:587
```

No login, troque `@` por `%40`.

## 3. Publicar

Não há processo sempre ligado. Cada comentário ou direct recebido é respondido na hora pela própria Vercel. Duas tarefas agendadas completam o trabalho (exigem o plano Pro):

- a cada 5 minutos: envia o que ficou para depois (nova tentativa, limite por hora, mensagem de acompanhamento). Se não houver nada, nem acorda o banco;
- a cada 15 minutos: procura comentários que o Instagram não avisou.

Publique a `main` (Deployments → Redeploy). A publicação cria as tabelas do banco e o painel.

**Plano grátis do Neon** (100 horas de computação e 1 GB): a busca de 15 minutos deve usar cerca de 60 horas por mês, numa estimativa com o menor tamanho (0,25 CU). No Neon, deixe o tamanho máximo do banco em 0,25 CU e acompanhe o consumo em **Usage**. Se passar de 80, aumente o intervalo em `vercel.json`.

**Confira:** `https://SEU-APP.vercel.app/api/health` deve mostrar `"status":"ok"` e `"healthy":true`. Entre no painel com seu e-mail e escolha **Português** no seletor de idioma.

## 4. Zernio: conectar a conta

1. Crie uma conta em [zernio.com/signup](https://zernio.com/signup).
2. No Zernio, use o perfil que já existir ou crie um.
3. No Zernio, crie uma chave de API **sem restrição de perfil, de leitura e escrita, com acesso ao Inbox**.
4. No seu painel: **Configurações** → "Configuração mais fácil do Instagram". Cole a chave e clique em **Salvar chave de API**.
5. Escolha o **Perfil do Zernio** e clique em **Salvar perfil e configurar webhook**.
6. Clique em **Conectar outra conta do Instagram**. Na tela oficial, entre com a conta do teste e autorize.
7. De volta às Configurações, clique em **Usar no OpenReply** ao lado da conta.

**Não crie automações dentro do Zernio:** as respostas sairiam em dobro.

## 5. Testes

Em **Campanhas** → **Nova campanha**:

- palavra-chave `TESTE`, em **qualquer publicação ou reel**;
- ligue a resposta pública na publicação;
- ligue **também responder quando alguém enviar uma DM**;
- ligue a **DM de abertura**, com um texto de botão;
- adicione um link;
- deixe desligada a exigência de seguir (o texto padrão dela fala do projeto de origem).

Use a **segunda conta**:

| # | Faça | Esperado | Resultado |
|---|---|---|---|
| 1 | Comente `TESTE` | Resposta pública e direct em segundos | |
| 2 | Se o 1 falhar, espere 16 min | Chega pela varredura automática | |
| 3 | Toque no botão do direct recebido | Chega a mensagem com o link | |
| 4 | Mande `TESTE` no direct | Resposta no direct | |
| 5 | Responda `TESTE` a um story | Resposta no direct | |
| 6 | Mande `bom dia` | Nada acontece | |

A campanha responde uma vez só a cada comentário: para repetir o teste 1, faça um comentário novo.

Veja o motivo de cada falha em **Logs de DMs** e **Diagnóstico**.

## 6. O que fazer com o resultado

- **Tudo certo:** construo o cadastro de vários negócios e o link para o sócio.
- **Só o 1 falhou:** seguimos; comentários terão até 15 minutos de atraso.
- **3, 4 ou 5 falharam:** me mande o texto do erro em **Logs de DMs**, ou diga que nada apareceu. Vemos se é a configuração, o Zernio ou o Instagram antes de gastar com mais contas.

## Referências

- [Conexão pelo Zernio](zernio.md), em inglês.
- [App próprio na Meta](setup.md#the-meta-app), em inglês. Será testado depois, com a terceira conta.
