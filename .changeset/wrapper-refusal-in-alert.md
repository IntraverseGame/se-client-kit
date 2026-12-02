---
"@intraverse/se-client-wrapper": patch
---

A start the engine refuses with `SIGNED_START_FAILED` now shows the refusal in
its failure alert (W-81, W-42): first, on the alert's visible row, "The engine
refused this start:" with the code and the engine's detail as text, then "The
request could not be completed." and the reference as before. The refused
round, which reads idle, is not kept. Other alerts are unchanged.
