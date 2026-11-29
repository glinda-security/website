# website

Source of the sites at [glinda.dev](https://glinda.dev): the Glinda landing page and one page each for its two open source engines, Toto and Dorothy.

> **Status: early concept.** The pages describe an idea, not a released product. The screens on them are built samples, not captures of running software.

## Three pages, one family

| Page | Folder | What it shows |
|---|---|---|
| Glinda, the platform | `/` | The finding in plain words, a simulated terminal, a report demo and slides |
| Toto, route discovery | `toto/` | An ASCII route tree that fills in as each source is read, the 200-is-not-a-page switch and a route map |
| Dorothy, checks that keep evidence | `dorothy/` | A simulated terminal run that prints what it saw and no verdict, three pinned stages (scope, passive checks, evidence), and the same finding before and after Glinda adds its verdict |

The three pages share one look on purpose: the same colours, the same type (Boska over Geist, Geist Mono for data) and the same ember accent, all from `tokens.css` at the root. The pages differ in what they show, not in how they look. Each has a nav with the Glinda wordmark leading home, then the engine's name; a mast footer with the same links; and gradient seams between sections.

## Files

| File | What it is |
|---|---|
| `index.html` | The Glinda page |
| `style.css` | The Glinda page's styles |
| `tokens.css`, `base.css` | Design tokens and base rules, shared by all three pages |
| `fonts.css`, `fonts/` | Geist and Geist Mono, self-hosted |
| `demo.css` | Motion, scrollytelling, terminal, report demo, slides and the ecosystem band, imported by `style.css` |
| `demo.js` | The interactions: reveals, the pinned steps, the simulated terminal, the report demo and the slides |
| `toto/index.html`, `toto/style.css`, `toto/toto.js` | The Toto page. The script draws the ASCII route tree, runs the simulated discovery run, filters the route map and draws the hand-off lines |
| `dorothy/index.html`, `dorothy/style.css`, `dorothy/dorothy.js` | The Dorothy page. The script prints the simulated run line by line and drives the pinned stages |

Plain HTML, CSS and JavaScript, no build step and no dependencies. Open `index.html` in a browser, or serve the folder with any static server. Links between the pages are relative, so the site also works from a subfolder or straight from disk.

The Glinda page links to the two engine pages, and each engine page links to its own repository on GitHub.

## Checks and changes

The `main` branch is protected: no force pushes, and every change goes through a pull request. The `ci` workflow runs `tools/check_site.py` on each pull request. It fails when a page loses a local link, references Google Fonts, loses its title, description or share image, or when the share image is not 1200x630 and under 300 KB. Run it yourself with `python3 tools/check_site.py`.

## About the demos

Everything shown is a **demonstration of the concept**. The terminal, the report, the slides, the Toto discovery run and route map, and the Dorothy terminal output use made-up data for `example.com`, and each says so. Nothing is scanned and no request leaves the pages. The products do not exist yet, and the pages say so.

All pages respect `prefers-reduced-motion`: animations are skipped and the demos show their final state at once.

## Logos

The ecosystem band on the Glinda page shows the names of tools people build with. Claude, Cursor, GitHub Copilot and Gemini use monochrome marks from [Simple Icons](https://simpleicons.org) (CC0), inlined in `index.html`. OpenAI is shown as text because no mark was available from that source. The logos are trademarks of their owners: review each brand's guidelines before launch, and keep the line saying that Glinda is not affiliated with any of them.

## Placeholders to replace

The four example screens on the Glinda page are built in HTML inside `data-slot` containers: `finding`, `priorities`, `fix` and `rescan`. The Toto page has `run`. The Dorothy page has `run`, `scope`, `checks`, `diff` and `glinda-view`. When the products run, swap each for a real screenshot with:

```js
hallmarkSlots({ finding: 'images/finding.png' });
```

## Fonts

Geist and Geist Mono are hosted on the site itself (`fonts/`, SIL Open Font License, see `fonts/OFL.txt`), so visitors' browsers do not contact Google. Boska still loads from Fontshare, because its license does not allow republishing the font file in a public repository. Before launch, either keep Fontshare or check the license for self-hosting.

## License

The text and design of the pages are not licensed for reuse yet. Dorothy and Toto, the open source engines, are licensed under AGPL-3.0 in their own repositories.
