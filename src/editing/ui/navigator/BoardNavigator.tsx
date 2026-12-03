import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useBoardStore } from '../../application/boardStore';
import { FRAME_PRESETS } from '../../domain/board/Frame';
import { searchBoards } from '../../domain/board/Workspace';
import { isEditableTarget, isModalOpen } from '../../../shared/ui/dom';
import { focusBoard } from '../canvas/viewportActions';

const LIST_ID = 'board-navigator-list';
const optionId = (boardId: string) => `board-navigator-option-${boardId}`;

/** Navigation rapide : liste des écrans filtrée par leur nom ; en choisir un le rend actif et le cadre. Ctrl+K l'ouvre. */
export function BoardNavigator() {
    const workspace = useBoardStore((state) => state.workspace);
    const boards = workspace.boards;
    const activeBoardId = useBoardStore((state) => state.activeBoardId);

    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState('');
    /** Position, dans les résultats, de l'écran mis en évidence (choisi par Entrée). */
    const [highlight, setHighlight] = useState(0);
    const rootRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const results = searchBoards(workspace, query);
    const highlighted = results[Math.min(highlight, results.length - 1)];

    const open = () => {
        setQuery('');
        setHighlight(Math.max(0, boards.findIndex((board) => board.id === activeBoardId)));
        setIsOpen(true);
    };

    // Ctrl+K (Cmd+K sur macOS) ouvre la liste, ou y ramène le focus si elle est déjà ouverte.
    // Pendant une saisie ou derrière une fenêtre modale, il est ignoré : il volerait le focus.
    useEffect(() => {
        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
            const isOwnInput = event.target === inputRef.current;
            if (!isOwnInput && (isEditableTarget(event.target) || isModalOpen())) return;
            event.preventDefault();
            if (isOpen) inputRef.current?.focus();
            else open();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    });

    // Ferme la liste sur un clic à l'extérieur.
    useEffect(() => {
        if (!isOpen) return;
        const handlePointerDown = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
        };
        window.addEventListener('pointerdown', handlePointerDown);
        return () => window.removeEventListener('pointerdown', handlePointerDown);
    }, [isOpen]);

    // Garde l'écran mis en évidence visible quand on parcourt la liste au clavier.
    useEffect(() => {
        if (!highlighted) return;
        document.getElementById(optionId(highlighted.id))?.scrollIntoView({ block: 'nearest' });
    }, [highlighted]);

    const goTo = (boardId: string) => {
        setIsOpen(false);
        useBoardStore.getState().setActiveBoard(boardId);
        focusBoard(boardId);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        const moves: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
        if (event.key in moves && results.length > 0) {
            event.preventDefault();
            const current = Math.min(highlight, results.length - 1);
            setHighlight((current + moves[event.key] + results.length) % results.length);
        } else if (event.key === 'Enter' && highlighted) {
            event.preventDefault();
            goTo(highlighted.id);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            setIsOpen(false);
        }
    };

    return (
        <div className="board-navigator" ref={rootRef}>
            <button
                type="button"
                className="btn board-navigator__trigger"
                onClick={() => (isOpen ? setIsOpen(false) : open())}
                title="Aller à un écran (Ctrl+K)"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
            >
                Écrans
                <span className="board-navigator__count">{boards.length}</span>
                <ChevronDown size={14} />
            </button>

            {isOpen && (
                <div className="board-navigator__menu">
                    <label className="board-navigator__search">
                        <Search size={14} />
                        <input
                            ref={inputRef}
                            autoFocus
                            className="board-navigator__input"
                            placeholder="Rechercher un écran…"
                            value={query}
                            onChange={(event) => {
                                setQuery(event.target.value);
                                setHighlight(0);
                            }}
                            onKeyDown={handleKeyDown}
                            role="combobox"
                            aria-label="Rechercher un écran par son nom"
                            aria-expanded="true"
                            aria-controls={LIST_ID}
                            aria-activedescendant={highlighted ? optionId(highlighted.id) : undefined}
                        />
                    </label>
                    {results.length === 0 ? (
                        <div className="board-navigator__empty">Aucun écran ne correspond.</div>
                    ) : (
                        <ul id={LIST_ID} className="board-navigator__list" role="listbox" aria-label="Écrans">
                            {results.map((board) => (
                                <li
                                    key={board.id}
                                    id={optionId(board.id)}
                                    role="option"
                                    aria-selected={board === highlighted}
                                    className={[
                                        'board-navigator__option',
                                        board === highlighted && 'is-highlighted',
                                        board.id === activeBoardId && 'is-active',
                                    ]
                                        .filter(Boolean)
                                        .join(' ')}
                                    // Garde le focus dans le champ : le clic choisit l'écran sans fermer par la perte de focus.
                                    onPointerDown={(event) => event.preventDefault()}
                                    onPointerMove={() => setHighlight(results.indexOf(board))}
                                    onClick={() => goTo(board.id)}
                                >
                                    <Check className="board-navigator__check" size={14} />
                                    <span className="board-navigator__index">{boards.indexOf(board) + 1}</span>
                                    <span className="board-navigator__name">{board.name}</span>
                                    <span className="board-navigator__format">{FRAME_PRESETS[board.frameId].name}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}
