# Kanso

Calculadora simples de distribuição de orçamento por **caixinhas** (React + TypeScript + TanStack Start). Altere qualquer valor ou percentual e as demais caixinhas livres se reequilibram automaticamente mantendo 100% da renda alocada.

Produção: https://geanpeixoto.github.io/kanso/

## Recursos

- **Fontes de renda editáveis** com chave de ativo/inativo para simular cenários.
- **Redistribuição proporcional exata** em centavos inteiros (*largest remainder*), sem deriva de arredondamento.
- **Bloqueio individual por valor (R$) ou porcentagem (%)** direto nos inputs (travar um desbloqueia o outro).
- **Resumo lateral fixo** com barra empilhada proporcional e projeção anual (`×12`) por caixinha.
- **Reordenação por drag-and-drop** e **paleta de 16 cores** sinalizando cores já utilizadas.
- **Separação entre Despesas e Caixinhas** no mesmo pool de 100% da renda, com subtotais por grupo e movimentação por drag-and-drop ou menu.
- **Projeções de acúmulo (`/projecoes`)** para cada caixinha com saldo inicial, juros compostos (% a.a.), meta opcional (fixa ou calculada por fórmula, ex.: `@Despesas*6`), horizonte configurável e simulação de cenários de renda.
- **Valores calculados por fórmula** estilo planilha (`@GastosLivres*1.5`, `@RendaPrincipal*0.1+200`, `@Despesas*6`) com autocomplete de `@`, vínculo por ID estável (seguro contra renomeações) e equilíbrio automático no pool de 100%.
- **Persistência automática** em `localStorage`.
- **Backup** pelo botão no cabeçalho: exportar/importar JSON e, opcionalmente, salvar/restaurar no Google Drive (pasta oculta do app, escopo `drive.appdata`).

## Desenvolvimento

```bash
pnpm install
pnpm dev
```

### Backup no Google Drive

Copie `.env.example` para `.env.local` e preencha `VITE_GOOGLE_CLIENT_ID` com um client ID OAuth Web (Google Cloud Console, com a Drive API ativada e a origem do app em "Authorized JavaScript origins"). Sem a variável, a seção do Drive fica oculta e o backup em JSON continua funcionando. No deploy, defina `VITE_GOOGLE_CLIENT_ID` em Settings > Variables do repositório.

### Scripts

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Documentação de domínio

- [GLOSSARY.md](./GLOSSARY.md)
- [ADR-0001](./docs/adr/0001-absolute-lock-and-proportional-redistribution.md)
- [ADR-0002](./docs/adr/0002-amount-and-percent-lock-modes.md)
- [ADR-0003](./docs/adr/0003-bucket-kinds-and-savings-projections.md)
- [ADR-0004](./docs/adr/0004-calculated-values-and-formulas.md)
