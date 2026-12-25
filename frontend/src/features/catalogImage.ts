export function buildCatalogFormData(
  input: { image?: File | null; clear_image?: boolean },
): FormData {
  const formData = new FormData()

  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || key === 'image') continue
    if (key === 'clear_image') {
      formData.append(key, value === true ? 'true' : 'false')
      continue
    }
    formData.append(key, String(value))
  }

  if (input.image instanceof File) {
    formData.append('image', input.image)
  }

  return formData
}
