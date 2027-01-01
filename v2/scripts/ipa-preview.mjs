// Runs only inside the generated host preview, in the original app's closure.
// Never return the client, account ID, audio URL, or another learner's row.
export function reviewReader(client, identity, keys) {
  return async function readReview(symbol) {
    const owner = identity()
    if (!owner || !keys.includes(symbol)) throw Error('Unavailable')
    const { data, error } = await client
      .from('comments')
      .select('graded,is_correct,text')
      .eq('user_id', owner)
      .eq('symbol', symbol)
      .not('audio_url', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
    if (error || owner !== identity()) throw Error('Unavailable')
    const row = data?.[0]
    if (!row) return null
    return {
      state: !row.graded ? 'pending' : row.is_correct === false ? 'redo' : 'done',
      note: row.graded ? row.text?.trim() || '' : '',
    }
  }
}

export function previewSource(source, videos) {
  const anchor = 'let currentUserId = null;'
  if (source.split(anchor).length !== 2 || !source.includes('const sb = createClient('))
    throw Error('Check V1 session integration before building the preview')
  const keys = Object.values(videos).map((v) => v.symbol)
  return source.replace(
    anchor,
    () =>
      anchor +
      '\nwindow.lddPreviewReview = (' +
      reviewReader.toString() +
      ')(sb, () => currentUserId, ' +
      JSON.stringify(keys) +
      ');\n',
  )
}
