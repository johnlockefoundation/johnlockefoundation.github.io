"""Render the research dashboard and its source-linked comparisons."""

from html import escape

def dashboard(report, current, budget, table, metric, link_list, money_short, dollars):
    previous = report["priorYear"]
    october = report["priorOctober"]
    changed = (current["state"]["served"] / october["served"] - 1) * 100
    used = (current["state"]["ytdSpend"] / october["spent"] - 1) * 100
    administration = next(amount for name, amount, *_ in budget["dcdee"] if name == "Administration")
    statewide = []
    for period, year in (("FY 2024–25", previous), ("FY 2025–26", report)):
        statewide.append((period, dollars(year["allocation"]), dollars(round(year["spent"])),
                          dollars(round(year["balance"])), f'{year["spent"] / year["allocation"]:.1%}'))
    comparisons = [
        ("Children served in September", f'{october["served"]:,}', f'{current["state"]["served"]:,}', f"+{changed:.1f}%"),
        ("July–October direct-service spending", dollars(round(october["spent"])), dollars(round(current["state"]["ytdSpend"])), f"+{used:.1f}%"),
        ("Children on reported waitlists", f'{october["waitlist"]:,}', f'{current["state"]["waitlist"]:,}', f'−{1 - current["state"]["waitlist"] / october["waitlist"]:.1%}'),
    ]
    studies = "https://ncchildcare.ncdhhs.gov/Provider/Child-Care-Subsidy/Market-Rate-Study"
    licensing = "https://ncchildcare.ncdhhs.gov/Read/child-care-rules-law-and-public-information"
    provider_guide = "https://ncchildcare.ncdhhs.gov/Portals/0/documents/pdf/B/basic_info_center_providers.pdf"
    allocation_policy = "https://policies.ncdhhs.gov/wp-content/uploads/Chapter-10-RED-CN-04-26-Local-Options-and-Waiting-List-Policies.pdf"
    audit = "https://www.auditor.nc.gov/documents/reports/financial/fsa-2025-8730"
    provider_results = [
        ("Accepted subsidy payments (eligible survey respondents)", "82.0%", "65.9%"),
        ("Cited subsidy rates in setting private tuition (multiple responses allowed)", "45.2%", "49.1%"),
        ("Cited payment below private tuition (3–5 star nonparticipants answering this question)", "14.4%", "11.4%"),
        ("Cited a slow or complicated process (same nonparticipant group)", "7.2%", "18.4%"),
        ("Said they did not serve qualifying families (same nonparticipant group)", "74.4%", "67.6%"),
    ]
    tests = [
        ("Do allocations reach children?",
         "A county can end the year with unspent subsidy funds while children are still on its list. Another county can use nearly all of its allocation and still have children waiting.",
         "Persistently unused funds alongside eligible families who are ready to enroll would support investigating provider participation, payment delays and county administration. Near-full spending with eligible applicants waiting would support examining funding adequacy.",
         "Timely placements after reallocation, or balances traced to specific restrictions or late-year adjustments, would narrow the case for administrative inefficiency.",
         "Monthly application and voucher dates, county reallocation records, balance restrictions, and whether families found a provider after receiving a voucher."),
        ("Do subsidies push up private tuition?",
         "Some providers surveyed in 2025 said they considered subsidy rates when setting private tuition. They also reported using local competitors’ rates and their own costs.",
         "After the October 2026 increase, private tuition rising more in county, age and provider groups that received larger increases, with little change in places available, would support the price hypothesis.",
         "Stable private tuition with more staffed openings or more subsidized enrollments would weaken the price hypothesis and support a supply response.",
         "Monthly private tuition, provider costs, licensed and staffed slots, and enrollment before and after October 2026. Compare similar groups with different rate increases and check their pre-policy trends."),
        ("Do supply rules restrict entry and capacity?",
         "For infants in nonresidential centers, the state’s provider guide lists a basic ratio of one staff member per five children and a maximum group size of ten. Some settings and rating pathways have additional requirements.",
         "Longer opening times or fewer infant places around a change or threshold, without a corresponding improvement in safety or quality measures, would support investigating that rule.",
         "Similar entry and capacity where requirements differ, or measurable safety gains alongside the cost, would change the case for reform.",
         "Application and inspection dates, reasons for denials and withdrawals, staffing and vacancies by age, and safety incidents. Compare similar sites exposed to different requirements."),
        ("Are overhead or overlapping payments excessive?",
         "The state publishes central administration and county service support separately. Providers can combine funding streams in one classroom. Testing whether they bill two programs for the same cost requires payment records.",
         "Unusually high processing cost or long delays for comparable cases, unsupported claims, or two reimbursements for the same allowable cost would justify deeper review.",
         "Comparable costs after accounting for case complexity and documented complementary payments would weaken the case for excess or duplication.",
         "Actual costs by function, workload, payment corrections and recoveries, and a sample matching providers, dates and costs across SCCA, Smart Start, NC Pre-K and Head Start."),
    ]
    test_cards = "".join(f'''
    <article class="panel panelpad research-test">
      <h3>{escape(title)}</h3>
      <p>{escape(fact)}</p>
      <dl>
        <dt>What would support it</dt><dd>{escape(support)}</dd>
        <dt>What would weaken it</dt><dd>{escape(weaken)}</dd>
        <dt>Data needed</dt><dd>{escape(needed)}</dd>
      </dl>
    </article>''' for title, fact, support, weaken, needed in tests)
    bars = []
    for label, year in (("FY 2024–25", previous), ("FY 2025–26", report)):
        share = year["spent"] / year["allocation"]
        bars.append(f'''
        <div class="allocation-row">
          <p><span>{label}</span><strong>{share:.1%} spent</strong></p>
          <div class="allocation-track" aria-hidden="true"><span style="width:{share:.3%}"></span></div>
          <small>{money_short(year["spent"])} of {money_short(year["allocation"])} allocated</small>
        </div>''')
    return f'''
<section class="hero research-hero"><div class="wrap hero-grid">
  <div>
    <p class="eyeline">North Carolina SCCA research</p>
    <h1>Does SCCA buy more access?</h1>
    <p class="intro">Track North Carolina’s Subsidized Child Care Assistance program: families served, county waitlists, provider payments and the rules governing access. Test whether public dollars translate into care.</p>
    <div class="hero-actions">
      <a class="btn lime" href="#county-screen">Compare counties</a>
      <a class="btn ghost" href="scca.html">How SCCA works</a>
    </div>
  </div>
  <div class="allocation-card">
    <h2>Subsidy dollars spent at year-end</h2>
    {"".join(bars)}
    <p>Direct-service spending as a share of combined SCCA allocations.</p>
  </div>
</div></section>

<section class="section" id="waitlist-change"><div class="wrap">
  <div class="section-head"><h2>Why did the reported waitlist fall 72%?</h2></div>
  <p class="sectiontext">The October reports show 13,403 fewer children waiting and 3,346 more children served in September 2026 than September 2025. These are monthly snapshots, not a record of where each child went.</p>
  {table(("Measure", "October 2025 report", "October 2026 report", "Change"), comparisons, (1, 2, 3), "October SCCA reports")}
  <div class="helpbox"><p><strong>Documented policy change · January 23, 2026.</strong> Citing low statewide spending, DCDEE authorized all counties to enroll children from waiting lists using non-Smart Start allocations regardless of spending coefficient. The agency acknowledged hesitation to spend without an approved state budget, reassured counties about allocations and planned reallocations to cover overspending.</p></div>
  <p class="sectiontext"><strong>What that establishes.</strong> The instruction gave counties a route to authorize more care with existing funds. It is a plausible contributor to the decline; the available reports do not quantify its effect.</p>
  {table(("County", "2025 reported waitlist", "2026 reported waitlist", "Change in children served"), [("Wake", "3,251", "Blank / unreported", "+641"), ("Mecklenburg", "1,315", "2,393", "+576")], (1,2,3), "Different county waitlist patterns")}
  <p class="sectiontext"><strong>What remains unknown.</strong> A smaller list can reflect placements, families withdrawing or losing eligibility, list maintenance, or reporting differences. Enrollment turnover means the 3,346 net increase is not the number placed from the list. Wake’s blank cell is not a confirmed zero. A 72% decline in reported waitlists does not establish a 72% decline in unmet need.</p>
  <p class="note">Both reports cover September services and October payments. September services predate the October 1, 2026 rate increase. To identify causes, obtain county counts of additions, placements, removals and reasons, with reporting completeness checks.</p>
  {link_list(("October 2025 · pp. 21–22", october["source"] + "#page=21"), ("Revised October 2026 · pp. 21–22", current["url"] + "#page=21"), ("January 23, 2026 enrollment guidance", "https://policies.ncdhhs.gov/wp-content/uploads/SCCA-DCDL-2026-02-Smart-Start-and-Non-Smart-Start-Spending.pdf"))}
</div></section>

<section class="section"><div class="wrap">
  <div class="section-head"><h2>Spending, reach and overhead</h2><a href="budget.html">SCCA budget</a></div>
  <div class="metrics">
    {metric(money_short(report["balance"]), "Reported year-end allocation balance", "FY 2025–26 · State’s June report")}
    {metric(f'{report["waitlist"]:,}', "Children on reported waitlists", "June 2026 report · At year-end")}
    {metric(money_short(report["serviceSupportSpent"]), "County service-support spending", "FY 2025–26 · Separately reported expenditure")}
  </div>
  <p class="sectiontext research-note">The $120.8 million is a June 2026 allocation-minus-expenditure balance, not a verified cash balance available today. A final reconciliation tracing carryforward, reallocation, reversion and adjustments has not been located. It must not be described as money currently sitting idle. County service support can fund case processing, staff and technology. The state also budgeted {money_short(administration)} for the division’s central administration in FY 2026–27. These figures describe specific lines and different periods, with incomplete coverage of total overhead.</p>
  {table(("State fiscal year", "Direct allocation", "Spent", "Reported balance", "Share spent"), statewide, (1, 2, 3, 4), "Completed fiscal years")}
  {link_list(("June 2026 expenditure report · pp. 8–18", report["source"] + "#page=8"), ("June 2025 expenditure report", previous["source"]), ("Certified DCDEE budget", budget["dcdeeSource"]), ("NC DHHS description of service support", "https://www.ncdhhs.gov/budget-estimates-narrative-2026-2027/download"))}
</div></section>

<section class="section county-screen" id="county-screen"><div class="wrap">
  <div class="section-head"><h2>Where did waitlists and unused funds coexist?</h2><a href="county-map.html">Open the county map</a></div>
  <p class="sectiontext">Compare each county’s share of its FY 2025–26 SCCA allocation spent with the waitlist in the same year-end report. Use the cutoff to compare counties with reported waitlists on either side of it.</p>
  <div class="helpbox">
    <p><strong>Two cases to compare.</strong> Mecklenburg reported 2,095 children waiting, spent 76.6% of its allocation and showed a $17.0 million balance. Greene reported three children waiting and spent 97.2%. Both warrant checking when families applied, how long they waited, and whether providers had suitable openings.</p>
  </div>
  <div id="research-controls" class="toolbox" hidden>
    <div class="control"><label for="research-group">Counties to show</label><select id="research-group">
      <option value="waiting">Reported waitlist above zero</option>
      <option value="below">Waitlist above zero and spending below cutoff</option>
      <option value="at-or-above">Waitlist above zero and spending at or above cutoff</option>
      <option value="all">All counties, including blank waitlists</option>
    </select></div>
    <div class="control"><label for="research-cutoff">Spending cutoff</label><select id="research-cutoff">
      <option value="70">70%</option><option value="80" selected>80%</option><option value="85">85%</option>
      <option value="90">90%</option><option value="95">95%</option>
    </select></div>
    <div class="control"><label for="research-sort">Sort by</label><select id="research-sort">
      <option value="waitlist">Largest waitlist</option><option value="balance">Largest unspent balance</option>
      <option value="use">Lowest share spent</option><option value="county">County name</option>
    </select></div>
  </div>
  <p id="research-count" class="research-count" role="status"></p>
  <div id="research-chart" hidden></div>
  <div id="research-table" hidden></div>
  <p class="note" id="research-error" hidden>County comparison could not load. The CSV contains all 100 county records.</p>
  <noscript><p>Use the CSV for the full comparison when JavaScript is disabled.</p></noscript>
  <p class="note">The cutoff is a screening choice. Blank waitlists are excluded from waits above zero and appear as “Unreported” when all counties are shown. Waitlists count children on recorded lists. They capture a different population than total unmet need. Child counts cover all SCCA ages, including school-age children.</p>
  {link_list(("Download all 100 county records (CSV)", "scca-year-end-research.csv"), ("Source · June 2026 expenditure report", report["source"]), ("DCDEE waitlist policy", allocation_policy))}
</div></section>



<section class="section"><div class="wrap">
  <div class="section-head"><h2>What providers report</h2></div>
  {table(("2025 Market Rate Survey", "Centers", "Family child care homes"), provider_results, (1, 2), "Provider survey results")}
  <p class="note">The participation and tuition-setting rows cover the 3,102 eligible survey respondents. The final three rows use a smaller group of three- through five-star providers who answered why they did not participate (125 centers and 114 homes). Survey responses can motivate a test of how reimbursement affects prices. Measuring the effect requires tuition and enrollment data over time.</p>
  {link_list(("2025 Market Rate Survey · Tables 3, 6 and 17", studies), ("Provider rules and inspection requirements", licensing), ("State guide to staffing ratios by center type", provider_guide))}
</div></section>

<section class="section" id="tests"><div class="wrap">
  <div class="section-head"><h2>Four ways to test the hypothesis</h2></div>
  <div class="sources-grid research-tests">{test_cards}</div>
  <p class="note">County totals help identify cases for follow-up. Estimating policy effects requires comparable groups, measures before and after a change, and data on actual availability and take-up.</p>
  <p class="note">North Carolina’s FY 2025 Statewide Single Audit lists the federal Child Care and Development Fund cluster in its schedule of expenditures. The cluster does not appear on the list of major programs tested for compliance in that audit.</p>
  {link_list(("NC early childhood funding inventory", budget["inventorySource"]), ("FY 2025 Statewide Single Audit · major program list", audit + "/open#page=26"), ("Child care rules and law", licensing), ("Sources and data notes", "sources.html"))}
</div></section>
'''.strip()

