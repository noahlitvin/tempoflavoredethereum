import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import './preview-toast.css'

export function usePreviewToast() {
  const [notice, setNotice] = useState(0)
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(0), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])
  const preview = () => setNotice((count) => count + 1)

  const toast = createPortal(
    <div className="preview-toast" role="status">
      {notice > 0 && (
        <div key={notice}>
          <strong>Design Preview.</strong> I haven't actually built the app yet...
        </div>
      )}
    </div>,
    document.body,
  )
  return { preview, toast }
}
