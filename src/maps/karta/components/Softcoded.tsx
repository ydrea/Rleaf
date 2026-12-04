import { useEffect, useState } from 'react'
import './CustomLayersControl.sass'

const BASE_LAYERS = [
  { id: 'reljef', label: 'Reljef' },
  { id: 'satelit', label: 'Satelitska fotografija (ESRI)' },
] as const

export type BaseLayerId = (typeof BASE_LAYERS)[number]['id']

export type LayerId =
  | 'topografska'
  | 'temakz'
  | 'temazp'
  | 'temadz'
  | 'spomenici'
  | 'temafk'

export type PhotoFilter = 'all' | 'with' | 'without'

interface QGisLegendSymbol {
  icon?: string
  title: string
}

interface QGisLegendNode {
  symbols?: QGisLegendSymbol[]
}

interface QGisLegendResponse {
  nodes?: QGisLegendNode[]
}

type LayerConfig =
  | { id: LayerId; name: string; legendType: 'none' }
  | { id: LayerId; name: string; legendType: 'wms'; legendUrl: string }
  | {
      id: LayerId
      name: string
      legendType: 'icon'
      iconSrc: string
      iconAlt: string
      label: string
    }

type LegendState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: QGisLegendResponse }

const LAYER_CONFIGS: readonly LayerConfig[] = [
  {
    id: 'topografska',
    name: 'Topografska karta',
    legendType: 'none',
  },
  {
    id: 'temakz',
    name: 'Korištenje zemljišta',
    legendType: 'wms',
    legendUrl:
      'https://agr.hr',
  },
  {
    id: 'temazp',
    name: 'Zaštita prirode',
    legendType: 'wms',
    legendUrl:
      'https://agr.hr',
  },
  {
    id: 'temadz',
    name: 'Drvene zgrade',
    legendType: 'wms',
    legendUrl:
      'https://agr.hr',
  },
  {
    id: 'spomenici',
    name: 'SPOMENICI',
    legendType: 'icon',
    iconSrc: '/icons/spomenik.svg',
    iconAlt: 'Spomenik',
    label: 'Spomenik',
  },
  {
    id: 'temafk',
    name: 'FOTOTEKA',
    legendType: 'icon',
    iconSrc: '/icons/fototeka.svg',
    iconAlt: 'Fototeka',
    label: 'Geo-locirana fotografija',
  },
]

const PHOTO_FILTER_OPTIONS: ReadonlyArray<{ value: PhotoFilter; label: string }> = [
  { value: 'all', label: 'Svi spomenici' },
  { value: 'with', label: 'Samo s fotografijom' },
  { value: 'without', label: 'Samo bez fotografije' },
]

interface Props {
  activeLayers: ReadonlySet<LayerId>
  onToggle: (layerId: LayerId, isActive: boolean) => void
  baseLayer: BaseLayerId
  onBaseLayerChange: (base: BaseLayerId) => void
  collapsed?: boolean
  spomeniciPhotoFilter: PhotoFilter
  onSpomeniciPhotoFilterChange: (filter: PhotoFilter) => void
}

function isQGisLegendResponse(value: unknown): value is QGisLegendResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    ('nodes' in value ? Array.isArray((value as { nodes: unknown }).nodes) : true)
  )
}

export const HardcodedLayersControl = ({
  activeLayers,
  onToggle,
  baseLayer,
  onBaseLayerChange,
  collapsed = false,
  spomeniciPhotoFilter,
  onSpomeniciPhotoFilterChange,
}: Props) => {
  const [isExpanded, setIsExpanded] = useState(!collapsed)
  const [legendCache, setLegendCache] = useState<Partial<Record<LayerId, LegendState>>>({})

  useEffect(() => {
    const controller = new AbortController()

    const fetchActiveLegends = async () => {
      for (const config of LAYER_CONFIGS) {
        if (config.legendType !== 'wms' || !activeLayers.has(config.id)) continue
        if (legendCache[config.id]) continue

        setLegendCache((prev) => ({
          ...prev,
          [config.id]: { status: 'loading' },
        }))

        try {
          const response = await fetch(config.legendUrl, {
            signal: controller.signal,
          })

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`)
          }

          const rawData: unknown = await response.json()
          if (!isQGisLegendResponse(rawData)) {
            throw new Error('Neispravan format legende')
          }

          setLegendCache((prev) => ({
            ...prev,
            [config.id]: { status: 'success', data: rawData },
          }))
        } catch (error: unknown) {
          if (error instanceof DOMException && error.name === 'AbortError') return

          const message =
            error instanceof Error ? error.message : 'Greška pri učitavanju legende'
          console.error(`Failed to fetch legend for ${config.id}:`, error)

          setLegendCache((prev) => ({
            ...prev,
            [config.id]: { status: 'error', message },
          }))
        }
      }
    }

    fetchActiveLegends()
    return () => controller.abort()
  }, [activeLayers, legendCache])

  const renderLegend = (config: LayerConfig) => {
    switch (config.legendType) {
      case 'none':
        return null

      case 'icon':
        return (
          <div className="legend-item custom-legend-row">
            <div className="custom-legend-badge">
              <img src={config.iconSrc} alt={config.iconAlt} />
            </div>
            <span>{config.label}</span>
          </div>
        )

      case 'wms': {
        const state = legendCache[config.id]

        if (!state || state.status === 'loading') {
          return <div className="legend-status">Učitavam legendu...</div>
        }

        if (state.status === 'error') {
          return <div className="legend-status legend-status--error">{state.message}</div>
        }

        const nodes = state.data.nodes ?? []

        return (
          <div className="legend-items">
            {nodes.map((node, i) =>
              node.symbols?.map((symbol, j) => {
                if (!symbol.icon) return null
                const src = symbol.icon.startsWith('data:')
                  ? symbol.icon
                  : `data:image/png;base64,${symbol.icon}`

                return (
                  <div key={`${i}-${j}`} className="legend-item">
                    <img src={src} alt={symbol.title} width={20} height={20} />
                    <span>{symbol.title}</span>
                  </div>
                )
              })
            )}
          </div>
        )
      }
    }
  }

  return (
    <div className={`hardcoded-layers-control ${isExpanded ? 'expanded' : 'collapsed'}`}>
      <button
        type="button"
        className="toggle-btn"
        onClick={() => setIsExpanded((prev) => !prev)}
      >
        {isExpanded ? '▼' : '▶'} Slojevi
      </button>

      {isExpanded && (
        <div className="layers-list">
          <div className="base-layers-group">
            {BASE_LAYERS.map((layer) => (
              <label key={layer.id} className="base-layer-option">
                <input
                  type="radio"
                  name="baseLayer"
                  checked={baseLayer === layer.id}
                  onChange={() => onBaseLayerChange(layer.id)}
                />
                {layer.label}
              </label>
            ))}
          </div>

          {LAYER_CONFIGS.map((config) => {
            const isActive = activeLayers.has(config.id)
            const hasDetails = config.legendType !== 'none' || config.id === 'spomenici'

            return (
              <div key={config.id} className="overlay-layer-item">
                <label className="overlay-layer-label">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => onToggle(config.id, e.target.checked)}
                  />
                  {config.name}
                </label>

                {isActive && hasDetails && (
                  <div className="overlay-layer-details">
                    {renderLegend(config)}

                    {config.id === 'spomenici' && (
                      <div className="photo-filter-group">
                        {PHOTO_FILTER_OPTIONS.map((opt) => (
                          <label key={opt.value} className="photo-filter-option">
                            <input
                              type="radio"
                              name="spomeniciPhotoFilter"
                              checked={spomeniciPhotoFilter === opt.value}
                              onChange={() => onSpomeniciPhotoFilterChange(opt.value)}
                            />
                            {opt.label}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
