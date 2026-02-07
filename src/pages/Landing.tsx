import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, Zap, Disc3, Sparkles, ArrowRight } from 'lucide-react';
import heroBg from '@/assets/hero-bg.jpg';
import Visualizer from '@/components/Visualizer';

const Landing = () => {
  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-card border-b border-border">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-primary">
              <Disc3 className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-heading text-xl font-bold text-foreground">AURALIS</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/home"
              className="px-5 py-2 rounded-full bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-opacity"
            >
              Open App
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative min-h-screen flex items-center justify-center pt-16">
        {/* Background image */}
        <div className="absolute inset-0">
          <img src={heroBg} alt="" className="w-full h-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/60 via-background/40 to-background" />
        </div>

        {/* Animated particles */}
        <div className="absolute inset-0 overflow-hidden">
          {Array.from({ length: 20 }).map((_, i) => (
            <motion.div
              key={i}
              className="absolute w-1 h-1 rounded-full bg-primary/30"
              style={{
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
              }}
              animate={{
                y: [0, -100, 0],
                opacity: [0, 1, 0],
                scale: [0, 1.5, 0],
              }}
              transition={{
                duration: 3 + Math.random() * 4,
                repeat: Infinity,
                delay: Math.random() * 5,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>

        <div className="relative z-10 text-center max-w-4xl mx-auto px-6">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/30 bg-primary/5 mb-8">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span className="text-xs font-medium text-primary">Music that moves with you</span>
            </div>

            <h1 className="font-heading text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tight text-foreground mb-6 leading-[0.9]">
              Feel Every
              <br />
              <span className="text-gradient">Beat</span>
            </h1>

            <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              A personalized, gesture-driven, visually reactive music platform.
              Swipe, feel, discover — music reimagined.
            </p>

            <div className="flex items-center justify-center gap-4 flex-wrap">
              <Link
                to="/home"
                className="group inline-flex items-center gap-2 px-8 py-3.5 rounded-full gradient-primary text-primary-foreground font-heading font-semibold hover:opacity-90 transition-all glow-border"
              >
                <Play className="h-5 w-5" />
                Start Listening
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                to="/mood"
                className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full border border-border text-foreground font-heading font-semibold hover:bg-surface transition-colors"
              >
                <Zap className="h-5 w-5" />
                Explore Moods
              </Link>
            </div>
          </motion.div>

          {/* Visualizer */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="mt-16 h-24 max-w-lg mx-auto"
          >
            <Visualizer isPlaying={true} barCount={32} />
          </motion.div>
        </div>

        {/* Features strip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1, duration: 1 }}
          className="absolute bottom-8 left-0 right-0"
        >
          <div className="flex items-center justify-center gap-8 sm:gap-16 text-muted-foreground text-sm">
            {[
              { icon: '👆', label: 'Gesture Controls' },
              { icon: '🎨', label: 'Reactive UI' },
              { icon: '😊', label: 'Mood Engine' },
              { icon: '🪟', label: 'Floating Player' },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-2">
                <span>{f.icon}</span>
                <span className="hidden sm:inline">{f.label}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </section>
    </div>
  );
};

export default Landing;
