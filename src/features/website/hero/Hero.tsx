import Image from "next/image";
import type { CSSProperties } from "react";
import { AuthLink } from "../auth/AuthLink";
import { Arrow } from "../shared/Arrow";
import blocks from "../shared/blocks.module.css";
import { PRICES } from "../shared/prices";
import styles from "./hero.module.css";

const NAME = "eendhan";

export function Hero() {
  return (
    <section className={styles.hero}>
      <h1 aria-label="Eendhan">
        {[...NAME].map((letter, index) => (
          <span key={index} aria-hidden="true" style={{ "--index": index } as CSSProperties}>
            {letter}
          </span>
        ))}
      </h1>
      <div className={styles.row}>
        <p>Runs your petrol pump, from the first document to the evening shift.</p>
        <AuthLink mode="signup" className={`${blocks.button} ${styles.join}`}>
          Create an account <Arrow />
        </AuthLink>
        <p>
          {PRICES.perOutlet} per outlet a month plus GST. The first 100 owners pay half for {PRICES.foundingMonths} months.
        </p>
      </div>
      <figure>
        <Image
          src="/assets/website/station.webp"
          alt="An Indian petrol pump at dusk with its canopy lights on, two attendants in yellow shirts and a motorcycle"
          width={1900}
          height={906}
          sizes="(max-width: 620px) 235vw, 98vw"
          preload
        />
      </figure>
    </section>
  );
}
