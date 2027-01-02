import Image from "next/image";
import { AuthLink } from "../auth/AuthLink";
import { Arrow } from "../shared/Arrow";
import blocks from "../shared/blocks.module.css";
import styles from "./introduction.module.css";

export function Introduction() {
  return (
    <section className={styles.introduction}>
      <figure>
        <Image
          src="/assets/website/worker.webp"
          alt="A petrol pump attendant in a yellow shirt and cap filling a motorcycle at night"
          width={1500}
          height={895}
          sizes="(max-width: 960px) 140vw, 75vw"
        />
      </figure>
      <div>
        <p className={`${styles.lead} ${blocks.reveal}`}>
          Eendhan is for petrol pump owners and the people who work there. It takes an outlet from its first document to its
          evening shift, and keeps fuel status honest for the public.
        </p>
        <div className={blocks.actions}>
          <AuthLink mode="signup" className={blocks.button}>
            Create an account <Arrow />
          </AuthLink>
          <p>
            Have an account? <AuthLink mode="signin">Log in</AuthLink>
          </p>
        </div>
      </div>
    </section>
  );
}
