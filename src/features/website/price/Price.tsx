import blocks from "../shared/blocks.module.css";
import { PRICES } from "../shared/prices";
import styles from "./price.module.css";

const OFFERS = [
  {
    title: "Every outlet",
    figure: PRICES.perOutlet,
    unit: "per outlet a month, plus GST",
    summary: "One price, the same for each outlet",
    points: ["All staff roles", "Verification and documents", "Shifts, checklists and machines", "Public listing"],
  },
  {
    title: "First 100 owners",
    figure: `${PRICES.foundingPercentOff}% off`,
    unit: `your first outlet, for ${PRICES.foundingMonths} months`,
    summary: "The founding offer",
    points: ["For the first 100 eligible owner accounts", "One founding place per owner"],
  },
];

export function Price() {
  return (
    <div className={`${blocks.section} ${styles.section}`} id="cost">
      <div className={blocks.wrap}>
        <h2 className={`${blocks.heading} ${blocks.reveal}`}>What Eendhan costs</h2>
        <ul className={styles.offers}>
          {OFFERS.map(({ title, figure, unit, summary, points }) => (
            <li key={title} className={blocks.reveal}>
              <h3 className={blocks.subheading}>{title}</h3>
              <b>{figure}</b>
              <small>{unit}</small>
              <p>{summary}</p>
              <ul>
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        <p className={styles.note}>GST is always shown before you pay.</p>
      </div>
    </div>
  );
}
