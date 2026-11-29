import type { Map as MapLibreMap } from 'maplibre-gl'
import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Parcel } from '../model'
import { frameClear } from './framing'
import { bounds, isPhone, viewPadding } from './geometry'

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
    let frame = 0
    const observer = new ResizeObserver(([entry]) => {
      const next = entry.borderBoxSize[0].blockSize
      if (next === height) return
      height = next
      const { parcel: target, hasTerrain: framed } = latest.current
      if (!isPhone() || !target) return
      // Next frame: the map cards have moved with the sheet by then.
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = bounds(target.geometry)
        if (framed) frameClear(map, box, 17)
        else map.fitBounds(box, { padding: viewPadding(), maxZoom: 17 })
      })
    })
    observer.observe(panel)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [map])
}
