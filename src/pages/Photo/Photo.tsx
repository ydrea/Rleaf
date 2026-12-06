import { useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { useParams, useNavigate, Link, NavLink } from 'react-router-dom'
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa'
import { useSwipeable } from 'react-swipeable'
import { useHotkeys } from '@mantine/hooks'

import {
  selectPhotos,
  getPhotos,
  setSelectedPhotoIndex,
  selectFilteredPhotos
} from '../../redux/rtk/gallerySlice'
import { useAppDispatch } from '../../redux/hooks'
import { ImageWithSuspense } from '../../components/ImageWithSuspense/ImageWithSuspense'
import { Loader } from '../../components/Loader/Loader'
import './Photo.sass'

export const Photo = () => {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const { photoId } = useParams()
  const containerRef = useRef<HTMLDivElement>(null)
  const [isVertical, setIsVertical] = useState(false)
  const [loading, setLoading] = useState(true)

  const filteredPhotos = useSelector(selectFilteredPhotos)
  const photos = useSelector(selectPhotos)

  // 1. Calculate these synchronously during render
  const matchPhoto = (p: { id: number; signatura: string }) =>
    p.id === Number(photoId) || p.signatura === photoId

  const photoIndexFiltered = useMemo(
    () => filteredPhotos.findIndex(matchPhoto),
    [filteredPhotos, photoId]
  )
  const photoIndexAll = useMemo(
    () => photos.findIndex(matchPhoto),
    [photos, photoId]
  )

  const usingFallback = photoIndexFiltered === -1 && photoIndexAll !== -1
  const source = usingFallback ? photos : filteredPhotos
  const photoIndex = usingFallback ? photoIndexAll : photoIndexFiltered

  const selectedPhoto = photoIndex >= 0 ? source[photoIndex] : undefined

  // 2. Keep Redux in sync for the arrows and next/prev navigation
  useEffect(() => {
    if (photoIndex !== -1) {
      dispatch(setSelectedPhotoIndex(photoIndex))
    }
  }, [dispatch, photoIndex])

  // 3. Handle Not Found properly
  const isNotFound = photos.length > 0 && photoIndexFiltered === -1 && photoIndexAll === -1

  const navigateToPreviousImage = () => {
    if (photoIndex > 0) {
      navigate(`/photos/${source[photoIndex - 1].id}`)
    }
  }
  const navigateToNextImage = () => {
    if (photoIndex < source.length - 1) {
      navigate(`/photos/${source[photoIndex + 1].id}`)
    }
  }

  useHotkeys([
    ['ArrowLeft', navigateToPreviousImage],
    ['ArrowRight', navigateToNextImage]
  ])

  const handlers = useSwipeable({
    onSwipedLeft: navigateToNextImage,
    onSwipedRight: navigateToPreviousImage,
    trackMouse: true
  })

  const isVerticalImage = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const width = e.currentTarget.width ?? 0
    const height = e.currentTarget.height ?? 0
    setIsVertical(width < height)
  }

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [selectedPhoto])

  useEffect(() => {
    if (photos.length === 0 && filteredPhotos.length === 0 && loading) {
      dispatch(getPhotos(() => setLoading(false)))
    } else if (loading) {
      setLoading(false)
    }
  }, [dispatch, photos.length, filteredPhotos.length, loading])

  useEffect(() => {
    setIsVertical(false)
  }, [photoId])

//
useEffect(() => {
  console.log('[PHOTO DIAGNOSTICS]', {
    photoId,
    loading,
    photosCount: photos.length,
    filteredCount: filteredPhotos.length,
    photoIndexFiltered,
    photoIndexAll,
    usingFallback,
    selectedPhoto: selectedPhoto?.signatura,
    imageURL: selectedPhoto
      ? `${import.meta.env.VITE_SERVER_PUB}/${selectedPhoto.signatura}`
      : null,
    timestamp: new Date().toISOString()
  })
}, [
  photoId,
  loading,
  photos.length,
  filteredPhotos.length,
  photoIndexFiltered,
  photoIndexAll,
  usingFallback,
  selectedPhoto
])
//

  if (loading) return <Loader />

  if (isNotFound) {
    return (
      <p style={{ textAlign: 'center', margin: '100px 0' }}>
        Fotografija nije pronađena
        <br />
        <Link to='/photos'>Povratak u galeriju</Link>
      </p>
    )
  }

  if (!selectedPhoto) return <Loader />

  const tags = selectedPhoto.tagovi
    ? selectedPhoto.tagovi.split(',').map((tag) => tag.trim()).join(', ')
    : ''

//

//

  return (
    <div {...handlers}>
      <div className='single-image-container container' ref={containerRef}>
        <div className='image-wrapper'>
          {photoIndex > 0 && (
            <div className='next-prev-cnt prev' onClick={navigateToPreviousImage}>
              <FaChevronLeft size={48} />
            </div>
          )}

          {/* {selectedPhoto.signatura && (
            <div className={`single-image ${isVertical ? 'vertical' : ''}`}>
              <ImageWithSuspense
                src={`${import.meta.env.VITE_SERVER_PUB}/${selectedPhoto.signatura}`}
                alt={selectedPhoto.naziv}
                onLoad={isVerticalImage}
              />
            </div>
          )} */}
          {/* <img
  key={selectedPhoto.signatura}
  src={`${import.meta.env.VITE_SERVER_PUB}/${selectedPhoto.signatura}`}
  alt={selectedPhoto.naziv}
  style={{
    display: 'block',
    maxWidth: '100%',
    maxHeight: '75vh',
    objectFit: 'contain'
  }}
  onLoad={(e) => {
    console.log('[NATIVE IMG] LOADED', {
      src: e.currentTarget.src,
      width: e.currentTarget.naturalWidth,
      height: e.currentTarget.naturalHeight
    })
  }}
  onError={(e) => {
    console.error('[NATIVE IMG] ERROR', e.currentTarget.src)
  }}
/> */}
{selectedPhoto.signatura && (
  <div className={`single-image ${isVertical ? 'vertical' : ''}`}>
    <img
      key={selectedPhoto.signatura}
      src={`${import.meta.env.VITE_SERVER_PUB}/${selectedPhoto.signatura}`}
      alt={selectedPhoto.naziv}
      onLoad={isVerticalImage}
      onError={(e) => {
        console.error('[PHOTO] Image failed:', e.currentTarget.src)
      }}
    />
  </div>
)}
          {photoIndex < source.length - 1 && (
            <div className='next-prev-cnt next' onClick={navigateToNextImage}>
              <FaChevronRight size={48} />
            </div>
          )}
        </div>
        <div className='image-footer'>
          <ul className='photo-data'>
            {selectedPhoto.signatura && (
              <li>signatura: {selectedPhoto.signatura.replace(/\.[^.]*$/, '')}</li>
            )}
            {selectedPhoto.kategorija && <li>kategorija: {selectedPhoto.kategorija}</li>}
            {selectedPhoto.lokacija && <li>lokacija: {selectedPhoto.lokacija}</li>}
            {selectedPhoto.opis && <li>opis: {selectedPhoto.opis}</li>}
            {selectedPhoto.autor && <li>fotograf: {selectedPhoto.autor}</li>}
            {tags && <li>ključne riječi: {tags}</li>}
          </ul>
          <ul className='photo-data'>
            <li className='cc'>
              {photoIndex + 1} / {source.length}
            </li>
            <li>
              <NavLink to={`/maps/${photoId}`} state={{showOnMap: true}}>pokaži na karti</NavLink>
            </li>
            <li>
              <NavLink to='/photos'>natrag u galeriju</NavLink>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}