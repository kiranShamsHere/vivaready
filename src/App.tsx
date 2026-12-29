import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LoaderPage from './pages/LoaderPage';
import HomePage from './pages/HomePage';
import VoiceDock from './components/VoiceDock';
import PracticePage from './pages/PracticePage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoaderPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/practice" element={<PracticePage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      <VoiceDock />
    </BrowserRouter>
  );
}
