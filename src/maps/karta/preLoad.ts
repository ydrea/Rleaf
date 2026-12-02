
// preLoad.ts
import L, { type Map as LeafletMap } from 'leaflet'

export interface PreloadTileLayer {
  id?: string
  urlTemplate: string
  bounds?: [[number, number], [number, number]] // [[south, west], [north, east]]
  minZoom?: number
  maxNativeZoom?: number
  maxZoom?: number
  subdomains?: string[]
}

const MAX_MERCATOR_LAT = 85.05112878

export async function preloadTiles(
  map: LeafletMap,
  layers: PreloadTileLayer[],
  { buffer = 0, concurrency = 6 }: { buffer?: number; concurrency?: number } = {}
) {
  const rawZoom = map.getZoom()
  const viewBounds = map.getBounds()
  if (rawZoom === undefined || Number.isNaN(rawZoom) || !viewBounds.isValid()) {
    return
  }

  const mapZoom = Math.max(0, Math.floor(rawZoom))

  const latLngToTile = (lat: number, lng: number, z: number) => {
    const n = Math.pow(2, z)
    const maxIdx = n - 1
    const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat))
    const wrappedLng = ((((lng + 180) % 360) + 360) % 360) - 180
    const r = (clampedLat * Math.PI) / 180

    const x = Math.min(
      maxIdx,
      Math.max(0, Math.floor(((wrappedLng + 180) / 360) * n))
    )
    const y = Math.min(
      maxIdx,
      Math.max(
        0,
        Math.floor(
          ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
        )
      )
    )
    return { x, y, maxIdx }
  }

  const urls = new Set<string>()

  for (const layer of layers) {
    if (layer.minZoom !== undefined && mapZoom < layer.minZoom) continue
    if (layer.maxZoom !== undefined && mapZoom > layer.maxZoom) continue

    // Clamp requested tile zoom to maxNativeZoom so missing high-zoom tiles aren't fetched
    const targetZoom =
      layer.maxNativeZoom !== undefined
        ? Math.min(mapZoom, Number(layer.maxNativeZoom))
        : mapZoom

    let targetBounds = viewBounds
    if (layer.bounds) {
      const layerBounds = L.latLngBounds(layer.bounds)
      if (!viewBounds.intersects(layerBounds)) continue

      targetBounds = L.latLngBounds(
        [
          Math.max(viewBounds.getSouth(), layerBounds.getSouth()),
          Math.max(viewBounds.getWest(), layerBounds.getWest()),
        ],
        [
          Math.min(viewBounds.getNorth(), layerBounds.getNorth()),
          Math.min(viewBounds.getEast(), layerBounds.getEast()),
        ]
      )
    }

    const nw = latLngToTile(
      targetBounds.getNorth(),
      targetBounds.getWest(),
      targetZoom
    )
    const se = latLngToTile(
      targetBounds.getSouth(),
      targetBounds.getEast(),
      targetZoom
    )

    const minX = Math.max(0, nw.x - buffer)
    const maxX = Math.min(nw.maxIdx, se.x + buffer)
    const minY = Math.max(0, nw.y - buffer)
    const maxY = Math.min(se.maxIdx, se.y + buffer)

    const subs = layer.subdomains ?? ['a', 'b', 'c']
    let subIdx = 0

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const url = layer.urlTemplate
          .replace('{s}', subs[subIdx++ % subs.length])
          .replace('{z}', String(targetZoom))
          .replace('{x}', String(x))
          .replace('{y}', String(y))
        urls.add(url)
      }
    }
  }

  const queue = Array.from(urls)
  let cursor = 0

  const worker = async () => {
    while (cursor < queue.length) {
      const url = queue[cursor++]
      await fetch(url, { mode: 'no-cors' }).catch(() => {})
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, queue.length) }, () => worker())
  )
}
/*
```

### Steps to Apply and Verify

1. **Add maxNativeZoom and bounds to each active layer:** 2 min.
Pass `maxNativeZoom` (as a number) and `bounds: [[south, west], [north, east]]` on every `PreloadTileLayer` entry matching your `TileLayer` configuration.
*Verification:* Log the active layers passed to `preloadTiles` and confirm `maxNativeZoom` is a number (for example `16`) and `bounds` matches the layer's coverage box.


2. **Test zooming past maxNativeZoom:** 2 min.
Zoom the map to a level above `maxNativeZoom` (for example zoom `17` or `18`) and trigger `preloadTiles`.
*Verification:* Inspect the preloaded URLs or Network tab and confirm `{z}` is clamped to `maxNativeZoom` (for example `/16/{x}/{y}.png`) rather than `/17/` or `/18/`.


3. **Test panning outside layer bounds:** 2 min.
Pan the map so part of the viewport extends outside `layer.bounds` (or completely outside it) and run `preloadTiles`.
*Verification:* Tiles outside `layer.bounds` are omitted from the preload queue, and if `viewBounds` does not intersect `layer.bounds`, zero tiles are queued for that layer.


### If Tiles Still 404 Inside Bounds and Native Zoom

* **Non-rectangular coverage:** A rectangular `bounds` box still includes corners outside an irregular administrative border or polygon mask; if `404`s persist along edges, tighten `bounds` or handle missing tiles with a fallback layer such as `Leaflet.TileLayer.Fallback`.
* **String zoom values:** Keep `maxNativeZoom` typed as `number` so string concatenation never corrupts zoom math.

import type { Map as LeafletMap } from 'leaflet'

export interface PreloadOptions {
  buffer?: number
  concurrency?: number
  cacheName?: string // e.g. 'leaflet-tiles-v1' for persistent Cache Storage
  subdomains?: string[]
}

const MAX_MERCATOR_LAT = 85.05112878

export async function preloadTiles(
  map: LeafletMap,
  layers: string[],
  {
    buffer = 0,
    concurrency = 6,
    cacheName,
    subdomains = ['a', 'b', 'c'],
  }: PreloadOptions = {}
) {
  const rawZoom = map.getZoom()
  const bounds = map.getBounds()
  if (rawZoom === undefined || Number.isNaN(rawZoom) || !bounds.isValid()) {
    return
  }

  const zoom = Math.max(0, Math.floor(rawZoom))
  const n = Math.pow(2, zoom)
  const maxIdx = n - 1

  const clampLat = (lat: number) =>
    Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat))

  const toTile = ({ lat, lng }: { lat: number; lng: number }) => {
    const clampedLat = clampLat(lat)
    const wrappedLng = ((((lng + 180) % 360) + 360) % 360) - 180
    const r = (clampedLat * Math.PI) / 180

    const x = Math.min(
      maxIdx,
      Math.max(0, Math.floor(((wrappedLng + 180) / 360) * n))
    )
    const y = Math.min(
      maxIdx,
      Math.max(
        0,
        Math.floor(
          ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n
        )
      )
    )
    return { x, y }
  }

  const nw = toTile(bounds.getNorthWest())
  const se = toTile(bounds.getSouthEast())

  const minX = Math.max(0, nw.x - buffer)
  const maxX = Math.min(maxIdx, se.x + buffer)
  const minY = Math.max(0, nw.y - buffer)
  const maxY = Math.min(maxIdx, se.y + buffer)

  const urls: string[] = []
  let subIndex = 0

  for (const tpl of layers) {
    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const s = subdomains[subIndex++ % subdomains.length]
        const url = tpl
          .replace('{s}', s)
          .replace('{z}', String(zoom))
          .replace('{x}', String(x))
          .replace('{y}', String(y))
        urls.push(url)
      }
    }
  }

  const cache =
    cacheName && typeof caches !== 'undefined'
      ? await caches.open(cacheName)
      : null

  let cursor = 0
  const worker = async () => {
    while (cursor < urls.length) {
      const url = urls[cursor++]
      try {
        if (cache) {
          const existing = await cache.match(url)
          if (existing) continue

          // CORS is required to read/store a non-opaque response in Cache Storage
          const res = await fetch(url, { mode: 'cors' })
          if (res.ok) {
            await cache.put(url, res)
          }
        } else {
          await fetch(url, { mode: 'no-cors' })
        }
      } catch {
        // Ignore individual tile fetch/CORS errors so one bad tile doesn't stop others
      }
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, urls.length) },
    () => worker()
  )
  await Promise.all(workers)
}
// // preLoad.ts
// import type { Map as LeafletMap } from 'leaflet'

// export async function preloadTiles(
//   map: LeafletMap, 
//   layers: string[], 
//   { buffer = 0 }: { buffer?: number } = {}
// ) {
//   const zoom = map.getZoom()
//   const n = Math.pow(2, zoom)
  
//   const toTile = ({ lat, lng }: { lat: number; lng: number }) => {
//     const r = (lat * Math.PI) / 180
//     return {
//       x: Math.floor(((lng + 180) / 360) * n),
//       y: Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n),
//     }
//   }
  
//   const bounds = map.getBounds()
//   const nw = toTile(bounds.getNorthWest())
//   const se = toTile(bounds.getSouthEast())

//   for (const tpl of layers) {
//     for (let x = nw.x - buffer; x <= se.x + buffer; x++) {
//       for (let y = nw.y - buffer; y <= se.y + buffer; y++) {
//         const url = tpl.replace('{z}', zoom.toString())
//                          .replace('{x}', x.toString())
//                          .replace('{y}', y.toString())
//         fetch(url, { mode: 'no-cors' }).catch(() => {})
//       }
//     }
//     await new Promise(r => setTimeout(r, 0)) // yield per layer
//   }
// }
*/