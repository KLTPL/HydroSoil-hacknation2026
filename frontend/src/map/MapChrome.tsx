import { useId } from 'react'
import * as fmt from '../format'
import type { RetentionAnalysis } from '../model'

export type BaseLayer = 'photo' | 'relief'

const OPTIONS: { value: BaseLayer; label: string; hint: string }[] = [
  { value: 'photo', label: 'Zdjęcie', hint: 'Ortofotomapa GUGiK' },
  { value: 'relief', label: 'Rzeźba terenu', hint: 'Model terenu LIDAR: niecki i spływ wody' },
]

/** Segmented control: orthophoto or the LIDAR micro-relief the analysis sees. */
export function LayerSwitch({
  value,
  onChange,
  hasRelief,
}: {
  value: BaseLayer
  onChange: (value: BaseLayer) => void
  hasRelief: boolean
}) {
  const name = useId()
  if (!hasRelief) return null
  return (
    <fieldset className="glass segmented layer-switch">
      <legend className="visually-hidden">Podkład mapy</legend>
      {OPTIONS.map((o) => (
        <label key={o.value} title={o.hint}>
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          <span>
            {o.label}
            <span className="visually-hidden">: {o.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

/** Tilts the camera over the LIDAR terrain; shows how much heights are exaggerated. */
export function View3dToggle({
  on,
  exaggeration,
  onChange,
}: {
  on: boolean
  exaggeration: number | null
  onChange: (on: boolean) => void
}) {
  return (
    <div className="view3d">
      <button
        type="button"
        className="glass"
        aria-pressed={on}
        aria-label={on ? 'Widok z góry' : 'Teren w 3D'}
        onClick={() => onChange(!on)}
      >
        {/* Phones show the short label: one width in both states keeps the tools on one row */}
        <span className="view3d-long" aria-hidden="true">{on ? 'Widok z góry' : 'Teren w 3D'}</span>
        <span className="view3d-short" aria-hidden="true">3D</span>
      </button>
      {on && exaggeration !== null && (
        <span className="glass view3d-note">LIDAR GUGiK, wysokości ×{exaggeration}</span>
      )}
    </div>
  )
}

export function Legend({ terrain, base }: { terrain: RetentionAnalysis; base: BaseLayer }) {
  const weirs = terrain.ditches.reduce((n, d) => n + d.weir_count, 0)
  return (
    <aside className="glass legend" aria-label="Legenda mapy">
      <ul>
        <li>
          <span className="swatch swatch-parcel" aria-hidden="true" /> Twoja działka
        </li>
        {terrain.sites.length > 0 && (
          <li>
            <span className="swatch swatch-site" aria-hidden="true" /> Miejsca na wodę ({terrain.sites.length})
          </li>
        )}
        {terrain.ditches.length > 0 && (
          <li>
            <span className="swatch swatch-ditch" aria-hidden="true" /> Rowy ({terrain.ditches.length})
          </li>
        )}
        {weirs > 0 && (
          <li>
            <span className="swatch swatch-weir" aria-hidden="true" /> Proponowane zastawki ({weirs})
          </li>
        )}
        {base === 'relief' && terrain.flow.length > 0 && (
          <li>
            <span className="swatch swatch-flow" aria-hidden="true" /> Drogi spływu wody
          </li>
        )}
      </ul>
      {base === 'relief' && terrain.relief && (
        <div className="relief-scale">
          <span className="relief-ramp" aria-hidden="true" />
          <span className="relief-labels">
            <span>niecka, zbiera wodę</span>
            <span>teren wyżej</span>
          </span>
          <span className="muted">
            do {fmt.num(terrain.relief.spread_m * 100)} cm poniżej otoczenia · LIDAR GUGiK
          </span>
        </div>
      )}
    </aside>
  )
}
