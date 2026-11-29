import type { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Parcel } from '../model'
import { frameClear, tiltedCamera } from './framing'
import { bounds, isPhone, viewPadding } from './geometry'

/** The sheet animates or follows a finger: reframe once it has rested this long. */
const SETTLE_MS = 150

/** Phones: lowering or raising the bottom sheet reframes the parcel in the map it leaves. */
export function useSheetReframe(map: MapLibreMap | null, parcel: Parcel | null, hasTerrain: boolean) {
  const latest = useRef({ parcel, hasTerrain })
  useLayoutEffect(() => {
    latest.current = { parcel, hasTerrain }
  })

  useEffect(() => {
    const panel = document.querySelector('.panel')
    if (!map || !panel) return
    let height = panel.getBoundingClientRect().height
    let timer = 0
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.borderBoxSize[0].blockSize
      if (next === height) return
      height = next
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        const { parcel: target, hasTerrain: framed } = latest.current
        if (!isPhone() || !target || panel.hasAttribute('data-dragging')) return
        const box = bounds(target.geometry)
        // 3D keeps its tilt and turn
        const pitch = map.getPitch()
        if (pitch > 0) map.easeTo(tiltedCamera(map, target.geometry, pitch, map.getBearing(), 18))
        else if (framed) frameClear(map, box, 17)
        else map.fitBounds(box, { padding: viewPadding(), maxZoom: 17 })
      }, SETTLE_MS)
    })
    observer.observe(panel)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [map])
}
