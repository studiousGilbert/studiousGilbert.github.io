# Change a portfolio video

1. Open [videos.csv](https://github.com/studiousGilbert/studiousGilbert.github.io/blob/main/_data/videos.csv) in GitHub and click the **pencil**.
2. Find the row using the **page**, **slot** (its position on that page), or **title**. For example, `Commercials,1` is the first video on the home page.
3. Replace the **last column** on that row with the new public YouTube, Vimeo, or Bilibili URL. Update the **title** if you want. The title only helps you find the row later. Keep the page, slot number, and other rows as they are.
4. Click **Commit changes**. Commit to `main` or merge the proposed change if GitHub opens a pull request. GitHub Pages rebuilds automatically. Open the site after the Pages deployment finishes to check the new video.

Before a video is played, the page shows a copy of its player’s preview: title, channel, channel picture, and thumbnail. These come from `_data/video_details.json`. A new video shows the title from the CSV without a channel picture until someone runs `node scripts/update-video-details.mjs` (Node 18 or later) and commits the result.

Use a video that permits embedding. Regular YouTube watch links, YouTube share links, Shorts, public Vimeo links, and Bilibili video or player URLs work. For Bilibili, paste the video URL or the URL inside the embed code’s `src` attribute. Use the direct video link, without any private access token. Public videos have a fixed position in the design, so changing the link does not move or resize a slot.

If a title contains a comma, keep that title in double quotes. For example:

```csv
page,slot,title,url
Commercials,1,"Campaign name, 30 seconds",https://www.youtube.com/watch?v=Qv9T7aJQnBk
```
