import { MODES, type ModeKey, type ModeTarif, type TarifData } from "./calc";

const LBL: Record<keyof ModeTarif, string> = { actif: "statut", prix: "prix", unite: "unité", minFact: "minimum de facturation", minQty: "quantité minimale", div: "diviseur volumétrique", delai: "délai" };
const show = (v: unknown) => (v === true ? "activé" : v === false ? "désactivé" : v === "" ? "—" : String(v));

/** Résumé lisible des différences entre deux versions de tarifs (historique). */
export function tarifDiff(a: TarifData, b: TarifData | null): string[] {
  if (!b) return ["Première version"];
  const out: string[] = [];
  for (const k of Object.keys(MODES) as ModeKey[])
    for (const f of Object.keys(LBL) as (keyof ModeTarif)[])
      if (String(a.modes[k][f]) !== String(b.modes[k][f])) out.push(`${MODES[k]} : ${LBL[f]} ${show(b.modes[k][f])} → ${show(a.modes[k][f])}`);
  if (JSON.stringify(a.frais) !== JSON.stringify(b.frais)) out.push("Frais supplémentaires modifiés");
  for (const [k, l] of [["dep", "Pays de départ"], ["dest", "Destinations"], ["ok", "Catégories autorisées"], ["ko", "Catégories interdites"]] as const)
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push(`${l} modifiées`);
  return out.length ? out : ["Aucun changement de valeur"];
}
