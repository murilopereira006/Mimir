# ADR 0008: HTTP sem criptografia somente na rede local

Data: 29/12/2026. Estado: aplicado; o Murilo pediu a liberação "com segurança, como outros apps fazem".

## Contexto
Um servidor em casa costuma ser acessado por `http://IP:porta`. O Android bloqueia texto claro por padrão,
e o arquivo de configuração de rede só descreve nomes e endereços um a um, não faixas. Outros apps auto
hospedados aceitam HTTP; o Home Assistant pede que a pessoa escolha o nível de segurança.

## Decisão
| Regra | Motivo |
|---|---|
| HTTPS em qualquer endereço; HTTP só para este aparelho ou IP privado (10/8, 172.16/12, 192.168/16, 169.254/16, fc00::/7) | O próprio endereço prova que o destino é local |
| Nomes nunca bastam para HTTP, nem `.local` | Um nome pode apontar para qualquer lugar |
| Aviso e aceite, por endereço, antes de enviar senha ou código de convite | A pessoa decide sabendo o risco |
| Endereços com HTTP ficam marcados como "Sem criptografia" | O risco continua depois do login |
| Antes de enviar o token de sessão por HTTP, o `serverId` é conferido | Em outra rede, o mesmo IP pode ser outra máquina |
| Redirecionamentos continuam recusados | Levariam o token a outro lugar |
| `ACCESS_LOCAL_NETWORK` pedido só para endereço local | Exigência do Android 17 |

A regra vale no código do app (`packages/sync-client/src/address.ts`). O Android passa a permitir texto
claro e conteúdo misto no WebView, porque não consegue expressar as faixas.

## Limites
- Quem está na mesma rede lê senha, tokens, anotações e livros. Só HTTPS resolve.
- O `serverId` é público: não detém um impostor que o copie, apenas o engano entre redes.
- O token de acesso já em uso só é reconferido quando o aparelho volta a ficar online ou ele expira.
- O CGNAT do Tailscale (100.64/10) não entra: use HTTPS com ele.
- A proteção do sistema contra texto claro deixa de existir no app; um pedido novo de rede precisa passar
  por `normalizeAddress`.

## Fontes
- https://developer.android.com/privacy-and-security/security-config
- https://developer.android.com/privacy-and-security/risks/cleartext-communications
- https://developer.android.com/privacy-and-security/local-network-permission
- https://companion.home-assistant.io/docs/getting_started/connection-security-level/
