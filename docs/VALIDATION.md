# Validation

Last validation run: 2026-06-30.

## Commands

```text
npm run check
PASS

npm run build
PASS
vite v7.3.6 built production assets successfully.

npm run test
PASS
PASS: 10 / 10
FAIL: 0 / 10

npm run test:e2e
PASS
SUMMARY:
PASS: 5 / 5
FAIL: 0 / 5

CI_MODE=true npm run test:e2e
PASS
SUMMARY:
PASS: 7 / 7
FAIL: 0 / 7
```

## Notes

- The browser e2e uses Puppeteer and the local Chrome executable.
- A stale empty local `node_modules/puppeteer` directory from an earlier interrupted install was repaired before the final `CI_MODE=true` run.
- `node_modules/` and `dist/` are ignored and are not intended for commit.
