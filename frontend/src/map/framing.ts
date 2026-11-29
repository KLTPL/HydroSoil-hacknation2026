import type { JumpToOptions, LngLatBoundsLike, Map as MapLibreMap, PaddingOptions } from 'maplibre-gl'
import type { Geometry } from '../model'
import { boxAround, points, viewPadding } from './geometry'

/** Cards anchored to the bottom of the map that the parcel should not sit under. */
const BOTTOM_CARDS = ['.rain-control', '.legend']

/**
 * Each bottom card can be cleared by framing above it or beside it. Padding the whole bottom
 * edge wastes the width a short card leaves free, so try every way and keep the closest view.
 */
function candidates(map: MapLibreMap, base: Required<PaddingOptions>, extra: number) {
  const box = map.getContainer().getBoundingClientRect()
  const freeMid = box.left + (base.left + box.width - base.right) / 2
  const cards = BOTTOM_CARDS.flatMap((selector) => {
    const rect = map.getContainer().parentElement?.querySelector(selector)?.getBoundingClientRect()
    return rect && rect.width > 0 ? [rect] : []
  })
  let options = [base]
  for (const card of cards) {
    options = options.flatMap((padding) => {
      const above = { ...padding, bottom: Math.max(padding.bottom, box.bottom - card.top + extra) }
      const beside = { ...padding }
      if (card.left + card.width / 2 > freeMid)
        beside.right = Math.max(padding.right, box.right - card.left + extra)
      else beside.left = Math.max(padding.left, card.right - box.left + extra)
      return [above, beside]
    })
  }
  return options
}

/** Padding around the free part of the map that shows the box largest. */
function clearPadding(map: MapLibreMap, box: LngLatBoundsLike, maxZoom: number, extra: number) {
  // On phones the rain card spans the map strip above the sheet, so only framing above it wins.
  // That strip, like a landscape phone's map, is short: hug the cards closer.
  const tight = window.matchMedia('(width < 720px), (height < 520px)').matches
  const options = candidates(map, viewPadding(extra), tight ? 12 : extra)
  const zoomFor = (padding: PaddingOptions) =>
    map.cameraForBounds(box, { padding, maxZoom })?.zoom ?? -Infinity
  return options.reduce((a, b) => (zoomFor(b) > zoomFor(a) ? b : a))
}

/** Fits the box into the free part of the map that shows it largest. */
export function frameClear(map: MapLibreMap, box: LngLatBoundsLike, maxZoom: number, extra = 60) {
  map.fitBounds(box, { padding: clearPadding(map, box, maxZoom, extra), maxZoom })
}

/**
 * The camera at this pitch and bearing that fills the free part of the map with the outline.
 * fitBounds ignores pitch, so try cameras without drawing them: project the outline, move its
 * middle onto the free area's and zoom by the size left over, a few times over.
 */
export function tiltedCamera(
  map: MapLibreMap,
  geometry: Geometry,
  pitch: number,
  bearing: number,
  maxZoom: number,
): JumpToOptions {
  const outline = points(geometry) as [number, number][]
  const box = boxAround(outline)
  const pad = clearPadding(map, box, maxZoom, 60)
  const { clientWidth: width, clientHeight: height } = map.getContainer()
  const free = {
    x: (pad.left + width - pad.right) / 2,
    y: (pad.top + height - pad.bottom) / 2,
    width: width - pad.left - pad.right,
    height: height - pad.top - pad.bottom,
  }
  const saved = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }
  let camera: JumpToOptions = {
    center: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2],
    zoom: map.getZoom(),
    pitch,
    bearing,
  }
  for (let i = 0; i < 5; i++) {
    map.jumpTo(camera)
    const screen = outline.map((p) => map.project(p))
    const xs = screen.map((p) => p.x)
    const ys = screen.map((p) => p.y)
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const scale = Math.min(free.width / (right - left), free.height / (bottom - top))
    const centre = map.unproject([
      width / 2 + (left + right) / 2 - free.x,
      height / 2 + (top + bottom) / 2 - free.y,
    ])
    camera = { ...camera, center: centre, zoom: Math.min(maxZoom, map.getZoom() + Math.log2(scale)) }
  }
  map.jumpTo(saved)
  return camera
}
