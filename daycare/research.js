const group = document.getElementById("research-group");
const cutoff = document.getElementById("research-cutoff");
const sort = document.getElementById("research-sort");
const count = document.getElementById("research-count");
const chart = document.getElementById("research-chart");
const output = document.getElementById("research-table");
const integer = new Intl.NumberFormat("en-US");
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const percentage = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });

function drawChart(rows, limit) {
  const points = rows.filter(row => row.waitlist !== null);
  if (!points.length) {
    chart.replaceChildren();
    return;
  }
  const left = 57;
  const right = 657;
  const top = 28;
  const bottom = 226;
  const maxWait = Math.ceil(Math.max(...points.map(row => row.waitlist), 1) / 100) * 100;
  const x = value => left + (right - left) * value;
  const y = value => bottom - (bottom - top) * value / maxWait;
  const grid = [0, .25, .50, .75, 1].map(tick => {
    const position = x(tick);
    return '<line class="chart-grid" x1="' + position + '" x2="' + position + '" y1="' + top + '" y2="' + bottom +
      '"/><text x="' + position + '" y="248" text-anchor="middle">' + percentage.format(tick) + '</text>';
  });
  for (const amount of [0, maxWait / 2, maxWait]) {
    const position = y(amount);
    grid.push('<line class="chart-grid" x1="' + left + '" x2="' + right + '" y1="' + position + '" y2="' + position +
      '"/><text x="48" y="' + (position + 5) + '" text-anchor="end">' + integer.format(amount) + '</text>');
  }
  const dots = points.map(row => {
    const label = row.county + ' · ' + percentage.format(row.use) + ' spent · ' + integer.format(row.waitlist) + ' waiting';
    const css = row.use < limit ? "below-cutoff" : "above-cutoff";
    return '<circle class="' + css + '" cx="' + x(row.use) + '" cy="' + y(row.waitlist) + '" r="5"><title>' + label + '</title></circle>';
  });
  const line = x(limit);
  chart.innerHTML = '<div class="panel research-chart"><svg viewBox="0 0 685 290" role="img" aria-labelledby="screen-chart-title screen-chart-desc">' +
    '<title id="screen-chart-title">County spending and reported waitlists</title>' +
    '<desc id="screen-chart-desc">Each dot is a county with a reported waitlist value. The horizontal axis shows spending as a share of allocation. The vertical axis shows children on the waitlist. Values are available in the table below.</desc>' +
    '<text x="57" y="19">Children on the waitlist</text>' + grid.join("") +
    '<line class="chart-cutoff" x1="' + line + '" x2="' + line + '" y1="' + top + '" y2="' + bottom + '"/>' + dots.join("") +
    '<text x="357" y="275" text-anchor="middle">Share of direct-service allocation spent</text></svg>' +
    '<div class="chart-legend"><span><i class="below-cutoff"></i>Below cutoff</span><span><i class="above-cutoff"></i>At or above cutoff</span>' +
    '<span>Dashed line · ' + percentage.format(limit) + ' cutoff</span></div></div>';
}

function renderTable(rows) {
  const headers = ["County", "Share spent", "Reported balance", "Children served", "Reported waitlist"];
  const head = headers.map((name, index) => '<th scope="col"' + (index ? ' class="numeric"' : '') + '>' + name + '</th>').join("");
  const body = rows.map(row => {
    const link = "county-map.html?county=" + encodeURIComponent(row.county) + "&metric=waitlist";
    const waitlist = row.waitlist === null ? "Unreported" : integer.format(row.waitlist);
    return '<tr><th scope="row"><a href="' + link + '" title="Open the latest county figures">' + row.county +
      '</a></th><td class="numeric">' + percentage.format(row.use) + '</td><td class="numeric">' + currency.format(row.balance) +
      '</td><td class="numeric">' + integer.format(row.served) + '</td><td class="numeric">' + waitlist + '</td></tr>';
  });
  output.innerHTML = '<div class="tablewrap research-table" tabindex="0" role="region" aria-label="County year-end data"><table><thead><tr>' +
    head + '</tr></thead><tbody>' + body.join("") + '</tbody></table></div>';
  if (!rows.length) output.innerHTML = '<p class="helpbox">No counties match this selection.</p>';
}

try {
  const response = await fetch("scca-year-end-research.json");
  if (!response.ok) throw new Error("County year-end figures did not load.");
  const data = await response.json();
  const rows = data.rows.map(row => ({ ...row, use: row.spent / row.allocation }));
  const positive = rows.filter(row => row.waitlist > 0);
  const blanks = rows.filter(row => row.waitlist === null).length;
  const sorts = {
    waitlist: (a, b) => (b.waitlist ?? -1) - (a.waitlist ?? -1),
    balance: (a, b) => b.balance - a.balance,
    use: (a, b) => a.use - b.use,
    county: (a, b) => a.county.localeCompare(b.county),
  };
  function render() {
    const at = Number(cutoff.value) / 100;
    const low = positive.filter(row => row.use < at);
    const high = positive.filter(row => row.use >= at);
    const options = { waiting: positive, below: low, "at-or-above": high, all: rows };
    const selected = [...options[group.value]].sort(sorts[sort.value]);
    count.textContent = "Showing " + selected.length + " of 100 counties. Among the " + positive.length +
      " with a reported waitlist above zero, " + low.length + " were below " + cutoff.value + "% spending and " +
      high.length + " were at or above it. " + blanks + " counties had blank waitlists.";
    drawChart(selected, at);
    renderTable(selected);
  }
  for (const input of [group, cutoff, sort]) input.addEventListener("change", render);
  render();
  for (const id of ["research-controls", "research-chart", "research-table"]) document.getElementById(id).hidden = false;
} catch (error) {
  console.error(error);
  document.getElementById("research-error").hidden = false;
}

