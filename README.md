# EV Receipts

[EV Receipts on CoolCode](https://coolcode.ca/evreceipts/) · [Sources and method](https://coolcode.ca/evreceipts/#method)

Compare the electric vehicles in federal incentive requests. Pick two regions, switch between purchases and leases and follow a model by month.

<!-- coolcode:guide -->
Compare British Columbia with Nova Scotia. Tesla Model Y leads in B.C. with 2,791 requests. Toyota Prius PHEV leads in Nova Scotia with 168. Try Lease or choose a bar to see that model by month and find its CSV records.
<!-- /coolcode:guide -->

## What the records mean

Transport Canada’s November 2026 Electric Vehicle Affordability Program file covers requests dated March 30 to November 30, 2026. Each CSV row is a request. Retain all requests even if they look alike. Group by recipient region, request month, make and model, agreement, technology and eligible amount. A region’s selected requests are the denominator for that region. Leave the share undefined when there are none. The file cannot establish approvals, payouts or total vehicle sales. The publisher revises the monthly data. This comparison fixes the November 2026 edition for reproducibility.

The footer shows the date the inputs were checked. This is a reviewed snapshot. The date does not imply continuous monitoring. The publisher links, file names and SHA-256 checksums are in [sources.json](sources.json).

## Privacy and navigation

Search and selection run locally. The tool uses no cookies or browser storage. The link you copy includes the selected record or comparison, so check the URL before sharing it. The shared CoolCode counter identifies the tool. Following a source link opens the publisher’s site. Fonts are self-hosted with their licences in web/. Use relative paths for assets and keep the final navigation pass in scripts/build.py after generating all pages.

## Expand or customize

1. Edit [web/presets.json](web/presets.json). Set regions to two published recipient regions or Canada, model to a published make and model, and pageSize to a positive integer. The first entry opens by default. Visitors can use the complete index.
2. A preset change needs no network refresh. For a source change, download the official files, check their layout and coverage, calculate each digest with `sha256sum` and edit the URL, file name and digest in sources.json. Advance edition to the actual review date. Replace the single cumulative file and its expected count and date range in sources.json. Keep the previous version in Git and compare the overlap for revisions. Never append overlapping EVAP editions or merge the earlier iZEV program. Recheck the fields and validation in scripts/collect.py for a new edition.
3. Run `python3 scripts/collect.py --output /tmp/evreceipts-review.json`. Add `--cache /path/to/files` to read the named files offline. Review changes in counts, any missing values, the worked examples and exact source references before copying the result to web/records.json. Keep earlier releases available in Git. Update dates and examples in web/index.html, tool.json, this guide and the tests as needed.
4. Run the checks below. Preview with `python3 -m http.server 8000 --directory dist`. Check the selected examples and the sources on desktop and mobile. Commit only reviewed inputs, source, tests and documentation. Verify both Git email fields and run `git push origin main`. The Pages workflow builds offline and publishes after tests pass.
5. Verify the live page, then follow the [CoolCode release checklist](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) including guide, metadata and operations checks.

## Checks

The build requires Python 3. Browser checks use Playwright and Chromium.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
```
