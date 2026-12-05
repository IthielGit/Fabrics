// Correctifs de dépendances (`patches/<paquet>@<version>.patch`), appliqués après `npm install`
// (script `postinstall`). Remplace les `patchedDependencies` de Bun (M24 bis, U2, ADR 0008) sans nouvelle
// dépendance : `git apply` dans le dossier du paquet installé. Idempotent : un correctif déjà appliqué est
// reconnu (`git apply --reverse --check`) et laissé tel quel. Une version installée différente de celle du
// correctif arrête l'installation : le correctif doit être refait pour la nouvelle version.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = join(import.meta.dirname, '..')
const PATCH_DIR = join(repo, 'patches')

const git = (args, cwd) => spawnSync('git', args, { cwd, encoding: 'utf8' })

let failed = false
for (const file of existsSync(PATCH_DIR) ? readdirSync(PATCH_DIR).filter((f) => f.endsWith('.patch')) : []) {
  const at = file.lastIndexOf('@')
  const name = file.slice(0, at)
  const version = file.slice(at + 1, -'.patch'.length)
  const dir = join(repo, 'node_modules', name)
  if (!existsSync(join(dir, 'package.json'))) {
    console.error(`✗ ${name} n'est pas installé : correctif ${file} non appliqué`)
    failed = true
    continue
  }
  const installed = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).version
  if (installed !== version) {
    console.error(`✗ ${name} ${installed} installé, le correctif ${file} vise ${version}`)
    failed = true
    continue
  }
  // Depuis la racine du dépôt, chemins du correctif rapportés au dossier du paquet installé.
  const args = ['apply', `--directory=node_modules/${name}`, join(PATCH_DIR, file)]
  if (git([...args.slice(0, 2), '--reverse', '--check', args[2]], repo).status === 0) {
    console.log(`✓ ${file} déjà appliqué`)
  } else if (git(args, repo).status === 0) {
    console.log(`✓ ${file} appliqué`)
  } else {
    console.error(`✗ ${file} ne s'applique pas sur ${name} ${installed}`)
    failed = true
  }
}
if (failed) process.exit(1)
