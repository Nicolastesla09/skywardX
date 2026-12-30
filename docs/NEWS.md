# Posting a notification (🔔 Thông Báo)

The app reads `assets/news.json` every time it starts, when the 🔔 tab opens, and every 30 minutes. Edit the file, merge to `main`, and Cloudflare Pages deploys it (if the Pages project is connected to GitHub; otherwise deploy it, see docs/CLOUDFLARE.md). Users see a red count on the bell for every item they have not opened yet. The Android app reads the live site, so it gets new posts without a rebuild.

News from NASA and ESA can also be published by ticking a line in the issue "Tin chờ duyệt": see [DATA-UPDATES.md](DATA-UPDATES.md).

```json
{
  "v": 1,
  "items": [
    {
      "id": "tet-2027",
      "date": "2027-02-05T00:00:00Z",
      "until": "2027-02-20",
      "tag": "promo",
      "title": { "vi": "🧧 Ưu đãi Tết", "en": "🧧 Lunar New Year offer" },
      "body":  { "vi": "Nội dung ngắn, chữ thường, không HTML.", "en": "Short plain text." },
      "action": { "type": "tab", "value": "settings" }
    }
  ]
}
```

## Fields

| Field | Required | What it does |
| --- | --- | --- |
| `id` | yes | Unique. Letters, digits, `. _ : -`, at most 64 characters. Changing it makes the post unread again. |
| `date` | yes | `YYYY-MM-DD` or a full ISO time. A post dated in the future stays hidden until that moment, so you can schedule it. |
| `until` | no | Hides the post after this date. |
| `tag` | no | `update`, `news`, `promo` or `sky`. Anything else becomes `news`. |
| `title` | yes | `{ "vi", "en" }`, at most 120 characters. If `en` is missing, Vietnamese is shown. |
| `body` | no | `{ "vi", "en" }`, at most 600 characters. Plain text only; line breaks are kept. |
| `action` | no | A button under the post. See below. |

The `action` types:

- `{ "type": "tab", "value": "sky" }` opens an app tab: `sky`, `via`, `tuvi`, `profile` or `settings`.
- `{ "type": "search", "value": "Betelgeuse" }` opens star search with that query.
- `{ "type": "url", "value": "https://…" }` opens a link. Only `https` links are allowed.

## Rules

- HTML is never rendered: it shows as plain text.
- Control and right-to-left override characters are removed.
- An action of any other type is dropped.
- `tests/news.test.mjs` checks that every item in the shipped file passes these rules.

Sky events (eclipses, meteor showers, full and new moons, oppositions) for the next 7 days are added on each user's device for their own place. Nothing needs to be posted for them.

## How users are told

Notifications stay inside the app. The 🔔 tab shows a red count of unread items. When the app finds a new post, the newest unread one slides in as a small banner at the top, once; tapping it opens the tab. Nothing is sent to the phone's notification shade.

## Not included yet

The app checks the feed at start, on resume and every 30 minutes. Phone notifications while the app is closed were tried in SKY-048 and removed at the owner's request (SKY-049).
