import '@fontsource-variable/manrope/wght.css';
import './styles/base.css';
import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom';
import { DEMO } from './lib/env.ts';
import { Home } from './pages/Home.tsx';
import { ProjectPage } from './pages/Project.tsx';
import { NotFound, Work } from './pages/Work.tsx';
import { PublicLayout } from './Public.tsx';

const Admin = lazy(() => import('./admin/Admin.tsx'));

const routes: RouteObject[] = [
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/work', element: <Work /> },
      { path: '/work/:slug', element: <ProjectPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  ...(DEMO ? [] : [{ path: '/admin/*', element: <Suspense><Admin /></Suspense> }]),
];

const router = DEMO ? createMemoryRouter(routes) : createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
