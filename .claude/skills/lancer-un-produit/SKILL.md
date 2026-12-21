---
name: lancer-un-produit
description: À utiliser quand un produit du repo approche de sa sortie ou vient de sortir et qu'il faut préparer son lancement ou sa promotion — plan de lancement, Show HN, Product Hunt, posts de lancement Reddit, X, LinkedIn, Substack, page de prix, pages « alternative à », bilan post-lancement — ou quand l'utilisateur dit « lancer », « launch », « promo », « faire connaître ».
---

# Lancer un produit

## Principe

Un lancement solo n'est pas une journée : c'est une semaine de sorties étalées, une par canal, chacune préparée pour que l'utilisateur puisse répondre à tous les commentaires. L'agent lit le repo, prépare le kit, vérifie que le produit est prêt, et rédige. **L'utilisateur publie lui-même, toujours.**

**REQUIRED SUB-SKILL :** `build-in-public` pour la voix (`marketing/voix.md`), le journal des faits et les règles de chaque plateforme. Ses règles non négociables s'appliquent ici aussi : aucun fait inventé, pas de lien dans le corps sur X, pas de style IA, vente et recrutement séparés. Seule exception assumée : sur LinkedIn, le post de lancement peut porter un lien (voir `references/canaux.md`), parce que son but est le clic.

**Si l'utilisateur veut le livrable tout de suite :** ne bloque pas. Prends les valeurs par défaut de `build-in-public`, mets `[À COMPLÉTER : …]` partout où un fait manque, et regroupe toutes les questions dans une liste à la fin. Rédige même si l'étape 2 n'est pas vérifiable, mais écris en tête du plan « publication bloquée tant que la checklist n'est pas cochée ».

## Étape 1 — Lire le repo et positionner

Lis `README.md`, la landing (`apps/web`), la page de prix, `marketing/`. Écris `marketing/lancement/positionnement.md` :

- Une phrase : « [Produit] aide [acheteur précis] à [résultat] sans [douleur actuelle]. »
- Acheteur, problème, solution actuelle et son défaut, alternatives nommées, prix.
- Où cet acheteur lit (sert à choisir les canaux, pas l'inverse).

Si une de ces lignes ne se déduit pas du repo, demande. Ne l'invente pas.

## Étape 2 — Prêt à lancer ?

Bloque le lancement et liste ce qui manque si un point est faux :

- [ ] Le produit s'essaie en moins de 2 minutes, idéalement sans inscription (démo, offre gratuite, essai).
- [ ] Le paiement fonctionne en production.
- [ ] Pages légales en ligne (mentions légales, CGV, politique de confidentialité, consentement aux cookies si analytics), à faire valider par l'utilisateur : l'agent ne rédige pas de texte juridique définitif.
- [ ] Repo passé en privé, et la protection de `main` encore effective après ce passage (offre GitHub, ou Local CI + interdiction de fusion par l'agent).
- [ ] Audit de sécurité complet passé sur la version lancée (skill `security-audit` si elle est installée), sans faille confirmée de gravité `high` ou `critical` encore ouverte, et chaque `needs_validation` vérifié par l'utilisateur. Un produit qui fuit des données le jour où HN le regarde, c'est le pire lancement possible.
- [ ] Analytics en place, liens tracés par canal (`?utm_source=hn`, `reddit`, `x`, `linkedin`, `substack`, `producthunt`).
- [ ] Landing : la phrase de positionnement au-dessus de la ligne de flottaison, une vidéo ou un GIF, le prix visible.
- [ ] Vidéo de démo native de 30 à 60 s (pour X et LinkedIn) et 3 à 5 captures.
- [ ] README propre : ce que fait le produit, architecture, CI. Les devs de HN et les recruteurs le liront.
- [ ] Une page « alternative à [concurrent] » ou « [produit] vs [concurrent] » (référencement Google et moteurs IA).
- [ ] Liste de 20 à 50 personnes à prévenir individuellement (`marketing/lancement/contacts.md`, rédigée par l'utilisateur).

## Étape 3 — Choisir et étaler les canaux

Une sortie par jour ouvré, jamais Hacker News et Product Hunt le même jour. Calendrier type :

| Jour | Canal | Pourquoi ce jour |
|---|---|---|
| J0 (mardi à jeudi) | Show HN vers 14 h-16 h heure de Paris + vidéo démo sur X | Le plus gros pic, demande 2 à 4 h de réponses |
| J+1 | LinkedIn (récit du pourquoi et d'une décision) | Public différent, pic propre |
| J+2 | Reddit, subreddit n° 1 (celui de l'acheteur) | Un sub par jour, texte dédié |
| J+3 | Article Substack (coulisses + premiers chiffres) + Notes | Les premiers chiffres existent |
| J+4 | Reddit, subreddit n° 2 | — |
| Semaine 2, un jour ouvré | Product Hunt, **seulement si** les critères de `references/canaux.md` sont remplis | Ne pas diluer les réponses |
| J+7 | Bilan chiffré sur X et LinkedIn | Build in public |
| J+30 | Rétrospective Substack | Chiffres par canal |

Le rythme de lancement (article Substack à J+3 puis à J+30) est une exception assumée au rythme habituel d'un article toutes les deux semaines.

Dates à éviter : du 20 décembre au 3 janvier, la mi-juillet à fin août, les jours fériés du pays de l'acheteur. Si un autre projet est en build in public en même temps, réduis-le à l'entretien (2 posts X par semaine) pendant la semaine de lancement.

Adapte selon l'acheteur : un produit B2B pour agences fait de LinkedIn le J0 ; une app grand public fait des subreddits de niche et de la vidéo courte le cœur du lancement.

## Étape 4 — Rédiger le kit

Lis `references/canaux.md`, puis écris dans `marketing/lancement/` :
`plan.md` (calendrier daté), `checklist.md`, un fichier par sortie dans `posts/` (texte, réponse ou premier commentaire avec le lien, visuel, heure), `messages-contacts.md` (modèle de message personnel : demander un avis, jamais un vote), `bilan.md` (tableau à remplir : canal · visites · inscriptions · payants · enseignement).

## Étape 5 — Après

À J+7 et J+30, remplis `bilan.md` avec l'utilisateur et propose : la suite pour le canal qui a converti, les réponses aux questions récurrentes devenues pages de doc ou FAQ, les mentions utiles à faire sur Reddit dans les fils qui posent le problème.

## Pensées qui doivent t'arrêter

| Pensée | Réalité |
|---|---|
| « Tout le même jour, ça fait plus de bruit » | Un solo ne peut pas répondre sur cinq plateformes à la fois ; les commentaires sans réponse tuent la portée |
| « Product Hunt, c'est le lancement » | Sans audience, le lancement n'est souvent même pas mis en avant |
| « Je mets le lien PH dans le thread X » | Lien dans le corps = portée quasi nulle sur X |
| « J'invente une phrase d'accroche plausible (6 semaines, 5 utilisateurs) » | Fait inventé = `[À COMPLÉTER]` et question à l'utilisateur |
| « Je demande aux contacts de voter » | Votes groupés détectés et pénalisés sur HN et PH |
| « On lance, la page de comparaison viendra après » | C'est elle qui reste trouvable après la semaine de lancement |
