import { Field } from './Field.tsx';

type Kind = 'natural' | 'organisation';
type Name = 'firstName' | 'lastName' | 'companyName' | 'email' | 'street' | 'postalCode' | 'city';

interface Props {
  kind: Kind;
  onKindChange: (kind: Kind) => void;
  initial?: Partial<Record<Name, string>>;
  fieldError: (name: Name) => string | undefined;
}

/** Shared first section of the member and contact forms. */
export function PersonFields({ kind, onKindChange, initial, fieldError }: Props) {
  return <>
    <div className="segmented" role="group" aria-label="Art">
      <button type="button" aria-pressed={kind === 'natural'} onClick={() => onKindChange('natural')}>Person</button>
      <button type="button" aria-pressed={kind === 'organisation'} onClick={() => onKindChange('organisation')}>Firma oder Verein</button>
    </div>
    {kind === 'natural' ? (
      <div className="form-row">
        <Field label="Vorname" name="firstName" defaultValue={initial?.firstName} autoComplete="off" autoFocus error={fieldError('firstName')} />
        <Field label="Nachname" name="lastName" defaultValue={initial?.lastName} autoComplete="off" required error={fieldError('lastName')} />
      </div>
    ) : (
      <Field label="Name der Firma oder des Vereins" name="companyName" defaultValue={initial?.companyName} required error={fieldError('companyName')} />
    )}
    <Field label="E-Mail" name="email" type="email" defaultValue={initial?.email} error={fieldError('email')} />
    <Field label="Straße und Hausnummer" name="street" defaultValue={initial?.street} error={fieldError('street')} />
    <div className="form-row">
      <Field label="PLZ" name="postalCode" defaultValue={initial?.postalCode} inputMode="numeric" error={fieldError('postalCode')} />
      <Field label="Ort" name="city" defaultValue={initial?.city} error={fieldError('city')} />
    </div>
  </>;
}
