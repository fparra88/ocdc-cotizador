import { useEffect, useState } from 'react'
import { designApi } from '../../core/api'

// Las imágenes requieren sesión: se descargan como Blob y se guardan en caché por referencia
const cache = new Map()

function loadAsset(ref) {
  if (!cache.has(ref)) {
    cache.set(ref, designApi.assetBlob(ref).then((b) => URL.createObjectURL(b)).catch((e) => { cache.delete(ref); throw e }))
  }
  return cache.get(ref)
}

export default function AssetImage({ refId, alt = '', className = '' }) {
  const [src, setSrc] = useState(null)
  useEffect(() => {
    let alive = true
    if (refId) loadAsset(refId).then((u) => alive && setSrc(u)).catch(() => alive && setSrc(null))
    else setSrc(null)
    return () => { alive = false }
  }, [refId])
  if (!src) return <div className={`animate-pulse rounded bg-slate-100 ${className}`} />
  return <img src={src} alt={alt} className={`object-contain ${className}`} />
}
