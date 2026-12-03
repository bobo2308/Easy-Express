/**
 * Calculateur de fret. Aucun tarif n'est écrit ici : tout vient de la version de tarifs en vigueur (table tarif_versions).
 * Les montants sont arrondis au FCFA ligne par ligne, pour que le total affiché soit exactement la somme des lignes.
 */
export type ModeKey = "air" | "airg" | "mer" | "merg";
export const MODES: Record<ModeKey, string> = { air: "Transport aérien", airg: "Groupage aérien", mer: "Transport maritime", merg: "Groupage maritime" };

export interface ModeTarif { actif: boolean; prix: string; unite: "kg" | "m3"; minFact: string; minQty: string; div: string; delai: string }
export interface FraisSupp { nom: string; type: "fixe" | "pct"; val: string }
export interface TarifData { modes: Record<ModeKey, ModeTarif>; frais: FraisSupp[]; dep: string[]; dest: string[]; ok: string[]; ko: string[] }

const mode0 = (unite: "kg" | "m3"): ModeTarif => ({ actif: true, prix: "", unite, minFact: "", minQty: "", div: "", delai: "" });
export const TARIF_VIDE: TarifData = {
  modes: { air: mode0("kg"), airg: mode0("kg"), mer: mode0("m3"), merg: mode0("m3") },
  frais: [], dep: ["Chine"], dest: ["Togo"], ok: [], ko: [],
};

export interface CalcInput { mode: ModeKey; dep: string; dest: string; kg: string; L: string; W: string; H: string; nb: string; cat: string }
export interface CalcError { ok: false; err: string; soft?: boolean; contact?: boolean }
export interface FretLines {
  unit: "kg" | "m3"; prix: number; delai: string;
  volW: number; taxable: number; volCh: number; minQ: boolean; fret: number; minF: boolean;
  fees: { nom: string; pct: number; montant: number }[]; total: number;
}
export type FretOutcome = ({ ok: true } & FretLines) | CalcError;
export interface CalcResult extends FretLines { ok: true; label: string; kg: number; vol: number; n: number; warn: string[]; du: string }
export type CalcOutcome = CalcResult | CalcError;

const n = (s: string | number | undefined) => { const v = Number(s); return Number.isFinite(v) ? v : 0; };

/** Prix pour un poids (kg) et/ou un volume (m³) donnés. Sert au calculateur et aux frais des expéditions groupées. */
export function fretCalc(t: TarifData, mode: ModeKey, kg: number, vol: number): FretOutcome {
  const m = t.modes[mode];
  if (!m || !m.actif) return { ok: false, err: "Ce mode de transport n’est pas disponible actuellement." };
  if (m.prix === "" || Number.isNaN(Number(m.prix))) return { ok: false, err: "Le tarif de ce mode n’est pas encore communiqué. Contactez Easy Express pour un devis.", contact: true };
  const r: FretLines = { unit: m.unite, prix: Number(m.prix), delai: m.delai, volW: 0, taxable: 0, volCh: 0, minQ: false, fret: 0, minF: false, fees: [], total: 0 };
  let q: number;
  if (m.unite === "kg") {
    if (!(kg > 0)) return { ok: false, err: "Indiquez le poids en kilogrammes.", soft: true };
    const dv = n(m.div);
    r.volW = dv && vol > 0 ? (vol * 1e6) / dv : 0;          // poids volumétrique (cm³ par kg défini par l'administrateur)
    r.taxable = Math.max(kg, r.volW);                        // poids taxable = le plus élevé des deux
    if (n(m.minQty) > r.taxable) { r.taxable = n(m.minQty); r.minQ = true; }
    q = r.taxable;
  } else {
    if (!(vol > 0)) return { ok: false, err: "Indiquez la longueur, la largeur et la hauteur pour calculer le volume.", soft: true };
    r.volCh = vol;
    if (n(m.minQty) > vol) { r.volCh = n(m.minQty); r.minQ = true; }
    q = r.volCh;
  }
  let f = Math.round(q * r.prix);
  if (n(m.minFact) > f) { f = Math.round(n(m.minFact)); r.minF = true; }
  r.fret = f;
  for (const x of t.frais) {
    const v = n(x.val);
    if (!v) continue;
    r.fees.push({ nom: x.nom, pct: x.type === "pct" ? v : 0, montant: x.type === "pct" ? Math.round((f * v) / 100) : Math.round(v) });
  }
  r.total = r.fret + r.fees.reduce((a, x) => a + x.montant, 0);
  return { ok: true, ...r };
}

export function calc(t: TarifData, effectiveDate: string, i: CalcInput): CalcOutcome {
  const m = t.modes[i.mode];
  if (!m || !m.actif) return { ok: false, err: "Ce mode de transport n’est pas disponible actuellement." };
  if (!t.dep.includes(i.dep) || !t.dest.includes(i.dest)) return { ok: false, err: "Cette liaison n’est pas desservie actuellement." };
  const cat = i.cat.trim();
  const ko = t.ko.find((c) => c.toLowerCase() === cat.toLowerCase());
  if (cat && ko) return { ok: false, err: `La marchandise « ${ko} » n’est pas acceptée.` };
  const nb = Math.max(1, Math.floor(n(i.nb)) || 1), kg = n(i.kg), L = n(i.L), W = n(i.W), H = n(i.H);
  const vol = L > 0 && W > 0 && H > 0 ? ((L * W * H) / 1e6) * nb : 0;
  const x = fretCalc(t, i.mode, kg, vol);
  if (!x.ok) return x;
  const warn: string[] = [];
  if (cat && t.ok.length && !t.ok.some((c) => c.toLowerCase() === cat.toLowerCase()))
    warn.push("Cette catégorie n’est pas dans la liste habituelle : sa prise en charge sera vérifiée par Easy Express.");
  return { ...x, label: MODES[i.mode], kg, vol, n: nb, warn, du: effectiveDate };
}
