# Open failures

From the latest `npm run eval:agent` run (30 questions, version `78e092ae8f39`).

## Wrong behaviour (2)

| ID | Lang | Expected | Query | Problem |
|---|---|---|---|---|
| F19-08 | hi | KIT | संघवात | wrong chapter: jhva1:11, jsab1:11, jhva1:11 |
| F19-13 | hinglish | KIT | carbon compounds ka naming wala topic | expected a kit, got refusal (not_in_books) |

## Passed, but some claims unsupported (2)

| ID | Lang | Grounding | Query |
|---|---|---|---|
| F19-10 | hi | 0.92 | जेव विविधता |
| F19-15 | hinglish | 0.92 | sir partnership wala goodwill samjha do na |
