import {
  LoadingAnimationStyle,
  LoadingIntensity,
  LoadingLogoSize,
  LoadingSpeed,
} from '../types';

export type CanonicalLoadingAnimationId =
  | 'flip_3d'
  | 'pixel_assemble'
  | 'liquid_morph'
  | 'cube_transform'
  | 'line_drawing'
  | 'portal_opening'
  | 'magnetic_assemble'
  | 'digital_glitch'
  | 'hologram_scan'
  | 'elastic_bounce'
  | 'origami_fold'
  | 'smoke_reveal'
  | 'shutter_reveal'
  | 'spotlight_reveal'
  | 'particle_swarm'
  | 'liquid_glass'
  | 'perspective_zoom_3d'
  | 'ribbon_unfold'
  | 'neon_stroke'
  | 'radial_burst'
  | 'wave_distortion'
  | 'rotating_layers'
  | 'magnetic_orbit'
  | 'curtain_reveal';

export interface LoadingPresetMeta {
  id: CanonicalLoadingAnimationId;
  order: number;
  name: string;
  category: '3D & Spatial' | 'Morph & Particle' | 'Scan & Optical' | 'Editorial & Stage';
  techniqueTag: string;
  description: string;
  swatchGradient: string;
}

export const LOADING_ANIMATION_PRESETS: LoadingPresetMeta[] = [
  {
    id: 'flip_3d',
    order: 1,
    name: '3D Flip Reveal',
    category: '3D & Spatial',
    techniqueTag: 'Perspective Y-Axis Card Swing',
    description: 'Crisp horizontal 3D axis turn landing gracefully into studio focus',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #EFE2CA 50%, #C8A977 100%)',
  },
  {
    id: 'pixel_assemble',
    order: 2,
    name: 'Pixel Assemble',
    category: 'Morph & Particle',
    techniqueTag: 'Staggered Mosaic Matrix',
    description: '12-cell precision mosaic shutter dissolves tile-by-tile to form the logo',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #E7D8C3 50%, #7A4E2D 100%)',
  },
  {
    id: 'liquid_morph',
    order: 3,
    name: 'Liquid Morph',
    category: 'Morph & Particle',
    techniqueTag: 'Organic Fluid Contour',
    description: 'Smoothly flowing mercury-cream liquid halo continuously reshaping behind logo',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #F4E6CE 55%, #C69C6D 100%)',
  },
  {
    id: 'cube_transform',
    order: 4,
    name: 'Cube Transformation',
    category: '3D & Spatial',
    techniqueTag: '6-Face Rotating 3D Cube Prism',
    description: 'True 3D wireframe glass cube tumbling rhythmically behind the sharp emblem',
    swatchGradient: 'linear-gradient(135deg, #FFFFFF 0%, #E5DCCD 55%, #4A3B2F 100%)',
  },
  {
    id: 'line_drawing',
    order: 5,
    name: 'Line Drawing',
    category: 'Scan & Optical',
    techniqueTag: 'SVG Architectural Stroke Trace',
    description: 'Hand-drawn continuous SVG frame traces seamlessly around the logo stage',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #F5EDE0 55%, #7A4E2D 100%)',
  },
  {
    id: 'portal_opening',
    order: 6,
    name: 'Portal Opening',
    category: 'Scan & Optical',
    techniqueTag: 'Radial Clip-Path Iris Expansion',
    description: 'Circular dimensional iris aperture expands with a warm shockwave ring',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #D9E8F8 52%, #1D4ED8 100%)',
  },
  {
    id: 'magnetic_assemble',
    order: 7,
    name: 'Magnetic Assemble',
    category: '3D & Spatial',
    techniqueTag: '4-Corner Kinetic Snap Lock',
    description: 'Four polarized corner brackets pull inward and lock around center',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #EAE0CF 50%, #8E6D3D 100%)',
  },
  {
    id: 'digital_glitch',
    order: 8,
    name: 'Digital Glitch',
    category: 'Scan & Optical',
    techniqueTag: 'Chromatic Slice Sync Pulse',
    description: 'Crisp cyber-editorial horizontal slice & RGB ghost shifts before clean lock',
    swatchGradient: 'linear-gradient(135deg, #0F172A 0%, #38BDF8 45%, #EC4899 100%)',
  },
  {
    id: 'hologram_scan',
    order: 9,
    name: 'Hologram Scan',
    category: 'Scan & Optical',
    techniqueTag: 'Laser Grid & Vertical Sweep',
    description: 'Precision optical beam scanning continuously across a micro-grid plane',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #E0F2FE 55%, #0284C7 100%)',
  },
  {
    id: 'elastic_bounce',
    order: 10,
    name: 'Elastic Bounce',
    category: 'Editorial & Stage',
    techniqueTag: 'Squash & Stretch Spring Physics',
    description: 'Lively weighted drop, soft cushion squash, and crisp rebound settle',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #FDE68A 50%, #D97706 100%)',
  },
  {
    id: 'origami_fold',
    order: 11,
    name: 'Origami Fold',
    category: '3D & Spatial',
    techniqueTag: 'Dual Crease Paper Unfold',
    description: 'Architectural ivory paper facets unfold symmetrically along horizontal creases',
    swatchGradient: 'linear-gradient(135deg, #FFFFFF 0%, #F3EBDD 55%, #B89563 100%)',
  },
  {
    id: 'smoke_reveal',
    order: 12,
    name: 'Smoke Reveal',
    category: 'Morph & Particle',
    techniqueTag: 'Layered Vapor Plume Parting',
    description: 'Soft warm mist clouds rise and drift apart while the emblem clears',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #E2E8F0 52%, #94A3B8 100%)',
  },
  {
    id: 'shutter_reveal',
    order: 13,
    name: 'Shutter Reveal',
    category: 'Editorial & Stage',
    techniqueTag: '5-Blade Aperture Slats',
    description: 'Precision studio louver shutters slice open smoothly in crisp cadence',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #EFE6D5 55%, #3E2B23 100%)',
  },
  {
    id: 'spotlight_reveal',
    order: 14,
    name: 'Spotlight Reveal',
    category: 'Scan & Optical',
    techniqueTag: 'Sweeping Stage Light Cone',
    description: 'Focused overhead studio searchlight beam glides across the logo surface',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #FEF3C7 52%, #B45309 100%)',
  },
  {
    id: 'particle_swarm',
    order: 15,
    name: 'Particle Swarm',
    category: 'Morph & Particle',
    techniqueTag: '12-Spark Radial Convergence',
    description: 'Golden micro-sparks stream inward toward the logo before bursting lightly',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #FDE68A 48%, #B45309 100%)',
  },
  {
    id: 'liquid_glass',
    order: 16,
    name: 'Liquid Glass',
    category: 'Editorial & Stage',
    techniqueTag: 'Refractive Crystal Lens Glide',
    description: 'Frosted crystal lens panes part smoothly with high-gloss specular sheen',
    swatchGradient: 'linear-gradient(135deg, #FFFFFF 0%, #EEF5FC 55%, #93C5FD 100%)',
  },
  {
    id: 'perspective_zoom_3d',
    order: 17,
    name: '3D Perspective Zoom',
    category: '3D & Spatial',
    techniqueTag: 'Deep Z-Axis Vanishing Approach',
    description: 'Logo zooms cleanly forward out of deep Z-space along perspective rails',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #E5DCCD 55%, #6B5E52 100%)',
  },
  {
    id: 'ribbon_unfold',
    order: 18,
    name: 'Ribbon Unfold',
    category: 'Editorial & Stage',
    techniqueTag: 'Twin Satin Strip Extension',
    description: 'Dual champagne light ribbons unfurl left and right framing the emblem',
    swatchGradient: 'linear-gradient(135deg, #FFFFFF 0%, #FAF4EA 55%, #D5BE95 100%)',
  },
  {
    id: 'neon_stroke',
    order: 19,
    name: 'Neon Stroke',
    category: 'Scan & Optical',
    techniqueTag: 'Illuminated Perimeter Glow Tube',
    description: 'Luminous neon dual-tone halo rim pulses vividly around the clean brand stage',
    swatchGradient: 'linear-gradient(135deg, #0E223D 0%, #38BDF8 50%, #A855F7 100%)',
  },
  {
    id: 'radial_burst',
    order: 20,
    name: 'Radial Burst',
    category: 'Morph & Particle',
    techniqueTag: 'Sunburst Rays & Expanding Rings',
    description: 'Concentric warm rays and shockwave ovals radiate outward smoothly',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #F3E5D0 55%, #A67B5B 100%)',
  },
  {
    id: 'wave_distortion',
    order: 21,
    name: 'Wave Distortion',
    category: 'Morph & Particle',
    techniqueTag: 'Sinusoidal Harmonic Ripples',
    description: 'Fluid double silk sine-waves ripple behind an oscillating buoyant logo',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #FAF0DF 50%, #B89563 100%)',
  },
  {
    id: 'rotating_layers',
    order: 22,
    name: 'Rotating Layers',
    category: '3D & Spatial',
    techniqueTag: 'Counter-Spinning Depth Planes',
    description: 'Three stacked geometric depth frames rotate in opposing cadence behind mark',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #EFE2CA 50%, #7A4E2D 100%)',
  },
  {
    id: 'magnetic_orbit',
    order: 23,
    name: 'Magnetic Orbit',
    category: '3D & Spatial',
    techniqueTag: 'Twin Tilted 3D Elliptical Orbits',
    description: 'Intersecting 3D atomic pearl orbits sweep smoothly around the emblem',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #ECE0CC 50%, #9A7847 100%)',
  },
  {
    id: 'curtain_reveal',
    order: 24,
    name: 'Cinematic Curtain Reveal',
    category: 'Editorial & Stage',
    techniqueTag: 'Luxury Split Stage Curtains',
    description: 'Twin warm velvet-cream stage curtains part smoothly with golden seam light',
    swatchGradient: 'linear-gradient(135deg, #FFFDF8 0%, #F3EBDD 50%, #9A7847 100%)',
  },
];

export function normalizeAnimationStyle(
  style?: LoadingAnimationStyle
): CanonicalLoadingAnimationId {
  switch (style) {
    // Canonical 24 IDs
    case 'flip_3d':
    case 'pixel_assemble':
    case 'liquid_morph':
    case 'cube_transform':
    case 'line_drawing':
    case 'portal_opening':
    case 'magnetic_assemble':
    case 'digital_glitch':
    case 'hologram_scan':
    case 'elastic_bounce':
    case 'origami_fold':
    case 'smoke_reveal':
    case 'shutter_reveal':
    case 'spotlight_reveal':
    case 'particle_swarm':
    case 'liquid_glass':
    case 'perspective_zoom_3d':
    case 'ribbon_unfold':
    case 'neon_stroke':
    case 'radial_burst':
    case 'wave_distortion':
    case 'rotating_layers':
    case 'magnetic_orbit':
    case 'curtain_reveal':
      return style;

    // Seamless backward-compatibility mapping from legacy IDs
    case 'cinematic_light':
      return 'curtain_reveal';
    case 'glass_reveal':
      return 'liquid_glass';
    case 'metallic_3d':
      return 'flip_3d';
    case 'holographic_reveal':
      return 'neon_stroke';
    case 'particle_explosion':
      return 'particle_swarm';
    case 'laser_scan':
      return 'hologram_scan';
    case 'floating_3d':
      return 'perspective_zoom_3d';
    case 'light_waves':
      return 'wave_distortion';
    case 'magnetic_reveal':
      return 'magnetic_assemble';
    case 'light_beam':
      return 'spotlight_reveal';
    case 'deep_dimension':
      return 'rotating_layers';
    case 'orbital_particles':
      return 'magnetic_orbit';
    case 'silk_shimmer':
      return 'ribbon_unfold';
    case 'pulse_halo':
    case 'pulse_ring':
      return 'radial_burst';
    case 'aurora_mist':
      return 'smoke_reveal';
    case 'minimal_luxury':
    case 'minimal_fade':
      return 'shutter_reveal';
    case 'shimmer_sweep':
      return 'spotlight_reveal';
    case 'orbit_dots':
      return 'magnetic_orbit';
    default:
      return 'curtain_reveal';
  }
}

export function getPresetMeta(style?: LoadingAnimationStyle): LoadingPresetMeta {
  const canonical = normalizeAnimationStyle(style);
  return (
    LOADING_ANIMATION_PRESETS.find((p) => p.id === canonical) ||
    LOADING_ANIMATION_PRESETS[23]
  );
}

export function speedScaleFactor(speed?: LoadingSpeed): number {
  if (speed === 'fast') return 0.7;
  if (speed === 'slow') return 1.45;
  return 1;
}

export function intensityScaleValue(intensity?: LoadingIntensity): number {
  if (intensity === 'subtle') return 0.62;
  if (intensity === 'vivid') return 1.35;
  return 1;
}

export function logoSizeClassName(
  logoSize?: LoadingLogoSize,
  variant: 'full' | 'compact' | 'mini' = 'full'
): string {
  if (variant === 'mini') return 'w-24';
  if (variant === 'compact') {
    if (logoSize === 'compact') return 'w-32';
    if (logoSize === 'large') return 'w-44';
    return 'w-36 sm:w-40';
  }
  if (logoSize === 'compact') return 'w-36 sm:w-48';
  if (logoSize === 'large') return 'w-56 sm:w-72 md:w-[310px]';
  return 'w-48 sm:w-64 md:w-[272px]';
}
