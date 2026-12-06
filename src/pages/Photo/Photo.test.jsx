/* eslint-disable @typescript-eslint/no-explicit-any */
// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Provider } from 'react-redux'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'

import galleryReducer from '../../redux/rtk/gallerySlice'
import { Photo } from './Photo'
// import type { Photo as PhotoType } from '../../types/types'

// Mocks
// vi.mock('../../components/ImageWithSuspense/ImageWithSuspense', () => ({
//   ImageWithSuspense: (props) => <img data-testid='photo-img' {...props} />
// }))
vi.mock('../../components/Loader/Loader', () => ({
  Loader: () => <div data-testid='loader' />
}))

// Helpers
const photo = (id, over = {}) =>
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
  }) //as PhotoType

const makeStore = (photos, filters = { kategorije: [], tagovi: [] }) =>
  configureStore({
    reducer: { gallery: galleryReducer },
    preloadedState: {
      gallery: {
        photos,
        selectedFilters: filters,
        selectedPhotoIndex: 0,
        selectedPhoto: null,
        idX: 0,
        loading: false,
        error: null
      }
    }
  })

const renderAt = (store, path ) =>
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path='/photos/:photoId' element={<Photo />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  )

// Tests
describe('Photo page', () => {
  it('renders the CORRECT image immediately, ignoring a stale index', () => {
    // 1. Setup: 3 photos in store, index currently points to 0 (photo 1)
    const store = makeStore([photo(1), photo(2), photo(3)])
    
    // 2. Action: We navigate to photo 3 (which is at index 2)
    renderAt(store, '/photos/3')

    // 3. Assertion: The image must be photo 3, NOT photo 1 (the stale index)
const img = screen.getByRole('img', { name: 'naziv 3' })
expect(img).toHaveAttribute('src', expect.stringContaining('sig3.jpg'))  })

  it('renders even if the target photo is filtered out', () => {
    const photos = [
      photo(1, { kategorija: 'pejzaži' }), 
      photo(2, { kategorija: 'portreti' })
    ] //as PhotoType[]

const store = makeStore(photos, { kategorije: ['portreti'], tagovi: [] })

    renderAt(store, '/photos/1')

    // Fetch the element first, THEN assert on it
const img = screen.getByRole('img', { name: 'naziv 1' })
    expect(img).toHaveAttribute('src', expect.stringContaining('sig1.jpg'))
    })
})