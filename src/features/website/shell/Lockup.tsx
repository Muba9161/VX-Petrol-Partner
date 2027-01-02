import Image from "next/image";
import styles from "./lockup.module.css";

/** The logo place, the same on every website of the family. */
export function Lockup() {
  return (
    <a className={styles.lockup} href="#top">
      <span className={styles.tile}>
        <Image src="/assets/website/mark.webp" alt="" width={38} height={23} />
      </span>
      <span>
        <b>VorldX Eendhan</b>
        <small>A VorldX Saarthi product</small>
      </span>
    </a>
  );
}
