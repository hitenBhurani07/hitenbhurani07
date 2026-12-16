import fs from 'node:fs/promises';

const config = JSON.parse(await fs.readFile('profile/config.json', 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set; keeping sample data.');
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name color } }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
  }
}`;

const response = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    'User-Agent': 'hiten-profile-cards'
  },
  body: JSON.stringify({ query, variables: { login: config.username } })
});

if (!response.ok) throw new Error(`GitHub GraphQL error: ${response.status} ${await response.text()}`);
const json = await response.json();
if (json.errors) throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);

const user = json.data.user;
const repos = user.repositories.nodes;
const stars = repos.reduce((sum, repo) => sum + repo.stargazerCount, 0);
const languageMap = new Map();

for (const repo of repos) {
  for (const edge of repo.languages.edges) {
    const previous = languageMap.get(edge.node.name) || { size: 0, color: edge.node.color || '#00C6FF' };
    languageMap.set(edge.node.name, { size: previous.size + edge.size, color: edge.node.color || previous.color });
  }
}

const totalLanguageSize = [...languageMap.values()].reduce((sum, item) => sum + item.size, 0) || 1;
const languages = [...languageMap.entries()]
  .map(([name, item]) => ({
    name,
    color: item.color,
    pct: (item.size / totalLanguageSize) * 100
  }))
  .sort((a, b) => b.pct - a.pct)
  .slice(0, 6);

const levelMap = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const days = user.contributionsCollection.contributionCalendar.weeks.flatMap((week) => week.contributionDays);

let longest = 0;
let longestStart = '';
let longestEnd = '';
let temp = 0;
let tempStart = '';
for (const day of days) {
  if (day.contributionCount > 0) {
    if (temp === 0) tempStart = day.date;
    temp++;
    if (temp > longest) {
      longest = temp;
      longestStart = tempStart;
      longestEnd = day.date;
    }
  } else {
    temp = 0;
  }
}

let current = 0;
let currentStart = '';
let currentEnd = '';
for (let i = days.length - 1; i >= 0; i--) {
  const day = days[i];
  if (day.contributionCount > 0) {
    if (current === 0) currentEnd = day.date;
    current++;
    currentStart = day.date;
  } else if (i < days.length - 1) {
    break;
  }
}

const output = {
  fetchedAt: new Date().toISOString(),
  stats: {
    commits: user.contributionsCollection.totalCommitContributions + user.contributionsCollection.restrictedContributionsCount,
    prs: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars,
    repos: user.repositories.totalCount,
    followers: user.followers.totalCount
  },
  languages,
  streak: {
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    current,
    currentRange: current ? `${currentStart} -> ${currentEnd}` : 'No active streak',
    longest,
    longestRange: longest ? `${longestStart} -> ${longestEnd}` : 'N/A',
    days: days.slice(-364).map((day) => ({
      date: day.date,
      count: day.contributionCount,
      level: levelMap[day.contributionLevel] ?? 0,
      inLongest: longest > 0 && day.date >= longestStart && day.date <= longestEnd
    }))
  }
};

await fs.mkdir('profile/data', { recursive: true });
await fs.writeFile('profile/data/github.json', JSON.stringify(output, null, 2));
console.log('Saved live GitHub data.');
