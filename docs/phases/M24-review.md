# M24 · Dossier de revue unique des gates G3, G4 et G7

Un seul dossier (D24-6) pour trois revues encore ouvertes :
- **G3** (plans, M20) : un architecte ou un dessinateur BIM ;
- **G4** (métrés, M21) et le **DQE** (M23) : un métreur indépendant ;
- **G7** (contrôles, M24) : l'un ou l'autre, sur la partie C de la grille.

Les gates restent **ouverts** tant que cette revue n'est pas faite. Cela ne bloque pas M25.

## 1. Préparer le dossier

1. Dans le terminal de VS Code : `npm run review:dossier`. La commande écrit, dans `tmp/review-M24/HOUSE-01/`
   et `tmp/review-M24/IMM-01/` :
   - `01-plan-….pdf`, `02-plan-…` : une planche par niveau, vectorielle, à l'échelle écrite dans le nom
     (1:50 si le niveau tient sur A3, A2 ou A1, sinon 1:100), cotation Exécution, tableau des surfaces ;
   - `metres-client.pdf`, `metres-execution.pdf` : les métrés tels que la fenêtre Exporter les produit ;
   - `metres-execution.xlsx` : le même tableau, dans un classeur ;
   - `HOUSE-01.ifc`, `IMM-01.ifc` : à ouvrir dans une visionneuse IFC gratuite (BIMcollab Zoom, ou une
     visionneuse en ligne).
   - `tmp/review-M24/essai-5000-elements.fabrics` : un grand plan généré (5 000 éléments), à restaurer
     depuis l'accueil (« Restaurer une sauvegarde ») pour l'essai de fluidité et de la barre de progression.
2. **DQE** (prix jamais inventés) : dans l'application, ouvrir l'exemple concerné, onglet **DQE**, avec
   **votre** bibliothèque de prix. Pour avoir les plans du dossier dans l'application, importer l'IFC du
   dossier (Accueil → Importer un IFC). Exporter le DQE en PDF et en XLSX, et le joindre au dossier.
3. Imprimer les planches **à 100 %** (« Taille réelle », jamais « Ajuster à la page »).
4. Valeurs calculées à la main pour comparer : `fixtures/HOUSE-01/spec.json` et
   `fixtures/IMM-01/spec.json` (champ `expected`).

## 2. Grille à cocher

Pour chaque ligne, cocher **Oui** ou **Non** et noter la remarque. Tout « Non » sur une ligne marquée
**(bloquant)** empêche de valider le gate de la ligne.

### A. Plans (G3), sur les planches imprimées

| # | Contrôle | Oui | Non | Remarque |
|---|---|---|---|---|
| A1 | **(bloquant)** Une cote mesurée à la règle correspond à l'échelle du cartouche (4500 mm = 90 mm à 1:50, 45 mm à 1:100) | | | |
| A2 | **(bloquant)** Murs coupés lisibles, portes et fenêtres dessinées comme d'usage | | | |
| A3 | Chaînes de cotes fermées : la somme d'une chaîne égale la cote d'ensemble | | | |
| A4 | **(bloquant)** Aucun texte n'en recouvre un autre ni ne rend une cote illisible | | | |
| A5 | Tableau des surfaces : noms et surfaces justes (comparer au `spec.json`) | | | |
| A6 | Unités : longueurs en cm (`280 cm`, `280,5 cm`), surfaces en m², aucun mm ni m affiché (D83, 2026-12-05) | | | |
| A7 | IMM-01 : les quatre niveaux identiques (mêmes cotes, mêmes surfaces) | | | |

La liste détaillée de M20 (`docs/phases/M20-review-checklist.md`) reste valable pour un projet réel
(toiture, façades, coupes, colonne de droite).

### B. Métrés et DQE (G4, G6), sur `metres-execution.pdf`, le classeur et le DQE

| # | Contrôle | Oui | Non | Remarque |
|---|---|---|---|---|
| B1 | **(bloquant)** HOUSE-01 : surfaces des pièces, murs brut / ouvertures / net et volumes égaux au calcul à la main | | | |
| B2 | **(bloquant)** IMM-01, par niveau : pièces 54,72 m², murs 129,60 m² brut, 10,78 m² d'ouvertures, 118,82 m² net | | | |
| B3 | **(bloquant)** IMM-01, total : dalles 448,32 m² et 89,664 m³ (dalles découpées par les murs du dessous) | | | |
| B4 | Chaque quantité dit d'où elle vient (élément, règle, déduction) et les déductions sont justes | | | |
| B5 | Version Client : lisible par un client, sans détail technique superflu | | | |
| B6 | Classeur XLSX : mêmes nombres que le PDF ; aucune cellule ne lance de formule | | | |
| B7 | **(bloquant)** DQE : chaque poste a sa quantité dans l'unité du poste, son prix de **votre** bibliothèque et sa source ; total HT juste à l'Ariary près | | | |
| B8 | DQE : un poste sans prix est signalé et empêche un devis définitif | | | |

### C. Contrôles qualité (G7), dans l'application

| # | Contrôle | Oui | Non | Remarque |
|---|---|---|---|---|
| C1 | **(bloquant)** Plan EDGE-01 : chaque cas apparaît dans l'onglet **Contrôles**, dans le bon groupe, avec « Voir sur le plan » | | | |
| C2 | Un fichier IFC trop gros, tronqué ou déguisé (image renommée) est refusé avant lecture, avec une phrase claire | | | |
| C3 | Une sauvegarde `.fabrics` restaurée redonne les mêmes métrés et le même DQE (copie datée, original intact) | | | |
| C4 | IFC du dossier : niveaux, murs, dalles, portes et fenêtres présents et à leur place dans la visionneuse | | | |

## 3. Limites connues (à lire avant la revue)

- Disciplines non prises en charge : structure, fondations, réseaux. Ils ne sont que dessinés, et leurs
  données viennent de l'ingénieur.
- Les planches du dossier sont des plans de niveau. Pour les façades, les coupes et la toiture, la
  revue de M20 se fait sur un projet réel, avec la liste de M20.
- L'IFC ne contient pas de toitures, d'escaliers ni de mobilier quand il est produit hors du
  navigateur (M22) : leur forme vient de la vue 3D.
- Grands bâtiments : le PDF des métrés au-delà de 5 000 éléments dépasse de 11 % son seuil de temps
  (voir `docs/phases/M24-report.md`).
- Les codes Uniclass des postes n'ont pas encore été relus par un praticien BIM (idées).

## 4. Avis

- [ ] Plans acceptables pour un **dossier d'esquisse ou d'APS** (G3)
- [ ] Métrés et DQE exploitables pour **chiffrer un projet** après les corrections notées (G4, G6)
- [ ] Contrôles qualité utiles et justes (G7)
- Nom, qualité, date :

Rappel (CLAUDE.md) : tout document destiné à une construction réelle exige la revue d'un architecte ou d'un
ingénieur.
