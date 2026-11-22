import { motion } from 'framer-motion';

interface VisualizerProps {
  isPlaying: boolean;
  barCount?: number;
  className?: string;
}

const Visualizer = ({ isPlaying, barCount = 24, className = '' }: VisualizerProps) => {
  return (
    <div className={`flex items-end gap-[2px] h-full ${className}`}>
      {Array.from({ length: barCount }).map((_, i) => (
        <motion.div
          key={i}
          className="flex-1 rounded-t-full bg-primary/60"
          animate={
            isPlaying
              ? {
                  height: [
                    `${20 + Math.random() * 30}%`,
                    `${50 + Math.random() * 50}%`,
                    `${20 + Math.random() * 40}%`,
                    `${60 + Math.random() * 40}%`,
                    `${20 + Math.random() * 30}%`,
                  ],
                }
              : { height: '10%' }
          }
          transition={
            isPlaying
              ? {
                  duration: 0.8 + Math.random() * 0.5,
                  repeat: Infinity,
                  repeatType: 'mirror',
                  delay: i * 0.05,
                  ease: 'easeInOut',
                }
              : { duration: 0.5 }
          }
        />
      ))}
    </div>
  );
};

export default Visualizer;
