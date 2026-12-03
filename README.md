# EASY EXPRESS – transit et importation Chine → Togo

Application web (React + TypeScript + Supabase) installable sur Android (PWA).
Les comptes, colis, notifications et tarifs sont enregistrés dans **votre base Supabase** : clients et équipe voient les mêmes données, depuis n'importe quel téléphone.

## 1. Ce qui est branché sur la base (fonctionne dès la configuration)

| Espace | Fonctions |
|---|---|
| Public | Accueil, calculateur de fret (tarifs lus dans la base), suivi d'un colis par numéro (statut et dates seulement), connexion, inscription |
| Client | Tableau de bord, enregistrement d'un colis avec photo, suivi avec chronologie, calculateur et demandes de devis, notifications, profil |
| Administrateur | Tableau de bord chiffré, recherche et filtres des colis, réception en Chine, changement de statut daté avec photo (client notifié), correction du poids (historisée), tarifs versionnés avec historique, demandes de devis |
| Base de données | Toute la sécurité (RLS), les statuts, les notifications automatiques, l'historique, les numéros EE-000001, le suivi public sécurisé |

## 2. Ce qui reste à construire (la base est déjà prête pour tout cela)

Les tables, règles de sécurité et fonctions existent déjà dans la migration ; il manque les écrans :
- Client : « Acheter pour moi » (9 statuts), paiements (Flooz, TMoney, preuve), factures.
- Administrateur : expéditions groupées (frais par client), demandes d'achat, paiements à valider, factures PDF, devis formels, statistiques et exports, liste des clients, notifications manuelles, page « Réglages ».
- Les données saisies dans l'ancienne version de démonstration (stockées dans un navigateur) ne sont pas transférées.

## 3. Prérequis

- Node.js 20 ou plus récent (https://nodejs.org)
- Un compte Supabase (https://supabase.com) et un compte GitHub (https://github.com)

## 4. Créer la base Supabase

1. Supabase → **New project**. Choisissez un nom, une région proche de vos utilisateurs et un mot de passe de base de données (conservez-le).
2. Menu **SQL Editor** → **New query**.
3. Ouvrez `supabase/migrations/0001_easy_express.sql`, copiez tout son contenu, collez-le dans l'éditeur, puis **Run**.
   Le message « Success » doit s'afficher. Vérifiez dans **Table Editor** que les tables (profiles, colis, envois, …) existent, et dans **Storage** les deux espaces privés `colis-photos` et `preuves-paiement`.
   *Ce fichier a été exécuté et testé sur un vrai PostgreSQL local (57 contrôles de sécurité), mais pas sur votre projet : en cas d'erreur, notez le message exact.*
4. **Authentication → Providers → Email** : pour démarrer, vous pouvez désactiver « Confirm email » (l'inscription connecte directement). Si vous le laissez actif, l'application affiche « Vérifiez votre e-mail ».
5. **Authentication → URL Configuration** : indiquez comme *Site URL* l'adresse de votre site une fois publié (et ajoutez `http://localhost:5173` pour les essais).
   *(Les intitulés des menus Supabase peuvent légèrement changer.)*

## 5. Relier le site à la base

1. Supabase → **Project Settings → API** : copiez **Project URL** et la clé **anon public**.
2. Dans le projet, copiez `.env.example` en `.env` et remplissez :
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
   La clé *anon* est publique par conception : la protection vient des règles RLS de la base. **Ne mettez jamais la clé `service_role` dans le projet.**
3. Dans un terminal, à la racine du projet :
   ```
   npm install
   npm run dev
   ```
   Ouvrez http://localhost:5173.

## 6. Créer votre compte administrateur

1. Sur le site : **Créer un compte** avec votre e-mail.
2. Supabase → SQL Editor :
   ```sql
   update public.profiles set role = 'admin' where email = 'votre@email.com';
   ```
3. Déconnectez-vous puis reconnectez-vous : vous arrivez dans l'espace Administration.
   Le rôle administrateur ne peut être donné que par cette commande : aucun client ne peut se l'attribuer.

## 7. Premiers réglages

- **Tarifs** : espace admin → **Tarifs** : saisissez vos prix (aérien, groupage, maritime), minimums, diviseur volumétrique, frais, destinations et catégories, puis enregistrez. Tant que rien n'est saisi, le calculateur affiche « tarifs non configurés » (aucun prix n'est inventé).
- **Coordonnées** (WhatsApp, adresse de l'entrepôt en Chine, numéros Flooz et TMoney), dans le SQL Editor :
  ```sql
  update public.reglages set whatsapp = '22890000000', adresse_entrepot = '…', flooz = '…', tmoney = '…' where id = 1;
  ```
  Le bouton WhatsApp de l'accueil apparaît dès que le numéro est renseigné (indicatif sans « + »).

## 8. Premier test de bout en bout (à faire avant d'ouvrir au public)

1. Compte client A : créer un compte, enregistrer un colis avec photo → référence EE-000001, statut « Colis enregistré ».
2. Compte client B : vérifier qu'il ne voit pas le colis de A (ni dans Colis, ni dans Suivi, ni dans Notifications).
3. Administrateur : trouver le colis (recherche par référence ou téléphone), le confirmer « reçu à l'entrepôt », puis le passer en « expédié » avec une date et un commentaire.
4. Client A : une notification est apparue (cloche), la chronologie montre les événements ; les étapes sautées sont marquées « non enregistrée ».
5. Visiteur (navigation privée) : page d'accueil → « Suivre un colis » → EE-000001 : statut et dates seulement, aucun nom ni commentaire.
6. Administrateur : enregistrer des tarifs ; visiteur : le calculateur affiche un montant. Vérifier à la main un calcul.

## 9. Publier sur GitHub puis sur Internet

```
git init
git add .
git commit -m "EASY EXPRESS : première version"
git branch -M main
git remote add origin https://github.com/VOTRE-COMPTE/easy-express.git   # dépôt PRIVÉ créé sur github.com
git push -u origin main
```
Le fichier `.env` est exclu par `.gitignore` : vos clés ne partent pas sur GitHub.

Hébergement (exemple Vercel, similaire sur Netlify ou Cloudflare Pages) : importer le dépôt, framework **Vite**, ajouter les deux variables `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis déployer. `vercel.json` et `public/_redirects` gèrent déjà les adresses internes (rafraîchir /espace ne donne pas d'erreur 404).
Après le premier déploiement, mettez l'adresse du site dans Supabase → Authentication → URL Configuration.

## 10. Installer sur Android

Ouvrez le site publié (HTTPS) dans Chrome → menu ⋮ → **Installer l'application** (ou « Ajouter à l'écran d'accueil »). L'icône EASY EXPRESS apparaît et le site s'ouvre en plein écran. La session reste active : plus de page de connexion tant que l'utilisateur ne se déconnecte pas.

## 11. Sécurité : à savoir

- Les autorisations sont dans la base (RLS), pas seulement dans l'interface : un client ne peut lire que ses colis, ses notifications, ses paiements ; il ne peut pas se donner un statut, un poids, des frais, un devis, ni le rôle administrateur.
- Le suivi public (`suivi_public`) ne renvoie que statut et dates. Pour éviter qu'on devine des numéros, prévoyez une limitation du nombre de requêtes avant un lancement à grande échelle (fonction Edge ou règles de l'hébergeur).
- Activez les sauvegardes Supabase et protégez votre compte Supabase (mot de passe fort, double authentification).
- Aucun paiement n'est considéré comme confirmé sans validation de l'administrateur (contrôlé par la base).

## 12. Tests

```
npm test          # calculateur de fret, affichage des pages
npm run test:db   # charge la migration dans un vrai PostgreSQL local et vérifie la sécurité (57 contrôles)
npm run build     # vérifie les types et construit le site
```

## 13. Dépannage

| Symptôme | Cause probable |
|---|---|
| Écran « Configuration manquante » | Fichier `.env` absent ou incomplet ; relancer `npm run dev` après modification |
| Listes vides alors que des données existent | Utilisateur non connecté, ou compte sans le bon rôle (voir étape 6) |
| « Invalid API key » | Mauvaise clé : utiliser la clé *anon public* |
| Impossible d'envoyer une photo | Espaces `colis-photos` / `preuves-paiement` absents : relancer la partie « Stockage » de la migration |
| « Vérifiez votre e-mail » à l'inscription | « Confirm email » est actif dans Supabase (étape 4.4) |
| Erreur à l'exécution du SQL | Copier le message exact ; le fichier doit être exécuté en une seule fois sur un projet vide |
