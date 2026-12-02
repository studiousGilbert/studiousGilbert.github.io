# Change a portfolio video

1. Open [videos.csv](https://github.com/studiousGilbert/studiousGilbert.github.io/blob/main/_data/videos.csv) in GitHub and click the **pencil**.
2. Find the row using the **page**, **slot**, or **title**. For example, `Commercials,5` is SUHO’s DRINKiQ music video.
3. Replace the **last column** on that row with the new public YouTube, Vimeo, or Bilibili URL. Keep the page and slot as they are.
4. Update the credit columns so the tile names the new work (see below).
5. Click **Commit changes**. Commit to `main`, or merge the proposed change if GitHub opens a pull request. GitHub Pages rebuilds automatically; check the site once the deployment finishes.

## What each column does

| Column | What it controls | Example |
| --- | --- | --- |
| `page` | `Commercials` (the Work page) or `Games` | `Commercials` |
| `slot` | The row’s number within its page | `5` |
| `title` | Only helps you find the row; not shown on the site | `[DIAGEO presents] SUHO …` |
| `client` | The client or artist, in bold on the tile and in the player | `SUHO of EXO for Diageo` |
| `credit` | The work’s name, under the client | `DRINKiQ: Savour Every Moment` |
| `kind` | The format label. Use one of: `artist-mv`, `artist-campaign`, `game-cinematic`, `launch-trailer`, `global-launch`, `global-campaign`, `korea-campaign`, `china-launch`, `commercial`, `tv`, `game-music`, `game-soundtrack`. Each is translated in `_data/i18n.yml`. | `artist-mv` |
| `category` | Which Work filter shows it: `artists`, `samsung`, or `korea` (`china` and `games` have no filter) | `artists` |
| `series` | Groups a row into a folded series row instead of the main grid: `epic-tips`, `dynamic-duo`, `unpacked`, or `aito`. Leave empty otherwise. | |
| `featured` | `1` to `4` puts the row in the large Selected work block, in that position. Leave empty otherwise. | `1` |
| `image` | A still in `assets/media/work/` to use instead of the video’s own thumbnail. Leave empty to use the thumbnail. | `suho.jpg` |
| `url` | The video link. Always the last column. | `https://www.youtube.com/watch?v=duztpH7AyBM` |

Write client and credit in English. Each language's pages show them the way people in that market write them (Korean companies and campaigns in Korean, Samsung's local product names, and so on). To change or add one, add the English text and its translation under `names` (clients and studios) or `titles` (work names) for that language in `_data/i18n.yml`. Anything not listed there shows in English. If a value contains a comma, keep it in double quotes:

```csv
page,slot,title,client,credit,kind,category,series,featured,image,url
Commercials,1,Galaxy Z Flip5 launch,Samsung,"Galaxy Z Flip5 and Z Fold5: Foldable for all emotions",global-launch,samsung,,,galaxy-z-flip5.jpg,https://www.youtube.com/watch?v=Qv9T7aJQnBk
```

Use a video that permits embedding: regular YouTube links, YouTube share links, Shorts, public Vimeo links, and Bilibili video or player URLs work. For Bilibili, paste the video URL or the URL inside the embed code’s `src` attribute, without any private access token.

Video thumbnails are saved on the site in `assets/media/thumbs/`, so they load even where YouTube or Bilibili are blocked (YouTube is blocked in mainland China). After adding a new video, run `node scripts/update-video-details.mjs` (Node 18 or later) and commit the result, including the new file in `assets/media/thumbs/`. Until then, the tile loads the thumbnail from the video platform. To fetch only missing thumbnails without looking every video up again, run `node scripts/update-video-details.mjs --thumbnails`.

YouTube Shorts are listed by ID in `_data/shorts.yml`, so they play in a tall frame.

# Change other content

- **Games page:** `_data/games.yml` (order, studio, work, and role in each language).
- **About credits table:** `_data/credits.yml`.
- **All page copy, in English, Korean, Chinese, and Japanese:** `_data/i18n.yml`. Simon speaks in the first person; lists use the serial comma in English.
- **Accent colour:** `--accent` and `--accent-text` at the top of `assets/css/site.css`.

# Search engines

The site is verified in Google Search Console, Bing Webmaster Tools, and Naver Search Advisor. Keep these in place, or the site loses its verification:

- `google6a555ec8c91b3ac6.html` in the site root (Google)
- the `msvalidate.01` tag (Bing) and the `naver-site-verification` tag (Naver) in `_layouts/default.html`

`sitemap.xml` lists every page in all four languages and is built automatically; there's nothing to update when content changes.
