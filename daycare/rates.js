const county = document.querySelector("#rate-county");
const provider = document.querySelector("#rate-provider");
const table = document.querySelector("#rate-table");
const controls = document.querySelector("#rate-controls");
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function renderRates(rates) {
  const series = rates.types[provider.value];
  const values = series.rows[county.value];
  const rows = series.ages.map((age, i) => {
    const stars = values.slice(i * 5, i * 5 + 5);
    const cells = stars.map(amount => '<td class="numeric">' + usd.format(amount) + "</td>").join("");
    return '<tr><th scope="row">' + age + "</th>" + cells + "</tr>";
  });
  const headings = ["1 star", "2 stars", "3 stars", "4 stars", "5 stars"];
  table.innerHTML = '<h2 class="rate-title">' + county.value + " County</h2>" +
    '<div class="tablewrap" role="region" tabindex="0" aria-label="Monthly subsidy market rates">' +
    "<table><thead><tr><th scope=\"col\">Age group</th>" +
    headings.map(heading => '<th scope="col" class="numeric">' + heading + "</th>").join("") +
    "</tr></thead><tbody>" + rows.join("") + "</tbody></table></div>";
  const url = new URL(location.href);
  url.searchParams.set("county", county.value);
  url.searchParams.set("provider", provider.value);
  history.replaceState(null, "", url);
}

try {
  const response = await fetch("rates.json");
  if (!response.ok) throw new Error("Rate lookup unavailable");
  const rates = await response.json();
  const params = new URLSearchParams(location.search);
  const requested = params.get("county");
  const requestedType = params.get("provider");
  county.value = Object.hasOwn(rates.types.centers.rows, requested) ? requested : "Wake";
  if (Object.hasOwn(rates.types, requestedType)) provider.value = requestedType;
  for (const field of [county, provider]) field.addEventListener("change", () => renderRates(rates));
  renderRates(rates);
  controls.hidden = false;
} catch (error) {
  console.error(error);
  table.innerHTML = '<p class="helpbox">The lookup is unavailable. Use the official schedules below or <a href="subsidy-market-rates.csv" download>download rate data (CSV)</a>.</p>';
}

