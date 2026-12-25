import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Rail } from './Rail'
import { MobileNavDrawer } from './MobileNavDrawer'
import { MobileBottomNav } from './MobileBottomNav'
import { useAuth } from '../app/auth-context'
import { BankRequestsPopup } from '../features/bank'
import { ALL_NAV_ITEMS, TIER_NAME, type NavItem } from '../navigation/nav-items'
import { TIER_LABEL } from '../shared/types/session'
import { Toast, type ToastMessage } from '../shared/ui/Toast'
import { ChangePasswordForm } from '../features/auth'
import { OnlineNow } from '../features/presence'
import { HomeLocationReminder } from '../features/profile'
import { initials } from '../shared/lib/format'
import * as icon from '../navigation/icons'

/**
 * The frame every signed-in screen sits in: the rail down the left, the top bar,
 * and the routed page in the middle.
 *
 * It reads the session from context rather than taking it as a prop, so a new
 * screen that needs to know who is looking does not have to be threaded through
 * here first.
 */
export function AppShell() {
  const { employee, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const location = useLocation()

  // A nav item owns its own path and anything below it, but not a path that
  // merely starts with the same letters: `/tax` must not claim `/tax-register`,
  // nor `/team` claim `/team-goals`. The trailing slash is what draws that line,
  // and it still lets `/tax/336` resolve to the tax item for the detail view.
  const activeNav = ALL_NAV_ITEMS.find(
    (item) =>
      item.path === location.pathname ||
      (item.path !== '/' && location.pathname.startsWith(`${item.path}/`)),
  )
  const currentTitle = activeNav ? activeNav.label : 'bambinos. HRMS'

  const todayStr = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date())

  // Click-away and Escape both close the profile menu.
  useEffect(() => {
    if (!menuOpen) return
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const handleLocked = (item: NavItem) => {
    setToast({
      text: `${item.label} sits under ${TIER_NAME[item.tier].toLowerCase()}. Ask HR if you need it.`,
      tone: 'bad',
    })
  }

  return (
    <div className="app">
      <Rail onLocked={handleLocked} />

      {/* Slide-out navigation drawer for mobile */}
      <MobileNavDrawer
        open={mobileDrawerOpen}
        onClose={() => setMobileDrawerOpen(false)}
        onLocked={handleLocked}
      />

      <div className="shell">
        <header className="topbar">
          <button
            type="button"
            className="mobile-menu-trigger"
            onClick={() => setMobileDrawerOpen(true)}
            aria-label="Open navigation menu"
          >
            {icon.menu}
          </button>
          <img src="/BambinosLogoOnly.png" alt="Bambinos" className="mobile-logo-mark" />

          <span className="chev">›</span>
          <h1 className="tb-title">{currentTitle}</h1>

          <div className="tb-right">
            <OnlineNow />
            <span className="tb-date">{todayStr}</span>
            <span className="chip c-all nodot">{TIER_LABEL[employee.defaultTier]}</span>
            <div className="tb-menu" ref={menuRef}>
              <button
                className="me-btn"
                onClick={() => setMenuOpen((open) => !open)}
                title={employee.fullName}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                {initials(employee.fullName)}
              </button>

              {menuOpen && (
                <div className="menu" role="menu">
                  <div className="menu-who">
                    <b>{employee.fullName}</b>
                    <span>{employee.workEmail}</span>
                  </div>
                  <button
                    className="menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/me')
                    }}
                  >
                    My page
                  </button>
                  <button
                    className="menu-item"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      setChangingPassword(true)
                    }}
                  >
                    Change password
                  </button>
                  <button className="menu-item" role="menuitem" onClick={signOut}>
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Changing a password takes over the page area rather than opening a
            dialog, because succeeding at it ends the session — there would be
            nothing left underneath to return to. */}
        <main className="main">
          {changingPassword ? (
            <div className="page narrow">
              <div className="card">
                <h3>Change password</h3>
                {/* Every session is revoked server-side, so there is nothing to keep. */}
                <ChangePasswordForm
                  onChanged={signOut}
                  onCancel={() => setChangingPassword(false)}
                />
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
        {/* Admins: bank account changes waiting for their approval, once per session. */}
        {employee.tiers.includes('admin') && <BankRequestsPopup />}
      </div>

      {/* Mobile fixed bottom navigation */}
      <MobileBottomNav
        onOpenMenu={() => setMobileDrawerOpen(true)}
        isMenuOpen={mobileDrawerOpen}
      />

      <Toast message={toast} onDismiss={() => setToast(null)} />

      {/* 5 seconds on every visit until the home location is saved. */}
      <HomeLocationReminder />
    </div>
  )
}
