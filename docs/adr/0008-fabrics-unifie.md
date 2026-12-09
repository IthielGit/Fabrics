# ADR 0008 — Fabrics unifié : plus de distinction Fabrics / Pascal

- Statut : **accepté** (choix de l'utilisateur, 2026-12-05, décisions D83 à D87)
- Jalon : M24 bis (avant M25) ; lots U0 à U10 faits le 2026-12-09 (essai de l'utilisateur à faire)
- Remplace l'ADR 0002. Complète l'ADR 0003 (un seul système de textes : Lingui ; un seul jeu d'outils).
  Clôt l'ADR 0004 (la transition vers l'éditeur unique s'achève en M24 bis).

## Contexte

Depuis M17, le dépôt contient deux logiciels reliés par des ponts : l'application Fabrics (`src/`) et
une copie de Pascal Editor (`packages/pascal/`, installée et testée à part avec Bun, Biome, `bun test`).
Une même règle vit souvent à deux endroits. Quand on n'en change qu'un, l'écran et l'export divergent.
Exemple du 2026-12-05 : des cotes « 8.02m » apparaissent sur un plan affiché en cm, parce qu'un bout de
code de Pascal n'avait pas été converti.

Trois audits du 2026-12-05 relèvent une trentaine de doublons actifs, dont quatre visibles par
l'utilisateur : deux exports PDF, deux calculs d'angles de murs, deux chaînes de cotes et deux calculs
d'altitude des niveaux. Ils relèvent aussi plus de 40 contradictions entre les règles, la documentation
et le code. L'inventaire complet, avec un propriétaire par capacité, est dans `docs/03-ROADMAP.md`
(jalon M24 bis).

## Décision

1. **Un seul Fabrics (D84).** Tout le code de `packages/pascal/` devient du code Fabrics. Les mises à
   jour de Pascal Editor ne sont plus reprises automatiquement. Seule la notice MIT reste, dans
   `THIRD_PARTY_NOTICES.md`.
2. **Modules Fabrics (D85).** Les paquets deviennent `packages/core`, `editor`, `nodes`, `viewer`, `ifc`,
   `mcp` et `cli`, nommés `@fabrics/*`. `src/` reste l'application. Il n'y a plus de `packages/pascal/`,
   de `src/pascal/` ni de `@pascal-app/*`.
3. **Un seul jeu d'outils (D86)** : une installation npm, un build Vite qui lit directement les sources
   TypeScript des modules, Vitest pour tous les tests, oxlint pour tout le lint. Bun, `bun test`, Biome
   et `build:pascal` disparaissent. Il n'y a plus besoin de `npm run dev -- --force`.
4. **Un seul système de textes (D86)** : Lingui, avec un seul catalogue français. `src/i18n/fr.ts`,
   `pascalTexts.ts` et le script qui le génère disparaissent.
5. **Un seul modèle.** La scène est l'unique source de vérité des plans (D79 maintenu).
   On n'écrit que dans la scène. **Révisé le 2026-12-07 (D88, choix de l'utilisateur)** : la conversion de la
   scène au format des métrés reste, à sens unique, à un seul endroit et protégée par une garde ; le chemin
   retour (ancien format → scène) disparaît. `FabricsDocument` reste aussi le format des Visuels.
6. **Un propriétaire par capacité.** Chaque ligne de `docs/capabilities.md` a exactement un module
   propriétaire, sans « à décider ».
7. **Affichage en cm (D83)**, par une seule fonction de mise en forme et de saisie. Le stockage ne
   change pas : mm côté Fabrics tant qu'il existe, mètres dans la scène.

## Gardes (dans `npm run check:all`)

Les doublons ne doivent pas revenir. Huit gardes automatiques le vérifient :

1. la mise en forme des longueurs ;
2. un test d'affichage réel, sans m ni mm à l'écran ni dans les exports ;
3. le nommage, sans « pascal » ;
4. les imports interdits ;
5. les doublons de code dans tout le dépôt ;
6. le registre des capacités ;
7. les valeurs par défaut définies une seule fois ;
8. le baseline des métrés et du DQE.

Une garde qui échoue sur l'existant démarre en mode « signalement », avec la liste des écarts connus.
Elle passe en mode bloquant au plus tard dans le lot qui supprime ces écarts.

## Conséquences

- Le travail se fait par lots (P1, U0 à U10 dans `docs/03-ROADMAP.md`), chacun vérifié par
  `npm run check:all` et poussé sur `pascal`.
- **Les règles propres à Pascal ne s'appliquent plus** : `AGENTS.md`, `DECISIONS.md`, `CONTRIBUTING.md`,
  les procédures de PR, de dépendances et de publication de Pascal, et les règles E-001…. Jusqu'au
  déménagement (U2), le code de `packages/pascal/` garde le format de Biome pour ne pas casser
  `lint:pascal`. Les modifications y sont encore notées dans `FABRICS_CHANGES.md`, qui disparaît en U2.
- **Risque connu (ADR 0002)** : une installation npm de Pascal changeait 163 versions de paquets et
  faisait échouer 3 tests de géométrie du viewer. En U2, les versions de `bun.lock` sont reportées dans
  `package.json`, puis les écarts sont mesurés avant de supprimer Bun.
- Les projets enregistrés dans Supabase passent par des migrations au chargement (numéro de version),
  jamais par une réécriture en masse sans l'accord de l'utilisateur.

## Mise en œuvre (U10, 2026-12-09)

- Plus aucun « pascal » dans le code, les tests, les extensions ni les textes : garde 3 bloquante. Restent des
  valeurs déjà enregistrées dans des projets ou des fichiers, qu'on ne renomme jamais (format `pascal-scene`
  dans Supabase, préfixe des GlobalId IFC, `metadata.pascalNodeId`, graines de l'environnement, `pascal-map`,
  `pascal-road-network`, groupes IFC hérités `Pascal` / `PascalCollection` encore lus à l'import), les notices
  de droit d'auteur, les liens de crédit et le paquet npm externe `@pascal-app/lingo`. Liste justifiée :
  `NAMING_FROZEN` dans `scripts/check-unified.mjs`.
- Le module `cli` (client des services hébergés du projet d'origine, utilisé par aucun module) est retiré.
- Les fichiers de l'éditeur (objets 3D, matières, sons, icônes) sont servis par le site lui-même.

