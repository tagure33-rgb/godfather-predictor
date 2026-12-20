
const BASE_URL =
  "https://cdn.jsdelivr.net/gh/oladeeayo/open-matchday@master/data/";

const LIVE_API =
  "https://godfather-football-api.tagure33.workers.dev/live";

const competitions = {
  premier: {
    name: "Premier League",
    folder: "ENG_1_premier-league"
  },
  laliga: {
    name: "La Liga",
    folder: "ESP_1_la-liga"
  },
  champions: {
    name: "Champions League",
    folder: "UEFA_1_champions-league"
  }
};

let allMatches = [];
let currentFilter = "all";

function showPage(page) {
  document.querySelectorAll(".section").forEach(section => {
    section.classList.remove("active");
  });

  document.getElementById(page).classList.add("active");

  if (page === "tables") {
    document.getElementById("standingsSection").style.display = "none";
  }

  if (page === "live") loadLiveMatches();

  window.scrollTo(0, 0);
}

// LIVE SCORES
async function loadLiveMatches() {
  const status = document.getElementById("liveStatus");
  const output = document.getElementById("liveMatches");

  status.textContent = "Checking live matches...";
  output.innerHTML = "";

  try {
    const response = await fetch(LIVE_API, { cache: "no-store" });

    if (!response.ok) {
      throw new Error("API error: " + response.status);
    }

    const data = await response.json();
    const matches = Array.isArray(data.matches) ? data.matches : [];

    status.textContent =
      matches.length + " live matches found. Updated: " +
      new Date().toLocaleTimeString();

    if (!matches.length) {
      output.textContent = "No matches are live right now.";
      return;
    }

    matches.forEach(match => {
      const card = document.createElement("div");
      card.className = "card";

      const competition = document.createElement("p");
      competition.className = "small";
      competition.textContent =
        match.competition?.name || "Football match";

      const live = document.createElement("p");
      live.className = "live-label";
      live.textContent =
        match.status === "PAUSED" ? "⏸ HALF-TIME" : "🔴 LIVE";

      const teams = document.createElement("div");
      teams.className = "match-teams";
      teams.textContent =
        (match.homeTeam?.name || "Home team") +
        " vs " +
        (match.awayTeam?.name || "Away team");

      const score = document.createElement("div");
      score.className = "score";

      const homeScore = match.score?.fullTime?.home;
      const awayScore = match.score?.fullTime?.away;

      score.textContent =
        homeScore != null && awayScore != null
          ? homeScore + " - " + awayScore
          : "Score unavailable";

      const minute = document.createElement("p");
      minute.className = "small";

      if (match.status === "PAUSED") {
        minute.textContent = "Half-time";
      } else if (match.minute != null) {
        minute.textContent = match.minute + "' played";
      } else {
        minute.textContent = "Match in progress";
      }

      card.append(competition, live, teams, score, minute);
      output.appendChild(card);
    });

  } catch (error) {
    status.textContent = "Could not load live scores. Please try again.";
    output.textContent = error.message;
  }
}

// FIXTURES
async function getCSV(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Could not load football data.");
  }

  return response.text();
}

function parseCSV(text) {
  const rows = [];
  let row = [];
  let value = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const next = text[i + 1];

    if (char === '"' && insideQuotes && next === '"') {
      value += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      row.push(value.trim());
      value = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && next === "\n") i++;
      row.push(value.trim());
      if (row.some(item => item !== "")) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }

  row.push(value.trim());
  if (row.some(item => item !== "")) rows.push(row);
  if (!rows.length) return [];

  const headers = rows[0].map(h => h.trim());

  return rows.slice(1).map(values => {
    const item = {};
    headers.forEach((header, index) => {
      item[header] = values[index] || "";
    });
    return item;
  });
}

async function loadFixtures(filter = "all") {
  currentFilter = filter;

  const status = document.getElementById("status");
  const output = document.getElementById("fixturesOutput");

  status.textContent = "Loading fixtures...";
  output.innerHTML = "";

  const keys = filter === "all"
    ? Object.keys(competitions)
    : [filter];

  try {
    let matches = [];

    for (const key of keys) {
      const competition = competitions[key];

      const url = BASE_URL + competition.folder +
        "/fixtures_2627.csv";

      const csv = await getCSV(url);
      const data = parseCSV(csv);

      data.forEach(match => {
        match.competition = competition.name;
      });

      matches = matches.concat(data);
    }

    const today = new Date().toISOString().slice(0, 10);

    allMatches = matches.filter(match =>
      match.date && match.date >= today &&
      match.home && match.away
    );

    allMatches.sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    displayFixtures(allMatches);

    status.textContent =
      allMatches.length + " upcoming fixtures found.";

  } catch (error) {
    status.textContent =
      "Could not load fixtures. Check your internet connection.";
  }
}

function displayFixtures(matches) {
  const output = document.getElementById("fixturesOutput");
  output.innerHTML = "";

  if (!matches.length) {
    output.textContent = "No upcoming fixtures found.";
    return;
  }

  matches.forEach(match => {
    const card = document.createElement("div");
    card.className = "card";

    const competition = document.createElement("p");
    competition.className = "small";
    competition.textContent = match.competition;

    const teams = document.createElement("div");
    teams.className = "match-teams";
    teams.textContent = match.home + " vs " + match.away;

    const date = document.createElement("p");
    date.className = "small";
    date.textContent = "Date: " + match.date;

    const details = document.createElement("button");
    details.className = "action";
    details.textContent = "MATCH DETAILS";
    details.style.marginTop = "12px";
    details.onclick = () => showDetails(match);

    card.append(competition, teams, date, details);
    output.appendChild(card);
  });
}

function searchTeams() {
  const query = document.getElementById("teamSearch")
    .value.toLowerCase();

  const filtered = allMatches.filter(match =>
    match.home.toLowerCase().includes(query) ||
    match.away.toLowerCase().includes(query)
  );

  displayFixtures(filtered);
}

function showDetails(match) {
  const box = document.getElementById("matchDetails");
  box.innerHTML = "";

  const card = document.createElement("div");
  card.className = "card";

  const title = document.createElement("h3");
  title.textContent = "Match Details";

  const competition = document.createElement("p");
  competition.textContent = "Competition: " + match.competition;

  const teams = document.createElement("p");
  teams.textContent = match.home + " vs " + match.away;

  const date = document.createElement("p");
  date.textContent = "Date: " + match.date;

  const time = document.createElement("p");
  time.textContent = "Kick-off: " + (match.time || "Not available");

  card.append(title, competition, teams, date, time);
  box.appendChild(card);
}

// LEAGUE TABLES
async function showStandings(key) {
  const competition = competitions[key];
  if (!competition) return;

  const section = document.getElementById("standingsSection");
  const title = document.getElementById("tableTitle");
  const status = document.getElementById("tableStatus");
  const output = document.getElementById("standingsOutput");

  section.style.display = "block";
  title.textContent = competition.name + " Table";
  status.textContent = "Loading standings...";
  output.innerHTML = "";

  try {
    const url = BASE_URL + competition.folder +
      "/results_2627.csv";

    const csv = await getCSV(url);
    const results = parseCSV(csv);
    const teams = {};

    results.forEach(match => {
      const home = match.home;
      const away = match.away;
      const homeGoals = Number(match.ft_home);
      const awayGoals = Number(match.ft_away);

      if (!home || !away ||
          !Number.isFinite(homeGoals) ||
          !Number.isFinite(awayGoals)) return;

      if (!teams[home]) teams[home] = newTeam(home);
      if (!teams[away]) teams[away] = newTeam(away);

      const h = teams[home];
      const a = teams[away];

      h.mp++;
      a.mp++;
      h.gf += homeGoals;
      h.ga += awayGoals;
      a.gf += awayGoals;
      a.ga += homeGoals;

      if (homeGoals > awayGoals) {
        h.w++;
        a.l++;
        h.pts += 3;
      } else if (homeGoals < awayGoals) {
        a.w++;
        h.l++;
        a.pts += 3;
      } else {
        h.d++;
        a.d++;
        h.pts++;
        a.pts++;
      }
    });

    const table = Object.values(teams);

    table.forEach(team => {
      team.gd = team.gf - team.ga;
    });

    table.sort((a, b) =>
      b.pts - a.pts ||
      b.gd - a.gd ||
      b.gf - a.gf
    );

    displayTable(table);
    status.textContent =
      "Standings calculated from available completed results.";

  } catch (error) {
    status.textContent = "Could not load the table. Please try again.";
  }

  section.scrollIntoView({ behavior: "smooth" });
}

function newTeam(name) {
  return {
    name,
    mp: 0,
    w: 0,
    d: 0,
    l: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    pts: 0
  };
}

function displayTable(teams) {
  const output = document.getElementById("standingsOutput");
  const table = document.createElement("table");

  const headings = [
    "POS", "CLUB", "MP", "W", "D",
    "L", "GF", "GA", "GD", "PTS"
  ];

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  headings.forEach(name => {
    const th = document.createElement("th");
    th.textContent = name;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  teams.forEach((team, index) => {
    const row = document.createElement("tr");

    [
      index + 1, team.name, team.mp, team.w,
      team.d, team.l, team.gf, team.ga,
      team.gd, team.pts
    ].forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.appendChild(cell);
    });

    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  output.innerHTML = "";
  output.appendChild(table);
}

// FOOTBALL NEWS
async function loadFootballNews() {
  const status = document.getElementById("newsStatus");
  const output = document.getElementById("newsContainer");

  status.textContent = "Loading football news...";
  output.innerHTML = "";

  try {
    const feed =
      "https://feeds.bbci.co.uk/sport/football/rss.xml";

    const url =
      "https://api.rss2json.com/v1/api.json?rss_url=" +
      encodeURIComponent(feed);

    const response = await fetch(url);
    const data = await response.json();

    if (!data.items || !data.items.length) {
      throw new Error("No news found");
    }

    data.items.slice(0, 15).forEach(item => {
      const card = document.createElement("div");
      card.className = "card";

      const title = document.createElement("h3");
      title.className = "news-title";
      title.textContent = item.title;

      const description = document.createElement("p");
      description.className = "small";
      description.textContent =
        (item.description || "")
          .replace(/<[^>]*>/g, "")
          .slice(0, 220);

      const link = document.createElement("a");
      link.href = item.link;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Read full story";

      card.append(title, description, link);
      output.appendChild(card);
    });

    status.textContent = "Latest football headlines loaded.";

  } catch (error) {
    status.textContent =
      "News could not load. Please try again.";
  }
}

// STARTUP AND AUTOMATIC REFRESH
loadFixtures("all");
loadFootballNews();
loadLiveMatches();

setInterval(loadLiveMatches, 60 * 1000);
setInterval(loadFootballNews, 15 * 60 * 1000);
