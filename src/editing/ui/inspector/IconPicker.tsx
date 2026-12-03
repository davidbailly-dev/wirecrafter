import { useMemo, useState } from 'react';
import { findIcon, ICON_COUNT, ICON_SEARCH_LIMIT, searchIcons } from '../icons/iconLibrary';

export const ICON_SEARCH_INPUT_ID = 'icon-search';

interface IconPickerProps {
    value: string;
    onSelect: (iconName: string) => void;
}

export function IconPicker({ value, onSelect }: IconPickerProps) {
    const [query, setQuery] = useState('');
    const { items, total } = useMemo(() => searchIcons(query), [query]);
    const currentName = findIcon(value)?.name;

    const hint = query.trim()
        ? `${total} résultat${total > 1 ? 's' : ''}${total > ICON_SEARCH_LIMIT ? ` (${ICON_SEARCH_LIMIT} affichés)` : ''}`
        : `Icônes courantes. Tape pour chercher parmi les ${ICON_COUNT} icônes (anglais ou français).`;

    return (
        <div className="field">
            <label className="field__label" htmlFor={ICON_SEARCH_INPUT_ID}>
                Bibliothèque Lucide
            </label>
            <input
                id={ICON_SEARCH_INPUT_ID}
                type="search"
                placeholder="Rechercher : user, panier, flèche…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && items[0]) onSelect(items[0].name);
                    if (event.key === 'Escape') event.currentTarget.blur();
                }}
            />
            <div className="icon-grid">
                {items.map(({ name, component: Icon }) => (
                    <button
                        key={name}
                        type="button"
                        title={name}
                        className={['icon-grid__item', name === currentName && 'icon-grid__item--active']
                            .filter(Boolean)
                            .join(' ')}
                        onClick={() => onSelect(name)}
                    >
                        <Icon size={20} strokeWidth={1.75} />
                    </button>
                ))}
            </div>
            <span className="field__hint">{hint}</span>
        </div>
    );
}
