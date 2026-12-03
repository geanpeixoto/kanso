---
status: accepted
---

# Unified Allocation Pool with BucketKind and Savings Projections

Separated `Bucket`s into `expense` ("Despesa") and `savings` ("Caixinha") via `BucketKind` while keeping both inside the same 100% `TotalIncome` redistribution pool. Each `Bucket` also carries optional `SavingsProjection` parameters (initial balance, annual yield rate, optional goal) evaluated over a `ProjectionHorizon` using equivalent monthly compounding `((1 + r_annual)^(1/12) - 1)` with end-of-month contributions and no separate tax or inflation inputs.

## Considered Options

- **Two-stage pool (deduct Expenses first, distribute 100% of surplus across Caixinhas)**: Rejected because variable expenses (such as daily spending or personal allowances) often act as shock absorbers alongside savings; keeping a single 100% pool preserves `LockMode` semantics and predictable redistribution across all unlocked items.
- **Separate `Expense` and `SavingsBucket` entity arrays**: Rejected because moving an item between Despesas and Caixinhas becomes a lossy cross-collection migration, whereas a single `Bucket` with `kind` preserves ordering, locks, color, and projection settings non-destructively.
- **Built-in tax (IR) and inflation fields in projections**: Rejected to keep the simulator simple and transparent; users can enter a net or real annual yield rate directly.
