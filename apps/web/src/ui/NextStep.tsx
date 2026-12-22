import type { ReactNode } from 'react';

/** A ação mais útil agora, com um botão só. Usado no Início, no Plano do dia e no Conflito. */
export interface Step {
  icon: ReactNode;
  title: string;
  detail: string;
  label: string;
  run: () => void;
}
export const NextStep = ({ step, busy }: { step: Step; busy?: boolean }) => (
  <div className="next-step">
    <span className="next-step-ico">{step.icon}</span>
    <div className="grow">
      <b>{step.title}</b>
      <small>{step.detail}</small>
    </div>
    <button disabled={busy} onClick={step.run}>
      {step.label}
    </button>
  </div>
);
