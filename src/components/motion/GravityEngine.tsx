'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';

interface GravityContextValue {
  reducedMotion: boolean;
  isTouchDevice: boolean;
}

const GravityContext = createContext<GravityContextValue>({
  reducedMotion: false,
  isTouchDevice: false,
});

export function useGravity() {
  return useContext(GravityContext);
}

export function GravityProvider({ children }: { children: React.ReactNode }) {
  const prefersReduced = useReducedMotion();
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    setIsTouchDevice(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsTouchDevice(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <GravityContext.Provider
      value={{
        reducedMotion: Boolean(prefersReduced),
        isTouchDevice,
      }}
    >
      {children}
    </GravityContext.Provider>
  );
}

interface MagneticLinkProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  strength?: number;
  maxOffset?: number;
  showUnderline?: boolean;
}

/**
 * Gravity-sensitive anchor element with bounded spring magnetic attraction.
 * Automatically disables cursor-pull on touch devices and prefers-reduced-motion.
 */
export function MagneticLink({
  children,
  className = '',
  strength = 0.22,
  maxOffset = 6,
  showUnderline = false,
  href,
  ...rest
}: MagneticLinkProps) {
  const { reducedMotion, isTouchDevice } = useGravity();
  const ref = useRef<HTMLAnchorElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = { stiffness: 260, damping: 20, mass: 0.6 };
  const x = useSpring(rawX, springConfig);
  const y = useSpring(rawY, springConfig);

  const disabled = reducedMotion || isTouchDevice;

  function handleMouseMove(e: React.MouseEvent<HTMLAnchorElement>) {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    rawX.set(Math.max(-maxOffset, Math.min(maxOffset, dx)));
    rawY.set(Math.max(-maxOffset, Math.min(maxOffset, dy)));
  }

  function handleMouseLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <motion.a
      ref={ref}
      href={href}
      style={disabled ? undefined : { x, y }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={disabled ? undefined : { y: -1.5 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className={`group relative inline-flex items-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
      {showUnderline && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 left-0 h-0.5 w-0 bg-emerald-500 transition-all duration-300 group-hover:w-full"
        />
      )}
    </motion.a>
  );
}

interface MagneticButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  maxOffset?: number;
}

/**
 * Gravity-sensitive button with spring inertia, elevation, and press feedback.
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.2,
  maxOffset = 6,
  ...rest
}: MagneticButtonProps) {
  const { reducedMotion, isTouchDevice } = useGravity();
  const ref = useRef<HTMLButtonElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = { stiffness: 280, damping: 22, mass: 0.6 };
  const x = useSpring(rawX, springConfig);
  const y = useSpring(rawY, springConfig);

  const disabled = reducedMotion || isTouchDevice || Boolean(rest.disabled);

  function handleMouseMove(e: React.MouseEvent<HTMLButtonElement>) {
    if (disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    rawX.set(Math.max(-maxOffset, Math.min(maxOffset, dx)));
    rawY.set(Math.max(-maxOffset, Math.min(maxOffset, dy)));
  }

  function handleMouseLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <motion.button
      ref={ref}
      style={disabled ? undefined : { x, y }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={disabled ? undefined : { scale: 1.02 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </motion.button>
  );
}

export function GravityElement({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const { reducedMotion } = useGravity();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ParallaxSection({
  children,
  className = '',
  offset = 30,
}: {
  children: React.ReactNode;
  className?: string;
  offset?: number;
}) {
  const { reducedMotion, isTouchDevice } = useGravity();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });
  const y = useTransform(scrollYProgress, [0, 1], [offset, -offset]);

  if (reducedMotion || isTouchDevice) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

export function FloatingLogo({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const { reducedMotion } = useGravity();

  return (
    <motion.img
      src={src}
      alt={alt}
      animate={
        reducedMotion
          ? undefined
          : { y: [-4, 4, -4] }
      }
      transition={
        reducedMotion
          ? undefined
          : { duration: 6, repeat: Infinity, ease: 'easeInOut' }
      }
      className={className}
    />
  );
}
