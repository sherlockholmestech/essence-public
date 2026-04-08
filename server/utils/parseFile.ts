export async function parseFileContent(buffer: ArrayBuffer, fileType: string): Promise<string> {
  if (fileType === 'pdf') {
    const { getDocumentProxy, extractText } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(buffer))
    const { text } = await extractText(pdf, { mergePages: true })
    return text.trim()
  }
  return new TextDecoder().decode(buffer).trim()
}
