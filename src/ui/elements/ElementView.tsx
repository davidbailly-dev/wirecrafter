import { ACCORDION_HEADER_HEIGHT, isAccordionOpen } from '../../domain/element/accordion';
import { isDatepickerOpen, isVerticalDivider } from '../../domain/element/elementVariants';
import { parseLabelValue } from '../../domain/element/labelValue';
import { MONTH_FULL_NAMES, MONTH_SHORT_NAMES, parseMonthYear, shiftMonth } from '../../domain/element/monthYear';
import type { CSSProperties } from 'react';
import { daysInMonth, parseDayDate } from '../../domain/element/dayDate';
import { parseWheelDate, wheelParts, type DatePart } from '../../domain/element/dateWheels';
import { resolveProperty, type ElementPropertyValue } from '../../domain/element/elementProperties';
import type { WireframeElement } from '../../domain/element/WireframeElement';
import { findIcon } from '../icons/iconLibrary';
import { COLOR_CSS } from './elementStyles';

const WHEEL_ROW_HEIGHT = 32;

function splitLines(label: string): string[] {
    return label.split('\n').filter((line) => line.trim() !== '');
}

function splitCells(line: string): string[] {
    return line.split('|').map((cell) => cell.trim());
}

function Cross() {
    return (
        <svg className="wf-cross" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <line x1="0" y1="0" x2="100" y2="100" vectorEffect="non-scaling-stroke" />
            <line x1="100" y1="0" x2="0" y2="100" vectorEffect="non-scaling-stroke" />
        </svg>
    );
}

function CalendarGlyph() {
    return (
        <svg className="wf-glyph" viewBox="0 0 16 16" aria-hidden>
            <rect x="2" y="3" width="12" height="11" rx="1.5" />
            <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
        </svg>
    );
}

function MonthYearPicker({ element }: { element: WireframeElement }) {
    const { label } = element;
    if (!isDatepickerOpen(element)) {
        return (
            <div className="wf wf-field">
                <span className="wf-field__value">{label}</span>
                <CalendarGlyph />
            </div>
        );
    }

    const { month, year } = parseMonthYear(label);
    return (
        <div className="wf wf-datepicker">
            <div className="wf-datepicker__header">
                <span className="wf-datepicker__arrow">‹</span>
                <strong>{year ?? '----'}</strong>
                <span className="wf-datepicker__arrow">›</span>
            </div>
            <div className="wf-datepicker__grid">
                {MONTH_SHORT_NAMES.map((name, index) => (
                    <span key={name} className={index === month ? 'is-selected' : undefined}>
                        {name}
                    </span>
                ))}
            </div>
        </div>
    );
}

/** Roulette de date style iOS / Android : roues indépendantes, sélection sur la bande centrale. */
function DateWheel({ element }: { element: WireframeElement }) {
    const { label, height } = element;
    const date = parseWheelDate(label);
    const parts = wheelParts(resolveProperty(element, 'wheels'));
    const dayCount = daysInMonth(date.month + 1, date.year);

    const fittingRows = Math.floor(height / WHEEL_ROW_HEIGHT);
    const rowCount = Math.max(3, fittingRows % 2 === 0 ? fittingRows - 1 : fittingRows);
    const half = (rowCount - 1) / 2;
    const offsets = Array.from({ length: rowCount }, (_, index) => index - half);

    const rowStyle = (offset: number) => {
        const distance = Math.abs(offset) / (half + 1);
        return {
            height: WHEEL_ROW_HEIGHT,
            opacity: 1 - distance * 0.8,
            transform: `scaleY(${1 - distance * 0.35})`,
        };
    };

    const valueAt: Record<DatePart, (offset: number) => string | number> = {
        day: (offset) => ((((date.day - 1 + offset) % dayCount) + dayCount) % dayCount) + 1,
        month: (offset) => MONTH_FULL_NAMES[shiftMonth(date.month, offset)],
        year: (offset) => date.year + offset,
    };

    // Les roues se resserrent vers le centre : la première est alignée à droite, la dernière à gauche.
    const alignmentAt = (index: number) => {
        if (parts.length === 1 || (index > 0 && index < parts.length - 1)) return 'center';
        return index === 0 ? 'flex-end' : 'flex-start';
    };

    return (
        <div className="wf wf-wheel">
            <div className="wf-wheel__band" style={{ height: WHEEL_ROW_HEIGHT }} />
            {parts.map((part, index) => (
                <div key={part} className={`wf-wheel__column wf-wheel__column--${part}`}>
                    {offsets.map((offset) => (
                        <span
                            key={offset}
                            className={offset === 0 ? 'is-selected' : undefined}
                            style={{ ...rowStyle(offset), justifyContent: alignmentAt(index) }}
                        >
                            {valueAt[part](offset)}
                        </span>
                    ))}
                </div>
            ))}
        </div>
    );
}

/** Une icône Lucide quand le libellé en nomme une, sinon le libellé comme glyphe (caractère, emoji). */
function IconView({ element }: { element: WireframeElement }) {
    const { label, width, height } = element;
    const size = Math.min(width, height);
    const entry = findIcon(label);
    // Les icônes Lucide (trait en currentColor) et les caractères suivent la couleur ; pas les emoji.
    const color = COLOR_CSS[resolveProperty(element, 'color')];

    if (entry) {
        const Icon = entry.component;
        return (
            <div className="wf wf-icon" style={{ color }}>
                <Icon size={size} strokeWidth={1.75} absoluteStrokeWidth />
            </div>
        );
    }
    return (
        <div className="wf wf-icon" style={{ color, fontSize: size * 0.8 }}>
            {label}
        </div>
    );
}

/** Section repliable : l'en-tête, puis la zone où sont posés les éléments de son contenu quand elle est dépliée. */
function Accordion({ element }: { element: WireframeElement }) {
    const { label, value } = parseLabelValue(element.label);
    const isOpen = isAccordionOpen(element);
    return (
        <div className={`wf wf-accordion${isOpen ? ' wf-accordion--open' : ''}`}>
            <div className="wf-accordion__header" style={{ height: ACCORDION_HEADER_HEIGHT }}>
                <span className="wf-accordion__title">{label}</span>
                {value && <span className="wf-accordion__value">{value}</span>}
                <span className="wf-chevron wf-accordion__chevron" />
            </div>
        </div>
    );
}

/** Liste à puces, ou lignes « libellé | valeur » sans puces dès qu'une ligne a une valeur. */
function ListView({ label }: { label: string }) {
    const items = splitLines(label).map(parseLabelValue);
    const hasValues = items.some((item) => item.value !== undefined);
    return (
        <ul className={`wf wf-list${hasValues ? ' wf-list--values' : ''}`}>
            {items.map((item, index) => (
                <li key={index}>
                    <span className="wf-list__label">{item.label}</span>
                    {item.value && <span className="wf-list__value">{item.value}</span>}
                </li>
            ))}
        </ul>
    );
}

/** Barre de défilement schématique : le contenu de la zone défile. */
function ScrollbarHint({ overflow }: { overflow: ElementPropertyValue<'overflow'> }) {
    if (overflow === 'none') return null;
    return <span className={`wf-scrollbar wf-scrollbar--${overflow}`} aria-hidden />;
}

/** Rendu pur d'un élément, sans aucune interaction. */
export function ElementView({ element }: { element: WireframeElement }) {
    const { type, label, height } = element;

    switch (type) {
        case 'container':
            return (
                <div className="wf wf-container">
                    <span className="wf-container__label">{label}</span>
                    <ScrollbarHint overflow={resolveProperty(element, 'overflow')} />
                </div>
            );

        case 'heading':
            return (
                <div className="wf wf-heading" style={{ fontSize: Math.min(72, Math.max(12, height * 0.6)) }}>
                    <span
                        className="wf-heading__label"
                        style={{
                            textAlign: resolveProperty(element, 'textAlign'),
                            color: COLOR_CSS[resolveProperty(element, 'color')],
                        }}
                    >
                        {label}
                    </span>
                </div>
            );

        case 'text':
            return (
                <div className="wf wf-text" style={{ textAlign: resolveProperty(element, 'textAlign') }}>
                    {label}
                </div>
            );

        case 'button':
            return (
                <div className={`wf wf-button${resolveProperty(element, 'state') === 'disabled' ? ' wf-button--disabled' : ''}`}>
                    {label}
                </div>
            );

        case 'input':
            return (
                <div className="wf wf-field">
                    <span className="wf-placeholder" style={{ textAlign: resolveProperty(element, 'textAlign') }}>
                        {label}
                    </span>
                </div>
            );

        case 'textarea':
            return (
                <div className="wf wf-textarea">
                    <span className="wf-textarea__placeholder" style={{ textAlign: resolveProperty(element, 'textAlign') }}>
                        {label}
                    </span>
                    <span className="wf-textarea__grip" aria-hidden />
                </div>
            );

        case 'select':
            return (
                <div className="wf wf-field">
                    <span className="wf-placeholder">{label}</span>
                    <span className="wf-chevron" />
                </div>
            );

        case 'date':
            return (
                <div className="wf wf-field">
                    {/* Une date valide est une valeur saisie, sinon le libellé est le placeholder. */}
                    <span className={parseDayDate(label) ? 'wf-field__value' : 'wf-placeholder'}>{label}</span>
                    <CalendarGlyph />
                </div>
            );

        case 'datepicker':
            return <MonthYearPicker element={element} />;

        case 'monthwheel':
            return <DateWheel element={element} />;

        case 'switch':
            return (
                <div
                    className={`wf wf-switch${resolveProperty(element, 'checked') === 'on' ? ' wf-switch--on' : ''}`}
                    style={{ '--switch-color': COLOR_CSS[resolveProperty(element, 'color')] } as CSSProperties}
                >
                    <span className="wf-switch__track">
                        <span className="wf-switch__knob" />
                    </span>
                </div>
            );

        case 'divider':
            return (
                <div className={['wf', 'wf-divider', isVerticalDivider(element) && 'wf-divider--vertical'].filter(Boolean).join(' ')}>
                    {label.trim() && <span className="wf-divider__label">{label}</span>}
                </div>
            );

        case 'checkbox':
            return (
                <div className="wf wf-checkbox">
                    <span className="wf-checkbox__box" />
                    <span>{label}</span>
                </div>
            );

        case 'image':
            return (
                <div className="wf wf-image">
                    <Cross />
                    {label && <span className="wf-image__label">{label}</span>}
                </div>
            );

        case 'navbar': {
            const [logo, ...links] = splitCells(label);
            return (
                <div className="wf wf-navbar">
                    {logo && <span className="wf-navbar__logo">{logo}</span>}
                    <nav className="wf-navbar__links">
                        {links.map((link, index) => (
                            <span key={index}>{link}</span>
                        ))}
                    </nav>
                </div>
            );
        }

        case 'card': {
            const [title, ...description] = label.split('\n');
            return (
                <div className="wf wf-card">
                    <div className="wf-card__media">
                        <Cross />
                    </div>
                    <div className="wf-card__body">
                        <strong className="wf-card__title">{title}</strong>
                        <p className="wf-card__text">{description.join('\n')}</p>
                    </div>
                </div>
            );
        }

        case 'accordion':
            return <Accordion element={element} />;

        case 'list':
            return <ListView label={label} />;

        case 'table': {
            const [header = [], ...rows] = splitLines(label).map(splitCells);
            return (
                <div className="wf">
                    <table className="wf-table">
                        <thead>
                            <tr>
                                {header.map((cell, index) => (
                                    <th key={index}>{cell}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row, rowIndex) => (
                                <tr key={rowIndex}>
                                    {header.map((_, cellIndex) => (
                                        <td key={cellIndex}>{row[cellIndex] ?? ''}</td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            );
        }

        case 'icon':
            return <IconView element={element} />;
    }
}
