import Button from './Button.jsx';
import Field from './Field.jsx';

// Ét felt ad gangen. onSave giver true, når værdien er gemt; ellers bliver formularen stående med fejlen.
export default function CorrectionForm({ label, defaultValue, onSave, onCancel }) {
  async function submit(event) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('value').trim();
    // Uændret er ikke en rettelse, så der oprettes ingen tom opgave til koordinatoren.
    if (value === defaultValue) onCancel();
    else await onSave(value);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Field
        label={`Ret ${label} til`}
        name="value"
        defaultValue={defaultValue}
        maxLength={2000}
        autoFocus
        // Escape fortryder feltet; panelet lukker kun, når intet felt er åbent.
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return;
          event.stopPropagation();
          onCancel();
        }}
      />
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          Gem <span aria-hidden="true">→</span>
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Annullér
        </Button>
      </div>
    </form>
  );
}
