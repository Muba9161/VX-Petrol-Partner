import blocks from "../shared/blocks.module.css";
import styles from "./features.module.css";

const FEATURES = [
  { title: "Document checklist", text: "A list made for your business type, your oil company and your licences. You see only the papers you need." },
  { title: "Verification", text: "Software reads each file, registries confirm the details and a reviewer signs off. Oil company, PESO and Legal Metrology papers are never passed by software alone." },
  { title: "Fuel status", text: "Mark petrol and diesel as available, limited or unavailable. Every update carries its time, and after an hour it is shown as unconfirmed." },
  { title: "Team and roles", text: "Invite staff by role. Each person sees only the outlet and the work that is theirs." },
  { title: "Shifts and leave", text: "Plan shifts, mark attendance and approve leave in one place." },
  { title: "Daily checklists", text: "Attendants finish the day’s checks on their own phone." },
  { title: "Machines", text: "An equipment list for every outlet, with maintenance tickets from report to repair." },
  { title: "Many outlets", text: "Each outlet keeps its own address, team, papers and status under one owner account." },
  { title: "Public listing", text: "Once verified and switched on, drivers can find your outlet on the map with its location, fuel types, hours and timed status." },
];

export function Features() {
  return (
    <div className={blocks.section} id="does">
      <div className={blocks.wrap}>
        <div className={styles.head}>
          <h2 className={`${blocks.heading} ${blocks.reveal}`}>What Eendhan does</h2>
          <p className={blocks.reveal}>The paperwork, the people and the pump, one outlet at a time or many together.</p>
        </div>
        <ul className={styles.list}>
          {FEATURES.map(({ title, text }) => (
            <li key={title} className={blocks.reveal}>
              <h3 className={blocks.subheading}>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
