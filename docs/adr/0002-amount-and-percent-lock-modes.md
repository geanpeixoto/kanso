---
status: accepted
---

# Amount and Percentage Lock Modes on Buckets

Replaced the boolean `Locked` flag (ADR-0001) with a mutually exclusive three-state `LockMode` (`none | amount | percent`) on each `Bucket`. Locking `amount` preserves the exact monetary value in integer cents when `TotalIncome` changes (ideal for fixed bills), while locking `percent` stores `lockedPercent` and scales the bucket proportionally when `TotalIncome` changes (ideal for savings or travel goals); both modes protect the bucket from edits to other buckets while still allowing direct edits.

## Considered Options

- **Two independent booleans (`lockAmount` and `lockPercent`)**: Rejected because locking both simultaneously makes any change to `TotalIncome` mathematically impossible.
- **Recomputing percentage from rounded cents on each income change**: Rejected because toggling an `IncomeSource` on and off would accumulate rounding drift; storing `lockedPercent` preserves exact round-trips.
