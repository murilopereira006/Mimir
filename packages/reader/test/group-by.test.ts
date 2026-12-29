import { describe, expect, it } from 'vitest';
import { installGroupBy } from '../src/group-by.ts';

type ObjectGroupBy = (
  items: string[],
  key: (item: string) => PropertyKey | undefined,
) => Record<string, string[] | undefined>;
type MapGroupBy = (items: string[], key: (item: string) => unknown) => Map<unknown, string[]>;

function installed(): { object: ObjectGroupBy; map: MapGroupBy } {
  const object = {} as { groupBy: ObjectGroupBy };
  const map = {} as { groupBy: MapGroupBy };
  installGroupBy(object, map);
  return { object: object.groupBy, map: map.groupBy };
}

describe('groupBy for older WebViews', () => {
  const items = ['one', 'two', 'three'];

  it('groups like the native Object.groupBy, including undefined keys', () => {
    const grouped = installed().object(items, (item) => (item === 'two' ? undefined : item[0]));
    expect({ ...grouped }).toEqual({ o: ['one'], undefined: ['two'], t: ['three'] });
    expect(Object.getPrototypeOf(grouped)).toBeNull();
  });

  it('keeps hostile keys as plain data', () => {
    const grouped = installed().object(items, () => '__proto__');
    expect(Object.entries(grouped)).toEqual([['__proto__', items]]);
    expect(Object.getPrototypeOf(grouped)).toBeNull();
  });

  it('keeps key identity in Map.groupBy', () => {
    const first = {};
    const grouped = installed().map(items, (item) => (item === 'one' ? first : null));
    expect(grouped.get(first)).toEqual(['one']);
    expect(grouped.get(null)).toEqual(['two', 'three']);
  });
});
