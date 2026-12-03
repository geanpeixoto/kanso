---
status: accepted
---

# Calculated Values via Spreadsheet-Style Formulas

Added `Formula` support for monthly `Bucket` allocations (as a fourth mutually exclusive `LockMode`, `formula`) and for `SavingsProjection` target goals. Formulas support simple arithmetic (`+`, `-`, `*`, `/`, parentheses) over stable-ID references to `Bucket`s, `IncomeSource`s, and aggregate totals (`@Despesas`, `@Caixinhas`, `@RendaTotal`), rendered and edited as `@Identificador` tokens with autocomplete. Monthly `Bucket` formulas forbid chaining (they may only reference non-formula entries and cannot reference their own `BucketKind` total), while `SavingsProjection` goals may reference any entry because they are read-only with respect to monthly allocation. When a `formula` `Bucket` references unlocked (`none`) `Bucket`s, redistribution solves the coupled pool together so all `Bucket`s still sum exactly to `TotalIncome`.

## Considered Options

- **Structured multiplier-only builder (`k × ref`)**: Rejected because real-world rules often combine references with fixed offsets or multiple terms (such as `@RendaPrincipal*0.1+200` or `(@Aluguel + @Condominio) * 0.5`).
- **Persisting raw `@Name` strings**: Rejected because renaming a `Bucket` or `IncomeSource` would silently break existing formulas; canonical ID placeholders preserve integrity across renames and render up-to-date `@` tokens automatically.
- **Allowing formula-to-formula chains in monthly `Bucket` allocations**: Rejected to keep allocation behavior predictable, prevent transitive cycles, and make coupled redistribution straightforward to reason about.
