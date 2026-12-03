import { useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { queryKeys, useMoods } from '@/hooks/useMusic';
import { api } from '@/lib/api';
import { buildAura, moodColor, toAnchors } from '@/lib/moodMap';

const W = 800;
const H = 450;

/** A picture of someone's taste, painted from the moods of what they like and play. */
const AuraCard = () => {
  const { user, isAuthenticated } = useAuth();
  const moods = useMoods();
  const likes = useQuery({ queryKey: queryKeys.likes, queryFn: api.me.likes, enabled: isAuthenticated });
  const history = useQuery({ queryKey: [...queryKeys.history, 'aura'], queryFn: () => api.me.history(50), enabled: isAuthenticated });
  const svg = useRef<SVGSVGElement>(null);

  const songs = useMemo(
    () => [...new Map([...(likes.data?.songs ?? []), ...(history.data ?? [])].map(s => [s.id, s])).values()],
    [likes.data, history.data],
  );
  const aura = useMemo(() => buildAura(songs, toAnchors(moods.data ?? [])), [songs, moods.data]);

  if (!user || likes.isLoading || history.isLoading) return null;

  const download = () => {
    const xml = new XMLSerializer().serializeToString(svg.current!);
    const img = new Image();
    const fail = () => toast.error('Could not create the image.');
    img.onerror = fail;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = W * 2;
      canvas.height = H * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return fail();
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = 'my-aurolis-aura.png';
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  return (
    <section className="mb-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="font-heading text-xl font-bold text-foreground">Your Aura</h2>
        {aura && (
          <button onClick={download} className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm text-foreground hover:bg-surface-hover">
            <Download className="h-4 w-4" /> Save image
          </button>
        )}
      </div>
      {!aura ? (
        <p className="text-sm text-muted-foreground">Like or play a few songs and your aura will appear here.</p>
      ) : (
        <svg ref={svg} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="h-auto w-full max-w-[800px] rounded-2xl" role="img" aria-label={`${aura.title}. ${aura.shares.map(s => `${Math.round(s.share * 100)}% ${s.anchor.name}`).join(', ')}`}>
          <defs>
            {aura.shares.map(({ anchor }) => (
              <radialGradient key={anchor.id} id={`aura-${anchor.id}`}>
                <stop offset="0%" stopColor={moodColor(anchor.gradient)} stopOpacity="0.85" />
                <stop offset="100%" stopColor={moodColor(anchor.gradient)} stopOpacity="0" />
              </radialGradient>
            ))}
            <linearGradient id="aura-shade" x1="0" x2="1">
              <stop offset="0%" stopColor="#070a12" stopOpacity="0.85" />
              <stop offset="60%" stopColor="#070a12" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width={W} height={H} fill="#070a12" />
          {aura.shares.map(({ anchor, share }) => (
            <circle key={anchor.id} cx={W * 0.62 + anchor.x * 200} cy={H / 2 - anchor.y * 130} r={90 + Math.sqrt(share) * 260} fill={`url(#aura-${anchor.id})`} />
          ))}
          <rect width={W} height={H} fill="url(#aura-shade)" />
          <g fontFamily="'Space Grotesk', 'Segoe UI', sans-serif" fill="#ffffff">
            <text x="44" y="70" fontSize="18" opacity="0.75">{user.username}</text>
            <text x="44" y="150" fontSize="46" fontWeight="700">{aura.title}</text>
            {aura.shares.slice(0, 4).map(({ anchor, share }, i) => (
              <g key={anchor.id} transform={`translate(44 ${215 + i * 40})`}>
                <circle cx="7" cy="-6" r="7" fill={moodColor(anchor.gradient)} stroke="#ffffff" strokeOpacity="0.4" />
                <text x="28" fontSize="20">{Math.round(share * 100)}% {anchor.name}</text>
              </g>
            ))}
            <text x="44" y={H - 34} fontSize="15" opacity="0.65">Aurolis · from {songs.length} song{songs.length === 1 ? '' : 's'}</text>
          </g>
        </svg>
      )}
    </section>
  );
};

export default AuraCard;
