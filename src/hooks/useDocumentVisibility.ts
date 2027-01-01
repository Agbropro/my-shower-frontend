/** Track `document.visibilityState`. Returns `true` when the document
 *  is visible, `false` when hidden. Pauses polling when hidden. */
import { useEffect, useState } from "react";

export function useDocumentVisibility(): boolean {
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof document === "undefined") return true;
    return !document.hidden;
  });

  useEffect(() => {
    const handler = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, []);

  return visible;
}
