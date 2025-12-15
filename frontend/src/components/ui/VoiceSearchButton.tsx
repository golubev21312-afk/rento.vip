import { Mic, MicOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useVoiceSearch } from '../../hooks/useVoiceSearch'

interface VoiceSearchButtonProps {
  onResult: (transcript: string) => void
}

export function VoiceSearchButton({ onResult }: VoiceSearchButtonProps) {
  const { i18n } = useTranslation()
  // Маппинг языка интерфейса → BCP 47 для Web Speech API
  const voiceLang = i18n.language === 'ru' ? 'ru-RU' : i18n.language === 'de' ? 'de-DE' : 'en-US'
  const { isListening, isSupported, start, stop } = useVoiceSearch(onResult, voiceLang)

  if (!isSupported) return null

  return (
    <button
      type="button"
      onClick={isListening ? stop : start}
      className={`voice-search-btn${isListening ? ' voice-search-btn--active' : ''}`}
      title={isListening ? 'Stop' : 'Voice Search'}
      aria-label={isListening ? 'Stop voice search' : 'Start voice search'}
    >
      {isListening ? <MicOff size={18} /> : <Mic size={18} />}
    </button>
  )
}
