# 01 — Produit

## Vision

Fabrics permet de passer d'une idée à un visuel propre ou à un plan coté en quelques minutes,
sans compétence avancée en design ni en dessin technique.

**Proposition de valeur :** « Crée des visuels et des plans à l'échelle, mesure-les
instantanément, exporte-les en un clic. »

## Pour qui

| Profil | Besoin principal | Type de projet |
|---|---|---|
| Créateur de contenu, petite entreprise | Affiches, posts, flyers rapides | Visuel |
| Particulier qui rénove | Dessiner sa pièce, connaître surfaces et longueurs | Plan |
| Artisan, petit bureau d'études | Relever un existant, sortir les métrés | Plan |
| Étudiant, enseignant, association | Supports visuels simples | Visuel |

## Les deux types de projet

Les deux types partagent **le même éditeur** (même canevas, même sélection, mêmes calques,
même export). Seuls les outils disponibles et l'unité changent.

| | Visuel (`design`) | Plan (`plan`) |
|---|---|---|
| Unité | pixel | millimètre (Métrique architectural : mm, m², m³) |
| Formats de départ | Post carré 1080×1080, A4, Affiche A3, Bannière 1500×500 | Feuille libre avec échelle |
| Outils | Texte, rectangle, ellipse, ligne/flèche, image | Tous ceux du Visuel + mur, pièce, cote, calibrage d'image |
| Panneau spécifique | — | **Métrés** (surfaces, périmètres, longueurs) |
| Grille | optionnelle, en px | toujours disponible, en mm |

## Périmètre du MVP (jalons M0 à M13)

**Inclus**
- Page d'accueil : liste des projets, créer (Visuel ou Plan + format), renommer, dupliquer,
  supprimer.
- Éditeur : zoom, déplacement, sélection simple et multiple, déplacer / redimensionner /
  pivoter, supprimer, dupliquer, copier-coller, annuler / rétablir, calques (ordre, masquer,
  verrouiller), panneau de propriétés, magnétisme sur grille et guides d'alignement.
- Contenu : texte (police, taille, graisse, italique, couleur, alignement), rectangle, ellipse,
  ligne et flèche, import d'image depuis l'appareil.
- Mode Plan : murs avec épaisseur, pièces (polygones fermés) avec nom, cotes, calibrage
  d'une image de plan importée, panneau Métrés, export CSV des métrés.
- Export : PNG, JPG, PDF (format A4/A3, échelle choisie pour les plans).
- Phase « Bâtiment » (jalons M5 à M11, voir ci-dessous).
- Sauvegarde automatique (locale d'abord, puis cloud au jalon M13).
- Comptes utilisateurs (e-mail + mot de passe ; Google en option) et synchronisation cloud.
- Mise en ligne publique sur Cloudflare Pages (jalon M12), après la phase « Bâtiment ».
- Partage d'un projet par lien en lecture seule (jalon M13).

**Exclus du MVP** (périmètre d'origine ; plusieurs points ont été livrés depuis, indiqués entre parenthèses)
- Devis, prix, quotations : exclus du MVP ; **demandés le 2026-11-17** (D76), planifiés en M23
  (voir « Phase Fabrics + Pascal » ci-dessous).
- Collaboration temps réel (livrée en M14).
- Espaces de travail multi-membres, rôles, commentaires (commentaires ancrés livrés en M16).
- Modèles, identité de marque, historique de versions (historique livré en M15).
- Abonnements, paiements, statistiques d'administration.
- Traduction anglais / malgache (non livrée ; l'interface est en français seulement). Mode sombre :
  l'éditeur a un thème sombre fixe depuis M19 ; il n'y a pas de bascule clair / sombre.
- Assistant IA : exclu du MVP ; planifié en M25.

## Phase « Fabrics + Pascal » (jalons M17 à M25)

Décidée le 2026-11-17 (D75 à D80). Principe : **Fabrics + Pascal Editor + amélioration**. On
intègre tout ce qu'on peut du projet open source Pascal Editor (moteur 3D, modèle BIM, outils,
objets, IFC, MCP, composants) dans Fabrics, **y compris son interface et sa prise en main** (D80 :
accueil, éditeur, réglages, import, connexion). Fabrics garde ses fonctions, reconstruites dans ce
cadre : métrés Client / Exécution, comptes, partage, collaboration, historique, commentaires, projets
Visuel (éditeur à part). Les sections « Écrans » ci-dessous décrivent l'état jusqu'à M16. Jalons détaillés : `docs/03-ROADMAP.md`.

**Objectif** : créer ou modifier des plans 2D (niveaux, axes, murs, cloisons, portes, fenêtres,
dalles, toitures, pièces, annotations, cotes), les voir dans une maquette 3D paramétrique sans
ressaisie, produire des plans imprimables (niveaux, coupes, façades, détails, cartouches, feuilles,
nomenclatures, indices), un quantitatif mesuré et un **DQE chiffré** (bordereau de prix, règles de
mesurage, provenance, révisions, Excel et PDF), échanger en **IFC** avec contrôle de fidélité, puis
travailler avec un **assistant IA** qui utilise les mêmes opérations que l'interface.

**Périmètre initial** : architecture résidentielle et petit tertiaire, un à trois niveaux, murs
orthogonaux puis quelconques, murs composites simples, portes et fenêtres, dalles, toitures
simples, pièces. **Hors périmètre initial** : structure calculée, MEP complet, ferraillage,
phasage 4D industriel, détails de fabrication, conformité réglementaire de tous les pays.

**« Qualité Revit »**, sur ce périmètre, veut dire des livrables :
1. corrects géométriquement (mesures, ouvertures, coupes sans contradiction) ;
2. cohérents entre vues (une modification régénère vues et nomenclatures) ;
3. documentables (échelle, traits lisibles, cotes, repères, cartouches, tableaux) ;
4. auditables (chaque quantité et chaque prix explicables : formule, sources, méthode, version) ;
5. échangeables (IFC lu par au moins deux visionneuses indépendantes, Excel et PDF vérifiables) ;
6. reproductibles (même révision + mêmes prix = même résultat) ;
7. révisables (index des plans, comparaison des quantités entre révisions).

La parité complète avec Revit n'est pas l'objectif. Les plans et DQE destinés à une construction
réelle restent soumis à la vérification d'un professionnel qualifié.

## Phase « Bâtiment » (jalons M5 à M11)

Un projet Plan devient un **bâtiment** : on dessine chaque niveau, l'application en déduit
le reste.

| Jalon | Ce que l'utilisateur obtient |
|---|---|
| M5 Ouvertures | Portes et fenêtres posées dans les murs ; surface murale nette |
| M6 Niveaux | Rez-de-chaussée, étages ; niveau du dessous en transparence ; métrés par niveau |
| M7 Axes et mobilier | Axes repérés A, B / 1, 2 ; bibliothèque de mobilier dessinée pour Fabrics |
| M8 Vue 3D | Le bâtiment en volume à côté du plan, mis à jour en direct |
| M9 Outils de construction | Murs droits, pièces rectangulaires, pièces préfabriquées, plateformes, escaliers entre niveaux (avec trémie dans la dalle), cheminées |
| M10 Façades et coupes | Façades N/S/E/O et coupes générées ; planche qui les présente côte à côte ; PDF |
| M11 Import et export | DXF (import et export), glTF |

**Parcours D. Du plan au bâtiment**
Nouveau plan → dessiner les murs du rez-de-chaussée → poser porte et fenêtres → dupliquer le
niveau en « Étage 1 » et l'adapter → ouvrir la vue 3D → tracer une ligne de coupe → ouvrir la
planche → exporter en PDF.

## Écrans

**Accès (décision de l'utilisateur, 2026-11-12) :** l'application demande une connexion. Sans
compte, on arrive sur la page d'introduction. Restent publiques : l'introduction, la
connexion, le choix d'un nouveau mot de passe et les liens de partage en lecture seule
(`/s/…`). Sans Supabase configuré (mode local de développement), tout reste accessible.

### Introduction (`/bienvenue`)
Page publique : « De votre croquis au plan coté, sans calculatrice. » Un croquis au crayon et
le même plan propre dans Fabrics, séparés par un curseur à faire glisser, avec les métrés
calculés ; puis « Chaque trait est une mesure », « Le plan devient un bâtiment » (plan,
façade, coupe). Les boutons mènent à la connexion (« Créer mon compte » ouvre l'inscription).
Après connexion, on revient sur la page demandée au départ.

### Accueil (`/`)
```
┌───────────────────────────────────────────────────────────┐
│ Fabrics                                   [Se connecter]  │
├───────────────────────────────────────────────────────────┤
│ [+ Nouveau visuel]  [+ Nouveau plan]     🔍 Rechercher    │
│                                                           │
│ Projets récents                                           │
│ ┌───────┐ ┌───────┐ ┌───────┐                             │
│ │ miniat│ │ miniat│ │ miniat│   (vide : message +         │
│ │ Nom   │ │ Nom   │ │ Nom   │    boutons de création)     │
│ │ Plan ·│ │Visuel·│ │ Plan ·│                             │
│ │ il y a│ │ hier  │ │ 3 j   │   menu ⋯ : renommer,        │
│ └───────┘ └───────┘ └───────┘   dupliquer, supprimer      │
└───────────────────────────────────────────────────────────┘
```
« Nouveau visuel » ouvre un choix de format. « Nouveau plan » crée directement un plan vide
à l'échelle 1:50 avec grille de 10 cm.

### Éditeur (`/p/:projectId`)
```
┌────────────────────────────────────────────────────────────────┐
│ ← Nom du projet (éditable)   Enregistré ✓   ↶ ↷   [Exporter]   │
├────┬────────────────────────────────────────────┬──────────────┤
│ ⬚  │                                            │ Propriétés   │
│ T  │                                            │ X  Y  L  H  ⟳│
│ ▭  │              CANEVAS                       │ Remplissage  │
│ ◯  │       (zoom molette, déplacer :            │ Contour      │
│ ╱  │        espace + glisser)                   │ Opacité      │
│ 🖼 │                                            ├──────────────┤
│────│                                            │ Calques      │
│ ▤  │  (plan uniquement :                        │ ☰ Pièce 1 👁🔒│
│ ⬡  │   mur, pièce, cote, calibrer)              │ ☰ Mur 3   👁🔒│
│ ↔  │                                            ├──────────────┤
│ ⌖  │            Zoom 100 % · Impression 1:50    │ Métrés (plan)│
└────┴────────────────────────────────────────────┴──────────────┘
```

## Parcours utilisateurs clés

**A. Créer un post Instagram**
Accueil → Nouveau visuel → Post carré → ajouter un texte, une image importée, un rectangle
de fond → modifier les couleurs → Exporter → PNG.

**B. Dessiner sa cuisine et connaître sa surface**
Accueil → Nouveau plan → outil Mur : cliquer les angles (Maj = angle droit), double-clic pour
finir → outil Pièce : tracer le polygone (les points s'aimantent aux angles des murs) →
nommer « Cuisine » →
le panneau Métrés affiche 12,40 m² et 14,20 m de périmètre → Exporter PDF A4 à 1:50.

**C. Repartir d'un plan existant (photo ou scan)**
Nouveau plan → importer l'image → outil Calibrer : cliquer deux points dont on connaît la
distance, saisir « 3,50 m » → l'image est mise à l'échelle → tracer murs et pièces par-dessus
→ masquer l'image → exporter les métrés en CSV.

## Indicateurs de réussite du MVP

- Un nouvel utilisateur réalise le parcours A en moins de 5 minutes sans aide.
- Un nouvel utilisateur réalise le parcours B et obtient une surface juste à ±1 % près
  par rapport au contour qu'il a tracé (surface au tracé, voir `docs/02-ARCHITECTURE.md`).
- Aucun travail perdu après rechargement de la page.
- Export PDF d'un plan : une cote de 1,00 m mesure 2,0 cm à la règle sur papier à 1:50.
