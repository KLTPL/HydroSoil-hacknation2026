import type { LngLatBoundsLike, PaddingOptions } from 'maplibre-gl'
import type { Geometry } from '../model'

export function points(geometry: Geometry): number[][] {
  return geometry.coordinates.flat(geometry.type === 'Polygon' ? 1 : 2) as number[][]
}

/** West, south, east, north around the points. */
export function boxAround(pts: number[][]): [number, number, number, number] {
  const lons = pts.map((p) => p[0])
  const lats = pts.map((p) => p[1])
  return [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)]
}

export function bounds(geometry: Geometry): LngLatBoundsLike {
  return boxAround(points(geometry))
}

/** Label position: the vertex average of the outer ring (good enough for compact hollows). */
export function centre(geometry: Geometry): [number, number] {
  const ring = (geometry.type === 'Polygon'
    ? geometry.coordinates[0]
    : geometry.coordinates[0][0]) as number[][]
  const sum = ring.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0])
  return [sum[0] / ring.length, sum[1] / ring.length]
}

function ringContains(ring: number[][], lon: number, lat: number): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Even-odd point-in-polygon over all rings, so holes count as outside. */
export function contains(geometry: Geometry, lon: number, lat: number): boolean {
  const polygons = (geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.coordinates) as number[][][][]
  return polygons.some(
    (rings) => rings.filter((ring) => ringContains(ring, lon, lat)).length % 2 === 1,
  )
}

export const isPhone = () => window.matchMedia('(width < 720px)').matches

/** The panel floats over the map; keep fitted features in the part of the map left visible. */
export function viewPadding(extra = 60): Required<PaddingOptions> {
  const panel = document.querySelector('.panel')?.getBoundingClientRect()
  const mobile = isPhone()
  // Phones leave only a strip of map above the sheet: keep the sides and bottom tight. The top
  // keeps the full margin, clear of the map tools.
  const edge = mobile ? Math.min(extra, 20) : extra
  return {
    top: extra,
    left: edge,
    right: edge + (!mobile && panel ? window.innerWidth - panel.left : 0),
    bottom: edge + (mobile && panel ? window.innerHeight - panel.top : 0),
  }
}
