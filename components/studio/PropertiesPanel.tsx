'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Trash2, AlignLeft, AlignCenter, AlignRight, Bold, Italic, Upload, Type, ChevronUp, ChevronDown, ChevronsUp, ChevronsDown, Sparkles, Loader2, RotateCcw } from 'lucide-react';
// Dynamic import used inside handleRemoveBackground to avoid Turbopack bundling issues
import { StudioElement } from './Canvas';
import { effectiveChildMode, type ChildMode } from './groupLayout';

const SIZE_MODES: { value: ChildMode; label: string; help: { row: string; column: string } }[] = [
  { value: 'auto', label: 'Contenu', help: {
    row: "Prend juste la largeur de son contenu ; passe à la ligne suivante s'il ne tient pas sur la ligne.",
    column: 'Prend juste la taille de son contenu, sans hauteur minimale : les lignes se suivent sans espace vide.' } },
  { value: 'fill', label: 'Ligne entière', help: {
    row: 'Occupe toute la largeur du groupe : toujours seul sur sa ligne.',
    column: 'Occupe toute la largeur du groupe ; sa Hauteur sert de hauteur minimale.' } },
  { value: 'flex', label: 'Partager', help: {
    row: 'Prend la place restante de la ligne sans jamais passer à la ligne suivante : un texte trop long se coupe en plusieurs lignes, ou réduit sa police avec « Ajuster à la largeur ». Idéal pour la valeur après un libellé.',
    column: 'Se partage la hauteur restante du groupe avec les autres éléments « Partager ».' } },
  { value: 'fixed', label: 'Fixe', help: {
    row: 'Utilise exactement la Largeur et la Hauteur saisies.',
    column: 'Utilise exactement la Largeur et la Hauteur saisies.' } },
];
import { useToast } from '@/components/ui/Toast';

interface PropertiesPanelProps {
  // Canvas settings
  canvasWidth: number;
  canvasHeight: number;
  canvasBackground: string;
  canvasBackgroundOpacity: number; // range 0 to 1
  canvasBorderRadius: number;
  onUpdateCanvas: (width: number, height: number, background: string, opacity: number, borderRadius: number) => void;

  // Selected element settings
  selectedElement: StudioElement | null;
  onUpdateElement: (element: StudioElement) => void;
  onDeleteElement: (id: string) => void;
  suggestedFields?: string[];
  formats: any[];
  onMoveElement?: (direction: 'front' | 'back' | 'up' | 'down') => void;
  parentGroup?: StudioElement; // group containing the selected element, if any
  availableGroups?: { id: string; name: string }[];
  onUpdateGroupChildren?: (groupId: string, childFlexMode: string) => void;
  onResetGroupOffsets?: (groupId: string) => void;
}

interface DimensionInputProps {
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  elementId?: string; // used to reset state when a different element is selected
  isMm?: boolean;
}

function DimensionInput({ label, value, onChange, min, elementId, isMm = false }: DimensionInputProps) {
  const getDisplayVal = (val: number) => isMm ? (val * 0.264583).toFixed(1) : val.toString();
  const [localValue, setLocalValue] = useState<string>(getDisplayVal(value));
  const isFocused = React.useRef(false);

  // Sync from prop when a DIFFERENT element is selected (elementId changes)
  useEffect(() => {
    isFocused.current = false;
    setLocalValue(getDisplayVal(value));
  }, [elementId, value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Also resync when focus is lost so we have the latest committed value
  const handleFocus = () => {
    isFocused.current = true;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const valStr = e.target.value;
    setLocalValue(valStr);

    const parsed = parseFloat(valStr);
    if (!isNaN(parsed) && (min === undefined || parsed >= min)) {
      onChange(isMm ? Math.round(parsed / 0.264583) : Math.round(parsed));
    }
  };

  const handleBlur = () => {
    isFocused.current = false;
    const parsed = parseFloat(localValue);
    if (isNaN(parsed) || (min !== undefined && parsed < min)) {
      setLocalValue(getDisplayVal(value));
    } else {
      onChange(isMm ? Math.round(parsed / 0.264583) : Math.round(parsed));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  return (
    <div>
      <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">
        {label}
      </label>
      <input
        type="number"
        step={isMm ? "0.1" : "1"}
        value={localValue}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
      />
    </div>
  );
}

export default function PropertiesPanel({
  canvasWidth,
  canvasHeight,
  canvasBackground,
  canvasBackgroundOpacity,
  canvasBorderRadius,
  onUpdateCanvas,
  selectedElement,
  onUpdateElement,
  onDeleteElement,
  suggestedFields = [],
  formats = [],
  onMoveElement,
  parentGroup,
  availableGroups = [],
  onUpdateGroupChildren,
  onResetGroupOffsets,
}: PropertiesPanelProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoFileInputRef = useRef<HTMLInputElement>(null);
  const [recentColors, setRecentColors] = useState<string[]>([]);
  const [isRemovingBg, setIsRemovingBg] = useState(false);

  const handleRemoveBackground = async () => {
    if (!selectedElement || !selectedElement.logoUrl) return;
    setIsRemovingBg(true);
    
    try {
      const res = await fetch('/api/remove-bg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageData: selectedElement.logoUrl }),
      });

      const data = await res.json();
      
      if (!res.ok || data.error) {
        alert(data.message || data.error || "Une erreur est survenue lors du détourage de l'image.");
        return;
      }

      if (data.result) {
        onUpdateElement({ ...selectedElement, logoUrl: data.result });
      }
    } catch (err: any) {
      console.error("Erreur lors du détourage:", err);
      toast({ title: "Erreur détourage", message: "Une erreur est survenue lors du détourage de l'image.", variant: "error" });
    } finally {
      setIsRemovingBg(false);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('studio_recent_colors');
    if (saved) {
      try {
        setRecentColors(JSON.parse(saved));
      } catch (e) {
        setRecentColors(['#000000', '#ffffff', '#1e3c72', '#ff9966', '#0f9b0f', '#764ba2', '#1f2937']);
      }
    } else {
      setRecentColors(['#000000', '#ffffff', '#1e3c72', '#ff9966', '#0f9b0f', '#764ba2', '#1f2937']);
    }
  }, []);

  useEffect(() => {
    if (!selectedElement) return;
    
    let colorToSave: string | undefined;
    if (selectedElement.type === 'text' && selectedElement.color) {
      colorToSave = selectedElement.color;
    } else if ((selectedElement.type === 'image' || selectedElement.type === 'logo' || selectedElement.type === 'qr') && selectedElement.borderColor) {
      colorToSave = selectedElement.borderColor;
    }

    if (colorToSave) {
      const color = colorToSave.toLowerCase();
      const timer = setTimeout(() => {
        setRecentColors((prev) => {
          const filtered = prev.filter((c) => c.toLowerCase() !== color);
          const updated = [colorToSave!, ...filtered].slice(0, 10);
          localStorage.setItem('studio_recent_colors', JSON.stringify(updated));
          return updated;
        });
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [selectedElement?.id, selectedElement?.color, selectedElement?.borderColor]);

  // Preset background images
  const presets = [
    { name: 'Aucun (Blanc)', url: '' },
    { name: 'Gradient Bleu', url: 'linear-gradient(135deg, #1e3c72 0%, #2a5298 100%)' },
    { name: 'Sunset Orange', url: 'linear-gradient(135deg, #ff9966 0%, #ff5e62 100%)' },
    { name: 'Émeraude', url: 'linear-gradient(135deg, #0f9b0f 0%, #000000 100%)' },
    { name: 'Royal Purple', url: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' },
    { name: 'Sleek Dark', url: 'linear-gradient(135deg, #1f2937 0%, #111827 100%)' },
  ];

  // Handle local background image upload (converts file to Base64)
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (reader.result) {
          onUpdateCanvas(canvasWidth, canvasHeight, reader.result as string, canvasBackgroundOpacity, canvasBorderRadius);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="w-full bg-white dark:bg-slate-900/90 p-6 rounded-2xl border border-neutral-200 dark:border-slate-800/80 shadow-sm flex flex-col gap-6 max-h-[85vh] overflow-y-auto">
      {selectedElement ? (
        // ELEMENT PROPERTIES
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3 border-b border-neutral-100 dark:border-neutral-800 pb-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wide">
                  Propriétés de l&apos;élément
                </h3>
                <p className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">
                  Type : {selectedElement.type === 'text' ? 'Texte' : selectedElement.type === 'image' ? 'Photo' : selectedElement.type === 'logo' ? 'Logo / Image' : selectedElement.type === 'group' ? 'Groupe Flexible' : 'QR Code'}
                </p>
              </div>
              <button
                onClick={() => onDeleteElement(selectedElement.id)}
                className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl transition-all duration-200 ml-2 shrink-0"
                title="Supprimer l'élément"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {availableGroups && availableGroups.length > 0 && selectedElement.type !== 'group' && (
              <div className="flex items-center justify-between bg-neutral-50 dark:bg-neutral-900/50 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 mt-1">
                <span className="text-[11px] font-semibold text-neutral-500 uppercase tracking-wide">Dossier / Groupe</span>
                <select
                  value={selectedElement.parentId || ''}
                  onChange={(e) => onUpdateElement({ ...selectedElement, parentId: e.target.value || undefined })}
                  className="p-1.5 text-xs bg-white border border-neutral-200 dark:bg-neutral-800 dark:border-neutral-700 rounded-lg text-neutral-700 dark:text-neutral-300 outline-none w-32 cursor-pointer shadow-sm"
                >
                  <option value="">(Hors groupe)</option>
                  {availableGroups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Sizing & Position (x, y, w, h) */}
          <div className="grid grid-cols-2 gap-3">
            <DimensionInput
              label="Largeur (mm)"
              value={selectedElement.width}
              min={1}
              isMm={true}
              elementId={selectedElement.id}
              onChange={(val) => onUpdateElement({ ...selectedElement, width: val })}
            />
            <DimensionInput
              label="Hauteur (mm)"
              value={selectedElement.height}
              min={1}
              isMm={true}
              elementId={selectedElement.id}
              onChange={(val) => onUpdateElement({ ...selectedElement, height: val })}
            />
            {!selectedElement.parentId && (
              <>
                <DimensionInput
                  label="Position X (mm)"
                  value={selectedElement.x}
                  isMm={true}
                  elementId={selectedElement.id}
                  onChange={(val) => onUpdateElement({ ...selectedElement, x: val })}
                />
                <DimensionInput
                  label="Position Y (mm)"
                  value={selectedElement.y}
                  isMm={true}
                  elementId={selectedElement.id}
                  onChange={(val) => onUpdateElement({ ...selectedElement, y: val })}
                />
              </>
            )}
            {selectedElement.parentId && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5" title="Décalage horizontal (X) dans le groupe">
                    Décalage X (px)
                  </label>
                  <input
                    type="number"
                    value={(selectedElement as any).offsetX ?? 0}
                    onChange={(e) => onUpdateElement({ ...selectedElement, offsetX: parseInt(e.target.value) || 0 })}
                    className="w-full h-8 px-2.5 text-xs border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5" title="Décalage vertical (Y) dans le groupe">
                    Décalage Y (px)
                  </label>
                  <input
                    type="number"
                    value={(selectedElement as any).offsetY ?? 0}
                    onChange={(e) => onUpdateElement({ ...selectedElement, offsetY: parseInt(e.target.value) || 0 })}
                    className="w-full h-8 px-2.5 text-xs border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="col-span-2 mt-1">
                  <label className="block text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide mb-1" title="Ajoute un espacement sous cet élément et pousse automatiquement tous les éléments suivants vers le bas !">
                    Marge sous cet élément (px)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="200"
                    value={(selectedElement as any).marginBottom ?? 0}
                    onChange={(e) => onUpdateElement({ ...selectedElement, marginBottom: parseInt(e.target.value) || 0 })}
                    className="w-full h-8 px-2.5 text-xs font-bold border border-indigo-200 dark:border-indigo-800/60 bg-indigo-50/50 dark:bg-indigo-950/30 rounded-xl outline-none focus:ring-1 focus:ring-indigo-500"
                    placeholder="Ex: 8"
                  />
                  <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1">Pousse automatiquement les champs suivants vers le bas sans décalages manuels.</p>
                </div>
              </>
            )}
          </div>

          {selectedElement.parentId && parentGroup && (
            <div>
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                Taille dans le groupe
              </label>
              <div className="flex rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm">
                {SIZE_MODES.map((mode) => (
                  <button
                    key={mode.value}
                    onClick={() => onUpdateElement({ ...selectedElement, childFlexMode: mode.value })}
                    className={`flex-1 py-1.5 text-[11px] font-semibold flex justify-center items-center border-r last:border-r-0 border-neutral-200 dark:border-neutral-800 ${
                      effectiveChildMode(parentGroup, selectedElement) === mode.value
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                        : 'bg-white text-neutral-600 hover:bg-neutral-50 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1.5 leading-tight">
                {SIZE_MODES.find(m => m.value === effectiveChildMode(parentGroup, selectedElement))?.help[parentGroup.flexDirection === 'row' ? 'row' : 'column']}
              </p>

              {parentGroup.flexDirection === 'row' && (
              <div className="flex items-center justify-between bg-neutral-50 dark:bg-neutral-900/50 p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 mt-2">
                <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide cursor-pointer flex-1" htmlFor="force-break-toggle">
                  Saut de ligne après
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    id="force-break-toggle"
                    className="sr-only peer"
                    checked={!!selectedElement.forceBreakAfter}
                    onChange={(e) => onUpdateElement({ ...selectedElement, forceBreakAfter: e.target.checked })}
                  />
                  <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-none rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-neutral-600 peer-checked:bg-indigo-500"></div>
                </label>
              </div>
              )}
            </div>
          )}

          {/* Opacity Slider for Elements */}
          <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4">
            <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">
              Opacité ({Math.round((selectedElement.opacity !== undefined ? selectedElement.opacity : 1) * 100)}%)
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={selectedElement.opacity !== undefined ? selectedElement.opacity : 1}
              onChange={(e) => onUpdateElement({ ...selectedElement, opacity: parseFloat(e.target.value) })}
              className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Border Radius for Element */}
          <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4">
            <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
              Arrondi des angles ({selectedElement.borderRadius || 0}px)
            </label>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={selectedElement.borderRadius || 0}
              onChange={(e) => onUpdateElement({ ...selectedElement, borderRadius: parseInt(e.target.value) || 0 })}
              className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>

          {/* Rotation (Pivotement) */}
          <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4">
            <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
              Rotation ({selectedElement.rotation || 0}°)
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="range"
                min="0"
                max="360"
                step="1"
                value={selectedElement.rotation || 0}
                onChange={(e) => onUpdateElement({ ...selectedElement, rotation: parseInt(e.target.value) || 0 })}
                className="flex-1 h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
              <input
                type="number"
                min="0"
                max="360"
                value={selectedElement.rotation || 0}
                onChange={(e) => {
                  let val = parseInt(e.target.value) || 0;
                  if (val < 0) val = 0;
                  if (val > 360) val = 360;
                  onUpdateElement({ ...selectedElement, rotation: val });
                }}
                className="w-16 px-2 py-1 text-center border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500/20 outline-none transition [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
            </div>
          </div>

          {/* Layer Ordering (Calques) */}
          {onMoveElement && (
            <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                {selectedElement.parentId ? 'Ordre dans le groupe' : 'Ordre du calque'}
              </label>
              <div className="flex border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50 dark:bg-neutral-900 p-0.5 shadow-sm">
                <button
                  type="button"
                  onClick={() => onMoveElement('front')}
                  className="flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                  title={selectedElement.parentId ? 'Mettre en premier dans le groupe' : 'Placer tout devant (Premier plan)'}
                >
                  <ChevronsUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveElement('up')}
                  className="flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                  title={selectedElement.parentId ? "Remonter d'une place dans le groupe" : "Avancer d'un niveau"}
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveElement('down')}
                  className="flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                  title={selectedElement.parentId ? "Descendre d'une place dans le groupe" : "Reculer d'un niveau"}
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveElement('back')}
                  className="flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                  title={selectedElement.parentId ? 'Mettre en dernier dans le groupe' : 'Placer tout derrière (Arrière-plan)'}
                >
                  <ChevronsDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Options de Fusion (Blend Mode) */}
          <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4">
            <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
              Mode de fusion
            </label>
            <div className="relative">
              <select
                value={selectedElement.blendMode || 'normal'}
                onChange={(e) => onUpdateElement({ ...selectedElement, blendMode: e.target.value })}
                className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer transition appearance-none pr-8"
                style={{
                  backgroundImage: `url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3E%3C/svg%3E")`,
                  backgroundPosition: 'right 0.5rem center',
                  backgroundSize: '1.25em 1.25em',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                <option value="normal">Normal (Défaut)</option>
                <option value="multiply">Produit (Multiply)</option>
                <option value="screen">Superposition (Screen)</option>
                <option value="overlay">Incrustation (Overlay)</option>
                <option value="darken">Obscurcir (Darken)</option>
                <option value="lighten">Éclaircir (Lighten)</option>
                <option value="color-dodge">Densité couleur - (Color Dodge)</option>
                <option value="color-burn">Densité couleur + (Color Burn)</option>
                <option value="hard-light">Lumière crue (Hard Light)</option>
                <option value="soft-light">Lumière tamisée (Soft Light)</option>
                <option value="difference">Différence (Difference)</option>
                <option value="exclusion">Exclusion</option>
                <option value="hue">Teinte (Hue)</option>
                <option value="saturation">Saturation</option>
                <option value="color">Couleur (Color)</option>
                <option value="luminosity">Luminosité (Luminosity)</option>
              </select>
            </div>
          </div>

          {/* Ajustements d'image (Luminosité & Contraste) */}
          {(selectedElement.type === 'image' || selectedElement.type === 'logo' || selectedElement.type === 'qr') && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                  Luminosité ({selectedElement.brightness ?? 100}%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="200"
                    step="5"
                    value={selectedElement.brightness ?? 100}
                    onChange={(e) => onUpdateElement({ ...selectedElement, brightness: parseInt(e.target.value) })}
                    className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, brightness: 100 })}
                    className="text-[10px] text-neutral-400 hover:text-indigo-500 font-medium px-1"
                    title="Réinitialiser"
                  >
                    Reset
                  </button>
                </div>
              </div>
              
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                  Contraste ({selectedElement.contrast ?? 100}%)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="300"
                    step="5"
                    value={selectedElement.contrast ?? 100}
                    onChange={(e) => onUpdateElement({ ...selectedElement, contrast: parseInt(e.target.value) })}
                    className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, contrast: 100 })}
                    className="text-[10px] text-neutral-400 hover:text-indigo-500 font-medium px-1"
                    title="Réinitialiser"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* AI Background Removal */}
          {selectedElement.type === 'logo' && (
            <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4 mt-4">
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                Détourage par IA (Hors-ligne)
              </label>
              <button
                onClick={handleRemoveBackground}
                disabled={isRemovingBg || !selectedElement.logoUrl}
                className="w-full py-2.5 px-3 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 hover:from-indigo-500/20 hover:to-purple-500/20 border border-indigo-500/20 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                {isRemovingBg ? (
                  <>
                    <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                    <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">Analyse IA en cours...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">Effacer l'arrière-plan</span>
                  </>
                )}
              </button>
              <p className="text-[10px] text-neutral-400 mt-2 leading-relaxed">
                Utilise l'intelligence artificielle locale pour isoler le sujet de l'image. Fonctionne même sans connexion internet.
              </p>
            </div>
          )}

          {(selectedElement.type === 'image' || selectedElement.type === 'logo') && (
            <div className="border-t border-neutral-100 dark:border-neutral-800 pt-4 mt-4">
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                Détourage automatique des photos
              </label>
              <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-900/20 p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900/40">
                <label className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-300 cursor-pointer flex-1" htmlFor="auto-bg-toggle">
                  Détourer les photos des employés à l'impression
                </label>
                <label className="relative inline-flex items-center cursor-pointer ml-3 shrink-0">
                  <input 
                    type="checkbox" 
                    id="auto-bg-toggle"
                    className="sr-only peer"
                    checked={!!selectedElement.autoRemoveBackground}
                    onChange={(e) => onUpdateElement({ ...selectedElement, autoRemoveBackground: e.target.checked })}
                  />
                  <div className={`w-9 h-5 peer-focus:outline-none rounded-full peer transition-colors duration-200 ease-in-out ${
                    selectedElement.autoRemoveBackground 
                      ? 'bg-indigo-500' 
                      : 'bg-neutral-300 dark:bg-neutral-600'
                  } peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:shadow-sm after:transition-all`}></div>
                </label>
              </div>
              <p className="text-[10px] text-indigo-400/80 dark:text-indigo-400/60 mt-2 leading-relaxed">
                Si activé, l'IA détourera automatiquement la photo de chaque employé avant la génération du PDF. Attention : cela ralentit légèrement la génération (environ 0.5s par employé).
              </p>
            </div>
          )}

          {/* Border Width & Color for Image/Logo/QR */}
          {(selectedElement.type === 'image' || selectedElement.type === 'logo' || selectedElement.type === 'qr') && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                  Épaisseur de la bordure ({selectedElement.borderWidth || 0}px)
                </label>
                <input
                  type="range"
                  min="0"
                  max="15"
                  step="1"
                  value={selectedElement.borderWidth || 0}
                  onChange={(e) => onUpdateElement({ ...selectedElement, borderWidth: parseInt(e.target.value) || 0, borderColor: selectedElement.borderColor || '#000000' })}
                  className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                />
              </div>

              {selectedElement.borderWidth !== undefined && selectedElement.borderWidth > 0 && (
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                    Couleur de la bordure
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={selectedElement.borderColor || '#000000'}
                      onChange={(e) => onUpdateElement({ ...selectedElement, borderColor: e.target.value })}
                      className="w-10 h-10 border border-neutral-200 dark:border-neutral-800 bg-transparent rounded-lg cursor-pointer p-0.5"
                    />
                    <input
                      type="text"
                      value={selectedElement.borderColor || '#000000'}
                      onChange={(e) => onUpdateElement({ ...selectedElement, borderColor: e.target.value })}
                      className="flex-1 px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm uppercase font-mono font-semibold"
                    />
                  </div>
                  
                  {recentColors.length > 0 && (
                    <div className="mt-2.5">
                      <span className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                        Couleurs récentes
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {recentColors.map((color, idx) => (
                          <button
                            key={`border-${color}-${idx}`}
                            type="button"
                            onClick={() => onUpdateElement({ ...selectedElement, borderColor: color })}
                            className="w-6 h-6 rounded-full border border-neutral-200 dark:border-neutral-700 cursor-pointer transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                            style={{ backgroundColor: color }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Intaglio security effect for Employee Photo (image) */}
          {selectedElement.type === 'image' && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="block text-xs font-bold text-neutral-800 dark:text-white">
                    Effet Intaglio (Taille-douce)
                  </span>
                  <span className="block text-[10px] text-neutral-400 dark:text-neutral-500">
                    Simuler une gravure de billet de banque
                  </span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedElement.intaglio || false}
                    onChange={(e) =>
                      onUpdateElement({
                        ...selectedElement,
                        intaglio: e.target.checked,
                        intaglioSpacing: selectedElement.intaglioSpacing || 10,
                        intaglioLineWidth: selectedElement.intaglioLineWidth || 0.85,
                        intaglioWaveAmp: selectedElement.intaglioWaveAmp || 7,
                      })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-neutral-200 dark:bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                </label>
              </div>

              {selectedElement.intaglio && (
                <div className="flex flex-col gap-3.5 bg-neutral-50 dark:bg-neutral-900/50 p-3 rounded-2xl border border-neutral-200/50 dark:border-neutral-800/50">
                  {/* Spacing */}
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide">
                        Espacement des traits ({selectedElement.intaglioSpacing || 10})
                      </label>
                    </div>
                    <input
                      type="range"
                      min="4"
                      max="25"
                      step="1"
                      value={selectedElement.intaglioSpacing || 10}
                      onChange={(e) =>
                        onUpdateElement({
                          ...selectedElement,
                          intaglioSpacing: parseInt(e.target.value) || 10,
                        })
                      }
                      className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>

                  {/* Line Width */}
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide">
                        Épaisseur de l&apos;encre ({selectedElement.intaglioLineWidth || 0.85})
                      </label>
                    </div>
                    <input
                      type="range"
                      min="0.3"
                      max="2.0"
                      step="0.05"
                      value={selectedElement.intaglioLineWidth || 0.85}
                      onChange={(e) =>
                        onUpdateElement({
                          ...selectedElement,
                          intaglioLineWidth: parseFloat(e.target.value) || 0.85,
                        })
                      }
                      className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>

                  {/* Wave Amplitude */}
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide">
                        Amplitude de l&apos;ondulation ({selectedElement.intaglioWaveAmp || 7})
                      </label>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="15"
                      step="0.5"
                      value={selectedElement.intaglioWaveAmp || 7}
                      onChange={(e) =>
                        onUpdateElement({
                          ...selectedElement,
                          intaglioWaveAmp: parseFloat(e.target.value) || 7,
                        })
                      }
                      className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Logo Image Uploader */}
          {selectedElement.type === 'logo' && (
            <div className="flex flex-col gap-3 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                  Source de l&apos;Image / Logo
                </label>
                <input
                  key="logo-url-input"
                  type="text"
                  value={selectedElement.logoUrl || ''}
                  onChange={(e) => onUpdateElement({ ...selectedElement, logoUrl: e.target.value })}
                  placeholder="URL de l'image (ex: https://...)"
                  className="w-full px-3 py-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-xs font-mono"
                />
              </div>
              {selectedElement.logoUrl && (
                <div className="flex items-center gap-3 p-2 bg-neutral-50 dark:bg-neutral-900 rounded-xl border border-neutral-200 dark:border-neutral-800">
                  <img src={selectedElement.logoUrl} className="w-10 h-10 object-contain rounded bg-white border border-neutral-200 dark:border-neutral-700" alt="Preview" />
                  <span className="text-xs text-neutral-500 dark:text-neutral-400 truncate flex-1 font-mono">
                    {selectedElement.logoUrl.startsWith('data:') ? 'Image locale (Base64)' : selectedElement.logoUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUpdateElement({ ...selectedElement, logoUrl: '' })}
                    className="text-xs text-rose-500 hover:text-rose-600 font-bold px-2 py-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/20 transition"
                  >
                    Effacer
                  </button>
                </div>
              )}
              <div>
                <input
                  key="logo-file-input"
                  ref={logoFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        if (reader.result) {
                          onUpdateElement({ ...selectedElement, logoUrl: reader.result as string });
                        }
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoFileInputRef.current?.click()}
                  className="flex items-center justify-center gap-2 w-full py-2.5 px-3 border border-indigo-100 dark:border-indigo-900 bg-indigo-50/50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 rounded-xl text-xs font-bold transition"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Uploader un logo/image</span>
                </button>
              </div>
            </div>
          ) }

          {/* Group-specific properties */}
          {selectedElement.type === 'group' && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5" title="Espacement horizontal entre les éléments">
                    Espace Horiz.
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={selectedElement.gap ?? 4}
                    onChange={(e) => onUpdateElement({ ...selectedElement, gap: parseInt(e.target.value) })}
                    className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="text-right text-xs text-neutral-500 mt-1">{selectedElement.gap ?? 4}px</div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5" title="Espacement vertical entre les lignes">
                    Espace Vert.
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={selectedElement.rowGap !== undefined ? selectedElement.rowGap : (selectedElement.gap ?? 4)}
                    onChange={(e) => onUpdateElement({ ...selectedElement, rowGap: parseInt(e.target.value) })}
                    className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                  />
                  <div className="text-right text-xs text-neutral-500 mt-1">{selectedElement.rowGap !== undefined ? selectedElement.rowGap : (selectedElement.gap ?? 4)}px</div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">Marge interne (Padding)</label>
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={selectedElement.padding ?? 4}
                  onChange={(e) => onUpdateElement({ ...selectedElement, padding: parseInt(e.target.value) })}
                  className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                />
                <div className="text-right text-xs text-neutral-500 mt-1">{selectedElement.padding ?? 4}px</div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">Direction du groupe</label>
                <div className="flex rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm">
                  {[
                    { value: 'column', label: 'Vertical (Lignes)' },
                    { value: 'row', label: 'Horizontal (Colonnes)' }
                  ].map((dir) => (
                    <button
                      key={dir.value}
                      onClick={() => onUpdateElement({ ...selectedElement, flexDirection: dir.value as any })}
                      className={`flex-1 py-1.5 text-[11px] font-semibold flex justify-center items-center ${
                        (selectedElement.flexDirection || 'column') === dir.value
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                          : 'bg-white text-neutral-600 hover:bg-neutral-50 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700'
                      }`}
                    >
                      {dir.label}
                    </button>
                  ))}
                </div>
              </div>
              {selectedElement.flexDirection === 'row' && (
              <div className="flex items-center justify-between bg-neutral-50 dark:bg-neutral-900/50 p-3 rounded-xl border border-neutral-200 dark:border-neutral-800">
                <label className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 uppercase tracking-wide cursor-pointer flex-1" htmlFor="wrap-toggle">
                  Retour à la ligne (Wrap)
                  <p className="text-[9px] text-neutral-400 normal-case mt-0.5 font-normal">Permet aux éléments de passer à la ligne suivante.</p>
                </label>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer"
                    checked={selectedElement.flexWrap === 'wrap'}
                    onChange={(e) => onUpdateElement({ ...selectedElement, flexWrap: e.target.checked ? 'wrap' : 'nowrap' })}
                  />
                  <div className="w-9 h-5 bg-neutral-200 peer-focus:outline-none rounded-full peer dark:bg-neutral-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-neutral-600 peer-checked:bg-indigo-500"></div>
                </label>
              </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Alignement Horiz.</label>
                  <div className="flex rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm">
                    {['left', 'center', 'right'].map((align) => (
                      <button
                        key={align}
                        onClick={() => onUpdateElement({ ...selectedElement, alignment: align as any })}
                        className={`flex-1 py-1.5 flex justify-center items-center ${
                          (selectedElement.alignment || 'left') === align
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                            : 'bg-white text-neutral-600 hover:bg-neutral-50 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700'
                        }`}
                        title={align === 'left' ? 'Aligner à gauche' : align === 'center' ? 'Centrer' : 'Aligner à droite'}
                      >
                        {align === 'left' ? <AlignLeft className="w-3.5 h-3.5" /> : align === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignRight className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Alignement Vert.</label>
                  <div className="flex rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm">
                    {['top', 'middle', 'bottom'].map((valign) => (
                      <button
                        key={valign}
                        onClick={() => onUpdateElement({ ...selectedElement, verticalAlignment: valign as any })}
                        className={`flex-1 py-1.5 flex justify-center items-center ${
                          (selectedElement.verticalAlignment || 'top') === valign
                            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
                            : 'bg-white text-neutral-600 hover:bg-neutral-50 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700'
                        }`}
                        title={valign === 'top' ? 'Aligner en haut' : valign === 'middle' ? 'Centrer verticalement' : 'Aligner en bas'}
                      >
                        {valign === 'top' ? <span className="text-[10px] font-bold tracking-tight">Haut</span> : valign === 'middle' ? <span className="text-[10px] font-bold tracking-tight">Milieu</span> : <span className="text-[10px] font-bold tracking-tight">Bas</span>}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">Couleur de fond</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={selectedElement.color || '#ffffff'}
                    onChange={(e) => onUpdateElement({ ...selectedElement, color: e.target.value })}
                    className="w-8 h-8 rounded cursor-pointer border-0 p-0"
                  />
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, color: undefined })}
                    className="text-xs text-rose-500 hover:underline"
                  >
                    Rendre transparent
                  </button>
                </div>
              </div>
            </div>
          )}

          {selectedElement.type === 'group' && onUpdateGroupChildren && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5" title="Applique un mode de taille à tous les éléments de ce groupe">
                  Taille par défaut des enfants
                </label>
                <div className="flex rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 shadow-sm">
                  {SIZE_MODES.map((mode) => (
                    <button
                      key={mode.value}
                      onClick={() => onUpdateGroupChildren(selectedElement.id, mode.value)}
                      className="flex-1 py-1.5 text-[11px] font-semibold flex justify-center items-center border-r last:border-r-0 border-neutral-200 dark:border-neutral-800 bg-white text-neutral-600 hover:bg-neutral-50 dark:bg-neutral-800 dark:text-neutral-400 dark:hover:bg-neutral-700"
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-neutral-400 dark:text-neutral-500 mt-1.5 leading-tight">
                  Applique ce mode à tous les éléments du groupe. « Contenu » colle les textes les uns aux autres sans espace vide.
                </p>

                {onResetGroupOffsets && (
                  <button
                    type="button"
                    onClick={() => onResetGroupOffsets(selectedElement.id)}
                    className="w-full mt-3 py-2 px-3 text-xs font-bold rounded-xl bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/50 transition flex items-center justify-center gap-2 shadow-sm"
                    title="Remet le décalage (X=0, Y=0) à zéro pour tous les éléments de ce groupe"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Réaligner le groupe (Effacer les décalages X/Y)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Text-specific properties */}
          {selectedElement.type === 'text' && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">
              {/* Field binding vs static text */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">Source de donnée</label>
                <div className="flex gap-2 mb-2">
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, field: undefined, content: 'Texte' })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-all ${
                      !selectedElement.field
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/30 dark:border-indigo-900 dark:text-indigo-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Statique
                  </button>
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, field: suggestedFields[0], content: undefined })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-all ${
                      selectedElement.field
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/30 dark:border-indigo-900 dark:text-indigo-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Dynamique
                  </button>
                </div>

                {selectedElement.field ? (
                  <select
                    value={selectedElement.field || ''}
                    onChange={(e) => onUpdateElement({ ...selectedElement, field: e.target.value })}
                    className="w-full px-3 py-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                  >
                    {suggestedFields.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <input
                      type="text"
                      value={selectedElement.content || ''}
                      onChange={(e) => onUpdateElement({ ...selectedElement, content: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                      placeholder="Saisir le texte"
                    />
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500 leading-normal px-1">
                      Astuce : Insérez des champs dynamiques en écrivant :{" "}
                      <span className="font-bold text-neutral-600 dark:text-neutral-400">
                        {suggestedFields.map(f => `{${f}}`).join(", ")}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Font properties */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Taille</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      value={selectedElement.fontSize || 14}
                      onChange={(e) => onUpdateElement({ ...selectedElement, fontSize: Math.max(6, parseInt(e.target.value) || 12) })}
                      className="w-full px-2.5 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                    />
                    <select
                      value={selectedElement.fontSizeUnit || 'px'}
                      onChange={(e) => onUpdateElement({ ...selectedElement, fontSizeUnit: e.target.value as 'px' | 'pt' })}
                      className="px-2 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold min-w-[55px] cursor-pointer"
                    >
                      <option value="px">px</option>
                      <option value="pt">pt</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-1.5 mt-1.5 text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 cursor-pointer" title="Le texte reste sur une ligne : la police est réduite automatiquement s'il dépasse la largeur du champ (la taille ci-dessus devient la taille maximale).">
                    <input
                      type="checkbox"
                      checked={!!selectedElement.autoFitText}
                      onChange={(e) => onUpdateElement({ ...selectedElement, autoFitText: e.target.checked })}
                      className="accent-indigo-500"
                    />
                    Ajuster à la largeur
                  </label>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Police</label>
                  <select
                    value={selectedElement.fontFamily || 'sans-serif'}
                    onChange={(e) => onUpdateElement({ ...selectedElement, fontFamily: e.target.value })}
                    className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                  >
                    <optgroup label="Bases">
                      <option value="sans-serif">Sans-Serif par défaut</option>
                      <option value="serif">Serif par défaut</option>
                      <option value="monospace">Monospace</option>
                    </optgroup>
                    <optgroup label="Sans-Serif populaires">
                      <option value="Arial, sans-serif">Arial</option>
                      <option value="Helvetica, sans-serif">Helvetica</option>
                      <option value="Verdana, sans-serif">Verdana</option>
                      <option value='"Trebuchet MS", sans-serif'>Trebuchet MS</option>
                      <option value="Tahoma, sans-serif">Tahoma</option>
                    </optgroup>
                    <optgroup label="Serif populaires">
                      <option value='"Times New Roman", serif'>Times New Roman</option>
                      <option value="Georgia, serif">Georgia</option>
                      <option value="Garamond, serif">Garamond</option>
                      <option value='"Palatino Linotype", Palatino, serif'>Palatino</option>
                      <option value='"Bookman Old Style", Bookman, serif'>Bookman</option>
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* Color & Styling */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Couleur du texte</label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    value={selectedElement.color || '#000000'}
                    onChange={(e) => onUpdateElement({ ...selectedElement, color: e.target.value })}
                    className="w-10 h-10 border border-neutral-200 dark:border-neutral-800 bg-transparent rounded-lg cursor-pointer p-0.5"
                  />
                  <input
                    type="text"
                    value={selectedElement.color || '#000000'}
                    onChange={(e) => onUpdateElement({ ...selectedElement, color: e.target.value })}
                    className="flex-1 px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm uppercase font-mono font-semibold"
                  />
                </div>
                
                {recentColors.length > 0 && (
                  <div className="mt-2.5">
                    <span className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                      Couleurs récentes
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {recentColors.map((color, idx) => (
                        <button
                          key={`${color}-${idx}`}
                          type="button"
                          onClick={() => onUpdateElement({ ...selectedElement, color })}
                          className="w-6 h-6 rounded-full border border-neutral-200 dark:border-neutral-700 cursor-pointer transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                          style={{ backgroundColor: color }}
                          title={color}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Formatting & Alignment */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Alignement Horiz.</label>
                  <div className="flex border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50 dark:bg-neutral-900">
                    <button
                      onClick={() => onUpdateElement({ ...selectedElement, alignment: 'left' })}
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.alignment === 'left' || !selectedElement.alignment ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                    >
                      <AlignLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onUpdateElement({ ...selectedElement, alignment: 'center' })}
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.alignment === 'center' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                    >
                      <AlignCenter className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onUpdateElement({ ...selectedElement, alignment: 'right' })}
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.alignment === 'right' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                    >
                      <AlignRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Alignement Vert.</label>
                  <div className="flex border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50 dark:bg-neutral-900">
                    <button
                      onClick={() => onUpdateElement({ ...selectedElement, verticalAlignment: 'top' })}
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.verticalAlignment === 'top' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                    >
                      <AlignLeft className="w-4 h-4 rotate-90" />
                    </button>
                    <button
                      onClick={() => onUpdateElement({ ...selectedElement, verticalAlignment: 'middle' })}
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.verticalAlignment === 'middle' || !selectedElement.verticalAlignment ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                    >
                      <AlignCenter className="w-4 h-4 rotate-90" />
                    </button>
                    <button
                      onClick={() => onUpdateElement({ ...selectedElement, verticalAlignment: 'bottom' })}
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.verticalAlignment === 'bottom' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                    >
                      <AlignRight className="w-4 h-4 rotate-90" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Style</label>
                  <div className="flex border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50 dark:bg-neutral-900">
                    <button
                      onClick={() =>
                        onUpdateElement({
                          ...selectedElement,
                          fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                        })
                      }
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.fontWeight === 'bold' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                      title="Gras"
                    >
                      <Bold className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() =>
                        onUpdateElement({
                          ...selectedElement,
                          fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                        })
                      }
                      className={`flex-1 py-2 flex justify-center hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                        selectedElement.fontStyle === 'italic' ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400' : 'text-neutral-500'
                      }`}
                      title="Italique"
                    >
                      <Italic className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Casse</label>
                  <select
                    value={selectedElement.textTransform || 'none'}
                    onChange={(e) => onUpdateElement({ ...selectedElement, textTransform: e.target.value as any })}
                    className="w-full px-2.5 py-1.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-xs font-semibold outline-none"
                    style={{ height: '38px' }}
                  >
                    <option value="none">Normal</option>
                    <option value="uppercase">MAJUSCULES</option>
                    <option value="lowercase">minuscules</option>
                    <option value="capitalize">Chaque Mot</option>
                    <option value="first-letter">1ère lettre</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Interligne</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="ex: 1.5"
                    value={selectedElement.lineHeight !== undefined ? selectedElement.lineHeight : ''}
                    onChange={(e) => onUpdateElement({ ...selectedElement, lineHeight: e.target.value ? parseFloat(e.target.value) : undefined })}
                    className="w-full px-2.5 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                  />
                </div>
                
                <div>
                  <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Espace (px)</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="0.5"
                      placeholder="ex: 1"
                      value={selectedElement.letterSpacing !== undefined ? selectedElement.letterSpacing : ''}
                      onChange={(e) => onUpdateElement({ ...selectedElement, letterSpacing: e.target.value ? parseFloat(e.target.value) : undefined })}
                      className="w-full px-2.5 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* QR Code specific properties */}
          {selectedElement.type === 'qr' && (
            <div className="flex flex-col gap-4 border-t border-neutral-100 dark:border-neutral-800 pt-4">

              {/* Source toggle: Standard vs External */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">Source du QR Code</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, qrSource: 'standard' })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-all ${
                      !selectedElement.qrSource || selectedElement.qrSource === 'standard'
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/30 dark:border-indigo-900 dark:text-indigo-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, qrSource: 'external', field: undefined, content: undefined })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-all ${
                      selectedElement.qrSource === 'external'
                        ? 'bg-violet-50 border-violet-200 text-violet-700 dark:bg-violet-950/30 dark:border-violet-900 dark:text-violet-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Externe
                  </button>
                </div>
                {selectedElement.qrSource === 'external' && (
                  <p className="mt-2 text-[10px] text-violet-500 dark:text-violet-400 leading-normal px-1">
                    L'image QR importée depuis la page <strong>Gestion des QR Codes</strong> sera utilisée lors de l'impression — associée à l'employé via le champ de correspondance.
                  </p>
                )}
              </div>

              {/* Content section — hidden when external */}
              {(!selectedElement.qrSource || selectedElement.qrSource === 'standard') && (
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">Contenu du QR Code</label>
                <div className="flex gap-2 mb-2">
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, field: suggestedFields[0], content: undefined })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-all ${
                      selectedElement.field
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/30 dark:border-indigo-900 dark:text-indigo-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Champ Unique
                  </button>
                  <button
                    onClick={() => onUpdateElement({ ...selectedElement, field: undefined, content: '{Nom} - {Prenom}' })}
                    className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold border transition-all ${
                      !selectedElement.field
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-950/30 dark:border-indigo-900 dark:text-indigo-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-500 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    Format Multiple
                  </button>
                </div>

                {selectedElement.field ? (
                  <select
                    value={selectedElement.field || ''}
                    onChange={(e) => onUpdateElement({ ...selectedElement, field: e.target.value })}
                    className="w-full px-3 py-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold"
                  >
                    {suggestedFields.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    <textarea
                      value={selectedElement.content || ''}
                      onChange={(e) => onUpdateElement({ ...selectedElement, content: e.target.value })}
                      className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-semibold min-h-[80px]"
                      placeholder="Saisir le format (ex: Nom: {Nom}&#10;Prenom: {Prenom})"
                    />
                    <div className="text-[10px] text-neutral-400 dark:text-neutral-500 leading-normal px-1">
                      Astuce : Insérez des champs dynamiques en écrivant :{" "}
                      <span className="font-bold text-neutral-600 dark:text-neutral-400">
                        {suggestedFields.map(f => `{${f}}`).join(", ")}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              )}
            </div>
          )}
        </div>
      ) : (
        // CANVAS/TEMPLATE PROPERTIES
        <div className="flex flex-col gap-5">
          <div className="border-b border-neutral-100 dark:border-neutral-800 pb-4">
            <h3 className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 uppercase tracking-wide">
              Propriétés de la Carte
            </h3>
            <p className="text-xs text-neutral-400 dark:text-neutral-500">Ajustez les dimensions globales et le fond.</p>
          </div>

          {/* Width & Height */}
          <div className="grid grid-cols-2 gap-3">
            <DimensionInput
              label="Largeur (mm)"
              value={canvasWidth}
              min={10}
              isMm={true}
              onChange={(val) => onUpdateCanvas(val, canvasHeight, canvasBackground, canvasBackgroundOpacity, canvasBorderRadius)}
            />
            <DimensionInput
              label="Hauteur (mm)"
              value={canvasHeight}
              min={10}
              isMm={true}
              onChange={(val) => onUpdateCanvas(canvasWidth, val, canvasBackground, canvasBackgroundOpacity, canvasBorderRadius)}
            />
          </div>
          {/* Preset format selector */}
          <div>
            <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
              Format Prédéfini
            </label>
            <select
              value={(() => {
                const matched = formats.find(f => {
                  const wPx = Math.round(f.width / 0.264583);
                  const hPx = Math.round(f.height / 0.264583);
                  return (canvasWidth === wPx && canvasHeight === hPx) || (canvasWidth === hPx && canvasHeight === wPx);
                });
                return matched ? matched.id : 'custom';
              })()}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'custom') return;
                const matched = formats.find(f => f.id === val);
                if (matched) {
                  const wPx = Math.round(matched.width / 0.264583);
                  const hPx = Math.round(matched.height / 0.264583);
                  
                  if (canvasWidth >= canvasHeight) {
                    const targetW = Math.max(wPx, hPx);
                    const targetH = Math.min(wPx, hPx);
                    onUpdateCanvas(targetW, targetH, canvasBackground, canvasBackgroundOpacity, canvasBorderRadius);
                  } else {
                    const targetW = Math.min(wPx, hPx);
                    const targetH = Math.max(wPx, hPx);
                    onUpdateCanvas(targetW, targetH, canvasBackground, canvasBackgroundOpacity, canvasBorderRadius);
                  }
                }
              }}
              className="w-full px-3 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
            >
              <option value="custom">Format Personnalisé</option>
              {formats.map((fmt) => (
                <option key={fmt.id} value={fmt.id}>
                  {fmt.name} ({fmt.width} x {fmt.height} {fmt.unit})
                </option>
              ))}
            </select>
          </div>

          {/* Orientation Selector */}
          <div className="grid grid-cols-2 gap-2 mt-1">
            <button
              type="button"
              onClick={() => {
                if (canvasWidth < canvasHeight) {
                  onUpdateCanvas(canvasHeight, canvasWidth, canvasBackground, canvasBackgroundOpacity, canvasBorderRadius);
                }
              }}
              className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                canvasWidth >= canvasHeight
                  ? 'border-indigo-500 bg-indigo-50/50 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-400'
                  : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Paysage
            </button>
            <button
              type="button"
              onClick={() => {
                if (canvasWidth > canvasHeight) {
                  onUpdateCanvas(canvasHeight, canvasWidth, canvasBackground, canvasBackgroundOpacity, canvasBorderRadius);
                }
              }}
              className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                canvasWidth < canvasHeight
                  ? 'border-indigo-500 bg-indigo-50/50 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-400'
                  : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Portrait
            </button>
          </div>

          {/* Background URL input & File Upload */}
          <div className="flex flex-col gap-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <div>
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">
                Image de fond (URL)
              </label>
              <input
                key="canvas-bg-url"
                type="text"
                value={(canvasBackground || '').startsWith('data:') ? 'Image Locale (Base64)' : (canvasBackground || '')}
                onChange={(e) => onUpdateCanvas(canvasWidth, canvasHeight, e.target.value, canvasBackgroundOpacity, canvasBorderRadius)}
                placeholder="Insérer l'URL de l'image"
                className="w-full px-3 py-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-xs font-mono"
              />
            </div>

            {/* Local Image Uploader */}
            <div>
              <input
                key="canvas-bg-file"
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 w-full py-2.5 px-3 border border-indigo-100 dark:border-indigo-900 bg-indigo-50/50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 rounded-xl text-xs font-bold transition"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Uploader une création locale</span>
              </button>
            </div>

            {/* Background Opacity */}
            <div className="mt-1">
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                Opacité du fond ({Math.round(canvasBackgroundOpacity * 100)}%)
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={canvasBackgroundOpacity}
                onChange={(e) => onUpdateCanvas(canvasWidth, canvasHeight, canvasBackground, parseFloat(e.target.value), canvasBorderRadius)}
                className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Card Border Radius */}
            <div className="mt-1">
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1.5">
                Arrondi de la carte ({canvasBorderRadius}px)
              </label>
              <input
                type="range"
                min="0"
                max="30"
                step="1"
                value={canvasBorderRadius}
                onChange={(e) => onUpdateCanvas(canvasWidth, canvasHeight, canvasBackground, canvasBackgroundOpacity, parseInt(e.target.value) || 0)}
                className="w-full h-1.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg appearance-none cursor-pointer accent-indigo-500"
              />
            </div>

            {/* Themes Presets */}
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <label className="block text-[11px] font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-2">Thèmes de Couleur & Gradients</label>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((preset) => (
                  <button
                    key={preset.name}
                    onClick={() => onUpdateCanvas(canvasWidth, canvasHeight, preset.url, canvasBackgroundOpacity, canvasBorderRadius)}
                    className={`p-2.5 rounded-xl text-[10px] border font-bold text-left truncate transition ${
                      canvasBackground === preset.url
                        ? 'border-indigo-500 bg-indigo-50/50 text-indigo-600 dark:bg-indigo-950/20 dark:text-indigo-400'
                        : 'border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4 p-4 rounded-xl bg-indigo-50/30 dark:bg-indigo-950/10 border border-indigo-100/50 dark:border-indigo-950/50 text-[11px] text-neutral-500 dark:text-neutral-400">
            <span className="font-bold text-indigo-700 dark:text-indigo-400 block mb-1">Raccourcis Clavier :</span>
            <ul className="list-disc pl-4 space-y-1 mt-1 font-medium">
              <li>Déplacer : <span className="font-bold text-neutral-700 dark:text-neutral-200">Flèches</span> (+ Shift pour +10px)</li>
              <li>Supprimer : <span className="font-bold text-neutral-700 dark:text-neutral-200">Delete / Backspace</span></li>
              <li>Copier / Coller : <span className="font-bold text-neutral-700 dark:text-neutral-200">Ctrl + C / V</span></li>
              <li>Annuler / Rétablir : <span className="font-bold text-neutral-700 dark:text-neutral-200">Ctrl + Z / Y</span></li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
