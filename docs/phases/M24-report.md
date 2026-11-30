# M24 — Rapport de fin de jalon (gate G7)

Rédigé le 2026-11-30, à la fin de 24.6. Sous-lots 24.1 à 24.6 faits du 2026-11-28 au 2026-11-30, d'une
traite (essai de l'utilisateur à la fin du jalon). Décisions : `M24-decisions.md` (D24-0 à D24-9).
Plan : `M24-plan.md`. Dossier de revue : `M24-review.md`.

**Gate G7 : ouvert.** Il reste trois choses à faire :
- l'essai de l'utilisateur dans le navigateur ;
- sa décision sur les deux seuils de temps manqués (ci-dessous) ;
- la revue humaine du dossier (D24-6), qui sert aussi aux gates G3 et G4.

Cela ne bloque pas M25.

## Critères du gate G7

| Critère | Preuve automatique | Reste à faire |
|---|---|---|
| Seuils D24-1 atteints sur le PC, ou chaque écart montré et accepté | `npm run check:perf` (tableau ci-dessous) : tous atteints sauf le PDF des métrés au-delà de 5 000 éléments (+11 %) et l'IFC à 10 000 éléments (+3 %) | **Décision de l'utilisateur** sur ces deux écarts ; « une modification apparaît à l'écran » (100 ms) et machine lente (D24-2) à essayer dans le navigateur |
| EDGE-01 : chaque cas dans « Contrôles », dans le bon groupe | `measurements/controls.test.ts` : fenêtre hors du mur (à corriger), ouvertures qui se chevauchent, mur de hauteur nulle, mur sans matériau (à vérifier), identifiant en double (à corriger, et message à l'ouverture : `useProjectLoader`) ; unités mélangées : règle de saisie (`fixtures.test.ts` : « 3,5 m », « 3500 », « 350 cm » → 3500 mm) | Essai : ouvrir EDGE-01, onglet Contrôles ; placement IFC imbriqué : bilan d'import (M22) |
| Tout fichier piégé refusé avant lecture, avec une phrase claire ; rien d'exécuté ; aucun projet modifié | `imports/fileSafety.test.ts` (12 cas : image renommée en `.ifc`, IFC tronqué, IFC de 180 Mo, XML et ZIP déguisés, DXF de 25 000 traits, classeur « bombe de décompression », `.xlsm`) ; `backup.test.ts` (sauvegardes abîmées, étrangères, modifiées, de version future) | Essai : importer un fichier trop gros ou abîmé |
| Un export interrompu ne télécharge rien ; une sauvegarde restaurée redonne les mêmes métrés et le même DQE | `backupActions.test.ts` (export atomique) ; `backup.test.ts` (mêmes métrés, même DQE au dixième d'Ariary) | Essai : sauvegarder, restaurer, comparer les totaux |
| Revue humaine documentée | Dossier prêt : `npm run review:dossier` et `M24-review.md` (HOUSE-01 et IMM-01) | **Revue** par un architecte ou dessinateur BIM et un métreur |

## Performance (D24-1), mesurée le 2026-11-30

Les mesures portent sur des plans générés (24.4). Chaque valeur est la médiane de 3 essais, dans Node,
pour la partie calcul de chaque action.

| Éléments | Ouvrir | Métrés et DQE | Contrôles (différés) | XLSX | PDF | IFC |
|---|---|---|---|---|---|---|
| 1 000 | 196 / 1 000 | 111 / 200 | 157 | 345 / 1 000 | 2 373 / 3 000 | 790 / 5 000 |
| 5 000 | 1 464 / 3 000 | 386 / 500 | 695 | 1 804 / 3 000 | **11 059 / 10 000** | 10 231 / 15 000 |
| 10 000 | 3 289 / 6 000 | 668 / 1 000 | 1 233 | 4 181 / 6 000 | **22 506 / 20 000** | **30 979 / 30 000** |

Chaque case donne le temps mesuré puis le seuil, en ms.

Avant les optimisations, pour 1 000 éléments :

| Action | Avant | Après |
|---|---|---|
| Métrés et DQE | 1 129 ms | 111 ms |
| PDF des métrés | 13,9 s | 2,4 s |
| Contrôles | environ 10 fois plus lents | 157 ms |

Le détail des corrections est dans `docs/PROGRESS.md` (24.5). Aucun résultat n'a changé : toutes les
références figées sont restées identiques.

**Décision de l'utilisateur (2026-11-30)** : option (b) pour le PDF, réalisée. Un PDF des métrés par
niveau, dans un `.zip`, est proposé d'office au-delà de 5 000 éléments. Chaque niveau sort en 5 à 6 s,
pour un seuil de 10 s. L'IFC a été remesuré PC branché : 35,7 s, mais la mesure n'est pas concluante,
car la machine était ralentie de 15 à 35 % par le service `hotkeyserviceuwp`. Il faut la refaire après
un redémarrage.

**Écarts relevés avant la décision** :
- **PDF des métrés au-delà de 5 000 éléments : environ 11 % au-dessus du seuil.** Le document fait
  environ 2 000 pages à 10 000 éléments. Le temps restant est dans jsPDF (écriture du texte et
  compression). L'export ne fige plus l'écran et montre sa progression.
  - (a) Accepter l'écart pour ces tailles.
  - (b) Proposer un PDF Exécution par niveau pour les grands bâtiments.
- **IFC à 10 000 éléments : 31,0 s pour un seuil de 30 s (+3 %).** L'écart est dans le bruit de mesure
  et vient de l'exportateur de Pascal. Proposition : le remesurer PC branché.

**Conditions de mesure.** Le PC était sur batterie, en mode « Utilisation normale », et le service
`hotkeyserviceuwp` occupait un cœur à 99 %. Les mêmes mesures ont varié d'un facteur 1 à 4 au fil de
la journée. Le tableau ci-dessus vient d'un essai où la machine allait à sa vitesse habituelle. Il faut
relancer `npm run check:perf` PC branché.

**`check:all`.** Il ne vérifie pas de seuil en millisecondes. Il vérifie la croissance : un plan de
1 000 éléments ne doit pas coûter plus de 3,5 fois un plan de 500 éléments.

## Ce que M24 a livré

- **24.1 Onglet « Contrôles »** (`measurements/controls.ts`). Tous les points sont réunis au même
  endroit, en trois groupes : à corriger, à vérifier, pour information. Chaque point a « Voir sur le
  plan » et, quand c'est sûr, « Corriger ». Les identifiants en double et les points du DQE y figurent
  aussi. La pastille du plan ouvre l'onglet.
- **24.2 Imports et exports sûrs** (`imports/fileGuard.ts`).
  - L'IFC est limité à 100 Mo, avec un avertissement au-delà de 30 Mo.
  - Le début et la fin du fichier sont vérifiés avant lecture.
  - L'import peut être annulé.
  - Les doublons d'identifiants sont refusés à l'ouverture.
  - Les `.xlsm` sont refusés.
  - L'inventaire complet est plus bas.
- **24.3 Ne rien perdre.**
  - Sauvegarde et restauration `.fabrics`. La restauration crée toujours une copie, et les prix n'y
    sont que pour un admin.
  - Un enregistrement refusé est gardé sur l'appareil, avec « Réessayer » et « Télécharger une
    copie ».
  - Le bandeau de reprise n'apparaît que si la copie gardée est plus récente.
  - La bibliothèque de prix peut être exportée, puis réimportée sans perte.
  - Un journal d'audit est gardé 1 an (`supabase/m24-audit.sql`).
- **24.4 Plans d'essai et anti-régression.**
  - Petit immeuble IMM-01, calculé à la main.
  - Générateur de plans reproductible.
  - Tests par propriétés.
  - Épreuves sur toute la chaîne.
  - Référence figée du PDF des métrés.
  - Comparaison visuelle de la 3D (`npm run check:visual`).
- **24.5 Performance.** Voir plus haut. S'y ajoutent :
  - la barre de progression des exports, affichée après 1 s ;
  - le calcul différé des métrés et du DQE ;
  - l'étape de croissance dans `check:all`.
- **24.6 Revue.**
  - `npm run review:dossier` produit les planches, les métrés et l'IFC de HOUSE-01 et IMM-01.
  - La grille `M24-review.md` sert aux gates G3, G4 et G7.
  - Ce rapport.

## Inventaire des entrées et sorties (24.2, D24-7, D24-9)

| Fichier | Sens | Limite et contrôle avant lecture | Rien d'exécuté / échappement | Preuve |
|---|---|---|---|---|
| Image (PNG, JPEG, WebP, GIF) | entrée | 20 Mo ; type reconnu ; jamais SVG | image seulement | `documents/images.test.ts` |
| Fond DXF | entrée | 50 Mo, 20 000 traits | texte lu, rien d'exécuté | `fileSafety.test.ts` |
| Classeur de prix XLSX / CSV | entrée | 30 Mo ; 80 Mo décompressé ; 2 millions de cellules ; `.xlsm` refusé | formules non calculées, liens externes ignorés | `fileSafety.test.ts`, `readPriceFile.test.ts` |
| IFC | entrée | 100 Mo (avertissement au-delà de 30 Mo) ; en-tête `ISO-10303-21;` et fin `END-ISO-10303-21;` | lu par le convertisseur, rien d'exécuté | `fileSafety.test.ts`, `epreuves.test.ts` |
| Sauvegarde `.fabrics` | entrée | 100 Mo ; 400 Mo une fois décompressée ; manifeste, version, empreintes SHA-256, identifiants en double | toujours restaurée en copie | `backup.test.ts` |
| CSV des métrés | sortie | fichier complet ou rien | texte commençant par `=`, `+`, `-`, `@` écrit comme du texte | `fileSafety.test.ts` |
| XLSX des métrés, du DQE, de la bibliothèque | sortie | fichier complet ou rien | valeurs, aucune formule | `metresXlsx`, `libraryExport.test.ts` |
| PDF (plans, métrés, DQE) | sortie | fichier complet ou rien ; progression | — | `metresPdf.test.ts` |
| SVG, DXF, IFC exportés | sortie | fichier complet ou rien | noms échappés (`<script>`, retours à la ligne, apostrophes `''`) | `fileSafety.test.ts` |
| Sauvegarde `.fabrics` | sortie | fichier complet ou rien (`backupActions.test.ts`) | prix seulement pour un admin | `backup.test.ts` |

## Limites connues

- **Conversion IFC.** Elle tourne dans la page, pas dans un Web Worker. « Annuler » écarte le résultat
  mais ne coupe pas le calcul en cours.
- **Restauration d'une sauvegarde.** Les versions figées du devis ne sont pas recréées dans l'espace.
  Elles restent dans le fichier.
- **Objets 3D importés hors des images du projet.** Une sauvegarde ne les garde pas : ils viennent du
  catalogue de Pascal.
- **Comparaison visuelle 3D.** Elle est hors de `check:all`, car le rendu dépend de la machine. Dans
  Chromium sans écran, les meubles apparaissent en contours rouges.
- **Ouverture d'un projet.** Le temps croît un peu plus vite que la taille (×2,5 quand le plan double).
  La cause est le graphe des pièces de Pascal, déjà indexé. Les seuils sont tenus.
- **Pastille de la maison d'exemple.** Elle affiche « 8 points à vérifier », surtout des murs sans
  matériau : la pastille compte maintenant aussi le groupe « à vérifier ».
- **Disciplines non prises en charge** (structure, fondations, réseaux). Tout document destiné à une
  construction réelle exige la revue d'un architecte ou d'un ingénieur.
