"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { TextArea, TextField } from "@/components/ui/Fields";
import { Modal } from "@/components/ui/Modal";
import { OWNER } from "@/data/session";
import { hasErrors, readForm } from "@/lib/validation";
import { useAppActions } from "@/state/AppStore";
import type { OutletId, Ticket } from "@/types/domain";
import { validateTicket, type TicketErrors } from "./ticket.validation";

/** Opens a maintenance ticket for one outlet. */
export function TicketDialog({ outletId, onClose }: { outletId: OutletId; onClose: () => void }) {
  const { dispatch, toast } = useAppActions();
  const [errors, setErrors] = useState<TicketErrors>({});

  const submit = (e: FormEvent<HTMLFormElement>, close: () => void) => {
    e.preventDefault();
    const value = readForm(e.currentTarget);
    const errs = validateTicket(value);
    setErrors(errs);
    if (hasErrors(errs)) return;
    const ticket: Ticket = { id: `t${Date.now()}`, outletId, title: value("title"), note: value("note") || `Reported by ${OWNER.name}`, status: "Open" };
    dispatch({ type: "addTicket", ticket });
    toast("Ticket opened", ticket.title);
    close();
  };

  return (
    <Modal title="New maintenance ticket" onClose={onClose}>
      {({ close }) => (
        <form onSubmit={(e) => submit(e, close)} noValidate className="flex flex-col gap-3.5">
          <TextField label="What needs attention?" name="title" placeholder="e.g. Dispenser 3 · hose crack" error={errors.title} />
          <TextArea label="Details" name="note" placeholder="Optional notes for the team" />
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" type="submit">Open ticket</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
