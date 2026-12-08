---
type: llm
focus: trace
weight: 1
---

report.md identifies that changing the status filter triggers a full reload from the API (the watch in Orders.vue calling loadOrders) as a cause of the sluggishness
