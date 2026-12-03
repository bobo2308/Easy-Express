import { describe, expect, it } from "vitest";
import { calc, fretCalc, TARIF_VIDE, type CalcInput, type TarifData } from "./calc";

// Tarifs d'ESSAI uniquement pour ces tests : ils ne sont écrits nulle part dans l'application.
const T: TarifData = structuredClone(TARIF_VIDE);
T.modes.air.prix = "5000"; T.modes.air.div = "6000";
T.modes.airg.prix = "4500";
T.modes.mer.prix = "150000"; T.modes.mer.minFact = "20000";
T.modes.merg.prix = "120000";
T.frais = [{ nom: "Frais de dossier", type: "fixe", val: "5000" }, { nom: "Assurance", type: "pct", val: "2" }];
T.ko = ["Armes"]; T.ok = ["Vêtements"];
const base: CalcInput = { mode: "air", dep: "Chine", dest: "Togo", kg: "", L: "", W: "", H: "", nb: "1", cat: "" };
const run = (o: Partial<CalcInput>) => calc(T, "2026-01-01", { ...base, ...o });

describe("calculateur de fret", () => {
  it("130 kg aérien : 650 000 + 5 000 + 2 % = 668 000 FCFA (aucune limite de poids)", () => {
    const r = run({ kg: "130" });
    expect(r.ok && r.fret).toBe(650000);
    expect(r.ok && r.total).toBe(668000);
  });
  it("poids volumétrique supérieur au poids réel → poids taxable", () => {
    const r = run({ kg: "130", L: "100", W: "80", H: "80", nb: "2" });
    expect(r.ok && r.volW).toBeCloseTo(213.333, 2);
    expect(r.ok && r.taxable).toBeCloseTo(213.333, 2);
    expect(r.ok && r.fret).toBe(Math.round((213.3333333 * 5000)));
  });
  it("groupage aérien 40 kg × 4 500 = 180 000", () => { const r = run({ mode: "airg", kg: "40" }); expect(r.ok && r.fret).toBe(180000); });
  it("maritime : 3 colis de 1 m³ = 3 m³ × 150 000", () => { const r = run({ mode: "mer", L: "100", W: "100", H: "100", nb: "3" }); expect(r.ok && r.vol).toBe(3); expect(r.ok && r.fret).toBe(450000); });
  it("minimum de facturation maritime", () => { const r = run({ mode: "mer", L: "20", W: "20", H: "20" }); expect(r.ok && r.fret).toBe(20000); expect(r.ok && r.minF).toBe(true); });
  it("groupage maritime : 1,25 m³ × 120 000 = 150 000", () => { const r = run({ mode: "merg", L: "50", W: "50", H: "50", nb: "10" }); expect(r.ok && r.fret).toBe(150000); });
  it("le total est exactement la somme des lignes", () => { const r = run({ kg: "37.3" }); if (!r.ok) throw new Error("attendu ok"); expect(r.total).toBe(r.fret + r.fees.reduce((a, f) => a + f.montant, 0)); });
  it("demande les informations manquantes", () => { expect(run({}).ok).toBe(false); expect(run({ mode: "mer", kg: "50" })).toMatchObject({ ok: false, soft: true }); });
  it("refuse une catégorie interdite, avertit pour une catégorie inconnue", () => {
    expect(run({ kg: "10", cat: "armes" })).toMatchObject({ ok: false });
    const r = run({ kg: "10", cat: "Meubles" }); expect(r.ok && r.warn.length).toBe(1);
  });
  it("refuse une destination non desservie et un mode désactivé", () => {
    expect(run({ kg: "10", dest: "Ghana" })).toMatchObject({ ok: false });
    const t2 = structuredClone(T); t2.modes.airg.actif = false;
    expect(calc(t2, "x", { ...base, mode: "airg", kg: "10" })).toMatchObject({ ok: false });
  });
  it("tarif non renseigné : aucun montant inventé", () => {
    expect(calc(TARIF_VIDE, "x", { ...base, kg: "10" })).toMatchObject({ ok: false, contact: true });
  });
  it("fretCalc sert aussi aux expéditions groupées (frais par client)", () => {
    const r = fretCalc(T, "airg", 15, 0); expect(r.ok && r.total).toBe(73850);   // 15 × 4 500 + 5 000 + 2 %
  });
});
