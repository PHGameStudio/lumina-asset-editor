import React, { useEffect, useMemo, useState } from 'react';
import { Entity, InteractableNoteEntity, InteractableTerminalEntity } from '../types';
import { AlertTriangle, BookOpenText, ChevronDown, ChevronRight, FilePlus2, FileText, Folder, FolderOpen, Monitor, StickyNote, Trash2, X } from 'lucide-react';

interface NarrativePanelProps {
  onClose: () => void;
  selectedEntity: Entity | null;
  entities: Entity[];
  narrativePackages: string[];
  selectedNarrativePackageId: string;
  narrativeContent: string;
  narrativeAffect: string;
  narrativeStatus: string;
  isNarrativeLoading: boolean;
  isNarrativeCreating: boolean;
  deletingNarrativePackageId: string;
  onSelectNarrativePackage: (packageId: string) => void;
  onCreateNarrativePackage: (packageId: string) => Promise<boolean>;
  onDeleteNarrativePackage: (packageId: string) => Promise<boolean>;
  onFocusEntity: (entityId: string) => void;
}

type LinkNode = {
  entity: InteractableNoteEntity | InteractableTerminalEntity;
  id: string;
  packageId: string;
  kind: 'note' | 'terminal';
  label: string;
  interactionType: string;
  subtitle: string;
};

const NarrativePanel: React.FC<NarrativePanelProps> = ({
  onClose,
  selectedEntity,
  entities,
  narrativePackages,
  selectedNarrativePackageId,
  narrativeContent,
  narrativeAffect,
  narrativeStatus,
  isNarrativeLoading,
  isNarrativeCreating,
  deletingNarrativePackageId,
  onSelectNarrativePackage,
  onCreateNarrativePackage,
  onDeleteNarrativePackage,
  onFocusEntity,
}) => {
  const [newPackageId, setNewPackageId] = useState('');
  const [expandedPackageIds, setExpandedPackageIds] = useState<string[]>([]);

  useEffect(() => {
    if (!selectedNarrativePackageId) return;
    setExpandedPackageIds((prev) => (
      prev.includes(selectedNarrativePackageId)
        ? prev
        : [...prev, selectedNarrativePackageId]
    ));
  }, [selectedNarrativePackageId]);

  const linkedPackageId = selectedEntity?.type === 'interactable_note'
    ? (selectedEntity as InteractableNoteEntity).note_id
    : selectedEntity?.type === 'interactable_terminal'
      ? (selectedEntity as InteractableTerminalEntity).terminal_id
      : '';

  const linkNodes = useMemo<LinkNode[]>(() => (
    entities.flatMap((entity) => {
      if (entity.type === 'interactable_note') {
        const note = entity as InteractableNoteEntity;
        return [{
          entity: note,
          id: note.id,
          packageId: note.note_id,
          kind: 'note' as const,
          label: note.display_title || note.note_id || note.id,
          interactionType: note.interaction_type,
          subtitle: note.note_id,
        }];
      }

      if (entity.type === 'interactable_terminal') {
        const terminal = entity as InteractableTerminalEntity;
        return [{
          entity: terminal,
          id: terminal.id,
          packageId: terminal.terminal_id,
          kind: 'terminal' as const,
          label: terminal.terminal_id || terminal.id,
          interactionType: terminal.interaction_type,
          subtitle: terminal.content_file || 'legacy content file not set',
        }];
      }

      return [];
    })
  ), [entities]);

  const packageConnections = useMemo(() => {
    const map = new Map<string, LinkNode[]>();
    narrativePackages.forEach((pkg) => {
      map.set(pkg, []);
    });
    linkNodes.forEach((node) => {
      if (!map.has(node.packageId)) {
        map.set(node.packageId, []);
      }
      map.get(node.packageId)?.push(node);
    });
    return map;
  }, [linkNodes, narrativePackages]);

  const selectedPackageNodes = selectedNarrativePackageId
    ? packageConnections.get(selectedNarrativePackageId) || []
    : [];

  const orphanPackages = useMemo(() => (
    narrativePackages.filter((pkg) => (packageConnections.get(pkg) || []).length === 0)
  ), [narrativePackages, packageConnections]);

  const brokenNodes = useMemo(() => (
    linkNodes.filter((node) => node.packageId && !narrativePackages.includes(node.packageId))
  ), [linkNodes, narrativePackages]);

  const selectedPackageNoteCount = selectedPackageNodes.filter((node) => node.kind === 'note').length;
  const selectedPackageTerminalCount = selectedPackageNodes.filter((node) => node.kind === 'terminal').length;
  const contentLineCount = narrativeContent ? narrativeContent.split('\n').length : 0;
  const contentWordCount = narrativeContent.trim() ? narrativeContent.trim().split(/\s+/).length : 0;

  const affectSummary = useMemo(() => {
    if (!narrativeAffect.trim()) {
      return { label: 'No affect.json', isValid: true };
    }

    try {
      const parsed = JSON.parse(narrativeAffect);
      const keys = parsed && typeof parsed === 'object' ? Object.keys(parsed).length : 0;
      return { label: `affect.json with ${keys} keys`, isValid: true };
    } catch {
      return { label: 'affect.json invalid JSON', isValid: false };
    }
  }, [narrativeAffect]);

  const togglePackageExpanded = (packageId: string) => {
    setExpandedPackageIds((prev) => (
      prev.includes(packageId)
        ? prev.filter((item) => item !== packageId)
        : [...prev, packageId]
    ));
  };

  const handleCreate = () => {
    const trimmed = newPackageId.trim();
    if (!trimmed) return;
    void onCreateNarrativePackage(trimmed).then((created) => {
      if (created) {
        setNewPackageId('');
      }
    });
  };

  return (
    <div className="absolute inset-0 z-30 flex items-stretch justify-end bg-slate-950/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-[78rem] flex-col border-l border-lumina-border bg-lumina-panel shadow-2xl">
        <div className="flex items-center justify-between border-b border-lumina-border px-4 py-4">
          <div className="flex items-center gap-2">
            <BookOpenText className="text-lumina-accent" size={18} />
            <h2 className="text-sm font-bold uppercase tracking-wider text-lumina-accent">Narrative Graph</h2>
          </div>
          <div className="flex items-center gap-3">
            {isNarrativeLoading ? <span className="text-[10px] uppercase tracking-widest text-gray-500">Loading</span> : null}
            <button onClick={onClose} className="text-gray-400 transition-colors hover:text-white">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid flex-1 min-h-0 grid-cols-[24rem_1fr]">
          <aside className="flex min-h-0 flex-col border-r border-lumina-border bg-[#12161d]">
            <div className="border-b border-lumina-border px-4 py-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-gray-500">Packages</p>
            </div>

            <div className="space-y-3 border-b border-lumina-border px-3 py-3">
              <div className="space-y-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">Add Package</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPackageId}
                    onChange={(e) => setNewPackageId(e.target.value)}
                    className="flex-1 rounded border border-lumina-border bg-[#0e1218] px-2.5 py-2 text-xs text-white outline-none transition-colors focus:border-lumina-accent"
                    placeholder="hub_main_terminal"
                  />
                  <button
                    onClick={handleCreate}
                    disabled={!newPackageId.trim() || isNarrativeCreating}
                    className="inline-flex items-center gap-2 rounded border border-lumina-border bg-[#1a212b] px-3 text-xs font-bold text-gray-200 transition-colors hover:border-lumina-accent hover:text-white disabled:opacity-50"
                  >
                    <FilePlus2 size={14} />
                    {isNarrativeCreating ? 'Adding...' : 'Add'}
                  </button>
                </div>
              </div>

              {linkedPackageId?.trim() ? (
                <div className="space-y-2 rounded border border-lumina-border bg-[#0e1218] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">Selected Node Link</p>
                  <p className="text-xs text-white">{linkedPackageId}</p>
                  {narrativePackages.includes(linkedPackageId) ? (
                    <button
                      onClick={() => onSelectNarrativePackage(linkedPackageId)}
                      className="w-full rounded border border-lumina-border px-3 py-2 text-left text-[11px] text-gray-300 transition-colors hover:border-lumina-accent hover:text-white"
                    >
                      Analyze linked package
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setNewPackageId(linkedPackageId);
                        void onCreateNarrativePackage(linkedPackageId);
                      }}
                      className="w-full rounded border border-amber-500/30 px-3 py-2 text-left text-[11px] text-amber-200 transition-colors hover:border-amber-400"
                    >
                      Add missing package for this node
                    </button>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto py-2">
              {narrativePackages.length === 0 ? (
                <div className="px-4 py-6 text-xs text-gray-500">No narrative packages found.</div>
              ) : (
                narrativePackages.map((pkg) => {
                  const packageNodes = packageConnections.get(pkg) || [];
                  const isSelected = pkg === selectedNarrativePackageId;
                  const isDeleting = deletingNarrativePackageId === pkg;
                  const isExpanded = expandedPackageIds.includes(pkg);

                  return (
                    <div key={pkg} className="px-2">
                      <div className={`group flex items-center gap-1 rounded px-1 ${isSelected ? 'bg-sky-500/12 text-white' : 'text-gray-300 hover:bg-white/5'}`}>
                        <button
                          onClick={() => togglePackageExpanded(pkg)}
                          className="rounded p-1 text-gray-500 transition-colors hover:bg-white/5 hover:text-white"
                          title={isExpanded ? `Collapse ${pkg}` : `Expand ${pkg}`}
                        >
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                        <button
                          onClick={() => {
                            if (!isExpanded) {
                              togglePackageExpanded(pkg);
                            }
                            onSelectNarrativePackage(pkg);
                          }}
                          className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-xs"
                        >
                          {isExpanded ? <FolderOpen size={14} className="text-sky-300" /> : <Folder size={14} className="text-gray-400" />}
                          <span className="truncate">{pkg}</span>
                          <span className={`rounded px-1.5 py-0.5 text-[10px] ${packageNodes.length > 0 ? 'bg-white/10 text-gray-300' : 'bg-amber-500/15 text-amber-200'}`}>
                            {packageNodes.length}
                          </span>
                        </button>
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            void onDeleteNarrativePackage(pkg);
                          }}
                          disabled={isDeleting}
                          className="rounded p-1 text-gray-500 opacity-0 transition-all hover:bg-red-500/15 hover:text-red-300 group-hover:opacity-100 disabled:opacity-100"
                          title={`Delete ${pkg}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      {isExpanded ? (
                        <div className="ml-7 border-l border-white/10 pl-3 pb-2">
                          {packageNodes.length > 0 ? packageNodes.map((node) => (
                            <button
                              key={node.id}
                              onClick={() => onFocusEntity(node.id)}
                              className={`flex w-full items-center gap-2 px-2 py-1 text-left text-[11px] transition-colors ${
                                selectedEntity?.id === node.id ? 'text-sky-300' : 'text-gray-400 hover:text-white'
                              }`}
                            >
                              {node.kind === 'terminal' ? <Monitor size={12} /> : <StickyNote size={12} />}
                              <span className="truncate">{node.label}</span>
                            </button>
                          )) : (
                            <div className="px-2 py-1 text-[11px] text-gray-500">No linked nodes in current level</div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            <div className="border-t border-lumina-border px-4 py-3">
              <p className="text-[10px] leading-4 text-gray-400">
                {narrativeStatus || 'Focuses on package-to-node links in the current level.'}
              </p>
            </div>
          </aside>

          <section className="grid min-h-0 grid-rows-[auto_auto_1fr_auto] gap-4 px-5 py-4">
            <div className="grid grid-cols-4 gap-3">
              <div className="rounded border border-lumina-border bg-[#0e1218] px-3 py-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Packages</p>
                <p className="mt-2 text-lg font-bold text-white">{narrativePackages.length}</p>
              </div>
              <div className="rounded border border-lumina-border bg-[#0e1218] px-3 py-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Linked Nodes</p>
                <p className="mt-2 text-lg font-bold text-white">{linkNodes.length}</p>
              </div>
              <div className="rounded border border-lumina-border bg-[#0e1218] px-3 py-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Orphan Packages</p>
                <p className="mt-2 text-lg font-bold text-amber-200">{orphanPackages.length}</p>
              </div>
              <div className="rounded border border-lumina-border bg-[#0e1218] px-3 py-3">
                <p className="text-[10px] uppercase tracking-widest text-gray-500">Broken Links</p>
                <p className="mt-2 text-lg font-bold text-rose-300">{brokenNodes.length}</p>
              </div>
            </div>

            <div className="rounded border border-lumina-border bg-[#0e1218] px-4 py-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-gray-500">Selected Package</p>
                  <p className="mt-1 text-sm text-white">{selectedNarrativePackageId || 'No package selected'}</p>
                </div>
                {selectedNarrativePackageId ? (
                  <div className="flex items-center gap-2 text-[11px] text-gray-400">
                    <span>{selectedPackageNodes.length} links</span>
                    <span>{selectedPackageNoteCount} notes</span>
                    <span>{selectedPackageTerminalCount} terminals</span>
                  </div>
                ) : null}
              </div>
              {selectedNarrativePackageId ? (
                <div className="mt-3 grid grid-cols-3 gap-3 text-[11px] text-gray-300">
                  <div className="rounded border border-lumina-border bg-black/10 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-widest text-gray-500">content.md</p>
                    <p className="mt-1">{contentWordCount} words, {contentLineCount} lines</p>
                  </div>
                  <div className="rounded border border-lumina-border bg-black/10 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-widest text-gray-500">affect.json</p>
                    <p className={`mt-1 ${affectSummary.isValid ? 'text-gray-300' : 'text-amber-200'}`}>{affectSummary.label}</p>
                  </div>
                  <div className="rounded border border-lumina-border bg-black/10 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-widest text-gray-500">Selected Node</p>
                    <p className="mt-1">{linkedPackageId === selectedNarrativePackageId ? 'Current node points here' : 'Current node points elsewhere'}</p>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-gray-500">Select a package on the left to inspect how notes and terminals connect to it.</p>
              )}
            </div>

            <div className="grid min-h-0 grid-cols-[1.2fr_0.8fr] gap-4">
              <div className="flex min-h-0 flex-col rounded border border-lumina-border bg-[#0e1218]">
                <div className="border-b border-lumina-border px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-gray-500">Connected Nodes</p>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">
                  {selectedNarrativePackageId ? (
                    selectedPackageNodes.length > 0 ? selectedPackageNodes.map((node) => (
                      <button
                        key={node.id}
                        onClick={() => onFocusEntity(node.id)}
                        className={`mb-2 flex w-full items-start justify-between rounded border px-3 py-3 text-left transition-colors ${
                          selectedEntity?.id === node.id
                            ? 'border-sky-400/50 bg-sky-500/10'
                            : 'border-lumina-border bg-black/10 hover:border-lumina-accent'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {node.kind === 'terminal' ? <Monitor size={14} className="text-sky-300" /> : <StickyNote size={14} className="text-amber-200" />}
                            <span className="truncate text-xs font-bold text-white">{node.label}</span>
                          </div>
                          <p className="mt-1 text-[11px] text-gray-400">{node.kind} at ({node.entity.x}, {node.entity.y})</p>
                          <p className="mt-1 text-[11px] text-gray-500">{node.subtitle}</p>
                        </div>
                        <span className="ml-3 shrink-0 rounded bg-white/5 px-2 py-1 text-[10px] uppercase tracking-widest text-gray-400">
                          {node.interactionType}
                        </span>
                      </button>
                    )) : (
                      <div className="px-4 py-6 text-xs text-gray-500">This package exists, but no note or terminal in the current level points to it.</div>
                    )
                  ) : (
                    <div className="px-4 py-6 text-xs text-gray-500">Select a package to view its note and terminal links.</div>
                  )}
                </div>
              </div>

              <div className="flex min-h-0 flex-col gap-4">
                <div className="flex min-h-0 flex-col rounded border border-lumina-border bg-[#0e1218]">
                  <div className="border-b border-lumina-border px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-gray-500">Broken Links</p>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">
                    {brokenNodes.length > 0 ? brokenNodes.map((node) => (
                      <button
                        key={node.id}
                        onClick={() => onFocusEntity(node.id)}
                        className="mb-2 flex w-full items-start gap-2 rounded border border-rose-500/20 bg-rose-500/5 px-3 py-3 text-left hover:border-rose-400/40"
                      >
                        <AlertTriangle size={14} className="mt-0.5 shrink-0 text-rose-300" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-white">{node.label}</p>
                          <p className="mt-1 text-[11px] text-rose-200">Missing package: {node.packageId}</p>
                        </div>
                      </button>
                    )) : (
                      <div className="px-4 py-6 text-xs text-gray-500">All note and terminal references resolve to an existing package.</div>
                    )}
                  </div>
                </div>

                <div className="flex min-h-0 flex-col rounded border border-lumina-border bg-[#0e1218]">
                  <div className="border-b border-lumina-border px-4 py-3">
                    <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-gray-500">Orphan Packages</p>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2">
                    {orphanPackages.length > 0 ? orphanPackages.map((pkg) => (
                      <button
                        key={pkg}
                        onClick={() => onSelectNarrativePackage(pkg)}
                        className="mb-2 flex w-full items-center justify-between rounded border border-amber-500/20 bg-amber-500/5 px-3 py-3 text-left hover:border-amber-400/40"
                      >
                        <span className="truncate text-xs font-bold text-white">{pkg}</span>
                        <span className="text-[10px] uppercase tracking-widest text-amber-200">0 links</span>
                      </button>
                    )) : (
                      <div className="px-4 py-6 text-xs text-gray-500">Every package is referenced by at least one note or terminal in this level.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded border border-lumina-border bg-[#0e1218] px-4 py-3 text-[11px] text-gray-400">
              The panel is now read-only for package content. Use it to inspect which notes and terminals point to which package, spot missing links, and add empty packages when a node references one that does not exist yet.
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default NarrativePanel;
