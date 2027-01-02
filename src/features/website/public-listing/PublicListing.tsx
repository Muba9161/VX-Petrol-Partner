import Image from "next/image";
import blocks from "../shared/blocks.module.css";
import styles from "./public-listing.module.css";

const RULES = [
  { title: "Shared", who: "Public", text: "Location, fuel types, opening hours and fuel status with its time." },
  { title: "Never shared", who: "Private", text: "Documents, staff records, PAN and KYC. They stay inside your account." },
  { title: "Always your choice", who: "Owner", text: "The listing goes live only after verification, with an active plan, when the owner switches it on." },
];

export function PublicListing() {
  return (
    <div className={styles.section} id="public">
      <div className={styles.text}>
        <h2 className={`${blocks.heading} ${blocks.reveal}`}>What the public sees</h2>
        <ul>
          {RULES.map(({ title, who, text }) => (
            <li key={title} className={blocks.reveal}>
              <div>
                <h3 className={blocks.subheading}>{title}</h3>
                <em>{who}</em>
              </div>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </div>
      <figure>
        <Image src="/assets/website/nozzle.webp" alt="A hand holding a yellow petrol nozzle in the tank of a car" width={1300} height={1028} sizes="(max-width: 960px) 100vw, 60vw" />
      </figure>
    </div>
  );
}
