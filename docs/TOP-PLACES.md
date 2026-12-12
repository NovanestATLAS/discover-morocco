# Top-rated places: how the filter works

`scripts/top-places.mjs` looks for well-reviewed riads, hotels, museums, gardens, sights, restaurants
and cafés in each guide city, using the Google Places API (New). It writes a report for a person to
review. It never publishes anything on its own.

## The rules

All thresholds are editorial choices, stored in `data/top-places.config.json`.

1. **Enough reviews.** Each category has a minimum number of Google reviews. For example, a
   restaurant in Marrakech needs at least 300. Smaller places scale this down with the city's
   `scale`: Meknes ×0.5 and Imlil ×0.2, never below 20. A 5.0 from 6 reviews is dropped at once.
2. **High rating.** Places rated below 4.4 are dropped.
3. **Weighted score, not raw stars.** Places are ranked by a Bayesian average:
   `(n × R + m × C) / (n + m)`.
   - `n` is the place's review count and `R` its rating.
   - `C` is the typical rating of everything found in that city and category.
   - `m` is the category's minimum review count.

   So 4.5 from 500 reviews beats 5.0 from 5. And 4.6 from 2,000 beats 4.8 from 150, because a large
   number of happy reviewers is better evidence.
4. **The last 60 days decide.** For the 10 best-scoring places in each list, the script fetches
   the reviews Google returns and keeps those from the last 60 days. A place is **rejected** if:
   - half or more of those recent reviews gave 3 stars or fewer, or
   - their average is below 4.0.
5. **No recent evidence, no listing.** A place with no review from the last 60 days in Google's
   sample is **held** for a person to check rather than listed (`requireRecent`).
6. **Still open.** Places that Google marks as closed, temporarily or for good, are dropped.

### What the 60-day check can and cannot see

The Places API returns **at most five reviews per place**, chosen by relevance, not by date, and has
no "newest first" option. So the recent check is a sample, not a full count. A clear recent problem
shows up and rejects the place. A place with no recent review in the sample is held, not passed.
The monthly re-check repeats this, so a place that turns bad drops off.

## Running it

1. **Create a key.** In Google Cloud, enable **Places API (New)** and create an API key. Then:
   - **API restrictions:** restrict the key to **Places API (New)** only. This matters most.
   - **Application restrictions:** *None*. The key is used by GitHub Actions, whose servers change IP address, so an IP list cannot work. Website (referrer) restrictions are for keys used in browsers, and this key never reaches a browser.
   - **Limits:** set a daily request quota for the Places API (APIs & Services → Places API (New) → Quotas) and a budget alert (Billing → Budgets & alerts).
   - Never paste the key into chats, issues or files. If it has been shared, regenerate it in Credentials and store only the new one.
2. **Add the key to GitHub.** Add it as the repository secret `GOOGLE_MAPS_API_KEY`
   (Settings → Secrets and variables → Actions). Never commit it.
3. **Run discover.** Go to Actions → **Top places check** → Run workflow, with mode `discover`.
   - Start with one city to see the cost and results, for example `city: rabat`.
   - Download the `top-places-report` artifact. It is kept for 7 days.
4. **Review the report.** For each list it shows the places that passed, were held or were
   rejected, with the reason. It also gives a ready-made JSON block for the places that passed.
5. **Publish what you agree with.** Copy the entries you agree with into `data/top-places.json`.
   - Write the name as you want it shown.
   - Keep only `placeId`, `name`, `city`, `category` and optionally `note`.
   - A unit test refuses any other field, so no ratings or review text get committed.
6. **Monthly re-check.** On the 1st of each month the workflow re-checks every published place.
   - It fails, and GitHub emails you, if one no longer passes.
   - The log says `REMOVE: <name>` with the reason. `CHECK:` means no recent sample, so look by hand.

To run it locally, set `GOOGLE_MAPS_API_KEY` in your shell and run
`npm run places -- discover --city rabat`. To see how many requests a run would make without
calling Google, add `--dry-run`.

### Cost

Each list makes up to 2 Text Search requests and up to 10 Place Details requests (with reviews).
All cities and categories together make up to 756 requests. A re-check makes one Place Details
request per published place.

Google bills per request, by which fields are asked for. The `rating`, `userRatingCount` and
`reviews` fields are in the higher tiers. Check the current
[Places API pricing](https://developers.google.com/maps/billing-and-pricing/pricing) and the free
monthly usage before a full run.

## Google's terms

These are the rules the design follows. This is not legal advice; read the
[Google Maps Platform terms](https://cloud.google.com/maps-platform/terms) and the
[Places API policies](https://developers.google.com/maps/documentation/places/web-service/policies).

- **Only place IDs are stored for good.** Place IDs may be kept indefinitely. Other Places content
  (ratings, review text and so on) may not be cached. That is why:
  - `data/top-places.json` keeps IDs and our own wording only;
  - reports are temporary build artifacts and are not committed.
- **Link, don't copy.** On the site, each place should link to Google Maps by place ID (the report
  builds these links). It should not show Google's star ratings or reviews.
- **Attribution.** If Google ratings or reviews are ever shown on the site without a Google map,
  Google's attribution rules apply, along with those for each review's author.

## Page

No page shows these places yet. The plan is a "Where to eat, stay and visit" section per guide,
generated from `data/top-places.json` once the first lists have been reviewed. A page with no
places would be a placeholder, so it waits for real entries.
