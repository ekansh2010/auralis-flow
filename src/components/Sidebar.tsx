import { NavLink, useLocation } from 'react-router-dom';
import { Home, Library, Disc3, User, Palette, Music } from 'lucide-react';
import { motion } from 'framer-motion';

const navItems = [
  { to: '/home', icon: Home, label: 'Home' },
  { to: '/library', icon: Library, label: 'Library' },
  { to: '/mood', icon: Disc3, label: 'Mood' },
  { to: '/profile', icon: User, label: 'Profile' },
  { to: '/themes', icon: Palette, label: 'Themes' },
];

const Sidebar = () => {
  const location = useLocation();

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-full w-[72px] flex-col items-center border-r border-border bg-sidebar py-6 lg:w-[220px]">
      {/* Logo */}
      <NavLink to="/home" className="mb-10 flex items-center gap-2 px-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg gradient-primary">
          <Music className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="hidden font-heading text-lg font-bold text-foreground lg:block">
          AURALIS
        </span>
      </NavLink>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-1 w-full px-3">
        {navItems.map(({ to, icon: Icon, label }) => {
          const isActive = location.pathname === to;
          return (
            <NavLink
              key={to}
              to={to}
              className="relative flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors group"
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-active"
                  className="absolute inset-0 rounded-lg bg-primary/10 border border-primary/20"
                  transition={{ type: 'spring', bounce: 0.15, duration: 0.5 }}
                />
              )}
              <Icon
                className={`relative z-10 h-5 w-5 transition-colors ${
                  isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                }`}
              />
              <span
                className={`relative z-10 hidden text-sm font-medium transition-colors lg:block ${
                  isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
                }`}
              >
                {label}
              </span>
            </NavLink>
          );
        })}
      </nav>

      {/* Visualizer decoration */}
      <div className="flex items-end gap-[3px] h-8 px-4">
        {[0.6, 1, 0.4, 0.8, 0.5].map((h, i) => (
          <div
            key={i}
            className="w-[3px] rounded-full bg-primary/40 visualizer-bar"
            style={{
              '--duration': `${0.5 + Math.random() * 0.5}s`,
              '--delay': `${i * 0.1}s`,
              height: `${h * 100}%`,
            } as React.CSSProperties}
          />
        ))}
      </div>
    </aside>
  );
};

export default Sidebar;
