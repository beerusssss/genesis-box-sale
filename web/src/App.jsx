import React from 'react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import cfg from './lib/config.js';
import { ConnectButton } from './lib/wallet.jsx';
import Home from './pages/Home.jsx';
import Terms from './pages/Terms.jsx';
import Transparency from './pages/Transparency.jsx';
import Faq from './pages/Faq.jsx';
import Particles from './components/Particles.jsx';

export default function App() {
  return (
    <div className="app">
      <div className="bg-layer" aria-hidden="true"><i className="orb o1" /><i className="orb o2" /><i className="orb o3" /></div>
      <Particles />
      <header className="top">
        <NavLink to="/" className="brand"><span className="brand-mark" aria-hidden="true">◆</span> {cfg.project.product}</NavLink>
        <nav>
          <NavLink to="/" end>Buy a box</NavLink>
          <NavLink to="/transparency">Transparency</NavLink>
          <NavLink to="/faq">FAQ</NavLink>
          <NavLink to="/terms">Terms</NavLink>
        </nav>
        <ConnectButton />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/transparency" element={<Transparency />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/terms" element={<Terms />} />
          {/* old Vietnamese paths keep working */}
          <Route path="/minh-bach" element={<Navigate to="/transparency" replace />} />
          <Route path="/hoi-dap" element={<Navigate to="/faq" replace />} />
          <Route path="/dieu-khoan" element={<Navigate to="/terms" replace />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
      <footer>
        <p>{cfg.project.product} is an in-game item of {cfg.project.name}, not an investment product. There is no promise of profit or price.</p>
        <p className="small muted">Contact: {cfg.project.contactTelegram} · {cfg.project.contactEmail}</p>
      </footer>
    </div>
  );
}
