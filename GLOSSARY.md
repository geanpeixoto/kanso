# Kanso

A personal and couple budget allocation domain for splitting monthly income across labeled buckets while keeping total allocations balanced.

## Language

**IncomeSource**:
A named monthly inflow of money (such as a partner's salary) that can be toggled active or inactive.
_Avoid_: Earning, revenue, paycheck

**TotalIncome**:
The sum of all currently active `IncomeSource` amounts for the month.
_Avoid_: Budget, total balance, net worth

**Bucket**:
A named allocation destination that holds a portion of `TotalIncome`, classified by `BucketKind` as either an expense ("Despesa") or a savings accumulation bucket ("Caixinha").
_Avoid_: Pot, category, envelope, jar

**BucketKind**:
The classification of a `Bucket` as either `expense` (monthly bills and spending, displayed as "Despesa") or `savings` (capital accumulation, displayed as "Caixinha").
_Avoid_: Type, group, section, tag

**LockMode**:
The protection mode on a `Bucket` with four mutually exclusive states: `none` (absorbs automatic redistribution), `amount` (freezes the absolute monetary value in cents when other `Bucket`s or `TotalIncome` change), `percent` (freezes the percentage share of `TotalIncome` so its monetary value scales automatically when `TotalIncome` changes), or `formula` (derives the monetary value dynamically from a `Formula` without allowing direct manual value edits or formula-to-formula chains). Direct edits to a `Bucket` remain allowed in `none`, `amount`, and `percent` modes.
_Avoid_: Locked, pinned, frozen, fixed

**Formula**:
A spreadsheet-style arithmetic expression (`+`, `-`, `*`, `/`, parentheses) containing stable-ID references to entries in an `AllocationPlan` (a `Bucket`, an `IncomeSource`, or an aggregate total for expenses, savings, or `TotalIncome`), displayed and edited as `@` tokens.
_Avoid_: Rule, script, macro, equation

**SavingsProjection**:
The capital accumulation parameters attached to a `Bucket` — initial balance, annual compound yield rate, and an optional target goal (fixed monetary value or `Formula`) — used to simulate future balance growth for `savings` buckets.
_Avoid_: Forecast, investment plan, simulation config

**ProjectionHorizon**:
The number of months over which `SavingsProjection` simulations are evaluated.
_Avoid_: Window, term, timeframe

**AllocationPlan**:
The complete set of `IncomeSource` entries and `Bucket` entries whose allocated amounts always sum to `TotalIncome`.
_Avoid_: Spreadsheet, budget sheet, profile
