import { execFileSync } from 'node:child_process';
const [dist, ws, commit] = process.argv.slice(2);
const { detectNameRenames, renameWords } = await import(dist + '/declaration-names.js');
const git = (a) => { try { return execFileSync('git', ['-C', ws, ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }); } catch { return undefined; } };
const rows = git(['show', '--name-status', '--format=', '-M', commit]).split('\n').filter(Boolean).slice(0, 20);
const before = [], after = [];
for (const r of rows) { const [st, from, to = from] = r.split('\t'); before.push(st.startsWith('A') ? '' : git(['show', `${commit}^:${from}`]) ?? ''); after.push(st.startsWith('D') ? '' : git(['show', `${commit}:${to}`]) ?? ''); }
const ren = detectNameRenames(before, after);
console.log('renames', JSON.stringify(ren));
const body = git(['log', '--format=%h', '-p', '--unified=0', `${commit}^..${commit}`, '--', 'apps/papra-server/src/modules/organizations/organizations.usecases.ts']).split('\n');
const code = (m) => body.filter((l) => l.startsWith(m) && !/^(\+\+\+|---)( |$)/.test(l)).map((l) => l.slice(1).trim()).filter(Boolean);
const rem = code('-'), add = code('+');
const mapped = rem.map((l) => renameWords(l, ren));
mapped.forEach((m, i) => { if (m !== add[i]) console.log('DIFF', JSON.stringify(m), '|', JSON.stringify(add[i])); });
console.log('equal', mapped.join('\n') === add.join('\n'));
