import { quotesApi } from '../../core/api'

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const quoteFilename = (quote) =>
  `${quote.folio} ${(quote.client_name || '').toUpperCase().replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60)}`.trim() + '.pdf'

export async function downloadQuotePdf(quote) {
  saveBlob(await quotesApi.pdf(quote.id, { download: true }), quoteFilename(quote))
}
