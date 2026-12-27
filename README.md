# healthlink-workflows

Starter Render Workflow (TypeScript) demonstrating:

- **Durable flow** `researchAgent` with checkpointed `ctx.step` calls
- **Retries** configured per step and on the invoked task
- **Durable sleep** (`ctx.sleep("10s")`) that suspends without holding compute
- **Task invocation** (`ctx.invoke(analyzeSources, ...)`) on isolated compute, returning its task run ID
- **Catchable `StepError` fallback** when analysis fails for good (try topic `"flaky demo"`)
- Zero-key deterministic mode; switches to `model-ready` when `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` is set

## Local development

```bash
npm install
npm run typecheck && npm run build
render workflows dev -- npx tsx src/main.ts
```

In another terminal:

```bash
render workflows flows list --local -o text
render workflows start researchAgent --local --input='["render workflows"]' -o json
render workflows tasks runs show <run-id> --local -o json
RENDER_USE_LOCAL_DEV=true npx tsx src/client.ts "render workflows"
```

## Deploy

```bash
render workflows create \
  --name healthlink-workflows \
  --repo . \
  --branch main \
  --region singapore \
  --runtime node \
  --build-command "npm install --include=dev && npm run build" \
  --run-command "npm run workflows:start" \
  --confirm \
  -o json
```

Trigger a live run:

```bash
render workflows flows runs start healthlink-workflows/researchAgent --input='["render workflows"]' -o json
```
