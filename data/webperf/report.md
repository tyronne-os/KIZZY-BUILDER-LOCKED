# Web performance — 2026-12-02_0521 CST

Base http://127.0.0.1:8099. Budgets: performance 80+, LCP < 2500 ms, CLS < 0.1, TBT < 300 ms.

| Page | Performance | Accessibility | Best practices | LCP ms | CLS | TBT ms |
|---|---|---|---|---|---|---|
| index.html | 24 | 96 | 96 | 2265 | 0.44 | 909 |
| on-site.html | 75 | 93 | 96 | 1656 | 0.23 | 0 |
| classroom.html | 54 | 93 | 96 | 5560 | 0.311 | 76 |
| kizzy-edu.html | 69 | 93 | 96 | 5409 | 0.051 | 11 |
| shelf.html | 74 | 81 | 96 | 939 | 0 | 579 |
| dr-jekyll.html | 38 | 95 | 96 | 6506 | 0.645 | 288 |
| krewe.html | 87 | 100 | 96 | 1358 | 0.022 | 176 |

## Over budget

- index.html: performance 24 < 80
- index.html: CLS 0.44 >= 0.1
- index.html: TBT 909 ms >= 300 ms
- on-site.html: performance 75 < 80
- on-site.html: CLS 0.23 >= 0.1
- classroom.html: performance 54 < 80
- classroom.html: LCP 5560 ms >= 2500 ms
- classroom.html: CLS 0.311 >= 0.1
- kizzy-edu.html: performance 69 < 80
- kizzy-edu.html: LCP 5409 ms >= 2500 ms
- shelf.html: performance 74 < 80
- shelf.html: TBT 579 ms >= 300 ms
- dr-jekyll.html: performance 38 < 80
- dr-jekyll.html: LCP 6506 ms >= 2500 ms
- dr-jekyll.html: CLS 0.645 >= 0.1
