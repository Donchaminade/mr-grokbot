import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import { PageLoader } from './components/Loader'

const Astuces = lazy(() => import('./pages/Astuces'))
const AstuceDetail = lazy(() => import('./pages/AstuceDetail'))
const Formations = lazy(() => import('./pages/Formations'))
const FormationDetail = lazy(() => import('./pages/FormationDetail'))
const MesInscriptions = lazy(() => import('./pages/MesInscriptions'))
const Account = lazy(() => import('./pages/Account'))
const AdminApp = lazy(() => import('./admin/AdminApp'))
const About = lazy(() => import('./pages/About'))
const Faq = lazy(() => import('./pages/Faq'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })))
const Signup = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Signup })))
const ForgotPassword = lazy(() => import('./pages/Auth').then((m) => ({ default: m.ForgotPassword })))
const ResetPassword = lazy(() => import('./pages/Auth').then((m) => ({ default: m.ResetPassword })))
const VerifyEmail = lazy(() => import('./pages/Auth').then((m) => ({ default: m.VerifyEmail })))
const NewsletterConfirm = lazy(() => import('./pages/Auth').then((m) => ({ default: m.NewsletterConfirm })))
const NewsletterUnsubscribe = lazy(() => import('./pages/Auth').then((m) => ({ default: m.NewsletterUnsubscribe })))

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="admin/*" element={<AdminApp />} />
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="astuces" element={<Astuces />} />
          <Route path="astuces/:slug" element={<AstuceDetail />} />
          <Route path="formations" element={<Formations />} />
          <Route path="formations/:slug" element={<FormationDetail />} />
          <Route path="mes-inscriptions" element={<MesInscriptions />} />
          <Route path="compte" element={<Account />} />
          <Route path="connexion" element={<Login />} />
          <Route path="creer-un-compte" element={<Signup />} />
          <Route path="mot-de-passe-oublie" element={<ForgotPassword />} />
          <Route path="reinitialiser-mot-de-passe" element={<ResetPassword />} />
          <Route path="verification-email" element={<VerifyEmail />} />
          <Route path="newsletter/confirmation" element={<NewsletterConfirm />} />
          <Route path="newsletter/desinscription" element={<NewsletterUnsubscribe />} />
          <Route path="a-propos" element={<About />} />
          <Route path="faq" element={<Faq />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
