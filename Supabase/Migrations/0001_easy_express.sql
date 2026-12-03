-- EASY EXPRESS : schéma Supabase (Chine → Togo)
-- À exécuter une seule fois dans Supabase > SQL Editor.
-- Après l'exécution : créez votre compte dans l'application, puis passez-le en administrateur avec
--   update public.profiles set role = 'admin' where email = 'votre@email.com';


-- ============ Profils (clients et administrateur) ============
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nom text not null default '',
  tel text,
  email text,
  role text not null default 'client' check (role in ('client','admin')),
  created_at timestamptz not null default now()
);

create function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce(public.my_role() = 'admin', false) $$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nom, tel, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nom',''), new.raw_user_meta_data->>'tel', new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============ Configuration (modifiable par l'administrateur) ============
-- Tarifs versionnés : chaque modification crée une nouvelle ligne (historique conservé, jamais modifié ni supprimé)
create table public.tarif_versions (
  id uuid primary key default gen_random_uuid(),
  effective_date date not null,                 -- date d'entrée en vigueur
  data jsonb not null,                          -- 4 modes (aérien, groupage aérien, maritime, groupage maritime : prix, unité kg/m3,
                                                -- minimums, diviseur volumétrique, délai, activé), frais supplémentaires,
                                                -- pays de départ, destinations, catégories autorisées et interdites
  note text,
  created_by uuid references public.profiles default auth.uid(),
  created_at timestamptz not null default now()
);
-- Tarif en vigueur aujourd'hui (utilisé par le calculateur)
create view public.tarif_en_vigueur with (security_invoker = true) as
  select * from public.tarif_versions
  where effective_date <= current_date
  order by effective_date desc, created_at desc limit 1;

-- Demandes de devis envoyées depuis le calculateur de fret (avec l'estimation figée au moment de la demande)
create table public.demandes_devis_fret (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  mode text not null check (mode in ('air','airg','mer','merg')),
  depart text not null, destination text not null,
  poids_kg numeric, longueur_cm numeric, largeur_cm numeric, hauteur_cm numeric,
  nb_colis int not null default 1, categorie text,
  resultat jsonb not null,
  statut text not null default 'Nouvelle demande' check (statut in ('Nouvelle demande','Traitée')),
  created_at timestamptz not null default now()
);

create table public.reglages (
  id int primary key default 1 check (id = 1),
  taux_cny numeric,            -- 1 ¥ = ... FCFA
  frais_service_pct numeric,   -- frais de service sur les achats
  adresse_entrepot text, whatsapp text, flooz text, tmoney text
);
insert into public.reglages (id) values (1);

-- ============ Envois groupés, colis, suivi ============
create sequence public.envoi_seq;
create table public.envois (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default
    'EXP-' || extract(year from now())::int || '-' || lpad(nextval('public.envoi_seq')::text, 4, '0'),
  nom text not null,
  mode text not null check (mode in ('Aérien','Maritime')),
  mode_tarif text not null check (mode_tarif in ('air','airg','mer','merg')),   -- tarification utilisée pour les frais
  date_depart date, date_arrivee_estimee date,
  confirmed_at timestamptz, confirmed_by uuid references public.profiles,      -- confirmée = liste des colis et frais verrouillés
  created_at timestamptz not null default now(),
  check (date_arrivee_estimee is null or date_depart is null or date_arrivee_estimee >= date_depart)
);
create unique index envois_nom_unique on public.envois (lower(nom));

-- Frais de chaque client dans une expédition, figés à la confirmation (table séparée : un client ne voit que les siens)
create table public.envoi_frais (
  envoi_id uuid not null references public.envois on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  poids_kg numeric not null, volume_m3 numeric,
  detail jsonb not null,                        -- tarif utilisé, poids taxable, frais supplémentaires
  total_fcfa numeric not null check (total_fcfa >= 0),
  primary key (envoi_id, user_id)
);

-- Statuts du suivi d'un colis (source unique, utilisée par les contraintes et les fonctions)
create function public.colis_statuts() returns text[] language sql immutable as
$$ select array['Colis enregistré','Colis reçu à l’entrepôt en Chine','Colis pesé et contrôlé','Colis en préparation',
  'Colis expédié de Chine','Colis en transit','Colis arrivé au Togo','Dédouanement en cours','Colis disponible','Colis livré'] $$;

create sequence public.colis_seq;
create table public.colis (
  id text primary key default 'EE-' || lpad(nextval('public.colis_seq')::text, 6, '0'),
  user_id uuid references public.profiles on delete set null,   -- null = reçu en Chine, pas encore attribué
  envoi_id uuid references public.envois on delete set null,
  fournisseur text, suivi_fournisseur text, lien text,
  description text not null,
  quantite int not null default 1, categorie text,
  poids_estime numeric, longueur_cm numeric, largeur_cm numeric, hauteur_cm numeric,
  mode text not null default 'Aérien' check (mode in ('Aérien','Maritime')),
  statut text not null default 'Colis enregistré' check (statut = any (public.colis_statuts())),
  poids_reel numeric, volume_m3 numeric, frais_fcfa numeric,
  poids_log jsonb not null default '[]',        -- historique des corrections de poids après pesée
  photo_path text, photo_reception_path text,
  created_at timestamptz not null default now()
);

create table public.historique_suivi (
  id bigserial primary key,
  colis_id text not null references public.colis on delete cascade,
  statut text not null, commentaire text,
  evenement_at timestamptz not null default now(),   -- date et heure réelles de l'événement (saisies par l'administrateur, jamais dans le futur)
  photo_path text,                                   -- photo ou justificatif facultatif
  created_by uuid references public.profiles default auth.uid(),
  created_at timestamptz not null default now()
);

-- ============ Achats, paiements, factures, notifications ============
create table public.demandes_achat (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  produits jsonb not null,                       -- liste : lien, nom, quantité, couleur, taille, prix, photo
  instructions text,
  statut text not null default 'Nouvelle demande' check (statut in ('Nouvelle demande','En cours d’analyse','Devis envoyé',
    'En attente de paiement','Achat effectué','En attente de réception en Chine','Reçu à l’entrepôt','Expédié','Livré','Devis refusé')),
  historique jsonb not null default '[]',        -- événements datés du suivi de la demande
  colis_id text references public.colis on delete set null,   -- colis associé une fois l'achat reçu
  prix_fournisseur_cny numeric, taux_cny numeric, frais_service_pct numeric,
  devis_fcfa numeric,
  created_at timestamptz not null default now()
);

create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  ref text not null,                             -- identifiant du colis ou de la demande d'achat
  mode text not null check (mode in ('Flooz','TMoney','Paiement manuel')),
  montant numeric not null check (montant > 0),
  reference_transaction text, preuve_path text,
  statut text not null default 'En attente de validation'
    check (statut in ('En attente de validation','Confirmé','Rejeté')),
  confirmed_by uuid references public.profiles, confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create sequence public.facture_seq;
create table public.factures (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique default
    'FA-' || extract(year from now())::int || '-' || lpad(nextval('public.facture_seq')::text, 4, '0'),
  user_id uuid not null references public.profiles on delete cascade,
  ref text not null unique,                      -- une seule facture par colis ou demande
  designation text not null,
  montant_fcfa numeric not null check (montant_fcfa > 0),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  type text not null default 'manuel',              -- suivi, poids, achat, paiement, facture, devis, manuel
  message text not null, lu boolean not null default false,
  ref text, lien text,                              -- colis ou demande concernés, rubrique à ouvrir
  canaux jsonb not null default '{"app":true,"whatsapp":false,"email":false}',   -- prêt pour WhatsApp / e-mail plus tard
  created_at timestamptz not null default now()
);

-- ============ Sécurité (RLS) : un client ne voit que ses données ============
alter table public.profiles         enable row level security;
alter table public.tarif_versions   enable row level security;
alter table public.demandes_devis_fret enable row level security;
alter table public.reglages         enable row level security;
alter table public.envois           enable row level security;
alter table public.envoi_frais      enable row level security;
alter table public.colis            enable row level security;
alter table public.historique_suivi enable row level security;
alter table public.demandes_achat   enable row level security;
alter table public.paiements        enable row level security;
alter table public.factures         enable row level security;
alter table public.notifications    enable row level security;

-- Profils : lecture de son profil ; modification du nom et du téléphone sans pouvoir changer son rôle
create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or (id = auth.uid() and role = public.my_role()));

-- Tarifs (versionnés), demandes de devis de fret et réglages
create policy tarifv_read   on public.tarif_versions for select using (true);   -- le calculateur public lit les tarifs
create policy tarifv_insert on public.tarif_versions for insert with check (public.is_admin());
-- aucune règle update/delete : les versions passées ne peuvent pas être modifiées

create policy devisf_select on public.demandes_devis_fret for select using (user_id = auth.uid() or public.is_admin());
create policy devisf_insert on public.demandes_devis_fret for insert with check (user_id = auth.uid() and statut = 'Nouvelle demande');
create policy devisf_admin  on public.demandes_devis_fret for update using (public.is_admin()) with check (public.is_admin());
create policy reglages_read on public.reglages for select to authenticated using (true);
create policy reglages_admin on public.reglages for all using (public.is_admin()) with check (public.is_admin());

-- Envois : gérés par l'administrateur ; le client voit seulement ceux qui contiennent ses colis
create policy envois_admin on public.envois for all using (public.is_admin()) with check (public.is_admin());
-- le client voit les expéditions (référence, dates) qui contiennent SES colis, jamais celles des autres
create policy envois_client_select on public.envois for select using (
  exists (select 1 from public.colis c where c.envoi_id = envois.id and c.user_id = auth.uid()));
create policy envoi_frais_select on public.envoi_frais for select using (user_id = auth.uid() or public.is_admin());
create policy envoi_frais_admin  on public.envoi_frais for all using (public.is_admin()) with check (public.is_admin());

-- Colis : le client voit et enregistre les siens ; seul l'administrateur modifie statut, poids, frais
create policy colis_select on public.colis for select using (user_id = auth.uid() or public.is_admin());
create policy colis_insert on public.colis for insert with check (
  public.is_admin()
  or (user_id = auth.uid() and statut = 'Colis enregistré' and poids_reel is null and volume_m3 is null
      and frais_fcfa is null and envoi_id is null and photo_reception_path is null));   -- un client ne peut pas se fixer un statut, un poids ou des frais
create policy colis_admin_update on public.colis for update using (public.is_admin()) with check (public.is_admin());
create policy colis_admin_delete on public.colis for delete using (public.is_admin());

create policy histo_select on public.historique_suivi for select using (
  public.is_admin() or exists (select 1 from public.colis c where c.id = colis_id and c.user_id = auth.uid()));
create policy histo_admin on public.historique_suivi for all using (public.is_admin()) with check (public.is_admin());

-- Demandes d'achat : le client crée et voit les siennes (et accepte/refuse son devis) ; l'administrateur chiffre
create policy achat_select on public.demandes_achat for select using (user_id = auth.uid() or public.is_admin());
create policy achat_insert on public.demandes_achat for insert with check (user_id = auth.uid() and statut = 'Nouvelle demande' and devis_fcfa is null and colis_id is null);
create policy achat_client_reply on public.demandes_achat for update
  using (user_id = auth.uid() and statut = 'Devis envoyé')
  with check (user_id = auth.uid() and statut in ('En attente de paiement','Devis refusé'));
create policy achat_admin on public.demandes_achat for all using (public.is_admin()) with check (public.is_admin());

-- Paiements : le client déclare (toujours « en attente ») ; seul l'administrateur confirme
create policy paie_select on public.paiements for select using (user_id = auth.uid() or public.is_admin());
create policy paie_insert on public.paiements for insert with check (
  public.is_admin() or (user_id = auth.uid() and statut = 'En attente de validation' and confirmed_by is null));
create policy paie_admin_update on public.paiements for update using (public.is_admin()) with check (public.is_admin());

-- Factures et notifications
create policy fact_select on public.factures for select using (user_id = auth.uid() or public.is_admin());
create policy fact_admin  on public.factures for all using (public.is_admin()) with check (public.is_admin());
create policy notif_select on public.notifications for select using (user_id = auth.uid() or public.is_admin());
create policy notif_mark_read on public.notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_admin on public.notifications for insert with check (public.is_admin());

-- ============ Stockage privé : photos de colis et preuves de paiement ============
-- Convention : le premier dossier du chemin est l'identifiant du client (ex. <user_id>/photo.jpg)
insert into storage.buckets (id, name, public) values
  ('colis-photos','colis-photos', false), ('preuves-paiement','preuves-paiement', false)
on conflict (id) do nothing;

create policy storage_own_or_admin_read on storage.objects for select to authenticated using (
  bucket_id in ('colis-photos','preuves-paiement')
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy storage_own_or_admin_write on storage.objects for insert to authenticated with check (
  bucket_id in ('colis-photos','preuves-paiement')
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ============ Suivi public par numéro de colis (sans compte, sans donnée personnelle) ============
-- Ne renvoie QUE : référence, mode, statut, dates des événements, référence et dates de l'expédition.
-- Jamais : nom, téléphone, description, fournisseur, poids, commentaires, photos.
-- À exposer via une fonction Edge avec limitation du nombre de requêtes pour éviter l'énumération des numéros.
create function public.suivi_public(p_ref text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'reference', c.id, 'mode', c.mode, 'statut', c.statut,
    'expedition', case when e.id is null then null else jsonb_build_object(
        'reference', e.reference, 'depart', e.date_depart, 'arrivee_estimee', e.date_arrivee_estimee) end,
    'evenements', coalesce((select jsonb_agg(jsonb_build_object('statut', h.statut, 'date', h.evenement_at)
                                             order by h.evenement_at)
                            from public.historique_suivi h where h.colis_id = c.id), '[]'::jsonb))
  from public.colis c left join public.envois e on e.id = c.envoi_id
  where upper(c.id) = upper(trim(p_ref))
$$;
grant execute on function public.suivi_public(text) to anon, authenticated;

-- =====================================================================
-- Logique côté serveur (ne dépend pas de l'interface) : historique, notifications, garde-fous
-- =====================================================================

-- Chaque colis créé reçoit automatiquement son premier événement de suivi
create function public.colis_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into historique_suivi (colis_id, statut, created_by) values (new.id, new.statut, auth.uid());
  -- colis enregistré directement à un stade avancé par l'administrateur (ex. reçu en Chine) : le client est prévenu
  if new.user_id is not null and new.statut <> 'Colis enregistré' then
    insert into notifications (user_id, type, message, ref, lien)
    values (new.user_id, 'suivi', 'Votre colis ' || new.id || ' : ' || new.statut || '.', new.id, 'suivi');
  end if;
  return new;
end $$;
create trigger colis_after_insert after insert on public.colis
  for each row execute function public.colis_after_insert();

-- Correction du poids : historisée et notifiée au client
create function public.colis_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.poids_reel is not null and new.poids_reel is distinct from old.poids_reel then
    new.poids_log := coalesce(old.poids_log, '[]'::jsonb) || jsonb_build_array(jsonb_build_object(
      'date', now(), 'ancien', old.poids_reel, 'nouveau', new.poids_reel, 'par', auth.uid()));
    if new.user_id is not null then
      insert into notifications (user_id, type, message, ref, lien)
      values (new.user_id, 'poids', 'Le poids de votre colis ' || new.id || ' a été mis à jour : ' || new.poids_reel || ' kg.', new.id, 'suivi');
    end if;
  end if;
  return new;
end $$;
create trigger colis_before_update before update on public.colis
  for each row execute function public.colis_before_update();

-- Changement de statut : un seul appel atomique (statut + événement daté + notification), réservé à l'administrateur
create function public.admin_set_statut(
  p_colis text, p_statut text, p_commentaire text default null,
  p_at timestamptz default now(), p_photo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid; v_old text; v_k int;
  v_msgs text[] := array[null,'a été reçu à l’entrepôt en Chine','a été pesé et contrôlé','est en préparation pour l’expédition',
    'a quitté la Chine','est en transit','est arrivé au Togo','est en cours de dédouanement','est disponible pour retrait','a été livré'];
begin
  if not public.is_admin() then raise exception 'Réservé à l''administrateur' using errcode = '42501'; end if;
  if p_at > now() + interval '1 minute' then raise exception 'La date de l''événement ne peut pas être dans le futur'; end if;
  v_k := array_position(public.colis_statuts(), p_statut);
  if v_k is null then raise exception 'Statut inconnu : %', p_statut; end if;
  select user_id, statut into v_user, v_old from colis where id = p_colis for update;
  if not found then raise exception 'Colis introuvable : %', p_colis; end if;
  update colis set statut = p_statut where id = p_colis;
  insert into historique_suivi (colis_id, statut, commentaire, evenement_at, photo_path, created_by)
  values (p_colis, p_statut, nullif(trim(p_commentaire), ''), p_at, p_photo, auth.uid());
  if v_user is not null then
    insert into notifications (user_id, type, message, ref, lien) values (v_user, 'suivi',
      case when v_old is distinct from p_statut and v_k > 1 then 'Votre colis ' || p_colis || ' ' || v_msgs[v_k] || '.'
           else 'Mise à jour de votre colis ' || p_colis || '.' end
      || coalesce(' ' || nullif(trim(p_commentaire), ''), ''), p_colis, 'suivi');
  end if;
end $$;
revoke execute on function public.admin_set_statut(text, text, text, timestamptz, text) from public, anon;
grant  execute on function public.admin_set_statut(text, text, text, timestamptz, text) to authenticated;

-- Paiements : confirmation tracée (qui, quand), jamais annulée en silence, client notifié
create function public.paiements_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.statut = 'Confirmé' and new.statut is distinct from old.statut then
    raise exception 'Un paiement confirmé ne peut pas être modifié';
  end if;
  if new.statut is distinct from old.statut and new.statut in ('Confirmé','Rejeté') then
    new.confirmed_by := auth.uid(); new.confirmed_at := now();
  end if;
  return new;
end $$;
create trigger paiements_before_update before update on public.paiements
  for each row execute function public.paiements_before_update();

create function public.paiements_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.statut is distinct from old.statut and new.statut in ('Confirmé','Rejeté') then
    insert into notifications (user_id, type, message, ref, lien) values (new.user_id, 'paiement',
      case when new.statut = 'Confirmé' then 'Votre paiement de ' || new.montant || ' FCFA (' || new.mode || ') est confirmé.'
           else 'Votre paiement de ' || new.montant || ' FCFA a été rejeté. Contactez Easy Express.' end, new.ref, 'compte');
  end if;
  return new;
end $$;
create trigger paiements_after_update after update on public.paiements
  for each row execute function public.paiements_after_update();

-- Garde-fous : un client ne peut modifier que ce qui le concerne
create function public.achat_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin()
     and (to_jsonb(new) - 'statut' - 'historique') is distinct from (to_jsonb(old) - 'statut' - 'historique') then
    raise exception 'Modification non autorisée';   -- le client ne peut ni changer le devis ni les produits
  end if;
  return new;
end $$;
create trigger achat_guard before update on public.demandes_achat
  for each row execute function public.achat_guard();

create function public.notif_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and (to_jsonb(new) - 'lu') is distinct from (to_jsonb(old) - 'lu') then
    raise exception 'Seul l''état « lu » peut être modifié';
  end if;
  return new;
end $$;
create trigger notif_guard before update on public.notifications
  for each row execute function public.notif_guard();

-- Vues pour l'interface
create view public.admin_stats with (security_invoker = true) as
select
  (select count(*) from public.profiles where role = 'client')                                         as clients,
  (select count(*) from public.colis)                                                                  as colis_total,
  (select count(*) from public.colis where statut = 'Colis enregistré')                                as en_attente_reception,
  (select count(*) from public.colis where statut in ('Colis expédié de Chine','Colis en transit'))    as en_transit,
  (select count(*) from public.colis where statut in ('Colis arrivé au Togo','Dédouanement en cours','Colis disponible','Colis livré')) as arrives_togo,
  (select count(*) from public.envois e where e.confirmed_at is not null
     and exists (select 1 from public.colis c where c.envoi_id = e.id and c.statut <> 'Colis livré'))   as expeditions_actives,
  (select count(*) from public.demandes_achat)                                                         as demandes_achat,
  (select count(*) from public.demandes_achat where statut = 'Nouvelle demande')                       as achats_a_chiffrer,
  (select count(*) from public.demandes_devis_fret where statut = 'Nouvelle demande')                  as devis_fret_nouveaux,
  (select count(*) from public.paiements where statut = 'En attente de validation')                    as paiements_en_attente,
  coalesce((select sum(montant) from public.paiements where statut = 'En attente de validation'), 0)   as montant_en_attente,
  coalesce((select sum(montant) from public.paiements where statut = 'Confirmé'), 0)                   as encaisse,
  coalesce((select sum(montant_fcfa) from public.factures), 0)                                         as facture
where public.is_admin();

-- Seul le numéro WhatsApp est public (page d'accueil) ; les autres réglages restent réservés aux comptes connectés
create view public.contact_public as select whatsapp from public.reglages where id = 1;
grant select on public.contact_public to anon, authenticated;

-- Index
create index colis_user_idx on public.colis (user_id);
create index colis_statut_idx on public.colis (statut);
create index colis_envoi_idx on public.colis (envoi_id);
create index histo_colis_idx on public.historique_suivi (colis_id, evenement_at);
create index notif_user_idx on public.notifications (user_id, lu, created_at desc);
create index paiements_user_idx on public.paiements (user_id);
create index achat_user_idx on public.demandes_achat (user_id);
