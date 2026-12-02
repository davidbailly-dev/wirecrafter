/**
 * Propriétés de présentation optionnelles, partagées entre les types d'éléments.
 * Chaque type déclare celles qu'il supporte dans le catalogue (`ElementDefinition.properties`).
 *
 * Ajouter une propriété : la déclarer ici, puis lui donner un champ dans l'inspecteur, un rendu
 * dans les types concernés et un libellé dans l'export. La sauvegarde, la comparaison et
 * l'historique la prennent en charge automatiquement.
 */
export const ELEMENT_PROPERTIES = {
    textAlign: { values: ['left', 'center', 'right'], defaultValue: 'left' },
    color: { values: ['black', 'darkGray', 'lightGray'], defaultValue: 'black' },
    checked: { values: ['off', 'on'], defaultValue: 'off' },
    /** Un élément désactivé est affiché grisé et n'est pas cliquable. */
    state: { values: ['enabled', 'disabled'], defaultValue: 'enabled' },
    /** Comportement quand la page défile : `fixed` pour un en-tête ou une barre d'onglets. */
    scrollBehavior: { values: ['scroll', 'fixed'], defaultValue: 'scroll' },
    /** Le contenu d'une zone défile à l'intérieur de celle-ci (liste, tableau). */
    overflow: { values: ['none', 'vertical', 'horizontal'], defaultValue: 'none' },
    /** Roues d'une roulette de date : seules les combinaisons permises existent (cf. `dateWheels`). */
    wheels: { values: ['day', 'month', 'year', 'dayMonth', 'monthYear', 'dayMonthYear'], defaultValue: 'monthYear' },
    /** État d'une section repliable : repliée, seul son en-tête est affiché (cf. `accordion`). */
    expanded: { values: ['open', 'closed'], defaultValue: 'open' },
} as const;

export type ElementPropertyName = keyof typeof ELEMENT_PROPERTIES;

export type ElementPropertyValue<K extends ElementPropertyName> = (typeof ELEMENT_PROPERTIES)[K]['values'][number];

/** Une propriété absente vaut sa valeur par défaut. */
export type ElementProperties = { [K in ElementPropertyName]?: ElementPropertyValue<K> };

export type TextAlign = ElementPropertyValue<'textAlign'>;
export type ElementColor = ElementPropertyValue<'color'>;

export const ELEMENT_PROPERTY_NAMES = Object.keys(ELEMENT_PROPERTIES) as ElementPropertyName[];

export function isPropertyValue<K extends ElementPropertyName>(name: K, value: unknown): value is ElementPropertyValue<K> {
    return (ELEMENT_PROPERTIES[name].values as readonly unknown[]).includes(value);
}

export function resolveProperty<K extends ElementPropertyName>(
    element: ElementProperties,
    name: K,
): ElementPropertyValue<K> {
    return (element[name] ?? ELEMENT_PROPERTIES[name].defaultValue) as ElementPropertyValue<K>;
}
