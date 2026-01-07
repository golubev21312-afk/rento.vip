import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Maximize, Minimize } from 'lucide-react'
import type { VirtualTour, TourHotspot } from '../../api/types'

interface TourViewerProps {
  tour: VirtualTour
}

// Pannellum подключён через CDN в index.html
declare global {
  interface Window {
    pannellum?: {
      viewer: (
        container: HTMLElement,
        config: PannellumConfig
      ) => PannellumViewer
    }
  }
}

interface PannellumConfig {
  type: string
  panorama: string
  autoLoad: boolean
  showControls: boolean
  hotSpots?: PannellumHotspot[]
  compass?: boolean
  northOffset?: number
}

interface PannellumHotspot {
  pitch: number
  yaw: number
  type: string
  text: string
  cssClass?: string
}

interface PannellumViewer {
  destroy: () => void
  toggleFullscreen: () => void
}

function toHotspots(hotspots: TourHotspot[]): PannellumHotspot[] {
  return hotspots.map((h) => ({
    pitch: h.pitch,
    yaw: h.yaw,
    type: 'info',
    text: h.title + (h.text ? `: ${h.text}` : ''),
  }))
}

export function TourViewer({ tour }: TourViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<PannellumViewer | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    if (!containerRef.current || !window.pannellum) return

    let hotspots: TourHotspot[]
    try {
      hotspots = Array.isArray(tour.hotspots)
        ? tour.hotspots
        : JSON.parse(tour.hotspots as unknown as string) || []
    } catch {
      hotspots = []
    }

    viewerRef.current = window.pannellum.viewer(containerRef.current, {
      type: 'equirectangular',
      panorama: tour.photo_url,
      autoLoad: true,
      showControls: true,
      hotSpots: toHotspots(hotspots),
      compass: false,
    })

    return () => {
      if (viewerRef.current) {
        viewerRef.current.destroy()
        viewerRef.current = null
      }
    }
  }, [tour.photo_url, tour.hotspots])

  const toggleFullscreen = () => {
    if (viewerRef.current) {
      viewerRef.current.toggleFullscreen()
      setIsFullscreen((f) => !f)
    }
  }

  return (
    <motion.div
      className="tour-viewer"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4 }}
    >
      <div className="tour-viewer__header">
        <span className="tour-viewer__label">360° Виртуальный тур</span>
        <button
          type="button"
          className="tour-viewer__fullscreen-btn"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Выйти из полноэкранного режима' : 'Полный экран'}
        >
          {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
        </button>
      </div>
      <div ref={containerRef} className="tour-viewer__container" />
    </motion.div>
  )
}
