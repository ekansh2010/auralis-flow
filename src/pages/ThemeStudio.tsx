import { motion } from 'framer-motion';
import ThemeSelector from '@/components/ThemeSelector';
import { Palette } from 'lucide-react';

const ThemeStudio = () => {
  return (
    <div className="p-6 lg:p-8 max-w-[1400px]">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="flex items-center gap-2 mb-1">
          <Palette className="h-6 w-6 text-primary" />
          <h1 className="font-heading text-3xl font-bold text-foreground">Theme Studio</h1>
        </div>
        <p className="text-muted-foreground mb-8">Choose a visual identity that matches your style.</p>
      </motion.div>

      <ThemeSelector />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-10 p-6 rounded-2xl glass-card"
      >
        <h3 className="font-heading text-lg font-semibold text-foreground mb-2">About Themes</h3>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Your theme choice is saved locally and applies instantly across the entire app. 
          Each theme features a carefully designed color palette, optimized for readability 
          and visual harmony. The reactive UI elements, visualizer, and player all adapt 
          to your chosen theme.
        </p>
      </motion.div>
    </div>
  );
};

export default ThemeStudio;
