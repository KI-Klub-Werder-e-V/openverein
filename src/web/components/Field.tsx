import { useId, type InputHTMLAttributes } from 'react';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

/** Always describe the control with the message that is actually visible. */
export function fieldFeedback(id: string, error?: string, hint?: string) {
  const messageId = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return {
    attributes: { 'aria-invalid': error ? true : undefined, 'aria-describedby': messageId },
    message: error
      ? <span id={messageId} className="error" role="alert">{error}</span>
      : hint && <span id={messageId} className="hint">{hint}</span>,
  };
}

export function Field({ label, hint, error, ...input }: Props) {
  const generated = useId();
  const id = input.id ?? generated;
  const feedback = fieldFeedback(id, error, hint);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input className="input" {...feedback.attributes} {...input} id={id} />
      {feedback.message}
    </div>
  );
}
