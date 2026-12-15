# Private Search Console analysis

Run after generating the query library. Keep the export and the report outside this repository. Both contain private queries. Use a trusted local terminal, never public CI logs. This command reads one file, makes no network requests and sends the report to stdout. It does not authenticate a Google account, verify export provenance or change the candidate library.

```sh
node seo/scripts/reporting/gsc.mjs "$HOME/private/sword-gsc.json"
node --test seo/tests/mapping/gsc.test.mjs
```

## Review historical pages before deployment

Run the same command on a separate web export with `"dimensions": ["page"]`. Each row has `keys: [absolutePageUrl]`, clicks, impressions and average position. Keep this file outside the repository. The result retains the original URL, checks it against the reviewed page map and exact redirect rules, and flags index-file aliases, unlisted paths, differing hosts and other cases for review. Use the page report even when queries are missing. Do not combine its totals with a query export.

Use URL Inspection and live HTTP responses to confirm the actual state. An impression is historical evidence only. A build canonical or redirect rule cannot establish what Google selected or what a host serves. Do not remove, redirect or deindex a flagged URL automatically.

## Preparing a query and page input

Use [Search Analytics query](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) with web search, a single consistent set of filters, and exactly the two dimensions `query` and `page`. Keep the same date interval and filters across paginated requests. Preserve each row's original `keys`, `clicks`, `impressions`, `position` and optional fractional `ctr`. Append the returned rows once, in their original dimension order. Never join a query-only export to a page-only export. Exclude credentials.

The API response does not include all request metadata. Wrap its rows in the following fields from the request. The example contains no observations. Date boundaries are inclusive in Pacific time.

```json
{
  "siteUrl": "sc-domain:swordandbannerguide.com",
  "startDate": "2026-12-01",
  "endDate": "2026-12-07",
  "type": "web",
  "scope": "overall",
  "dimensions": ["query", "page"],
  "rows": []
}
```

The HTTPS root prefix property is also supported. For a domain property, limit the extract to the bare host and www. Retain the actual URL, including protocol, trailing slash and parameters, to expose landing differences. Keep separate exports for different scopes. Use an empty array only if the API returned no rows.

## Interpreting the report

- Totals use only visible query/page rows. CTR equals total clicks divided by impressions. Average position is weighted by impressions. These totals can differ from property-level reports. A missing group returns null.
- Calculator, demo and library are independent whole-token query groups and can overlap. A hit on /library/ is counted separately and cannot establish demand for a Library page.
- Candidate matching uses exact normalized text, including punctuation normalization. Review unmatched terms manually for synonyms or new needs. Different landings and split traffic are review signals. They do not justify changing an existing URL without approval.
- Store the report privately alongside the export, request filters and extraction date. Never commit raw terms or output. Missing rows can reflect limited data or truncation.
