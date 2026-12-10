"""Render the public reference pages from the checked-in source data."""

from csv import writer
from html import escape
from json import dumps, loads
from math import cos, radians
from pathlib import Path

from research import dashboard

ROOT = Path(__file__).resolve().parent
DIST = ROOT.parent.parent / "daycare"
DATA = ROOT / "data"

def read(path):
    return loads(path.read_text(encoding="utf-8"))

def save(name, html):
    (DIST / name).write_text("\n".join(line.rstrip() for line in html.strip().splitlines()) + "\n", encoding="utf-8")

scca = read(DATA / "scca.json")
budget = read(DATA / "budget.json")
programs = read(DATA / "programs.json")
history = read(DATA / "history.json")
counties = scca["rows"]
state = scca["state"]
nc_pre_k_report = next(p["links"][1]["url"] for p in programs if p["id"] == "nc-pre-k")
license_data = "https://www.earlyyearsnc.org/research/nc-ece-data-repository"
nc_pre_k_counties = "https://www.ncdhhs.gov/media/30115/open"
head_start_locations = "https://headstart.gov/about-us/article/head-start-service-location-datasets"
idea_counts = "https://www.dpi.nc.gov/districts-schools/classroom-resources/exceptional-children/data-state-performance-plans"
fact_sheets = "https://ncchildcare.ncdhhs.gov/Home/DCDEE-Sections/Subsidy-Services/Fact-Sheets"
rate_tables = "https://ncchildcare.ncdhhs.gov/Read/market-rates"
rate_policy = "https://policies.ncdhhs.gov/wp-content/uploads/Chapter-17-CN-26-05-Payment-Rates-RED-2-1.pdf"
rate_decoupling = "https://policies.ncdhhs.gov/wp-content/uploads/scca-admin-ltr-02-23-decoupling-private-pay-rates.pdf"
rate_study = "https://ncchildcare.ncdhhs.gov/Provider/Child-Care-Subsidy/Market-Rate-Study"
rate_law = "https://house.ncleg.gov/EnactedLegislation/SessionLaws/HTML/2025-2026/SL2026-42.html"
facility_search = "https://ncchildcare.ncdhhs.gov/ChildCareSearch"
allocation_archive = "https://ncchildcare.ncdhhs.gov/Home/DCDEE-Sections/Subsidy-Services/Subsidy-Funding-Authorization"
state_contacts = "https://www.ncdhhs.gov/divisions/social-services/local-dss-directory"
program_nav = [
    ("County map", "county-map.html?v=20261210b"),
    ("Research", "research.html?v=20261210b"),
    ("QRIS", "qris.html?v=20261210b"),
]
supporting_pages = [
    ("How SCCA works", "scca.html"),
    ("Budget", "budget.html"),
    ("Subsidy rates", "rates.html"),
    ("History", "history.html"),
    ("Other early childhood programs", "programs.html"),
    ("Sources and data notes", "sources.html"),
]

def link(title, url, classes=""):
    css = f' class="{classes}"' if classes else ""
    return f'<a href="{escape(url, quote=True)}"{css}>{escape(title)}</a>'

def link_list(*items):
    return '<div class="sourcelinks">' + "".join(link(title, url) for title, url in items) + "</div>"

def page(title, description, body, active="", scripts=()):
    nav = "".join(
        f'<a href="{url}"{" aria-current=page" if label == active else ""}>{label}</a>'
        for label, url in program_nav
    )
    footer_nav = "".join(link(label, url) for label, url in supporting_pages)
    script_tags = "".join(f'<script src="{url}" type="module"></script>' for url in scripts)
    tab_title = f"{title} | NC Child Care" if title != "North Carolina Child Care" else title
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="{escape(description, quote=True)}">
  <title>{escape(tab_title)}</title>
  <link rel="icon" href="mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="site.css">
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="top">
    <div class="wrap navrow">
      <a class="brand" href="county-map.html?v=20261210b" aria-label="North Carolina Child Care home"><span class="mark" aria-hidden="true">NC</span> Child Care</a>
      <nav aria-label="Main navigation">{nav}</nav>
    </div>
  </header>
  <main id="main">
    {body}
  </main>
  <footer class="footer"><div class="wrap">
    <p>North Carolina SCCA research · Reviewed November 30, 2026</p>
    <nav class="footer-links" aria-label="Supporting pages">{footer_nav}</nav>
  </div></footer>
  {script_tags}
</body>
</html>'''

def heading(title, text):
    return f'<header class="pagehead"><div class="wrap"><h1>{escape(title)}</h1><p>{escape(text)}</p></div></header>'

def metric(value, label, note):
    return f'<div class="metric"><strong class="number">{escape(value)}</strong><b>{escape(label)}</b><small>{escape(note)}</small></div>'

def dollars(value):
    formatted = f"${abs(value):,}"
    return f"−{formatted}" if value < 0 else formatted

def percent(value, denominator, precision=1):
    return f"{value / denominator:.{precision}%}"

def money_short(value):
    if value >= 10**9:
        return f"${value / 10**9:.2f}B"
    return f"${value / 10**6:.1f}M"

def table(headers, rows, numeric_columns=(), label=""):
    header = "".join(
        f'<th scope="col"{" class=numeric" if i in numeric_columns else ""}>{escape(h)}</th>'
        for i, h in enumerate(headers)
    )
    body = "".join(
        "<tr>" + "".join(
            f'<th scope="row">{cell}</th>' if i == 0 else
            f'<td{" class=numeric" if i in numeric_columns else ""}>{cell}</td>'
            for i, cell in enumerate(row)
        ) + "</tr>"
        for row in rows
    )
    return f'<div class="tablewrap" tabindex="0" role="region" aria-label="{escape(label or headers[0], quote=True)}"><table><thead><tr>{header}</tr></thead><tbody>{body}</tbody></table></div>'

def geometry_paths(width, height, padding):
    geo = read(DIST / "nc-counties.geojson")["features"]
    counties_geometry = {
        f["properties"]["BASENAME"]: (
            [f["geometry"]["coordinates"]] if f["geometry"]["type"] == "Polygon" else f["geometry"]["coordinates"]
        )
        for f in geo
    }
    points = [point for polygons in counties_geometry.values()
              for polygon in polygons for ring in polygon for point in ring]
    lon_scale = cos(radians(sum(lat for lon, lat in points) / len(points)))
    xmin, xmax = min(lon for lon, lat in points) * lon_scale, max(lon for lon, lat in points) * lon_scale
    ymin, ymax = min(lat for lon, lat in points), max(lat for lon, lat in points)
    scale = min((width - 2 * padding) / (xmax - xmin), (height - 2 * padding) / (ymax - ymin))
    x0, y0 = (width - (xmax - xmin) * scale) / 2, (height - (ymax - ymin) * scale) / 2
    paths = {}
    for name, polygons in counties_geometry.items():
        rings = []
        for polygon in polygons:
            for ring in polygon:
                coordinates = [f"{x0 + (lon * lon_scale - xmin) * scale:.1f},{height - y0 - (lat - ymin) * scale:.1f}"
                               for lon, lat in ring]
                rings.append(f'M{" L".join(coordinates)} Z')
        paths[name] = " ".join(rings)
    return paths

dcdee_gross = sum(row[1] for row in budget["dcdee"])
dcdee_receipts = sum(row[2] for row in budget["dcdee"])
dcdee_net = dcdee_gross - dcdee_receipts
assert (dcdee_gross, dcdee_receipts, dcdee_net) == (1113815320, 828185952, 285629368)

year_end = read(DATA / "research-scca.json")
home = dashboard(year_end, scca, budget, table, metric, link_list, money_short, dollars)
save("research.html", page("North Carolina SCCA Research",
    "Research dashboard on North Carolina child care subsidies, county spending, provider participation and regulation.",
    home, "Research", ("research.js",)))

scca_program = next(p for p in programs if p["id"] == "scca")
scca_body = heading("How SCCA works", "North Carolina’s child care voucher program, administered by DCDEE within NCDHHS and delivered through county DSS offices or designated local purchasing agencies.") + f'''<section class="section"><div class="wrap">
  <h2>From eligibility to provider payment</h2>
  <ol class="scca-steps">
    <li><h3>The state allocates funding</h3><p>DCDEE blends federal and state funds and authorizes county budgets. Smart Start can contribute additional subsidy funding. An allocation is spending authority; it is distinct from actual payments.</p></li>
    <li><h3>A family applies locally</h3><p>The county reviews household circumstances, income and the need for care. Parents provide supporting documents such as paystubs and work or school schedules. Applications may be submitted in person, by mail, email or fax.</p></li>
    <li><h3>The agency determines eligibility and availability</h3><p>{escape(scca_program["eligibility"])}</p><p>Meeting the eligibility rules does not guarantee an immediate placement. Funding, provider participation and a suitable opening all matter. A place on a recorded waitlist is not necessarily a fully verified application.</p></li>
    <li><h3>The family chooses a participating provider</h3><p>Ordinary licensed centers and family child care homes generally need three or more stars. Religious-sponsored programs with a Notice of Compliance and certain other provider categories have separate rules. A voucher specifies the authorized care and parent fee.</p></li>
    <li><h3>The provider receives payment</h3><p>The approved rate depends on county, age, provider type and star rating. The parent fee is deducted from the allowable payment. Providers report care through NC FAST. Higher stars can increase the applicable scheduled rate.</p></li>
  </ol>
  <div class="helpbox"><p><strong>Scope of the figures.</strong> SCCA includes preschool and school-age children. School-age support covers care outside school hours, including breaks. The published county totals are not preschool-only counts.</p></div>
  {link_list(("Current application process", "https://ncchildcare.ncdhhs.gov/Services/Financial-Assistance/How-to-Apply"), ("Application and documentation policy", "https://policies.ncdhhs.gov/wp-content/uploads/Chapter-4-RED-CN-04-26-Application-Eligibility-Determination-and-Documentation-1.pdf"), ("Subsidy funding policy", "https://policies.ncdhhs.gov/wp-content/uploads/Chapter-2-CN1-26-Funding-for-Subsidized-Child-Care-Assistance-BLACK.pdf"), ("Provider participation and payment rules", rate_policy))}
  <div class="flowlinks">{link("Compare county access", "./")}{link("Look up payment rates", "rates.html")}{link("Read the waitlist analysis", "research.html#waitlist-change")}{link("Other programs and services", "programs.html")}</div>
</div></section>'''
save("scca.html", page("How SCCA works", "How families apply for North Carolina child care subsidies and how approved providers are paid.", scca_body, "How SCCA works"))

groups = list(dict.fromkeys(p["group"] for p in programs))
sections = []
for group in groups:
    entries = []
    for p in (p for p in programs if p["group"] == group and p["id"] != "scca"):
        dialog = ""
        for label, value in (("Eligibility", p["eligibility"]), ("Who does what", p["delivery"]),
                             ("How to get started", p["access"]), ("Reported figures", p["measure"])):
            if value:
                dialog += f"<div><dt>{label}</dt><dd>{escape(value)}</dd></div>"
        sources = link_list(*[(ref["label"], ref["url"]) for ref in p["links"]])
        entries.append(f'''<details class="entry" id="{p["id"]}">
    <summary><div><small>{escape(p["ages"])}</small><h3>{escape(p["name"])}</h3><p>{escape(p["summary"])}</p></div></summary>
    <div class="entry-body"><dl>{dialog}</dl>{sources}</div>
  </details>''')
    sections.append(f'<section class="program-group" data-group="{escape(group)}"><h2 class="groupname">{escape(group)}</h2><div class="programs">{"".join(entries)}</div></section>')
group_options = "".join(f'<option>{escape(group)}</option>' for group in groups)
directory = heading("Other early childhood programs", "Supporting reference for the SCCA research dashboard: programs that complement, overlap with, or operate alongside child care subsidies.") + f'''
<div class="wrap section">
  <div class="toolbox" id="program-controls" hidden>
    <div class="control"><label for="program-search">Search programs</label><input type="search" id="program-search" placeholder="Try Head Start, licensing or home visiting"></div>
    <div class="control"><label for="program-group">Topic</label><select id="program-group"><option value="">All topics</option>{group_options}</select></div>
    <p id="program-results" class="count" role="status"></p>
  </div>
  {"".join(sections)}
  <p id="no-programs" class="helpbox" hidden>No programs match. Try another search or select all topics.</p>
</div>'''
save("programs.html", page("Other early childhood programs", "Directory of North Carolina early care, education and related public services.", directory, "Programs", ("programs.js",)))

entries = []
for event in history:
    entries.append(f'''<div class="event">
      <p class="year">{escape(event["year"])}</p>
      <article><h3>{escape(event["title"])}</h3><p>{escape(event["body"])}</p>{link(event["source"], event["url"])}</article>
    </div>''')
timeline = heading("SCCA and regulation: the historical context",
                   "A timeline of public subsidies, licensing, early education and services for young children and their families.") + f'''
<div class="wrap section" aria-label="Timeline">
  <div class="flowlinks timeline-links">
    <a href="#first-subsidies">First state subsidies</a>
    <a href="#smart-start-history">Smart Start</a>
    <a href="#prek-history">More at Four and NC Pre-K</a>
    <a href="#latest-history">2025–26 changes</a>
  </div>
  <div class="timeline">{"".join(entries)}</div>
</div>'''
for text, anchor in (("1964", "first-subsidies"), ("1993", "smart-start-history"),
                     ("2001", "prek-history"), ("July 2025", "latest-history")):
    timeline = timeline.replace(f'<div class="event">\n      <p class="year">{text}', f'<div class="event" id="{anchor}">\n      <p class="year">{text}', 1)
save("history.html", page("History", "A sourced timeline of North Carolina child care subsidies, licensing, early education and child development policy.", timeline, "History"))

def budget_rows(dataset, divisor):
    items = []
    for name, gross, receipts, *slug in dataset:
        display = link(name, "scca.html" if slug[0] == "scca" else "programs.html#" + slug[0]) if slug else escape(name)
        items.append((display, dollars(gross), percent(gross, divisor, 2), dollars(receipts),
                      dollars(gross - receipts)))
    return items

gf = budget["generalFund"]
budget_headers = ("Budget purpose", "Gross", "Share of division gross", "Receipts", "Net")
subsidy_gross = sum(r[1] for r in budget["dcdee"][:2])
subsidy_net = subsidy_gross - sum(r[2] for r in budget["dcdee"][:2])
other_funding = []
for name, amount, period, scope, source, slug in budget["additional"]:
    section_id = ' id="federal"' if slug == "head-start" else ""
    other_funding.append((
        f'<span{section_id}>{link(name, "programs.html#" + slug)}</span>',
        dollars(amount), escape(period), f"{escape(scope)} {link('Source', budget[source])}"
    ))

budget_page = heading("SCCA funding and spending",
    "Track subsidy appropriations, county allocations and provider payments. Broader early childhood budgets are available below as supporting context.") + f'''
<section class="section"><div class="wrap">
  <div class="section-head"><h2>FY 2026–27 state budget</h2></div>
  <div class="metrics">
    {metric(money_short(subsidy_gross), "Gross SCCA budget lines", "FY 2026–27 · Two subsidy budget purposes")}
    {metric(money_short(subsidy_net), "Net state appropriation for SCCA", "Gross SCCA requirements less estimated receipts")}
    {metric(percent(subsidy_net, gf, 2), "SCCA share of state General Fund appropriations", f"Net appropriation divided by {money_short(gf)} statewide")}
  </div>
  {link_list(("Revised certified DCDEE budget · August 28, 2026", budget["dcdeeSource"]), ("Statewide net appropriations · Appendix A", budget["stateSource"]))}
  <div class="budget-break" id="dcdee">
    <details class="paper"><summary>Supporting context: full DCDEE budget</summary><div class="inside"><h3>DCDEE budget by purpose</h3>
    {table(budget_headers, budget_rows(budget["dcdee"], dcdee_gross), (1, 2, 3, 4), "DCDEE budget by purpose")}
    <p class="note">Gross requirements are planned expenses. Estimated receipts include federal awards, transfers and other collections. Net equals gross requirements less estimated receipts. A negative net on a line indicates receipts exceed gross requirements for that purpose. Share equals each gross line divided by {dollars(dcdee_gross)}.</p>
    <div class="helpbox">
      <p><strong>Child care subsidy in the division budget.</strong> The two SCCA lines together total {dollars(subsidy_gross)} gross, or {percent(subsidy_gross, dcdee_gross)} of the DCDEE budget. Their combined net is {dollars(subsidy_net)}, or {percent(subsidy_net, gf, 2)} of statewide net General Fund appropriations.</p>
      <p><strong>NC Pre-K funding.</strong> The Education Lottery Fund allocates $78,252,110 to prekindergarten in FY 2026–27. The lottery transfer is part of the funding for the NC Pre-K program. {link("2026 Appropriations Act § 2A.1", budget["law"])}</p>
    </div>
  </div></details></div>
</div></section>
<section class="section" id="county-funding"><div class="wrap">
  <h2>SCCA county allocations and payments</h2>
  <p>The state reports direct-service allocations across all counties and payments to providers. The report combines Smart Start and other SCCA direct-service dollars.</p>
  <div class="metrics">
    {metric(money_short(state["allocation"]), "Combined allocation", "FY 2026–27 · October 2026 report")}
    {metric(money_short(state["ytdSpend"]), "Payments through October 2026", "July–October · First four payment months")}
    {metric(percent(state["ytdSpend"], state["allocation"]), "Reported share of allocation spent", "Year-to-date payments divided by reported allocation")}
  </div>
  <p class="note">The division budget authorizes expenses for administration and other purposes as well as direct services. The expenditure report tracks direct-service allocations and payments. County allocations can change during the year.</p>
  {link_list(("October expenditure report", scca["url"]), ("Allocation notices", allocation_archive), ("County map and downloads", "./"))}
</div></section>
<section class="section" id="other-funding"><div class="wrap">
  <details class="paper"><summary>Supporting context: funding outside DCDEE</summary><div class="inside"><h2>Funding outside DCDEE</h2>
  <p>Selected early childhood budget lines in the Division of Child and Family Well-Being and other federal funding in North Carolina.</p>
  {table(budget_headers, budget_rows(budget["dcfw"], budget["dcfwGross"]), (1, 2, 3, 4), "Division of Child and Family Well-Being selected budget lines")}
  <p class="note">FY 2026–27 certified budget. Shares use the division’s {dollars(budget["dcfwGross"])} gross budget. Nutrition lines cover the full programs, including eligible participants beyond preschool children.</p>
  {link_list(("Revised certified Division of Child and Family Well-Being budget", budget["dcfwSource"]))}
  <div class="budget-break">
    <h3>Federal funding reported for specific programs</h3>
    {table(("Program", "Reported amount", "Period and basis", "Coverage"), other_funding, (1,), "Federal funding reported for specific programs")}
    <p class="note">The rows use different reporting periods and funding definitions. Local partners can use multiple funding streams to support one classroom. Use each figure with its stated scope.</p>
  </div>
</div></details></div></section>
<section class="section"><div class="wrap">
  <h2>How public funds reach providers</h2>
  <dl class="definitions">
    <div><dt>CCDF</dt><dd>The federal Child Care and Development Fund combines discretionary, mandatory and matching funding. NC DHHS uses these funds for SCCA and allowable activities such as provider training and quality improvement.</dd></div>
    <div><dt>TANF and SSBG</dt><dd>The Temporary Assistance for Needy Families and Social Services Block Grant are federal funding sources that can support child care. The state combines applicable allocations for local SCCA administration.</dd></div>
    <div><dt>State appropriations and lottery</dt><dd>The General Assembly appropriates state dollars for child care and early education, including Smart Start, SCCA and NC Pre-K. The lottery funds part of NC Pre-K.</dd></div>
    <div><dt>Head Start</dt><dd>The U.S. Office of Head Start typically awards grants directly to community providers. NC DPI coordinates the program’s connections to state services.</dd></div>
    <div><dt>Title I and IDEA</dt><dd>The U.S. Department of Education provides funds through state agencies. Districts decide how much Title I funding to use for preschool. IDEA Part B supports public school special education, and IDEA Part C supports early intervention through NC DHHS.</dd></div>
    <div><dt>Local and private funding</dt><dd>Counties, cities, school districts and private partners may add funding or operate local programs. The state funding study documents examples and their sources.</dd></div>
  </dl>
  {link_list(("NC DHHS subsidy funding policy", "https://policies.ncdhhs.gov/wp-content/uploads/Chapter-2-CN1-26-Funding-for-Subsidized-Child-Care-Assistance-RED.pdf"), ("North Carolina early childhood funding inventory", budget["inventorySource"]))}
</div></section>'''
save("budget.html", page("Funding and spending", "FY 2026–27 North Carolina early care and education budget totals, program funding and SCCA allocations.", budget_page, "Budget"))

rates = read(DIST / "rates.json")
county_options = "".join(f'<option>{escape(row["county"])}</option>' for row in counties)
rate_page = heading("Child care subsidy rates", "Look up the published monthly market rates that North Carolina uses to set SCCA payments. These schedules took effect October 1, 2026.") + f'''
<section class="section"><div class="wrap">
  <div class="toolbox" id="rate-controls" hidden>
    <div class="control"><label for="rate-county">County</label><select id="rate-county">{county_options}</select></div>
    <div class="control"><label for="rate-provider">Provider type</label><select id="rate-provider"><option value="centers">Child care center</option><option value="homes">Family child care home</option></select></div>
    <a class="btn" href="subsidy-market-rates.csv" download>Download rate data (CSV)</a>
  </div>
  <div id="rate-table" aria-live="polite"></div>
  <p class="note" id="rate-dose">Effective August 1, 2023, North Carolina stopped using private tuition to cap the approved subsidy rate for licensed child care centers and homes. October 1, 2026 is the effective date for the updated schedules and the statewide floor, not the removal of the cap. The approved rate follows the applicable state schedule for the provider type, county, star rating and child’s age. The actual payment may still differ because of parent fees or service adjustments.</p>
  {link_list(("Official center schedule", rates["types"]["centers"]["url"]), ("Official family child care home schedule", rates["types"]["homes"]["url"]), ("SCCA payment policy · Chapter 17", rate_policy), ("August 2023 implementation letter", rate_decoupling))}
</div></section>
<section class="section"><div class="wrap">
  <h2>How the October 2026 schedule was set</h2>
  <p>For three- through five-star providers, DCDEE used the highest applicable benchmark from the 2023 county market rate at the 75th percentile, the 2021 statewide rate at the 75th percentile, and each county’s previous rate. DCDEE also adjusted the schedules where needed to maintain progression across the three star levels. The one- and two-star schedules carried forward the prior rates.</p>
  <p>North Carolina’s 2025 Market Rate Survey, completed with NC State University, includes alternatives for setting rates with and without star ratings. The rates above come from the October 2026 schedules issued under the appropriations act and its technical corrections.</p>
  {link_list(("Current rate tables and FAQ", rate_tables), ("Session Law 2026-42 § 3.2", rate_law), ("2025 Market Rate Survey and earlier surveys", rate_study))}
</div></section>'''
save("rates.html", page("Subsidy rates", "Current North Carolina child care subsidy market rates by county, provider type, star and child age.", rate_page, "Rates", ("rates.js",)))

county_page = f'''
<section class="section map-section"><div class="wrap">
  <h1>North Carolina Child Care</h1>
  <p class="map-intro">Explore subsidies, waitlists, spending, and child care supply across all 100 counties. Hover over the map to preview a county. Click a county to pin its figures and access its subsidy rates; select Resume hover to unlock.</p>
  <div class="toolbox" id="map-controls" hidden>
    <div class="control"><label for="county-metric">Color by</label><select id="county-metric"></select></div>
    <div class="control"><label for="county-select">County</label><select id="county-select">{county_options}</select></div>
    <a class="btn" href="nc-child-care-county-data.csv" download>Download county data (CSV)</a>
  </div>
  <div class="mapgrid">
    <div class="panel">
      <div class="panelpad"><h2 id="map-title">SCCA children served</h2><p id="map-period" class="meta">{escape(scca["period"])}</p></div>
      <div class="mapframe" id="map-frame"></div>
      <div class="legend" id="map-legend" aria-label="Map color scale"></div>
      <div class="panelpad map-source"><p id="map-description"></p><p class="sourcelinks" id="map-source"></p></div>
    </div>
    <div class="panel panelpad county-detail" id="county-detail" aria-live="polite"><h2>County details</h2><p>Select a county to see its figures.</p></div>
  </div>
  <p id="map-error" class="helpbox" hidden>Interactive data could not load. Use the county data download or contact your local office.</p>
  <noscript><p class="noscript">Enable JavaScript to use the map and filters. <a href="nc-child-care-county-data.csv" download>Download county data (CSV)</a>.</p></noscript>
  <div class="flowlinks">{link("Read the subsidy research", "research.html")}{link("County social services contacts", state_contacts)}{link("Official expenditure reports", scca["archive"])}{link("County data notes", "sources.html#county-sources")}</div>
  <details class="paper" id="all-counties" hidden><summary>View this measure for all 100 counties</summary><div class="inside" id="county-table"></div></details>
</div></section>
<section class="section"><div class="wrap">
  <h2>Statewide SCCA totals</h2>
  <p>{escape(scca["period"])}. {escape(scca["note"])}</p>
  <div class="metrics">
    {metric(f'{state["served"]:,}', "Children served", "September 2026 service month")}
    {metric(f'{state["waitlist"]:,}', "Children on reported waitlists", "October 2026 expenditure report")}
    {metric(dollars(state["allocation"]), "Combined annual allocation", "FY 2026–27 · Reported October 2026")}
  </div>
  {link_list(("Official October report · Children served and waitlists", scca["url"] + "#page=21"), ("FY 2025–26 subsidy fact sheets", fact_sheets))}
</div></section>'''
county_map = page("North Carolina Child Care", "Interactive county data on child care subsidies, Head Start, preschool and licensed care in North Carolina.", county_page, "County map", ("map.js?v=20261210b",))
save("index.html", county_map)
save("county-map.html", county_map)

def source_card(title, copy, references, id_value=""):
    ident = f' id="{id_value}"' if id_value else ""
    return f'<section class="panel panelpad"{ident}><h3>{escape(title)}</h3><p>{escape(copy)}</p>{link_list(*references)}</section>'

county_notes = [
    ("Total reported child care slots", scca["slotSupply"]["description"] + " Snapshot dated " + scca["slotSupply"]["date"] + ". Figures are the county layer’s Total Spaces field. Head Start and NC Pre-K measures are reported separately and may overlap with these spaces.", [
        ("NC Child Care Resource and Referral supply map", scca["slotSupply"]["url"]), ("County data layer", scca["slotSupply"]["dataUrl"]),
    ]),
    ("SCCA participation, payments and allocation", scca["note"], [
        ("Revised October 2026 report", scca["url"]), ("Children paid, served and waitlists · pp. 21–22", scca["url"] + "#page=21"), ("Expenditure report archive", scca["archive"]),
        ("Funding authorizations", allocation_archive), ("FY 2025–26 subsidy fact sheets", fact_sheets)
    ]),
    ("NC Pre-K county figures", "Children served during the 2024–25 program year. For a newer statewide number, the September 2026 report lists 29,678 children for the 2025–26 school year. The state also maintains a dashboard for program sites and enrollment.", [
        ("2024–25 report with county tables", nc_pre_k_counties), ("2025–26 statewide report", nc_pre_k_report),
        ("NC Pre-K dashboard", "https://ncchildcare.ncdhhs.gov/Home/Data/Dashboards/NC-Pre-K")
    ]),
    ("Head Start and Early Head Start county figures", "The federal service-location file was retrieved September 23, 2026. Counts reflect funded slots at listed locations, attributed to the county of the site. Sites marked closed are excluded and sites with no reported status are included. The federal and other funding sources can support these slots. A blank county has no site in this snapshot. Use the official locator to find currently listed locations.", [
        ("Office of Head Start location datasets", head_start_locations), ("Head Start locator and application", "https://headstart.gov/how-apply")
    ]),
    ("Preschool special education", "December 2024 counts for traditional public school units mapped to counties. A lower bound is shown where at least one district is suppressed and another district reports a count. Where all district values are suppressed, the map shows no reported value. Charter and state public school units are excluded from the county rollup.", [
        ("NC DPI child counts and state performance plans", idea_counts),
    ]),
    ("Licensed care", "March 2026 county figures for licensed child care programs, children enrolled, and staff. The figures cover reported programs and enrollment of all ages. They do not measure vacancies.", [
        ("Early Years NC data repository", license_data), ("NC DHHS early care and learning dashboard", "https://ncchildcare.ncdhhs.gov/Home/Data/Dashboards/NC-Early-Care-and-Learning"),
        ("County boundaries · Census TIGERweb", "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1")
    ]),
    ("Subsidy participation share", "May 2026 county fact-sheet comparison of children served with the estimated number of potentially eligible children. The estimate uses data for children ages 0–11. The served count includes school-age children. The ratio describes the published population estimate, not a count of verified applications.", [
        ("FY 2025–26 subsidy fact sheets", fact_sheets),
    ]),
]
source_cards = "".join(source_card(title, note, urls) for title, note, urls in county_notes)
source_page = heading("Sources and data notes", "Find the original reports, reporting periods and definitions used across this site.") + f'''
<section class="section" id="county-sources"><div class="wrap">
  <div class="section-head"><h2>County data</h2>{link("County data CSV", "nc-child-care-county-data.csv")}</div>
  <div class="sources-grid">{source_cards}</div>
</div></section>
<section class="section"><div class="wrap">
  <div class="section-head"><h2>Budgets, rules and program research</h2></div>
  <div class="sources-grid">
    {source_card("Budgets and funding", "The FY 2026–27 certified state budgets use a July–June year. Federal awards use the federal fiscal year. The state funding inventory reports multiple years, with its common comparison based on FY 2024–25.", [
        ("Certified division budgets", "https://www.osbm.nc.gov/budget/certified-budget"),
        ("2026 fiscal policy summary", budget["stateSource"]), ("2026 early childhood funding inventory", budget["inventorySource"]),
        ("Federal Head Start funding table", budget["federalSource"])])}
    {source_card("Rates and licensing", "The current payment schedule and rate-study results are separately published. Licensing and quality rating rules are maintained by NC DHHS and the Child Care Commission.", [
        ("Current rate schedules", rate_tables), ("Market rate survey reports", rate_study),
        ("Star rating rules and implementation", "https://ncchildcare.ncdhhs.gov/Provider/Licensing/Star-Rated-License/QRIS-Modernization"),
        ("Child care laws and rules", "https://ncchildcare.ncdhhs.gov/Read/child-care-rules-law-and-public-information")])}
    {source_card("Program documents and reporting", "Use the agency and program links in the directory for eligibility details, local contacts, application materials and reports.", [
        ("Program directory", "programs.html"), ("NC DHHS data dashboards", "https://ncchildcare.ncdhhs.gov/Home/Data/Dashboards"),
        ("NC DPI Office of Early Learning", "https://www.dpi.nc.gov/districts-schools/classroom-resources/office-early-learning-oel")])}
    {source_card("Legislation and history", "Each event links to its authorizing law, agency policy, official program history or other original source.", [
        ("Historical timeline", "history.html"), ("NC Task Force on Child Care and Early Education", "https://www.commerce.nc.gov/about-us/boards-commissions/nc-task-force-child-care-and-early-education")])}
  </div>
</div></section>'''
save("sources.html", page("Sources and data notes", "Source documentation and methodology for North Carolina's child care program and county data.", source_page))

with (DIST / "nc-child-care-county-data.csv").open("w", newline="", encoding="utf-8-sig") as f:
    columns = [
        ("county", "County"), ("served", "SCCA children served, Sep 2026"),
        ("paid", "SCCA children paid, Oct 2026"), ("waitlist", "Reported SCCA waitlist, Oct 2026 report"),
        ("allocation", "Combined SCCA annual allocation, FY 2026–27, as of Oct 2026"),
        ("monthSpend", "SCCA expenditure, Oct 2026 payments"), ("ytdSpend", "SCCA expenditure, Jul–Oct 2026 payments"),
        ("preK", "NC Pre-K children served, PY 2024–25"), ("headStart", "Head Start preschool funded slots at listed sites, Sep 23 2026"),
        ("earlyHeadStart", "Early Head Start funded slots at listed sites, Sep 23 2026"),
        ("headStartUnknownSlots", "Head Start all types funded slots at sites with unreported status, Sep 23 2026"),
        ("idea", "IDEA preschool known children, Dec 2024"), ("ideaSuppressed", "IDEA preschool suppressed districts, Dec 2024"),
        ("totalSpaces", "Total reported child care slots, Dec 6 2026"),
        ("providers", "Licensed programs, Mar 2026"), ("enrollment", "Licensed program enrollment, Mar 2026"),
        ("staff", "Licensed program staff, Mar 2026"), ("coverage", "SCCA served as fraction of estimated eligible, May 2026"),
    ]
    csv = writer(f, lineterminator="\n")
    csv.writerow([name for key, name in columns])
    for row in counties:
        csv.writerow([row.get(key) for key, name in columns])

with (DIST / "subsidy-market-rates.csv").open("w", newline="", encoding="utf-8-sig") as f:
    csv = writer(f)
    csv.writerow(["County", "Provider type", "Age group", "Stars", "Monthly dollars", "Effective date"])
    for provider, series in rates["types"].items():
        for county, values in series["rows"].items():
            for i, age in enumerate(series["ages"]):
                for star in range(1, 6):
                    csv.writerow([county, provider, age, star, values[i * 5 + star - 1], "2026-10-01"])

save("scca-year-end-research.json", (DATA / "research-scca.json").read_text(encoding="utf-8"))

with (DIST / "scca-year-end-research.csv").open("w", newline="", encoding="utf-8-sig") as file:
    csv = writer(file)
    csv.writerow(["County", "FY 2025–26 direct-service allocation", "FY 2025–26 direct-service expenditure",
                  "Share spent", "Reported June 2026 balance", "Children served, May 2026",
                  "Recorded waitlist in June 2026 report"])
    for row in year_end["rows"]:
        csv.writerow([row["county"], row["allocation"], row["spent"], round(row["spent"] / row["allocation"], 6),
                      row["balance"], row["served"], row["waitlist"]])

save("map-paths.json", dumps({"viewBox": "0 0 920 376", "paths": geometry_paths(920, 376, 22)}))
save("county-data.json", (DATA / "scca.json").read_text(encoding="utf-8"))
save("mark.svg", '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#102f3c"/><text x="32" y="40" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700" font-size="24" fill="#d8ec8e">NC</text></svg>')



save("qris.html", page("QRIS", "Compare North Carolina child care center star ratings.", (ROOT / "qris.html").read_text(encoding="utf-8"), "QRIS"))
