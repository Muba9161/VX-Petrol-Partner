import { AuthLink } from "../auth/AuthLink";
import { Arrow } from "../shared/Arrow";
import blocks from "../shared/blocks.module.css";
import styles from "./closing.module.css";

export function Closing() {
  return (
    <div className={`${blocks.section} ${styles.section}`}>
      <div className={`${blocks.wrap} ${styles.layout}`}>
        <h2 className={`${blocks.heading} ${blocks.reveal}`}>Ready to bring your outlet online?</h2>
        <div className={blocks.actions}>
          <AuthLink mode="signup" className={blocks.button}>
            Create an account <Arrow />
          </AuthLink>
          <AuthLink mode="signin" className={`${blocks.button} ${styles.second}`}>
            Log in
          </AuthLink>
        </div>
      </div>
    </div>
  );
}
