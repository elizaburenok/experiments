import { Navigate, NavLink, Route, Routes } from 'react-router-dom'

import { AccountSummaryPlayground } from '@/components/AccountSummary/AccountSummary.playground.tsx'
import { BankCardPlayground } from '@/components/BankCard/BankCard.playground.tsx'
import { CardBurnPlayground } from '@/components/CardBurn/CardBurn.playground.tsx'
import { CtaButtonPlayground } from '@/components/CtaButton/CtaButton.playground.tsx'
import { ProductCardPlayground } from '@/components/ProductCard/ProductCard.playground.tsx'

import styles from './App.module.css'

const tabs = [
  { to: '/card', label: 'Card' },
  { to: '/product', label: 'Product' },
  { to: '/account', label: 'Account' },
  { to: '/card-burn', label: 'Burn' },
  { to: '/cta', label: 'CTA' },
]

export default function App() {
  return (
    <>
      <nav className={styles.tabs} aria-label="Playground sections">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Routes>
        <Route path="/" element={<Navigate replace to="/card" />} />
        <Route path="/card" element={<BankCardPlayground />} />
        <Route path="/product" element={<ProductCardPlayground />} />
        <Route path="/account" element={<AccountSummaryPlayground />} />
        <Route path="/card-burn" element={<CardBurnPlayground />} />
        <Route path="/cta" element={<CtaButtonPlayground />} />
        <Route path="/account-cards" element={<Navigate replace to="/account" />} />
        <Route path="*" element={<Navigate replace to="/card" />} />
      </Routes>
    </>
  )
}
