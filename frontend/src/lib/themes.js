// Preset storefront background and button colours selectable independently in Admin → Site content.
export const BACKGROUND_COLORS = [
  { id: 'default', label: 'Default (White)', bg: '#ffffff' },
  { id: 'red', label: 'Red', bg: '#fee2e2' },
  { id: 'green', label: 'Green', bg: '#dcfce7' },
  { id: 'pink', label: 'Pink', bg: '#fce7f3' },
  { id: 'blue', label: 'Blue', bg: '#dbeafe' },
  { id: 'purple', label: 'Purple', bg: '#ede9fe' },
  { id: 'amber', label: 'Yellow / Amber', bg: '#fef3c7' },
  { id: 'teal', label: 'Teal', bg: '#ccfbf1' },
  { id: 'slate', label: 'Grey', bg: '#e2e8f0' },
]

export const BUTTON_COLORS = [
  { id: 'default', label: 'Default (Violet)', bg: '#6d28d9', hover: '#5b21b6' },
  { id: 'red', label: 'Red', bg: '#dc2626', hover: '#b91c1c' },
  { id: 'green', label: 'Green', bg: '#15803d', hover: '#166534' },
  { id: 'pink', label: 'Pink', bg: '#db2777', hover: '#be185d' },
  { id: 'blue', label: 'Blue', bg: '#1d4ed8', hover: '#1e40af' },
  { id: 'amber', label: 'Amber / Orange', bg: '#d97706', hover: '#b45309' },
  { id: 'teal', label: 'Teal', bg: '#0f766e', hover: '#115e59' },
  { id: 'slate', label: 'Black / Dark Slate', bg: '#0f172a', hover: '#1e293b' },
]

export function getBackgroundColor(id) {
  return BACKGROUND_COLORS.find((c) => c.id === id) || BACKGROUND_COLORS[0]
}

export function getButtonColor(id) {
  return BUTTON_COLORS.find((c) => c.id === id) || BUTTON_COLORS[0]
}
