# Affiliate partners and analytics events

## 1. Partner configuration: `data/affiliates.json`

There is one file for every page and every language (EN, FR and ES). Since 20 December 2026,
**GetYourGuide, Viator and DiscoverCars are switched on** with the links from their partner dashboards.
Booking.com, Agoda and Airalo stay off, with no link or ID, until their programmes approve the site.

Since 28 December 2026, **Stay22** is switched on in the accommodation card ("Places to stay"). It reuses the
five Allez links from `links` (Marrakech medina, Fes el-Bali, Essaouira medina, Ouarzazate, Merzouga), so it
appears only on guides and itineraries whose place has one of those links, never elsewhere. No Stay22 script
is loaded: these are plain links.

| Field | Meaning |
|---|---|
| `id` | Short id, sent in analytics events as `provider` (`booking`, `agoda`, `getyourguide`, `viator`, `discovercars`, `airalo`). |
| `name` | Brand name shown on the link. |
| `category` | `accommodation`, `activity` or `transport`. Decides which slot the link appears in and the translated label beside it. |
| `enabled` | `false` by default. Only `true` (the boolean, not a string) shows the link. |
| `baseUrl` | Paste the approved link from the partner's dashboard here. It must be `https` and on one of `domains`. |
| `trackingId` | Your partner or affiliate ID, exactly as the partner gives it. |
| `trackingParam` | Use this only if the link from the dashboard does not already carry your ID: the name of the query parameter the partner's documentation gives for it. Leave it empty otherwise. |
| `disclosureLabel` | Shown beside the link. It is translated for FR and ES (`Affiliate link` → `Lien affilié` / `Enlace de afiliado`). |
| `domains` | The hosts the link may point to. A link anywhere else is ignored. |
| `placeUrls` | Optional. The partner's own page for each place (`marrakech`, `merzouga`, `fes`…), such as its Marrakech tours or Marrakech car hire. The query parameters of the checked `baseUrl` (the tracking) are copied onto it. A page on another host, or a place with no entry, falls back to `baseUrl`. |
| `placesOnly` | Optional, `true` or absent. With `true` the provider is shown only where `placeUrls` has a valid page for the page's place: no fallback to `baseUrl` (used for Stay22, whose links are made per area). |
| `skipContexts` | Optional. Page contexts (`data-reco-context`) where the provider stays off even though the place matches, such as `high-atlas` for a Marrakech hotel search. |
| `button` | Optional. English button text used in place of the card's usual "See stays on {name}"; add its FR and ES translation to `assets/js/i18n.js`. |

Top level, `contextPlaces` maps each slot's `data-reco-context` (`3-days-marrakech`, `meknes`…) to one of
those places, so the Meknes guide links to Fes tours and the Sahara route to Merzouga desert trips. A
context missing from the map is used as the place name itself.

Ways to put your ID in the link:

- Most partner dashboards give a complete link with your ID already in it. Paste it into `baseUrl` and
  leave `trackingId` and `trackingParam` empty, or copy the ID into `trackingId` for your records.
- Or write `{trackingId}` in `baseUrl` where the ID goes, for example `https://…/?<param>={trackingId}`,
  and put the ID in `trackingId`. Take `<param>` from the partner's documentation; do not guess it.
- Or set `trackingParam` to that parameter name, and the ID is added to `baseUrl` as `?<param>=<ID>`.

### Enabling or disabling a provider

1. Get approved by the partner programme and copy your own link and ID from its dashboard.
2. Edit that provider's entry in `data/affiliates.json`: fill in `baseUrl` (and `trackingId` if
   needed), then set `"enabled": true`.
3. Run `npm run test:unit` (this checks the rules in `assets/js/affiliates.js`), then open a city page
   and check the "Book with our partners" block.

   The tests `shipped config: six providers, only approved ones on` and `every page context has a place
   page` in `scripts/test/affiliates.test.mjs`, and `shipped config (approved partners only)` in
   `tests/affiliates.spec.js`, stop partners being switched on by accident. Update them in the same
   commit as the real link.
4. To disable a provider, set `"enabled": false`. Its link disappears from every page in every language.

## 2. Recommendation component

**Files:** `assets/js/affiliates.js` (rules, no DOM) and `assets/js/recommendations.js` (rendering).

**Slot.** The slot is `<aside class="note reco" data-reco="accommodation activity transport" data-reco-context="<page>">`.

- **Where it appears:** the 14 destination guides (before "Plan your trip") and the 16 itinerary pages
  (before "Plan the rest of your trip"), in EN, FR and ES.
- **What it always shows:** three non-commercial planning tips: where to stay, agreeing terms for tours,
  and getting around. These are written in the page itself, so they are translated by the catalogues,
  indexed by search engines and readable without JavaScript.
- **When a partner is switched on:** site.js loads recommendations.js only on pages that have a slot.
  The script reads the config and adds a "Book with our partners" block for each provider that passes
  every check:
  - Links use `target="_blank"` and `rel="sponsored noopener"`, and include a screen-reader "(opens in a
    new tab)".
  - Each link shows its category and disclosure label.
  - No closing disclosure sentence: the "Affiliate link" label on each card is the disclosure (decided 21 December 2026).
- **What it never adds:** popups, banners, prices, availability or invented offers.
- **When a provider fails a check:** it is skipped silently. A provider fails if it is disabled, has an
  empty, malformed or non-https link, points to the wrong domain, or uses `{trackingId}` with no ID.

**Adding a slot to another page.** Copy the `<aside>` from a destination page, give it a new
`data-reco-context`, and list only the categories that fit the page in `data-reco`.

## 3. Analytics events (Google Analytics 4)

**File:** `assets/js/track.js`. Events go through the existing GA4 tag (`assets/js/analytics.js`).
There is no second script and no extra configuration.

`window.gtag` only exists once analytics is allowed:

- only after the visitor clicks "Accept analytics" (every visitor is asked first);
- never for automated browsers.

Before that, `track()` sends nothing, and every tool works the same. No personal data is sent: only
page paths, page ids, place ids and tool settings. Every event also carries `page_language` (`en`,
`fr` or `es`).

| Event | When | Parameters |
|---|---|---|
| `affiliate_click` | A partner link is clicked | `provider`, `affiliate_category`, `content_context` (the slot's page id) |
| `cta_click` | An internal call-to-action link is clicked: route CTA, pill links, "Plan your trip" links, recommendation tips, buttons in the content | `link_path`, `content_context` |
| `planner_interaction` | A planner button is used: add stop, fix nights, open in Maps (only once the plan is valid), share, copy link, print, clear | `action` (`add_stop`, `fix_nights`, `open_maps`, `share`, `copy_link`, `print`, `reset`), `content_context` |
| `budget_estimate` | An estimate is shown and left unchanged for 1.5 s (not one event per keystroke) | `travel_style`, `trip_days`, `travellers` |
| `route_finder_search` | Both places are chosen in the route finder | `route_from`, `route_to` (place ids) |

**Tracking another button or link.** Add `data-track-event="event_name"` to it. Any
`data-track-foo-bar="x"` attribute on the same element becomes the parameter `foo_bar: "x"`.

To report on these parameters in GA4, register them as custom dimensions
(Admin → Custom definitions).

## 4. Before switching on any partner

- **Approval:** be approved by each programme and use only the links and IDs from your own dashboard.
- **Privacy notice:** update `privacy.html` (EN, FR and ES catalogues) to say the site contains
  affiliate links and that partners may set their own cookies after a click.
- **About page:** update the editorial policy in `about.html`. It currently says
  the guide is independent. Explain that affiliate links may earn a commission and do not affect what is recommended.
- **Partner rules:** check each programme's own rules on disclosure, link format and allowed
  placements.

## Where partner cards appear (21 December 2026)

Partner offers are photo cards (`assets/js/recommendations.js`), shown at most twice on a guide so
they never outweigh the travel information:

- **One card beside the section it helps with**, from a `<div class="reco-inline no-print"
  data-reco-inline="activity|transport" data-reco-context="…">` placed in the page: tours after the
  sights on destination guides and after the day-by-day plan on itineraries; desert trips in the
  Sahara and Agafay guides; car hire beside the driving section (Getting around) and the airport
  transfers (Which airport).
- **The box at the end of the guide** (`aside.reco[data-reco]`).

Car hire (`transport` in `data-reco`) is listed only where driving genuinely helps: the south,
desert, mountains and coast, and road-trip routes. City guides and city or train routes have none.
The visa and what-to-wear guides carry no offers. No card at the top of a page, and no card
between individual sights.

Outbound links carry the partner codes (GetYourGuide `partner_id`, Viator `pid`/`mcid`/`campaign`,
DiscoverCars `a_aid`); `scripts/test/affiliates.test.mjs` checks every page context. Whether a
booking is credited can only be seen in each partner's dashboard.

## Plain affiliate text links (22 December 2026)

`data/affiliates.json` also has a `links` object of plain text links that are written into the
HTML by `npm run sync` (`scripts/stay-links.mjs`), not by a script in the browser:

- `stayMarrakech`, `stayFes`, `stayEssaouira`, `stayOuarzazate`, `stayMerzouga`: Stay22 Allez
  links (Stay22 Hub → Link Generator, "Let Stay22 optimize each click", one campaign ID per
  area). On `where-to-stay.html` only, one sentence follows the "See the … guide" paragraph at
  the end of each area section: the link (new tab, `rel="sponsored noopener noreferrer"`,
  `data-affiliate-provider="stay22"` so a click counts as `affiliate_click` after consent) and
  the disclosure in the same paragraph. The French and Spanish sentences are in
  `i18n/*/where-to-stay.txt`; the link text and the sentence are separate catalogue entries, so
  changing a URL needs no new translation.
- `flights`, `cars`, `tours`: no link yet, nothing is shown.

An empty value leaves the link and its sentence out, and the page goes back to what it was. Only
a plain `https` URL is used; a value with markup, a `<script>`, an iframe or widget code is
skipped. No Stay22 script, map widget or search form is on the site, and the Content-Security-Policy
is unchanged. After editing a value, run `npm run sync && npm run search`.
