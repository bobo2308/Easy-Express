const nf = (x: number, dg = 0) => x.toLocaleString("fr-FR", { maximumFractionDigits: dg });
export const fc = (n: number | null | undefined) => (n == null ? "—" : `${nf(Math.round(n))} FCFA`);
export const num = (x: number, dg = 2) => nf(x, dg);
export const fd = (iso: string) => new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
export const fdd = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
/** Valeur d'un <input type="datetime-local"> à l'instant présent (heure locale). */
export const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
