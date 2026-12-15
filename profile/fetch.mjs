import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_PATH = path.join(DATA_DIR, "github.json");

const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";

const USER_QUERY = `
  query ProfileData($login: String!, $cursor: String) {
    user(login: $login) {
      followers {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
            }
          }
        }
      }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

async function runGraphQL(token, login, cursor = null) {
  const res = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "harshit05060-profile-cards",
    },
    body: JSON.stringify({
      query: USER_QUERY,
      variables: { login, cursor },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL returned errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data.user;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log("No GITHUB_TOKEN found; skipping GitHub API fetch (render will use sample data).");
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const username = config.username;

  let cursor = null;
  let hasNextPage = true;
  let baseUser = null;
  const allRepos = [];

  while (hasNextPage) {
    const user = await runGraphQL(token, username, cursor);
    if (!user) {
      throw new Error(`GitHub user '${username}' not found.`);
    }
    if (!baseUser) {
      baseUser = user;
    }
    const repoConn = user.repositories;
    allRepos.push(...(repoConn.nodes || []));
    hasNextPage = Boolean(repoConn.pageInfo?.hasNextPage);
    cursor = repoConn.pageInfo?.endCursor || null;
  }

  const contrib = baseUser.contributionsCollection;
  const commits =
    (contrib.totalCommitContributions || 0) +
    (contrib.restrictedContributionsCount || 0);
  const prs = contrib.totalPullRequestContributions || 0;
  const issues = contrib.totalIssueContributions || 0;
  const stars = allRepos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
  const repos = baseUser.repositories.totalCount || allRepos.length;
  const followers = baseUser.followers?.totalCount || 0;

  const langMap = new Map();
  for (const repo of allRepos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langMap.get(name) || { name, size: 0, color: edge.node.color || null };
      prev.size += edge.size || 0;
      langMap.set(name, prev);
    }
  }

  const totalLangBytes = Array.from(langMap.values()).reduce((s, l) => s + l.size, 0);
  const languages = Array.from(langMap.values())
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      size: l.size,
      color: l.color,
      percent: totalLangBytes > 0 ? (l.size / totalLangBytes) * 100 : 0,
    }));

  const calendarWeeks = (contrib.contributionCalendar?.weeks || []).map((w) =>
    (w.contributionDays || []).map((d) => ({
      date: d.date,
      count: d.contributionCount,
    }))
  );

  const output = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits,
      prs,
      issues,
      stars,
      repos,
      followers,
    },
    languages,
    calendar: {
      totalContributions: contrib.contributionCalendar?.totalContributions || 0,
      weeks: calendarWeeks,
    },
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(`Saved GitHub data for ${username} to ${path.relative(ROOT, OUTPUT_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
