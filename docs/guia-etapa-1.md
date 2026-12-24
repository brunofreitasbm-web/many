# Guia da etapa 1: colocar no ar e testar uma conta

**Objetivo:** descobrir se a Meta entrega comentários e directs para o nosso app sem revisão formal. Só depois disso a IA é programada.

**Regras**
- Senhas e chaves vão direto nos painéis dos serviços. Nunca no chat nem no GitHub.
- Comece com **uma** conta: a de menor risco. Contas de sócios ficam para depois do acordo com eles.

## 0. Preparar a conta do Instagram

- [ ] Conta **Profissional** (Comercial ou Criador de conteúdo) e **pública**.
- [ ] Se já usou ManyChat ou parecido, desconecte por lá.
- [ ] Tenha uma segunda conta do Instagram para fazer os testes.

## 1. Railway: banco, fila e envio

Plano Hobby: US$ 5/mês, com US$ 5 de uso incluídos; o que passar é cobrado.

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

O plano gratuito da Vercel é para uso pessoal, não comercial. Para os negócios, use um plano pago.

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
| `META_GRAPH_API_VERSION` | `v25.0` |
| `META_APP_ID`, `META_LOGIN_CONFIG_ID`, `FACEBOOK_APP_SECRET` | vêm do passo 4 |
| `WEBHOOK_VERIFY_TOKEN` | senha aleatória; você a repete na Meta |

Para gerar senhas: o gerador do seu gerenciador de senhas serve. Para `ENCRYPTION_KEY`, use somente os caracteres `0-9` e `a-f`, 64 no total.

**Brevo:** em SMTP & API → SMTP, copie o login e a chave SMTP. O formato é:

```
smtp://LOGIN:CHAVE@smtp-relay.brevo.com:587
```

No login, troque `@` por `%40`.

Depois de preencher, publique de novo na Vercel: ela cria as tabelas do banco. Só então reinicie o processo de envio no Railway.

**Confira:** `https://SEU-APP.vercel.app/api/health` deve mostrar `"status":"ok"` e `"healthy":true`. Entre no painel com seu e-mail.

## 4. App na Meta

1. Em [developers.facebook.com/apps](https://developers.facebook.com/apps), crie um app do tipo **Business**.
2. Escolha o caso de uso de **gerenciar mensagens e conteúdo no Instagram**. Não escolha o de anúncios nem o de login com Facebook.
3. Abra **API setup with Unified login**. Se aparecer só "Instagram login", me avise: as variáveis mudam.
4. Crie uma configuração de login com `instagram_basic`, `instagram_manage_messages`, `instagram_manage_comments` e `instagram_manage_insights`.
5. Adicione ao app o produto **Facebook Login for Business**, edite **a mesma configuração** e inclua `business_management`. Sem isso, a conexão não encontra nenhuma conta.
6. Endereço de redirecionamento: `https://SEU-APP.vercel.app/api/instagram/callback`
7. Webhook:
   - Endereço: `https://SEU-APP.vercel.app/api/webhook`
   - Token: o valor de `WEBHOOK_VERIFY_TOKEN`
   - Campos: `comments`, `messages` e `messaging_postbacks`
8. Copie para a Vercel **e** o Railway, e publique de novo os dois:
   - ID da configuração → `META_LOGIN_CONFIG_ID`
   - App ID (App settings → Basic) → `META_APP_ID`
   - App secret (mesma tela) → `FACEBOOK_APP_SECRET`
9. Em App roles, convide como **testadoras** a conta do piloto e a segunda conta, a dos testes.
10. No Instagram, **aceite o convite** nas duas contas: Configurações → Apps e sites → Convites para teste.
11. Em App settings → Basic, informe os endereços `/privacy`, `/terms` e `/data-deletion` do seu app. Leia essas páginas antes: são os textos padrão do OpenReply.
12. **Publique o app.** Sem isso, a Meta não envia eventos reais.

## 5. Conectar

No painel: Configurações → Conectar Instagram. Na tela da Meta, marque **somente a conta do piloto**: todas as contas marcadas entram no mesmo negócio.

## 6. Testes

Crie uma campanha com a palavra `TESTE`, em qualquer post, com resposta pública, botão de link e disparo também por direct. Use a **segunda conta**.

| # | Faça | Esperado | Resultado |
|---|---|---|---|
| 1 | Comente `TESTE` | Resposta pública e direct em segundos | |
| 2 | Se o 1 falhar, espere 6 min | Chega pela varredura automática | |
| 3 | Mande `TESTE` no direct | Resposta no direct | |
| 4 | Responda `TESTE` a um story | Resposta no direct | |
| 5 | Toque no botão recebido | O link chega ou abre | |
| 6 | Mande `bom dia` | Nada acontece | |

Veja o motivo de cada falha em **Logs de DMs** e **Diagnóstico**.

## 7. O que fazer com o resultado

- **Tudo certo:** começamos a IA.
- **Só o 1 falhou:** seguimos; comentários terão até 5 minutos de atraso.
- **3, 4 ou 5 falharam:** é um resultado provável. Duas pessoas com app novo relataram o mesmo ([#138](https://github.com/diwennee/openreply/issues/138), [#141](https://github.com/diwennee/openreply/issues/141)): comentários chegam, directs e toques em botão não. As saídas, em ordem:
  1. **Consultar as conversas a cada poucos segundos.** Segundo os mesmos relatos, os directs aparecem na consulta mesmo sem aviso. Exige programar essa consulta.
  2. **Pedir a revisão da Meta.** Exige empresa registrada, vídeo de demonstração e espera.
  3. **Zernio**, serviço pago que substitui o app próprio.
