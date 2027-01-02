import blocks from "../shared/blocks.module.css";
import { FuelStatusDemo } from "./FuelStatusDemo";
import styles from "./how-it-works.module.css";

const STEPS = [
  { title: "Register and add outlets", text: "Create the owner account, add your business and each outlet with its address." },
  { title: "Upload and get verified", text: "Follow your checklist and track every document from upload to approval." },
  { title: "Run it and go live", text: "Invite staff, keep fuel status current and switch on the public listing." },
];

export function HowItWorks() {
  return (
    <div className={`${blocks.section} ${styles.section}`} id="how">
      <div className={blocks.wrap}>
        <h2 className={`${blocks.heading} ${blocks.reveal}`}>From registration to live in three steps</h2>
        <FuelStatusDemo />
        <ol className={styles.steps}>
          {STEPS.map(({ title, text }, index) => (
            <li key={title} className={blocks.reveal}>
              <b>{index + 1}</b>
              <h3 className={blocks.subheading}>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
