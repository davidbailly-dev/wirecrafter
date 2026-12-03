export type ElementType =
    | 'container'
    | 'divider'
    | 'heading'
    | 'text'
    | 'button'
    | 'input'
    | 'textarea'
    | 'select'
    | 'date'
    | 'datepicker'
    | 'monthwheel'
    | 'checkbox'
    | 'switch'
    | 'image'
    | 'navbar'
    | 'card'
    | 'accordion'
    | 'list'
    | 'table'
    | 'icon';

import type { ElementProperties, ElementPropertyName } from './elementProperties';

export interface Position {
    x: number;
    y: number;
}

export interface Size {
    width: number;
    height: number;
}

export interface Bounds extends Position, Size {}

/** Les propriétés de présentation ne sont utilisées que par les types qui les déclarent dans le catalogue. */
export interface WireframeElement extends Bounds, ElementProperties {
    id: string;
    type: ElementType;
    label: string;
    /**
     * Fonction de l'élément, précisée par l'auteur (ex. : « à faire / fait » pour un switch).
     * Invisible sur la maquette, transmise dans l'export pour l'IA. Absente quand elle est vide.
     */
    purpose?: string;
    /**
     * Hauteur d'un accordéon replié quand il était déplié, pour la lui rendre à l'ouverture
     * (cf. `accordion`). Absente des autres éléments et d'un accordéon déplié.
     */
    expandedHeight?: number;
}

export type ElementPatch = Partial<
    Pick<WireframeElement, 'x' | 'y' | 'width' | 'height' | 'label' | 'purpose' | ElementPropertyName>
>;
