export const linkClass = 'cursor-pointer uppercase underline underline-offset-4 hover:bg-mint';

// Afvisning kræver en begrundelse, som går tilbage til den, der lavede rettelsen.
export default function RejectForm({ correction, onReject, onCancel }) {
  function submit(event) {
    event.preventDefault();
    onReject(correction.id, new FormData(event.currentTarget).get('reason').trim());
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-3">
      <input
        name="reason"
        aria-label={`Begrundelse for at afvise rettelsen af ${correction.label}`}
        placeholder="Begrundelse"
        required
        maxLength={500}
        // Kun mellemrum er ikke en begrundelse.
        pattern=".*\S.*"
        autoFocus
        className="min-w-40 border-0 border-b border-ink bg-transparent py-1"
      />
      <button type="submit" className={linkClass}>
        Afvis
      </button>
      <button type="button" className={linkClass} onClick={onCancel}>
        Annullér
      </button>
    </form>
  );
}
