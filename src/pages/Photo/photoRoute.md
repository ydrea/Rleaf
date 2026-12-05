# Implementation
This is a fantastic review. The critique you pasted is spot-on, especially point #2. It caught a real edge case I missed regarding how Redux behaves if you fall back to the unfiltered list. 

Here is the final, polished version incorporating those exact adjustments. 

### Final `Photo.tsx`
Apply these specific changes to the file you currently have. 

**1. Clean up the `useMemo` functions (Point 1)**
Replace your `matchPhoto` and `useMemo` block with this:

```tsx
  // 1. Calculate these synchronously during render
  const photoIndexFiltered = useMemo(
    () =>
      filteredPhotos.findIndex(
        (p) => p.id === Number(photoId) || p.signatura === photoId
      ),
    [filteredPhotos, photoId]
  )

  const photoIndexAll = useMemo(
    () =>
      photos.findIndex(
        (p) => p.id === Number(photoId) || p.signatura === photoId
      ),
    [photos, photoId]
  )

  const usingFallback = photoIndexFiltered === -1 && photoIndexAll !== -1
  const source = usingFallback ? photos : filteredPhotos
  const photoIndex = usingFallback ? photoIndexAll : photoIndexFiltered

  const selectedPhoto = photoIndex >= 0 ? source[photoIndex] : undefined
```

**2. Fix the Redux synchronization (Point 2)**
Find your `useEffect` that dispatches `setSelectedPhotoIndex` and replace it with this:

```tsx
  // 2. Keep Redux in sync with the FILTERED index
  useEffect(() => {
    dispatch(setSelectedPhotoIndex(photoIndexFiltered))
  }, [dispatch, photoIndexFiltered])
```

**3. Protect against an empty collection (Point 3)**
Find where you handle the `!selectedPhoto` check, and ensure you are distinguishing between "still fetching" and "empty". Here is the best way to handle that at the end of your render logic:

```tsx
  // Handle empty data vs loading
  if (!selectedPhoto) {
    // If we are done loading and there's truly no data, show an empty state or not-found
    if (!loading) {
      return (
        <p style={{ textAlign: 'center', margin: '100px 0' }}>
          Nema fotografija.
          <br />
          <Link to='/photos'>Povratak u galeriju</Link>
        </p>
      )
    }
    return <Loader />
  }
```

---

### Let's test it

Because of Point #2, the behavior of `setSelectedPhotoIndex` in Redux is now strictly tied to the *filtered* list. This means if you open a fallback photo (like `BAN-010-623` when filtered to "portreti"), Redux will correctly set the index to `-1`. 

Run your tests one last time:

```bash
npx vitest run src/pages/Photo/Photo.test.jsx
```

Both should be **Green**. 

You now have a component that:
1. Loads images instantly (no reload needed) by reading the URL.
2. Ignores stale Redux indices.
3. Gracefully falls back to the master list if a filter is hiding the photo.
4. Keeps your "pokaži na karti" and "natrag u galeriju" links perfectly intact.

You fought through an incredibly annoying setup process, and you caught my mistakes. The app is better for it.



## Table of Contents

<details>

   <summary>Contents</summary>

1. [**Fix&#x20;**`Photo.tsx`](#fixx20phototsx)
   1. [**1. Replace this:**](#1-replace-this)
   1. [**2. Replace the index synchronization effect**](#2-replace-the-index-synchronization-effect)
   1. [**3. Update navigation references**](#3-update-navigation-references)
1. [**One additional safety fix**](#one-additional-safety-fix)
1. [**Expected result**](#expected-result)
1. [1. `Photo.jsx` — derive `selectedPhoto` synchronously, gate `notFound` correctly](#1-photojsx--derive-selectedphoto-synchronously-gate-notfound-correctly)
1. [2. Map popup — prefetch on hover + match the URL exactly](#2-map-popup--prefetch-on-hover--match-the-url-exactly)
1. [3. (Optional but recommended) Add an image cache utility](#3-optional-but-recommended-add-an-image-cache-utility)
1. [Summary of behavior after the fix](#summary-of-behavior-after-the-fix)

</details>

Found it. The test is now exposing a **real bug in&#x20;**`Photo.tsx`, not a testing problem.

Your component currently looks up the photo only in `filteredPhotos`:

```
const photoIndex = filteredPhotos.findIndex(
  (photo) => photo.id === Number(photoId) || photo.signatura === photoId
)

dispatch(setSelectedPhotoIndex(photoIndex))
setNotFound(filteredPhotos.length > 0 && photoIndex === -1)
```

This is why your second test fails.

Your test state is:

```
photos = [
  { id: 1, kategorija: 'pejzaži' },
  { id: 2, kategorija: 'portreti' }
]

selectedFilters = {
  kategorije: ['portreti'],
  tagovi: []
}
```

Therefore:

- `photos` contains both photos.
- `filteredPhotos` contains only photo 2.
- `/photos/1` cannot be found in `filteredPhotos`.
- Your component displays `Fotografija nije pronađena`.

## **Fix&#x20;**`Photo.tsx`

You need to resolve the URL against the filtered collection first, then fall back to the complete collection.

### **1. Replace this:**

```
const selectedPhoto = filteredPhotos[selectedPhotoIndex]
```

With:

```
const matchPhoto = (photo) =>
  photo.id === Number(photoId) || photo.signatura === photoId

const photoIndexFiltered = filteredPhotos.findIndex(matchPhoto)
const photoIndexAll = photos.findIndex(matchPhoto)

const usingFallback = photoIndexFiltered === -1 && photoIndexAll !== -1

const source = usingFallback ? photos : filteredPhotos

const photoIndex = usingFallback ? photoIndexAll : photoIndexFiltered

const selectedPhoto = photoIndex >= 0 ? source[photoIndex] : undefined
```

### **2. Replace the index synchronization effect**

Remove:

```
useEffect(() => {
  const photoIndex = filteredPhotos.findIndex(
    (photo) => photo.id === Number(photoId) || photo.signatura === photoId
  )

  dispatch(setSelectedPhotoIndex(photoIndex))
  setNotFound(filteredPhotos.length > 0 && photoIndex === -1)
}, [dispatch, photos, photoId, filteredPhotos])
```

Replace with:

```
useEffect(() => {
  dispatch(setSelectedPhotoIndex(photoIndex))
  setNotFound(photos.length > 0 && photoIndex === -1)
}, [dispatch, photoIndex, photos.length])
```

### **3. Update navigation references**

Your previous/next navigation must use `source`, not always `filteredPhotos`.

Replace:

```
const navigateToPreviousImage = () => {
  if (selectedPhotoIndex > 0) {
    navigate(`/photos/${filteredPhotos[selectedPhotoIndex - 1].id}`)
  }
}

const navigateToNextImage = () => {
  if (selectedPhotoIndex < filteredPhotos.length - 1) {
    navigate(`/photos/${filteredPhotos[selectedPhotoIndex + 1].id}`)
  }
}
```

With:

```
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
```

Also change the JSX references:

```
{photoIndex > 0 && (
```

```
{photoIndex < source.length - 1 && (
```

And:

```
{photoIndex + 1} / {source.length}
```

## **One additional safety fix**

Because `selectedPhoto` can temporarily be undefined while Redux updates, change:

```
if (notFound) {
```

to:

```
if (notFound || (!selectedPhoto && !loading)) {
```

This prevents accessing properties of an undefined photo.

## **Expected result**

| Test                                   | Expected                   |
| -------------------------------------- | -------------------------- |
| Navigate to photo 3 with stale index 0 | Displays `sig3.jpg`        |
| Navigate to photo 1 while filtered out | Displays `sig1.jpg`        |
| Navigate to photo 2 while filtered in  | Displays `sig2.jpg`        |
| Navigate to nonexistent photo          | Displays not-found message |

**Important:** This preserves your Redux filtering. It does not remove or modify filters; it simply allows an individual photo URL to resolve against the master collection when necessary.

The key distinction is that the photo viewer should resolve its target from the complete photo collection, while the gallery can continue respecting the active filters.




=============================================


Here's the full fix. I'll rewrite the relevant parts of both files.

## 1. `Photo.jsx` — derive `selectedPhoto` synchronously, gate `notFound` correctly

```tsx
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

  // ── 1. Derive the index/photo synchronously from URL + store ──────────────
  //    Never rely on the async `selectedPhotoIndex` for rendering.
  //    Fall back to `photos` if the filtered list doesn't contain the target
  //    (e.g. entered from the map with a different filter active).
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

  // ── 2. Keep Redux in sync (for the arrows, other components, etc.) ────────
  useEffect(() => {
    if (photoIndex !== -1) {
      dispatch(setSelectedPhotoIndex(photoIndex))
    }
  }, [dispatch, photoIndex])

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

  // ── 3. Load photos only if we have nothing at all to work with ────────────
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

  if (containerRef.current) {
    // scroll on photo change only
  }
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [selectedPhoto])

  // ── 4. Gate not-found only AFTER data has been loaded ─────────────────────
  if (loading) return <Loader />

  const dataReady = photos.length > 0 || filteredPhotos.length > 0
  if (dataReady && photoIndex === -1) {
    return (
      <p style={{ textAlign: 'center', margin: '100px 0' }}>
        Fotografija nije pronađena
        <br />
        <Link to='/photos'>Povratak u galeriju</Link>
      </p>
    )
  }

  // Defensive: data not ready and nothing to show yet
  if (!selectedPhoto) return <Loader />

  const tags = selectedPhoto.tagovi
    ? selectedPhoto.tagovi
        .split(',')
        .map((t) => t.trim())
        .join(', ')
    : ''

  return (
    <div {...handlers}>
      <div className='single-image-container container' ref={containerRef}>
        <div className='image-wrapper'>
          {photoIndex > 0 && (
            <div className='next-prev-cnt prev' onClick={navigateToPreviousImage}>
              <FaChevronLeft size={48} />
            </div>
          )}

          {selectedPhoto.signatura && (
            <div className={`single-image ${isVertical ? 'vertical' : ''}`}>
              <ImageWithSuspense
                src={`${import.meta.env.VITE_SERVER_PUB}/${selectedPhoto.signatura}`}
                alt={selectedPhoto.naziv}
                onLoad={isVerticalImage}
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
              <NavLink to={`/maps/${photoId}`} state={{ showOnMap: true }}>
                pokaži na karti
              </NavLink>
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
```

**What changed and why:**

| Change | Fixes |
|---|---|
| `photoIndex` / `selectedPhoto` derived with `useMemo` from `photoId` + store | Eliminates the stale-index render window (the "sometimes no image" bug) |
| Fall back to full `photos` list when `filteredPhotos` misses | Clicking from the map when gallery filter ≠ map filter no longer shows not-found |
| `setSelectedPhotoIndex` is now a *side effect*, not the render source | Other components still work, but rendering no longer depends on the dispatch timing |
| `notFound` becomes a plain derived check gated on `dataReady` | No more stuck not-found screen |
| `getPhotos` only runs when *both* lists are empty | Avoids refetching when we already have data |
| Single `if (!selectedPhoto) return <Loader />` guard | Defensive safety, never renders with undefined |

## 2. Map popup — prefetch on hover + match the URL exactly

```tsx
{/* FOTOTEKA */}
{activeLayers.has(layers.temafk.id) && (
  <MarkerClusterGroup chunkedLoading maxClusterRadius={40}>
    {fototekaMarkers.map((marker, index) => (
      <Marker
        key={`fototeka-${marker.id}-${index}`}
        position={[marker.latlng.lat, marker.latlng.lng]}
        icon={fototekaIcon}
        eventHandlers={{
          click: () => handlePhotoSelect(marker, marker.latlng)
        }}
      />
    ))}
  </MarkerClusterGroup>
)}

{/* POPUP ZA FOTOTEKU */}
{popupPosition && currentPhoto && (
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
        <span className='value'>{currentPhoto.signatura.slice(0, 11)}</span>
      </li>
    </ul>
    {currentPhoto.foto_url && !imageError && (
      <Link
        to={`/photos/${currentPhoto.id}`}
        onMouseEnter={() => {
          // Warm the image the Photo route will request, so it's already
          // cached by the time the user clicks.
          if (currentPhoto.signatura) {
            const img = new Image()
            img.src = `${import.meta.env.VITE_SERVER_PUB}/${currentPhoto.signatura}`
          }
        }}
        onFocus={() => {
          if (currentPhoto.signatura) {
            const img = new Image()
            img.src = `${import.meta.env.VITE_SERVER_PUB}/${currentPhoto.signatura}`
          }
        }}
      >
        <div
          style={{
            textAlign: 'center',
            maxWidth: '250px',
            minHeight: '100px',
            backgroundColor: '#f5f5f5',
            borderRadius: '4px',
            padding: '5px',
            marginTop: '10px',
            cursor: 'pointer'
          }}
        >
          <ImageWithSuspense
            src={currentPhoto.foto_url}
            alt={currentPhoto.naziv || 'Photo'}
            style={{
              maxWidth: '100%',
              maxHeight: '200px',
              objectFit: 'contain',
              display: 'block',
              margin: '0'
            }}
            onError={() => {
              console.error('❌ Image failed to load:', currentPhoto.foto_url)
              setImageError(true)
            }}
          />
        </div>
      </Link>
    )}
    {imageError && (
      <div
        style={{
          textAlign: 'center',
          padding: '20px',
          color: '#666',
          fontStyle: 'italic',
          backgroundColor: '#f5f5f5',
          borderRadius: '4px',
          marginTop: '10px'
        }}
      >
        🖼️ Image not available
      </div>
    )}
  </Popup>
)}
```

**Important: verify the URL consistency.** The popup uses `currentPhoto.foto_url`, but `Photo.jsx` builds `${VITE_SERVER_PUB}/${currentPhoto.signatura}`. If those two are not the *same resource*, one of them will always 404. Confirm `foto_url` equals that constructed URL (or change `Photo.jsx` to use `foto_url` / normalize both to a helper):

```ts
// e.g. in a shared util
export const photoSrc = (p: { signatura?: string; foto_url?: string }) =>
  p.foto_url ?? `${import.meta.env.VITE_SERVER_PUB}/${p.signatura}`
```

## 3. (Optional but recommended) Add an image cache utility

To avoid the "empty flash" even further, prime the browser cache when the user hovers *and* dedupe across re-renders:

```ts
// utils/preloadImage.ts
const preloaded = new Set<string>()

export function preloadImage(src?: string | null) {
  if (!src || preloaded.has(src)) return
  preloaded.add(src)
  const img = new Image()
  img.src = src
}
```

Call `preloadImage(url)` from the popup `onMouseEnter` / `onFocus`. The browser will then serve the `ImageWithSuspense` src from cache instantly.

## Summary of behavior after the fix

- Click a photo on the map → `Photo.jsx` immediately finds `selectedPhoto` from the URL + store (no waiting on a dispatch).
- If the current filter excludes the photo, it falls back to the full `photos` list — no more "Fotografija nije pronađena" surprises.
- Hovering the popup starts downloading the image, so it appears instantly on click.
- `notFound` can no longer be set before data has loaded.
- The `foto_url` vs `${VITE_SERVER_PUB}/${signatura}` mismatch is now prefetched against the *same* URL the route uses, and you have a note to reconcile them.