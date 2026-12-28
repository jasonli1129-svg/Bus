const fs = require("fs");

const apiKey = process.env.API_KEY;
if (!apiKey) {
  console.error("Missing API_KEY");
  process.exit(1);
}

const headers = { "X-Auth-Token": apiKey };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchJson(url) {
  const res = await fetch(url, { headers });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${res.status} ${url} -> ${text.slice(0, 180)}`);
  }
  return JSON.parse(text);
}

async function main() {
  const standingsJson = await fetchJson("https://api.football-data.org/v4/competitions/PL/standings");
  await sleep(1200);
  const finishedJson = await fetchJson("https://api.football-data.org/v4/teams/66/matches?status=FINISHED&limit=10");
  await sleep(1200);
  const scheduledJson = await fetchJson("https://api.football-data.org/v4/teams/66/matches?status=SCHEDULED&limit=10");
  await sleep(1200);
  const timedJson = await fetchJson("https://api.football-data.org/v4/teams/66/matches?status=TIMED&limit=10");

  const table = standingsJson?.standings?.[0]?.table || [];
  const row = table.find((t) => t.team?.id === 66);
  const rankText = row ? `第 ${row.position} 位 · ${row.points} 分` : "--";

  const finished = (finishedJson?.matches || [])
    .sort((a, b) => new Date(b.utcDate) - new Date(a.utcDate))[0];

  const now = new Date();
  const upcomingPool = [
    ...(scheduledJson?.matches || []),
    ...(timedJson?.matches || [])
  ];
  const upcoming = upcomingPool
    .filter((m) => new Date(m.utcDate) > now)
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate))[0];

  let resultType = "draw";
  let lastResult = "--";
  if (finished) {
    const isHome = finished.homeTeam.id === 66;
    const gf = isHome ? finished.score.fullTime.home : finished.score.fullTime.away;
    const ga = isHome ? finished.score.fullTime.away : finished.score.fullTime.home;
    const opp = isHome
      ? finished.awayTeam.shortName || finished.awayTeam.name
      : finished.homeTeam.shortName || finished.homeTeam.name;
    const loc = isHome ? "H" : "A";
    if (gf > ga) resultType = "win";
    else if (gf < ga) resultType = "loss";
    else resultType = "draw";
    lastResult = `${gf}–${ga} vs ${opp} (${loc})`;
  }

  let nextMatch = "TBA";
  if (upcoming) {
    const isHome = upcoming.homeTeam.id === 66;
    const opp = isHome
      ? upcoming.awayTeam.shortName || upcoming.awayTeam.name
      : upcoming.homeTeam.shortName || upcoming.homeTeam.name;
    const loc = isHome ? "H" : "A";
    const dt = new Date(upcoming.utcDate);
    const hkt = new Intl.DateTimeFormat("zh-HK", {
      timeZone: "Asia/Hong_Kong",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(dt);
    nextMatch = `vs ${opp} (${loc}) · ${hkt}`;
  }

  const nowHkt = new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    month: "2-digit",
    day: "2-digit"
  }).format(now);

  const out = {
    resultType,
    lastResult,
    rank: rankText,
    nextMatch,
    updatedNote: `Auto · HKT ${nowHkt}`
  };
  fs.writeFileSync("mufc.json", JSON.stringify(out, null, 2) + "\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
