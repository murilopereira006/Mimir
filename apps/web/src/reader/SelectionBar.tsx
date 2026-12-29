/** One tap marks the selection: pencil or a favourite post-it (READER_SPECIFICATION 3.1). */
import type { Category } from '@mimir/database';
import { Icon, type IconName } from '@mimir/ui';
import { t } from '../i18n.ts';
import { colorOf, iconOf } from '../notes/categories.ts';

function Choice(props: { icon: IconName; label: string; color?: string; onClick: () => void }) {
  return (
    <button type="button" className="choice" onClick={props.onClick}>
      <span style={props.color ? { background: props.color } : undefined}>
        <Icon name={props.icon} size={20} />
      </span>
      {props.label}
    </button>
  );
}

export function SelectionBar(props: {
  /** Distance from the top of the screen, or null to sit at the bottom. */
  top: number | null;
  favorites: Category[];
  placing: boolean;
  onPencil: () => void;
  onPostIt: (categoryId: string) => void;
  onMore: () => void;
  onSentence: () => void;
  onParagraph: () => void;
  onPlace: () => void;
}) {
  return (
    <div
      className="selection-bar"
      role="toolbar"
      aria-label={t.selectionBar}
      style={props.top === null ? { bottom: 32 } : { top: props.top }}
    >
      {props.placing ? (
        <div>
          <Choice icon="check" label={t.placeHere} onClick={props.onPlace} />
        </div>
      ) : (
        <div>
          <Choice icon="pencil" label={t.pencil} onClick={props.onPencil} />
          {props.favorites.map((c) => (
            <Choice
              key={c.id}
              icon={iconOf(c.icon)}
              label={c.name}
              color={colorOf(c.color)}
              onClick={() => props.onPostIt(c.id)}
            />
          ))}
          <Choice icon="more" label={t.more} onClick={props.onMore} />
        </div>
      )}
      <div className="expand">
        <button type="button" onClick={props.onSentence}>
          {t.wholeSentence}
        </button>
        <button type="button" onClick={props.onParagraph}>
          {t.paragraph}
        </button>
      </div>
    </div>
  );
}
