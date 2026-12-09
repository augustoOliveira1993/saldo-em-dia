# ADR 0009 — Aplicação central de autenticação

**Estado:** aceita.

## Contexto

O fluxo inicial deixava login, callback OIDC e logout dentro de `apps/web`. O requisito do monorepo é manter cadastro e autenticação em uma aplicação separada, com as demais aplicações consumindo a mesma sessão.

## Decisão

- Criar `apps/auth` como aplicação Next.js independente. Ela é dona das telas de entrada, início de login/cadastro, callback OIDC e logout global.
- Manter Keycloak como autoridade de credenciais e sessões SSO. Somente `apps/auth` usa o client OIDC `saldo-auth`; `apps/web` não executa o protocolo.
- Compartilhar o cookie cifrado HttpOnly `saldo.sid` usando `packages/auth`. O cookie carrega a sessão cifrada; somente os servidores confiáveis com `SESSION_PASSWORD` conseguem lê-la. O BFF de `apps/web` encaminha o access token à API, que continua validando assinatura, issuer, audience e JWKS.
- Validar `returnTo` contra `AUTH_ORIGIN`, `WEB_ORIGIN` e `AUTH_ALLOWED_ORIGINS`. O endpoint de logout aceita CORS apenas dessas origens.
- Em desenvolvimento, web e auth usam `localhost` em portas distintas, e o cookie é host-only para esse domínio. Em produção, aplicações em subdomínios comuns configuram `SESSION_COOKIE_DOMAIN` para o domínio pai, HTTPS e o mesmo `SESSION_PASSWORD` somente nos servidores confiáveis.

## Consequências

- A configuração local usa web em `localhost:3000`, auth em `localhost:3003` e Keycloak em `localhost:8080`. A porta `3002` já pertence a outro projeto nesta máquina.
- O primeiro acesso autenticado continua criando/atualizando a conta na API e leva ao onboarding se a pessoa não tiver espaço financeiro.
- Aplicações que compartilham a sessão precisam estar sob o domínio configurado e ser confiáveis para acessar o cookie/token. Aplicações em domínios independentes ou com limites de confiança diferentes devem usar clients OIDC próprios no mesmo realm do Keycloak.
- Alterações na configuração versionada do realm precisam ser aplicadas ao Keycloak persistido pela Admin API; `--import-realm` ignora realms que já existem.
