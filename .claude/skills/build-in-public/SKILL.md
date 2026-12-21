---
name: build-in-public
description: À utiliser quand il faut écrire ou planifier des posts de build in public (X, LinkedIn, Substack Notes, Reddit, Hacker News, Product Hunt) sur un projet en cours, choisir quoi partager cette semaine, adapter une même actualité à plusieurs plateformes, ou quand l'utilisateur dit « build in public », « post de la semaine », « thread », « note Substack », « update ».
---

# Build in public, par plateforme

## Principe

Un post de build in public raconte un fait vrai du projet (un chiffre, une décision, un échec, une démo) dans la forme native d'une plateforme. Le même fait donne des posts différents selon la plateforme, jamais le même texte recopié ou traduit.

**L'agent rédige. L'utilisateur publie.** Ne publie jamais, ne programme jamais, ne commente jamais à sa place.

## Avant d'écrire : les fichiers du repo

Tout vit dans `marketing/` à la racine du repo. Crée ce qui manque.

| Fichier | Contenu | Si absent |
|---|---|---|
| `marketing/voix.md` | Langue par plateforme, audience (abonnés, cible), ton, mots interdits, objectifs (vendre / se montrer aux recruteurs) | Pose les questions en une fois, puis écris le fichier |
| `marketing/journal.md` | Faits datés : date · fait · chiffre · source (commit, dashboard, utilisateur) | Construis-le depuis `git log --since="7 days ago"` et demande les chiffres manquants |
| `marketing/posts/AAAA-MM-JJ-plateforme.md` | Un fichier par brouillon | — |

Langues par défaut si `voix.md` ne dit rien : anglais pour X, Reddit, Hacker News, Product Hunt (produit vendu à l'international) ; français pour LinkedIn et Substack. Une seule langue par post. On choisit la langue de l'acheteur visé, pas celle des abonnés actuels : si l'audience X existante est surtout francophone et le produit international, signale ce compromis une fois et note le choix de l'utilisateur dans `voix.md`.

**Si l'utilisateur veut les posts tout de suite :** ne bloque pas sur les questions. Applique ces valeurs par défaut, mets `[À COMPLÉTER : …]` à la place de chaque fait manquant, et liste les questions à la fin.

**Part recrutement :** un post LinkedIn sur trois au moins raconte une décision technique avec assez de détail pour qu'un lead dev juge ton niveau. C'est le seul « contenu recruteur » : pas d'appel explicite.

## Règles qui ne se négocient pas

1. **Aucun fait inventé.** Chiffre, anecdote, durée (« il y a 6 semaines »), nombre d'entretiens, témoignage : seulement s'ils sont dans `journal.md`, dans git ou donnés par l'utilisateur. Sinon : `[À COMPLÉTER : nombre d'inscrits cette semaine]` et tu le signales.
2. **Pas de lien dans le corps** sur X et LinkedIn. Sur X, le lien va dans une réponse au post. Sur LinkedIn, pas de lien par défaut (voir `plateformes/linkedin.md`).
3. **Une idée par post.** Une plateforme = une forme. Lis le fichier de la plateforme avant d'écrire pour elle.
4. **Pas de style IA.** Interdits : 🚀🙏👇🔥, listes en flèches « → », « Voici ce que j'ai appris : », « game changer », « plongeons », triple adjectifs, question finale creuse (« Et vous ? »). Phrases courtes, mots simples, la voix de `voix.md`.
5. **Vente et recrutement séparés.** Un post ne finit jamais par « si vous recrutez… ». La crédibilité technique se montre par le contenu ; le profil fait l'appel.
6. **Règles datées.** Les règles de plateforme ont été vérifiées le 2026-12-21. Au-delà de six mois, revérifie par une recherche web avant de t'y fier et mets à jour le fichier.

## La boucle hebdomadaire

1. Lire `journal.md` + `git log` de la semaine → lister 3 à 5 faits publiables.
2. Choisir pour chaque fait la plateforme qui lui va (tableau ci-dessous).
3. Écrire les brouillons dans `marketing/posts/`, chacun avec : plateforme, langue, objectif, heure conseillée, texte, contenu de la réponse ou du premier commentaire, visuel à produire.
4. Rendre la liste à l'utilisateur avec les `[À COMPLÉTER]` à remplir.

| Type de fait | Meilleure plateforme | Fichier |
|---|---|---|
| Petite victoire, bug, chiffre du jour, démo de 20 s | X | `plateformes/x.md` |
| Décision technique ou business argumentée, bilan avec chiffres | LinkedIn | `plateformes/linkedin.md` |
| Réflexion courte, coulisses, extrait d'article | Substack Notes | `plateformes/substack.md` |
| Retour d'expérience long, chiffres du mois | Article Substack | `plateformes/substack.md` |
| Problème résolu utile à une communauté | Reddit | `plateformes/reddit.md` |
| Écrit technique profond, projet testable | Hacker News | `plateformes/hacker-news.md` |
| Présence entre deux lancements | Product Hunt (forum) | `plateformes/product-hunt.md` |

Rythme de départ réaliste pour un solo : X 4 à 5 posts/semaine + réponses quotidiennes, LinkedIn 2/semaine, Notes 3 à 5/semaine, un article Substack toutes les 2 semaines, Reddit et HN seulement quand un contenu le mérite.

## Semaine 0 : le projet n'existe pas encore

Pas de journal, pas de commits : on publie les décisions de départ, qui sont des faits vrais. Le problème choisi et où il a été observé, ce que le MVP ne fera pas, la stack et le compromis assumé, l'objectif chiffré et la date. Reddit : commentaires utiles seulement. Hacker News : rien.

## Calendrier

Fin décembre et août : rythme réduit de moitié, pas d'annonce importante. Pendant le lancement d'un autre produit : ce projet passe à 2 posts X par semaine.

## Ce qu'on partage, ce qu'on garde

Partage : chiffres (même petits : 0 client est un chiffre), décisions et leurs raisons, échecs, captures et vidéos de l'app, code intéressant. Garde : noms de clients sans accord, failles de sécurité non corrigées, secrets, chiffres d'un tiers.

## Erreurs fréquentes

| Erreur | Correction |
|---|---|
| Le même texte sur X, LinkedIn et Substack | Un angle par plateforme, en partant du même fait |
| Un post X en français pour un produit vendu en dollars | Langue de l'acheteur, définie dans `voix.md` |
| « J'ai parlé à 5 utilisateurs » écrit sans source | `[À COMPLÉTER]` + question à l'utilisateur |
| Reddit et HN écartés « jusqu'au lancement » | Ils servent aussi pendant la construction, avec des contenus utiles |
| Pas de Notes Substack, seulement un article par semaine | Les Notes amènent l'essentiel des nouveaux abonnés |
| Post publié puis abandonné | Prévoir 30 min de réponses dans l'heure qui suit, c'est là que se joue la portée |
