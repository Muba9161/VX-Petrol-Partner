"use client";

import { useState } from "react";
import styles from "./fuel-status-demo.module.css";

const STATUSES = ["Available", "Limited", "Unavailable"] as const;
type Status = (typeof STATUSES)[number];

/** After this an update no longer counts as fresh, in the product and here. */
const UNCONFIRMED_AFTER_MINUTES = 60;

interface Report {
  fuel: string;
  status: Status;
  minutesAgo: number;
}

const EXAMPLE: Report[] = [
  { fuel: "Petrol", status: "Available", minutesAgo: 3 },
  { fuel: "Diesel", status: "Limited", minutesAgo: 74 },
];

function age(minutes: number): string {
  if (minutes === 0) return "Updated just now";
  return minutes > UNCONFIRMED_AFTER_MINUTES ? `Reported ${minutes} min ago, now unconfirmed` : `Reported ${minutes} min ago`;
}

/** A fuel status to try. It is an example and is sent nowhere. */
export function FuelStatusDemo() {
  const [reports, setReports] = useState(EXAMPLE);
  const report = (fuel: string, status: Status) =>
    setReports((all) => all.map((entry) => (entry.fuel === fuel ? { fuel, status, minutesAgo: 0 } : entry)));

  return (
    <figure className={styles.demo} aria-label="Try a fuel status update">
      <figcaption>
        <span>Try it</span>
        <b>Change the status the way an attendant would</b>
      </figcaption>
      {reports.map(({ fuel, status, minutesAgo }) => (
        <div key={fuel} className={styles.fuel}>
          <b>{fuel}</b>
          <div className={styles.choices} role="group" aria-label={fuel}>
            {STATUSES.map((choice) => (
              <button key={choice} type="button" data-status={choice} aria-pressed={choice === status} onClick={() => report(fuel, choice)}>
                {choice}
              </button>
            ))}
          </div>
          <span aria-live="polite">{age(minutesAgo)}</span>
        </div>
      ))}
    </figure>
  );
}
