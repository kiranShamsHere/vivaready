import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LoaderPage from './pages/LoaderPage';
import HomePage from './pages/HomePage';
import Motion from './components/Motion';
import VivaPage from './pages/VivaPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LoaderPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/practice" element={<VivaPage />} />
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
      <Motion />
    </BrowserRouter>
  );
}
