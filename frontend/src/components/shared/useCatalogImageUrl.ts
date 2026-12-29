import { useCallback, useEffect, useState } from 'react'
import { apiClient } from '@/lib/apiClient'

interface LoadedImage {
  imageUrl: string
  imageVersion: string | undefined
  url: string
}

interface FailedImage {
  imageUrl: string
  imageVersion: string | undefined
}

export interface CatalogImageUrlState {
  url: string | null
  isLoading: boolean
  hasFailed: boolean
  markFailed: () => void
}

export function useCatalogImageUrl(
  imageUrl: string | null | undefined,
  imageVersion?: string,
): CatalogImageUrlState {
  const [loaded, setLoaded] = useState<LoadedImage | null>(null)
  const [failed, setFailed] = useState<FailedImage | null>(null)

  useEffect(() => {
    if (!imageUrl) return

    const controller = new AbortController()
    let active = true
    let objectUrl: string | null = null

    // Fetch authenticated blobs per hook lifecycle with AbortController so
    // unmounts cancel pending reads and logout cannot leak cached object URLs.
    void apiClient
      .get<Blob>(imageUrl, {
        responseType: 'blob',
        signal: controller.signal,
      })
      .then((response) => {
        if (!active) return
        objectUrl = URL.createObjectURL(response.data)
        setLoaded({ imageUrl, imageVersion, url: objectUrl })
      })
      .catch(() => {
        if (active && !controller.signal.aborted) {
          setFailed({ imageUrl, imageVersion })
        }
      })

    return () => {
      active = false
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [imageUrl, imageVersion])

  const markFailed = useCallback(() => {
    if (!imageUrl) return
    setFailed({ imageUrl, imageVersion })
  }, [imageUrl, imageVersion])

  const isCurrent =
    Boolean(imageUrl) &&
    loaded !== null &&
    loaded.imageUrl === imageUrl &&
    loaded.imageVersion === imageVersion
  const hasFailed =
    Boolean(imageUrl) &&
    failed !== null &&
    failed.imageUrl === imageUrl &&
    failed.imageVersion === imageVersion

  return {
    url: isCurrent && !hasFailed ? loaded.url : null,
    isLoading: Boolean(imageUrl && !isCurrent && !hasFailed),
    hasFailed,
    markFailed,
  }
}
