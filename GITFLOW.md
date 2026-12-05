# Git Flow do GM Stream

A `main` guarda sempre a **versão final**: só entra nela o que já foi testado e aprovado.

## Branches

| Branch | Para que serve | De onde sai | Para onde vai |
|---|---|---|---|
| `main` | Versão final, a que está em uso nas lives. Cada entrada é uma versão aprovada. | — | — |
| `homolog` | Versão em teste. O instalador de teste sai daqui e é testado numa live ou no PC. | `develop` | `main` (quando aprovada) |
| `develop` | Junta as funções prontas que ainda não foram testadas juntas. | `main` (no começo) | `homolog` |
| `feature/<nome>` | Uma função ou mudança nova (ex.: `feature/playlist-spotify`). | `develop` | `develop` |
| `hotfix/<nome>` | Correção urgente de algo quebrado na versão final. | `main` | `main` e `develop` |

## Fluxo

```mermaid
gitGraph
  commit id: "0.56.0"
  branch develop
  branch homolog
  checkout develop
  branch feature/nova-funcao
  commit id: "nova função"
  checkout develop
  merge feature/nova-funcao
  commit id: "versão 0.57.0"
  checkout homolog
  merge develop id: "teste 0.57.0"
  checkout main
  merge homolog id: "0.57.0 aprovada"
  checkout develop
  merge main
```

1. **Pedido novo:** sai uma `feature/<nome>` da `develop`, com o código, os testes e a documentação (README, Novidades, contexto).
2. **Função pronta:** a feature entra na `develop` (merge sem fast-forward, para ficar registrado) e a branch da feature é apagada.
3. **Para testar:** a `develop` entra na `homolog` com a versão nova no `package.json`. O instalador gerado da `homolog` vai para a pasta Downloads para teste.
4. **Aprovou** (a alexa diz que está tudo certo): a `homolog` entra na `main`. A `main` passa a ter a versão final.
5. **Deu problema no teste:** a correção é feita numa feature nova (ou direto na `develop`) e volta para a `homolog`. A `main` não muda.
6. **Correção urgente na versão final:** `hotfix/<nome>` sai da `main`, entra na `main` e também na `develop`.

## Regras

- Ninguém faz commit direto na `main`: ela só recebe merge da `homolog` (ou de um hotfix).
- A versão (`package.json`) sobe quando a `develop` vai para a `homolog`.
- Cada merge na `main` é uma versão final, com o número da versão na mensagem.
- Proteger a `main` no GitHub (opcional, feito pelo site): Settings > Branches > Add branch protection rule > `main` > marcar "Require a pull request before merging".
