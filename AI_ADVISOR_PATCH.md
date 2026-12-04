# Guardian AI – Catalog tools upgrade

This patch is based on the supplied guardian-web-main ZIP. It keeps Spring Boot,
React, MySQL, Flyway, existing endpoints, and the existing server-side API keys.
It does not include new dependencies or database migrations.

## Apply and start

From repository root (Git Bash or PowerShell):

```sh
git apply --check guardian-ai-upgrade.patch
git apply guardian-ai-upgrade.patch
```

Use an absolute path to the patch if it is not in the repo root. Back up/commit
local changes first. Do not use `git reset --hard` to resolve conflicts.

For a Docker full-stack setup with `GEMINI_API_KEY` already configured:

```sh
docker compose --profile full up -d --build backend frontend
```

For local development restart the backend and the Vite dev server using the
existing setup. Existing MySQL data is retained. Check `/api/advisor/status`
for the configured provider (does not prove the remote API is reachable).

## Design

`AdvisorChatService` uses the new `AdvisorToolChat` when an AI provider is
configured. It passes the current product/store context and six recent turns to
an OpenAI-compatible tool-calling endpoint. `AdvisorTools` offers eight
read-only functions: searchProducts, getStoreProducts, getProductDetails,
checkStock, compareProducts, recommendProducts, getPromotions, findStores.
The backend executes allowed functions against the existing repositories and
services, not arbitrary SQL supplied by the model. Product cards are sourced
from the database; model text is still generative and should be reviewed.
The loop permits up to three tool rounds, six calls, four provider requests,
with a 12-second per-request read timeout and existing concurrency limit.
Provider errors fall back to existing local search or already retrieved cards.

Stock-only searches filter by positive inventory before ranking and limiting.
An unselected store is distinct from zero quantity; the existing data model
maps a missing inventory row at a selected store to zero. Stock is a snapshot
of the demo database, not live Guardian retail inventory. Results are capped
at six cards in tool chat, and three in legacy search. The frontend sends
previous catalog IDs in chat history and displays stock and add-to-cart actions.
No order, payment, user records, or arbitrary database write tool is exposed.
The existing checkout path still validates availability. A tool result can be
stale by checkout time.

## Verification on your machine

```sh
cd backend
mvn test
cd ../frontend
npm ci
npm run build
```

Try these prompts in the chat with Gemini configured:

1. `Gợi ý sữa tắm dưới 200k.`
2. Select a store, then `Sản phẩm hiện có của cửa hàng ấy.`
3. `Loại nào rẻ hơn?` (retain prior category and constraints).
4. `Sản phẩm đầu tiên có thành phần gì?`
5. `Cửa hàng nào còn sản phẩm này?`
6. `So sánh hai sản phẩm trên.`
7. `Có ưu đãi gì không?`
8. Clear selected store and ask for inventory of that store (expect a question
   or store selection prompt, not an invented quantity).
9. Search with a very low budget (expect empty result, no unrelated product).
10. Remove the API key or use a test rate-limited provider; verify fallback.

The patch includes mocked Java tests for tool protocol, bounded read-only
access, price/stock filtering before ranking, and provider errors. Live Gemini
compatibility and actual DB integration still need local verification.

## Rollback

If you have not made subsequent edits to these files:

```sh
git apply -R --check guardian-ai-upgrade.patch
git apply -R guardian-ai-upgrade.patch
```
