export const fieldClass = (error) =>
  `block w-full rounded-lg border bg-white px-3 py-2 text-sm shadow-xs outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100 disabled:bg-slate-50 disabled:text-slate-500 ${error ? 'border-red-400' : 'border-slate-300'}`

export const labelClass = 'mb-1 block text-sm font-medium text-slate-700'
