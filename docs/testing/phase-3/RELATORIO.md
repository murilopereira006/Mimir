# Relatório da fase 3: servidor e sincronização

Data: 29/12/2026. Branch: `claude/phase3-server-sync` (parte da fase 2). Sem push, merge, publicação ou instalação no homelab.

## O que foi entregue

- Servidor (Bun, Elysia, PostgreSQL): contas, aparelhos, revogação, envio e recebimento de mudanças, arquivos dos livros, catálogo de uma pasta compartilhada e métricas.
- Sincronização no app: fila offline, mesclagem por campo, conflito de comentário resolvido pelo usuário, lixeira, textos recuperados e download do livro ao abrir.
- Tela "Servidor" no Perfil, web e Android. O app continua inteiro sem servidor.
- Dockerfile, compose, HTTPS opcional com Caddy, backup diário, restauração e instruções em `infrastructure/docker/README.md`.

## Critérios de aceite

| Critério | Resultado | Como foi medido |
|---|---|---|
| Cinco propriedades do protocolo em 10.000 sequências | Passa (16 min) | Histórias aleatórias de dois aparelhos, com relógios errados em até um ano, contra as regras do servidor em memória (não contra o PostgreSQL) |
| Marca offline chega ao outro aparelho em até 10 s | Passa: 1,39 s entre dois navegadores; 1,58 s do S8 para o computador | No S8, o servidor foi parado e religado e o app voltou ao primeiro plano; o Wi-Fi não foi desligado |
| Aparelho revogado perde o acesso | Passa | E2E com dois navegadores |
| Backup restaurado em ambiente limpo | Passa: mesmas contagens de contas, itens, arquivos e aparelhos, mesmos SHA-256; 16 s | Segundo projeto compose, com dados de teste pequenos |
| Servidor desligado não impede a leitura | Passa por segundos a minutos; um dia inteiro não foi simulado | E2E com a API parada |

## Testes

- Unidade e integração: 73 testes mais o das propriedades.
- A primeira rodada de 10.000 falhou na sequência 7.819: uma exclusão recusada cuja resposta se perdia deixava a marca sem o trecho no aparelho. Corrigido, com teste de regressão; a segunda rodada passou.
- Navegador, sem servidor: 14 testes. Com o servidor real: 2 testes (`playwright.server.config.ts`).
- `tsc` sem erros. Biome com 12 avisos e o erro de formatação do `README.md` que já existia.
- Galaxy S8 (Android 9, WebView Chrome 131): importar, ler, toque longo, lápis, conectar, sincronizar nos dois sentidos, marcar sem servidor e reabrir o app depois de forçar o encerramento. A sessão sobrevive (Android Keystore).

## Medições

| Medida | Valor |
|---|---|
| Importar EPUB de teste pequeno no S8 | 0,96 s |
| Abrir o livro no S8 | 0,77 s |
| Entrar e sincronizar pela primeira vez no S8 (via USB) | 3,0 s |
| Comentário do computador até o S8 | 5,5 s |
| Abertura a frio do app no S8 | 1,44 s |
| APK de depuração | 11,3 MB |
| Imagem Docker do servidor | 240 MB |

Os tempos do S8 usam `adb reverse` pelo cabo, não a rede de casa. Memória, CPU e bateria não foram medidos.

## Decisões

Em `docs/decisions/0006-phase3-implementation.md`.

## Limitações conhecidas

- Ficaram de fora: perfil, cartão público e seguir pessoas; permissão por biblioteca; login por QR code; tela de administração; pasta vigiada e app instalável no computador; capa de livro ainda não baixado.
- Contas só são criadas pelo terminal.
- No app Android, o certificado precisa ser de uma autoridade pública: o certificado interno do Caddy não é aceito.
- No S8, o menu "Copiar / Selecionar tudo" do Android cobre o texto acima da seleção. A barra do Mimir não é coberta.
- Sobre o teste de propriedades, o armazenamento é em memória; o PostgreSQL é exercitado só pelos testes E2E.

## Não testado

- Tablet real, rede Wi-Fi, VPN e HTTPS a partir de um celular (o HTTPS do Caddy só foi conferido no próprio computador).
- Instalação no homelab.
- Leitor de tela nas telas novas.
- Atualização de um app com dados da fase 2 no aparelho (coberta só por teste automatizado da migração).

## Para instalar no homelab (depois, com sua autorização)

1. Quanto de memória e de SSD está livre?
2. O servidor vai para a VLAN 70?
3. Há IP público, ou a VPN será Tailscale?
4. Existe um segundo disco para os backups?
5. A pasta de livros via MergerFS e Samba precisa de teste de renomear arquivo.

## Recomendação

Próxima: instalar no homelab e usar alguns dias com celular e computador antes da fase 5 (narração).
