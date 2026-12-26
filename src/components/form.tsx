"use client";
import { useActionState, startTransition, type ReactNode } from "react";
import type { FormState } from "@/app/actions";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;

function Message({ state }: { state: FormState }) {
  if (!state) return null;
  return "error" in state
    ? <p className="message error" role="alert">{state.error}</p>
    : <p className="message ok" role="status">{state.ok}</p>;
}

/** Submits through onSubmit rather than `action`, because React clears `action` forms even when they return an error. */
export function ActionForm({ action, submit, className, children }: {
  action: Action; submit?: string; className?: string; children: ReactNode;
}) {
  const [state, run, pending] = useActionState(action, null);
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(fd));
      }}
    >
      <fieldset disabled={pending} className="contents">
        {children}
        <Message state={state} />
        {submit && <div className="actions"><button className="button">{submit}</button></div>}
      </fieldset>
    </form>
  );
}

/** A single button that runs an action, asking first when `confirm` is set. */
export function ActionButton({ action, children, confirm, className = "button quiet" }: {
  action: () => Promise<FormState>; children: ReactNode; confirm?: string; className?: string;
}) {
  const [state, run, pending] = useActionState<FormState>(() => action(), null);
  return (
    <>
      <button type="button" className={className} disabled={pending}
        onClick={() => { if (!confirm || window.confirm(confirm)) startTransition(() => run()); }}>
        {children}
      </button>
      <Message state={state} />
    </>
  );
}

export function PrintButton() {
  return <button type="button" className="button" onClick={() => window.print()}>Print or save PDF</button>;
}
