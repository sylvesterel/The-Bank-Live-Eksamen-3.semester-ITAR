export default function Tabs({ label, tabs, value, onChange }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-7 border-b border-soft">
      {tabs.map((tab) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(tab.id)}
            className={`-mb-px cursor-pointer border-b-2 pb-2.5 uppercase ${selected ? 'border-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
