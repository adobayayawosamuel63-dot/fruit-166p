# Fruit — tableau de bord de suivi des fruits (PWA)

Application web progressive mobile-first pour suivre les Fruits : fiche d'identité,
validations administratives (Fiche, GS, Fiche info), rendez-vous, confirmation le jour du RDV
avant 11h00, navigation par date et clôture à double confirmation.

Stack : **Next.js (App Router) + TypeScript + Tailwind CSS + Supabase**, déployable gratuitement sur
Vercel.

## Démarrage rapide (sans rien configurer)

```bash
npm install
npm run dev
```

Ouvrez http://localhost:3000. Sans variables Supabase, l'application démarre en **mode démo** :

- les comptes et les données restent dans le `localStorage` du navigateur ;
- le **premier compte créé est administrateur** ;
- 7 fruits d'exemple (Fixé, En attente, Need to fix, Niveau 5…) sont ajoutés automatiquement ;
- 2 coéquipiers fictifs (`ruth@fruit.demo`, `emmanuel@fruit.demo`, mot de passe `demo1234`)
  permettent de tester la promotion / rétrogradation via **Équipe / Admins**.

Pour repartir de zéro : Réglages → « Réinitialiser la démo ».

## Brancher Supabase (comptes + base réels)

1. Créez un projet gratuit sur https://supabase.com.
2. **SQL Editor** → collez tout `supabase/schema.sql` → *Run*. Le script crée les tables
   (`profiles`, `fruits`, `rdvs`, `event_types`), les règles RLS et fait du premier inscrit un
   administrateur.
3. **Authentication > Providers > Email** : désactivez « Confirm email » pour une connexion
   immédiate (ou gardez-le et confirmez l'email après l'inscription).
4. **Project Settings > API** : copiez `Project URL` et la clé `anon public`.
5. Créez `.env.local` à partir de `.env.example` et renseignez :

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

6. Relancez `npm run dev`. Les données sont désormais partagées entre appareils.

> La clé `anon` est publique par nature : la sécurité repose sur les politiques RLS du schéma.
> Ne mettez jamais la clé `service_role` dans le front.
>
> Si votre base Supabase a été créée avant l'ajout de la gestion d'équipe, relancez
> `supabase/schema.sql` : il ajoute la colonne `profiles.email`, la politique de mise à jour
> administrateur et la protection anti-verrouillage des rôles.

## Déploiement gratuit sur Vercel

1. Poussez le projet sur GitHub.
2. Sur https://vercel.com → *Add New Project* → importez le dépôt.
3. Ajoutez les deux variables d'environnement Supabase (Production + Preview).
4. Déployez. Le HTTPS fourni par Vercel est **obligatoire** pour installer la PWA.

Installation sur mobile : ouvrir le lien puis **Android/Chrome** → menu → « Installer
l'application » ; **iPhone/Safari** → Partager → « Sur l'écran d'accueil ».

## Règles métier implémentées

- **Fixé** dès que : la fiche info est validée, la date, l'heure, le lieu et le type du RDV sont
  renseignés, et la présence est confirmée (`est_confirme` = oui).
- **Échéance de confirmation** : 11h00 le jour du RDV, quelle que soit l'heure du RDV.
- **Aucun statut automatique** : rien ne passe en *Raté* avec l'horloge. L'utilisateur valide la
  présence (« Marquer validé ») ou marque le RDV raté avec un motif. **Need to fix** apparaît
  seulement après un RDV raté, jusqu'à la replanification.
- **Navigation par date** : flèches jour précédent / jour suivant, bouton *Aujourd'hui* et
  calendrier libre. Pour la date affichée, la liste sépare « Ont eu l'événement (validés) » et
  « Ne l'ont pas eu (en attente ou ratés) ».
- **Niveau 5** → badge « Niveau atteint · est rentré », statut violet *Prêt à rentrer*.
- **Suppression** : administrateur uniquement, avec **deux confirmations successives**.
- **Fiche info** : validation réservée à l'administrateur (verrouillée pour les autres comptes).
- **Équipe / Admins** : visible uniquement pour les administrateurs. La liste affiche le nom,
  l'email et le rôle de chaque compte, avec promotion / rétrogradation après confirmation.
  Personne ne peut retirer son propre rôle (bouton désactivé, mention « Vous »), ce qui garantit
  qu'il reste toujours au moins un administrateur ; la règle est aussi appliquée en base
  (RLS + trigger) et en mode démo. Un utilisateur promu obtient ses nouveaux droits dès le
  prochain rafraîchissement de son écran.

## Structure

```
app/            page unique, layout PWA, manifest
components/     dashboard, cartes, formulaires, réglages
lib/status.ts   règles de statut, échéance 11h00, helpers de dates
lib/backend.ts  backend Supabase + backend démo (localStorage)
supabase/       schéma SQL et politiques RLS
public/         service worker et icônes PWA
scripts/        génération des icônes (npm run icons)
```

## Vérifications

```bash
npm run typecheck
npm run build
```
