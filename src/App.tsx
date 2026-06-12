import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import Home from "@/pages/Home";

const PdfExport = lazy(() => import("./pages/PdfExport"));

export default function App() {
  return (
    <Router>
      <Suspense fallback={<div className="min-h-screen bg-slate-950 px-6 py-10 text-sm text-slate-200">正在加载页面...</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/pdf-export" element={<PdfExport />} />
        </Routes>
      </Suspense>
    </Router>
  );
}
