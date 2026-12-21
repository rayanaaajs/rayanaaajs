import { mkdir, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch.'); process.exit(0); }
const config = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('./config.json', import.meta.url), 'utf8'));
const query = `query($login:String!){ user(login:$login){ followers{totalCount} repositories(first:100,ownerAffiliations:OWNER,orderBy:{field:UPDATED_AT,direction:DESC}){ totalCount nodes{name stargazerCount languages(first:20,orderBy:SIZE){edges{size node{name color}}}} } contributionsCollection{ contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}} totalCommitContributions totalPullRequestContributions totalIssueContributions restrictedContributionsCount } } }`;
const res = await fetch('https://api.github.com/graphql', { method:'POST', headers:{Authorization:`Bearer ${token}`, 'Content-Type':'application/json'}, body:JSON.stringify({query,variables:{login:config.username}}) });
if (!res.ok) throw new Error(`GitHub API: ${res.status} ${await res.text()}`);
const body = await res.json(); if (body.errors) throw new Error(body.errors.map(e=>e.message).join('; '));
const u = body.data.user; const totals = new Map(); let stars=0;
for (const repo of u.repositories.nodes) { stars += repo.stargazerCount; for (const e of repo.languages.edges) totals.set(e.node.name,(totals.get(e.node.name)||0)+e.size); }
await mkdir(new URL('./data/', import.meta.url), {recursive:true});
await writeFile(new URL('./data/github.json', import.meta.url), JSON.stringify({ fetchedAt:new Date().toISOString(), contributions:u.contributionsCollection.contributionCalendar, commits:u.contributionsCollection.totalCommitContributions, pullRequests:u.contributionsCollection.totalPullRequestContributions, issues:u.contributionsCollection.totalIssueContributions, stars, repos:u.repositories.totalCount, followers:u.followers.totalCount, languages:[...totals].map(([name,size])=>({name,size,color:u.repositories.nodes.flatMap(r=>r.languages.edges).find(e=>e.node.name===name)?.node.color||'#7b8794'})).sort((a,b)=>b.size-a.size) },null,2));
console.log('Saved public GitHub data to profile/data/github.json');
