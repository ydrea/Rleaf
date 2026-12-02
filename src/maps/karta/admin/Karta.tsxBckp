/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMap, Marker, MapContainer, TileLayer, LayersControl, ZoomControl, Popup } from 'react-leaflet'
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import type { LayersControlEvent } from 'leaflet'
// eslint-disable-next-line import/order
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'react-tabs/style/react-tabs.css'

import MarkerClusterGroup from 'react-leaflet-cluster'
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css'
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css'

import type { Photo } from '../../types/types'
import type { RootState } from '../../redux/store'
import { layers } from './constants'
import { BetterWMS } from './components/BetterWMS/BetterWMS'
import { getPhotos } from '../../redux/rtk/gallerySlice'
// import { SingleMarker } from './components/SingleMarker/SingleMarker'
import { useAppDispatch } from '../../redux/hooks'
import { useWindowWidth } from '../../services/use-window-width/use-window-width'
import { ImageWithSuspense } from '../../components/ImageWithSuspense/ImageWithSuspense'
import './Karta.sass'
import { CustomLayersControl } from './components/CustomLayersControl'
import { preloadTiles } from './preLoad'

//
const fototekaIcon = L.divIcon({
  className: 'fototeka-marker',
  html: `
    <div style="
      width: 32px; height: 32px;
      background: white;
      border: 3px solid #fff;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    ">
      <img src="/icons/fototeka.svg" style="width: 20px; height: 20px;" alt="Fototeka" />
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
})

const spomenikIcon = L.divIcon({
  className: 'spomenik-marker',
  html: `
    <div style="
      width: 32px; height: 32px;
      background: white;
      border: 3px solid #fff;
      border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    ">
      <img src="/icons/spomenici.svg" style="width: 20px; height: 20px;" alt="Spomenik" />
    </div>
  `,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
  popupAnchor: [0, -16],
})

const LayerHandler = ({
  kartografijeSet,
  onLayersChange
}: {
  kartografijeSet: (url: string) => void
  onLayersChange: (activeLayers: Set<string>) => void
}) => {
  const map = useMap()
  useEffect(() => {
    const activeLayers = new Set<string>()

    const handleBaseLayerChange = (e: LayersControlEvent) => {
      if (e.name === 'reljef') {
        kartografijeSet('https://landscape.agr.hr/tiles/banija_kartografija_cb/{z}/{x}/{y}.png')
      } else {
        kartografijeSet('https://landscape.agr.hr/tiles/banija_kartografija_dof/{z}/{x}/{y}.png')
      }
    }

    const handleOverlayChange = (e: any) => {
      const layerName = e.name
      const layerConfig = Object.values(layers).find(l => l.name === layerName)
      const layerId = layerConfig?.id

      if (!layerId) return

      if (e.type === 'overlayadd') {
        activeLayers.add(layerId)
      } else if (e.type === 'overlayremove') {
        activeLayers.delete(layerId)
      }
      onLayersChange(new Set(activeLayers))
    }

    map.on('baselayerchange', handleBaseLayerChange)
    map.on('overlayadd', handleOverlayChange)
    map.on('overlayremove', handleOverlayChange)
    return () => {
      map.off('baselayerchange', handleBaseLayerChange)
      map.off('overlayadd', handleOverlayChange)
      map.off('overlayremove', handleOverlayChange)
    }
  }, [map, kartografijeSet, onLayersChange])
  return null
}

const GestureHandling = () => {
  const map = useMap()
  
  useEffect(() => {
    const el = map.getContainer()
    
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && el.contains(e.target as Node)) map.dragging.enable()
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

const MapZoomer = ({ position, isShowOnMap, photoId }: { position: L.LatLng | null, isShowOnMap: boolean, photoId?: string }) => {
  const map = useMap()
  const hasZoomed = useRef(false)

  useEffect(() => {
    hasZoomed.current = false
  }, [photoId])

  useEffect(() => {
    console.log('position',position);
    
    if (position) {
      const offsetPosition = L.latLng(position.lat - 0.005, position.lng)
      console.log('offsetPosition',offsetPosition);
      
      if (isShowOnMap && !hasZoomed.current) {
        hasZoomed.current = true
        map.flyTo(offsetPosition, 15, { animate: true, duration: 0.5 })
      } else if (!isShowOnMap) {
        map.panTo(offsetPosition, { animate: true, duration: 0.5 })
      }
    }
  }, [position, isShowOnMap, photoId, map])

  return null
}

export const Karta = () => {
  const { photoId } = useParams()
  const location = useLocation()
  const dispatch = useAppDispatch()
  const windowWidth = useWindowWidth()
  const photos = useSelector((state: RootState) => state.gallery.photos)

  const [kartografije, kartografijeSet] = useState<string>(
    'https://landscape.agr.hr/tiles/banija_kartografija_cb/{z}/{x}/{y}.png'
  )

  const [activeLayers, setActiveLayers] = useState<Set<string>>(new Set())
  const [currentPhoto, currentPhotoSet] = useState<Photo | null>(null)
  const [popupPosition, setPopupPosition] = useState<L.LatLng | null>(null)
  const [imageError, setImageError] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [fototekaMarkers, setFototekaMarkers] = useState<(Photo & { latlng: L.LatLng })[]>([])
const [isLoading, setIsLoading] = useState(false)

// spomenici
const [spomeniciMarkers, setSpomeniciMarkers] = useState<(any & { latlng: L.LatLng })[]>([])

useEffect(() => {
  const fetchSpomenici = async () => {
    try {
      const response = await fetch(
        'https://landscape.agr.hr/qgis/?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=preklop_spomenici&OUTPUTFORMAT=geojson&SRSNAME=EPSG:4326'
      )
      if (!response.ok) throw new Error('Network response was not ok')
      const data = await response.json()
console.log(data);

      const merged = data.features.map((feature: any) => {
        if (!feature.geometry || !feature.geometry.coordinates) return null
        const [lng, lat] = feature.geometry.coordinates
        return {
          ...feature.properties,
          latlng: L.latLng(lat, lng)
        }
      }).filter(Boolean)

      setSpomeniciMarkers(merged as any)
    } catch (error) {
      console.error('❌ Error fetching spomenici:', error)
    }
  }

  fetchSpomenici()
}, [])

  // dolazis li iz Photo.tsx?
  const isShowOnMap = location.state?.showOnMap === true

  // Dohvati markere
  useEffect(() => {
    const fetchAllMarkers = async () => {
      try {
        const response = await fetch(`https://server.croatianlandscape.hr/json_photos`)
        if (!response.ok) throw new Error('Network response was not ok')
        const data = await response.json()

        const merged = data.map((item: any) => {
          if (!item || !item.geometry) return null

          const photoMatch = photos.find(p => p.signatura === item.signatura)
          const geometry = typeof item.geometry === 'string' ? JSON.parse(item.geometry) : item.geometry
          if (!geometry.coordinates) return null

          const [lng, lat] = geometry.coordinates

          return {
            id: photoMatch?.id || item.signatura,
            signatura: item.signatura,
            foto_url: `${import.meta.env.VITE_SERVER_PUB}/${item.signatura}`,
            latlng: L.latLng(lat, lng)
          }
        }).filter(Boolean)

        setFototekaMarkers(merged as any)
      } catch (error) {
        console.error('❌ Error in fetchAllMarkers:', error)
      }
    }

    fetchAllMarkers()
  }, [photos])

//   // Preload tiles
const TilePreloader = ({ kartografije }: { kartografije: string }) => {
  const map = useMap()

  useEffect(() => {
    if (!map) return

    // Dynamically build layers based on current state
    const currentLayers = [
      'https://landscape.agr.hr/tiles/banija_reljef_light/{z}/{x}/{y}.jpg',
      kartografije,
      'https://landscape.agr.hr/tiles/banija_fiksni_elementi/{z}/{x}/{y}.png',
    ]

    const run = () => {
      preloadTiles(map, currentLayers, { buffer: 1 }).catch(console.error)
    }
    
    map.whenReady(run)
    map.on('moveend zoomend', run)

    return () => {
      map.off('moveend zoomend', run)
    }
  }, [map, kartografije]) // Re-runs if base map changes!

  return null
}


  // koristi pravi ID
  const handlePhotoSelect = (photo: Photo, latlng?: L.LatLng) => {
    setImageError(false)
    const fotoUrl = photo.foto_url ?? `${import.meta.env.VITE_SERVER_PUB}/${photo.signatura}`
    
    // Ako photo.id nije broj, nadji pravi ID u Reduxu
    let finalId = photo.id
    if (typeof finalId !== 'number') {
      const photoMatch = photos.find(p => p.signatura === photo.signatura)
      if (photoMatch) {
        finalId = photoMatch.id
      }
    }

    setPopupPosition(null)
  currentPhotoSet(null)
  
  setTimeout(() => {
    currentPhotoSet({ 
      ...photo, 
      id: finalId as number, 
      foto_url: fotoUrl 
    })
    
    if (latlng) setPopupPosition(latlng)
  }, 0)
}  
 
  const handleLayersChange = (layers: Set<string>) => {
    if (layers instanceof Set) setActiveLayers(layers)
    else setActiveLayers(new Set(layers))
  }

  // showOnMap programmatic logic
useEffect(() => {
  if (photoId) {
    setActiveLayers(prev => {
      const newSet = new Set(prev)
      newSet.add(layers.temafk.id as string)
      return newSet
    })
  }

  if (photoId && photos.length === 0) {
    dispatch(getPhotos())
  }

  if (photoId && photos.length > 0) {
    const photo = photos.find((photo: any) => photo.id === Number(photoId))

    if (photo) {
      const fotoUrl = photo.foto_url ?? `${import.meta.env.VITE_SERVER_PUB}/${photo.signatura}`
      currentPhotoSet({ ...photo, foto_url: fotoUrl })

      // 🔥 Koristi geojson koji već dolazi u photo objektu
      if (photo.geojson) {
        try {
          const geometry = typeof photo.geojson === 'string' ? JSON.parse(photo.geojson) : photo.geojson
          if (geometry && geometry.coordinates) {
            const [lng, lat] = geometry.coordinates
            setPopupPosition(L.latLng(lat, lng))
          } else {
            console.log('❌ Nema koordinata u geojson za:', photo.signatura)
          }
        } catch (e) {
          console.error('❌ Greška pri parsiranju geojson:', e)
        }
      } else {
        console.log('❌ Nema geojson polja za:', photo.signatura)
      }
    }
  }
}, [photoId, dispatch, photos])
// spomenici
const [currentSpomenik, currentSpomenikSet] = useState<any | null>(null)
const [spomenikPopupPosition, setSpomenikPopupPosition] = useState<L.LatLng | null>(null)

const handleSpomenikSelect = (spomenik: any, latlng?: L.LatLng) => {
  currentSpomenikSet(spomenik)
  if (latlng) setSpomenikPopupPosition(latlng)
}
//
  const { BaseLayer, Overlay } = LayersControl

  return (
    <div>
      <div className='map'>
        <section id='map-container' style={{ position: 'relative' }}>
  {isLoading && (
    <div className="map-spinner">
      <div className="spinner"></div>
      <p>Učitavam kartu...</p>
    </div>
  )}

  <MapContainer 
    center={[45.2, 16.2]}
    zoom={10}
    minZoom={8}
    maxZoom={18}
    style={{ width: '100%', height: '85vh', cursor: 'crosshair', marginTop: -80 }}
    zoomControl={false}
    ref={(map) => {
      if (map) {
        // Kad je mapa spremna, makni spinner
        map.whenReady(() => setIsLoading(false))
      }
    }}
  >
        {/* <section id='map-container'>
          <MapContainer
            center={[45.2, 16.2]}
            zoom={10}
            minZoom={8}
            maxZoom={28}
            style={{ width: '100%', height: '85vh', cursor: 'crosshair', marginTop: -80 }}
            zoomControl={false}
          > */}
 
  <TilePreloader kartografije={kartografije} />
            <GestureHandling />
            <LayerHandler kartografijeSet={kartografijeSet} onLayersChange={handleLayersChange} />
            <ZoomControl position='bottomright' />

        <MapZoomer position={popupPosition} isShowOnMap={isShowOnMap} photoId={photoId} />

            <CustomLayersControl collapsed={windowWidth < 1248} activeLayers={activeLayers}>
              <BaseLayer checked name='reljef'>
                <TileLayer url='https://landscape.agr.hr/tiles/banija_reljef_light/{z}/{x}/{y}.jpg' />
              </BaseLayer>

              <BaseLayer name='satelitska fotografija (ESRI)'>
                <TileLayer
                  attribution='Source: Esri, Maxar, Earthstar Geographics)'
                  url='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                  maxZoom={18}
                  // maxNativeZoom={30}
                />
              </BaseLayer>

              <Overlay checked name='Topografska karta'>
                <TileLayer url={kartografije} />
              </Overlay>

              <TileLayer
                url='https://landscape.agr.hr/tiles/banija_fiksni_elementi/{z}/{x}/{y}.png'
                zIndex={999}
              />

              <Overlay key={layers.temakz.id} name={layers.temakz.name}>
                <BetterWMS
                  key={layers.temakz.id}
                  id={layers.temakz.id}
                  url={layers.temakz.url}
                  layers={layers.temakz.layers}
                  onSelectPhoto={handlePhotoSelect}
                  {...layers.temakz.props}
                />
              </Overlay>

              <Overlay key={layers.temazp.id} name={layers.temazp.name}>
                <BetterWMS
                  key={layers.temazp.id}
                  id={layers.temazp.id}
                  url={layers.temazp.url}
                  layers={layers.temazp.layers}
                  onSelectPhoto={handlePhotoSelect}
                  {...layers.temazp.props}
                />
              </Overlay>

              <Overlay key={layers.temadz.id} name={layers.temadz.name}>
                <BetterWMS
                  key={layers.temadz.id}
                  id={layers.temadz.id}
                  url={layers.temadz.url}
                  layers={layers.temadz.layers}
                  onSelectPhoto={handlePhotoSelect}
                  {...layers.temadz.props}
                />
              </Overlay>
{/* spomeniciMarkers */}

<Overlay
  key={layers.spomenici.id}
  name={layers.spomenici.name}
  checked={activeLayers.has(layers.spomenici.id)}
>
  <MarkerClusterGroup
    key={activeLayers.has(layers.spomenici.id) ? 'active' : 'inactive'}
    chunkedLoading
    maxClusterRadius={40}
  >
    {spomeniciMarkers.map((marker, index) => (
      <Marker
        key={`${marker.radni_naziv}-${index}`}
        position={[marker.latlng.lat, marker.latlng.lng]}
        icon={spomenikIcon}
        eventHandlers={{
          click: () => handleSpomenikSelect(marker, marker.latlng)
        }}
      />
    ))}
  </MarkerClusterGroup>
</Overlay>

              <Overlay
                key={layers.temafk.id}
                name={layers.temafk.name}
                checked={activeLayers.has(layers.temafk.id)}
              >
                <MarkerClusterGroup
                  key={activeLayers.has(layers.temafk.id) ? 'active' : 'inactive'}
                  chunkedLoading
                  maxClusterRadius={40}
                >
                  {fototekaMarkers.map((marker, index) => (
                    <Marker
                      key={`${marker.id}-${index}`}
                      position={[marker.latlng.lat, marker.latlng.lng]}
                      icon={fototekaIcon}
                      eventHandlers={{
                        click: () => handlePhotoSelect(marker, marker.latlng)
                      }}
                    />
                  ))}
                </MarkerClusterGroup>
              </Overlay>
            </CustomLayersControl>

            {/* {photoId && <SingleMarker />} */}

            {popupPosition && currentPhoto &&  (
              <Popup
                className='photo-popup'
                autoPan={true}
                autoPanPaddingTopLeft={[50, 50]}
                autoPanPaddingBottomRight={[50, 50]}
                position={popupPosition}
                eventHandlers={{
                  remove: () => {
                    setPopupPosition(null)
                    currentPhotoSet(null)
                    setImageError(false)
                  }
                }}
              >
                <ul>
                  <li>
                    <span className='label'>Signatura</span>{' '}
                    <span className='value'>{currentPhoto.signatura.slice(0,11)}</span>
                  </li>
                </ul>
                {currentPhoto.foto_url && !imageError && (
                  <Link to={`/photos/${currentPhoto.id}`}>
                    <div style={{ textAlign: 'center', maxWidth: '250px', minHeight: '100px', backgroundColor: '#f5f5f5', borderRadius: '4px', padding: '5px', marginTop: '10px', cursor: 'pointer' }}>
                      <ImageWithSuspense
                        src={currentPhoto.foto_url}
                        alt={currentPhoto.naziv || 'Photo'}
                        style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain', display: 'block', margin: '0' }}
                        onError={() => {
                          console.error('❌ Image failed to load:', currentPhoto.foto_url)
                          setImageError(true)
                        }}
                      />
                    </div>
                  </Link>
                )}
                {imageError && (
                  <div style={{ textAlign: 'center', padding: '20px', color: '#666', fontStyle: 'italic', backgroundColor: '#f5f5f5', borderRadius: '4px', marginTop: '10px' }}>
                    🖼️ Image not available
                  </div>
                )}
              </Popup>
            )}
{/* spomenici */}
{spomenikPopupPosition && currentSpomenik && (
  <Popup
    className='spomenik-popup'
    autoPan={true}
    autoPanPaddingTopLeft={[50, 50]}
    autoPanPaddingBottomRight={[50, 50]}
    position={spomenikPopupPosition}
    eventHandlers={{
      remove: () => {
        setSpomenikPopupPosition(null)
        currentSpomenikSet(null)
      }
    }}
  >
    <ul>
      <li>
        <span className='label'>Naziv spomenika</span>{' '}
        <span className='value'>{currentSpomenik.radni_naziv || '—'}</span>
      </li>
      <li>
        <span className='label'>Naselje / lokalitet</span>{' '}
        <span className='value'>{currentSpomenik.mjesto || '—'}</span>
      </li>
      <li>
        <span className='label'>Vrsta spomenika</span>{' '}
        <span className='value'>{currentSpomenik.vrsta_objekta || '—'}</span>
      </li>
      <li>
        <span className='label'>Posveta / namjena</span>{' '}
        <span className='value'>{currentSpomenik.namjena_radna || '—'}</span>
      </li>
      <li>
        <span className='label'>Autor</span>{' '}
        <span className='value'>{currentSpomenik.autor_radni || '—'}</span>
      </li>
    </ul>
    {currentSpomenik.foto && (
      <div style={{ textAlign: 'center', marginTop: '10px' }}>
        <img
          src={currentSpomenik.foto}
          alt={currentSpomenik.radni_naziv}
          style={{ maxWidth: '100%', maxHeight: '200px', objectFit: 'contain', borderRadius: '4px' }}
        />
      </div>
    )}
  </Popup>
)}

            <button className='about-map-btn' onClick={() => setAboutOpen(true)}>
              o Karti
            </button>
          </MapContainer>
        </section>
      </div>

      {aboutOpen && (
        <div className="about-panel">
          <button
            className="about-panel-close"
            onClick={() => setAboutOpen(false)}
          >
            ×
          </button>
          <h2>Opservatorij krajobraza</h2>
          <p>
            Dobrodošli na interaktivnu kartu "Opservatorija krajobraza". Ova karta predstavlja našu
            kontinuirano nadopunjujuću kolekciju georeferenciranih podataka koja vam omogućuje uvid u
            različite aspekte krajobraza. Upotrijebite alate za odabir podloge, prilagodbu slojeva i
            filtriranje informacija kako biste prilagodili prikaz prema vlastitim istraživačkim
            potrebama.
          </p>
        </div>
      )}
    </div>
  )
}