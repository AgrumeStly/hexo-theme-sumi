# Agrume Journal

Self-hosted WOFF2 subsets derived from Adobe Source Han Serif CN + TC Regular
(400) and Medium (500). The derivative family is renamed Agrume Journal to respect
Adobe's reserved font name. Original attribution and SIL OFL 1.1 are in OFL.txt.

The fixed charset covers GB2312, Big5-HKSCS Han, ASCII and navigation punctuation;
other glyphs fall back to system Songti. No article text is used for subsetting.
Each face uses font-display: swap and unicode-range; fonts are not preloaded.

Sources: https://github.com/adobe-fonts/source-han-serif
License: https://github.com/adobe-fonts/source-han-serif/blob/release/LICENSE.txt

Rebuild base faces with docs/redesign/qa/round-2/build-fonts.py, then append TC
with docs/redesign/qa/round-5/build-traditional.py (fonttools + brotli), using
verified local OTFs. TC sources are pinned in round-5/font-sources.json. See
manifest.json for file hashes,
weights, character coverage and byte sizes. No Python tooling is needed by Hexo
or Netlify: the generated WOFF2 and CSS files are checked in.
