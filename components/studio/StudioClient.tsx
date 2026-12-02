'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Company } from '@prisma/client';
import { Save, Plus, ArrowLeft, Loader2, CheckCircle, AlertCircle, RefreshCw, ZoomIn, Copy } from 'lucide-react';
import Link from 'next/link';
import Canvas, { StudioElement } from './Canvas';
import { moveInGroup } from './groupLayout';
import Toolbar from './Toolbar';
import PropertiesPanel from './PropertiesPanel';
import { withDescendants } from './selectionActions';
import { getTemplate, saveTemplate, createCompany, getCompanyFields } from '@/app/actions/templates';
import { getCardCategories, getCardFormats, getCardPhysicalTypes, getCardDocumentTypes } from '@/app/actions/cards';
import { safeSetItem, safeGetItem, cleanTemplateForCache } from '@/lib/storage';

const getDefaultElements = (width: number, height: number, type?: string): StudioElement[] => {
  const isPortrait = height > width;
  const time = Date.now();

  if (type === 'RECU') {
    return [
      {
        id: `logo_${time}_1`,
        type: 'logo',
        logoUrl: '/logo-imprimerie.png',
        x: Math.round((width - 60) / 2),
        y: 15,
        width: 60,
        height: 60,
        opacity: 1,
      },
      {
        id: `text_${time}_title`,
        type: 'text',
        content: 'Imprimerie Nationale',
        x: 20,
        y: 80,
        width: width - 40,
        height: 25,
        fontSize: 14,
        fontWeight: 'bold',
        alignment: 'center',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_subtitle`,
        type: 'text',
        content: 'Enrôlement Biométrique',
        x: 20,
        y: 105,
        width: width - 40,
        height: 20,
        fontSize: 10,
        alignment: 'center',
        color: '#4b5563',
        opacity: 1,
      },
      {
        id: `text_${time}_recu_num`,
        type: 'text',
        field: 'Reçu N°',
        x: 25,
        y: 122,
        width: 150,
        height: 15,
        fontSize: 9,
        color: '#6b7280',
        alignment: 'left',
        opacity: 1,
      },
      {
        id: `text_${time}_date_enr`,
        type: 'text',
        field: 'Date d\'enrôlement',
        x: 180,
        y: 122,
        width: 173,
        height: 15,
        fontSize: 9,
        color: '#6b7280',
        alignment: 'right',
        opacity: 1,
      },
      {
        id: `image_${time}_photo`,
        type: 'image',
        x: 25,
        y: 140,
        width: 90,
        height: 110,
        opacity: 1,
      },
      {
        id: `text_${time}_ent`,
        type: 'text',
        field: 'Entreprise',
        x: 130,
        y: 140,
        width: 220,
        height: 20,
        fontSize: 11,
        fontWeight: 'bold',
        alignment: 'left',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_nom`,
        type: 'text',
        field: 'Nom',
        x: 130,
        y: 165,
        width: 220,
        height: 20,
        fontSize: 11,
        fontWeight: 'bold',
        alignment: 'left',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_prenom`,
        type: 'text',
        field: 'Prenom',
        x: 130,
        y: 190,
        width: 220,
        height: 20,
        fontSize: 11,
        fontWeight: 'bold',
        alignment: 'left',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_role`,
        type: 'text',
        field: 'Role',
        x: 130,
        y: 215,
        width: 220,
        height: 20,
        fontSize: 11,
        alignment: 'left',
        color: '#4b5563',
        opacity: 1,
      },
      {
        id: `text_${time}_mat`,
        type: 'text',
        field: 'Matricule',
        x: 130,
        y: 240,
        width: 220,
        height: 20,
        fontSize: 11,
        alignment: 'left',
        color: '#4b5563',
        opacity: 1,
      },
      {
        id: `qr_${time}_qr`,
        type: 'qr',
        field: 'Matricule',
        x: Math.round((width - 90) / 2),
        y: 280,
        width: 90,
        height: 90,
        opacity: 1,
      },
      {
        id: `text_${time}_ctrl`,
        type: 'text',
        content: 'Code de contrôle enrôlement',
        x: 20,
        y: 380,
        width: width - 40,
        height: 15,
        fontSize: 8,
        alignment: 'center',
        color: '#6b7280',
        opacity: 1,
      },
      {
        id: `text_${time}_op`,
        type: 'text',
        content: "Signature de l'Opérateur",
        x: 25,
        y: 415,
        width: 140,
        height: 15,
        fontSize: 9,
        fontWeight: 'bold',
        alignment: 'center',
        color: '#6b7280',
        opacity: 1,
      },
      {
        id: `text_${time}_emp`,
        type: 'text',
        content: "Signature de l'Employé",
        x: 210,
        y: 415,
        width: 140,
        height: 15,
        fontSize: 9,
        fontWeight: 'bold',
        alignment: 'center',
        color: '#6b7280',
        opacity: 1,
      },
      {
        id: `text_${time}_line1`,
        type: 'text',
        content: '---------------------------------',
        x: 25,
        y: 470,
        width: 140,
        height: 15,
        fontSize: 9,
        alignment: 'center',
        color: '#9ca3af',
        opacity: 1,
      },
      {
        id: `text_${time}_line2`,
        type: 'text',
        content: '---------------------------------',
        x: 210,
        y: 470,
        width: 140,
        height: 15,
        fontSize: 9,
        alignment: 'center',
        color: '#9ca3af',
        opacity: 1,
      },
      {
        id: `text_${time}_footer`,
        type: 'text',
        content: "Ce document atteste de la conformité de l'enrôlement.",
        x: 20,
        y: 500,
        width: width - 40,
        height: 15,
        fontSize: 8,
        alignment: 'center',
        color: '#9ca3af',
        opacity: 1,
      },
    ];
  }

  if (isPortrait) {
    const imgW = Math.round(width * 0.4);
    const imgH = Math.round(imgW * 1.25);
    const imgX = Math.round((width - imgW) / 2);
    const imgY = Math.round(height * 0.1);

    const qrW = Math.round(Math.min(width * 0.25, height * 0.15));
    const qrX = Math.round((width - qrW) / 2);
    const qrY = height - qrW - Math.round(height * 0.08);

    return [
      {
        id: `image_${time}_1`,
        type: 'image',
        x: imgX,
        y: imgY,
        width: imgW,
        height: imgH,
        opacity: 1,
      },
      {
        id: `text_${time}_2`,
        type: 'text',
        field: 'Prenom',
        x: 10,
        y: imgY + imgH + Math.round(height * 0.05),
        width: width - 20,
        height: Math.round(height * 0.08),
        fontSize: Math.round(width * 0.045),
        fontWeight: 'bold',
        alignment: 'center',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_3`,
        type: 'text',
        field: 'Nom',
        x: 10,
        y: imgY + imgH + Math.round(height * 0.05) + Math.round(height * 0.09),
        width: width - 20,
        height: Math.round(height * 0.08),
        fontSize: Math.round(width * 0.045),
        fontWeight: 'bold',
        alignment: 'center',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_4`,
        type: 'text',
        field: 'Role',
        x: 10,
        y: imgY + imgH + Math.round(height * 0.05) + Math.round(height * 0.18),
        width: width - 20,
        height: Math.round(height * 0.06),
        fontSize: Math.round(width * 0.035),
        alignment: 'center',
        color: '#4b5563',
        opacity: 1,
      },
      {
        id: `qr_${time}_5`,
        type: 'qr',
        field: 'Matricule',
        x: qrX,
        y: qrY,
        width: qrW,
        height: qrW,
        opacity: 1,
      },
    ];
  } else {
    // Landscape
    const imgW = Math.round(width * 0.25);
    const imgH = Math.round(imgW * 1.25);
    const imgX = Math.round(width * 0.06);
    const imgY = Math.round((height - imgH) / 2);

    const qrW = Math.round(height * 0.22);
    const qrX = width - qrW - Math.round(width * 0.06);
    const qrY = height - qrW - Math.round(height * 0.08);

    return [
      {
        id: `image_${time}_1`,
        type: 'image',
        x: imgX,
        y: imgY,
        width: imgW,
        height: imgH,
        opacity: 1,
      },
      {
        id: `text_${time}_2`,
        type: 'text',
        field: 'Prenom',
        x: imgX + imgW + Math.round(width * 0.06),
        y: Math.round(height * 0.18),
        width: width - (imgX + imgW + Math.round(width * 0.06)) - 20,
        height: Math.round(height * 0.14),
        fontSize: Math.round(height * 0.075),
        fontWeight: 'bold',
        alignment: 'left',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_3`,
        type: 'text',
        field: 'Nom',
        x: imgX + imgW + Math.round(width * 0.06),
        y: Math.round(height * 0.18) + Math.round(height * 0.15),
        width: width - (imgX + imgW + Math.round(width * 0.06)) - 20,
        height: Math.round(height * 0.14),
        fontSize: Math.round(height * 0.075),
        fontWeight: 'bold',
        alignment: 'left',
        color: '#111827',
        opacity: 1,
      },
      {
        id: `text_${time}_4`,
        type: 'text',
        field: 'Role',
        x: imgX + imgW + Math.round(width * 0.06),
        y: Math.round(height * 0.18) + Math.round(height * 0.3),
        width: width - (imgX + imgW + Math.round(width * 0.06)) - 20,
        height: Math.round(height * 0.1),
        fontSize: Math.round(height * 0.055),
        alignment: 'left',
        color: '#4b5563',
        opacity: 1,
      },
      {
        id: `qr_${time}_5`,
        type: 'qr',
        field: 'Matricule',
        x: qrX,
        y: qrY,
        width: qrW,
        height: qrW,
        opacity: 1,
      },
    ];
  }
};

interface StudioClientProps {
  initialCompanies: Company[];
  initialCategories: any[];
  initialFormats: any[];
  initialPhysicalTypes: any[];
  initialDocumentTypes: any[];
  dbError?: boolean;
}

export default function StudioClient({ 
  initialCompanies, 
  initialCategories, 
  initialFormats,
  initialPhysicalTypes,
  initialDocumentTypes,
  dbError = false 
}: StudioClientProps) {
  const [companies, setCompanies] = useState<Company[]>(initialCompanies);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');
  const [cardType, setCardType] = useState<string>('BADGE');
  const [categories, setCategories] = useState<any[]>(initialCategories);
  const [formats, setFormats] = useState<any[]>(initialFormats);
  const [physicalTypes, setPhysicalTypes] = useState<any[]>(initialPhysicalTypes);
  const [documentTypes, setDocumentTypes] = useState<any[]>(initialDocumentTypes || [
    { id: 'SYSTEM_BADGE', name: 'Badge', slug: 'BADGE', isSystem: true },
    { id: 'SYSTEM_CARTE_PRO', name: 'Carte Professionnelle', slug: 'CARTE_PRO', isSystem: true },
    { id: 'SYSTEM_RECU', name: "Reçu d'enrôlement", slug: 'RECU', isSystem: true }
  ]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedPhysicalTypeId, setSelectedPhysicalTypeId] = useState<string>('');

  // System-level dynamic variables always available
  const SYSTEM_FIELDS = ["N° d'enrolement", "N° Carte", "Date d'émission", "Date d'expiration", "Entreprise", "Validité"];

  const [dynamicFields, setDynamicFields] = useState<string[]>(['Nom', 'Prenom', 'Role', ...SYSTEM_FIELDS]);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(dbError);
  const [mounted, setMounted] = useState<boolean>(false);

  // Load categories, formats, and physical types dynamically when selectedCompanyId changes
  useEffect(() => {
    const loadCompanyConfigData = async () => {
      try {
        const [cList, fList, tList, dList] = await Promise.all([
          getCardCategories(selectedCompanyId || null),
          getCardFormats(selectedCompanyId || null),
          getCardPhysicalTypes(selectedCompanyId || null),
          getCardDocumentTypes(selectedCompanyId || null),
        ]);
        setCategories(cList);
        setFormats(fList);
        setPhysicalTypes(tList);
        setDocumentTypes(dList);
      } catch (err) {
        console.warn("Failed to load company config data in studio:", err);
      }
    };
    
    if (mounted && !isOfflineMode) {
      loadCompanyConfigData();
    }
  }, [selectedCompanyId, mounted, isOfflineMode]);

  // Sync and cache companies list
  useEffect(() => {
    if (!dbError) {
      setCompanies(initialCompanies || []);
      if (initialCompanies && initialCompanies.length > 0) {
        safeSetItem("inci-cache:companies", JSON.stringify(initialCompanies));
      }
      setIsOfflineMode(false);
    } else {
      try {
        const cached = safeGetItem("inci-cache:companies");
        if (cached) {
          setCompanies(JSON.parse(cached));
        }
      } catch (e) {
        console.warn("Failed to read companies cache:", e);
      }
      setIsOfflineMode(true);
    }
  }, [initialCompanies, dbError]);

  // Canvas State
  const [canvasWidth, setCanvasWidth] = useState<number>(324);
  const [canvasHeight, setCanvasHeight] = useState<number>(204);
  const [canvasBackground, setCanvasBackground] = useState<string>('');
  const [canvasBackgroundOpacity, setCanvasBackgroundOpacity] = useState<number>(1);
  const [canvasBorderRadius, setCanvasBorderRadius] = useState<number>(8);
  const [elements, setElements] = useState<StudioElement[]>([]);
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);

  // Recto / Verso States
  const [currentSide, setCurrentSide] = useState<'recto' | 'verso'>('recto');
  const [rectoElements, setRectoElements] = useState<StudioElement[]>([]);
  const [versoElements, setVersoElements] = useState<StudioElement[]>([]);
  const [rectoBackground, setRectoBackground] = useState<string>('');
  const [versoBackground, setVersoBackground] = useState<string>('');
  const [rectoBackgroundOpacity, setRectoBackgroundOpacity] = useState<number>(1);
  const [versoBackgroundOpacity, setVersoBackgroundOpacity] = useState<number>(1);

  // Zoom State
  const [zoom, setZoom] = useState<number>(1); // Default 150% for larger workspace

  // Clipboard & History State
  const [copiedElements, setCopiedElements] = useState<StudioElement[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  // UI States
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showCreateCompanyModal, setShowCreateCompanyModal] = useState<boolean>(false);
  const [newCompanyName, setNewCompanyName] = useState<string>('');
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  
  // Transfer state
  const [showTransferModal, setShowTransferModal] = useState<boolean>(false);
  const [transferTargetCompany, setTransferTargetCompany] = useState<string>('');
  const [transferTargetType, setTransferTargetType] = useState<string>('');
  const [transferTargetCategory, setTransferTargetCategory] = useState<string>('');
  const [targetCompanyCategories, setTargetCompanyCategories] = useState<any[]>([]);
  const [isTransferring, setIsTransferring] = useState<boolean>(false);

  useEffect(() => {
    if (!showTransferModal || !transferTargetCompany) return;
    
    const loadTargetCategories = async () => {
      try {
        const targetCats = await getCardCategories(transferTargetCompany);
        setTargetCompanyCategories(targetCats);

        // Auto-match current selected category by slug if possible
        if (selectedCategoryId) {
          const currentCat = categories.find((c) => c.id === selectedCategoryId);
          if (currentCat) {
            const matchingCat = targetCats.find((tc) => tc.slug === currentCat.slug || tc.name.toLowerCase() === currentCat.name.toLowerCase());
            if (matchingCat) {
              setTransferTargetCategory(matchingCat.id);
            }
          }
        }
      } catch (err) {
        console.warn("Failed to load target company categories:", err);
      }
    };

    loadTargetCategories();
  }, [transferTargetCompany, showTransferModal]);
  useEffect(() => {
    setMounted(true);
  }, []);

  // Auto-clear notification
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Undo / Redo Stack Management
  const pushHistoryState = (
    activeElements: StudioElement[],
    newBgOpacity = canvasBackgroundOpacity,
    newWidth = canvasWidth,
    newHeight = canvasHeight,
    newBg = canvasBackground,
    newRadius = canvasBorderRadius,
    side = currentSide
  ) => {
    const newRecto = side === 'recto' ? activeElements : rectoElements;
    const newVerso = side === 'verso' ? activeElements : versoElements;

    const newState = {
      recto: {
        elements: JSON.parse(JSON.stringify(newRecto)),
        backgroundUrl: side === 'recto' ? newBg : rectoBackground,
        backgroundOpacity: side === 'recto' ? newBgOpacity : rectoBackgroundOpacity,
      },
      verso: {
        elements: JSON.parse(JSON.stringify(newVerso)),
        backgroundUrl: side === 'verso' ? newBg : versoBackground,
        backgroundOpacity: side === 'verso' ? newBgOpacity : versoBackgroundOpacity,
      },
      canvasWidth: newWidth,
      canvasHeight: newHeight,
      canvasBorderRadius: newRadius,
      currentSide: side,
    };

    setHistory((prev) => {
      const truncated = prev.slice(0, historyIndex + 1);
      return [...truncated, newState];
    });
    setHistoryIndex((prev) => prev + 1);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      const prevState = history[historyIndex - 1];
      
      setRectoElements(prevState.recto?.elements || []);
      setRectoBackground(prevState.recto?.backgroundUrl || '');
      setRectoBackgroundOpacity(prevState.recto?.backgroundOpacity !== undefined ? prevState.recto.backgroundOpacity : 1);
      
      setVersoElements(prevState.verso?.elements || []);
      setVersoBackground(prevState.verso?.backgroundUrl || '');
      setVersoBackgroundOpacity(prevState.verso?.backgroundOpacity !== undefined ? prevState.verso.backgroundOpacity : 1);
      
      setCanvasWidth(prevState.canvasWidth);
      setCanvasHeight(prevState.canvasHeight);
      setCanvasBorderRadius(prevState.canvasBorderRadius !== undefined ? prevState.canvasBorderRadius : 8);
      setCurrentSide(prevState.currentSide || 'recto');

      const side = prevState.currentSide || 'recto';
      if (side === 'recto') {
        setElements(prevState.recto?.elements || []);
        setCanvasBackground(prevState.recto?.backgroundUrl || '');
        setCanvasBackgroundOpacity(prevState.recto?.backgroundOpacity !== undefined ? prevState.recto.backgroundOpacity : 1);
      } else {
        setElements(prevState.verso?.elements || []);
        setCanvasBackground(prevState.verso?.backgroundUrl || '');
        setCanvasBackgroundOpacity(prevState.verso?.backgroundOpacity !== undefined ? prevState.verso.backgroundOpacity : 1);
      }

      setHistoryIndex(historyIndex - 1);
      setSelectedElementIds([]);
      setSelectedElementId(null);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const nextState = history[historyIndex + 1];
      
      setRectoElements(nextState.recto?.elements || []);
      setRectoBackground(nextState.recto?.backgroundUrl || '');
      setRectoBackgroundOpacity(nextState.recto?.backgroundOpacity !== undefined ? nextState.recto.backgroundOpacity : 1);
      
      setVersoElements(nextState.verso?.elements || []);
      setVersoBackground(nextState.verso?.backgroundUrl || '');
      setVersoBackgroundOpacity(nextState.verso?.backgroundOpacity !== undefined ? nextState.verso.backgroundOpacity : 1);
      
      setCanvasWidth(nextState.canvasWidth);
      setCanvasHeight(nextState.canvasHeight);
      setCanvasBorderRadius(nextState.canvasBorderRadius !== undefined ? nextState.canvasBorderRadius : 8);
      setCurrentSide(nextState.currentSide || 'recto');

      const side = nextState.currentSide || 'recto';
      if (side === 'recto') {
        setElements(nextState.recto?.elements || []);
        setCanvasBackground(nextState.recto?.backgroundUrl || '');
        setCanvasBackgroundOpacity(nextState.recto?.backgroundOpacity !== undefined ? nextState.recto.backgroundOpacity : 1);
      } else {
        setElements(nextState.verso?.elements || []);
        setCanvasBackground(nextState.verso?.backgroundUrl || '');
        setCanvasBackgroundOpacity(nextState.verso?.backgroundOpacity !== undefined ? nextState.verso.backgroundOpacity : 1);
      }

      setHistoryIndex(historyIndex + 1);
      setSelectedElementIds([]);
      setSelectedElementId(null);
    }
  };

  const handleSwitchSide = (targetSide: 'recto' | 'verso') => {
    if (targetSide === currentSide) return;
    
    // Save current active states to currentSide state variables
    let finalRectoElements = rectoElements;
    let finalVersoElements = versoElements;
    let finalRectoBg = rectoBackground;
    let finalVersoBg = versoBackground;
    let finalRectoOpacity = rectoBackgroundOpacity;
    let finalVersoOpacity = versoBackgroundOpacity;
    
    if (currentSide === 'recto') {
      finalRectoElements = elements;
      finalRectoBg = canvasBackground;
      finalRectoOpacity = canvasBackgroundOpacity;
      setRectoElements(elements);
      setRectoBackground(canvasBackground);
      setRectoBackgroundOpacity(canvasBackgroundOpacity);
    } else {
      finalVersoElements = elements;
      finalVersoBg = canvasBackground;
      finalVersoOpacity = canvasBackgroundOpacity;
      setVersoElements(elements);
      setVersoBackground(canvasBackground);
      setVersoBackgroundOpacity(canvasBackgroundOpacity);
    }
    
    // Load targetSide state variables to active states
    if (targetSide === 'recto') {
      setElements(finalRectoElements);
      setCanvasBackground(finalRectoBg);
      setCanvasBackgroundOpacity(finalRectoOpacity);
    } else {
      setElements(finalVersoElements);
      setCanvasBackground(finalVersoBg);
      setCanvasBackgroundOpacity(finalVersoOpacity);
    }
    
    setCurrentSide(targetSide);
    setSelectedElementIds([]);
    setSelectedElementId(null);
    
    // Push side-switch to history so it is captured
    const newRecto = targetSide === 'recto' ? finalRectoElements : rectoElements;
    const newVerso = targetSide === 'verso' ? finalVersoElements : versoElements;

    const newState = {
      recto: {
        elements: JSON.parse(JSON.stringify(newRecto)),
        backgroundUrl: targetSide === 'recto' ? finalRectoBg : rectoBackground,
        backgroundOpacity: targetSide === 'recto' ? finalRectoOpacity : rectoBackgroundOpacity,
      },
      verso: {
        elements: JSON.parse(JSON.stringify(newVerso)),
        backgroundUrl: targetSide === 'verso' ? finalVersoBg : versoBackground,
        backgroundOpacity: targetSide === 'verso' ? finalVersoOpacity : versoBackgroundOpacity,
      },
      canvasWidth,
      canvasHeight,
      canvasBorderRadius,
      currentSide: targetSide,
    };

    setHistory((prev) => {
      const truncated = prev.slice(0, historyIndex + 1);
      return [...truncated, newState];
    });
    setHistoryIndex((prev) => prev + 1);
  };

  // Enforce global deselect on clicking escape or outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      // If clicked outside editor container, deselect
      const studioWorkspace = document.getElementById('studio-workspace');
      if (studioWorkspace && !studioWorkspace.contains(e.target as Node)) {
        setSelectedElementIds([]);
        setSelectedElementId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Bypass if focus is in input forms
      const active = document.activeElement;
      if (active) {
        const tag = active.tagName.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          active.getAttribute('contenteditable') === 'true'
        ) {
          return;
        }
      }

      const isCtrl = e.ctrlKey || e.metaKey;

      // Ctrl + Z: Undo
      if (isCtrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      // Ctrl + Y: Redo
      if (isCtrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      // Helper to get all children recursively
      const getFamilyIds = (parentIds: string[]) => {
        let allIds = [...parentIds];
        let newFound = true;
        while(newFound) {
          newFound = false;
          for (const el of elements) {
            if (el.parentId && allIds.includes(el.parentId) && !allIds.includes(el.id)) {
              allIds.push(el.id);
              newFound = true;
            }
          }
        }
        return allIds;
      };

      // Ctrl + C: Copy all selected elements
      if (isCtrl && e.key.toLowerCase() === 'c') {
        const familyIds = getFamilyIds(selectedElementIds);
        const elsToCopy = elements.filter((item) => familyIds.includes(item.id));
        if (elsToCopy.length > 0) {
          e.preventDefault();
          setCopiedElements(elsToCopy);
          safeSetItem('inci-studio:clipboard', JSON.stringify(elsToCopy));
        }
        return;
      }

      // Ctrl + X: Cut all selected elements
      if (isCtrl && e.key.toLowerCase() === 'x') {
        const familyIds = getFamilyIds(selectedElementIds);
        const elsToCopy = elements.filter((item) => familyIds.includes(item.id));
        if (elsToCopy.length > 0) {
          e.preventDefault();
          setCopiedElements(elsToCopy);
          safeSetItem('inci-studio:clipboard', JSON.stringify(elsToCopy));
          
          const newElements = elements.filter((item) => !familyIds.includes(item.id));
          setElements(newElements);
          setSelectedElementIds([]);
          setSelectedElementId(null);
          if (currentSide === 'recto') setRectoElements(newElements);
          else setVersoElements(newElements);
          pushHistoryState(newElements);
        }
        return;
      }

      // Ctrl + V: Paste elements
      if (isCtrl && e.key.toLowerCase() === 'v') {
        let clip: StudioElement[] = [];
        const cachedStr = safeGetItem('inci-studio:clipboard');
        if (cachedStr) {
          try { clip = JSON.parse(cachedStr); } catch(e){}
        } else if (copiedElements.length > 0) {
          clip = copiedElements;
        }

        if (clip.length > 0) {
          e.preventDefault();
          const time = Date.now();
          const pasted: StudioElement[] = [];
          const newIds: string[] = [];
          const topLevelIds: string[] = [];
          
          const idMap: Record<string, string> = {};
          
          // Generate mapping first
          clip.forEach((el, index) => {
            const newId = `${el.type}_${time}_${index}`;
            idMap[el.id] = newId;
            newIds.push(newId);
          });
          
          clip.forEach((el) => {
            const newId = idMap[el.id];
            const isTopLevel = !el.parentId;
            
            pasted.push({
              ...el,
              id: newId,
              parentId: el.parentId && idMap[el.parentId] ? idMap[el.parentId] : undefined,
              x: isTopLevel ? Math.min(canvasWidth - el.width, el.x + 10) : el.x,
              y: isTopLevel ? Math.min(canvasHeight - el.height, el.y + 10) : el.y,
            });
            
            if (isTopLevel) {
              topLevelIds.push(newId);
            }
          });
          
          const newElements = [...elements, ...pasted];
          setElements(newElements);
          setSelectedElementIds(topLevelIds);
          setSelectedElementId(topLevelIds[topLevelIds.length - 1] || null);
          if (currentSide === 'recto') setRectoElements(newElements);
          else setVersoElements(newElements);
          pushHistoryState(newElements);
        }
        return;
      }

      // Ctrl + A: Select all elements
      if (isCtrl && e.key.toLowerCase() === 'a') {
        if (elements.length > 0) {
          e.preventDefault();
          const allIds = elements.map((item) => item.id);
          setSelectedElementIds(allIds);
          setSelectedElementId(allIds[allIds.length - 1] || null);
        }
        return;
      }

      // Escape to deselect
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelectedElementIds([]);
        setSelectedElementId(null);
        return;
      }

      // Delete / Backspace: delete all selected elements
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElementIds.length > 0) {
          e.preventDefault();
          const gone = getFamilyIds(selectedElementIds); // a deleted group takes its children with it
          const newElements = elements.filter((item) => !gone.includes(item.id));
          setElements(newElements);
          setSelectedElementIds([]);
          setSelectedElementId(null);
          if (currentSide === 'recto') setRectoElements(newElements);
          else setVersoElements(newElements);
          pushHistoryState(newElements);
        }
        return;
      }

      // Nudge all selected elements (Arrows / Arrows + Shift)
      if (selectedElementIds.length > 0) {
        const arrowKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
        if (arrowKeys.includes(e.key)) {
          e.preventDefault();
          const nudgeAmount = e.shiftKey ? 10 : 1;
          
          const updatedElements = elements.map((item) => {
            if (selectedElementIds.includes(item.id)) {
              let newX = item.x;
              let newY = item.y;
              if (e.key === 'ArrowLeft') newX = Math.max(0, item.x - nudgeAmount);
              if (e.key === 'ArrowRight') newX = Math.min(canvasWidth - item.width, item.x + nudgeAmount);
              if (e.key === 'ArrowUp') newY = Math.max(0, item.y - nudgeAmount);
              if (e.key === 'ArrowDown') newY = Math.min(canvasHeight - item.height, item.y + nudgeAmount);
              return { ...item, x: newX, y: newY };
            }
            return item;
          });

          setElements(updatedElements);
          if (currentSide === 'recto') setRectoElements(updatedElements);
          else setVersoElements(updatedElements);
          // Push state to history
          pushHistoryState(updatedElements);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    elements,
    selectedElementIds,
    selectedElementId,
    copiedElements,
    historyIndex,
    history,
    canvasBackgroundOpacity,
    canvasWidth,
    canvasHeight,
    canvasBackground,
    canvasBorderRadius,
    currentSide,
    rectoElements,
    versoElements,
    rectoBackground,
    versoBackground,
    rectoBackgroundOpacity,
    versoBackgroundOpacity,
  ]);

  // Helper to load template configurations
  const applyTemplate = (template: any) => {
    if (template) {
      setCanvasWidth(template.width);
      setCanvasHeight(template.height);
      
      // Parse layoutConfig
      const config = template.layoutConfig as any;
      let loadedRadius = 8;
      let loadedPhysicalTypeId = '';
      let loadedRectoElements: StudioElement[] = [];
      let loadedVersoElements: StudioElement[] = [];
      let loadedRectoBg = '';
      let loadedVersoBg = '';
      let loadedRectoOpacity = 1;
      let loadedVersoOpacity = 1;

      if (config && typeof config === 'object') {
        if ('recto' in config || 'verso' in config) {
          const recto = config.recto || {};
          const verso = config.verso || {};
          loadedRectoElements = recto.elements || [];
          loadedRectoBg = recto.backgroundUrl || '';
          loadedRectoOpacity = recto.backgroundOpacity !== undefined ? recto.backgroundOpacity : 1;
          
          loadedVersoElements = verso.elements || [];
          loadedVersoBg = verso.backgroundUrl || '';
          loadedVersoOpacity = verso.backgroundOpacity !== undefined ? verso.backgroundOpacity : 1;
          
          loadedRadius = config.borderRadius !== undefined ? config.borderRadius : 8;
          loadedPhysicalTypeId = config.physicalTypeId || '';
        } else if ('elements' in config) {
          loadedRectoElements = config.elements || [];
          loadedRectoOpacity = config.backgroundOpacity !== undefined ? config.backgroundOpacity : 1;
          loadedRectoBg = template.backgroundUrl || '';
          loadedRadius = config.borderRadius !== undefined ? config.borderRadius : 8;
          loadedPhysicalTypeId = config.physicalTypeId || '';
        } else {
          loadedRectoElements = (config as unknown as StudioElement[]) || [];
          loadedRectoBg = template.backgroundUrl || '';
        }
      }

      setRectoElements(loadedRectoElements);
      setVersoElements(loadedVersoElements);
      setRectoBackground(loadedRectoBg);
      setVersoBackground(loadedVersoBg);
      setRectoBackgroundOpacity(loadedRectoOpacity);
      setVersoBackgroundOpacity(loadedVersoOpacity);
      setCanvasBorderRadius(loadedRadius);
      setSelectedPhysicalTypeId(loadedPhysicalTypeId);
      setCurrentSide('recto');

      setElements(loadedRectoElements);
      setCanvasBackground(loadedRectoBg);
      setCanvasBackgroundOpacity(loadedRectoOpacity);
      
      // Initialize history stack
      const initialState = {
        recto: {
          elements: JSON.parse(JSON.stringify(loadedRectoElements)),
          backgroundUrl: loadedRectoBg,
          backgroundOpacity: loadedRectoOpacity,
        },
        verso: {
          elements: JSON.parse(JSON.stringify(loadedVersoElements)),
          backgroundUrl: loadedVersoBg,
          backgroundOpacity: loadedVersoOpacity,
        },
        canvasWidth: template.width,
        canvasHeight: template.height,
        canvasBorderRadius: loadedRadius,
        currentSide: 'recto',
      };
      setHistory([initialState]);
      setHistoryIndex(0);
    } else {
      // Reset to default template with pre-positioned elements for this company
      let defaultW = 324;
      let defaultH = 204;
      if (cardType === 'CARTE_PRO') {
        defaultW = 700;
        defaultH = 450;
      } else if (cardType === 'RECU') {
        defaultW = 378;
        defaultH = 530;
      }
      const defaultEls = getDefaultElements(defaultW, defaultH, cardType);
      
      setRectoElements(defaultEls);
      setVersoElements([]);
      setRectoBackground('');
      setVersoBackground('');
      setRectoBackgroundOpacity(1);
      setVersoBackgroundOpacity(1);
      
      setElements(defaultEls);
      setCanvasWidth(defaultW);
      setCanvasHeight(defaultH);
      setCanvasBackground('');
      setCanvasBackgroundOpacity(1);
      setCanvasBorderRadius(8);
      setSelectedPhysicalTypeId('');
      setCurrentSide('recto');
      
      const initialState = {
        recto: {
          elements: JSON.parse(JSON.stringify(defaultEls)),
          backgroundUrl: '',
          backgroundOpacity: 1,
        },
        verso: {
          elements: [],
          backgroundUrl: '',
          backgroundOpacity: 1,
        },
        canvasWidth: defaultW,
        canvasHeight: defaultH,
        canvasBorderRadius: 8,
        currentSide: 'recto',
      };
      setHistory([initialState]);
      setHistoryIndex(0);
    }
  };

  // Load Template when company, type, or category changes
  useEffect(() => {
    if (!selectedCompanyId) {
      setElements([]);
      setCanvasWidth(324);
      setCanvasHeight(204);
      setCanvasBackground('');
      setCanvasBackgroundOpacity(1);
      setHistory([]);
      setHistoryIndex(-1);
      setDynamicFields(['Nom', 'Prenom', 'Role', ...SYSTEM_FIELDS]);
      return;
    }

    const loadTemplateData = async () => {
      setIsLoading(true);
      try {
        const fields = await getCompanyFields(selectedCompanyId);
        // Merge Excel fields with system fields, avoiding duplicates
        const mergedFields = [...new Set([...fields, ...SYSTEM_FIELDS])]; 
        setDynamicFields(mergedFields);

        const template = await getTemplate(selectedCompanyId, cardType, selectedCategoryId);
        
        // Cache fields and template locally
        safeSetItem(`inci-cache:fields:${selectedCompanyId}`, JSON.stringify(fields));
        if (template) {
          safeSetItem(`inci-cache:template:${selectedCompanyId}:${cardType}:${selectedCategoryId || 'default'}`, JSON.stringify(cleanTemplateForCache(template)));
        } else {
          localStorage.removeItem(`inci-cache:template:${selectedCompanyId}:${cardType}:${selectedCategoryId || 'default'}`);
        }

        setIsOfflineMode(false);
        applyTemplate(template);
      } catch (err: any) {
        // Fallback to local cache
        try {
          const cachedFields = safeGetItem(`inci-cache:fields:${selectedCompanyId}`);
          const cachedTemplateStr = safeGetItem(`inci-cache:template:${selectedCompanyId}:${cardType}:${selectedCategoryId || 'default'}`);
          
          if (cachedFields) {
            const parsed = JSON.parse(cachedFields);
            setDynamicFields([...new Set([...parsed, ...SYSTEM_FIELDS])]);
          }
          
          if (cachedTemplateStr) {
            const template = JSON.parse(cachedTemplateStr);
            setIsOfflineMode(true);
            applyTemplate(template);
            setNotification({ type: 'success', message: 'Modèle chargé depuis le cache hors-ligne.' });
          } else {
            // No cached template, load default
            setIsOfflineMode(true);
            applyTemplate(null);
            setNotification({ type: 'error', message: 'Aucun modèle en cache pour cette entreprise. Rendu par défaut.' });
          }
        } catch (e) {
          console.warn("Failed to read template cache:", e);
          setNotification({ type: 'error', message: err.message || 'Erreur lors du chargement.' });
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadTemplateData();
  }, [selectedCompanyId, cardType, selectedCategoryId]);

  // Element Actions
  const handleAddElement = (type: 'text' | 'image' | 'qr' | 'logo' | 'group', customProps?: Partial<StudioElement>) => {
    const id = `${type}_${Date.now()}`;
    const primarySelected = elements.find(el => el.id === selectedElementId);
    const parentId = (primarySelected?.type === 'group' && type !== 'group') ? primarySelected.id : undefined;

    const newElement: StudioElement = {
      id,
      type,
      parentId,
      x: 20,
      y: 20,
      width: type === 'text' ? 120 : type === 'group' ? 150 : type === 'image' ? 80 : type === 'logo' ? 80 : 60,
      height: type === 'text' ? 30 : type === 'group' ? 200 : type === 'image' ? 90 : type === 'logo' ? 80 : 60,
      opacity: 1,
      borderRadius: 0,
      ...customProps,
    };

    const newElements = [...elements, newElement];
    setElements(newElements);
    setSelectedElementIds([id]);
    setSelectedElementId(id);
    if (currentSide === 'recto') setRectoElements(newElements);
    else setVersoElements(newElements);
    pushHistoryState(newElements);
  };

  const handleUpdateElement = (updatedElement: StudioElement) => {
    const oldElement = elements.find(e => e.id === updatedElement.id);
    let newElements = elements.map((el) => (el.id === updatedElement.id ? updatedElement : el));

    // Si on vient d'ajouter l'élément à un groupe, on le met à la fin pour qu'il apparaisse en dernier
    if (oldElement && oldElement.parentId !== updatedElement.parentId && updatedElement.parentId) {
      newElements = newElements.filter(e => e.id !== updatedElement.id);
      newElements.push(updatedElement);
    }
    setElements(newElements);
    if (currentSide === 'recto') setRectoElements(newElements);
    else setVersoElements(newElements);
    // Push history on completed edits (like from PropertiesPanel slider/input)
    pushHistoryState(newElements);
  };

  // Specific callback for when dragging/resizing updates
  const handleUpdateElements = (newElements: StudioElement[], shouldPushHistory: boolean) => {
    setElements(newElements);
    if (currentSide === 'recto') setRectoElements(newElements);
    else setVersoElements(newElements);
    if (shouldPushHistory) {
      pushHistoryState(newElements);
    }
  };

  const handleDeleteElement = (id: string) => {
    const idsToDelete = withDescendants(elements, selectedElementIds.includes(id) ? selectedElementIds : [id]);
    const newElements = elements.filter((el) => !idsToDelete.includes(el.id));
    setElements(newElements);
    setSelectedElementIds([]);
    setSelectedElementId(null);
    if (currentSide === 'recto') setRectoElements(newElements);
    else setVersoElements(newElements);
    pushHistoryState(newElements);
  };

  const handleMoveElement = (direction: 'front' | 'back' | 'up' | 'down') => {
    if (!selectedElementId) return;
    const idx = elements.findIndex((el) => el.id === selectedElementId);
    if (idx === -1) return;

    let newElements = [...elements];
    const element = newElements[idx];

    if (element.parentId) {
      const moved = moveInGroup(elements, element.id, direction);
      if (!moved) return;
      newElements = moved;
    } else if (direction === 'up') {
      if (idx === elements.length - 1) return;
      newElements[idx] = newElements[idx + 1];
      newElements[idx + 1] = element;
    } else if (direction === 'down') {
      if (idx === 0) return;
      newElements[idx] = newElements[idx - 1];
      newElements[idx - 1] = element;
    } else if (direction === 'front') {
      if (idx === elements.length - 1) return;
      newElements.splice(idx, 1);
      newElements.push(element);
    } else if (direction === 'back') {
      if (idx === 0) return;
      newElements.splice(idx, 1);
      newElements.unshift(element);
    }

    setElements(newElements);
    if (currentSide === 'recto') setRectoElements(newElements);
    else setVersoElements(newElements);
    pushHistoryState(newElements);
  };

  const handleUpdateCanvas = (width: number, height: number, background: string, opacity: number, borderRadius: number) => {
    setCanvasWidth(width);
    setCanvasHeight(height);
    setCanvasBackground(background);
    setCanvasBackgroundOpacity(opacity);
    setCanvasBorderRadius(borderRadius);
    
    if (currentSide === 'recto') {
      setRectoBackground(background);
      setRectoBackgroundOpacity(opacity);
    } else {
      setVersoBackground(background);
      setVersoBackgroundOpacity(opacity);
    }
    
    pushHistoryState(elements, opacity, width, height, background, borderRadius);
  };

  const handleApplyDefaultLayout = () => {
    const defaultEls = getDefaultElements(canvasWidth, canvasHeight, cardType);
    setElements(defaultEls);
    setSelectedElementIds([]);
    setSelectedElementId(null);
    if (currentSide === 'recto') setRectoElements(defaultEls);
    else setVersoElements(defaultEls);
    pushHistoryState(defaultEls);
  };

  const handleClearCanvas = () => {
    setElements([]);
    setSelectedElementIds([]);
    setSelectedElementId(null);
    if (currentSide === 'recto') setRectoElements([]);
    else setVersoElements([]);
    pushHistoryState([]);
  };

  // Save Template Action
  const handleSave = async () => {
    if (!selectedCompanyId) {
      setNotification({ type: 'error', message: 'Veuillez sélectionner une entreprise.' });
      return;
    }

    setIsSaving(true);
    try {
      const finalRectoElements = currentSide === 'recto' ? elements : rectoElements;
      const finalVersoElements = currentSide === 'verso' ? elements : versoElements;
      const finalRectoBg = currentSide === 'recto' ? canvasBackground : rectoBackground;
      const finalVersoBg = currentSide === 'verso' ? canvasBackground : versoBackground;
      const finalRectoOpacity = currentSide === 'recto' ? canvasBackgroundOpacity : rectoBackgroundOpacity;
      const finalVersoOpacity = currentSide === 'verso' ? canvasBackgroundOpacity : versoBackgroundOpacity;

      const templateData = {
        companyId: selectedCompanyId,
        type: cardType,
        categoryId: selectedCategoryId || null,
        width: canvasWidth,
        height: canvasHeight,
        backgroundUrl: finalRectoBg || undefined,
        layoutConfig: {
          recto: {
            elements: finalRectoElements,
            backgroundUrl: finalRectoBg,
            backgroundOpacity: finalRectoOpacity,
          },
          verso: {
            elements: finalVersoElements,
            backgroundUrl: finalVersoBg,
            backgroundOpacity: finalVersoOpacity,
          },
          borderRadius: canvasBorderRadius,
          physicalTypeId: selectedPhysicalTypeId || null,
        } as any,
      };

      await saveTemplate(templateData);
      setNotification({ type: 'success', message: 'Le modèle a été sauvegardé avec succès.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Erreur lors de la sauvegarde.' });
    } finally {
      setIsSaving(true); // Wait, in original code it was set to false. Let's make sure it is false
      setIsSaving(false);
    }
  };

  // Transfer Template Action
  const handleTransfer = async () => {
    if (!transferTargetCompany || !transferTargetType) {
      setNotification({ type: 'error', message: 'Veuillez sélectionner l\'entreprise et le type cible.' });
      return;
    }

    setIsTransferring(true);
    try {
      const finalRectoElements = currentSide === 'recto' ? elements : rectoElements;
      const finalVersoElements = currentSide === 'verso' ? elements : versoElements;
      const finalRectoBg = currentSide === 'recto' ? canvasBackground : rectoBackground;
      const finalVersoBg = currentSide === 'verso' ? canvasBackground : versoBackground;
      const finalRectoOpacity = currentSide === 'recto' ? canvasBackgroundOpacity : rectoBackgroundOpacity;
      const finalVersoOpacity = currentSide === 'verso' ? canvasBackgroundOpacity : versoBackgroundOpacity;

      const templateData = {
        companyId: transferTargetCompany,
        type: transferTargetType,
        categoryId: transferTargetCategory || null,
        width: canvasWidth,
        height: canvasHeight,
        backgroundUrl: finalRectoBg || undefined,
        layoutConfig: {
          recto: {
            elements: finalRectoElements,
            backgroundUrl: finalRectoBg,
            backgroundOpacity: finalRectoOpacity,
          },
          verso: {
            elements: finalVersoElements,
            backgroundUrl: finalVersoBg,
            backgroundOpacity: finalVersoOpacity,
          },
          borderRadius: canvasBorderRadius,
          physicalTypeId: selectedPhysicalTypeId || null,
        } as any,
      };

      await saveTemplate(templateData);
      setNotification({ type: 'success', message: 'Configuration transférée avec succès.' });
      setShowTransferModal(false);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message || 'Erreur lors du transfert.' });
    } finally {
      setIsTransferring(false);
    }
  };

  // Create Company Action
  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;

    try {
      const newCompany = await createCompany(newCompanyName.trim());
      setCompanies((prev) => [...prev, newCompany].sort((a, b) => a.name.localeCompare(b.name)));
      setSelectedCompanyId(newCompany.id);
      setNewCompanyName('');
      setShowCreateCompanyModal(false);
      setNotification({ type: 'success', message: `Entreprise "${newCompany.name}" créée !` });
    } catch (err: any) {
      alert(err.message || "Impossible d'ajouter cette entreprise.");
    }
  };

  const selectedElement = elements.find((el) => el.id === selectedElementId) || null;

  if (!mounted) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 min-h-screen" id="studio-workspace">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-slate-900/90 py-4 px-6 rounded-2xl border border-neutral-200 dark:border-slate-800/80 shadow-sm transition-all duration-300">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="p-2.5 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
          >
            <ArrowLeft className="w-4 h-4 text-neutral-500" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-neutral-900 dark:text-white">Studio de Création</h1>
            <p className="text-xs text-neutral-400 dark:text-neutral-500">
              Concevez des modèles de badges et cartes d&apos;impression
            </p>
          </div>
        </div>

        {/* NOTIFICATION FLOATER */}
        {notification && (
          <div
            className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-semibold border shadow-md animate-in fade-in slide-in-from-top-4 duration-300 ${
              notification.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-400'
                : 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-400'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
        )}

        {/* CONFIG BAR CONTROLS */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Company Selector */}
          <div className="flex items-center gap-1.5">
            <select
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="px-3.5 py-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500/25 min-w-[200px]"
            >
              <option value="">Sélectionnez l&apos;entreprise</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                setShowCreateCompanyModal(true);
              }}
              className="p-2.5 rounded-xl border border-indigo-100 dark:border-indigo-900/50 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/30 dark:hover:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 transition"
              title="Ajouter une entreprise"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Card Type Selector (Dropdown) */}
          <div className="flex items-center gap-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5">
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider">Type :</span>
            <select
              value={cardType}
              onChange={(e) => setCardType(e.target.value)}
              className="bg-transparent text-xs font-semibold text-neutral-700 dark:text-neutral-300 outline-none cursor-pointer"
            >
              {documentTypes.map((dt) => (
                <option key={dt.id} value={dt.slug} className="dark:bg-neutral-900 font-semibold">
                  {dt.name}
                </option>
              ))}
            </select>
          </div>

          {/* Card Category Selector */}
          <div className="flex items-center gap-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5">
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider">Catégorie :</span>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              className="bg-transparent text-xs font-semibold text-neutral-700 dark:text-neutral-300 outline-none cursor-pointer"
            >
              <option value="" className="dark:bg-neutral-900 font-medium">(Générique / Par défaut)</option>
              {categories
                .filter((cat) => !cat.documentTypeSlug || cat.documentTypeSlug === cardType)
                .map((cat) => (
                  <option key={cat.id} value={cat.id} className="dark:bg-neutral-900 font-semibold">
                    {cat.name}
                  </option>
                ))}
            </select>
          </div>

          {/* Card Physical Type Selector */}
          <div className="flex items-center gap-2 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-3 py-1.5">
            <span className="text-[11px] text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider">Type de Support :</span>
            <select
              value={selectedPhysicalTypeId}
              onChange={(e) => setSelectedPhysicalTypeId(e.target.value)}
              className="bg-transparent text-xs font-semibold text-neutral-700 dark:text-neutral-300 outline-none cursor-pointer"
            >
              <option value="" className="dark:bg-neutral-900 font-medium">(Aucun)</option>
              {physicalTypes.map((pt) => (
                <option key={pt.id} value={pt.id} className="dark:bg-neutral-900 font-semibold">
                  {pt.name} {pt.cardCode ? `(${pt.cardCode})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Recto / Verso Selector */}
          {selectedCompanyId && (
            <div className="flex rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden bg-neutral-50 dark:bg-neutral-900 p-0.5 shadow-inner">
              <button
                onClick={() => handleSwitchSide('recto')}
                className={`px-4.5 py-2 rounded-lg text-xs font-bold transition ${
                  currentSide === 'recto'
                    ? 'bg-white dark:bg-neutral-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                }`}
              >
                Recto (Face)
              </button>
              <button
                onClick={() => handleSwitchSide('verso')}
                className={`px-4.5 py-2 rounded-lg text-xs font-bold transition ${
                  currentSide === 'verso'
                    ? 'bg-white dark:bg-neutral-800 text-indigo-600 dark:text-indigo-400 shadow-sm'
                    : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                }`}
              >
                Verso (Dos)
              </button>
            </div>
          )}

          {/* Zoom Controller */}
          <div className="flex items-center gap-1 bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl px-2.5 py-1.5">
            <ZoomIn className="w-3.5 h-3.5 text-neutral-400 mr-1" />
            <select
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="bg-transparent border-none p-0 text-xs font-bold text-neutral-700 dark:text-neutral-300 outline-none cursor-pointer focus:ring-0"
            >
              <option value="0.5">50%</option>
              <option value="0.75">75%</option>
              <option value="1">100%</option>
              <option value="1.25">125%</option>
              <option value="1.5">150%</option>
              <option value="2">200%</option>
              <option value="2.5">250%</option>
            </select>
          </div>

          {/* Undo / Redo buttons */}
          {selectedCompanyId && (
            <div className="flex border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden bg-neutral-50 dark:bg-neutral-900 p-0.5">
              <button
                onClick={handleUndo}
                disabled={historyIndex <= 0}
                className="px-3 py-1.5 text-xs font-bold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition"
                title="Annuler (Ctrl+Z)"
              >
                Annuler
              </button>
              <button
                onClick={handleRedo}
                disabled={historyIndex >= history.length - 1}
                className="px-3 py-1.5 text-xs font-bold text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 disabled:opacity-40 transition"
                title="Rétablir (Ctrl+Y)"
              >
                Rétablir
              </button>
            </div>
          )}

          {/* Transfer Button */}
          <button
            onClick={() => {
              setTransferTargetCompany(selectedCompanyId);
              setTransferTargetType(cardType);
              setTransferTargetCategory(selectedCategoryId);
              setShowTransferModal(true);
            }}
            disabled={!selectedCompanyId || isLoading}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-xl bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-300 transition shadow-sm disabled:opacity-50"
            title="Transférer la configuration actuelle vers un autre type ou une autre entreprise"
          >
            <Copy className="w-4 h-4" />
            <span className="hidden sm:inline">Transférer</span>
          </button>

          {/* Save Button */}
          <button
            onClick={handleSave}
            disabled={isSaving || !selectedCompanyId}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:bg-neutral-200 dark:disabled:bg-neutral-800 disabled:text-neutral-400 dark:disabled:text-neutral-600 transition shadow-sm"
          >
            {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Sauvegarder</span>
          </button>
        </div>
      </div>

      {/* OFFLINE BANNER */}
      {isOfflineMode && (
        <div className="flex items-start gap-3 p-4 bg-orange-50 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40 rounded-2xl text-orange-700 dark:text-orange-400 animate-in fade-in duration-300">
          <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.36 5.64A9 9 0 01-1.64 12c0 2.21.89 4.21 2.34 5.66m13.66 0A9 9 0 0113.64 12c0-2.21-.89-4.21-2.34-5.66m0 0L12 12m0 0l3-3m-3 3l-3-3" />
          </svg>
          <div>
            <p className="text-sm font-bold">Mode Hors-ligne (Données du cache)</p>
            <p className="text-xs mt-0.5 opacity-90">
              Les modifications de modèles et d&apos;entreprises effectuées seront sauvegardées localement et synchronisées plus tard.
            </p>
          </div>
        </div>
      )}

      {/* STUDIO WORKSPACE */}
      {!selectedCompanyId ? (
        // STATE: NO COMPANY SELECTED
        <div className="flex-1 flex flex-col items-center justify-center py-16 px-6 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm text-center min-h-[450px]">
          <div className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 dark:text-indigo-400 flex items-center justify-center mb-4 border border-indigo-100 dark:border-indigo-900/50">
            <Save className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-neutral-800 dark:text-white mb-2">Configurez votre modèle</h2>
          <p className="text-sm text-neutral-400 dark:text-neutral-500 max-w-sm mb-6">
            Sélectionnez une entreprise cliente dans la barre supérieure pour charger son modèle ou commencez à en créer un nouveau.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <select
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="px-4 py-2 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm font-medium"
            >
              <option value="">Choisir une entreprise...</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowCreateCompanyModal(true)}
              className="px-4 py-2 text-sm font-bold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition"
            >
              Créer une entreprise
            </button>
          </div>
        </div>
      ) : isLoading ? (
        // STATE: LOADING
        <div className="flex-1 flex flex-col items-center justify-center py-16 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 rounded-2xl shadow-sm min-h-[450px]">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin mb-3" />
          <p className="text-sm text-neutral-400 dark:text-neutral-500">Chargement de la configuration...</p>
        </div>
      ) : (
        // STATE: ACTIVE EDITOR
        <div className="flex flex-col xl:flex-row gap-6 items-start w-full">
          <div className="w-full xl:w-72 shrink-0">
            <Toolbar
              onAddElement={handleAddElement}
              onApplyDefaultLayout={handleApplyDefaultLayout}
              onClearCanvas={handleClearCanvas}
              suggestedFields={dynamicFields}
            />
          </div>

          {/* Central Workspace Canvas */}
          <div className="flex-1 min-w-0 w-full">
            <Canvas
              width={canvasWidth}
              height={canvasHeight}
              backgroundUrl={canvasBackground}
              backgroundOpacity={canvasBackgroundOpacity}
              elements={elements}
              selectedElementIds={selectedElementIds}
              selectedElementId={selectedElementId}
              onSelectElements={(ids, primaryId) => {
                setSelectedElementIds(ids);
                setSelectedElementId(primaryId);
              }}
              onChangeElements={handleUpdateElements}
              zoom={zoom}
              borderRadius={canvasBorderRadius}
            />
          </div>

          {/* Right Properties Panel */}
          <div className="w-full xl:w-80 shrink-0">
            <PropertiesPanel
              canvasWidth={canvasWidth}
              canvasHeight={canvasHeight}
              canvasBackground={canvasBackground}
              canvasBackgroundOpacity={canvasBackgroundOpacity}
              canvasBorderRadius={canvasBorderRadius}
              onUpdateCanvas={handleUpdateCanvas}
              selectedElement={selectedElement}
              onUpdateElement={handleUpdateElement}
              onDeleteElement={handleDeleteElement}
              suggestedFields={dynamicFields}
              formats={formats}
              onMoveElement={handleMoveElement}
              parentGroup={elements.find(e => e.id === selectedElement?.parentId)}
              availableGroups={elements.filter(e => e.type === 'group').map((e, i) => ({ id: e.id, name: `Groupe ${i + 1}` }))}
              onUpdateGroupChildren={(groupId, childFlexMode) => {
                const updatedElements = elements.map((el) => {
                  if (el.parentId === groupId) {
                    return { ...el, childFlexMode: childFlexMode as any };
                  }
                  return el;
                });
                handleUpdateElements(updatedElements, true);
              }}
              onResetGroupOffsets={(groupId) => {
                const updatedElements = elements.map((el) => {
                  if (el.parentId === groupId) {
                    return { ...el, offsetX: 0, offsetY: 0 };
                  }
                  return el;
                });
                handleUpdateElements(updatedElements, true);
              }}
            />
          </div>
        </div>
      )}

      {/* CREATE COMPANY MODAL */}
      {showCreateCompanyModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-800 w-full max-w-md p-6 rounded-2xl shadow-xl animate-in zoom-in-95 duration-200">
            <h3 className="text-base font-bold text-neutral-800 dark:text-white mb-2">Ajouter une entreprise</h3>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-4">
              Créez une fiche pour une nouvelle entreprise cliente pour laquelle vous imprimerez des cartes.
            </p>

            <form onSubmit={handleCreateCompany} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-400 dark:text-neutral-500 uppercase tracking-wide mb-1">Nom de l&apos;entreprise</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Acme Corp"
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  className="w-full px-3 py-2.5 border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 rounded-xl text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-neutral-100 dark:border-neutral-800 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateCompanyModal(false);
                    setNewCompanyName('');
                  }}
                  className="px-4 py-2 text-xs font-bold border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800 rounded-xl text-neutral-600 dark:text-neutral-400 transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition"
                >
                  Ajouter
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TRANSFER CONFIG MODAL */}
      {showTransferModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-xl w-full max-w-md overflow-hidden flex flex-col">
            <div className="px-6 py-5 border-b border-neutral-100 dark:border-neutral-800 flex justify-between items-center">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Copy className="w-5 h-5 text-indigo-500" />
                Transférer la configuration
              </h3>
              <button
                onClick={() => setShowTransferModal(false)}
                className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition"
              >
                &times;
              </button>
            </div>
            
            <div className="p-6 flex flex-col gap-5">
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Copiez le modèle de carte actuel vers une autre entreprise, un autre type de document ou une autre catégorie.
              </p>
              
              <div>
                <label className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Entreprise Cible
                </label>
                <select
                  value={transferTargetCompany}
                  onChange={(e) => setTransferTargetCompany(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-indigo-500/30 outline-none transition"
                >
                  <option value="">Sélectionnez l&apos;entreprise</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Type de Carte Cible
                </label>
                <select
                  value={transferTargetType}
                  onChange={(e) => setTransferTargetType(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-indigo-500/30 outline-none transition"
                >
                  {documentTypes.map((dt) => (
                    <option key={dt.id} value={dt.slug}>
                      {dt.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Catégorie Cible (Optionnel)
                </label>
                <select
                  value={transferTargetCategory}
                  onChange={(e) => setTransferTargetCategory(e.target.value)}
                  className="w-full px-4 py-2.5 bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:ring-2 focus:ring-indigo-500/30 outline-none transition"
                >
                  <option value="">(Générique / Par défaut)</option>
                  {(targetCompanyCategories.length > 0 ? targetCompanyCategories : categories)
                    .filter((cat) => !cat.documentTypeSlug || cat.documentTypeSlug === transferTargetType)
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="px-6 py-4 bg-neutral-50 dark:bg-neutral-800/50 border-t border-neutral-100 dark:border-neutral-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white transition"
              >
                Annuler
              </button>
              <button
                onClick={handleTransfer}
                disabled={isTransferring || !transferTargetCompany || !transferTargetType}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-bold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm"
              >
                {isTransferring ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
                Transférer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
