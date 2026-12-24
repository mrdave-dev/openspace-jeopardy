/* The contestant with the shortest reaction time. A tie is decided by chance */
export function getFastestBuzz(
  buzzes: Map<string, number>,
  random = Math.random,
) {
  const fastest = Math.min(...buzzes.values())
  const ids = [...buzzes.keys()].filter((id) => buzzes.get(id) === fastest)
  return ids[Math.floor(random() * ids.length)]
}
