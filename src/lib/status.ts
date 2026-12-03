/** Statuts d'un colis : doivent rester identiques à public.colis_statuts() dans la base. */
export const STATUTS = [
  "Colis enregistré", "Colis reçu à l’entrepôt en Chine", "Colis pesé et contrôlé", "Colis en préparation",
  "Colis expédié de Chine", "Colis en transit", "Colis arrivé au Togo", "Dédouanement en cours", "Colis disponible", "Colis livré",
] as const;
export const idx = (s: string) => STATUTS.indexOf(s as (typeof STATUTS)[number]);
export const enCours = (s: string) => idx(s) < 6;
export const auTogo = (s: string) => idx(s) >= 6;
