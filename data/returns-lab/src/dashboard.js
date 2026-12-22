"use strict";

const model = JSON.parse(document.querySelector("#data").textContent);
const profile = model.profile;
const byId = (id) => document.getElementById(id);
const year = byId("year");
const picker = byId("group-select");
const pages = ["overview", "drivers", "trust"];
const measureKeys = ["records", "returned", "noReturn", "unknown", "units", "flaggedValue"];
const rows = model.rows.map(([year, category, payment, records, returned, noReturn, unknown, units, flaggedValue]) => ({
  year, category, payment, records, returned, noReturn, unknown, units, flaggedValue, name: category + " × " + payment,
}));
const state = { page: "overview", selected: null, ranked: [], totals: null, focusAfterNavigation: null };
const integer = new Intl.NumberFormat("en-US");
const one = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const two = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const count = (value) => integer.format(value);
const rate = (part, whole, precision = one) => whole ? precision.format(100 * part / whole) + "%" : "—";
const known = (row) => row.returned + row.noReturn;
const dateLabel = (iso) => date.format(new Date(iso.slice(0, 10) + "T00:00:00Z"));
const escape = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

function totals(records) {
  const summary = Object.fromEntries(measureKeys.map((key) => [key, 0]));
  for (const record of records) {
    for (const key of measureKeys) summary[key] += record[key];
  }
  return summary;
}

function recompute() {
  const scoped = year.value === "all" ? rows : rows.filter((row) => row.year === year.value);
  const groups = new Map();
  for (const row of scoped) {
    if (!groups.has(row.name)) groups.set(row.name, []);
    groups.get(row.name).push(row);
  }
  state.ranked = [...groups.values()].map((group) => ({
    ...totals(group), name: group[0].name, payment: group[0].payment,
  })).sort((a, b) => b.returned - a.returned || a.name.localeCompare(b.name));
  state.totals = totals(scoped);
  if (!state.ranked.some((row) => row.name === state.selected)) state.selected = state.ranked[0].name;
  picker.replaceChildren(...state.ranked.map((row) => new Option(row.name, row.name)));
  picker.value = state.selected;
  byId("period-note").textContent = state.page === "trust" ? "Whole-file profile" :
    year.value === "all" ? dateLabel(profile.first_purchase) + "–" + dateLabel(profile.last_purchase) :
      year.value === profile.last_purchase.slice(0, 4) ? year.value + " through Sep 15" : year.value;
  renderOverview();
  renderDriverTable();
  renderSelected();
}

function renderOverview() {
  const [leader, runner] = state.ranked;
  const gap = leader.returned - runner.returned;
  const threshold = gap + 1;
  const challengers = state.ranked.filter((item) => item.returned + item.unknown > leader.returned).length;
  const tied = gap === 0;
  byId("priority-title").textContent = tied ? "Start with " + leader.name + " and " + runner.name :
    "Start with " + leader.name;
  byId("priority-summary").textContent = tied ?
    "These combinations have the same recorded return count. Audit them together to validate the first shortlist." :
    "It has " + count(gap) + " more recorded returns than " + runner.name + ". Treat both as a first-pass audit while the blanks are reconciled.";
  byId("priority-count").textContent = count(leader.returned);
  byId("priority-context").textContent = rate(leader.returned, known(leader), two) + " of " + count(known(leader)) + " known flags";
  byId("rank-title").textContent = leader.payment === runner.payment ?
    leader.payment + " appears in both leading groups" : "Two groups set the recorded-return benchmark";
  byId("rank-subtitle").textContent = count(state.totals.returned) + " recorded returns across " +
    count(state.totals.records) + " purchase rows. Top six combinations shown.";
  byId("drivers-title").textContent = "Two combinations account for " +
    rate(leader.returned + runner.returned, state.totals.returned) + " of recorded returns";
  const bars = byId("rank-bars");
  bars.replaceChildren();
  for (const row of state.ranked.slice(0, 6)) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Inspect " + row.name + ", " + count(row.returned) + " recorded returns");
    button.innerHTML = "<span>" + escape(row.name) + "</span><span class=\"bar-track\" aria-hidden=\"true\"><i style=\"width:" +
      ((row.returned / leader.returned) * 100) + "%\"></i></span><span class=\"bar-value\">" + count(row.returned) + "</span>";
    button.addEventListener("click", () => {
      selectGroup(row.name);
      state.focusAfterNavigation = "group-title";
      navigate("drivers");
    });
    item.append(button);
    bars.append(item);
  }

  byId("next-summary").textContent = count(state.totals.unknown) + " flags are blank (" +
    rate(state.totals.unknown, state.totals.records) + " of this scope). The first ranking uses the observed flags.";
  byId("tipping-count").textContent = count(threshold);
  byId("runner-unknown").textContent = count(runner.unknown);
  const runnerScenario = threshold <= runner.unknown ?
    count(threshold) + " additional returns in " + runner.name + " would put it ahead if " + leader.name + " gains none." :
    "The leader stays ahead of the runner-up even if every blank in the runner-up is a return.";
  byId("tipping-detail").textContent = runnerScenario + " Across the full ranking, " +
    count(challengers) + " groups could lead under different assumptions about their blanks.";
}

function renderDriverTable() {
  const body = byId("detail-rows");
  body.innerHTML = state.ranked.map((row) => "<tr><th scope=\"row\"><button type=\"button\" class=\"row-link\" data-combination=\"" +
    escape(row.name) + "\">" + escape(row.name) + "</button></th><td class=\"num\">" + count(row.records) +
    "</td><td class=\"num recorded\">" + count(row.returned) + "</td><td class=\"num\">" +
    rate(row.returned, known(row), two) + "</td><td class=\"num\">" + count(row.unknown) + "</td><td class=\"num\">" +
    count(row.flaggedValue) + "</td></tr>").join("");
  for (const button of body.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      selectGroup(button.dataset.combination);
      byId("group-title").focus();
    });
  }
}

function renderSelected() {
  const selected = state.ranked.find((row) => row.name === state.selected);
  byId("group-title").textContent = selected.name;
  byId("group-summary").textContent = count(selected.records) + " purchase rows · " +
    rate(known(selected), selected.records) + " return-flag coverage";
  for (const button of byId("detail-rows").querySelectorAll("button")) {
    const active = button.dataset.combination === selected.name;
    button.setAttribute("aria-pressed", active);
    button.closest("tr").classList.toggle("is-selected", active);
  }
  const statuses = [["Recorded returned", selected.returned, "returned"], ["Recorded no return", selected.noReturn, "none"],
    ["Blank flags", selected.unknown, "blank"]];
  const bar = byId("status-bar");
  bar.setAttribute("aria-label", statuses.map(([label, value]) => label + " " + count(value)).join(", "));
  bar.innerHTML = statuses.map(([, value, css]) => '<span aria-hidden="true" class="status-' + css + '" style="width:' +
    (value / selected.records * 100) + '%"></span>').join("");
  byId("status-legend").innerHTML = statuses.map(([label, value, css]) => '<span><i aria-hidden="true" class="status-' +
    css + '"></i>' + label + " " + count(value) + "</span>").join("");
  const metrics = [
    ["Known-flag return rate", rate(selected.returned, known(selected), two),
      "Overall in this scope " + rate(state.totals.returned, known(state.totals), two)],
    ["Possible all-row rate", rate(selected.returned, selected.records) + "–" +
      rate(selected.returned + selected.unknown, selected.records), "Assuming none or all of the blanks were returns"],
    ["Flagged-row merchandise value", count(selected.flaggedValue), "Price × quantity, currency unspecified"],
  ];
  byId("group-metrics").innerHTML = metrics.map(([label, value, note]) => "<div><dt>" + label + "</dt><dd>" +
    value + "</dd><small>" + note + "</small></div>").join("");
}

function selectGroup(name) {
  state.selected = name;
  picker.value = name;
  renderSelected();
}

function stat(value, label) {
  return "<div><strong>" + value + "</strong><span>" + label + "</span></div>";
}

function renderTrust() {
  const knownFlags = profile.returned + profile.no_return;
  const mismatch = profile.records - profile.amount_matches;
  const rawReturnRate = rate(profile.returned, profile.records, two);
  const knownReturnRate = rate(profile.returned, knownFlags, two);
  const rawChurn = rate(profile.churn_purchase_rows, profile.records, two);
  const customerChurn = rate(profile.churn_customer_ids, profile.consistent_customer_ids, two);
  byId("trust-lead-title").textContent = "Only " + count(profile.amount_matches) + " reported amounts reconcile";
  byId("trust-lead-copy").textContent = count(profile.amount_above) + " amounts exceed price × quantity and " +
    count(profile.amount_below) + " are below it. Use the calculated item value with the currency left unspecified.";
  byId("trust-stats").innerHTML = stat(count(profile.records), "Purchase records") +
    stat(rate(profile.unknown, profile.records), "Missing return flags") +
    stat(customerChurn, "Customer IDs flagged as churned");
  const decisions = [
    ["Purchase amounts", count(profile.reported_value) + " reported total",
      count(profile.merchandise_value) + " calculated merchandise value",
      "Whole-file sum changes by " + count(profile.reported_value - profile.merchandise_value) +
      ". On flagged rows, " + count(profile.flagged_reported_value) + " becomes " + count(profile.flagged_merchandise_value) +
      ". " + count(mismatch) + " rows fail the amount check."],
    ["Age columns", "Age and Customer Age",
      "Use Customer Age as the reference",
      "All " + count(profile.age_matches) + " age pairs match. One field would serve an age analysis. Return metrics stay the same."],
    ["Blank return flags", rawReturnRate + " if blanks count as no return",
      knownReturnRate + " using " + count(knownFlags) + " known flags",
      "Keep " + count(profile.unknown) + " blanks unknown. The recorded count stays at " + count(profile.returned) +
      ". The all-row bounds are " + rate(profile.returned, profile.records, two) + "–" +
      rate(profile.returned + profile.unknown, profile.records, two) + "."],
    ["Churn weighting", rawChurn + " on " + count(profile.records) + " purchase rows",
      customerChurn + " across " + count(profile.consistent_customer_ids) + " consistent customer IDs",
      "There are " + count(profile.churn_customer_ids) + " positive and " +
      count(profile.consistent_customer_ids - profile.churn_customer_ids) + " negative customer flags. Use the class mix for context only."],
    ["Duplicate records", count(profile.exact_duplicates) + " exact duplicate rows",
      count(profile.records) + " purchase rows retained",
      "Repeated customer IDs represent multiple purchase rows, so the purchase totals keep that grain."],
  ];
  byId("fix-log").innerHTML = decisions.map(([issue, before, after, effect]) => '<div class="fix"><h3>' + issue +
    "</h3><p><strong>Source or baseline</strong>" + before + "</p><p><strong>Analytic treatment</strong>" + after +
    "<br>" + effect + "</p></div>").join("");
}

function navigate(page) {
  if (location.hash !== "#" + page) location.hash = page;
  else switchPage();
}

function switchPage() {
  const route = location.hash.slice(1);
  state.page = pages.includes(route) ? route : "overview";
  for (const page of pages) byId(page + "-page").hidden = page !== state.page;
  for (const link of document.querySelectorAll("[data-page]")) {
    if (link.dataset.page === state.page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  byId("scope-label").hidden = state.page === "trust";
  recompute();
  window.scrollTo(0, 0);
  if (state.focusAfterNavigation) {
    byId(state.focusAfterNavigation).focus({ preventScroll: true });
    state.focusAfterNavigation = null;
  }
}

year.add(new Option("All years", "all"));
for (const value of [...new Set(rows.map((row) => row.year))].sort().reverse()) {
  year.add(new Option(value === profile.last_purchase.slice(0, 4) ? value + " to Sep 15" : value, value));
}
year.addEventListener("change", recompute);
picker.addEventListener("change", () => selectGroup(picker.value));
window.addEventListener("hashchange", switchPage);
renderTrust();
switchPage();

