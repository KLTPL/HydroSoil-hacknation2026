import type { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useState } from 'react'
import { elevationTiles, fetchElevation } from '../api'
import type { Parcel } from '../model'
import { tiltedCamera } from './framing'

const DEM_SOURCE = 'lidar-dem'
const SHADE_SOURCE = 'lidar-dem-shade' // MapLibre advises a separate source for hillshade
const SHADE_LAYER = 'lidar-shade'
const PITCH = 62
const TURN_DEG = 25
const MAX_ZOOM = 18
const MOVE_MS = 2600
/** Exaggerate until the terrain spans about this many metres, so flat fields still show. */
const TARGET_RELIEF_M = 25
const MAX_EXAGGERATION = 12

export function exaggerationFor(reliefM: number): number {
  return Math.round(Math.min(MAX_EXAGGERATION, Math.max(1, TARGET_RELIEF_M / Math.max(reliefM, 0.1))))
}

/** 3D view of the analysed area from LIDAR: the field rises, the camera tilts and turns.
 * Returns the vertical exaggeration while on, null otherwise. */
export function useTerrain3d(map: MapLibreMap | null, parcel: Parcel | null, on: boolean): number | null {
  const [exaggeration, setExaggeration] = useState<number | null>(null)

  useEffect(() => {
    if (!map || !parcel || !on) return
    const parcelId = parcel.id
    const controller = new AbortController()
    let added = false
    fetchElevation(parcelId, controller.signal).then(({ bounds, relief_m }) => {
      const tiles = { type: 'raster-dem' as const, tiles: [elevationTiles(parcelId)], tileSize: 256, encoding: 'terrarium' as const, bounds, minzoom: 12, maxzoom: 16 }
      map.addSource(DEM_SOURCE, tiles)
      map.addSource(SHADE_SOURCE, tiles)
      map.addLayer(
        {
          id: SHADE_LAYER,
          type: 'hillshade',
          source: SHADE_SOURCE,
          paint: { 'hillshade-exaggeration': 0.6, 'hillshade-shadow-color': '#1a2630', 'hillshade-highlight-color': '#fff8e6' },
        },
        'kieg',
      )
      added = true
      const factor = exaggerationFor(relief_m)
      map.setTerrain({ source: DEM_SOURCE, exaggeration: factor })
      // The tilted parcel stays whole in the map the cards leave free.
      const camera = tiltedCamera(map, parcel.geometry, PITCH, map.getBearing() - TURN_DEG, MAX_ZOOM)
      map.easeTo({ ...camera, duration: MOVE_MS })
      setExaggeration(factor)
    }, (error: unknown) => {
      if (!controller.signal.aborted) throw error
    })
    return () => {
      controller.abort()
      setExaggeration(null)
      if (!added) return
      map.setTerrain(null)
      map.removeLayer(SHADE_LAYER)
      map.removeSource(DEM_SOURCE)
      map.removeSource(SHADE_SOURCE)
      map.easeTo({ ...tiltedCamera(map, parcel.geometry, 0, 0, MAX_ZOOM), duration: MOVE_MS / 2 })
    }
  }, [map, parcel, on])

  return exaggeration
}
