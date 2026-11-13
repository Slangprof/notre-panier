# Parcours d’épicerie — novembre 2026

Les étapes 3 à 12 du plan sont reliées au stockage partagé existant.

3. Calcul des emballages entiers, surplus et coût réellement payé; mode distinct pour la vente au poids.
4. Préférences : budget, nombre de magasins, économie minimale par déplacement, coût des arrêts et substitutions explicitement acceptées.
5. Scénarios Maxi avec égalisations potentielles distinctes et lien vers les preuves; acceptation en caisse non garantie.
6. Comparaison du panier par combinaisons de magasins favoris (maximum huit enseignes), prix manquants visibles et aucun gagnant annoncé pour un panier incomplet.
7. Application d’une répartition à la liste et impression; invalidation si les données de calcul changent.
8. Inventaire par emplacement, quantité, unité, priorité et date facultative choisie par l’utilisateur.
9. Déduction du stock des besoins; confirmation des quantités rapportées; consommation après confirmation du repas; prévention des doubles opérations et annulation.
10. Recherche d’aubaines avant de choisir les repas, sans modifier la liste.
11. Suggestions selon les stocks, priorités, offres vérifiées et ingrédients périssables partagés; proposition pour les jours vides conservant les repas choisis.
12. Navigation continue : stock, aubaines, repas, liste, options.

## Utilisation

Renseigner les magasins favoris et l’inventaire. Chercher puis vérifier les offres. Choisir les repas, préparer la liste et ouvrir Mes options. Préciser les besoins dont l’unité n’est pas comparable au format vendu. Choisir une répartition, cocher les achats et confirmer les quantités réellement rapportées avec Ranger les achats. Après un repas, utiliser Repas cuisiné.

## Limites explicites

Les comparaisons portent uniquement sur les offres enregistrées, vérifiées et valides. Une recherche Flipp ne garantit pas une couverture exhaustive. Les conversions masse/volume ou les équivalences de produits ne sont pas devinées. Les ingrédients doivent avoir un nom correspondant et des unités compatibles. Les prix excluent taxes, consignes et valeur des points. Les suggestions sont heuristiques, sans garantie de menu optimal; l’inventaire de la semaine est consolidé lors de la préparation de la liste. Les prix au poids restent estimés. Une égalisation Maxi reste conditionnelle à l’acceptation du magasin.

## Vérification

`node --test tests/*.test.mjs` couvre les prix, les alternatives, le calcul des emballages, les scénarios, les besoins nets, la liste et l’impression, les reçus et la consommation du stock. Vérification manuelle de l’ajout au stock, des préférences, du choix d’un repas et de la génération de la liste dans la prévisualisation.

## Refonte du 13 novembre 2026

L’accueil présente les sept journées avec deux créneaux indépendants, dîner et souper. Les soupers existants restent dans `menu`/`portions`; les dîners utilisent `lunchMenu`/`lunchPortions`. L’historique conserve les deux créneaux et initialise des dîners vides pour les anciennes semaines. Les fiches de recette et les suggestions ciblent un repas précis. Les ingrédients des 14 repas sont pris en compte, sauf ceux déjà cuisinés. Les identifiants des soupers cuisinés restent compatibles; les dîners ajoutent le suffixe `:lunch`.

Navigation principale : Ma semaine, Mon épicerie, Recettes, À la maison, Réglages. Mon épicerie guide six étapes : stock, aubaines, repas, liste, magasins, courses. Les préférences et favoris sont centralisés dans les réglages. La liste préparatoire sépare le besoin net de l’attribution des magasins; la vue courses regroupe les achats par succursale. Les prix et les égalisations conservent leurs règles de vérification.

Validation : tests automatiques du moteur, des achats, des quantités, des deux créneaux et de l’historique; choix de dîner/souper, rechargement, liste générée, archives, réglages et étapes vérifiés dans le navigateur. Mise en page vérifiée à 834 px et 390 px. La synchronisation entre deux comptes réels n’a pas été rejouée; les nouveaux champs utilisent la couche de sauvegarde et de partage du foyer existante.
