import { useId } from 'react';

export default function Field({ label, className = '', ...inputProps }) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-[11px] tracking-wider text-muted">
        {label}
      </label>
      <input
        id={id}
        className="border-0 border-b border-ink bg-transparent py-2.5 text-[15px]"
        {...inputProps}
      />
    </div>
  );
}
