import { ImageIcon } from 'lucide-react'
import { useCatalogImageUrl } from './useCatalogImageUrl'

interface CatalogImageProps {
  hasImage?: boolean
  imageUrl: string | null | undefined
  alt: string
  imageVersion?: string
  size?: 'sm' | 'md'
}

const sizeClasses = {
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
} as const

export function CatalogImage({
  hasImage,
  imageUrl,
  alt,
  imageVersion,
  size = 'md',
}: CatalogImageProps) {
  const thumbnailClassName = `${sizeClasses[size]} shrink-0 rounded border border-border`
  const effectiveImageUrl = hasImage === false ? null : imageUrl
  const { url, isLoading, hasFailed, markFailed } = useCatalogImageUrl(
    effectiveImageUrl,
    imageVersion,
  )

  if (!url || hasFailed) {
    return (
      <div
        role="img"
        aria-label={`${alt} image placeholder`}
        aria-busy={isLoading || undefined}
        className={`${thumbnailClassName} flex items-center justify-center bg-surface-hover text-muted`}
      >
        <ImageIcon aria-hidden="true" className="size-4" />
      </div>
    )
  }

  return (
    <img
      src={url}
      alt={alt}
      onError={markFailed}
      className={`${thumbnailClassName} object-contain`}
    />
  )
}
