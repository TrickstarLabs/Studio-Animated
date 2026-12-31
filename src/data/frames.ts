export type SpriteId = 'victory' | 'run' | 'jump';

export interface AnimationFrame {
  id: string;
  orderIndex: number;
  filename: string;
  title: string;
  phase: string;
  description: string;
  src: string;
  isOriginal: boolean;
  isInBetween?: boolean;
  /** True when the raw source image faces left and must be mirrored for right-facing direction */
  defaultFlip?: boolean;
  defaultHold: number;
  offsetY: number;
  scaleHint: number;
}

export interface SpriteDefinition {
  id: SpriteId;
  name: string;
  shortName: string;
  description: string;
  defaultFps: number;
  isDirectional: boolean;
  frames: AnimationFrame[];
}

export const VICTORY_FRAMES: AnimationFrame[] = [
  {
    id: 'frame-01',
    orderIndex: 1,
    filename: 'zephyra_01_saludo.png',
    title: 'Saludo inicial',
    phase: 'Reposo',
    description: 'Postura erguida y alegre con la mano derecha en saludo y ambos pies asentados para abrir el ciclo.',
    src: '/src/assets/images/zephyra_01_idle_1798705506960.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 2,
    offsetY: 4,
    scaleHint: 1,
  },
  {
    id: 'frame-02',
    orderIndex: 2,
    filename: 'zephyra_02_cierre_saludo.png',
    title: 'Cierre de saludo',
    phase: 'Transición',
    description: 'Fotograma intermedio: la mano derecha se recoge hacia el hombro mientras prepara el impulso del cuerpo.',
    src: '/src/assets/images/zephyra_ib_01_saludo_a_prep_1798706524467.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: 8,
    scaleHint: 0.995,
  },
  {
    id: 'frame-03',
    orderIndex: 3,
    filename: 'zephyra_03_preparacion.png',
    title: 'Preparación',
    phase: 'Anticipación',
    description: 'Rodillas flexionadas y cuerpo ligeramente inclinado tomando impulso antes de despegar del suelo.',
    src: '/src/assets/images/zephyra_07_landing_1798705509378.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: 16,
    scaleHint: 0.99,
  },
  {
    id: 'frame-04',
    orderIndex: 4,
    filename: 'zephyra_04_carga.png',
    title: 'Carga estelar',
    phase: 'Impulso',
    description: 'Ambos puños cerrados con firmeza y piernas recogidas en el aire concentrando energía.',
    src: '/src/assets/images/zephyra_02_crouch_1798705507043.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -8,
    scaleHint: 1,
  },
  {
    id: 'frame-05',
    orderIndex: 5,
    filename: 'zephyra_05_elevacion_puno.png',
    title: 'Elevación de puño',
    phase: 'Transición',
    description: 'Fotograma intermedio: el brazo izquierdo sube con fuerza superando la altura del hombro en pleno ascenso.',
    src: '/src/assets/images/zephyra_ib_03_carga_a_ascenso_1798706525853.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: -16,
    scaleHint: 1.005,
  },
  {
    id: 'frame-06',
    orderIndex: 6,
    filename: 'zephyra_06_despegue.png',
    title: 'Despegue',
    phase: 'Elevación',
    description: 'Puño izquierdo lanzado hacia lo alto impulsando la trayectoria ascendente del salto.',
    src: '/src/assets/images/zephyra_03_launch_1798705508287.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -22,
    scaleHint: 1.01,
  },
  {
    id: 'frame-07',
    orderIndex: 7,
    filename: 'zephyra_07_extension_frontal.png',
    title: 'Extensión frontal',
    phase: 'Transición',
    description: 'Fotograma intermedio: la mano izquierda desciende abriendo los dedos hacia el frente.',
    src: '/src/assets/images/zephyra_ib_04_ascenso_a_alcance_1798706526961.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: -25,
    scaleHint: 1.01,
  },
  {
    id: 'frame-08',
    orderIndex: 8,
    filename: 'zephyra_08_alcance.png',
    title: 'Alcance estelar',
    phase: 'Pose clave',
    description: 'Fotograma original de referencia: Zephyra alcanza el punto máximo de su pose de victoria extendiendo su palma.',
    src: '/assets/aistudio/Zephyra__Stellar_Hero__b40f76de.png',
    isOriginal: true,
    isInBetween: false,
    defaultHold: 2,
    offsetY: -26,
    scaleHint: 1.01,
  },
  {
    id: 'frame-09',
    orderIndex: 9,
    filename: 'zephyra_09_despliegue.png',
    title: 'Despliegue cósmico',
    phase: 'Transición',
    description: 'Fotograma intermedio: comienzan a surgir estelas violeta y pequeñas estrellas doradas alrededor de sus manos.',
    src: '/src/assets/images/zephyra_ib_05_alcance_a_destello_1798706528373.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: -22,
    scaleHint: 1.01,
  },
  {
    id: 'frame-10',
    orderIndex: 10,
    filename: 'zephyra_10_destello.png',
    title: 'Destello estelar',
    phase: 'Acción',
    description: 'Despliegue completo de energía cósmica con estelas violeta envolventes y estrellas doradas.',
    src: '/src/assets/images/zephyra_05_starcast_1798705509234.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 2,
    offsetY: -18,
    scaleHint: 1.01,
  },
  {
    id: 'frame-11',
    orderIndex: 11,
    filename: 'zephyra_11_planeo.png',
    title: 'Planeo',
    phase: 'Descenso',
    description: 'Brazos abiertos para recuperar equilibrio mientras desciende suavemente por el aire.',
    src: '/src/assets/images/zephyra_06_descent_1798705510602.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -8,
    scaleHint: 1,
  },
  {
    id: 'frame-12',
    orderIndex: 12,
    filename: 'zephyra_12_aterrizaje.png',
    title: 'Aterrizaje suave',
    phase: 'Cierre',
    description: 'Fotograma intermedio: el pie derecho vuelve al suelo y la mano se eleva retomando el saludo inicial.',
    src: '/src/assets/images/zephyra_ib_06_planeo_a_saludo_1798706527782.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: 2,
    scaleHint: 1,
  },
];

export const RUN_FRAMES: AnimationFrame[] = [
  {
    id: 'run-01',
    orderIndex: 1,
    filename: 'zephyra_correr_01_contacto.png',
    title: 'Contacto frontal',
    phase: 'Zancada',
    description: 'Paso largo de perfil: pierna delantera extendida buscando el suelo y brazos en contrapeso.',
    src: '/src/assets/images/zephyra_run_01_contact_r_1798706926700.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -2,
    scaleHint: 1,
  },
  {
    id: 'run-02',
    orderIndex: 2,
    filename: 'zephyra_correr_02_apoyo.png',
    title: 'Apoyo firme',
    phase: 'Amortiguación',
    description: 'Pie delantero apoyado en el suelo absorbiendo el peso con los brazos recogidos cerca del torso.',
    src: '/src/assets/images/zephyra_run_02_down_r_1798706927861.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: 8,
    scaleHint: 0.99,
  },
  {
    id: 'run-03',
    orderIndex: 3,
    filename: 'zephyra_correr_03_cruce.png',
    title: 'Cruce central',
    phase: 'Transición',
    description: 'La pierna trasera avanza flexionada pasando bajo el cuerpo mientras el impulso se traslada hacia adelante.',
    src: '/src/assets/images/zephyra_run_05_down_l_1798706931134.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: 4,
    scaleHint: 1,
  },
  {
    id: 'run-04',
    orderIndex: 4,
    filename: 'zephyra_correr_04_impulso.png',
    title: 'Impulso alto',
    phase: 'Propulsión',
    description: 'La rodilla se eleva al frente mientras la pierna posterior empuja con la punta del pie.',
    src: '/src/assets/images/zephyra_run_03_passing_r_1798706928642.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -10,
    scaleHint: 1.01,
  },
  {
    id: 'run-05',
    orderIndex: 5,
    filename: 'zephyra_correr_05_zancada.png',
    title: 'Fase aérea',
    phase: 'Vuelo',
    description: 'Proyección energética en el aire preparando la siguiente pisada y cerrando el ciclo de carrera.',
    src: '/src/assets/images/zephyra_run_06_passing_l_1798706931134.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultHold: 1,
    offsetY: -12,
    scaleHint: 1.01,
  },
];

export const JUMP_FRAMES: AnimationFrame[] = [
  {
    id: 'jump-01',
    orderIndex: 1,
    filename: 'zephyra_salto_01_agachada.png',
    title: 'Anticipación',
    phase: 'Carga',
    description: 'Rodillas flexionadas y brazos hacia atrás en perfil lateral tomando impulso antes de saltar.',
    src: '/src/assets/images/zephyra_jump_01_crouch_r_1798707640087.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: 10,
    scaleHint: 0.99,
  },
  {
    id: 'jump-02',
    orderIndex: 2,
    filename: 'zephyra_salto_02_despegue.png',
    title: 'Despegue',
    phase: 'Impulso',
    description: 'Extensión explosiva impulsándose con la punta del pie trasero y elevando la rodilla y el brazo frontal.',
    src: '/src/assets/images/zephyra_jump_02_launch_r_1798707640051.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -4,
    scaleHint: 1,
  },
  {
    id: 'jump-03',
    orderIndex: 3,
    filename: 'zephyra_salto_03_ascenso.png',
    title: 'Ascenso',
    phase: 'Elevación',
    description: 'Subida en el aire con la rodilla delantera flexionada al frente y las cintas estelares cayendo hacia atrás.',
    src: '/src/assets/images/zephyra_jump_03_rise_r_1798707641736.jpg',
    isOriginal: false,
    isInBetween: true,
    defaultFlip: true,
    defaultHold: 1,
    offsetY: -12,
    scaleHint: 1.01,
  },
  {
    id: 'jump-04',
    orderIndex: 4,
    filename: 'zephyra_salto_04_apice.png',
    title: 'Punto máximo',
    phase: 'Ápice',
    description: 'Suspensión en la cima del salto con ambas rodillas recogidas, brazos abiertos y cabello flotando horizontalmente.',
    src: '/src/assets/images/zephyra_jump_04_apex_r_1798707641796.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -16,
    scaleHint: 1.01,
  },
  {
    id: 'jump-05',
    orderIndex: 5,
    filename: 'zephyra_salto_05_caida.png',
    title: 'Descenso',
    phase: 'Caída',
    description: 'Piernas extendidas preparando el aterrizaje mientras el cabello y las cintas se elevan por la velocidad de caída.',
    src: '/src/assets/images/zephyra_jump_05_fall_r_1798707642371.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: -6,
    scaleHint: 1,
  },
  {
    id: 'jump-06',
    orderIndex: 6,
    filename: 'zephyra_salto_06_aterrizaje.png',
    title: 'Aterrizaje',
    phase: 'Amortiguación',
    description: 'Ambos pies firmes sobre el suelo con rodillas flexionadas absorbiendo el impacto del salto.',
    src: '/src/assets/images/zephyra_jump_06_land_r_1798707642666.jpg',
    isOriginal: false,
    isInBetween: false,
    defaultHold: 1,
    offsetY: 8,
    scaleHint: 0.99,
  },
];

export const INITIAL_FRAMES = VICTORY_FRAMES;

export const SPRITE_COLLECTIONS: SpriteDefinition[] = [
  {
    id: 'victory',
    name: 'Pose de victoria',
    shortName: 'Victoria',
    description: 'Celebración completa de saludo, carga, alcance y destello cósmico.',
    defaultFps: 8,
    isDirectional: false,
    frames: VICTORY_FRAMES,
  },
  {
    id: 'run',
    name: 'Correr (Izquierda / Derecha)',
    shortName: 'Correr · Izq / Der',
    description: 'Ciclo lateral de carrera en 5 fotogramas con dirección derecha e izquierda espejada.',
    defaultFps: 10,
    isDirectional: true,
    frames: RUN_FRAMES,
  },
  {
    id: 'jump',
    name: 'Salto (Izquierda / Derecha)',
    shortName: 'Salto · Izq / Der',
    description: 'Secuencia lateral de salto en 6 fotogramas: carga, despegue, ascenso, ápice, caída y aterrizaje.',
    defaultFps: 10,
    isDirectional: true,
    frames: JUMP_FRAMES,
  },
];

export function getSpriteDefinition(id: SpriteId): SpriteDefinition {
  return SPRITE_COLLECTIONS.find((s) => s.id === id) ?? SPRITE_COLLECTIONS[0];
}

export interface SequenceFrameState {
  frame: AnimationFrame;
  enabled: boolean;
  hold: number;
}

export function createInitialSequenceState(spriteId: SpriteId = 'victory'): SequenceFrameState[] {
  return getSpriteDefinition(spriteId).frames.map((frame) => ({
    frame,
    enabled: true,
    hold: frame.defaultHold,
  }));
}
