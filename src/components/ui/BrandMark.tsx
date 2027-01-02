import Image from "next/image";
import Link from "next/link";
import styles from "./brand-mark.module.css";

/** The VorldX mark in its own colours, always on a white tile. */
export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <span className={styles.tile} style={{ height: size }}>
      <Image src="/assets/website/mark.webp" alt="" width={38} height={23} />
    </span>
  );
}

export function Brand({ sub, href }: { sub: string; href: string }) {
  return (
    <Link href={href} className={styles.brand}>
      <BrandMark />
      <span>
        <b>VorldX Eendhan</b>
        <small>{sub}</small>
      </span>
    </Link>
  );
}
