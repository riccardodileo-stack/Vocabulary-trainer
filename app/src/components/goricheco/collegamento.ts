export type Scene =
  | 'saluto'
  | 'studio'
  | 'cosi-cosi'
  | 'dorme'
  | 'aspetta'
  | 'cerca'
  | 'serie-a-rischio'
  | 'vittoria'
  | 'vittoria-assoluta'
  | 'sconfitta'
  | 'sconfitta-assoluta';

export type Mode = 'hold' | 'intro' | 'idle' | 'preview';
export type SceneEvent = 'ready' | 'greet' | 'idle' | 'error';

export type SceneState = {
  scene: Scene;
  theme: 'light' | 'dark';
  mode: Mode;
  active: boolean;
  reducedMotion: boolean;
};