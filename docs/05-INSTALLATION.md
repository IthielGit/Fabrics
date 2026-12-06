# 05 — Installation (en partant de zéro)

Ce guide est pour toi, pas pour Claude. Fais les étapes 1 à 4 une seule fois.
Supabase et Cloudflare ne servent qu'aux jalons M12 et M13 : Claude te guidera le moment venu.

## 1. Installer les outils

| Outil | Où le trouver | Vérification (dans un terminal) |
|---|---|---|
| Node.js (version **LTS**) | nodejs.org | `node -v` puis `npm -v` |
| Git | git-scm.com | `git --version` |
| Visual Studio Code | code.visualstudio.com | — |
| Navigateur Chrome, Edge ou Firefox récent | — | — |

Sous Windows, accepte les options par défaut des installateurs. Redémarre l'ordinateur après
avoir installé Node.js et Git, sinon VS Code risque de ne pas les trouver.

## 2. Installer Claude Code dans VS Code

1. Ouvre VS Code → icône **Extensions** dans la barre de gauche (ou `Ctrl+Maj+X`).
2. Cherche **Claude Code** et installe l'extension publiée par **Anthropic**.
3. Ouvre le panneau Claude Code et connecte-toi avec ton compte Claude.
   Il faut un abonnement Claude ou un compte API : vérifie les conditions actuelles dans la
   documentation officielle d'Anthropic.

Extensions utiles en plus (facultatives) : **Tailwind CSS IntelliSense**, **ESLint**.

## 3. Préparer le dossier du projet

1. Crée un dossier vide, par exemple `Documents/fabrics`.
2. Copie dedans **tout le contenu** de ce pack, en gardant la structure :
   ```
   fabrics/
   ├── CLAUDE.md
   ├── .env.example
   ├── docs/
   │   ├── 01-PRODUIT.md
   │   ├── 02-ARCHITECTURE.md
   │   ├── 03-ROADMAP.md
   │   ├── 04-PROMPTS.md
   │   ├── 05-INSTALLATION.md
   │   └── PROGRESS.md
   └── supabase/
       └── schema.sql
   ```
   Attention : `.env.example` commence par un point ; sur Mac il peut être masqué dans le
   Finder (`Cmd+Maj+.` pour l'afficher).
3. Dans VS Code : **Fichier → Ouvrir le dossier…** → choisis `fabrics`.
4. Ouvre le terminal intégré : **Terminal → Nouveau terminal**. C'est là que tu taperas
   les commandes que Claude te donne.

## 4. Premier échange avec Claude

1. Ouvre le panneau Claude Code.
2. Copie-colle le prompt **P0** de `docs/04-PROMPTS.md`.
3. Lis son résumé et ses questions, réponds, puis donne-lui le feu vert pour M0.
4. Continue avec le prompt **P1** pour chaque jalon, dans l'ordre M0 → M13.

## Plus tard : comptes à créer (Claude te guidera)

| Jalon | Service | Pourquoi | Coût |
|---|---|---|---|
| M12 | GitHub | Stocker le code, déclencher les déploiements | gratuit |
| M12 | Cloudflare Pages | Mettre l'application en ligne | offre gratuite |
| M13 | Supabase | Comptes utilisateurs, projets et images dans le cloud | offre gratuite (avec limites) |

Ne colle jamais une clé secrète dans la conversation ni dans un fichier versionné : elle va
uniquement dans `.env.local` (et dans les réglages de Cloudflare). Seule la clé **anon** de
Supabase est utilisée par l'application.

## Outils Pascal (à partir de M17)

Depuis M17, le dépôt contient Pascal Editor (`packages/pascal/`). Il faut en plus :

| Outil | Version | Installation (terminal de VS Code, PowerShell) | Vérifier |
|---|---|---|---|
| Node.js | **≥ 26.12.1** (ou 24.22.1) : Pascal refuse les versions plus anciennes | `winget upgrade --id OpenJS.NodeJS.LTS` | `node -v` → `v26.13.1` |
| Bun | **1.4.4** (sert seulement aux tests de Pascal, `npm run test:pascal`, jusqu'au lot U3) | `powershell -c "irm bun.sh/install.ps1 \| iex"` | `bun --version` → `1.4.4` |
| Python | 3.11 ou plus (contrôle des fichiers IFC) | https://www.python.org/downloads/ | `python --version` |

Après une installation, **fermer puis rouvrir VS Code** pour que les nouvelles commandes soient
reconnues. Ensuite, à la racine du projet :

```bash
npm install              # tout : Fabrics et les paquets de Pascal (workspaces npm), puis les correctifs (patches/)
npm run check:all        # tout vérifier : build, lint, tests Fabrics, tests Pascal, lint Pascal, doublons
```

Depuis le 2026-12-05 (M24 bis, lot U2a), **une seule installation** suffit : `npm install` installe
aussi les paquets de Pascal (`packages/pascal/packages/*`, `packages/pascal/apps/editor`) et applique
les correctifs de `patches/` (`three`, `three-bvh-csg`, `iwer`) par `node scripts/apply-patches.mjs`.
Il n'y a plus de `npm run install:pascal` ni de `npm run build:pascal` : `npm run dev` lit directement le
code source de Pascal (une modification est prise en compte au rechargement, sans `--force`), et
`npm run build` compile ses paquets avec le reste.

Les versions des paquets de Pascal restent celles de `packages/pascal/bun.lock` : elles sont reportées
dans `package.json` (`overrides`) par `npm run lock:versions`. À relancer seulement après une
modification de `bun.lock`, des workspaces ou des dépendances ; `node scripts/lock-versions-from-bun.mjs
--report` liste les écarts entre l'installation et `bun.lock`.

Contrôle IFC avec IfcOpenShell (facultatif, environnement Python séparé) :

```bash
python -m venv tools/ifc/.venv
tools/ifc/.venv/Scripts/python.exe -m pip install -r tools/ifc/requirements.txt
tools/ifc/.venv/Scripts/python.exe -I tools/ifc/validate.py baseline/fabrics/example/export.ifc
npm run check:ifc-quantities   # M21 : compare le quantitatif avec l'IFC4 de Pascal relu par IfcOpenShell
npm run check:ifc              # M22 (gate G5) : schéma, IDS, quantités ↔ géométrie, niveaux, matériaux, Uniclass
```

`npm run check:ifc` écrit les IFC exportés par Fabrics et le rapport dans `tmp/ifc-g5/` (le contrôle IDS demande `ifctester`, installé par `requirements.txt` depuis M22 : relancer la commande `pip install` ci-dessus).
`npm run check:ifc-quantities` écrit les fichiers de comparaison et le rapport dans `tmp/ifc-exchange/`
(`report.md`). Il échoue si une quantité validée s'écarte de plus de 0,1 % de l'IFC.

## Mise en ligne de M18 : base de données et Cloudflare Pages

À partir de M18, un projet Plan est enregistré sous forme de scène Pascal. Le 2026-11-18, les
projets tests de la base ont été supprimés avant la mise en ligne ; il n'y a donc **pas de
conversion à lancer**. Le script `npm run migrate:plans` reste dans le dépôt, mais il ne doit pas
être lancé tant qu'il existe des projets à convertir.

Les tables de sauvegarde `projects_backup_m18` et `project_versions_backup_m18` restent dans
Supabase tant que M18 n'est pas validé. Ne les supprime qu'avec l'accord de l'utilisateur.

### Commande de build de Cloudflare Pages

Depuis M18, l'application importe Pascal. Depuis le lot U2a de M24 bis (2026-12-05), Bun n'est plus
nécessaire pour la mise en ligne : Cloudflare Pages installe tout avec npm (il lance lui-même
`npm clean-install` quand il trouve `package-lock.json`, ce qui applique aussi les correctifs), et
`npm run build` compile Pascal avec l'application. Dans Cloudflare → Workers & Pages → fabrics →
Settings → Builds, règle (le projet Pages est celui de `https://fabrics-8zd.pages.dev`) :

| Réglage | Valeur |
|---|---|
| Build command | `npm run build` |
| Build output directory | `dist` |
| Variable `NODE_VERSION` | `26.13.1` |

**À changer à la main dans Cloudflare** (personne ne l'a encore fait) : l'ancienne commande
(`npm install -g bun@1.4.4 && npm run install:pascal && npm run build:pascal && npm run build`)
échouerait, `install:pascal` et `build:pascal` n'existant plus. Si le journal de Cloudflare montre que
l'installation automatique n'a pas eu lieu, utiliser `npm ci && npm run build`. Cette commande n'a pas
encore été essayée sur Cloudflare : surveiller le premier déploiement (correctifs appliqués avec `git`,
compilation des paquets de Pascal par `tsc -b`) ; s'il échoue, le signaler et ne pas le relancer en boucle.

## Journal d'audit (M24) : script à lancer dans Supabase

Une seule fois, après `supabase/schema.sql` et `supabase/m23-pricing.sql` :

1. Ouvrir le projet sur https://supabase.com → menu **SQL Editor** → **New query**.
2. Dans VS Code, ouvrir `supabase/m24-audit.sql`, tout sélectionner (Ctrl+A), copier (Ctrl+C).
3. Coller dans l'éditeur de Supabase, puis cliquer **Run**. Le message doit être « Success. No rows returned ».
4. Vérifier dans Fabrics : ouvrir un plan dont vous êtes propriétaire, exporter un PDF, puis ouvrir l'onglet
   **Journal** de la barre latérale : la ligne « … a exporté le projet (pdf). » apparaît.

Le script peut être relancé sans risque. Avant d'être livré, il est vérifié par `npm run check:sql` (Postgres
dans Node, 64 contrôles).

## Problèmes fréquents

| Symptôme | Solution |
|---|---|
| `node` ou `npm` « n'est pas reconnu » | Redémarrer VS Code (ou l'ordinateur) après l'installation de Node.js |
| Sous Windows : « l'exécution de scripts est désactivée » dans PowerShell | Dans le terminal de VS Code, choisir **Git Bash** ou **Invite de commandes** comme terminal par défaut |
| Le port 5173 est déjà utilisé | Fermer l'autre terminal qui exécute `npm run dev`, ou accepter le port proposé par Vite |
| La page reste blanche | Ouvrir la console du navigateur (`F12`), copier l'erreur et utiliser le prompt **P4** |
