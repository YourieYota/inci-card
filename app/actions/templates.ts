'use server';
import { requirePermission, requireUser } from '@/lib/authz';
import { revalidatePath } from 'next/cache';

import { prisma } from '@/lib/prisma';
import type { Prisma } from '@prisma/client';
import { assertNotFieldMode } from '@/lib/fieldMode';


export async function getCompanies() {
  await requireUser();
  try {
    return await prisma.company.findMany({
      orderBy: { name: 'asc' },
    });
  } catch (error) {
    console.warn('Error fetching companies:', error);
    throw new Error('Impossible de récupérer les entreprises');
  }
}

export async function getCompaniesWithCounts() {
  await requireUser();
  try {
    const result = await prisma.company.findMany({
      include: {
        _count: {
          select: {
            employees: true,
            templates: true,
          },
        },
        cardCategories: {
          select: {
            slug: true,
            cardCode: true,
          }
        },
      },
      orderBy: { name: 'asc' },
    });
    return result.map(c => ({
      ...c,
      categories: c.cardCategories
    }));
  } catch (error) {
    console.warn('Error fetching companies with counts:', error);
    throw new Error('Impossible de récupérer les entreprises');
  }
}

export async function createCompany(
  name: string, 
  identifierPrefix?: string | null, 
  isLaserEnabled?: boolean, 
  protectAppModified?: boolean,
  defaultCategories?: { globalId: string, cardCode: string }[]
) {
  await requirePermission('companies_manage');
  try {
    const result = await prisma.company.create({
      data: { 
        name,
        identifierPrefix: identifierPrefix || null,
        isLaserEnabled: isLaserEnabled ?? false,
        protectAppModified: protectAppModified ?? true,
      },
    });

    if (defaultCategories && defaultCategories.length > 0) {
      const globalCategories = await prisma.cardCategory.findMany({
        where: { id: { in: defaultCategories.map(c => c.globalId) }, companyId: null }
      });

      for (const globalCat of globalCategories) {
        const config = defaultCategories.find(c => c.globalId === globalCat.id);
        if (config) {
          await prisma.cardCategory.create({
            data: {
              name: globalCat.name,
              slug: globalCat.slug,
              color: globalCat.color,
              description: globalCat.description,
              validityUnit: globalCat.validityUnit,
              validityValue: globalCat.validityValue,
              formatId: globalCat.formatId,
              cardCode: config.cardCode,
              companyId: result.id,
            }
          });
        }
      }
    }

    revalidatePath('/dashboard', 'layout');
    return result;
  } catch (error: any) {
    console.warn('Error creating company:', error);
    throw new Error(`Impossible de créer l'entreprise : ${error?.message || error}`);
  }
}

export async function updateCompany(
  companyId: string,
  name: string,
  identifierPrefix?: string | null,
  isLaserEnabled?: boolean,
  protectAppModified?: boolean,
  defaultCategories?: { globalId: string, cardCode: string }[]
) {
  await requirePermission('companies_manage');
  try {
    await prisma.company.update({
      where: { id: companyId },
      data: {
        name,
        identifierPrefix: identifierPrefix || null,
        isLaserEnabled: isLaserEnabled ?? false,
        protectAppModified: protectAppModified ?? true,
      },
    });

    if (defaultCategories && defaultCategories.length > 0) {
      const globalCategories = await prisma.cardCategory.findMany({
        where: { id: { in: defaultCategories.map(c => c.globalId) }, companyId: null }
      });

      for (const globalCat of globalCategories) {
        const config = defaultCategories.find(c => c.globalId === globalCat.id);
        if (config) {
          // Check if company already has a category with this slug
          const existingCat = await prisma.cardCategory.findUnique({
            where: {
              companyId_slug: {
                companyId,
                slug: globalCat.slug,
              }
            }
          });

          if (existingCat) {
            // Update existing category card code
            await prisma.cardCategory.update({
              where: { id: existingCat.id },
              data: { cardCode: config.cardCode }
            });
          } else {
            // Create a local copy
            const newCat = await prisma.cardCategory.create({
              data: {
                name: globalCat.name,
                slug: globalCat.slug,
                color: globalCat.color,
                description: globalCat.description,
                validityUnit: globalCat.validityUnit,
                validityValue: globalCat.validityValue,
                formatId: globalCat.formatId,
                cardCode: config.cardCode,
                companyId,
              }
            });

            // Update existing templates pointing to globalCat to point to newCat
            await prisma.cardTemplate.updateMany({
              where: {
                companyId,
                categoryId: globalCat.id,
              },
              data: {
                categoryId: newCat.id,
              }
            });
          }
        }
      }
    }

    const finalResult = await prisma.company.findUnique({
      where: { id: companyId },
      include: {
        _count: {
          select: { employees: true, templates: true }
        },
        cardCategories: {
          select: { slug: true, cardCode: true }
        }
      }
    });

    revalidatePath('/dashboard', 'layout');
    return finalResult ? {
      ...finalResult,
      categories: finalResult.cardCategories
    } : null;
  } catch (error: any) {
    console.warn('Error updating company:', error);
    throw new Error(`Impossible de modifier l'entreprise : ${error?.message || error}`);
  }
}

export async function getTemplate(companyId: string, type: string, categoryId?: string | null) {
  await requireUser();
  try {
    return await prisma.cardTemplate.findFirst({
      where: {
        companyId,
        type,
        categoryId: categoryId || null,
      },
    });
  } catch (error) {
    console.warn('Error fetching template:', error);
    throw new Error('Impossible de récupérer le modèle de carte');
  }
}

export async function saveTemplate({
  companyId,
  type,
  categoryId,
  width,
  height,
  backgroundUrl,
  layoutConfig,
}: {
  companyId: string;
  type: string;
  categoryId?: string | null;
  width: number;
  height: number;
  backgroundUrl?: string;
  layoutConfig: any;
}) {
  await requirePermission('studio');
  try {
    let cleanCategoryId = categoryId || null;

    if (cleanCategoryId) {
      const cat = await prisma.cardCategory.findUnique({
        where: { id: cleanCategoryId },
      });
      // If the category belongs to a DIFFERENT company, resolve or copy it for target company
      if (cat && cat.companyId && cat.companyId !== companyId) {
        let matchingCat = await prisma.cardCategory.findFirst({
          where: {
            OR: [
              { companyId, slug: cat.slug },
              { companyId: null, slug: cat.slug }
            ]
          }
        });

        if (!matchingCat) {
          matchingCat = await prisma.cardCategory.create({
            data: {
              name: cat.name,
              slug: cat.slug,
              color: cat.color,
              description: cat.description,
              validityUnit: cat.validityUnit,
              validityValue: cat.validityValue,
              formatId: cat.formatId,
              cardCode: cat.cardCode,
              documentTypeSlug: cat.documentTypeSlug,
              companyId,
            }
          });
        }
        cleanCategoryId = matchingCat.id;
      }
    }

    const existing = await prisma.cardTemplate.findFirst({
      where: {
        companyId,
        type,
        categoryId: cleanCategoryId,
      },
    });

    if (existing) {
      const result = await prisma.cardTemplate.update({
        where: { id: existing.id },
        data: {
          width,
          height,
          backgroundUrl: backgroundUrl || null,
          layoutConfig,
        },
      });
      revalidatePath('/dashboard', 'layout');
      return result;
    } else {
      const result = await prisma.cardTemplate.create({
        data: {
          companyId,
          type,
          categoryId: cleanCategoryId,
          width,
          height,
          backgroundUrl: backgroundUrl || null,
          layoutConfig,
        },
      });
      revalidatePath('/dashboard', 'layout');
      return result;
    }
  } catch (error: any) {
    console.warn('Error saving template:', error);
    throw new Error(`Impossible de sauvegarder le modèle de carte: ${error?.message || error}`);
  }
}

export async function getCompanyFields(companyId: string): Promise<string[]> {
  await requireUser();
  try {
    const employees = await prisma.employee.findMany({
      where: { companyId },
      take: 15,
    });

    const fieldsSet = new Set<string>();
    fieldsSet.add('Entreprise');
    fieldsSet.add('N° d\'enrôlement');
    fieldsSet.add('Identifiant unique');
    fieldsSet.add('Reçu N°');
    fieldsSet.add('Date d\'enrôlement');

    if (employees.length > 0) {
      // If employees/Excel exist, extract only the fields present in dynamicData
      for (const emp of employees) {
        if (emp.dynamicData && typeof emp.dynamicData === 'object') {
          const data = emp.dynamicData as Record<string, any>;
          Object.keys(data).forEach((key) => {
            if (key && key.trim()) {
              fieldsSet.add(key.trim());
            }
          });
        }
      }
    } else {
      // If no Excel was imported yet, suggest general placeholders so the operator can design
      fieldsSet.add('Nom');
      fieldsSet.add('Prenom');
      fieldsSet.add('Role');
      fieldsSet.add('Matricule');
    }

    return Array.from(fieldsSet);
  } catch (error) {
    console.warn('Error fetching company fields:', error);
    return ['Nom', 'Prenom', 'Role', 'Matricule', 'Entreprise'];
  }
}

export async function deleteCompany(companyId: string) {
  await requirePermission('companies_manage');
  try {
    const company = await prisma.company.findUnique({
      where: { id: companyId },
      select: { isLocked: true }
    });

    if (!company) {
      throw new Error("Entreprise introuvable");
    }

    if (company.isLocked) {
      throw new Error("Cette entreprise est verrouillée et ne peut pas être supprimée.");
    }

    const result = await prisma.company.delete({
      where: { id: companyId },
    });
    revalidatePath('/dashboard', 'layout');
    return result;
  } catch (error: any) {
    console.warn('Error deleting company:', error);
    throw new Error(error.message || 'Impossible de supprimer l\'entreprise');
  }
}

export async function toggleCompanyLock(companyId: string, isLocked: boolean) {
  await requirePermission('companies_manage');
  try {
    const result = await prisma.company.update({
      where: { id: companyId },
      data: { isLocked },
    });
    revalidatePath('/dashboard', 'layout');
    return result;
  } catch (error) {
    console.warn('Error toggling company lock:', error);
    throw new Error('Impossible de modifier le verrouillage de l\'entreprise');
  }
}

// ---- Champs importés (dynamicData) : inventaire et suppression ----

const normalizeFieldKey = (key: string) => key.trim().toLowerCase();

const isCategoryKey = (key: string) => {
  const norm = key.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  return ['categorie_id', 'category_id', 'categorie', 'category', 'cat', 'caté'].includes(norm);
};

// Collects the (normalized) fields a template element reads, either directly or through "{Champ}" placeholders
const collectTemplateFields = (layoutConfig: any): Set<string> => {
  const used = new Set<string>();
  const lists = Array.isArray(layoutConfig)
    ? [layoutConfig]
    : [layoutConfig?.recto?.elements, layoutConfig?.verso?.elements, layoutConfig?.elements];
  for (const list of lists) {
    if (!Array.isArray(list)) continue;
    for (const el of list) {
      if (typeof el?.field === 'string' && el.field.trim()) used.add(normalizeFieldKey(el.field));
      if (typeof el?.content === 'string') {
        for (const match of el.content.matchAll(/\{([^}]+)\}/g)) used.add(normalizeFieldKey(match[1]));
      }
    }
  }
  return used;
};

export interface CompanyFieldUsage {
  key: string;
  employeeCount: number;
  lockedCount: number;
  templates: string[];
  protectedReason?: string;
}

export async function getCompanyFieldUsage(companyId: string): Promise<CompanyFieldUsage[]> {
  await requireUser();
  try {
    const [employees, templates] = await Promise.all([
      prisma.employee.findMany({
        where: { companyId },
        select: { uniqueIdentifier: true, dynamicData: true, isLocked: true },
      }),
      prisma.cardTemplate.findMany({
        where: { companyId },
        select: { type: true, layoutConfig: true, category: { select: { name: true } } },
      }),
    ]);

    const fields = new Map<string, CompanyFieldUsage & { isIdentifier: boolean }>();
    for (const emp of employees) {
      const data = emp.dynamicData;
      if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
      for (const [key, value] of Object.entries(data as Record<string, any>)) {
        // Keys starting with "_" are internal settings (photo framing, etc.), not imported columns
        if (!key.trim() || key.startsWith('_')) continue;
        const norm = normalizeFieldKey(key);
        let entry = fields.get(norm);
        if (!entry) {
          entry = { key: key.trim(), employeeCount: 0, lockedCount: 0, templates: [], isIdentifier: false };
          fields.set(norm, entry);
        }
        entry.employeeCount++;
        if (emp.isLocked) entry.lockedCount++;
        if (value !== null && value !== undefined && String(value).trim() === emp.uniqueIdentifier) {
          entry.isIdentifier = true;
        }
      }
    }

    const templateFields = templates.map((t) => ({
      label: `${t.type}${t.category ? ` (${t.category.name})` : ''}`,
      used: collectTemplateFields(t.layoutConfig),
    }));

    return Array.from(fields.entries())
      .map(([norm, { isIdentifier, ...entry }]) => ({
        ...entry,
        templates: templateFields.filter((t) => t.used.has(norm)).map((t) => t.label),
        protectedReason: isIdentifier
          ? 'Identifiant unique des employés'
          : isCategoryKey(entry.key)
            ? 'Détermine la catégorie de carte'
            : undefined,
      }))
      .sort((a, b) => a.key.localeCompare(b.key, 'fr'));
  } catch (error) {
    console.warn('Error fetching company field usage:', error);
    throw new Error('Impossible de récupérer les champs de l\'entreprise');
  }
}

// Chunked transactions: atomic per chunk without holding one huge transaction on large companies
async function saveDynamicData(updates: { id: string; dynamicData: Prisma.InputJsonObject }[]) {
  const now = new Date();
  for (let i = 0; i < updates.length; i += 200) {
    await prisma.$transaction(
      updates.slice(i, i + 200).map((u) =>
        prisma.employee.update({ where: { id: u.id }, data: { dynamicData: u.dynamicData, updatedAt: now } })
      )
    );
  }
}

/** Adds a column to every unlocked employee of the company (printed badges are left as they are). */
export async function addCompanyField(companyId: string, fieldKey: string, defaultValue = '') {
  await requirePermission('companies_manage');
  await assertNotFieldMode("L'ajout d'un champ");

  const key = (fieldKey || '').trim();
  if (!key || key.length > 100 || key.startsWith('_') || /[{}]/.test(key)) {
    throw new Error('Nom de champ invalide (1 à 100 caractères, sans accolades ni « _ » au début).');
  }
  const value = String(defaultValue ?? '').trim().slice(0, 500);

  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { isLocked: true } });
  if (!company) throw new Error('Entreprise introuvable');
  if (company.isLocked) throw new Error("L'entreprise est verrouillée. Impossible d'ajouter un champ.");

  const existing = (await getCompanyFieldUsage(companyId)).find((f) => normalizeFieldKey(f.key) === normalizeFieldKey(key));
  if (existing) throw new Error(`Le champ « ${existing.key} » existe déjà.`);

  try {
    const employees = await prisma.employee.findMany({
      where: { companyId },
      select: { id: true, dynamicData: true, isLocked: true },
    });
    const updates = employees
      .filter((emp) => !emp.isLocked)
      .map((emp) => {
        const data = emp.dynamicData && typeof emp.dynamicData === 'object' && !Array.isArray(emp.dynamicData)
          ? (emp.dynamicData as Prisma.InputJsonObject)
          : {};
        return { id: emp.id, dynamicData: { ...data, [key]: value } };
      });

    await saveDynamicData(updates);
    revalidatePath('/dashboard', 'layout');
    return { success: true, updated: updates.length, skippedLocked: employees.length - updates.length };
  } catch (error) {
    console.warn('Error adding company field:', error);
    throw new Error("Impossible d'ajouter le champ");
  }
}

export async function removeCompanyField(companyId: string, fieldKey: string) {
  await requirePermission('companies_manage');
  await assertNotFieldMode('La suppression d\'un champ');

  const norm = normalizeFieldKey(fieldKey || '');
  if (!norm || norm.startsWith('_')) throw new Error('Champ invalide');

  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { isLocked: true } });
  if (!company) throw new Error('Entreprise introuvable');
  if (company.isLocked) throw new Error('L\'entreprise est verrouillée. Impossible de supprimer un champ.');

  // Re-check protections server-side: the client list may be stale
  const usage = (await getCompanyFieldUsage(companyId)).find((f) => normalizeFieldKey(f.key) === norm);
  if (!usage) return { success: true, updated: 0, skippedLocked: 0 };
  if (usage.protectedReason) {
    throw new Error(`Le champ « ${usage.key} » ne peut pas être supprimé : ${usage.protectedReason.toLowerCase()}.`);
  }

  try {
    const employees = await prisma.employee.findMany({
      where: { companyId, isLocked: false },
      select: { id: true, dynamicData: true },
    });

    const updates = employees.flatMap((emp) => {
      const data = emp.dynamicData;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
      const keys = Object.keys(data).filter((k) => normalizeFieldKey(k) === norm);
      if (keys.length === 0) return [];
      const next = { ...(data as Record<string, any>) };
      keys.forEach((k) => delete next[k]);
      return [{ id: emp.id, dynamicData: next }];
    });

    await saveDynamicData(updates);
    revalidatePath('/dashboard', 'layout');
    return { success: true, updated: updates.length, skippedLocked: usage.lockedCount };
  } catch (error) {
    console.warn('Error removing company field:', error);
    throw new Error('Impossible de supprimer le champ');
  }
}
