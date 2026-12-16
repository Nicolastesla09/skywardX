# Posting a notification (🔔 Thông Báo)

The app reads `assets/news.json` every time it starts, when the 🔔 tab opens, and every 30 minutes. Edit the file, merge to `main`, and Netlify deploys it. Users see a red count on the bell for every item they have not opened yet. The Android app reads the live site, so it gets new posts without a rebuild.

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

## Phone notifications (SKY-048)

Users who turn on "📲 Thông báo trên điện thoại" in the 🔔 tab, and allow it, get each new post as a normal notification. On Android they also get sky reminders scheduled on the phone. Everyone else sees a small banner inside the app, once per post.

## Not included yet

A new post reaches the phone only when the app checks the feed: at start, on resume and every 30 minutes. Delivering a post to a phone whose app is fully closed needs server push (the Worker plus Firebase Cloud Messaging). Sky reminders already arrive while the app is closed, because they are scheduled on the phone.
