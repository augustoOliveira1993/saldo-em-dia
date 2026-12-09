# ADR 0008 — Provedor central de identidade Keycloak

**Estado:** aceita; arquitetura de integração complementada pelo ADR 0009.

## Contexto

O monorepo precisa oferecer cadastro e login separados da aplicação financeira e manter um provedor de identidade próprio, sem armazenar senhas financeiras na aplicação.

## Decisão

- Usar Keycloak como provedor OIDC central, com o realm `saldo-em-dia`.
- Executar o Keycloak local em `127.0.0.1:8080` e persistir sua configuração em um PostgreSQL e volume próprios, sem compartilhar o banco financeiro.
- Habilitar autorregistro no realm. O client central `saldo-auth` usa Authorization Code, cliente confidencial e PKCE S256; os escopos `profile` e `email` entregam as claims do perfil, e `saldo-api-audience` emite `saldo-api` no access token.
- Manter Keycloak como emissor de identidade e concentrar login, cadastro, callback e logout em `apps/auth`. O modelo de sessão compartilhada entre as aplicações está detalhado no ADR 0009.
- Validar na API a assinatura via JWKS, issuer e audience. A primeira chamada autenticada cria/atualiza a conta pelo par issuer/subject; sem espaço vinculado, a aplicação direciona a pessoa ao onboarding existente.
- Permitir HTTP apenas para issuer loopback em desenvolvimento. Produção continua exigindo HTTPS e OIDC.

## Consequências

- O `pnpm infra:auth:up` inicia apenas o PostgreSQL de identidade e o Keycloak. As configurações iniciais são importadas quando o realm ainda não existe; alterações futuras no JSON versionado precisam ser aplicadas também no realm persistido.
- O Keycloak usa `start-dev` somente no ambiente local. Produção precisa usar hostname público estável, TLS, modo de produção, credenciais gerenciadas, política de backup e SMTP para verificação de e-mail e recuperação de senha.
- O `apps/auth` é a única aplicação OIDC client ativa. O client antigo `saldo-web` permanece no realm durante a transição para permitir rollback.
- Contas do Keycloak não recebem automaticamente acesso a espaços financeiros de outra pessoa. O primeiro acesso cria o perfil e abre o onboarding; compartilhamento exige vínculo/convite no domínio financeiro.
