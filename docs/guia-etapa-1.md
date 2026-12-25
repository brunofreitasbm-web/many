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
| Railway | US$ 5/mês, com US$ 5 de uso incluídos; o que passar é cobrado |
| Vercel | O plano gratuito não permite uso comercial; para os negócios, use um plano pago |
| Brevo | Sua conta atual |

Preços consultados em 25/12/2026.

## Andamento (25/12/2026)

| Item | Situação |
|---|---|
| Código na `main` | Feito |
| Projeto `many` na Vercel, ligado ao repositório | Feito, ainda não publicado |
| `NEXTAUTH_URL` e `COMMENT_DM_MAX_PER_HOUR` na Vercel | Feito |
| Demais variáveis (passo 3) | Falta |
| Banco, fila e processo de envio no Railway (passo 1) | Falta: conectar o Railway ao assistente ou criar à mão |
| Repositório privado | Falta, feito à mão no GitHub |
| Conta no Zernio e conexão (passo 4) | Falta |
| Proteção de acesso da Vercel | Conferir depois da primeira publicação: pode barrar o Zernio |

O passo 2 já está feito. Até o banco existir, é normal a publicação na Vercel falhar.

## 0. Preparar a conta do Instagram

- [ ] Conta **Profissional** (Comercial ou Criador de conteúdo) e **pública**.
- [ ] Se já usou ManyChat ou parecido, desconecte por lá.
- [ ] Se ligou o **Meta Business Agent** nesta conta, desligue.
- [ ] Tenha uma segunda conta do Instagram para fazer os testes.

**Saiba antes:** ao conectar, o Zernio copia o histórico recente de directs da conta (até 500 conversas).

## 1. Railway: banco, fila e envio

1. Crie um projeto em [railway.com](https://railway.com).
2. Adicione **PostgreSQL** e **Redis** (New → Database).
3. Adicione o repositório `many` (New → GitHub Repo). Este é o processo de envio.
4. Nas configurações dele:
   - Build Command: `npm run db:generate`
   - Start Command: `npm run worker`
   - Branch: a que contém este código (`main`, depois que o PR for aceito).

## 2. Vercel: o painel

1. Importe o repositório `many` como projeto novo.
2. Anote o endereço gerado, por exemplo `https://SEU-APP.vercel.app`.

## 3. Variáveis

Preencha **nos dois lugares** (Vercel e o processo de envio no Railway):

| Variável | Valor |
|---|---|
| `NEXTAUTH_URL` | `https://SEU-APP.vercel.app`, sem barra no final |
| `NEXTAUTH_SECRET` | senha aleatória longa |
| `ENCRYPTION_KEY` | 64 caracteres hexadecimais. **Idêntica nos dois lugares** |
| `CRON_SECRET` | outra senha aleatória |
| `DATABASE_URL` | Railway: endereço interno. Vercel: `DATABASE_PUBLIC_URL` |
| `REDIS_URL` | Railway: endereço interno. Vercel: `REDIS_PUBLIC_URL` |
| `ALLOWED_EMAILS` | **seu e-mail. Obrigatória:** sem ela, qualquer pessoa entra no painel |
| `EMAIL_SERVER` | endereço SMTP do Brevo (abaixo) |
| `EMAIL_FROM` | remetente verificado no Brevo |
| `COMMENT_DM_MAX_PER_HOUR` | `90` |

Nenhuma variável da Meta é necessária. A chave do Zernio é colada no painel, no passo 4.

Para gerar senhas: o gerador do seu gerenciador de senhas serve. Para `ENCRYPTION_KEY`, use somente os caracteres `0-9` e `a-f`, 64 no total.

**Brevo:** em SMTP & API → SMTP, copie o login e a chave SMTP. O formato é:

```
smtp://LOGIN:CHAVE@smtp-relay.brevo.com:587
```

No login, troque `@` por `%40`.

Depois de preencher, publique de novo na Vercel: ela cria as tabelas do banco. Só então reinicie o processo de envio no Railway.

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
| 2 | Se o 1 falhar, espere 6 min | Chega pela varredura automática | |
| 3 | Toque no botão do direct recebido | Chega a mensagem com o link | |
| 4 | Mande `TESTE` no direct | Resposta no direct | |
| 5 | Responda `TESTE` a um story | Resposta no direct | |
| 6 | Mande `bom dia` | Nada acontece | |

A campanha responde uma vez só a cada comentário: para repetir o teste 1, faça um comentário novo.

Veja o motivo de cada falha em **Logs de DMs** e **Diagnóstico**.

## 6. O que fazer com o resultado

- **Tudo certo:** construo o cadastro de vários negócios e o link para o sócio.
- **Só o 1 falhou:** seguimos; comentários terão até 5 minutos de atraso.
- **3, 4 ou 5 falharam:** me mande o texto do erro em **Logs de DMs**, ou diga que nada apareceu. Vemos se é a configuração, o Zernio ou o Instagram antes de gastar com mais contas.

## Referências

- [Conexão pelo Zernio](zernio.md), em inglês.
- [App próprio na Meta](setup.md#the-meta-app), em inglês. Será testado depois, com a terceira conta.
