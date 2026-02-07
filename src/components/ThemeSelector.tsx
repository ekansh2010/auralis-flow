import { themes, useTheme, ThemeId } from '@/contexts/ThemeContext';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';

const ThemeSelector = () => {
  const { currentTheme, setTheme } = useTheme();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {themes.map((theme, i) => (
        <motion.button
          key={theme.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08 }}
          onClick={() => setTheme(theme.id as ThemeId)}
          className={`relative rounded-2xl overflow-hidden text-left transition-all group ${
            currentTheme === theme.id ? 'ring-2 ring-primary' : 'hover:scale-[1.02]'
          }`}
        >
          {/* Preview gradient */}
          <div
            className="h-32 w-full"
            style={{ background: theme.preview }}
          />

          {/* Info */}
          <div className="p-4 bg-card">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-heading font-semibold text-foreground">{theme.name}</h4>
                <p className="text-xs text-muted-foreground">{theme.description}</p>
              </div>
              {currentTheme === theme.id && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-primary"
                >
                  <Check className="h-3.5 w-3.5 text-primary-foreground" />
                </motion.div>
              )}
            </div>
          </div>
        </motion.button>
      ))}
    </div>
  );
};

export default ThemeSelector;
