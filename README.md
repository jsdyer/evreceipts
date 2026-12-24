# EV Receipts

[EV Receipts on CoolCode](https://coolcode.ca/evreceipts/) · [Sources and method](https://coolcode.ca/evreceipts/#method)

Compare the electric vehicles in federal incentive requests. Pick two regions, switch between purchases and leases and follow a model by month. [See China import quota utilization and registrations](https://coolcode.ca/evreceipts/#view=quota) in a separate panel.

<!-- coolcode:guide -->
Compare British Columbia with Nova Scotia. Tesla Model Y leads in B.C. with 2,791 requests. Toyota Prius PHEV leads in Nova Scotia with 168. Try Lease or choose a bar to see that model by month and find its CSV records. In the China import quota panel, switch to Running total to see how both periods contribute to the annual figure.
<!-- /coolcode:guide -->

## What the records mean

Transport Canada’s November 2026 Electric Vehicle Affordability Program file covers requests dated March 30 to November 30, 2026. Each CSV row is a request. Retain all requests even if they look alike. Group by recipient region, request month, make and model, agreement, technology and eligible amount. A region’s selected requests are the denominator for that region. Leave the share undefined when there are none. The file cannot establish approvals, payouts or total vehicle sales. The publisher revises the monthly data. This comparison fixes the November 2026 edition for reproducibility.

The footer shows the date the incentive data were checked. This is a reviewed snapshot. The date does not imply continuous monitoring. The publisher links, file names and SHA-256 checksums are in [sources.json](sources.json).

## Imports and registrations

- [Global Affairs Canada](https://www.eics-scei.gc.ca/report-rapport/Imports_of_electric_vehicles_from_China.htm) lists annual maximum, utilized and remaining quantities, with subtotals by period and month. We check the arithmetic at all levels before computing utilized divided by maximum. Year 1 runs from March 1, 2026 to February 28, 2027. See [notice 1168](https://www.international.gc.ca/trade-commerce/controls-controles/notices-avis/1168.aspx?lang=eng) for carry-forward terms. A future zero placeholder displays as a dash. Monthly counts are for the selected report, whose latest month may still be open. The monthly CSV keeps both original and cumulative counts.
- [Statistics Canada table 20-10-0088-01](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=2010008801) gives new Canadian vehicle registrations by assembly region from 2017 Q1. A share divides the selected total by registrations for the same quarter and fuel group across all origins. The year-over-year difference compares equal quarters. Zero-emission includes battery electric and plug-in hybrid. North America covers Canada, Mexico and the US. Asia cannot identify China or brand. Adapted under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence).
- Quota utilization includes some hybrids and buses. It is a different measure from registrations, EVAP requests and sales. No records are linked across these datasets. The [trade archive](https://coolcode.ca/evreceipts/quota.json) preserves dated reports and registration table versions with original URLs and SHA-256 digests. Report dates use Eastern time. Collection dates use UTC. A previous release remains selectable after the source rolls forward.

## Privacy and navigation

Search and selection run locally. The tool uses no cookies or browser storage. The link you copy includes the selected record or comparison, so check the URL before sharing it. The shared CoolCode counter identifies the tool. Following a source link opens the publisher’s site. Fonts are self-hosted with their licences in web/. Use relative paths for assets and keep the final navigation pass in scripts/build.py after generating all pages.

## Expand or customize

For quota and registration data, edit [trade-sources.json](trade-sources.json) to set the official report and table URLs and starting selections. For example, change default_origin to Europe. Run `python3 scripts/refresh.py` weekly from the repository root. For local replay, add `--offline PATH` with report.html, reg.zip and table.html. New reports append to web/quota.json after validation. A changed schema or failed reconciliation stops publication. Review quota notices when the allocation year changes. The weekly job is separate from the reviewed incentive workflow. Include the collector in the schedule guard and independent Linux watchdog, using checked in web/quota.json. Run the checks below and commit web/quota.json with approved source and documentation changes. Follow publication steps 4 and 5. Both Git email fields for Jeffrey Dyer use 911357+jsdyer@users.noreply.github.com.

For the incentive view, follow these steps.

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

Live updates use [Statistics Canada table metadata](https://www150.statcan.gc.ca/t1/wds/rest/getAllCubesListLite) for product 20100088 and verify the final quarter against the CSV. Offline replay also accepts a saved interactive table page.
