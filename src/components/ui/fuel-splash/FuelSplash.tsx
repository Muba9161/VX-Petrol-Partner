import type { Ref } from "react";
import styles from "./fuel-splash.module.css";

/**
 * A drop falls and fills the name with fuel, then the fuel floods the screen
 * and leaves. It plays by itself in the stylesheet, so it can never trap a
 * page. The element around it sets --splash-time, the moment of the flood.
 */
export function FuelSplash({ ref, skipped = false }: { ref?: Ref<HTMLDivElement>; skipped?: boolean }) {
  return (
    <div ref={ref} className={skipped ? `${styles.splash} ${styles.skipped}` : styles.splash} aria-hidden="true">
      <svg className={styles.drop} viewBox="0 0 30 42">
        <path d="M15 0c7 12 13 18 13 27a13 13 0 0 1-26 0C2 18 8 12 15 0z" />
      </svg>
      <span className={styles.ripple} />
      <span className={styles.ripple} />
      <b className={styles.name} data-name="eendhan">
        eendhan
      </b>
      <small className={styles.family}>A VorldX Saarthi product</small>
      <span className={styles.flood} />
    </div>
  );
}
