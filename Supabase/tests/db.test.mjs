// Test de la base : charge la migration dans un vrai PostgreSQL (PGlite) et vérifie la sécurité (RLS) et la logique serveur.
// Lancer : npm run test:db
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
const migration = fs.readFileSync(new URL("../migrations/0001_easy_express.sql", import.meta.url), "utf8");
const db = new PGlite();
let pass = 0, fail = 0;
const ok = (n, c) => { c ? pass++ : fail++; console.log((c ? "✔ " : "✘ ") + n); };
const fails = async (n, fn) => { try { await fn(); ok(n, false); } catch (e) { ok(n, true); } };

// Environnement Supabase simulé (schémas auth et storage, rôles anon / authenticated)
await db.exec(`
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
grant usage on schema auth, storage, public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
grant all on storage.objects, storage.buckets to anon, authenticated;
`);
await db.exec(migration);
ok("la migration s'exécute sans erreur", true);

const q = async (sql, p = []) => (await db.query(sql, p)).rows;
const as = async (role, uid, fn) => { await db.exec(`set role ${role}`); await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || ""]); try { return await fn(); } finally { await db.exec("reset role"); } };
const A = "00000000-0000-0000-0000-00000000000a", AL = "00000000-0000-0000-0000-0000000000a1", BO = "00000000-0000-0000-0000-0000000000b2";
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values
 ('${A}','admin@ee.tg','{"nom":"Admin"}'),('${AL}','alice@ee.tg','{"nom":"Alice","tel":"90111111"}'),('${BO}','boris@ee.tg','{"nom":"Boris"}')`);
await db.exec(`update profiles set role='admin' where id='${A}'`);
ok("profils créés automatiquement à l'inscription", (await q("select count(*)::int n from profiles"))[0].n === 3);

// --- Colis : un client ne voit que les siens et ne peut pas tricher ---
await as("authenticated", AL, async () => { await db.query(`insert into colis (user_id, description, fournisseur) values ($1,'Chaussures','F1')`, [AL]); });
await as("authenticated", BO, async () => { await db.query(`insert into colis (user_id, description) values ($1,'Textiles')`, [BO]); });
const idAlice = (await q("select id from colis where user_id=$1", [AL]))[0].id;
ok("identifiant unique EE-000001 généré", idAlice === "EE-000001");
ok("premier événement de suivi créé automatiquement", (await q("select count(*)::int n from historique_suivi where colis_id=$1", [idAlice]))[0].n === 1);
await as("authenticated", AL, async () => {
  ok("Alice ne voit que son colis", (await q("select * from colis")).length === 1);
  ok("Alice ne voit que son historique", (await q("select * from historique_suivi")).every(h => h.colis_id === idAlice));
});
await as("authenticated", AL, () => fails("un client ne peut pas créer un colis au nom d'un autre", () => db.query(`insert into colis (user_id, description) values ($1,'X')`, [BO])));
await as("authenticated", AL, () => fails("un client ne peut pas se donner le statut « livré »", () => db.query(`insert into colis (user_id, description, statut) values ($1,'X','Colis livré')`, [AL])));
await as("authenticated", AL, () => fails("un client ne peut pas fixer ses propres frais", () => db.query(`insert into colis (user_id, description, frais_fcfa) values ($1,'X',0)`, [AL])));
await as("authenticated", AL, async () => { const r = await db.query(`update colis set statut='Colis livré', frais_fcfa=0 where id=$1 returning id`, [idAlice]); ok("un client ne peut pas modifier un colis", r.rows.length === 0); });

// --- Changement de statut (administrateur) ---
await as("authenticated", AL, () => fails("un client ne peut pas changer un statut", () => db.query(`select admin_set_statut($1,'Colis livré')`, [idAlice])));
await as("anon", null, () => fails("un visiteur ne peut pas changer un statut", () => db.query(`select admin_set_statut($1,'Colis livré')`, [idAlice])));
await as("authenticated", A, async () => {
  await fails("un statut inconnu est refusé", () => db.query(`select admin_set_statut($1,'Inconnu')`, [idAlice]));
  await db.query(`select admin_set_statut($1,'Colis reçu à l’entrepôt en Chine','Reçu',now() - interval '1 day')`, [idAlice]);
  ok("admin : statut changé avec événement daté (hier)", (await q("select count(*)::int n from historique_suivi where colis_id=$1 and statut like 'Colis reçu%' and evenement_at < now() - interval '23 hours'", [idAlice]))[0].n === 1);
  await fails("date dans le futur refusée", () => db.query(`select admin_set_statut($1,'Colis en transit',null,now() + interval '1 day')`, [idAlice]));
  ok("admin voit tous les colis", (await q("select * from colis")).length === 2);
});
await as("authenticated", AL, async () => {
  const n = await q("select message from notifications");
  ok("Alice notifiée de la réception en Chine", n.length === 1 && /reçu à l’entrepôt en Chine/.test(n[0].message));
});
await as("authenticated", A, () => db.query(`update colis set poids_reel = 3.2 where id=$1`, [idAlice]));
await as("authenticated", A, () => db.query(`update colis set poids_reel = 3.5 where id=$1`, [idAlice]));
ok("corrections de poids historisées (2)", (await q("select jsonb_array_length(poids_log)::int n from colis where id=$1", [idAlice]))[0].n === 2);
await as("authenticated", AL, async () => ok("Alice notifiée du poids", (await q("select * from notifications where type='poids'")).length === 2));
await as("authenticated", BO, async () => ok("Boris ne voit aucune notification d'Alice", (await q("select * from notifications")).length === 0));

// --- Notifications : un client ne peut que marquer « lu » ---
await as("authenticated", AL, async () => {
  const r = await db.query(`update notifications set lu = true where id = (select id from notifications limit 1) returning id`); ok("marquer une notification comme lue", r.rows.length === 1);
  await fails("un client ne peut pas modifier le texte d'une notification", () => db.query(`update notifications set message='x'`));
  await fails("un client ne peut pas créer de notification", () => db.query(`insert into notifications (user_id,message) values ($1,'x')`, [AL]));
});
await as("authenticated", BO, async () => { const r = await db.query(`update notifications set lu = true returning id`); ok("Boris ne peut pas marquer les notifications d'Alice", r.rows.length === 0); });

// --- Profils : pas d'auto-promotion ---
await as("authenticated", AL, async () => { await fails("un client ne peut pas se donner le rôle admin", () => db.query(`update profiles set role='admin' where id=$1`, [AL])); await db.query(`update profiles set tel='90999999' where id=$1`, [AL]); ok("un client peut modifier son téléphone", (await q("select tel from profiles where id=$1", [AL]))[0].tel === "90999999"); });
await as("authenticated", AL, async () => ok("un client ne voit que son profil", (await q("select * from profiles")).length === 1));

// --- Tarifs versionnés, lecture publique ---
await as("authenticated", AL, () => fails("un client ne peut pas créer de tarif", () => db.query(`insert into tarif_versions (effective_date, data) values (current_date,'{}')`)));
await as("authenticated", A, async () => {
  await db.query(`insert into tarif_versions (effective_date, data, note) values (current_date - 1, '{"v":1}', 'v1')`);
  await db.query(`insert into tarif_versions (effective_date, data, note) values (current_date + 7, '{"v":2}', 'programmée')`);
  ok("created_by renseigné automatiquement", (await q("select created_by from tarif_versions limit 1"))[0].created_by === A);
  const r = await db.query(`update tarif_versions set note='x' returning id`); ok("les versions de tarifs ne peuvent pas être modifiées", r.rows.length === 0);
});
await as("anon", null, async () => {
  const t = await q("select data from tarif_en_vigueur"); ok("visiteur : tarif en vigueur = v1 (la version future est ignorée)", t.length === 1 && t[0].data.v === 1);
  ok("visiteur : numéro WhatsApp lisible", (await q("select * from contact_public")).length === 1);
  const rg = await q("select * from reglages"); ok("visiteur : réglages complets non lisibles", rg.length === 0);
});

// --- Suivi public ---
await as("anon", null, async () => {
  const r = (await q("select suivi_public('ee-000001') as r"))[0].r;
  ok("suivi public trouve le colis (casse ignorée)", r && r.reference === "EE-000001" && r.evenements.length === 2);
  const txt = JSON.stringify(r);
  ok("suivi public : aucune donnée personnelle (ni nom, ni téléphone, ni description, ni commentaire)", !/Alice|alice|90999999|Chaussures|F1|"Reçu"|commentaire|poids|user_id/i.test(txt));
  ok("suivi public : chaque événement = statut + date seulement", r.evenements.every(e => Object.keys(e).sort().join() === "date,statut") && Object.keys(r).sort().join() === "evenements,expedition,mode,reference,statut");
  ok("suivi public : numéro inconnu → rien", (await q("select suivi_public('EE-999999') as r"))[0].r === null);
  const c = await q("select * from colis"); ok("visiteur : lecture directe des colis impossible", c.length === 0);
});

// --- Expéditions : le client ne voit que celles qui contiennent ses colis ---
await as("authenticated", A, async () => {
  await db.query(`insert into envois (nom, mode, mode_tarif) values ('Vol 5 déc.','Aérien','airg')`);
  await db.query(`update colis set envoi_id = (select id from envois limit 1) where id=$1`, [idAlice]);
  await db.query(`insert into envoi_frais (envoi_id,user_id,poids_kg,detail,total_fcfa) select id,$1,3.5,'{}',73850 from envois`, [AL]);
  await db.query(`insert into envoi_frais (envoi_id,user_id,poids_kg,detail,total_fcfa) select id,$1,5,'{}',99999 from envois`, [BO]);
});
await as("authenticated", AL, async () => { ok("Alice voit l'expédition de son colis", (await q("select * from envois")).length === 1); const f = await q("select * from envoi_frais"); ok("Alice ne voit que ses frais", f.length === 1 && Number(f[0].total_fcfa) === 73850); });
await as("authenticated", BO, async () => ok("Boris ne voit pas l'expédition d'Alice", (await q("select * from envois")).length === 0));
await as("authenticated", A, () => fails("nom d'expédition unique (casse ignorée)", () => db.query(`insert into envois (nom, mode, mode_tarif) values ('VOL 5 DÉC.','Aérien','airg')`)));

// --- Paiements ---
await as("authenticated", AL, async () => {
  await db.query(`insert into paiements (user_id, ref, mode, montant, reference_transaction) values ($1,$2,'Flooz',73850,'TX1')`, [AL, idAlice]);
  await fails("un client ne peut pas se déclarer un paiement confirmé", () => db.query(`insert into paiements (user_id, ref, mode, montant, statut) values ($1,$2,'Flooz',1,'Confirmé')`, [AL, idAlice]));
  const r = await db.query(`update paiements set statut='Confirmé' returning id`); ok("un client ne peut pas confirmer son paiement", r.rows.length === 0);
});
await as("authenticated", BO, async () => ok("Boris ne voit pas les paiements d'Alice", (await q("select * from paiements")).length === 0));
await as("authenticated", A, async () => {
  await db.query(`update paiements set statut='Confirmé'`);
  const p = (await q("select confirmed_by, confirmed_at from paiements"))[0]; ok("confirmation tracée (qui, quand)", p.confirmed_by === A && p.confirmed_at);
  await fails("un paiement confirmé ne peut pas être annulé", () => db.query(`update paiements set statut='En attente de validation'`));
});
await as("authenticated", AL, async () => ok("Alice notifiée du paiement confirmé", (await q("select * from notifications where type='paiement'")).length === 1));

// --- Achats ---
await as("authenticated", AL, async () => {
  await db.query(`insert into demandes_achat (user_id, produits) values ($1,'[{"nom":"Montre"}]')`, [AL]);
  await fails("un client ne peut pas fixer son devis à la création", () => db.query(`insert into demandes_achat (user_id, produits, devis_fcfa) values ($1,'[]',1)`, [AL]));
});
await as("authenticated", A, () => db.query(`update demandes_achat set devis_fcfa=50000, statut='Devis envoyé'`));
await as("authenticated", AL, async () => {
  await fails("un client ne peut pas modifier le montant du devis", () => db.query(`update demandes_achat set devis_fcfa=1`));
  const r = await db.query(`update demandes_achat set statut='En attente de paiement' returning id`); ok("le client accepte son devis", r.rows.length === 1);
});
await as("authenticated", BO, async () => ok("Boris ne voit pas la demande d'Alice", (await q("select * from demandes_achat")).length === 0));

// --- Devis de fret et tableau de bord ---
await as("authenticated", AL, async () => { await db.query(`insert into demandes_devis_fret (user_id, mode, depart, destination, poids_kg, resultat) values ($1,'airg','Chine','Togo',130,'{"total":668000}')`, [AL]); });
await as("authenticated", BO, async () => ok("Boris ne voit pas les devis de fret d'Alice", (await q("select * from demandes_devis_fret")).length === 0));
await as("authenticated", A, async () => { const s = (await q("select * from admin_stats"))[0]; ok("tableau de bord admin : chiffres", s.clients == 2 && s.colis_total == 2 && s.devis_fret_nouveaux == 1 && Number(s.encaisse) === 73850); });
await as("authenticated", AL, async () => ok("tableau de bord admin invisible pour un client", (await q("select * from admin_stats")).length === 0));

// --- Stockage privé : le premier dossier doit être l'identifiant du client ---
await as("authenticated", AL, async () => {
  await db.query(`insert into storage.objects (bucket_id, name) values ('colis-photos', $1)`, [`${AL}/photo.jpg`]);
  await fails("un client ne peut pas écrire dans le dossier d'un autre", () => db.query(`insert into storage.objects (bucket_id, name) values ('colis-photos', $1)`, [`${BO}/photo.jpg`]));
});
await as("authenticated", BO, async () => ok("Boris ne voit pas les fichiers d'Alice", (await q("select * from storage.objects")).length === 0));

console.log(`\n${pass} réussis, ${fail} échoués`);
process.exit(fail ? 1 : 0);
