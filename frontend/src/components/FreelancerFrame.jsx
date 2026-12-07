import Logo from './Logo.jsx';

// Freelancerens sider: sort topbjælke med logo og indholdet under, uden medarbejdernes menu. right er fx navn og log ud.
export default function FreelancerFrame({ right, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex flex-wrap items-center justify-between gap-4 bg-ink px-5 py-4 text-paper lg:px-12">
        <Logo className="-ml-5 w-52 lg:-ml-12" />
        {right}
      </header>
      <main className="flex flex-col gap-7 px-5 pt-5 pb-20 lg:px-12">{children}</main>
    </div>
  );
}
