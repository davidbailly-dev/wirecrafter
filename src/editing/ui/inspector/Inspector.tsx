import { ArrowLeftRight, ArrowUpDown, Pin, TextAlignCenter, TextAlignEnd, TextAlignStart } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { selectSelectedElement, selectSelectedElements, useBoardStore } from '../../application/boardStore';
import { ELEMENT_CATALOG, hasLabel, propertiesOf, sharedProperties } from '../../domain/element/elementCatalog';
import { IconPicker } from './IconPicker';
import {
    resolveProperty,
    type ElementPropertyName,
    type ElementPropertyValue,
} from '../../domain/element/elementProperties';
import type { ElementPatch, WireframeElement } from '../../domain/element/WireframeElement';
import { DATE_PARTS, toggleWheel, wheelParts, type DatePart, type DateWheels } from '../../domain/element/dateWheels';
import { COLOR_CSS } from '../elements/elementStyles';

export function Inspector() {
    const selected = useBoardStore(selectSelectedElement);
    const selectionCount = useBoardStore((state) => state.selectedIds.length);

    return (
        <aside className="inspector">
            {selected ? (
                <ElementProperties key={selected.id} element={selected} />
            ) : selectionCount > 1 ? (
                <MultipleSelection count={selectionCount} />
            ) : (
                <ShortcutsHelp />
            )}
        </aside>
    );
}

/** Sélection multiple : seules les propriétés communes à tous les types sélectionnés sont modifiables. */
function MultipleSelection({ count }: { count: number }) {
    const elements = useBoardStore(useShallow(selectSelectedElements));
    const properties = sharedProperties([...new Set(elements.map((element) => element.type))]);

    return (
        <>
            <div>
                <h2 className="panel-title">Propriétés</h2>
                <div className="inspector__type">{count} éléments sélectionnés</div>
            </div>
            {properties.map((name) => (
                <PropertyField
                    key={name}
                    name={name}
                    value={commonValue(elements, name)}
                    onSelect={(value) => useBoardStore.getState().updateSelected({ [name]: value } as ElementPatch)}
                />
            ))}
            <SelectionActions />
        </>
    );
}

/** Valeur partagée par tous les éléments, ou `null` quand elles diffèrent. */
function commonValue<K extends ElementPropertyName>(
    elements: WireframeElement[],
    name: K,
): ElementPropertyValue<K> | null {
    const values = new Set(elements.map((element) => resolveProperty(element, name)));
    return values.size === 1 ? [...values][0] : null;
}

/** Actions qui s'appliquent à toute la sélection, d'un ou plusieurs éléments. */
function SelectionActions() {
    const store = useBoardStore.getState();
    return (
        <div className="inspector__actions">
            <button type="button" className="btn" onClick={store.bringSelectedToFront}>
                Premier plan
            </button>
            <button type="button" className="btn" onClick={store.sendSelectedToBack}>
                Arrière-plan
            </button>
            <button type="button" className="btn" onClick={store.duplicateSelected}>
                Dupliquer
            </button>
            <button type="button" className="btn btn--danger" onClick={store.deleteSelected}>
                Supprimer
            </button>
        </div>
    );
}

function ElementProperties({ element }: { element: WireframeElement }) {
    const store = useBoardStore.getState();
    const definition = ELEMENT_CATALOG[element.type];

    // Chaque modification d'un champ (focus → blur) est une seule étape d'historique.
    const fieldEvents = {
        onFocus: () => store.beginGesture(),
        onBlur: () => store.endGesture(),
    };
    const preview = (patch: ElementPatch) => store.previewElement(element.id, patch);

    return (
        <>
            <div>
                <h2 className="panel-title">Propriétés</h2>
                <div className="inspector__type">{definition.name}</div>
            </div>

            {hasLabel(element.type) && (
                <label className="field">
                    <span className="field__label">Contenu</span>
                    {definition.multiline ? (
                        <textarea
                            value={element.label}
                            onChange={(event) => preview({ label: event.target.value })}
                            {...fieldEvents}
                        />
                    ) : (
                        <input
                            type="text"
                            value={element.label}
                            onChange={(event) => preview({ label: event.target.value })}
                            onKeyDown={blurOnEnter}
                            {...fieldEvents}
                        />
                    )}
                    {definition.hint && <span className="field__hint">{definition.hint}</span>}
                </label>
            )}

            <label className="field">
                <span className="field__label">Fonction</span>
                <input
                    type="text"
                    value={element.purpose ?? ''}
                    placeholder="Ex. : à faire / fait"
                    onChange={(event) => preview({ purpose: event.target.value })}
                    onKeyDown={blurOnEnter}
                    {...fieldEvents}
                />
                <span className="field__hint">Invisible sur la maquette : indique à l’IA à quoi sert l’élément dans l’export.</span>
            </label>

            {propertiesOf(element.type).map((name) => (
                <PropertyField
                    key={name}
                    name={name}
                    value={resolveProperty(element, name)}
                    onSelect={(value) => store.updateElement(element.id, { [name]: value } as ElementPatch)}
                />
            ))}

            {element.type === 'icon' && (
                <IconPicker value={element.label} onSelect={(label) => store.updateElement(element.id, { label })} />
            )}

            <div className="field-grid">
                <NumberField label="X" value={element.x} onChange={(x) => preview({ x })} {...fieldEvents} />
                <NumberField label="Y" value={element.y} onChange={(y) => preview({ y })} {...fieldEvents} />
                <NumberField label="Largeur" value={element.width} onChange={(width) => preview({ width })} {...fieldEvents} />
                <NumberField label="Hauteur" value={element.height} onChange={(height) => preview({ height })} {...fieldEvents} />
            </div>

            <SelectionActions />
        </>
    );
}

interface PropertyOption<K extends ElementPropertyName> {
    value: ElementPropertyValue<K>;
    title: string;
    content: ReactNode;
}

function ColorOption({ color, label }: { color: string; label: string }) {
    return (
        <>
            <span className="color-swatch" style={{ background: color }} />
            {label}
        </>
    );
}

/** Champ sur mesure, quand un choix exclusif entre quelques valeurs ne convient pas. */
type CustomField<K extends ElementPropertyName> = (props: PropertyFieldProps<K>) => ReactNode;

type PropertyFieldDefinition<K extends ElementPropertyName> =
    | { label: string; options: PropertyOption<K>[] }
    | { label: string; render: CustomField<K> };

/** Champ de l'inspecteur pour chaque propriété de présentation (cf. `elementProperties`). */
const PROPERTY_FIELDS: { [K in ElementPropertyName]: PropertyFieldDefinition<K> } = {
    textAlign: {
        label: 'Alignement',
        options: [
            { value: 'left', title: 'Aligner à gauche', content: <TextAlignStart size={16} /> },
            { value: 'center', title: 'Centrer', content: <TextAlignCenter size={16} /> },
            { value: 'right', title: 'Aligner à droite', content: <TextAlignEnd size={16} /> },
        ],
    },
    checked: {
        label: 'État',
        options: [
            { value: 'off', title: 'Désactivé', content: 'Off' },
            { value: 'on', title: 'Activé', content: 'On' },
        ],
    },
    state: {
        label: 'État',
        options: [
            { value: 'enabled', title: 'Activé', content: 'Activé' },
            { value: 'disabled', title: 'Désactivé : grisé et non cliquable', content: 'Désactivé' },
        ],
    },
    scrollBehavior: {
        label: 'Au défilement de la page',
        options: [
            { value: 'scroll', title: 'Défile avec la page', content: 'Défile' },
            {
                value: 'fixed',
                title: 'Fixe à l’écran (en-tête, barre d’onglets…)',
                content: (
                    <>
                        <Pin size={14} /> Fixe
                    </>
                ),
            },
        ],
    },
    overflow: {
        label: 'Contenu défilant',
        options: [
            { value: 'none', title: 'Pas de défilement', content: 'Non' },
            { value: 'vertical', title: 'Défilement vertical', content: <ArrowUpDown size={16} /> },
            { value: 'horizontal', title: 'Défilement horizontal', content: <ArrowLeftRight size={16} /> },
        ],
    },
    color: {
        label: 'Couleur',
        options: [
            { value: 'black', title: 'Noir', content: <ColorOption color={COLOR_CSS.black} label="Noir" /> },
            { value: 'darkGray', title: 'Gris foncé', content: <ColorOption color={COLOR_CSS.darkGray} label="Foncé" /> },
            { value: 'lightGray', title: 'Gris clair', content: <ColorOption color={COLOR_CSS.lightGray} label="Clair" /> },
        ],
    },
    expanded: {
        label: 'Section',
        options: [
            { value: 'open', title: 'Dépliée : en-tête et contenu', content: 'Dépliée' },
            { value: 'closed', title: 'Repliée : seul l’en-tête est affiché', content: 'Repliée' },
        ],
    },
    wheels: {
        label: 'Roues',
        render: (props) => <WheelsToggles {...props} />,
    },
};

const DATE_PART_NAMES: Record<DatePart, string> = { day: 'Jour', month: 'Mois', year: 'Année' };

/** Pourquoi une roue ne peut pas être affichée ou masquée. */
function blockedWheelReason(wheels: DateWheels | null, part: DatePart): string {
    const isShown = wheels !== null && wheelParts(wheels).includes(part);
    if (isShown && wheelParts(wheels).length === 1) return 'Au moins une roue doit être affichée';
    return 'Jour + année sans le mois n’est pas possible';
}

/** Roues d'une roulette, affichées ou masquées indépendamment ; les combinaisons interdites sont bloquées. */
function WheelsToggles({ value, onSelect }: PropertyFieldProps<'wheels'>) {
    return (
        <div className="segmented" role="group" aria-label="Roues">
            {DATE_PARTS.map((part) => {
                const isShown = value !== null && wheelParts(value).includes(part);
                const next = toggleWheel(value, part);
                const name = DATE_PART_NAMES[part];
                return (
                    <button
                        key={part}
                        type="button"
                        aria-pressed={isShown}
                        disabled={next === null}
                        title={next === null ? blockedWheelReason(value, part) : `${isShown ? 'Masquer' : 'Afficher'} la roue ${name.toLowerCase()}`}
                        className={`btn segmented__option${isShown ? ' btn--active' : ''}`}
                        onClick={() => next && onSelect(next)}
                    >
                        {name}
                    </button>
                );
            })}
        </div>
    );
}

interface PropertyFieldProps<K extends ElementPropertyName> {
    name: K;
    /** `null` : valeurs différentes dans la sélection, aucune option active. */
    value: ElementPropertyValue<K> | null;
    onSelect: (value: ElementPropertyValue<K>) => void;
}

/** Choix parmi quelques valeurs ; chaque clic est une étape d'historique. */
function PropertyField<K extends ElementPropertyName>(props: PropertyFieldProps<K>) {
    const { name, value, onSelect } = props;
    const definition = PROPERTY_FIELDS[name] as PropertyFieldDefinition<K>;
    const { label } = definition;

    return (
        <div className="field">
            <span className="field__label">
                {label}
                {value === null && <span className="field__mixed"> · valeurs différentes</span>}
            </span>
            {'render' in definition ? (
                definition.render(props)
            ) : (
                <div className="segmented" role="radiogroup" aria-label={label}>
                    {definition.options.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={option.value === value}
                            title={option.title}
                            className={`btn segmented__option${option.value === value ? ' btn--active' : ''}`}
                            onClick={() => onSelect(option.value)}
                        >
                            {option.content}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

function blurOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') event.currentTarget.blur();
}

interface NumberFieldProps {
    label: string;
    value: number;
    onChange: (value: number) => void;
    onFocus: () => void;
    onBlur: () => void;
}

function NumberField({ label, value, onChange, onFocus, onBlur }: NumberFieldProps) {
    // Brouillon de saisie, utilisé seulement pendant le focus : hors focus, le champ suit la valeur.
    const [draft, setDraft] = useState(String(value));
    const [isFocused, setIsFocused] = useState(false);

    return (
        <label className="field">
            <span className="field__label">{label}</span>
            <input
                type="number"
                value={isFocused ? draft : String(value)}
                onChange={(event) => {
                    setDraft(event.target.value);
                    const parsed = Number(event.target.value);
                    if (event.target.value.trim() !== '' && Number.isFinite(parsed)) onChange(parsed);
                }}
                onFocus={() => {
                    setDraft(String(value));
                    setIsFocused(true);
                    onFocus();
                }}
                onBlur={() => {
                    setIsFocused(false);
                    onBlur();
                }}
                onKeyDown={blurOnEnter}
            />
        </label>
    );
}

const SHORTCUTS: [string, string][] = [
    ['Glisser', 'Déplacer (aimanté à la grille)'],
    ['Alt + glisser', 'Déplacer sans aimant'],
    ['Glisser sur le fond', 'Sélection rectangulaire'],
    ['Maj + clic', 'Ajouter / retirer de la sélection'],
    ['Ctrl + A', 'Tout sélectionner dans l’écran actif'],
    ['Double-clic', 'Modifier le texte'],
    ['Double-clic sur un nom', 'Renommer l’écran'],
    ['Ctrl + K', 'Aller à un écran'],
    ['Glisser la poignée', 'Réordonner les écrans'],
    ['Glisser la barre sous un écran', 'Allonger la page (défilement)'],
    ['Suppr', 'Supprimer'],
    ['Ctrl + C', 'Copier'],
    ['Ctrl + V', 'Coller dans l’écran actif'],
    ['Ctrl + D', 'Dupliquer'],
    ['Ctrl + Z', 'Annuler'],
    ['Ctrl + Maj + Z', 'Rétablir'],
    ['Flèches', 'Déplacer de 1 px (Maj : 8 px)'],
    ['Échap', 'Désélectionner'],
    ['Molette', 'Faire défiler'],
    ['Ctrl + molette', 'Zoomer'],
    ['Espace + glisser', 'Déplacer la vue'],
];

function ShortcutsHelp() {
    return (
        <div>
            <h2 className="panel-title">Raccourcis</h2>
            <dl className="shortcuts">
                {SHORTCUTS.map(([keys, description]) => (
                    <div key={keys} className="shortcuts__row">
                        <dt>
                            <kbd>{keys}</kbd>
                        </dt>
                        <dd>{description}</dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}
