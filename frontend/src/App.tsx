import { Route, Routes } from 'react-router-dom';
import Toasts from './components/Toasts';
import { useGameSocket } from './hooks/useGameSocket';
import { About, HowToPlay } from './pages/Info';
import { CreateRoom, JoinRoom } from './pages/JoinCreate';
import Landing from './pages/Landing';
import Room from './pages/Room';

export default function App() {
  useGameSocket();
  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/create" element={<CreateRoom />} />
        <Route path="/join" element={<JoinRoom />} />
        <Route path="/room/:code" element={<Room />} />
        <Route path="/how-to-play" element={<HowToPlay />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<Landing />} />
      </Routes>
      <Toasts />
    </>
  );
}
