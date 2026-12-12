#!/usr/bin/env node
// Finds and re-checks well-reviewed places (riads, hotels, museums, gardens, sights, restaurants,
// cafés) with the Google Places API (New). Rules live in data/top-places.config.json; the places
// actually shown on the site live in data/top-places.json (place ID and our own wording only).
//
//   node scripts/top-places.mjs discover [--city rabat] [--category restaurant] [--dry-run]
//       Searches each guide city and category, and writes a report of candidates for review.
//   node scripts/top-places.mjs recheck [--dry-run]
//       Re-checks every place in data/top-places.json. Exits 1 if one no longer passes.
//
// Needs GOOGLE_MAPS_API_KEY (an API key restricted to the Places API (New)). Reports are written to
// reports/ (git-ignored) and hold Google data, so they are for review only and are not committed.
// See docs/TOP-PLACES.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://places.googleapis.com/v1';
const DAY = 86_400_000;
const SEARCH_FIELDS = 'places.id,places.displayName,places.rating,places.userRatingCount,places.businessStatus,nextPageToken';
const DETAIL_FIELDS = 'id,displayName,rating,userRatingCount,businessStatus,reviews';

export const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

// ---------- Scoring (pure functions, unit-tested in scripts/test/top-places.test.mjs) ----------

// Weighted ("Bayesian") rating: a place's own average pulled towards the typical average C by m
// imaginary reviews. 5.0 from 5 reviews scores below 4.6 from 2,000 reviews.
export function bayes(count, rating, prior, weight) {
  return (count * rating + weight * prior) / (count + weight);
}

export function priorMean(places, fallback = 4.2) {
  const rated = places.filter((p) => p.userRatingCount > 0 && typeof p.rating === 'number');
  const reviews = rated.reduce((s, p) => s + p.userRatingCount, 0);
  if (!reviews) return fallback;
  return rated.reduce((s, p) => s + p.rating * p.userRatingCount, 0) / reviews;
}

// Looks only at reviews from the last `windowDays`. Google returns at most five reviews per place,
// chosen by relevance, so this is a sample: "bad" is decisive, "unknown" means no recent sample.
export function recentCheck(reviews = [], rules, now = Date.now()) {
  const since = now - rules.windowDays * DAY;
  const recent = reviews.filter((r) => typeof r.rating === 'number' && Date.parse(r.publishTime) >= since);
  const low = recent.filter((r) => r.rating <= rules.lowStars).length;
  const average = recent.length ? recent.reduce((s, r) => s + r.rating, 0) / recent.length : null;
  const base = { sampled: reviews.length, recent: recent.length, low, average };
  if (recent.length < rules.minRecent) {
    return { ...base, verdict: 'unknown', reason: `no review from the last ${rules.windowDays} days among the ${reviews.length} Google returned` };
  }
  if (low / recent.length >= rules.maxLowShare) {
    return { ...base, verdict: 'bad', reason: `${low} of ${recent.length} reviews from the last ${rules.windowDays} days gave ${rules.lowStars} stars or fewer` };
  }
  if (average < rules.minAverage) {
    return { ...base, verdict: 'bad', reason: `reviews from the last ${rules.windowDays} days average ${average.toFixed(1)} (minimum ${rules.minAverage})` };
  }
  return { ...base, verdict: 'ok', reason: `${recent.length} recent review${recent.length > 1 ? 's' : ''}, average ${average.toFixed(1)}` };
}

export function minReviewsFor(config, city, category) {
  const scale = config.cities[city]?.scale ?? 1;
  return Math.max(20, Math.round(config.categories[category].minReviews * scale));
}

// First-pass checks that need no reviews.
export function basicCheck(place, config, city, category) {
  const reasons = [];
  const min = minReviewsFor(config, city, category);
  if (place.businessStatus && place.businessStatus !== 'OPERATIONAL') reasons.push(`status ${place.businessStatus}`);
  if (!(place.userRatingCount >= min)) reasons.push(`${place.userRatingCount || 0} reviews (minimum ${min})`);
  if (!(place.rating >= config.minRating)) reasons.push(`rating ${place.rating ?? 'none'} (minimum ${config.minRating})`);
  return reasons;
}

// Full verdict for one place: pass, hold (no recent sample to judge by) or reject.
export function evaluate(place, config, city, category, now = Date.now()) {
  const reasons = basicCheck(place, config, city, category);
  const recent = recentCheck(place.reviews || [], config.recent, now);
  if (recent.verdict === 'bad') reasons.push(recent.reason);
  let status = reasons.length ? 'reject' : 'pass';
  if (status === 'pass' && recent.verdict === 'unknown' && config.recent.requireRecent) status = 'hold';
  return { status, reasons: status === 'hold' ? [recent.reason] : reasons, recent };
}

export const mapsUrl = (name, where, id) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, ${where}`)}&query_place_id=${encodeURIComponent(id)}`;

// ---------- Places API (New) ----------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function client(key, fetchImpl = fetch, { pause = 2000 } = {}) {
  let requests = 0;
  async function call(url, fieldMask, body) {
    for (let attempt = 0; ; attempt++) {
      requests++;
      const res = await fetchImpl(url, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': fieldMask },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) return res.json();
      if ((res.status === 429 || res.status >= 500) && attempt < 3) { await sleep(pause * 2 ** attempt); continue; }
      const text = (await res.text()).slice(0, 300);
      throw new Error(`Places API answered ${res.status}: ${text}`);
    }
  }
  return {
    get requests() { return requests; },
    async search(textQuery, includedType, pages) {
      const out = [];
      let pageToken;
      for (let i = 0; i < pages; i++) {
        const body = { textQuery, includedType, languageCode: 'en', regionCode: 'MA', pageSize: 20, ...(pageToken && { pageToken }) };
        const data = await call(`${API}/places:searchText`, SEARCH_FIELDS, body);
        out.push(...(data.places || []));
        pageToken = data.nextPageToken;
        if (!pageToken) break;
      }
      return out;
    },
    details: (id) => call(`${API}/places/${encodeURIComponent(id)}?languageCode=en`, DETAIL_FIELDS),
  };
}

const nameOf = (p) => p.displayName?.text || p.id;

function row(place, config, city, category, prior, now) {
  const weight = minReviewsFor(config, city, category);
  const result = evaluate(place, config, city, category, now);
  return {
    id: place.id,
    name: nameOf(place),
    rating: place.rating ?? null,
    reviews: place.userRatingCount ?? 0,
    score: Number(bayes(place.userRatingCount || 0, place.rating || 0, prior, weight).toFixed(3)),
    status: result.status,
    reasons: result.reasons,
    recent: result.recent,
    maps: mapsUrl(nameOf(place), config.cities[city].where, place.id),
  };
}

export function plan(config, { city, category } = {}) {
  const lists = [];
  for (const [slug, c] of Object.entries(config.cities)) {
    if (city && slug !== city) continue;
    for (const cat of c.categories || Object.keys(config.categories)) {
      if (category && cat !== category) continue;
      lists.push({ city: slug, category: cat });
    }
  }
  if (!lists.length) throw new Error(`No list matches city=${city || '*'} category=${category || '*'}`);
  return lists;
}

export async function discover(config, api, { city, category, now = Date.now() } = {}) {
  const lists = [];
  for (const job of plan(config, { city, category })) {
    const c = config.cities[job.city];
    const cat = config.categories[job.category];
    const found = await api.search(`${cat.query} in ${c.where}`, cat.includedType, config.searchPages);
    const unique = [...new Map(found.map((p) => [p.id, p])).values()];
    const prior = priorMean(unique);
    const weight = minReviewsFor(config, job.city, job.category);
    const byScore = (a, b) => bayes(b.userRatingCount || 0, b.rating || 0, prior, weight) - bayes(a.userRatingCount || 0, a.rating || 0, prior, weight);
    const shortlist = unique.filter((p) => !basicCheck(p, config, job.city, job.category).length).sort(byScore);
    const checked = [];
    for (const p of shortlist.slice(0, config.detailsPerList)) checked.push({ ...p, ...(await api.details(p.id)) });
    const rows = checked.map((p) => row(p, config, job.city, job.category, prior, now)).sort((a, b) => b.score - a.score);
    lists.push({
      ...job,
      label: `${cat.label} in ${c.name}`,
      prior: Number(prior.toFixed(2)),
      minReviews: weight,
      searched: unique.length,
      shortlisted: shortlist.length,
      passed: rows.filter((r) => r.status === 'pass').slice(0, config.perList),
      held: rows.filter((r) => r.status === 'hold'),
      rejected: rows.filter((r) => r.status === 'reject'),
    });
  }
  return { mode: 'discover', generated: new Date(now).toISOString(), minRating: config.minRating, lists };
}

export async function recheck(config, api, published, { now = Date.now() } = {}) {
  const results = [];
  for (const entry of published) {
    const place = await api.details(entry.placeId);
    const r = row(place, config, entry.city, entry.category, priorMean([]), now);
    results.push({ ...r, name: entry.name, city: entry.city, category: entry.category });
  }
  return { mode: 'recheck', generated: new Date(now).toISOString(), results };
}

// ---------- Reports ----------

const fmt = (n, d = 1) => (typeof n === 'number' ? n.toFixed(d) : '–');
const cell = (s) => String(s).replace(/\|/g, '\\|');

export function markdown(report) {
  const out = [`# Top places report (${report.mode})`, '', `Generated ${report.generated}. Google data: for review only, do not commit or publish ratings or review text.`, ''];
  const table = (rows, extra) => {
    if (!rows.length) return ['_None._', ''];
    return [
      '| Place | Reviews | Rating | Score | Last 60 days | ' + extra + ' |',
      '|---|---:|---:|---:|---|---|',
      ...rows.map((r) => `| [${cell(r.name)}](${r.maps}) | ${r.reviews} | ${fmt(r.rating)} | ${fmt(r.score, 2)} | ${cell(r.recent.reason)} | ${cell(r.reasons.join('; ') || r.status)} |`),
      '',
    ];
  };
  if (report.mode === 'discover') {
    for (const l of report.lists) {
      out.push(`## ${l.label}`, '', `${l.searched} found; ${l.shortlisted} have at least ${l.minReviews} reviews and a rating of ${report.minRating} or more. Typical rating (prior): ${l.prior}.`, '');
      out.push('### Passed', '', ...table(l.passed, 'Status'));
      if (l.held.length) out.push('### Held (no recent reviews to judge by)', '', ...table(l.held, 'Why held'));
      if (l.rejected.length) out.push('### Rejected after the recent-review check', '', ...table(l.rejected, 'Why'));
      if (l.passed.length) {
        const entries = l.passed.map((r) => ({ placeId: r.id, name: r.name, city: l.city, category: l.category }));
        out.push('<details><summary>Entries for data/top-places.json</summary>', '', '```json', JSON.stringify(entries, null, 2), '```', '', '</details>', '');
      }
    }
  } else {
    const bad = report.results.filter((r) => r.status !== 'pass');
    out.push(bad.length ? `**${bad.length} of ${report.results.length} places need attention.**` : `All ${report.results.length} places still pass.`, '');
    out.push(...table(report.results, 'Status'));
  }
  return out.join('\n');
}

// ---------- CLI ----------

function args(argv) {
  const o = { mode: argv[0] };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--dry-run') o.dryRun = true;
    else if (argv[i] === '--city') o.city = argv[++i];
    else if (argv[i] === '--category') o.category = argv[++i];
    else if (argv[i] === '--out') o.out = argv[++i];
    else throw new Error(`Unknown option ${argv[i]}`);
  }
  if (!['discover', 'recheck'].includes(o.mode)) throw new Error('Usage: top-places.mjs discover|recheck [--city slug] [--category slug] [--dry-run] [--out dir]');
  return o;
}

async function main() {
  const o = args(process.argv.slice(2));
  const config = readJson('data/top-places.config.json');
  const published = readJson('data/top-places.json').places;
  const outDir = path.resolve(ROOT, o.out || 'reports');

  if (o.mode === 'recheck' && !published.length) {
    console.log('data/top-places.json lists no places yet: nothing to re-check.');
    return 0;
  }
  if (o.dryRun) {
    if (o.mode === 'discover') {
      const lists = plan(config, o);
      const most = lists.length * (config.searchPages + config.detailsPerList);
      console.log(`${lists.length} list${lists.length === 1 ? '' : 's'}: at most ${lists.length * config.searchPages} Text Search requests and ${lists.length * config.detailsPerList} Place Details requests (${most} in all, plus retries).`);
    } else {
      console.log(`${published.length} Place Details requests (plus retries).`);
    }
    return 0;
  }
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) {
    console.error('GOOGLE_MAPS_API_KEY is not set. See docs/TOP-PLACES.md.');
    return 2;
  }
  const api = client(key);
  const report = o.mode === 'discover' ? await discover(config, api, o) : await recheck(config, api, published);
  fs.mkdirSync(outDir, { recursive: true });
  const base = path.join(outDir, `top-places-${o.mode}`);
  fs.writeFileSync(`${base}.json`, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(`${base}.md`, markdown(report) + '\n');
  console.log(`${api.requests} requests. Report: ${path.relative(ROOT, base)}.md`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown(report) + '\n');
  if (o.mode === 'recheck') {
    const bad = report.results.filter((r) => r.status === 'reject');
    for (const r of report.results.filter((x) => x.status !== 'pass')) {
      console.log(`${r.status === 'reject' ? 'REMOVE' : 'CHECK'}: ${r.name} (${r.city}, ${r.category}): ${r.reasons.join('; ')}`);
    }
    return bad.length ? 1 : 0;
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => { process.exitCode = code; }, (err) => { console.error(err.message); process.exitCode = 2; });
}
