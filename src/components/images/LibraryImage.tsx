import { useImageSrc } from '../../lib/images'

interface Props {
  id: string
  alt?: string
  className?: string
  style?: React.CSSProperties
}

/** A library image; shows a quiet placeholder while its link is fetched or if the image is gone. */
export function LibraryImage({ id, alt = '', className = '', style }: Props) {
  const src = useImageSrc(id)
  if (!src) return <span aria-hidden className={`block bg-sunken ${className}`} style={style} />
  return <img src={src} alt={alt} loading="lazy" draggable={false} className={className} style={style} />
}
