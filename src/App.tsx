import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'

const Astuces = lazy(() => import('./pages/Astuces'))
const AstuceDetail = lazy(() => import('./pages/AstuceDetail'))
const Formations = lazy(() => import('./pages/Formations'))
const FormationDetail = lazy(() => import('./pages/FormationDetail'))
const MesInscriptions = lazy(() => import('./pages/MesInscriptions'))
const Admin = lazy(() => import('./pages/Admin'))
const About = lazy(() => import('./pages/About'))
const Faq = lazy(() => import('./pages/Faq'))
const NotFound = lazy(() => import('./pages/NotFound'))

export default function App() {
  return (
    <Suspense fallback={<div className="min-h-[60vh]" aria-hidden="true" />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="astuces" element={<Astuces />} />
          <Route path="astuces/:slug" element={<AstuceDetail />} />
          <Route path="formations" element={<Formations />} />
          <Route path="formations/:slug" element={<FormationDetail />} />
          <Route path="mes-inscriptions" element={<MesInscriptions />} />
          <Route path="admin" element={<Admin />} />
          <Route path="a-propos" element={<About />} />
          <Route path="faq" element={<Faq />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
