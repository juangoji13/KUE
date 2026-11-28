import { useEffect, useState } from 'react';
import { KueLogo } from './components/KueLogo';
import { OfflineFallback } from './components/OfflineFallback';

export default function App() {
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const onUp = () => setOnline(true);
    const onDown = () => setOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  if (!online) {
    return <OfflineFallback onRetry={() => setOnline(navigator.onLine)} />;
  }

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#F5F5F7] flex flex-col">
      <header className="h-12 border-b border-[#242428] px-4 flex items-center justify-between bg-[#141416]">
        <KueLogo />
        <span className="text-xs text-[#8E8E93] tabular-nums">Audio Core Ready</span>
      </header>
      <main className="flex-1 p-4" />
    </div>
  );
}
