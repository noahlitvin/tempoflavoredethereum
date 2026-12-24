import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { selectHero } from './heroQuality'
import { useMedia } from './useMedia'

export function SceneLoop({ file, poster, fallback }: { file: string; poster?: string; fallback?: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const player = video.current
    if (!player) return
    // Safari checks the initial mute state. Explicit play also lets us detect
    // autoplay rejection, which doesn't fire a media error.
    player.defaultMuted = true
    player.muted = true
    const play = () => {
      if (document.hidden || !player.paused) return
      player.play().catch((error) => {
        if (error.name !== 'AbortError' && player.isConnected) setFailed(true)
      })
    }
    play()
    document.addEventListener('visibilitychange', play)
    return () => document.removeEventListener('visibilitychange', play)
  }, [failed])

  if (failed) return fallback ? <img src={fallback} alt="" /> : null
  return (
    <video
      ref={video}
      autoPlay
      muted
      playsInline
      loop
      preload="auto"
      poster={poster}
      src={'/brand/' + file + '.mp4'}
      onError={() => setFailed(true)}
    />
  )
}

export function Atrium() {
  const [params] = useSearchParams()
  const preview = params.get('motion')
  const scene =
    preview === '1' ? 'miniature' : preview === 'original' || preview === 'still' ? 'atrium' : 'atelier'
  const portrait = useMedia('(max-aspect-ratio: 3/4)')
  const reduce = useMedia('(prefers-reduced-motion: reduce)')
  // Choose once per framing. A network estimate changing mid-loop must not restart playback.
  const file = useMemo(() => scene === 'atelier' ? selectHero(portrait) : scene, [portrait, scene])
  const poster = scene === 'atelier' && portrait
    ? '/brand/atelier-portrait.webp'
    : scene === 'atrium' ? undefined : '/brand/' + scene + '.webp'
  const fallback = scene === 'atelier'
    ? portrait ? '/brand/atelier-portrait-loop.webp' : '/brand/atelier-loop.webp'
    : undefined
  return (
    <div className={scene} aria-hidden="true">
      {preview !== 'still' && !reduce && <SceneLoop key={file} file={file} poster={poster} fallback={fallback} />}
    </div>
  )
}
