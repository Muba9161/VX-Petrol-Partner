import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { Toast, type ToastTone } from "./Toast";

interface ToastMessage {
  title: string;
  message?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show(title: string, message?: string, tone?: ToastTone): void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Lets any screen show the confirmation toast at the top of the app. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ToastMessage | null>(null);

  const show = useCallback((title: string, message?: string, tone: ToastTone = "success") => {
    setCurrent({ title, message, tone });
  }, []);
  const hide = useCallback(() => setCurrent(null), []);
  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <Toast
        visible={current !== null}
        title={current?.title ?? ""}
        message={current?.message}
        tone={current?.tone}
        onHide={hide}
      />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider.");
  return value;
}
