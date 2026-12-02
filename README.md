# Nathan Brophy: portfolio site

My portfolio site, static, for GitHub Pages. It leads with my two open source projects, Glacier and Tilde, and also has Aether, a platform system design.

There is no build step, no framework and no npm. The site is plain HTML, CSS and classic JavaScript.

## Structure

```
index.html                     Home: open source, principles, delivery, system design, writing, contact
projects/glacier/index.html    Glacier project page
projects/tilde/index.html      Tilde project page
aether/index.html              Aether: idea, system explorer, one flow, trade-offs, contracts
404.html                       Not-found page (self-contained, works at any path depth)
llms.txt                       Plain-text version of the whole site
robots.txt                     Allows all crawlers
favicon.svg
.nojekyll                      Tells GitHub Pages to serve the files as they are

assets/css/base.css            Design system: tokens, layout, header, footer, components
assets/css/diagrams.css        Styles for the diagram library
assets/js/site.js              Shared behavior: nav, display settings, tabs, reveal, copy buttons
assets/js/diagrams.js          SVG diagram library (window.Diagrams)
assets/js/aether/data.js       Code blocks the Aether explorer shows (window.AETHER)
assets/js/aether/explorer.js   The Aether system explorer (the cube)
```

The top nav on every page is Glacier, Tilde, Aether, Writing.

Pages may add their own stylesheets and scripts under `assets/`.

## Preview locally

From the repo root:

```sh
python -m http.server 8000
```

Then open http://localhost:8000/ .

Or open `index.html` directly in a browser. Every link and asset URL is relative, so the site also works from `file://`.

## Publish with GitHub Pages

1. Push this repo to GitHub.
2. Open Settings, then Pages.
3. Under "Build and deployment", set Source to "Deploy from a branch".
4. Pick branch `main` and folder `/ (root)`, then save.

The site appears at `https://<user>.github.io/<repo>/` after a minute or two.

Things to know:

- `.nojekyll` is in the repo root on purpose. It turns off Jekyll processing, so every file is served untouched. Keep it.
- All URLs are relative (`./` and `../`). Nothing starts with `/`. That is why the same files work under a project sub-path, on a user site, on a custom domain and from disk. Keep new links relative, and link to `folder/index.html` instead of a bare folder so links also work from `file://`.
- `404.html` is the one exception. GitHub serves it at whatever URL was asked for, so it inlines its CSS and a small script works out the site root before fixing its links. It carries its own copy of the color tokens for each display mode. If a token changes in `base.css`, change it there too.
- `robots.txt` has no sitemap line because the final domain is not decided.

### Custom domain (later)

1. Add a file named `CNAME` to the repo root. It holds one line: the domain, for example `www.example.com`. No protocol, no path.
2. At the DNS provider, add a `CNAME` record for that name pointing to `<user>.github.io`. For an apex domain, use the `A` records listed in the GitHub Pages docs.
3. In Settings, then Pages, enter the domain and turn on "Enforce HTTPS" when it becomes available.

No file in the site needs to change, because nothing depends on the domain or the path.

## Display settings

The header has a Display control with two independent settings.

| Setting | Values | Attribute on `<html>` |
|---|---|---|
| Contrast | AA (default), AAA (enhanced, at least 7:1) | `data-contrast="aa"` or `"aaa"` |
| Color | Full (default), Mono (grayscale) | `data-color="full"` or `"mono"` |

- The modes work by re-pointing the CSS custom properties in `base.css`. Page CSS, inline styles and JS must use tokens (`var(--text)`, `var(--blue)`, `var(--lc)`), never a hard-coded color.
- Color is never the only carrier of meaning. Mono removes hue, so every colored thing also has a label, a shape or a line style.
- The choice is saved in `localStorage` (`site.contrast`, `site.color`). A small inline script in each page's `<head>` applies it before first paint.
- With nothing saved, AAA turns on when the system asks for more contrast (`prefers-contrast: more`).
- Query parameters force a mode for one page load, which is how I take screenshots: `?contrast=aaa` or `?contrast=aa`, `?color=mono` or `?color=full`, or both. Forced modes are not saved. `?display=open` opens the Display panel on load.
- `404.html` cannot load `base.css`, so it has no Display control. It reads the same saved settings and query parameters and carries its own copy of the tokens.

## Links

Links to other sites open in a new tab: `target="_blank" rel="noopener noreferrer"` is in the HTML of every external link. Links inside the site stay in the same tab.

## Where the content lives

| Content | File |
|---|---|
| Aether page prose, trade-offs table and the two contracts | `aether/index.html` |
| Aether explorer: layers, components, events, runs | `assets/js/aether/explorer.js` (code blocks in `assets/js/aether/data.js`) |
| Home page: open source, principles, delivery with agents, system design, writing | `index.html` |
| Project pages | `projects/glacier/index.html`, `projects/tilde/index.html` |
| Header and footer | Repeated in every page. Change all of them together |
| Colors, type, spacing, components, display modes | `assets/css/base.css` |


## Updating

- **Aether changed.** Edit `aether/index.html` or the explorer script, reload the page, then update "System design: Aether" in `llms.txt` to match.
- **My career facts changed.** Edit the hero of `index.html` and "Who I am" in `llms.txt`.
- **A new article.** Add it to the writing list in `index.html` and to "Writing" in `llms.txt`.
- **A new page.** Copy the head, header and footer from an existing page at the same folder depth, so the relative paths are already right. Add the page to the nav on every page, to the structure list above and to the page list at the top of `llms.txt`.

Rules the content follows:

- No phone number or email address anywhere on the site. Contact is GitHub, LinkedIn and Medium only.
- No invented numbers. Career facts come from my resume. Glacier and Tilde facts come from their repos.
- Everything is written in my voice, first person. Short sentences, lists before paragraphs.
- Aether is described as a system design, written "Aether" in prose. Lowercase `aether` only in code (`aether init`, `aether.yaml`).

## Contact

- GitHub: https://github.com/nathanbrophy
- LinkedIn: https://www.linkedin.com/in/nathan-brophy-905a16171
- Medium: https://medium.com/@nathanpbrophy
