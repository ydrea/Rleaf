import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { MapContainer, Marker, Popup, TileLayer, useMap, ZoomControl } from 'react-leaflet'
import MarkerClusterGroup from 'react-leaflet-cluster'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'react-tabs/style/react-tabs.css'
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css'
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css'

import type { Photo } from '../../types/types'
import type { RootState } from '../../redux/store'
import { getPhotos } from '../../redux/rtk/gallerySlice'
import { useAppDispatch } from '../../redux/hooks'
import { useWindowWidth } from '../../services/use-window-width/use-window-width'
import { ImageWithSuspense } from '../../components/ImageWithSuspense/ImageWithSuspense'
import { BetterWMS } from './components/BetterWMS/BetterWMS'
import {
  HardcodedLayersControl,
  type BaseLayerId,
  type LayerId,
  type PhotoFilter,
} from './components/Softcoded'
import { layers } from './constants'
import { preloadTiles, type PreloadTileLayer } from './preLoad'
import './Karta.sass'

interface SpomenikProperties {
  radni_naziv?: string
  mjesto?: string
  vrsta_objekta?: string
  namjena_radna?: string
  autor_radni?: string
  foto?: string | null
}

interface SpomenikMarker extends SpomenikProperties {
  latlng: L.LatLng
}

interface FototekaMarker extends Photo {
  latlng: L.LatLng
}

interface GeoJsonPoint {
  coordinates?: [number, number]
}

interface RawPhotoItem {
  signatura: string
  geometry?: string | GeoJsonPoint
}

interface SpomeniciFeature {
  geometry?: GeoJsonPoint
  properties?: SpomenikProperties
}

const createMarkerIcon = (className: string, iconSrc: string, alt: string) =>
  L.divIcon({
    className,
    html: `
      <div style="
        width: 32px; height: 32px;
        background: white;
        border: 3px solid #fff;
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      ">
        <img src="${iconSrc}" style="width: 20px; height: 20px;" alt="${alt}" />
      </div>
    `,
    iconSize:[16, 16],
    iconAnchor:[16, 16],
    popupAnchor: [0, -16],
  })

const fototekaIcon = createMarkerIcon('fototeka-marker', '/icons/fototeka.svg', 'Fototeka')
const spomenikIcon = createMarkerIcon('spomenik-marker', '/icons/spomenici.svg', 'Spomenik')

function parseCoordinates(rawGeometry: unknown): [number, number] | null {
  try {
    const parsed: unknown =
      typeof rawGeometry === 'string' ? JSON.parse(rawGeometry) : rawGeometry

    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'coordinates' in parsed &&
      Array.isArray((parsed as GeoJsonPoint).coordinates)
    ) {
      const coords = (parsed as GeoJsonPoint).coordinates
      if (coords && typeof coords[0] === 'number' && typeof coords[1] === 'number') {
        return [coords[0], coords[1]]
      }
    }
  } catch {
    return null
  }
  return null
}

const GestureHandling = () => {
  const map = useMap()

  useEffect(() => {
    const el = map.getContainer()

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && el.contains(e.target as Node)) {
        map.dragging.enable()
      }
    }
    const onMouseUp = () => map.dragging.disable()

    map.dragging.disable()
    map.scrollWheelZoom.enable()

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('mouseup', onMouseUp)

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('mouseup', onMouseUp)
      map.dragging.enable()
    }
  }, [map])

  return null
}

const FiksniElementiLayer = () => {
  const map = useMap()

  useEffect(() => {
    const layer = L.tileLayer(
      'https://agr.hr{z}/{x}/{y}.png',
      {
        zIndex: 1001,
        opacity: 1,
        minZoom: 8,
        maxZoom: 18,
        maxNativeZoom: 18,
        minNativeZoom: 8,
      }
    )

    layer.addTo(map)
    return () => {
      map.removeLayer(layer)
    }
  }, [map])

  return null
}

interface MapZoomerProps {
  position: L.LatLng | null
  isShowOnMap: boolean
  photoId?: string
}

const MapZoomer = ({ position, isShowOnMap, photoId }: MapZoomerProps) => {
  const map = useMap()
  const hasZoomed = useRef(false)

  useEffect(() => {
    hasZoomed.current = false
  }, [photoId])

  useEffect(() => {
    if (!position) return

    const offsetPosition = L.latLng(position.lat - 0.005, position.lng)
    if (isShowOnMap && !hasZoomed.current) {
      hasZoomed.current = true
      map.flyTo(offsetPosition, 15, { animate: true, duration: 0.5 })
    } else if (!isShowOnMap) {
      map.panTo(offsetPosition, { animate: true, duration: 0.5 })
    }
  }, [position, isShowOnMap, photoId, map])

  return null
}

const BANIJA_BOUNDS: [[number, number], [number, number]] = [
  [44.9, 15.8],
  [45.6, 16.9],
]

type MapLayerId = LayerId | 'fiksni_elementi'

interface TilePreloaderProps {
  kartografije: string
  baseLayer: BaseLayerId
  activeLayers: ReadonlySet<MapLayerId>
}

// interface TilePreloaderProps {
//   kartografije: string
//   baseLayer: BaseLayerId
//   activeLayers: ReadonlySet<LayerId>
// }

const TilePreloader = ({ kartografije, baseLayer, activeLayers }: TilePreloaderProps) => {
  const map = useMap()

  useEffect(() => {
    if (!map) return

    const currentLayers: PreloadTileLayer[] = []

    if (baseLayer === 'reljef') {
      currentLayers.push({
        id: 'reljef',
        urlTemplate:
          'https://agr.hr{z}/{x}/{y}.jpg',
        bounds: BANIJA_BOUNDS,
        maxNativeZoom: 16,
      })
    }

    if (activeLayers.has('topografska') && kartografije) {
      currentLayers.push({
        id: 'topografska',
        urlTemplate: kartografije,
        bounds: BANIJA_BOUNDS,
        maxNativeZoom: 16,
      })
    }

    if (activeLayers.has('fiksni_elementi')) {
      currentLayers.push({
        id: 'fiksni_elementi',
        urlTemplate:
          'https://agr.hr{z}/{x}/{y}.png',
        bounds: BANIJA_BOUNDS,
        maxNativeZoom: 18,
      })
    }

    const run = () => {
      preloadTiles(map, currentLayers, { buffer: 0 }).catch(console.error)
    }

    map.whenReady(run)
    map.on('moveend zoomend', run)

    return () => {
      map.off('moveend zoomend', run)
    }
  }, [map, kartografije, baseLayer, activeLayers])

  return null
}

export const Karta = () => {
  const { photoId } = useParams()
  const location = useLocation()
  const dispatch = useAppDispatch()
  const windowWidth = useWindowWidth()
  const photos = useSelector((state: RootState) => state.gallery.photos)

  const [kartografije] = useState<string>(
    'https://agr.hr{z}/{x}/{y}.png'
  )
//   const [baseLayer, setBaseLayer] = useState<BaseLayerId>('reljef')
//   const [activeLayers, setActiveLayers] = useState<Set<LayerId>>(
//     () => new Set<LayerId>(['fiksni_elementi', 'topografska'])
//   )
const [baseLayer, setBaseLayer] = useState<BaseLayerId>('reljef')
const [activeLayers, setActiveLayers] = useState<Set<MapLayerId>>(
  new Set(['fiksni_elementi', 'topografska'])
)

  const [currentPhoto, setCurrentPhoto] = useState<Photo | null>(null)
  const [popupPosition, setPopupPosition] = useState<L.LatLng | null>(null)
  const [imageError, setImageError] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [fototekaMarkers, setFototekaMarkers] = useState<FototekaMarker[]>([])
  const [spomeniciMarkers, setSpomeniciMarkers] = useState<SpomenikMarker[]>([])
  const [currentSpomenik, setCurrentSpomenik] = useState<SpomenikMarker | null>(null)
  const [spomenikPopupPosition, setSpomenikPopupPosition] = useState<L.LatLng | null>(null)
  const [spomeniciPhotoFilter, setSpomeniciPhotoFilter] = useState<PhotoFilter>('all')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const fetchSpomenici = async () => {
      try {
        const response = await fetch(
          'https://agr.hr'
        )
        if (!response.ok) throw new Error('Network response was not ok')
        const data: { features?: SpomeniciFeature[] } = await response.json()

        const merged: SpomenikMarker[] = (data.features ?? []).flatMap((feature) => {
          const coords = parseCoordinates(feature.geometry)
          if (!coords) return []
          const [lng, lat] = coords
          return [{ ...feature.properties, latlng: L.latLng(lat, lng) }]
        })

        setSpomeniciMarkers(merged)
      } catch (error: unknown) {
        console.error('❌ Error fetching spomenici:', error)
      }
    }

    fetchSpomenici()
  }, [])

  const isShowOnMap =
    typeof location.state === 'object' &&
    location.state !== null &&
    (location.state as { showOnMap?: boolean }).showOnMap === true

  useEffect(() => {
    const fetchAllMarkers = async () => {
      try {
        const response = await fetch('https://croatianlandscape.hr')
        if (!response.ok) throw new Error('Network response was not ok')
        const data: RawPhotoItem[] = await response.json()

        const merged: FototekaMarker[] = data.flatMap((item) => {
          const coords = parseCoordinates(item.geometry)
          if (!coords) return []

          const [lng, lat] = coords
          const photoMatch = photos.find((p) => p.signatura === item.signatura)

          return [
            {
              ...(photoMatch ?? ({} as Photo)),
              id: photoMatch?.id ?? (item.signatura as unknown as number),
              signatura: item.signatura,
              foto_url: `${import.meta.env.VITE_SERVER_PUB}/${item.signatura}`,
              latlng: L.latLng(lat, lng),
            },
          ]
        })

        setFototekaMarkers(merged)
      } catch (error: unknown) {
        console.error('❌ Error in fetchAllMarkers:', error)
      }
    }

    fetchAllMarkers()
  }, [photos])


//...
}