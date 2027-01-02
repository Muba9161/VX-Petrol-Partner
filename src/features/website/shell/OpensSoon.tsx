"use client";

import { useEffect, useRef } from "react";
import blocks from "../shared/blocks.module.css";
import type { FamilySite } from "../shared/links";
import styles from "./opens-soon.module.css";

/** Shown when somebody opens a website of the family that is not live yet. */
export function OpensSoon({ site, onClose }: { site: FamilySite; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={styles.message} aria-labelledby="opens-soon-name" onClose={onClose}>
      <div>
        <small>Opens soon</small>
        <b id="opens-soon-name">VorldX {site.name}</b>
        <i />
        <p>This website is not open yet. Follow VorldX Saarthi on Instagram or YouTube and you will hear it there first.</p>
        <button type="button" className={`${blocks.button} ${styles.back}`} onClick={() => dialog.current?.close()}>
          Back to Eendhan
        </button>
      </div>
    </dialog>
  );
}
