/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/consistent-type-imports */
// components/Hardcoded.tsx
import { useEffect, useState } from 'react'
import './CustomLayersControl.sass'

interface LayerConfig {
  id: string
  name: string
  legendUrl?: string
  customHtml?: string
}

const LAYER_CONFIGS: LayerConfig[] = [
  {
    id: 'topografska',
    name: 'Topografska karta',
    customHtml: '<div></div>',
  },
  {
    id: 'temakz',
    name: 'Korištenje zemljišta',
    legendUrl:
      'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=tema_koristenje_zemljista_novo&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0',
  },
  {
    id: 'temazp',
    name: 'Zaštita prirode',
    legendUrl:
      'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=zasticena_podrucja&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0',
  },
  {
    id: 'temadz',
    name: 'Drvene zgrade',
    legendUrl:
      'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=preklop_drvene_zgrade&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0',
  },
  {
    id: 'spomenici',
    name: 'SPOMENICI',
    customHtml: `
      <div class="legend-item" style="display: flex; align-items: center; gap: 8px; padding: 4px 0;">
        <div style="width: 24px; height: 24px; background: white; border: 2px solid #333; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
          <img src="/icons/spomenik.svg" style="width: 14px; height: 14px;" alt="Spomenik" />
        </div>
        <span style="font-size: 12px; color: #333;">Spomenik</span>
      </div>
    `,
  },
  {
    id: 'temafk',
    name: 'FOTOTEKA',
    customHtml: `
      <div class="legend-item" style="display: flex; align-items: center; gap: 8px; padding: 4px 0;">
        <div style="width: 24px; height: 24px; background: white; border: 2px solid #333; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
          <img src="/icons/fototeka.svg" style="width: 14px; height: 14px;" alt="Fototeka" />
        </div>
        <span style="font-size: 12px; color: #333;">Geo-locirana fotografija</span>
      </div>
    `,
  },
]

type PhotoFilter = 'all' | 'with' | 'without'

interface Props {
  activeLayers: Set<string>
  onToggle: (layerId: string, isActive: boolean) => void
  baseLayer: string
  onBaseLayerChange: (base: string) => void
  collapsed?: boolean
  spomeniciPhotoFilter: PhotoFilter
  onSpomeniciPhotoFilterChange: (filter: PhotoFilter) => void
}

const PHOTO_FILTER_OPTIONS: Array<{ value: PhotoFilter; label: string }> = [
  { value: 'all', label: 'Svi spomenici' },
  { value: 'with', label: 'Samo s fotografijom' },
  { value: 'without', label: 'Samo bez fotografije' },
]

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
  const [legendCache, setLegendCache] = useState<Record<string, any>>({})

  useEffect(() => {
    const controller = new AbortController()

    const fetchActiveLegends = async () => {
      for (const config of LAYER_CONFIGS) {
        if (!config.legendUrl || !activeLayers.has(config.id)) continue
        if (legendCache[config.id]) continue

        try {
          const response = await fetch(config.legendUrl, {
            signal: controller.signal,
          })
          if (!response.ok) continue
          const data = await response.json()
          setLegendCache((prev) =>
            prev[config.id] ? prev : { ...prev, [config.id]: data }
          )
        } catch (error: any) {
          if (error?.name !== 'AbortError') {
            console.error(`Failed to fetch legend for ${config.id}:`, error)
          }
        }
      }
    }

    fetchActiveLegends()
    return () => controller.abort()
  }, [activeLayers, legendCache])

  const renderLegend = (config: LayerConfig) => {
    if (config.customHtml !== undefined) {
      return <div dangerouslySetInnerHTML={{ __html: config.customHtml }} />
    }

    const data = legendCache[config.id]
    if (!data?.nodes) {
      return (
        <div style={{ fontSize: '11px', color: '#888' }}>
          Učitavam legendu...
        </div>
      )
    }

    return (
      <div className="legend-items">
        {data.nodes.map((node: any, i: number) =>
          node.symbols?.map((symbol: any, j: number) => {
            const src = symbol.icon?.startsWith('data:')
              ? symbol.icon
              : `data:image/png;base64,${symbol.icon}`
            return (
              <div
                key={`${i}-${j}`}
                className="legend-item"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '4px',
                }}
              >
                <img src={src} alt={symbol.title} width="20" height="20" />
                <span style={{ fontSize: '12px' }}>{symbol.title}</span>
              </div>
            )
          })
        )}
      </div>
    )
  }

  return (
    <div
      className={`hardcoded-layers-control ${isExpanded ? 'expanded' : 'collapsed'}`}
      style={{
        position: 'absolute',
        top: '10px',
        right: '10px',
        zIndex: 1000,
        background: 'white',
        border: '2px solid rgba(0,0,0,0.2)',
        borderRadius: '4px',
        padding: '10px',
        minWidth: '200px',
        maxHeight: '80vh',
        overflowY: 'auto',
      }}
    >
      <button
        type="button"
        className="toggle-btn"
        onClick={() => setIsExpanded((prev) => !prev)}
        style={{
          width: '100%',
          textAlign: 'left',
          fontWeight: 'bold',
          marginBottom: '10px',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
        }}
      >
        {isExpanded ? '▼' : '▶'} Slojevi
      </button>

      {isExpanded && (
        <div className="layers-list">
          <div
            style={{
              marginBottom: '15px',
              borderBottom: '1px solid #eee',
              paddingBottom: '10px',
            }}
          >
            <label
              style={{ display: 'block', marginBottom: '5px', cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="baseLayer"
                checked={baseLayer === 'reljef'}
                onChange={() => onBaseLayerChange('reljef')}
                style={{ marginRight: '8px' }}
              />
              Reljef
            </label>
            <label
              style={{ display: 'block', marginBottom: '5px', cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="baseLayer"
                checked={baseLayer === 'satelit'}
                onChange={() => onBaseLayerChange('satelit')}
                style={{ marginRight: '8px' }}
              />
              Satelitska fotografija (ESRI)
            </label>
          </div>

          {LAYER_CONFIGS.map((config) => {
            const isActive = activeLayers.has(config.id)
            return (
              <div key={config.id} style={{ marginBottom: '10px' }}>
                <label
                  style={{ display: 'block', cursor: 'pointer', fontWeight: 'bold' }}
                >
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => onToggle(config.id, e.target.checked)}
                    style={{ marginRight: '8px' }}
                  />
                  {config.name}
                </label>

                {isActive && (
                  <div
                    style={{
                      marginLeft: '24px',
                      marginTop: '5px',
                      paddingLeft: '10px',
                      borderLeft: '2px solid #eee',
                    }}
                  >
                    {renderLegend(config)}

                    {config.id === 'spomenici' && (
                      <div
                        style={{
                          marginTop: '10px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px',
                        }}
                      >
                        {PHOTO_FILTER_OPTIONS.map((opt) => (
                          <label
                            key={opt.value}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              fontSize: '12px',
                              cursor: 'pointer',
                            }}
                          >
                            <input
                              type="radio"
                              name="spomeniciPhotoFilter"
                              checked={spomeniciPhotoFilter === opt.value}
                              onChange={() =>
                                onSpomeniciPhotoFilterChange(opt.value)
                              }
                              style={{ marginRight: '6px' }}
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
// /* eslint-disable @typescript-eslint/no-explicit-any */
// /* eslint-disable @typescript-eslint/consistent-type-imports */
// // components/Hardcoded.tsx
// import { useEffect, useState } from 'react'
// import './CustomLayersControl.sass'

// interface LayerConfig {
//   id: string
//   name: string
//   legendUrl?: string
//   customHtml?: string
// }

// const layerConfigs: LayerConfig[] = [
//   {
//     id: 'topografska',
//     name: 'Topografska karta',
//     customHtml: `<div></div>`
//   },
//   // {
//   //   id: 'fiksni_elementi',
//   //   name: 'fiksni elementi',
//   //  },
//   {
//     id: 'temakz',
//     name: 'Korištenje zemljišta',
//     legendUrl: 'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=tema_koristenje_zemljista_novo&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0'
//   },
//   {
//     id: 'temazp',
//     name: 'Zaštita prirode',
//     legendUrl: 'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=zasticena_podrucja&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0'
//   },
//   {
//     id: 'temadz',
//     name: 'Drvene zgrade',
//     legendUrl: 'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=preklop_drvene_zgrade&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0'
//   },
//   {
//     id: 'spomenici',
//     name: 'SPOMENICI',
//     customHtml: `
//       <div class="legend-item" style="display: flex; align-items: center; gap: 8px; padding: 4px 0;">
//         <div style="width: 24px; height: 24px; background: white; border: 2px solid #333; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
//           <img src="/icons/spomenik.svg" style="width: 14px; height: 14px;" alt="Spomenik" />
//         </div>
//         <span style="font-size: 12px; color: #333;">Spomenik</span>
//       </div>
//     `
//   },
//   {
//     id: 'temafk',
//     name: 'FOTOTEKA',
//     customHtml: `
//       <div class="legend-item" style="display: flex; align-items: center; gap: 8px; padding: 4px 0;">
//         <div style="width: 24px; height: 24px; background: white; border: 2px solid #333; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
//           <img src="/icons/fototeka.svg" style="width: 14px; height: 14px;" alt="Fototeka" />
//         </div>
//         <span style="font-size: 12px; color: #333;">Geo-locirana fotografija</span>
//       </div>
//     `
//   }
// ]

// interface Props {
//   activeLayers: Set<string>
//   onToggle: (layerId: string, isActive: boolean) => void
//   baseLayer: string
//   onBaseLayerChange: (base: string) => void
//   collapsed?: boolean
//  spomeniciPhotoFilter: 'all' | 'with' | 'without'
//   onSpomeniciPhotoFilterChange: (filter: 'all' | 'with' | 'without') => void

// }

// export const HardcodedLayersControl = ({ 
//   activeLayers, 
//   onToggle, 
//   baseLayer, 
//   onBaseLayerChange, 
//   collapsed = false,
//   spomeniciPhotoFilter,
//   onSpomeniciPhotoFilterChange 
// }: Props) => {
//   const [isExpanded, setIsExpanded] = useState(!collapsed)
//   const [legendCache, setLegendCache] = useState<Map<string, any>>(new Map())

//   // Dohvati legende (JSON) za WMS slojeve
//   useEffect(() => {
//     const fetchLegends = async () => {
//       for (const config of layerConfigs) {
//         if (config.legendUrl && !legendCache.has(config.id)) {
//           try {
//             const response = await fetch(config.legendUrl)
//             if (response.ok) {
//               const data = await response.json()
//               setLegendCache(prev => new Map(prev).set(config.id, data))
//             }
//           } catch (error) {
//             console.error(`Failed to fetch legend for ${config.id}:`, error)
//           }
//         }
//       }
//     }
//     fetchLegends()
//   }, [])

//   const renderLegend = (config: LayerConfig) => {
//     if (config.customHtml) {
//       return <div dangerouslySetInnerHTML={{ __html: config.customHtml }} />
//     }
//     const data = legendCache.get(config.id)
//     if (!data || !data.nodes) return <div style={{ fontSize: '11px', color: '#888' }}>Učitavam legendu...</div>

//     return (
//       <div className="legend-items">
//         {data.nodes.map((node: any, i: number) => (
//           node.symbols?.map((symbol: any, j: number) => (
//             <div key={`${i}-${j}`} className="legend-item" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
//               <img src={`data:image/png;base64,${symbol.icon}`} alt={symbol.title} width="20" height="20" />
//               <span style={{ fontSize: '12px' }}>{symbol.title}</span>
//             </div>
//           ))
//         ))}
//       </div>
//     )
//   }

//   return (
//     <div className={`hardcoded-layers-control ${isExpanded ? 'expanded' : 'collapsed'}`} style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 1000, background: 'white', border: '2px solid rgba(0,0,0,0.2)', borderRadius: '4px', padding: '10px', minWidth: '200px', maxHeight: '80vh', overflowY: 'auto' }}>
//       <button className="toggle-btn" onClick={() => setIsExpanded(!isExpanded)} style={{ width: '100%', textAlign: 'left', fontWeight: 'bold', marginBottom: '10px', background: 'none', border: 'none', cursor: 'pointer' }}>
//         {isExpanded ? '▼' : '▶'} Slojevi
//       </button>
      
//       {isExpanded && (
//         <div className="layers-list">
//           {/* BASE LAYERS (Radio) */}
//           <div style={{ marginBottom: '15px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
//             <label style={{ display: 'block', marginBottom: '5px', cursor: 'pointer' }}>
//               <input
//                 type="radio"
//                 name="baseLayer"
//                 checked={baseLayer === 'reljef'}
//                 onChange={() => onBaseLayerChange('reljef')}
//                 style={{ marginRight: '8px' }}
//               />
//               Reljef
//             </label>
//             <label style={{ display: 'block', marginBottom: '5px', cursor: 'pointer' }}>
//               <input
//                 type="radio"
//                 name="baseLayer"
//                 checked={baseLayer === 'satelit'}
//                 onChange={() => onBaseLayerChange('satelit')}
//                 style={{ marginRight: '8px' }}
//               />
//               Satelitska fotografija (ESRI)
//             </label>
//           </div>

//           {/* OVERLAY LAYERS (Checkbox) */}
//           {layerConfigs.map((config) => (
//             <div key={config.id} style={{ marginBottom: '10px' }}>
//               <label style={{ display: 'block', cursor: 'pointer', fontWeight: 'bold' }}>
//                 <input
//                   type="checkbox"
//                   checked={activeLayers.has(config.id)}
//                   onChange={(e) => onToggle(config.id, e.target.checked)}
//                   style={{ marginRight: '8px' }}
//                 />
//                 {config.name}
//               </label>
//      {/* Legenda se prikazuje samo ako je sloj aktivan */}
//               {activeLayers.has(config.id) && (
//                 <div style={{ marginLeft: '24px', marginTop: '5px', paddingLeft: '10px', borderLeft: '2px solid #eee' }}>
//                   {renderLegend(config)}

//                   {/* 🔥 DODAJ OVE CHECKBOXOVE ZA SPOMENIKE */}
//                   {config.id === 'spomenici' && (
//                     <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
//                       <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', cursor: 'pointer' }}>
//                         <input 
//                           type="checkbox" 
//                           checked={spomeniciPhotoFilter === 'all'} 
//                           onChange={() => onSpomeniciPhotoFilterChange('all')} 
//                           style={{ marginRight: '6px' }}
//                         />
//                         Svi spomenici
//                       </label>
//                       <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', cursor: 'pointer' }}>
//                         <input 
//                           type="checkbox" 
//                           checked={spomeniciPhotoFilter === 'with'} 
//                           onChange={() => onSpomeniciPhotoFilterChange('with')} 
//                           style={{ marginRight: '6px' }}
//                         />
//                         Samo s fotografijom
//                       </label>
//                       <label style={{ display: 'flex', alignItems: 'center', fontSize: '12px', cursor: 'pointer' }}>
//                         <input 
//                           type="checkbox" 
//                           checked={spomeniciPhotoFilter === 'without'} 
//                           onChange={() => onSpomeniciPhotoFilterChange('without')} 
//                           style={{ marginRight: '6px' }}
//                         />
//                         Samo bez fotografije
//                       </label>
//                     </div>
//                   )}

//                 </div>
//               )}
//             </div>
//           ))}
//         </div>
//       )}
//     </div>
//   )
// }
// // import { useEffect, useState } from 'react'
// // import './CustomLayersControl.sass'

// // interface LayerConfig {
// //   id: string
// //   name: string
// //   legendUrl?: string
// //   customHtml?: string
// // }

// // const layerConfigs: LayerConfig[] = [
// //   {id: "fiksni_elementi",
// //     name: "fiksni elementi",
// //   customHtml: `<div></div>`
// //   },
// //   {
// //     id: 'temakz',
// //     name: 'Korištenje zemljišta',
// //     legendUrl: 'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=tema_koristenje_zemljista_novo&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0'
// //   },
// //   {
// //     id: 'temazp',
// //     name: 'Zaštita prirode',
// //     legendUrl: 'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=zasticena_podrucja&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0'
// //   },
// //   {
// //     id: 'temadz',
// //     name: 'Drvene zgrade',
// //     legendUrl: 'https://landscape.agr.hr/qgis?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=preklop_drvene_zgrade&FORMAT=application/json&STYLE=default&SLD_VERSION=1.1.0'
// //   },
// //   {
// //     id: 'spomenici',
// //     name: 'SPOMENICI',
// //     customHtml: `
// //       <div class="legend-item" style="display: flex; align-items: center; gap: 8px; padding: 4px 0;">
// //         <div style="width: 24px; height: 24px; background: white; border: 2px solid #333; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
// //           <img src="/icons/spomenik.svg" style="width: 14px; height: 14px;" alt="Spomenik" />
// //         </div>
// //         <span style="font-size: 12px; color: #333;">Spomenik</span>
// //       </div>
// //     `
// //   },
// //   {
// //     id: 'temafk',
// //     name: 'FOTOTEKA',
// //     customHtml: `
// //       <div class="legend-item" style="display: flex; align-items: center; gap: 8px; padding: 4px 0;">
// //         <div style="width: 24px; height: 24px; background: white; border: 2px solid #333; border-radius: 50%; display: flex; align-items: center; justify-content: center;">
// //           <img src="/icons/fototeka.svg" style="width: 14px; height: 14px;" alt="Fototeka" />
// //         </div>
// //         <span style="font-size: 12px; color: #333;">Geo-locirana fotografija</span>
// //       </div>
// //     `
// //   }
// // ]

// // interface Props {
// //   activeLayers: Set<string>
// //   onToggle: (layerId: string, isActive: boolean) => void
// //   baseLayer: string
// //   onBaseLayerChange: (base: string) => void
// //   collapsed?: boolean
// // }

// // export const HardcodedLayersControl = ({ 
// //   activeLayers, 
// //   onToggle, 
// //   baseLayer, 
// //   onBaseLayerChange, 
// //   collapsed = false 
// // }: Props) => {
// //   const [isExpanded, setIsExpanded] = useState(!collapsed)
// //   const [legendCache, setLegendCache] = useState<Map<string, any>>(new Map())

// //   // Dohvati legende (JSON) za WMS slojeve
// //   useEffect(() => {
// //     const fetchLegends = async () => {
// //       for (const config of layerConfigs) {
// //         if (config.legendUrl && !legendCache.has(config.id)) {
// //           try {
// //             const response = await fetch(config.legendUrl)
// //             if (response.ok) {
// //               const data = await response.json()
// //               setLegendCache(prev => new Map(prev).set(config.id, data))
// //             }
// //           } catch (error) {
// //             console.error(`Failed to fetch legend for ${config.id}:`, error)
// //           }
// //         }
// //       }
// //     }
// //     fetchLegends()
// //   }, [])

// //   const renderLegend = (config: LayerConfig) => {
// //     if (config.customHtml) {
// //       return <div dangerouslySetInnerHTML={{ __html: config.customHtml }} />
// //     }
// //     const data = legendCache.get(config.id)
// //     if (!data || !data.nodes) return <div style={{ fontSize: '11px', color: '#888' }}>Učitavam legendu...</div>

// //     return (
// //       <div className="legend-items">
// //         {data.nodes.map((node: any, i: number) => (
// //           node.symbols?.map((symbol: any, j: number) => (
// //             <div key={`${i}-${j}`} className="legend-item" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
// //               <img src={`data:image/png;base64,${symbol.icon}`} alt={symbol.title} width="20" height="20" />
// //               <span style={{ fontSize: '12px' }}>{symbol.title}</span>
// //             </div>
// //           ))
// //         ))}
// //       </div>
// //     )
// //   }

// //   return (
// //     <div className={`hardcoded-layers-control ${isExpanded ? 'expanded' : 'collapsed'}`} style={{ position: 'absolute', top: '10px', right: '10px', zIndex: 1000, background: 'white', border: '2px solid rgba(0,0,0,0.2)', borderRadius: '4px', padding: '10px', minWidth: '200px', maxHeight: '80vh', overflowY: 'auto' }}>
// //       <button className="toggle-btn" onClick={() => setIsExpanded(!isExpanded)} style={{ width: '100%', textAlign: 'left', fontWeight: 'bold', marginBottom: '10px', background: 'none', border: 'none', cursor: 'pointer' }}>
// //         {isExpanded ? '▼' : '▶'} Slojevi
// //       </button>
      
// //       {isExpanded && (
// //         <div className="layers-list">
// //           {/* BASE LAYERS (Radio) */}
// //           <div style={{ marginBottom: '15px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>
// //             <label style={{ display: 'block', marginBottom: '5px', cursor: 'pointer' }}>
// //               <input
// //                 type="radio"
// //                 name="baseLayer"
// //                 checked={baseLayer === 'reljef'}
// //                 onChange={() => onBaseLayerChange('reljef')}
// //                 style={{ marginRight: '8px' }}
// //               />
// //               Reljef
// //             </label>
// //             <label style={{ display: 'block', marginBottom: '5px', cursor: 'pointer' }}>
// //               <input
// //                 type="radio"
// //                 name="baseLayer"
// //                 checked={baseLayer === 'satelit'}
// //                 onChange={() => onBaseLayerChange('satelit')}
// //                 style={{ marginRight: '8px' }}
// //               />
// //               Satelitska fotografija (ESRI)
// //             </label>
// //           </div>

// //           {/* OVERLAY LAYERS (Checkbox) */}
// //           {layerConfigs.map((config) => (
// //             <div key={config.id} style={{ marginBottom: '10px' }}>
// //               <label style={{ display: 'block', cursor: 'pointer', fontWeight: 'bold' }}>
// //                 <input
// //                   type="checkbox"
// //                   checked={activeLayers.has(config.id)}
// //                   onChange={(e) => onToggle(config.id, e.target.checked)}
// //                   style={{ marginRight: '8px' }}
// //                 />
// //                 {config.name}
// //               </label>
              
// //               {/* Legenda se prikazuje samo ako je sloj aktivan */}
// //               {activeLayers.has(config.id) && (
// //                 <div style={{ marginLeft: '24px', marginTop: '5px', paddingLeft: '10px', borderLeft: '2px solid #eee' }}>
// //                   {renderLegend(config)}
// //                 </div>
// //               )}
// //             </div>
// //           ))}
// //         </div>
// //       )}
// //     </div>
// //   )
// // }