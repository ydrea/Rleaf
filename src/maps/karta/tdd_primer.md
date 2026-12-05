# Great instinct — this is actually a perfect TDD candidate

The bug we fixed is exactly the kind of thing TDD prevents: a behavior ("photo renders when URL matches") that was never asserted, so a race condition could hide. Let's do this properly.

But first — one important thing I spotted in `gallerySlice.ts` that changes the plan slightly.

---

## ⚠️ Before writing any test: `selectFilteredPhotos` already returns `allPhotos` when unfiltered

Look at this:

```ts
if (!kategorije && !tagovi) {
  return allPhotos
}
```

And `selectedFilters` is initialized with `{ kategorije: [], tagovi: [] }` — **empty arrays, not `null`/`undefined`**. So `!kategorije` is `false` (`[]` is truthy), and we fall through to the filter branch, where:

```ts
const kategorijaMatches = !kategorije || kategorije.length === 0 || ...
```

`kategorije.length === 0` → `true`. Same for `tagovi`. So the filter returns everything anyway. **Good** — `selectFilteredPhotos` equals `photos` when no filters are active.

**This means:**

- `photos` **is** the full unfiltered list ✅
- My `usingFallback` branch in the rewrite is **redundant in the unfiltered case** but **still valuable when filters are active** and the user clicks a photo from the map that isn't in the filtered set.

So keep the fallback. It's correct.

Also note: `getPhotos` populates only `photos`, and `selectFilteredPhotos` derives from it. My `dataReady` check `photos.length > 0 || filteredPhotos.length > 0` is fine — they populate together.

**One real gotcha in the rewrite:** I wrote `useEffect(() => { ... }, [dispatch, photoIndex])` to dispatch `setSelectedPhotoIndex`. On every `photoIndex` change this fires — fine. But if `photoIndex === -1`, I skip the dispatch. That means the stale index from a previous visit persists. Harmless for our component (we no longer read it), but if anything else reads `selectSelectedPhotoIndex`, consider resetting to `0` on `-1`. **Decision: leave as-is for now, note it in a test.**

---

## TDD plan

We'll test two layers:

1. **`gallerySlice` selectors** — pure functions, easy, fast, no DOM. Confirms `selectFilteredPhotos` / `selectPhotos` behave as our `Photo.jsx` assumes.
2. **`Photo.jsx` component** — the actual bug. Uses React Testing Library. Assert: "when URL param matches a photo in the store, the image renders" — the exact invariant that was silently broken.

We write the tests **first**, watch them **fail** against the *current* (buggy) code, then apply the fix and watch them **pass**. That's the TDD loop.

Tooling assumption: **Vitest** (you're on Vite — `import.meta.env` in `gallerySlice.ts` confirms it). If you're on Jest, tell me; only the config differs.

---

## Step 0 — Set up Vitest (skip if already configured)

Check `package.json` for `"test"`. If missing:

```bash
npm i -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
```

`vite.config.ts`:

```ts
/// <reference types="vitest" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts'
  }
})
```

`src/test/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest'
```

`package.json` scripts:

```json
"test": "vitest",
"test:run": "vitest run"
```

---

## Step 1 — RED: Write the slice selector tests (they'll likely pass — that's fine)

`src/redux/rtk/gallerySlice.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { selectPhotos, selectFilteredPhotos } from './gallerySlice'
import type { Photo } from '../../types/types'

const photo = (id: number, over: Partial<Photo> = {}): Photo =>
  ({
    id,
    signatura: `sig${id}.jpg`,
    naziv: `naziv ${id}`,
    kategorija: 'pejzaži',
    tagovi: 'planina,more',
    lokacija: '',
    opis: '',
    autor: '',
    ...over
  }) as Photo

// minimal fake RootState – only the shape the selectors touch
const stateWith = (photos: Photo[], filters = { kategorije: [], tagovi: [] }) =>
  ({
    gallery: {
      photos,
      selectedFilters: filters,
      selectedPhotoIndex: 0,
      selectedPhoto: null,
      idX: 0,
      loading: false,
      error: null
    }
  }) as any

describe('gallery selectors', () => {
  it('selectPhotos returns the full list', () => {
    const photos = [photo(1), photo(2), photo(3)]
    expect(selectPhotos(stateWith(photos))).toBe(photos)
  })

  it('selectFilteredPhotos returns all photos when no filters active', () => {
    const photos = [photo(1), photo(2)]
    expect(selectFilteredPhotos(stateWith(photos))).toEqual(photos)
  })

  it('selectFilteredPhotos filters by kategorija', () => {
    const photos = [
      photo(1, { kategorija: 'pejzaži' }),
      photo(2, { kategorija: 'portreti' })
    ]
    const filtered = selectFilteredPhotos(
      stateWith(photos, { kategorije: ['portreti'], tagovi: [] })
    )
    expect(filtered.map((p) => p.id)).toEqual([2])
  })

  // ── The invariant Photo.jsx relies on: fallback must be able to find
  //    a photo that the active filter hides.
  it('a photo excluded by the filter still exists in selectPhotos', () => {
    const photos = [
      photo(1, { kategorija: 'pejzaži' }),
      photo(2, { kategorija: 'portreti' })
    ]
    const state = stateWith(photos, { kategorije: ['portreti'], tagovi: [] })
    const filtered = selectFilteredPhotos(state)
    const all = selectPhotos(state)
    expect(filtered.find((p) => p.id === 1)).toBeUndefined()
    expect(all.find((p) => p.id === 1)).toBeDefined()
  })
})
```

Run:

```bash
npm run test:run -- gallerySlice
```

Expected: **all pass**. That's the baseline — the slice was never the problem.

---

## Step 2 — RED: Write the `Photo.jsx` test that reproduces the bug

This is the one that matters. We assert the exact invariant: **"if the URL id matches a photo in the store, the image is rendered immediately — without needing another store update."**

`src/pages/Photo.test.tsx`:

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'

import galleryReducer from '../redux/rtk/gallerySlice'
import { Photo } from './Photo'
import type { Photo as PhotoType } from '../types/types'

// Avoid pulling in the real image loader / sass
vi.mock('../components/ImageWithSuspense/ImageWithSuspense', () => ({
  ImageWithSuspense: (props: any) => <img data-testid='photo-img' {...props} />
}))
vi.mock('../components/Loader/Loader', () => ({
  Loader: () => <div data-testid='loader' />
}))

const photo = (id: number, over: Partial<PhotoType> = {}): PhotoType =>
  ({
    id,
    signatura: `sig${id}.jpg`,
    naziv: `naziv ${id}`,
    kategorija: 'pejzaži',
    tagovi: 'planina',
    lokacija: '',
    opis: '',
    autor: '',
    ...over
  }) as PhotoType

const makeStore = (photos: PhotoType[], filters = { kategorije: [], tagovi: [] }) =>
  configureStore({
    reducer: { gallery: galleryReducer },
    preloadedState: {
      gallery: {
        photos,
        selectedFilters: filters,
        // simulate leftover index from a previous page:
        selectedPhotoIndex: 99,
        selectedPhoto: null,
        idX: 0,
        loading: false,
        error: null
      }
    } as any
  })

const renderAt = (store: any, path: string) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path='/photos/:photoId' element={<Photo />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  )

beforeEach(() => {
  vi.stubEnv('VITE_SERVER_PUB', 'http://server/pub')
})

describe('Photo page', () => {
  // ── BUG REPRODUCTION ─────────────────────────────────────────────────────
  it('renders the image immediately when URL id matches a loaded photo', () => {
    const store = makeStore([photo(1), photo(2), photo(3)])
    renderAt(store, '/photos/2')

    // No "wait for store update" — first render must already show it.
    const img = screen.getByTestId('photo-img')
    expect(img).toHaveAttribute('src', 'http://server/pub/sig2.jpg')
  })

  // ── Fallback path ────────────────────────────────────────────────────────
  it('renders even when the active filter excludes the target photo (map → photo)', () => {
    const photos = [
      photo(1, { kategorija: 'pejzaži' }),
      photo(2, { kategorija: 'portreti' })
    ]
    const store = makeStore(photos, { kategorije: ['portreti'], tagovi: [] })
    renderAt(store, '/photos/1') // id 1 is filtered out
    expect(screen.getByTestId('photo-img')).toHaveAttribute(
      'src',
      'http://server/pub/sig1.jpg'
    )
  })

  // ── Not-found only after data is loaded ──────────────────────────────────
  it('does not show not-found while the store is still loading photos', () => {
    const store = makeStore([], { kategorije: [], tagovi: [] }) // empty store
    renderAt(store, '/photos/42')
    // With photos empty, the component should be in Loader, not not-found.
    expect(screen.getByTestId('loader')).toBeInTheDocument()
    expect(screen.queryByText(/Fotografija nije pronađena/)).not.toBeInTheDocument()
  })

  it('shows not-found when data is loaded and id does not match', () => {
    const store = makeStore([photo(1), photo(2)])
    renderAt(store, '/photos/999')
    expect(screen.getByText(/Fotografija nije pronađena/)).toBeInTheDocument()
  })

  // ── The navigation links you asked me not to break ───────────────────────
  it('keeps the "pokaži na karti" and "natrag u galeriju" links intact', () => {
    const store = makeStore([photo(1)])
    renderAt(store, '/photos/1')
    expect(screen.getByText('pokaži na karti')).toHaveAttribute('href', '/maps/1')
    expect(screen.getByText('natrag u galeriju')).toHaveAttribute('href', '/photos')
  })
})
```

Run:

```bash
npm run test:run -- Photo.test
```

**Expected against your *current* `Photo.jsx`: at least 2 failures.**

- `renders the image immediately...` → fails. Current code renders `undefined` → no image, or not-found. (The `selectedPhotoIndex: 99` in `preloadedState` simulates exactly the stale-index scenario you saw from the map.)
- `renders even when the active filter excludes...` → fails. No fallback exists yet.
- `does not show not-found while loading` → likely fails (current code sets `notFound` from a possibly-empty list).
- The link test → **should pass already**, which is your safety net that we won't break navigation.

That's your red. **Don't skip this step.** Seeing the failure is what makes TDD work — it proves the test catches the real bug.

---

## Step 3 — GREEN: Apply the fix

Now paste in the `Photo.jsx` rewrite from the previous message (with the `usingFallback` branch kept). Re-run:

```bash
npm run test:run
```

All tests pass. That's the green.

**If a test still fails**, it's giving you *exactly* the line to debug — no more guess-and-reload. That's the whole point.

---

## Step 4 — REFACTOR: Add the map-popup prefetch test (optional)

Only if you implement step 2 from before. Test that hovering the popup Link constructs the right image URL:

```tsx
// in MapPopup.test.tsx
it('prefetches the photo image on link hover', async () => {
  const created: string[] = []
  const OriginalImage = window.Image
  // @ts-expect-error test shim
  window.Image = class {
    set src(v: string) { created.push(v) }
  }

  // ...render map popup, fireEvent.mouseEnter on the link
  await userEvent.hover(screen.getByRole('link'))

  expect(created).toContain('http://server/pub/sig1.jpg')
  window.Image = OriginalImage
})
```

This is a *characterization* test for new behavior — write it before adding the prefetch, watch it fail, add the `onMouseEnter`, watch it pass. Same loop.

---

## What TDD just gave you here

1. **A permanent regression test for the exact bug** — future refactors of `Photo.jsx` can't reintroduce the stale-index race without a red test.
2. **A contract test for the fallback** — the "click from map while filtered" scenario is now documented and enforced.
3. **A guard on your navigation links** — the `pokaži na karti` / `natrag u galeriju` `href`s are asserted, so you literally cannot break them without the suite screaming.
4. **A correctness check on `selectFilteredPhotos`** — the `[]`-vs-`null` subtlety is now pinned down in a test, so if someone "cleans up" the initializer later, they'll know.

---

## Your turn — tell me which branch you're on

- **Vitest?** → proceed as above.
- **Jest?** → same tests, only `vitest` imports become `@jest/globals`, `vi` → `jest`, `vi.stubEnv` → `process.env` manipulation, `configureStore` unchanged.
- **Already have a test setup?** → paste your `vitest.config` / `jest.config` and I'll adapt the config section.

Once you've run the RED step and pasted the failing output, we'll confirm the fix is the right one and you'll have a full TDD cycle under your belt — one you can repeat for the map-popup prefetch and anything else fragile in this app.