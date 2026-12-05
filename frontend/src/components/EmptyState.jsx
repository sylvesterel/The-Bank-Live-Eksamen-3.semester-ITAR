export default function EmptyState({ children }) {
  return (
    <p className="border border-dashed border-muted bg-paper p-7 leading-relaxed text-muted normal-case">
      {children}
    </p>
  );
}
