import React, { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Anchor, Bell, ChevronDown, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Search, Ship, Users as UsersIcon, X } from 'lucide-react'
import '@fontsource/manrope/latin-700.css'
import '@fontsource/manrope/latin-800.css'
import '@fontsource/dm-sans/latin-400.css'
import '@fontsource/dm-sans/latin-500.css'
import '@fontsource/dm-sans/latin-600.css'
import '../styles/base.css'
import '../styles/visual.css'
import { initials, ProfileDialog } from '../features/auth/Profile.jsx'
import { Access } from '../features/auth/Access.jsx'
import { Surveys, SurveyDetail, Wizard } from '../features/surveys/Surveys.jsx'
import { ReportList } from '../features/reports/ReportList.jsx'
import { Videos } from '../features/videos/Videos.jsx'
import { Brand, Alert, Empty, Loading } from '../components/ui.jsx'
import { roles } from '../services/domain.js'
import { services } from '../services/index.js'

import { useWorkspace } from '../hooks/useWorkspace.js'

const Catalog = lazy(() => import('../features/catalog/Catalogs.jsx').then(module => ({ default: module.Catalog })))
const Users = lazy(() => import('../features/catalog/Catalogs.jsx').then(module => ({ default: module.Users })))
const Dashboard = lazy(() => import('../features/dashboard/Dashboard.jsx').then(module => ({ default: module.Dashboard })))
const Result = lazy(() => import('../features/results/Results.jsx').then(module => ({ default: module.Result })))
const Report = lazy(() => import('../features/reports/Report.jsx').then(module => ({ default: module.Report })))

function App() {
  const { user, data, error, loading, refresh } = useWorkspace()
  if (loading) return <Loading />
  const action = new URLSearchParams(window.location.search)
  if (action.get('mode') === 'resetPassword' && action.get('oobCode')) {
    return <Access mode="reset" />
  }
  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/inicio" replace /> : <Access key="login" onLogin={refresh} initialError={error} />} />
    <Route path="/solicitar" element={<Access key="request" mode="request" />} />
    <Route path="/recuperar" element={<Access key="recovery" mode="recovery" />} />
    <Route path="/senha/:token" element={<Access key="reset" mode="reset" onPasswordSet={refresh} />} />
    <Route path="/*" element={user ? <Shell user={user} notices={data?.notices || []} refresh={refresh}>
      {!data ? <><Alert type="error">{error}</Alert><button className="secondary" onClick={refresh}>Tentar novamente</button></> :
        <Suspense fallback={<Loading />}><Routes>
          <Route path="inicio" element={<Dashboard data={data} user={user} />} />
          <Route path="relatorios" element={<ReportList data={data} />} />
          <Route path="vistorias" element={<Surveys data={data} error={error} />} />
          <Route path="vistorias/nova" element={<Wizard user={user} data={data} refresh={refresh} />} />
          <Route path="vistorias/:id" element={<SurveyDetail user={user} data={data} refresh={refresh} />} />
          <Route path="vistorias/:id/videos/:condition" element={<Videos data={data} />} />
          <Route path="vistorias/:id/resultado/:condition/:index" element={<Result data={data} refresh={refresh} />} />
          <Route path="vistorias/:id/relatorio" element={<Report user={user} data={data} refresh={refresh} />} />
          <Route path="navios" element={<Catalog key="ships" kind="ships" data={data} user={user} refresh={refresh} />} />
          <Route path="portos" element={<Catalog key="ports" kind="ports" data={data} user={user} refresh={refresh} />} />
          <Route path="usuarios" element={user.role !== 'surveyor' ? <Users data={data} user={user} refresh={refresh} /> : <Navigate to="/vistorias" replace />} />
          <Route path="*" element={<Navigate to="/inicio" replace />} />
        </Routes></Suspense>}
    </Shell> : <Navigate to="/login" replace />} />
  </Routes>
}

function Shell({ user, notices, refresh, children }) {
  const [mobile, setMobile] = useState(false)
  const [menu, setMenu] = useState('')
  const [profile, setProfile] = useState(false)
  const [search, setSearch] = useState('')
  const location = useLocation()
  const navigate = useNavigate()
  const navigation = [['Início', '/inicio', LayoutDashboard], ['Vistorias', '/vistorias', ClipboardList], ['Navios', '/navios', Ship], ['Portos', '/portos', Anchor], ['Relatórios', '/relatorios', FileText], ...(user.role === 'surveyor' ? [] : [['Usuários', '/usuarios', UsersIcon]])]
  const viewingReport = /^\/vistorias\/[^/]+\/relatorio$/.test(location.pathname)
  const activeArea = viewingReport ? 'Relatórios' : navigation.find(([, path]) => location.pathname === path || location.pathname.startsWith(path + '/'))?.[0] || 'Início'
  useEffect(() => { setMobile(false); setMenu(''); window.scrollTo(0, 0) }, [location.pathname])
  async function logout() { await services.logout(); await refresh(); navigate('/login', { replace: true }) }
  useEffect(() => {
    const escape = event => { if (event.key === 'Escape') { setMenu(''); setMobile(false) } }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  function findSurvey(event) {
    event.preventDefault()
    navigate('/vistorias' + (search.trim() ? '?' + new URLSearchParams({ busca: search.trim() }) : ''))
    setSearch('')
  }
  return <div className="workspace-shell">
    {mobile && <button type="button" className="sidebar-backdrop" aria-label="Fechar navegação" onClick={() => setMobile(false)} />}
    <aside id="main-sidebar" className={mobile ? 'sidebar expanded' : 'sidebar'}>
      <Link to="/inicio" className="brand-link" aria-label="Draftline, início"><Brand /></Link>
      <nav id="main-navigation" aria-label="Navegação principal" className="side-nav">{navigation.map(([label, path, Icon]) =>
        <NavLink end={path !== '/vistorias' || viewingReport} className={({ isActive }) => isActive || (viewingReport && path === '/relatorios') ? 'active' : undefined} key={path} to={path} onClick={() => setMobile(false)}><Icon size={19} aria-hidden="true" />{label}</NavLink>)}</nav>
    </aside>
    <div className="workspace-main">
    <header className="header"><div className="header-inner">
      <div className="toolbar-area">
        <button className="icon-button mobile-toggle" aria-label={mobile ? 'Fechar menu' : 'Abrir menu'} aria-controls="main-sidebar" aria-expanded={mobile} onClick={() => { setMenu(''); setMobile(!mobile) }}>{mobile ? <X size={22} /> : <Menu size={22} />}</button>
        <span className="toolbar-section">{activeArea}</span>
      </div>
      <form className="toolbar-search" role="search" onSubmit={findSurvey}>
        <input aria-label="Buscar vistoria" placeholder="Buscar vistoria" value={search} onChange={event => setSearch(event.target.value)} />
        <button className="icon-button" aria-label="Pesquisar vistorias"><Search size={19} /></button>
      </form>
      <div className="header-actions">
        <div className="popover-anchor"><button type="button" className="icon-button" aria-label="Notificações" aria-expanded={menu === 'notices'} onClick={() => setMenu(menu === 'notices' ? '' : 'notices')}><Bell size={21} />{notices.length > 0 && <span className="notification-dot" aria-hidden="true" />}</button>
          {menu === 'notices' && <div className="popover notices"><h2>Notificações</h2>{notices.length ? <ul>{notices.map(item => <li key={item.id}>{item.path ? <Link to={item.path} onClick={() => setMenu('')}>{item.message}</Link> : item.message}</li>)}</ul> : <Empty>Sem notificações.</Empty>}</div>}</div>
        <div className="popover-anchor"><button className="profile-button" aria-label={'Perfil de ' + user.name} aria-expanded={menu === 'profile'} onClick={() => setMenu(menu === 'profile' ? '' : 'profile')}>
          <span className="avatar">{initials(user.name)}</span><span className="profile-label"><strong>{user.name}</strong><small>{roles[user.role]}</small></span><ChevronDown size={15} className="profile-chevron" /></button>
          {menu === 'profile' && <div className="popover"><button className="text-button" onClick={() => { setProfile(true); setMenu('') }}>Consultar perfil</button><button className="text-button" onClick={logout}><LogOut size={18} /> Sair</button></div>}</div>

      </div>
    </div></header>
    <main className="content">{children}</main>
    </div>
    {profile && <ProfileDialog record={user} personal onClose={() => setProfile(false)} save={async values => { await services.updateProfile(values); await refresh() }} />}
  </div>
}

createRoot(document.getElementById('root')).render(<HashRouter><App /></HashRouter>)
