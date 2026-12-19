# ccaspar.github.io

Personal portfolio site for Charles Caspar, data scientist in Seattle, WA. Live at [ccaspar.github.io](https://ccaspar.github.io).

Plain Jekyll, hosted on GitHub Pages. No theme, no JavaScript framework: one stylesheet
(`assets/css/site.css`), plus `assets/css/case-study.css` and vanilla-JS charts for case studies.

## Run locally

```bash
bundle install
bundle exec jekyll serve
```

Then open http://localhost:4000.

## Layout

```
index.html                 homepage: hero, featured work (one card per post), about, contact
_layouts/default.html      homepage layout
_layouts/case-study.html   long-form case-study layout
_posts/                    one HTML post per case study (front matter feeds the homepage card)
assets/js/culvert-salmon/  one module per interactive figure, loaded when it scrolls into view
assets/data/culvert-salmon/ chart data, exported by the analysis repo (do not edit by hand)
```

## Culvert–salmon case study

The data files and the card image come from [wa_salmon](https://github.com/ccaspar/wa_salmon):

```bash
cd ../wa_salmon
make web         # writes assets/data/culvert-salmon/*.json and img/culvert-salmon-card.png
make web-check   # fails if any figure quoted in the post differs from the result tables
```

Every result quoted in the post is wrapped as `<span data-n="key">…</span>`, with `key` from
`numbers.json`, so `make web-check` can test it.
