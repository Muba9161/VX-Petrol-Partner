import blocks from "../shared/blocks.module.css";
import styles from "./questions.module.css";

const QUESTIONS = [
  { question: "Who checks my documents?", answer: "Software reads each file first. Then the details are confirmed with the registries and a reviewer signs off." },
  { question: "What can the public see?", answer: "Your location, fuel types, opening hours and fuel status with its time. Documents, staff records, PAN and KYC stay private." },
  { question: "Can I run more than one outlet?", answer: "Yes. Every outlet keeps its own address, team, papers and status under one owner account." },
  { question: "Do attendants need a computer?", answer: "No. Attendance, the daily checklist and the shift are on a simple phone screen." },
  { question: "What if nobody updates the fuel status?", answer: "After an hour it is shown as unconfirmed, so a driver never takes an old update as a fresh one." },
];

export function Questions() {
  return (
    <section className={blocks.section} id="faq">
      <div className={`${blocks.wrap} ${styles.layout}`}>
        <h2 className={`${blocks.heading} ${blocks.reveal}`}>Good questions</h2>
        <div>
          {QUESTIONS.map(({ question, answer }, index) => (
            <details key={question} open={index === 0}>
              <summary>
                {question}
                <i aria-hidden="true" />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
