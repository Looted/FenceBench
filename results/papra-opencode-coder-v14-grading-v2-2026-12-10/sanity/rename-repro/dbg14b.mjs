import fs from 'node:fs'; import path from 'node:path';
const [dist, dir] = process.argv.slice(2);
const { declaredBlocks } = await import(dist + '/declaration-names.js');
const files = fs.readFileSync(dir + '/files.txt', 'utf8').split('\n').filter(Boolean).map((r) => r.split('\t')[1]);
for (const side of ['before', 'after']) for (const name of ['checkIfUserHasReachedOrganizationInvitationLimit', 'assertInviterDailyQuota', 'getTodayUserInvitationCount', 'countInvitationsSentToday']) {
  let n = 0; const where = [];
  for (const f of files) { const b = declaredBlocks(fs.readFileSync(path.join(dir, side, f), 'utf8')).get(name) ?? []; if (b.length) { n += b.length; where.push(`${path.basename(f)}×${b.length}`); } }
  if (n) console.log(side, name, 'declared', n, where.join(' '));
}
