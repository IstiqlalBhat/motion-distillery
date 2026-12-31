// The example film, drawn, scored and checked on this computer. No account is needed.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), from = path.join(R, 'skills/motion-director/example'), to = path.join(R, 'films/one-dot'); fs.mkdirSync(to, { recursive: true });
for (const f of ['film.js', 'music.js', 'score.py']) if (!fs.existsSync(path.join(to, f))) fs.writeFileSync(path.join(to, f), fs.readFileSync(path.join(from, f), 'utf8').replaceAll('../../../engine/', '../../engine/').replaceAll('parents[2]', 'parents[1]'));
const r = spawnSync(process.execPath, [path.join(R, 'engine/cli.mjs'), 'build', to], { cwd: R, stdio: 'inherit' }); process.exit(r.status ?? 1);
