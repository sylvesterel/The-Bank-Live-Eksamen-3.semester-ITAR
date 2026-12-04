// Alert-farven som baggrund med sort tekst, fordi rød tekst på papir er for svag at læse.
export default function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="self-start bg-alert px-2 py-1 text-ink">
      {children}
    </p>
  );
}
