import type { Scene as SceneSpec } from '../types';

/** A simple emoji "illustration": backdrop, place, cast, plus the current sentence's picture. */
export function Scene({ scene, visual, compact = false }: { scene: SceneSpec; visual?: string; compact?: boolean }) {
  return (
    <div className={`scene backdrop-${scene.backdrop}${compact ? ' compact' : ''}`} aria-hidden="true">
      <div className="scene-place">{scene.place}</div>
      {!compact && (
        <div className="scene-visual" key={visual}>
          {visual}
        </div>
      )}
      <div className="scene-cast">
        {scene.cast.map((c, i) => (
          <span key={i}>{c}</span>
        ))}
      </div>
    </div>
  );
}
