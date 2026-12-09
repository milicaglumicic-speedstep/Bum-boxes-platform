import { NavLink } from 'react-router-dom';

export function Navbar() {
  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand-link">
          BUM KUTIJE
        </NavLink>
        <nav className="nav-links" aria-label="Glavna navigacija">
          <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Početna
          </NavLink>
          <NavLink
            to="/konfigurator"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            Konfigurator
          </NavLink>
          <NavLink
            to="/prati"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            Prati porudžbinu
          </NavLink>
          <NavLink
            to="/radionica/porudzbine"
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            Radionica
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
