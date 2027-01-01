/** Full-screen loading panel shown during the initial `connecting`
 *  phase. A simple pixel pulse animation (disabled under
 *  `prefers-reduced-motion`).
 */
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { COPY } from "./copy";

export function LoadingScreen() {
  const reduced = usePrefersReducedMotion();

  return (
    <div className="loading-screen" role="status" aria-busy="true">
      <div className={`loading-screen__art ${reduced ? "is-static" : ""}`} aria-hidden="true">
        <span className="pixel pixel--1" />
        <span className="pixel pixel--2" />
        <span className="pixel pixel--3" />
      </div>
      <p className="loading-screen__text">
        {COPY.subtitle} — connecting…
      </p>
    </div>
  );
}
