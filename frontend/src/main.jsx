import '@fontsource/dm-mono/400.css';
import '@fontsource/dm-mono/500.css';
import '@fontsource/inter-tight/500.css';
import '@fontsource/inter-tight/600.css';
import '@fontsource/inter-tight/700.css';
import '@fontsource/inter-tight/800.css';
import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import RequireUser from './auth/RequireUser.jsx';
import Layout from './components/Layout.jsx';
import AnswerLinkPage from './pages/AnswerLinkPage.jsx';
import ArtistEditPage from './pages/ArtistEditPage.jsx';
import ArtistImportPage from './pages/ArtistImportPage.jsx';
import ArtistPage from './pages/ArtistPage.jsx';
import ArtistsPage from './pages/ArtistsPage.jsx';
import CheckupPage from './pages/CheckupPage.jsx';
import CorrectionsPage from './pages/CorrectionsPage.jsx';
import EmployeesPage from './pages/EmployeesPage.jsx';
import FreelancerEditPage from './pages/FreelancerEditPage.jsx';
import FreelancerPage from './pages/FreelancerPage.jsx';
import FreelancersPage from './pages/FreelancersPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MyShowsPage from './pages/MyShowsPage.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import PrintPage from './pages/PrintPage.jsx';
import RoundHistoryPage from './pages/RoundHistoryPage.jsx';
import RoundPage from './pages/RoundPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import ShowImportPage from './pages/ShowImportPage.jsx';
import ShowPage from './pages/ShowPage.jsx';
import ShowsPage from './pages/ShowsPage.jsx';
import StaffingAnswersPage from './pages/StaffingAnswersPage.jsx';
import StaffingListPage from './pages/StaffingListPage.jsx';
import StaffingPage from './pages/StaffingPage.jsx';
import TasksPage from './pages/TasksPage.jsx';

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  // Mailens svar-link virker uden login; tokenet er adgangen (003 FR-028)
  { path: '/svar/:token', element: <AnswerLinkPage /> },
  {
    element: <RequireUser kind="employee" />,
    children: [
      // Uden menu, så kun tourplanen kommer på papiret (005 FR-005)
      { path: '/print/:artistId', element: <PrintPage /> },
      {
        path: '/',
        element: <Layout />,
        children: [
          { index: true, element: <OverviewPage /> },
          { path: 'runde', element: <RoundPage /> },
          { path: 'runde/historik', element: <RoundHistoryPage /> },
          { path: 'artister', element: <ArtistsPage /> },
          { path: 'artister/import', element: <ArtistImportPage /> },
          { path: 'artister/:id', element: <ArtistPage /> },
          { path: 'artister/:id/rediger', element: <ArtistEditPage /> },
          { path: 'freelancere', element: <FreelancersPage /> },
          { path: 'freelancere/:id', element: <FreelancerPage /> },
          { path: 'freelancere/:id/rediger', element: <FreelancerEditPage /> },
          { path: 'shows', element: <ShowsPage /> },
          { path: 'shows/import', element: <ShowImportPage /> },
          { path: 'shows/:id', element: <ShowPage /> },
          { path: 'opgaver', element: <TasksPage /> },
          { path: 'opgaver/godkend', element: <Navigate to="/runde" replace /> },
          { path: 'opgaver/ret', element: <CorrectionsPage /> },
          { path: 'opgaver/tjek-up/:artistId', element: <CheckupPage /> },
          { path: 'bemanding', element: <StaffingListPage /> },
          { path: 'bemanding/svar', element: <StaffingAnswersPage /> },
          { path: 'bemanding/:artistId', element: <StaffingPage /> },
          {
            element: <RequireUser kind="employee" role="admin" />,
            children: [
              { path: 'medarbejdere', element: <EmployeesPage /> },
              { path: 'indstillinger', element: <SettingsPage /> },
            ],
          },
        ],
      },
    ],
  },
  {
    element: <RequireUser kind="freelancer" />,
    children: [
      { path: '/mine-shows', element: <MyShowsPage /> },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
