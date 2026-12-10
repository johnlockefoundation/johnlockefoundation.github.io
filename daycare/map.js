const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const dollarsWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const svgNamespace = "http://www.w3.org/2000/svg";
const colors = ["#e7f1c7", "#bbdb9e", "#82bc98", "#438e7c", "#205c59"];
const sharedLinks = {
  preK: ["2024–25 NC Pre-K report", "https://www.ncdhhs.gov/media/30115/open"],
  headStart: ["Federal service-location data", "https://headstart.gov/about-us/article/head-start-service-location-datasets"],
  idea: ["NC DPI child counts", "https://www.dpi.nc.gov/districts-schools/classroom-resources/exceptional-children/data-state-performance-plans"],
  license: ["Early Years NC data repository", "https://www.earlyyearsnc.org/research/nc-ece-data-repository"],
  factSheets: ["NC DHHS subsidy fact sheets", "https://ncchildcare.ncdhhs.gov/Home/DCDEE-Sections/Subsidy-Services/Fact-Sheets"],
};

const [metricSelect, countySelect, mapFrame, mapTitle, mapPeriod, mapLegend, description, source, detail, countyTable] =
  ["county-metric", "county-select", "map-frame", "map-title", "map-period", "map-legend", "map-description",
    "map-source", "county-detail", "county-table"].map(id => document.getElementById(id));

function dataItem(label, date, desc, cuts, format = number, source = null) {
  return { label, date, desc, cuts, format, source };
}

function getMetrics(report) {
  const payment = report.period;
  const funding = report.fiscal + " · October 2026 report";
  const locations = "September 23, 2026 snapshot";
  const license = "March 2026";
  const slotNote = "Counts funded slots at listed sites by site county. Includes sites with no reported status and excludes closed sites. Blank means no site was listed in this snapshot.";
  return {
    served: dataItem("SCCA children served", payment, "Children reported as receiving care in September. The count covers all SCCA ages, including school-age children.", [100, 350, 750, 1500]),
    waitlist: dataItem("Reported SCCA waitlist", payment, "Children on recorded county waitlists. A blank in the state report appears as no reported value.", [1, 25, 100, 250]),
    allocation: dataItem("Annual SCCA direct-service allocation", funding, "Current-year county allocations as of the October report, including Smart Start and other direct-service funds.", [1000000, 2500000, 6000000, 12500000], dollarsWhole),
    ytdSpend: dataItem("SCCA payments to date", funding, "Direct-service payments from July through October 2026, the first four payment months.", [250000, 750000, 1500000, 3000000], dollarsWhole),
    spending: dataItem("Share of SCCA allocation paid out", funding, "Payments through October divided by the reported annual allocation.", [.15, .20, .25, .30], percent),
    coverage: dataItem("SCCA participation share", "May 2026 fact sheets", "Children served compared with the estimated number of potentially eligible children. The estimate covers ages 0–11.", [.08, .12, .16, .20], percent, sharedLinks.factSheets),
    preK: dataItem("NC Pre-K children served", "2024–25 program year", "Children reported as served during the program year.", [50, 100, 250, 500], number, sharedLinks.preK),
    headStart: dataItem("Head Start preschool funded slots", locations, slotNote, [1, 50, 150, 300], number, sharedLinks.headStart),
    earlyHeadStart: dataItem("Early Head Start funded slots", locations, slotNote, [1, 30, 70, 150], number, sharedLinks.headStart),
    idea: dataItem("Preschool special education child count", "December 2024 public report", "Reported counts by traditional public school unit, mapped to county. The display marks partial counts as lower bounds where some district numbers are suppressed.", [25, 75, 150, 300], number, sharedLinks.idea),
    totalSpaces: dataItem("Total reported child care slots", report.slotSupply.date, report.slotSupply.description, [500, 1500, 4000, 10000], number, ["NC Child Care Resource and Referral supply map", report.slotSupply.url]),
    providers: dataItem("Licensed child care programs", license, "Count of reported licensed centers and family child care homes.", [10, 25, 50, 100], number, sharedLinks.license),
    enrollment: dataItem("Licensed child care enrollment", license, "Children enrolled in reported licensed programs across all ages. Enrollment figures describe attendance rolls.", [250, 750, 1800, 4000], number, sharedLinks.license),
    staff: dataItem("Licensed child care staff", license, "Staff at reported licensed programs.", [50, 120, 300, 750], number, sharedLinks.license),
  };
}

function mapBucket(value, cuts) {
  return cuts.filter(cut => value >= cut).length;
}

function usable(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function fmt(value, formatter = number) {
  return usable(value) ? formatter.format(value) : "No reported value";
}

function factsList(items) {
  return '<dl class="facts">' + items.map(([label, value]) => "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>").join("") + "</dl>";
}

function registerAgentTools(counties, metrics, chooseCounty, chooseMetric) {
  const model = document.modelContext;
  if (!model?.registerTool) return;
  const onError = error => console.warn("Map tool registration failed", error);
  const tools = [
    {
      name: "select_county",
      title: "Select county",
      description: "Show a North Carolina county’s reported child care and preschool data.",
      inputSchema: {
        type: "object",
        properties: { county: { type: "string" } },
        required: ["county"],
        additionalProperties: false,
      },
      execute(input) {
        const request = String(input?.county).replace(/ county$/i, "").toLowerCase();
        const row = [...counties.values()].find(item => item.county.toLowerCase() === request);
        if (!row) throw new Error("Unknown North Carolina county.");
        chooseCounty(row.county);
        return row;
      },
    },
    {
      name: "set_map_metric",
      title: "Set map measure",
      description: "Choose a reported measure for the county map.",
      inputSchema: {
        type: "object",
        properties: { metric: { type: "string", enum: Object.keys(metrics) } },
        required: ["metric"],
        additionalProperties: false,
      },
      execute(input) {
        if (!Object.hasOwn(metrics, input?.metric)) throw new Error("Unknown county map measure.");
        chooseMetric(input.metric);
        return { metric: input.metric, label: metrics[input.metric].label };
      },
    },
  ];
  for (const tool of tools) {
    try {
      void Promise.resolve(model.registerTool(tool)).catch(onError);
    } catch (error) {
      onError(error);
    }
  }
}

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Could not load " + path);
  return response.json();
}

async function initMap() {
  const [report, shapes] = await Promise.all([loadJson("county-data.json"), loadJson("map-paths.json")]);
  const counties = new Map(report.rows.map(row => [row.county, row]));
  if (counties.size !== 100 || Object.keys(shapes.paths).length !== 100) throw new Error("Incomplete county data.");
  const metrics = getMetrics(report);
  const params = new URLSearchParams(location.search);
  let metric = Object.hasOwn(metrics, params.get("metric")) ? params.get("metric") : "spending";
  let county = counties.has(params.get("county")) ? params.get("county") : "Wake";
  let pinned = false;
  const paths = new Map();
  const countyNames = [...counties.keys()];
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("viewBox", shapes.viewBox);
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "North Carolina counties. Hover to preview. Click or press Enter to pin a county; click again or outside the map to unpin.");
  const outline = document.createElementNS(svgNamespace, "g");
  outline.setAttribute("fill-rule", "evenodd");
  svg.append(outline);
  mapFrame.append(svg);

  function spendingShare(row) {
    return usable(row.allocation) && row.allocation > 0 && usable(row.ytdSpend) ? row.ytdSpend / row.allocation : null;
  }

  function valueFor(row) {
    return metric === "spending" ? spendingShare(row) : row[metric];
  }

  function metricDisplay(row) {
    const val = valueFor(row);
    const isLowerBound = metric === "idea" && usable(val) && row.ideaSuppressed > 0;
    return (isLowerBound ? "At least " : "") + fmt(val, metrics[metric].format);
  }

  function showCounty(selected) {
    if (selected === county) return;
    const previous = county;
    county = selected;
    countySelect.value = county;
    updateCountyPath(previous);
    updateCountyPath(county);
    drawDetail(counties.get(county), metrics[metric]);
  }

  function selectCounty(selected) {
    pinned = true;
    if (selected === county) drawDetail(counties.get(county), metrics[metric]);
    else showCounty(selected);
    updateUrl();
  }

  function resumeHover() {
    if (!pinned) return;
    pinned = false;
    drawDetail(counties.get(county), metrics[metric]);
  }

  function toggleCounty(name) {
    if (pinned && county === name) resumeHover();
    else selectCounty(name);
  }

  document.addEventListener("pointerdown", event => {
    if (!event.composedPath().some(node => node instanceof Element && node.matches(".county, #county-select, #resume-hover"))) resumeHover();
  }, true);

  function updateCountyPath(name) {
    const path = paths.get(name);
    const current = name === county;
    path.setAttribute("tabindex", current ? "0" : "-1");
    path.setAttribute("aria-pressed", String(current));
    path.classList.toggle("selected", current);
  }

  function updateUrl() {
    const urlState = new URL(location.href);
    urlState.searchParams.set("metric", metric);
    urlState.searchParams.set("county", county);
    history.replaceState(null, "", urlState);
  }

  function selectMetric(selected) {
    metric = selected;
    metricSelect.value = metric;
    refresh();
  }

  function drawMap() {
    for (const name of countyNames) {
      const path = document.createElementNS(svgNamespace, "path");
      path.setAttribute("d", shapes.paths[name]);
      path.setAttribute("class", "county");
      path.setAttribute("role", "button");
      path.append(document.createElementNS(svgNamespace, "title"));
      path.addEventListener("pointermove", event => {
        if (!pinned && event.pointerType !== "touch") showCounty(name);
      });
      path.addEventListener("focus", () => { if (!pinned) showCounty(name); });
      path.addEventListener("click", event => {
        event.stopPropagation();
        toggleCounty(name);
      });
      path.addEventListener("keydown", event => {
        const index = countyNames.indexOf(name);
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          toggleCounty(name);
        } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
          event.preventDefault();
          const step = ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1;
          const target = (index + step + countyNames.length) % countyNames.length;
          paths.get(countyNames[target]).focus();
        }
      });
      paths.set(name, path);
      outline.append(path);
    }
  }

  function drawLegend(definition) {
    const { cuts, format } = definition;
    const labels = ["Below " + format.format(cuts[0])];
    for (let i = 0; i < cuts.length - 1; i++) {
      labels.push(format.format(cuts[i]) + " to below " + format.format(cuts[i + 1]));
    }
    labels.push(format.format(cuts.at(-1)) + "+");
    const items = labels.map((label, i) => '<span><i style="background:' + colors[i] + '"></i>' + label + "</span>");
    if (report.rows.some(row => !usable(valueFor(row)))) {
      items.push('<span><i style="background:#afb8c2"></i>No reported value</span>');
    }
    mapLegend.innerHTML = items.join("");
  }

  function drawDetail(row, definition) {
    const details = [
      ["Children served in September", fmt(row.served)],
      ["Children with an October payment", fmt(row.paid)],
      ["Reported waitlist", fmt(row.waitlist)],
      ["FY 2026–27 allocation", fmt(row.allocation, dollarsWhole)],
      ["FY 2026–27 allocation spent through October", fmt(spendingShare(row), percent)],
    ];
    if (metric === "headStart" || metric === "earlyHeadStart") {
      details.push(["Head Start slots at sites with no reported status (all Head Start program types)", fmt(row.headStartUnknownSlots)]);
    }
    detail.innerHTML = "<h2>" + row.county + " County</h2>" +
      '<div class="countyfigure"><p>' + definition.label + '</p><strong class="number">' + metricDisplay(row) +
      '</strong><p class="meta">' + definition.date + "</p></div>" +
      (metric === "totalSpaces" ? "" : factsList([["Total reported child care slots · " + metrics.totalSpaces.date, fmt(row.totalSpaces)]])) +
      "<h3>SCCA summary</h3>" + factsList(details) +
      '<a class="textlink" href="rates.html?county=' + encodeURIComponent(row.county) + '">See subsidy rates for ' + row.county + "</a>" +
      (pinned ? '<p class="meta">County pinned. Click it again or outside the map to resume hover.</p><button type="button" class="btn ghost" id="resume-hover">Resume hover</button>' : '<p class="meta">Click a county to pin its details.</p>');
    detail.querySelector("#resume-hover")?.addEventListener("click", () => {
      resumeHover();
      paths.get(county).focus();
    });
  }

  function drawCountyTable(definition) {
    const ranked = [...report.rows].sort((a, b) => (valueFor(b) ?? -Infinity) - (valueFor(a) ?? -Infinity));
    const rows = ranked.map(row => {
      const link = "?metric=" + encodeURIComponent(metric) + "&county=" + encodeURIComponent(row.county);
      return '<tr><th scope="row"><a href="' + link + '">' + row.county + '</a></th><td class="numeric">' + metricDisplay(row) + "</td></tr>";
    });
    countyTable.innerHTML = '<div class="tablewrap" role="region" aria-label="All counties for the selected metric" tabindex="0"><table><thead><tr><th scope="col">County</th><th scope="col" class="numeric">' + definition.label + "</th></tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  }

  function refresh() {
    const definition = metrics[metric];
    mapTitle.textContent = definition.label;
    mapPeriod.textContent = definition.date;
    description.textContent = definition.desc;
    const [label, url] = definition.source ?? ["NC DHHS October expenditure report", report.url];
    source.replaceChildren();
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.textContent = label;
    source.append(anchor);
    for (const row of report.rows) {
      const value = valueFor(row);
      const path = paths.get(row.county);
      const tooltip = row.county + " County · " + metricDisplay(row) + (metric === "spending" ? "" : " · Allocation spent: " + fmt(spendingShare(row), percent));
      path.firstChild.textContent = tooltip;
      path.setAttribute("aria-label", tooltip);
      path.setAttribute("fill", usable(value) ? colors[mapBucket(value, definition.cuts)] : "#afb8c2");
      updateCountyPath(row.county);
    }
    drawLegend(definition);
    drawDetail(counties.get(county), definition);
    drawCountyTable(definition);
    updateUrl();
  }

  const primary = document.createElement("optgroup");
  primary.label = "SCCA and provider supply";
  const ancillary = document.createElement("optgroup");
  ancillary.label = "Other programs · context";
  for (const [key, def] of Object.entries(metrics)) {
    (["preK", "headStart", "earlyHeadStart", "idea"].includes(key) ? ancillary : primary).append(new Option(def.label, key));
  }
  metricSelect.append(primary, ancillary);
  metricSelect.value = metric;
  countySelect.value = county;
  metricSelect.addEventListener("change", () => selectMetric(metricSelect.value));
  countySelect.addEventListener("change", () => selectCounty(countySelect.value));
  drawMap();
  refresh();
  registerAgentTools(counties, metrics, selectCounty, selectMetric);
  document.querySelector("#map-controls").hidden = false;
  document.querySelector("#all-counties").hidden = false;
}

initMap().catch(error => {
  console.error(error);
  document.querySelector("#map-error").hidden = false;
});

