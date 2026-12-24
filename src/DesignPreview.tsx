import { useRef } from 'react'
import { useMatch } from 'react-router-dom'
import { Info, X } from 'lucide-react'
import { projectTitle } from './project'
import { openDialog } from './openDialog'
import './design-preview.css'

export default function DesignPreview() {
  const dialog = useRef<HTMLDialogElement>(null)
  if (useMatch('/ethereum-account')) return null
  return (
    <>
      <button
        className="design-preview"
        aria-haspopup="dialog"
        aria-controls="design-concept"
        onClick={() => openDialog(dialog.current)}
      >
        <Info size={15} strokeWidth={1.8} aria-hidden="true" />
        Design Preview
      </button>
      <dialog
        id="design-concept"
        ref={dialog}
        aria-labelledby="design-title"
        aria-describedby="design-invite"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div>
          <header>
            <img src="/brand/eth.svg" width="12" height="19" alt="" />
            Design concept
            <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
          </header>
          <h2 id="design-title">{projectTitle}</h2>
          <p id="design-invite">
            Want to productionize this app?
            <br />
            <a href="https://x.com/noahlitvin" target="_blank" rel="noreferrer">
              DM me
            </a>{' '}
            to join a Signal group.
          </p>
        </div>
      </dialog>
    </>
  )
}
