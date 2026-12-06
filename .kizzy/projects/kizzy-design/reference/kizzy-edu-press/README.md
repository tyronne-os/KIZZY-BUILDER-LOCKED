# Kizzy Edu Press: reference from Kizzi Design

Added 2026-12-01 (Central). TJ's demo of how the site should look. Kizzi Design's own work, kept as the reference for upcoming pages.

- `kizzy-edu-mockup.png`: the full mockup (gold Kizzy | EDU header, crest, tablet with 9 Press covers, gold pagination).
- `kizzy-edu-library.dc.html`: the source prototype. Its data holds three sets of example covers for upcoming shelves:
  language models (`M`), image and video models (`P2`), voice models (`P3`). These are examples, not models we run.
- `model-library.dc.html`: an earlier model library layout from the same set.
- `support.js`: the prototype runtime those two files need to open in a browser.

The live page is `web/kizzy-edu.html`, which shows only the models on the shelf. Cover designs live in
`web/kizzy-edu-covers.json`: one design per model family; only the size changes between editions.
To bring an example cover to life, add its family to that file when the model lands on the shelf.
