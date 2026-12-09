# ADR 0003 — OIDC e demonstração local

**Estado:** aceita com decisão de provedor pendente.

## Contexto

O plano prefere OIDC, mas não escolhe um provedor. O MVP precisa ser executável localmente sem simular identidade em produção.

## Decisão

Implementar Authorization Code com PKCE por meio de openid-client, sessão cifrada em cookie HttpOnly com iron-session no BFF, token mantido no servidor e validação JWT por issuer, audience e JWKS na API. O modo demo é permitido apenas em NODE_ENV diferente de production e não pode iniciar em production.

## Consequências

- O desenvolvimento local funciona sem credenciais OIDC.
- A implantação real exige issuer, JWKS, audience, client ID/secret, URL de callback e configuração do provedor para emitir access token JWT dirigido à API.
- MFA, revogação de sessão e política de retenção dependem do provedor e da decisão de hospedagem.
