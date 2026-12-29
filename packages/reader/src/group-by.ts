/**
 * `Object.groupBy` and `Map.groupBy` for Android System WebView older than 117.
 * foliate-js calls both while parsing the package document, so without them no
 * book can be imported on those devices.
 */
function collect<T, K>(items: Iterable<T>, key: (item: T, index: number) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  let index = 0;
  for (const item of items) {
    const group = key(item, index++);
    const members = groups.get(group);
    if (members) members.push(item);
    else groups.set(group, [item]);
  }
  return groups;
}

export function installGroupBy(object: object = Object, map: object = Map): void {
  if (!('groupBy' in map)) Object.defineProperty(map, 'groupBy', { value: collect });
  if (!('groupBy' in object)) {
    Object.defineProperty(object, 'groupBy', {
      value: <T>(items: Iterable<T>, key: (item: T, index: number) => PropertyKey) => {
        // A null prototype, as in the native method: a key such as "__proto__" stays data.
        const result: Record<PropertyKey, T[]> = Object.create(null);
        const groups = collect(items, (item, index) => {
          const group = key(item, index);
          return typeof group === 'symbol' ? group : String(group);
        });
        for (const [group, members] of groups) result[group] = members;
        return result;
      },
    });
  }
}
