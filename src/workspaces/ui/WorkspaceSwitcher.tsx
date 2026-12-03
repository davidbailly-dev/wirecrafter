import { Check, ChevronDown, FileDown, LayoutTemplate, Pencil, Plus, Trash } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useBoardStore } from '../../editing/application/boardStore';
import type { WorkspaceSummary } from '../application/workspaceRepository';
import type { SaveStatus } from '../application/workspaceSession';
import { useWorkspaceSession } from '../../compositionRoot';

const SAVE_STATUS_LABELS: Record<SaveStatus, string> = {
    idle: '',
    pending: 'Enregistrement…',
    saving: 'Enregistrement…',
    saved: 'Enregistré',
    error: 'Non enregistré',
};

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

function formatDate(isoDate: string): string {
    const date = new Date(isoDate);
    return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

interface WorkspaceSwitcherProps {
    /** Exporte le workspace ouvert : action fournie par l'application, les workspaces ne connaissent pas l'export. */
    onExport: () => void;
}

export function WorkspaceSwitcher({ onExport }: WorkspaceSwitcherProps) {
    const workspaceId = useBoardStore((state) => state.workspace.id);
    const workspaceName = useBoardStore((state) => state.workspace.name);
    const isReady = useWorkspaceSession((state) => state.isReady);
    const workspaces = useWorkspaceSession((state) => state.workspaces);
    const templates = useWorkspaceSession((state) => state.templates);

    const [isOpen, setIsOpen] = useState(false);
    const [isRenaming, setIsRenaming] = useState(false);
    /** Workspace en cours de renommage dans le menu. */
    const [renamingId, setRenamingId] = useState<string | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);

    // Ferme le menu sur un clic à l'extérieur ou sur Échap.
    useEffect(() => {
        if (!isOpen) return;
        const handlePointerDown = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) closeMenu();
        };
        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') closeMenu();
        };
        window.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    const session = useWorkspaceSession.getState();

    function closeMenu() {
        setIsOpen(false);
        setRenamingId(null);
    }

    const handleOpen = (id: string) => {
        setIsOpen(false);
        void session.openWorkspace(id);
    };

    const handleCreate = async (templateId?: string) => {
        setIsOpen(false);
        await session.createWorkspace(templateId);
        // Un workspace vide reçoit un nom générique : on propose de le renommer tout de suite.
        if (!templateId) setIsRenaming(true);
    };

    const handleDelete = (summary: WorkspaceSummary) => {
        const question = `Supprimer « ${summary.name} » ?\nLe fichier sera déplacé dans workspaces/.trash.`;
        if (window.confirm(question)) void session.deleteWorkspace(summary.id);
    };

    return (
        <div className="workspace-switcher" ref={rootRef}>
            {isRenaming ? (
                <WorkspaceNameInput
                    className="workspace-switcher__input"
                    name={workspaceName}
                    onCommit={(name) => useBoardStore.getState().renameWorkspace(name)}
                    onClose={() => setIsRenaming(false)}
                />
            ) : (
                <button
                    type="button"
                    className="workspace-switcher__trigger"
                    onClick={() => (isOpen ? closeMenu() : setIsOpen(true))}
                    onDoubleClick={() => {
                        setIsOpen(false);
                        setIsRenaming(true);
                    }}
                    title="Changer de workspace (double-clic pour renommer)"
                    aria-haspopup="menu"
                    aria-expanded={isOpen}
                >
                    <span className="workspace-switcher__name">{workspaceName}</span>
                    <ChevronDown size={14} />
                </button>
            )}
            <SaveIndicator />

            {isOpen && (
                <div className="workspace-menu" role="menu">
                    <div className="workspace-menu__title">Workspaces</div>
                    {!isReady && <div className="workspace-menu__empty">Enregistrement indisponible</div>}
                    {workspaces.map((summary) => {
                        const isCurrent = summary.id === workspaceId;
                        const name = isCurrent ? workspaceName : summary.name;
                        return (
                            // La ligne ouvre le workspace ; son nom permet de le renommer.
                            <div
                                key={summary.id}
                                role="menuitem"
                                tabIndex={0}
                                className={['workspace-menu__row', isCurrent && 'is-current'].filter(Boolean).join(' ')}
                                onClick={() => handleOpen(summary.id)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter' && event.target === event.currentTarget) handleOpen(summary.id);
                                }}
                                title="Ouvrir"
                            >
                                <Check className="workspace-menu__check" size={14} />
                                {renamingId === summary.id ? (
                                    <WorkspaceNameInput
                                        className="workspace-menu__input"
                                        name={name}
                                        onCommit={(newName) => void session.renameWorkspace(summary.id, newName)}
                                        onClose={() => setRenamingId(null)}
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        className="workspace-menu__name"
                                        title="Renommer"
                                        onClick={(event) => {
                                            event.stopPropagation();
                                            setRenamingId(summary.id);
                                        }}
                                    >
                                        <span className="workspace-menu__name-text">{name}</span>
                                        <Pencil className="workspace-menu__pencil" size={12} />
                                    </button>
                                )}
                                <span className="workspace-menu__date">{formatDate(summary.updatedAt)}</span>
                                <button
                                    type="button"
                                    className="workspace-menu__delete"
                                    title="Supprimer (déplacé dans workspaces/.trash)"
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        handleDelete(summary);
                                    }}
                                >
                                    <Trash size={14} />
                                </button>
                            </div>
                        );
                    })}
                    <button type="button" className="workspace-menu__action" onClick={() => handleCreate()} disabled={!isReady}>
                        <Plus size={14} />
                        Nouveau workspace
                    </button>
                    <button
                        type="button"
                        className="workspace-menu__action"
                        onClick={() => {
                            closeMenu();
                            onExport();
                        }}
                    >
                        <FileDown size={14} />
                        Exporter « {workspaceName} » pour une IA
                    </button>

                    {templates.length > 0 && (
                        <>
                            <div className="workspace-menu__title">Créer depuis un modèle</div>
                            {templates.map((template) => (
                                <button
                                    key={template.id}
                                    type="button"
                                    className="workspace-menu__action"
                                    onClick={() => handleCreate(template.id)}
                                    disabled={!isReady}
                                >
                                    <LayoutTemplate size={14} />
                                    {template.name}
                                </button>
                            ))}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

interface WorkspaceNameInputProps {
    className: string;
    name: string;
    onCommit: (name: string) => void;
    onClose: () => void;
}

/** Entrée ou perte du focus valide, Échap annule. */
function WorkspaceNameInput({ className, name, onCommit, onClose }: WorkspaceNameInputProps) {
    const isCancelled = useRef(false);

    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
            // Annule seulement le renommage, sans fermer le menu.
            event.stopPropagation();
            isCancelled.current = true;
            event.currentTarget.blur();
        }
    };

    return (
        <input
            className={className}
            autoFocus
            defaultValue={name}
            aria-label="Nom du workspace"
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => event.stopPropagation()}
            onBlur={(event) => {
                const value = event.currentTarget.value;
                if (!isCancelled.current && value.trim() && value !== name) onCommit(value);
                onClose();
            }}
            onKeyDown={handleKeyDown}
        />
    );
}

function SaveIndicator() {
    const status = useWorkspaceSession((state) => state.saveStatus);
    const errorMessage = useWorkspaceSession((state) => state.errorMessage);
    if (status === 'idle') return null;
    return (
        <span className={`save-status save-status--${status}`} title={errorMessage ?? 'Enregistré dans workspaces/'}>
            {SAVE_STATUS_LABELS[status]}
        </span>
    );
}
