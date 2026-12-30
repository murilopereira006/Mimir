# Fundamentos P0 no app: relatório

Data: 29/12/2026. Branch `claude/p0-app` (a partir da `main` local), sem push.

## Feito
- Identidade: ids de obra, edição e arquivo mantidos como permanentes; novas tabelas de origem (`sources`,
  `file_origins`) e de cópia local (`local_copies`), migração 4, não destrutiva.
- Vários servidores com sessões isoladas; só o escolhido recebe anotações; livro de outro servidor não é
  repassado.
- Telas: servidores, adicionar, testar, renomear, sair, remover, bibliotecas, membros, convites (criar, ver,
  aceitar, recusar, revogar, criar conta), sair da biblioteca, filtro por origem, baixar de uma origem,
  remover a cópia local.
- Servidor retirado deste repositório (agora no Mimir-server); `packages/sync` virou `sync-client`.
- Contratos: `PublicationStorage` (em uso) e narração (só tipos).

## Testes
- Unidade, incluindo 60 sequências de sincronização: 80 passam.
- Navegador: 16 passam (14 de leitura e anotações, 2 das telas de servidor com API simulada).
- Contra o Mimir-server em Docker (branch dele): 3 passam (dois aparelhos, servidor desligado, convite e
  revogação). Marcação offline chegou ao outro aparelho em 4,4 s (antes 1,3 a 2,9 s; limite 10 s).
- Typecheck limpo; lint sem erros, 12 avisos que já existiam; build web e APK debug gerados.
- Falhas preexistentes: nenhuma nos testes; só os 12 avisos de lint.

## Medidas
- Pré-cache web: 2153 KiB antes, 2173 KiB depois. APK debug: 11,3 MB.

## S8 (Android 9)
- APK instalado por cima da versão anterior: livro, posição de leitura, 2 marcações e o comentário
  continuam; a conexão antiga aparece na lista de servidores, marcada para guardar as anotações; o livro
  abre. Início a frio em 1,4 s.
- Visto de passagem, anterior a esta entrega: um percentual vindo da sincronização pode aparecer com três
  casas (4,219%) até o livro ser aberto.

## Não validado
- No S8, sessão autenticada depois da atualização e cofre com vários servidores (o servidor de teste não
  existe mais).
- Dois servidores reais ao mesmo tempo; leitor de tela.
- O ensaio longo de 10.000 sequências não foi repetido.

## Limitações
- Outro aparelho não sabe que um livro veio de um servidor de terceiros; lá o download pelo servidor pessoal
  falha até você adicioná-lo pela biblioteca.
- Depois de trocar o servidor das anotações, livros baixados do anterior não sobem para o novo.
- Na web há um só servidor. Sem preferências de download e sem enviar livros para uma biblioteca pelo app.

## Próximo passo recomendado
Testar a atualização no S8 (os dados atuais devem permanecer) e depois instalar o servidor no homelab (P1).
