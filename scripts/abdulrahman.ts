/**
 * Renders the animated terminal header for the GitHub profile README.
 *
 *   bun run scripts/abdulrahman.ts           → fetches live stats (needs GH_TOKEN)
 *   bun run scripts/abdulrahman.ts --demo    → placeholder stats, for local previews
 *
 * Writes assets/terminal-dark.svg and assets/terminal-light.svg.
 */

const LOGIN = process.env.GH_LOGIN ?? "2ve2";
const TOKEN = process.env.GH_TOKEN ?? process.env.GITHUB_TOKEN;
const DEMO = process.argv.includes("--demo");

// ─── profile content ────────────────────────────────────────────────────────

const USER = "abdulrahman";
const HOST = "nixos";
const COMMAND = "bun run abdulrahman.ts";
const TAGLINE = "// Build. Break. Learn. Improve. Repeat.";

type Row = [key: string, value: string, strong?: boolean];

const ABOUT: Row[] = [
  ["Name", "Abdulrahman Matouk", true],
  ["Role", "Full-Stack & Mobile Developer"],
  ["Base", "Riyadh, Saudi Arabia"],
  ["Study", "CS · Arab Open University"],
  ["Lang", "TypeScript · Python · Java"],
  ["Backend", "Bun · Hono · Drizzle · PostgreSQL"],
  ["Mobile", "React Native · Expo · TanStack Query"],
  ["Web", "React · Next.js · Tailwind CSS"],
  ["AI", "Agents · RAG · LLMs · Automation"],
  ["Infra", "Docker · Cloudflare · Vercel · Linux"],
  ["Open to", "Freelance · Internships · Open Source"],
  ["OS", "NixOS"],
  ["Editor", "VS Code"],
];

// ─── GitHub stats ───────────────────────────────────────────────────────────

interface Stats {
  createdAt: Date;
  repos: number;
  stars: number;
  followers: number;
  commits: number;
  prs: number;
  merged: number;
  issues: number;
  reviews: number;
  contributedTo: number;
  languages: { name: string; share: number }[];
}

const QUERY = `
query($login: String!) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    pullRequests { totalCount }
    merged: pullRequests(states: MERGED) { totalCount }
    issues { totalCount }
    repositoriesContributedTo(
      includeUserRepositories: false
      contributionTypes: [COMMIT, PULL_REQUEST, ISSUE, PULL_REQUEST_REVIEW]
    ) { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestReviewContributions
    }
    allRepos: repositories(ownerAffiliations: OWNER) { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
  }
}`;

async function fetchStats(): Promise<Stats> {
  if (!TOKEN) throw new Error("GH_TOKEN is not set (use --demo for a local preview)");
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { login: LOGIN } }),
  });
  const json: any = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  const u = json.data.user;

  const bytes = new Map<string, number>();
  let stars = 0;
  for (const repo of u.repositories.nodes) {
    stars += repo.stargazerCount;
    for (const e of repo.languages.edges) bytes.set(e.node.name, (bytes.get(e.node.name) ?? 0) + e.size);
  }
  const total = [...bytes.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = [...bytes.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, size]) => ({ name, share: size / total }));

  const cc = u.contributionsCollection;
  return {
    createdAt: new Date(u.createdAt),
    repos: u.allRepos.totalCount, // every repo you own: public + private (with PROFILE_TOKEN) + forks
    stars,
    followers: u.followers.totalCount,
    commits: cc.totalCommitContributions + cc.restrictedContributionsCount,
    prs: u.pullRequests.totalCount,
    merged: u.merged.totalCount,
    issues: u.issues.totalCount,
    reviews: cc.totalPullRequestReviewContributions,
    contributedTo: u.repositoriesContributedTo.totalCount,
    languages,
  };
}

const DEMO_STATS: Stats = {
  createdAt: new Date("2024-08-01"),
  repos: 18, stars: 42, followers: 30, commits: 650,
  prs: 12, merged: 9, issues: 5, reviews: 3, contributedTo: 4,
  languages: [
    { name: "TypeScript", share: 0.71 }, { name: "Python", share: 0.12 },
    { name: "Java", share: 0.06 }, { name: "CSS", share: 0.05 }, { name: "Shell", share: 0.06 },
  ],
};

const SHORT: Record<string, string> = { TypeScript: "TS", JavaScript: "JS" };
const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6", JavaScript: "#f1e05a", Python: "#3572A5", Java: "#b07219",
  CSS: "#563d7c", HTML: "#e34c26", Shell: "#89e051", Nix: "#7e7eff", Go: "#00ADD8",
  Rust: "#dea584", Dart: "#00B4AB", Kotlin: "#A97BFF", Swift: "#F05138", "C++": "#f34b7d",
  C: "#555555", Vue: "#41b883", MDX: "#fcb32c", Astro: "#ff5a03", Svelte: "#ff3e00",
};

function uptime(from: Date, now = new Date()): string {
  let months = (now.getFullYear() - from.getFullYear()) * 12 + now.getMonth() - from.getMonth();
  if (now.getDate() < from.getDate()) months--;
  const y = Math.floor(months / 12), m = months % 12;
  return y > 0 ? `${y}y ${m}m` : `${m}m`;
}

const n = (x: number) => x.toLocaleString("en-US");

function statRows(s: Stats): Row[] {
  const top = s.languages.slice(0, 3)
    .map((l) => `${SHORT[l.name] ?? l.name} ${Math.round(l.share * 100)}%`).join(" · ");
  return [
    ["Uptime", uptime(s.createdAt)],
    ["Repos", n(s.repos)],
    ["Stars", n(s.stars)],
    ["Followers", n(s.followers)],
    ["Commits", `${n(s.commits)} past year`],
    ["PRs", `${n(s.prs)} · ${n(s.merged)} merged`],
    ["Issues", n(s.issues)],
    ["Reviews", n(s.reviews)],
    ["Contrib", `${n(s.contributedTo)} repos`],
    ["Langs", top || "—"],
  ];
}

// ─── rendering ──────────────────────────────────────────────────────────────

const THEMES = {
  dark: {
    bg: "#0d1117", bar: "#161b22", border: "#30363d", text: "#c9d1d9", muted: "#8b949e",
    green: "#7ee787", blue: "#79c0ff", purple: "#d2a8ff", strong: "#f0f6fc",
    shadow: "#000000", shadowOp: 0.45, glow: true, track: "#21262d",
  },
  light: {
    bg: "#ffffff", bar: "#f6f8fa", border: "#d0d7de", text: "#1f2328", muted: "#656d76",
    green: "#1a7f37", blue: "#0969da", purple: "#8250df", strong: "#1f2328",
    shadow: "#1f2328", shadowOp: 0.12, glow: false, track: "#eaeef2",
  },
} as const;
type Theme = (typeof THEMES)[keyof typeof THEMES];

const PALETTE = ["#ff7b72", "#ffa657", "#e3b341", "#7ee787", "#79c0ff", "#d2a8ff", "#f778ba", "#8b949e"];
const FONT = "ui-monospace, SFMono-Regular, 'JetBrains Mono', Menlo, Consolas, 'DejaVu Sans Mono', monospace";

const M = 12, W = 920, WIN_W = W - 2 * M, TITLE_H = 42, PAD = 30;
const LH = 24, CW = 9;               // line height, approx char width at 15px
const T_START = 0.5, T_CHAR = 0.065, STEP = 0.06;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const f = (x: number) => +x.toFixed(2);
const fade = (begin: number, dur = 0.22) =>
  `<animate attributeName="opacity" from="0" to="1" begin="${f(begin)}s" dur="${dur}s" fill="freeze"/>`;

function prompt(x: number, y: number, c: Theme) {
  return `<text x="${x}" y="${y}" xml:space="preserve"><tspan fill="${c.green}">${USER}@${HOST}</tspan>` +
    `<tspan fill="${c.blue}"> ~</tspan><tspan fill="${c.text}"> $ </tspan></text>`;
}

function column(x: number, top: number, keyW: number, title: string, rows: Row[], t0: number, c: Theme, titleColor: string) {
  const els: string[] = [];
  let y = top, t = t0;
  els.push(`<text x="${x}" y="${y}" font-weight="700" fill="${titleColor}" opacity="0">${title}${fade(t)}</text>`);
  t += STEP; y += LH;
  const plain = title.replace(/<[^>]+>/g, "");
  els.push(`<text x="${x}" y="${y}" fill="${c.muted}" opacity="0">${"-".repeat(plain.length)}${fade(t)}</text>`);
  t += STEP;
  for (const [key, val, strong] of rows) {
    y += LH;
    els.push(
      `<g opacity="0">${fade(t)}<text x="${x}" y="${y}" fill="${c.purple}" font-weight="600">${esc(key)}</text>` +
      `<text x="${x + keyW}" y="${y}" fill="${strong ? c.strong : c.text}"${strong ? ' font-weight="700"' : ""}>${esc(val)}</text></g>`,
    );
    t += STEP;
  }
  return { els, y, t };
}

function render(name: keyof typeof THEMES, stats: Stats) {
  const c = THEMES[name];
  const X0 = M, Y0 = M, x = X0 + PAD;
  let y = Y0 + TITLE_H + 34;
  const els: string[] = [], defs: string[] = [];

  // typed command
  const cx = x + `${USER}@${HOST} ~ $ `.length * CW;
  const len = COMMAND.length, dur = len * T_CHAR;
  const kt = Array.from({ length: len + 1 }, (_, i) => (i / len).toFixed(4)).join(";");
  const steps = (base: number) => Array.from({ length: len + 1 }, (_, i) => f(base + i * CW)).join(";");
  defs.push(
    `<clipPath id="typed-${name}"><rect x="${cx - 1}" y="${y - 18}" width="0" height="${LH}">` +
    `<animate attributeName="width" values="${steps(0)}" keyTimes="${kt}" calcMode="discrete" begin="${T_START}s" dur="${f(dur)}s" fill="freeze"/></rect></clipPath>`,
  );
  els.push(prompt(x, y, c));
  els.push(`<text x="${cx}" y="${y}" fill="${c.strong}" clip-path="url(#typed-${name})">${esc(COMMAND)}</text>`);
  els.push(
    `<rect x="${cx}" y="${y - 15}" width="9" height="19" fill="${c.text}">` +
    `<animate attributeName="x" values="${steps(cx)}" keyTimes="${kt}" calcMode="discrete" begin="${T_START}s" dur="${f(dur)}s" fill="freeze"/>` +
    `<set attributeName="opacity" to="0" begin="${f(T_START + dur + 0.2)}s"/></rect>`,
  );
  const t0 = T_START + dur + 0.35;
  const top = y + 50;

  // left: about
  const left = column(x, top, 84, `<tspan fill="${c.green}">${USER}</tspan><tspan fill="${c.text}">@</tspan><tspan fill="${c.blue}">${HOST}</tspan>`,
    ABOUT, t0, c, c.text);
  els.push(...left.els);

  // right: github
  const rows = statRows(stats);
  const rKeyW = 100;
  const rValW = Math.max(...rows.map((r) => r[1].length)) * 9.6; // a little wider than CW, so long values never touch the edge
  const rW = Math.max(rKeyW + rValW, 300);
  const rx = X0 + WIN_W - PAD - rW;
  const right = column(rx, top, rKeyW, "github", rows, t0 + 0.25, c, c.blue);
  els.push(...right.els);

  // language bar under the stats
  const barY = right.y + 16, barW = rW, barH = 8;
  defs.push(
    `<clipPath id="langbar-${name}"><rect x="${rx}" y="${barY}" width="0" height="${barH}" rx="4">` +
    `<animate attributeName="width" from="0" to="${barW}" begin="${f(right.t + 0.1)}s" dur="0.9s" fill="freeze" calcMode="spline" keySplines=".25 .1 .25 1" keyTimes="0;1"/></rect></clipPath>`,
  );
  els.push(`<rect x="${rx}" y="${barY}" width="${barW}" height="${barH}" rx="4" fill="${c.track}"/>`);
  const top4 = stats.languages.slice(0, 4);
  const other = Math.max(0, 1 - top4.reduce((a, l) => a + l.share, 0));
  const segs = [...top4.map((l) => ({ color: LANG_COLORS[l.name] ?? c.muted, share: l.share })), { color: c.muted, share: other }];
  let sx = rx;
  const bar: string[] = [];
  for (const s of segs) {
    const w = s.share * barW;
    if (w < 0.5) continue;
    bar.push(`<rect x="${f(sx)}" y="${barY}" width="${f(w)}" height="${barH}" fill="${s.color}"/>`);
    sx += w;
  }
  els.push(`<g clip-path="url(#langbar-${name})">${bar.join("")}</g>`);

  // palette under the about column
  const palY = left.y + 16;
  PALETTE.forEach((col, i) =>
    els.push(`<rect x="${x + i * 30}" y="${palY}" width="24" height="14" rx="3" fill="${col}" opacity="0">${fade(left.t + i * 0.04, 0.15)}</rect>`));

  // tagline + final prompt
  let t = Math.max(left.t + PALETTE.length * 0.04, right.t + 1) + 0.2;
  y = Math.max(palY + 14, barY + barH) + 40;
  els.push(`<text x="${x}" y="${y}" fill="${c.green}" opacity="0">${esc(TAGLINE)}${fade(t)}</text>`);
  t += 0.3; y += LH + 8;
  els.push(
    `<g opacity="0">${fade(t, 0.01)}${prompt(x, y, c)}<rect x="${cx}" y="${y - 15}" width="9" height="19" fill="${c.text}">` +
    `<animate attributeName="opacity" values="1;1;0;0" keyTimes="0;.5;.5;1" dur="1.1s" begin="${f(t)}s" repeatCount="indefinite"/></rect></g>`,
  );

  const winH = y - Y0 + 30, H = winH + 2 * M;
  const stroke = c.glow ? `url(#glow-${name})` : c.border;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Abdulrahman Matouk, Full-Stack and Mobile Developer based in Riyadh">
<title>Abdulrahman Matouk — Full-Stack &amp; Mobile Developer</title>
<defs>
${defs.join("\n")}
<linearGradient id="glow-${name}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d2a8ff" stop-opacity=".6"/><stop offset=".5" stop-color="#79c0ff" stop-opacity=".3"/><stop offset="1" stop-color="#7ee787" stop-opacity=".6"/></linearGradient>
<filter id="sh-${name}" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="4" stdDeviation="5" flood-color="${c.shadow}" flood-opacity="${c.shadowOp}"/></filter>
</defs>
<rect x="${X0}" y="${Y0}" width="${WIN_W}" height="${winH}" rx="12" fill="${c.bg}" filter="url(#sh-${name})"/>
<path d="M${X0} ${Y0 + 12} a12 12 0 0 1 12 -12 H${X0 + WIN_W - 12} a12 12 0 0 1 12 12 V${Y0 + TITLE_H} H${X0} Z" fill="${c.bar}"/>
<line x1="${X0}" y1="${Y0 + TITLE_H}" x2="${X0 + WIN_W}" y2="${Y0 + TITLE_H}" stroke="${c.border}"/>
<rect x="${X0 + 0.75}" y="${Y0 + 0.75}" width="${WIN_W - 1.5}" height="${winH - 1.5}" rx="11.5" fill="none" stroke="${stroke}" stroke-width="1.5"/>
<circle cx="${X0 + 22}" cy="${Y0 + TITLE_H / 2}" r="6" fill="#ff5f57"/><circle cx="${X0 + 42}" cy="${Y0 + TITLE_H / 2}" r="6" fill="#febc2e"/><circle cx="${X0 + 62}" cy="${Y0 + TITLE_H / 2}" r="6" fill="#28c840"/>
<text x="${W / 2}" y="${Y0 + TITLE_H / 2 + 4.5}" text-anchor="middle" font-family="${FONT}" font-size="13" fill="${c.muted}">${USER}@${HOST}: ~</text>
<g font-family="${FONT}" font-size="15">
${els.join("\n")}
</g>
</svg>
`;
}

const stats = DEMO ? DEMO_STATS : await fetchStats();
for (const theme of Object.keys(THEMES) as (keyof typeof THEMES)[]) {
  const path = new URL(`../assets/terminal-${theme}.svg`, import.meta.url);
  await Bun.write(path, render(theme, stats));
  console.log(`wrote ${path.pathname}`);
}
