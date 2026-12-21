# Tempo documentation layout

On December 20, 2026, the [Explorer](https://tempo.com/explorer/) product menu linked to [Tempo Docs](https://tempo.com/docs/). These observations come from the rendered site in headless Chrome. The reference images show 1440 × 1000 and 390 × 844 viewports. They are for local comparison only.

## Landing page

- The [desktop layout](screenshots/tempo/docs.png) has a 52 px floating header inset 12 px from the edges. The content wrapper caps at 1472 px. A 304 px sidebar starts below the header at y = 76. Links use 14 px text on 32 px rows. Active links have a darker background. The [Products menu](screenshots/tempo/docs-products.png) opens a translucent two-column panel with icons and descriptions.
- The main column has 40 px horizontal and 64 px top padding. A 44 px heading sits above a 16 px introduction, a 640 × 52 px search field and a row of suggestions. The adjacent 340 × 200 px animation disappears below 768 px. The [phone layout](screenshots/tempo/docs-mobile.png) keeps the large type, switches to 20 px horizontal padding and lets the suggestion row scroll sideways.
- Below the intro, an agent toolbar and a numbered onboarding panel precede a [four-column grid of tasks](screenshots/tempo/docs-scrolled.png). The [last section](screenshots/tempo/docs-bottom.png) groups reference links into three cards. The header and sidebar remain in place while scrolling.

## Articles

The [Quickstart](https://tempo.com/docs/get-started/quickstart/) illustrates the [three-column reading layout](screenshots/tempo/docs-article.png). The article starts at x = 352, with 736 px for text and 48 px before a 256 px outline. The text column grows to 768 px on wider screens. Page titles use 36 px type, sections 24 px and subsections 20 px. Paragraphs use 15 px type on a 26 px line with 16 px between paragraphs.

The right rail has a [page actions menu](screenshots/tempo/docs-actions.png) above the outline. Below 1280 px the outline becomes a [disclosure under the title](screenshots/tempo/docs-article-mobile.png). Below 1024 px the section navigation moves into a [right-side drawer](screenshots/tempo/docs-navigation-mobile.png).

## Search

[Typing on the landing page](screenshots/tempo/docs-search.png) lists an ask action, direct jumps and article previews below the field. Previews show a topic path, title and short excerpt. Past the hero, a 512 × 40 px search bar floats 12 px from the bottom. On an article, Command-K focuses this bar. Its [results open upwards](screenshots/tempo/docs-search-floating.png) in a wider panel. The [phone results](screenshots/tempo/docs-search-mobile.png) use the same side insets as the field.
