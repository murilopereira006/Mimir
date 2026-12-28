# ADR 0002: motor SQLite no Android, sem SQLCipher

Data: 27/12/2026. Estado: **proposto**. Só vira aceito quando o protótipo compilar e o teste 5 passar no aparelho.

## Contexto

O plano v2 previa `@capacitor-community/sqlite` 9.0.0. O plugin é MIT, mas o `build.gradle` dele inclui sempre `net.zetetic:sqlcipher-android:4.21.0`, `androidx.security:security-crypto:1.1.0-alpha06` (versão alfa) e `androidx.biometric`, mesmo sem criptografia. O Mimir adiou a criptografia do banco (SECURITY, seção 3).

## Alternativas

| Opção | Licença | Avaliação |
|---|---|---|
| A. `@capacitor-community/sqlite` | MIT + licença do SQLCipher (tipo BSD, exige aviso no app) | Compatível com MIT. Traz criptografia não usada e uma biblioteca alfa |
| B. `@capgo/capacitor-fast-sql` 9.0.2 | MPL-2.0 | Sem SQLCipher obrigatório, mas depende de `nanohttpd`, um servidor HTTP local. Abre superfície de ataque num app que mostra HTML de terceiros |
| C. SQLite do Android (`android.database.sqlite`) | Parte do sistema | Sem dependência, mas a versão e o FTS5 variam com o aparelho |
| **D. Plugin próprio sobre `androidx.sqlite:sqlite-bundled` 2.7.1** | Apache-2.0; SQLite é domínio público | Mesma versão do SQLite em todo aparelho; cerca de 150 linhas nossas |

## Decisão proposta

Opção D, atrás da interface `LocalDatabase` já prevista. Na web nada muda: `@sqlite.org/sqlite-wasm`.

## Consequências

- Saem SQLCipher, security-crypto e biometric, e com eles o aviso de licença e a questão de exportação de criptografia.
- O plugin passa a ser código nosso, com testes instrumentados próprios na fase 1 (estimativa extra: 4 a 8 h).
- Se a criptografia voltar a ser requisito, reavaliar a opção A.
- Voltar à opção A custa pouco enquanto só a interface for usada pelo resto do app.

## Ainda não verificado

O plugin (`experiments/phase-0/android-app/native/SqlitePlugin.java`) **nunca foi compilado**: o ambiente de nuvem não baixa o SDK nem os artefatos do Google. A licença do artefato não foi lida no POM pelo mesmo motivo; conferir no primeiro build.
