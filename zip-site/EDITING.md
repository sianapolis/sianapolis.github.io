# How to edit the text of the website

You do not need to know how to code. Almost all of the wording lives in **one plain-text file**:

    site/content/copy.md

Open it in any text editor (VS Code, TextEdit in plain-text mode, Notepad). Use Find (Cmd+F or Ctrl+F) to search for a phrase you can see on the website; the paragraph you find is the one to edit.

## How the file is organised

The file is a list of blocks. Each block starts with a line beginning `## ` followed by a name, and runs until the next such line:

    ## home.hero.title
    A zero in your listening history can mean two different things.

    ## home.hero.lede
    Streaming services record how many times each person plays each track. ...

The name tells you where the text appears: `home.` is the Home page, `math.` the Math page, `sim.` the Simulation page, `lastfm.` the Last.fm page, `about.` the About page. **Never change a `## name` line.** The pages ask for text by that name, and a changed name makes the page show a red `[missing text: ...]` note. Change only the lines underneath.

## What you can write inside a block

| You want | You type |
|---|---|
| A new paragraph | leave one blank line between paragraphs |
| A bullet list | start each line with `- ` (a hyphen and a space) |
| **Bold** text | `**bold**` |
| *Italic* text | `*italic*` |
| A link to another website | `[link text](https://example.com)` |
| A link to a page of this site | `[the Math page](#/math)`; the pages are `#/`, `#/math`, `#/simulation`, `#/lastfm`, `#/about` |
| A maths symbol inside a sentence | `$\lambda_{ui}$` |
| A formula on its own line | `$$y_{ui}\sim\mathrm{Poisson}(\lambda_{ui})$$` |
| A real dollar sign | `\$` |
| A percent sign inside maths | `\%` |

Maths is written in LaTeX. Never type a Greek letter or a symbol such as the multiplication cross directly into the text. Write `$\lambda$`, `$\pi$`, `$\times$` instead, so every symbol and number is set in the same maths typeface. Common ones: `\lambda` `\pi` `\phi` `\theta` `\beta` `\sigma` `\times` `\pm` `\approx` `\sum` `\mathbb{E}` and subscripts like `\theta_{uk}`.

The helper boxes on the Math page are blocks whose name ends in `.help` (for example `math.pf.cavi.help`). Each one appears beside the block with the same name without `.help`. Keep them to three to five lines.

## Check your edit before you publish

In Terminal, from the main folder (needs Node.js, free from nodejs.org):

    node tests/check_copy.mjs

It tells you, with line numbers, if a formula will not typeset, if a maths symbol was typed as plain text, if a `$` sign is unpaired, or if a block name was changed or duplicated. If it prints "All text blocks are fine", you are safe.

## See your edit on your own computer

    cd site
    python3 -m http.server 8000

Then open http://localhost:8000 and reload the page after each change. (Do not double-click `index.html`; the site will not load that way.)

## Publish it

From the folder that holds your website files, in Terminal:

    git add .
    git commit -m "Reword the Math page"
    git push

GitHub Pages updates the live site within a couple of minutes. Reload with Shift held down if you still see the old version.

## The few things that are not in copy.md

These are labels and data, so they live next to the code that uses them. Each is clearly marked at the top of its file.

| What | File | Where in the file |
|---|---|---|
| Your name, email, LinkedIn, GitHub and CV link | `site/js/pages/about.js` | the `PROFILE` block at the top |
| The table of dissertation settings | `site/js/pages/simulation.js` | the `PARAMS` list at the top |
| The data-funnel table on the Last.fm page | `site/js/pages/lastfm.js` | the `FUNNEL` list at the top |
| Button and slider labels in the simulation sandbox | `site/js/pages/simulation.js` | search for the label, for example `Run simulation` |
| Plot captions | `site/js/pages/simulation.js` and `math.js` | search for the caption text |
| The browser-tab title | `site/index.html` | the `<title>` line |
| Colours | `site/css/site.css` | the `:root` block at the top: `--lime` and `--violet` |
| Your CV | `site/assets/CV.pdf` | replace the file, keep the name |

When you edit one of these, keep the quotation marks and commas around the text exactly as they are, and use `M('...')` for maths as the neighbouring lines do. If you would rather have any of them moved into `copy.md`, say so and they can be.
