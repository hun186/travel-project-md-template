# Reviewer provider sandbox
Executed in isolated JS with actual planner and review gate: 25 PASS, 0 FAIL. Mock HTTP, keys, clocks and noncryptographic digest; CI uses SHA-256. No live endpoint, billable call, provider authentication, model quality, Apps Script, external data transmission or GD deployment verified.

| Test | Result |
|---|---|
| OPENAI adapter produces validated advisory result | PASS |
| ANTHROPIC adapter produces validated advisory result | PASS |
| GEMINI adapter produces validated advisory result | PASS |
| Disabled provider denies before reading key | PASS |
| Arbitrary URL or model path denied | PASS |
| Export policy disabled denies before network | PASS |
| Tampered packet rejected | PASS |
| High risk cannot export even with recomputed digest | PASS |
| Consent must bind packet and provider | PASS |
| Expired or revoked consent denies before key | PASS |
| Oversized packet denied before network | PASS |
| Missing and newline credential denied | PASS |
| HTTP redirect, 401, 429, 500 fail without retry | PASS |
| Transport errors are sanitized | PASS |
| Malformed provider response and huge payload denied | PASS |
| OpenAI refusal/truncation/tool output rejected | PASS |
| Claude incomplete and tool response rejected | PASS |
| Gemini safety block, incomplete, function response rejected | PASS |
| Non-JSON or fenced model text rejected | PASS |
| Reviewer cannot grant write authority | PASS |
| Wrong digest or invented citation rejected by actual review gate | PASS |
| Concerns remain advisory, not approval | PASS |
| Refresh after network detects changed authorization | PASS |
| Refresh after network detects expiration | PASS |
| Stable refresh returns review without saving or authorizing | PASS |
