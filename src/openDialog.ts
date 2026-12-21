// Start on the labelled dialog. Tab still moves to its first control.
export function openDialog(dialog: HTMLDialogElement | null) {
  if (!dialog) return
  dialog.showModal()
  dialog.focus({ preventScroll: true })
}
