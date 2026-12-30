import { Button, Icon } from '@mimir/ui';
import { useId, useState } from 'react';
import { t } from '../../i18n.ts';

export function Password({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{t.password}</label>
      <input
        id={id}
        type="password"
        autoComplete="current-password"
        value={value}
        maxLength={256}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

export function Check({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Shown before anything secret is sent to an address without encryption. */
export function PlainWarning({ accepted, onChange }: { accepted: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="plain-warning">
      <strong>
        <Icon name="alert" size={18} /> {t.plainTitle}
      </strong>
      <p>{t.plainWarning}</p>
      <Check label={t.plainAccept} checked={accepted} onChange={onChange} />
    </div>
  );
}

/** A step that cannot be undone asks once more, in place. */
export function ConfirmButton({ label, onConfirm, name }: { label: string; onConfirm: () => void; name?: string }) {
  const [asking, setAsking] = useState(false);
  return asking ? (
    <span className="toolbar">
      <Button kind="ghost" onClick={() => setAsking(false)}>
        {t.cancel}
      </Button>
      <Button
        kind="danger"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        {t.confirm}
      </Button>
    </span>
  ) : (
    <Button kind="ghost" aria-label={name} onClick={() => setAsking(true)}>
      {label}
    </Button>
  );
}
