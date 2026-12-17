import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import "@fontsource-variable/inter";
import "../assets/style.css";
import { Provider } from "../context/Auth";
import Sign from "../pages/Sign";
import Shell from "../layouts/Shell";
import { Projects, Detail, Overview } from "../pages/Projects";
import { Rules, Config } from "../pages/Config";
import { Workspace } from "../pages/Analysis";
const Dashboard = lazy(() => import("../pages/Dashboard")),
  Dependencies = lazy(() => import("../pages/Dependencies"));
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Provider>
      <Suspense fallback="Loading…">
        <Routes>
          <Route path="/login" element={<Sign key="login" />} />
          <Route path="/register" element={<Sign key="register" register />} />
          <Route element={<Shell />}>
            <Route index element={<Dashboard />} />
            <Route path="projects" element={<Projects />} />
            <Route path="projects/:id" element={<Detail />}>
              <Route index element={<Overview />} />
              <Route path="architecture" element={<Config />} />
              <Route path="rules" element={<Rules />} />
              <Route path="dependencies" element={<Dependencies />} />
              <Route path="analysis" element={<Workspace />} />
              <Route path="violations" element={<Workspace reports />} />
            </Route>
            <Route path="analysis" element={<Workspace />} />
            <Route path="violations" element={<Workspace reports />} />
            <Route path="recommendations" element={<Workspace reports ai />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </Provider>
  </BrowserRouter>,
);
