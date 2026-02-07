import { Mood } from '@/data/mockData';
import { motion } from 'framer-motion';

interface MoodCardProps {
  mood: Mood;
  isActive: boolean;
  onClick: () => void;
  index?: number;
}

const MoodCard = ({ mood, isActive, onClick, index = 0 }: MoodCardProps) => {
  return (
    <motion.button
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.08, duration: 0.3 }}
      onClick={onClick}
      className={`relative rounded-2xl p-6 text-left transition-all overflow-hidden group ${
        isActive ? 'ring-2 ring-primary scale-[1.02]' : 'hover:scale-[1.02]'
      }`}
      style={{ background: mood.gradient }}
    >
      {/* Glass overlay */}
      <div className="absolute inset-0 bg-background/20 backdrop-blur-[2px]" />

      <div className="relative z-10">
        <span className="text-3xl mb-3 block">{mood.emoji}</span>
        <h3 className="font-heading text-lg font-bold text-foreground">{mood.name}</h3>
        <p className="text-xs text-foreground/70 mt-1">{mood.description}</p>
        <p className="text-[10px] text-foreground/50 mt-2">{mood.songIds.length} tracks</p>
      </div>

      {/* Active glow */}
      {isActive && (
        <motion.div
          layoutId="mood-active"
          className="absolute inset-0 border-2 border-primary/40 rounded-2xl"
          transition={{ type: 'spring', bounce: 0.2 }}
        />
      )}
    </motion.button>
  );
};

export default MoodCard;
