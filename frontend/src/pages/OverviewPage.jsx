import EmptyState from '../components/EmptyState.jsx';
import PageHead from '../components/PageHead.jsx';

export default function OverviewPage() {
  return (
    <>
      <PageHead title="Overblik" num="/01" />
      <EmptyState>Her kommer shows, tourplaner og opgaver. Det bygges i de næste features.</EmptyState>
    </>
  );
}
