import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import MusicPlayer from './MusicPlayer';
import FloatingMiniPlayer from './FloatingMiniPlayer';
import { usePlayer } from '@/contexts/PlayerContext';

const Layout = () => {
  const { currentSong } = usePlayer();

  return (
    <div className="flex min-h-screen bg-background gradient-bg">
      <Sidebar />

      {/* Main content */}
      <main
        className="flex-1 ml-[72px] lg:ml-[220px] overflow-y-auto"
        style={{ paddingBottom: currentSong ? 'var(--player-height)' : '0' }}
      >
        <Outlet />
      </main>

      {/* Bottom player */}
      {currentSong && <MusicPlayer />}

      {/* Floating mini player */}
      <FloatingMiniPlayer />
    </div>
  );
};

export default Layout;
