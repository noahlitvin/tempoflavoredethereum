# Explorer loading states

Run `node scripts/check-loading.mjs` with Chrome installed and the development server on port 5193. Set `EXPLORER_URL` to select another local instance or `OUT` to write to a temporary directory.

These contact sheets capture the first visible table while network reads are held, each independent response, and the resulting layout after release. The browser uses live mainnet responses for Blocks and Activity and saved data for Protocols and Tokens. For the recovery check only, the script advances the browser clock through a refresh interval and returns one synthetic 503 before letting the retry through. No delays or test data are added to the app.

| View | Desktop, 1280 × 800 | Mobile, 390 × 844 | What to check |
| --- | --- | --- | --- |
| Tokens | [Six frames](screenshots/loading/tokens.png) | [Six frames](screenshots/loading/tokens-mobile.png) | Prices arrive before pool volume. Logos and missing statistics keep their own placeholders. The old rows stay visible during a failed refresh and retry. |
| Protocols | [Four frames](screenshots/loading/protocols.png) | [Four frames](screenshots/loading/protocols-mobile.png) | The overview and table fill in place. Open the network menu and switch from All L2s to Stage 1+ to see the table refill. |
| Blocks | [Six frames](screenshots/loading/blocks.png) | [Six frames](screenshots/loading/blocks-mobile.png) | The first ten heights appear above the next ten placeholders. Scrolling appends older heights without moving existing rows. |
| Activity | [Five frames](screenshots/loading/activity.png) | [Five frames](screenshots/loading/activity-mobile.png) | Live controls, hashes, descriptions and timestamps fill in place. The first new row replaces the first placeholder when scrolling. |

The check compares column positions before and after loading, rejects horizontal page overflow, and compares the first row’s viewport position across each scroll append. Tables still scroll horizontally on small screens. Screenshots use reduced motion for consistent comparisons. In normal motion, pending fields pulse gently.
