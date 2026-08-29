import { Route, Routes } from 'react-router-dom';
import { NotFoundRoute, TestRoute } from './pages';

export default function App() {
  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-slate-950"
      >
        Skip to content
      </a>
      <Routes>
        <Route path="/" element={<TestRoute />} />
        <Route path="*" element={<NotFoundRoute />} />
      </Routes>
    </>
  );
}