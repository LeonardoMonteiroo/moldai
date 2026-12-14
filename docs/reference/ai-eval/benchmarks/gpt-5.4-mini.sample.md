# AI eval report

Baseline: **openai:gpt-5.4-mini** — generated 2026-12-14T22:55:19.023Z

This is a measurement, not a gate — see docs/decisions/generation-flow.md's
own note that a prompt/schema change ships on inspection alone today. Compare
this file's numbers against the previous commit's before trusting a change
made things better.

## Runtime economics

- Calls: **14**; errors: **0**; repaired: **0**
- Average latency: **1151 ms**
- Tokens: **101.468 input** + **1.078 output**
- Estimated cost: **$0.080952**


## Generation (10 cases)

- Decision accuracy: **80.0%**
- Field accuracy (apply cases only): **100.0%** (12 fields checked)
- Draft-success rate (applies, drafts, seamCheck empty): **100.0%** (5 applicable)

### Decision confusion (rows = expected, columns = actual)

| expected \ actual | apply | ask | decline | explain |
| --- | --- | --- | --- | --- |
| apply | 5 | 0 | 0 | 0 |
| ask | 2 | 1 | 0 | 0 |
| decline | 0 | 0 | 1 | 0 |
| explain | 0 | 0 | 0 | 1 |

### Per-case detail

| case | expected | actual | pass | failed fields | draft ok |
| --- | --- | --- | --- | --- | --- |
| blouse-v-long | apply | apply | ✅ | — | ✅ |
| dress-half-circle-length | apply | apply | ✅ | — | ✅ |
| skirt-seam-allowance | apply | apply | ✅ | — | ✅ |
| tshirt-high-stretch | apply | apply | ✅ | — | ✅ |
| trousers-social | apply | apply | ✅ | — | ✅ |
| ask-underspecified | ask | ask | ✅ | — | — |
| ask-blouse-bare | ask | apply | ❌ | — | — |
| ask-trousers-bare | ask | apply | ❌ | — | — |
| decline-jacket | decline | decline | ✅ | — | — |
| explain-dart | explain | explain | ✅ | — | — |

## Editing (2 cases)

- Change accuracy (every expected field moved): **100.0%**
- Collateral-change rate (an unrelated field moved too): **0.0%**

### Per-case detail

| case | changed as expected | collateral |
| --- | --- | --- |
| edit-dress-skirt-length | ✅ | — |
| edit-tshirt-sleeve | ✅ | — |


## Part scoping (issue 265): collateral drift, unscoped vs scoped

Same editing cases, same instructions -- the only difference is a resolved
`partScope` (the selected piece's own name) on the scoped run. This is the
number the honest caveat in issue 265's PR asks for: ChatGarment's
part-addressed training data is a training-data property, not yet a
demonstrated inference-time prompt effect for THIS prompt -- keep the
"# Scoped part" section only if the scoped row below actually beats the
unscoped one.

| | unscoped | scoped |
| --- | --- | --- |
| Change accuracy | 100.0% | 100.0% |
| Collateral-change rate | 0.0% | 0.0% |
