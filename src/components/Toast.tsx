import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
const Ctx = createContext<(m: string) => void>(() => {});
export const useToast = () => useContext(Ctx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState("");
  const show = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(""), 3000); }, []);
  return <Ctx.Provider value={show}>{children}{msg && <div className="toast" role="status">{msg}</div>}</Ctx.Provider>;
}
