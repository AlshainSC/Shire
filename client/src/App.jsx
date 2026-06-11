import { Routes, Route, Navigate } from 'react-router-dom';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ProjectLayout from './pages/ProjectLayout.jsx';
import BoardPage from './pages/BoardPage.jsx';
import BacklogPage from './pages/BacklogPage.jsx';
import TimelinePage from './pages/TimelinePage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<ProjectsPage />} />
      <Route path="/p/:projectId" element={<ProjectLayout />}>
        <Route index element={<Navigate to="board" replace />} />
        <Route path="board" element={<BoardPage />} />
        <Route path="backlog" element={<BacklogPage />} />
        <Route path="timeline" element={<TimelinePage />} />
      </Route>
    </Routes>
  );
}
