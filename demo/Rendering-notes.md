# RENDERING-NOTES.md

## Task 3: Rendering strategy test results

| Route | Time in View Source? | Changes on refresh? | Works with JS off? |
|-------|----------------------|---------------------|--------------------|
| /csr  | No (only "Loading…" and a script) | Yes (browser's clock) | No (stuck on "Loading…") |
| /ssr  | Yes | Yes (new time on every request) | Yes |
| /ssg  | Yes | No (fixed at build time) | Yes |
| /isr  | Yes | Only after 5+ seconds, on the next request | Yes |

**Explanation:**
CSR fails with JavaScript off because the server sends an empty shell and the browser builds the page. SSR, SSG and ISR work because the server already sent finished HTML. SSR regenerates on every request, SSG never regenerates until rebuilt, and ISR regenerates at most once every 5 seconds.

