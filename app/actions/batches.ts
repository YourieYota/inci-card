'use server';
import { requirePermission, requireUser } from '@/lib/authz';

import { prisma } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { assertNotFieldMode } from '@/lib/fieldMode';

export async function getDeliveryBatches(companyId?: string) {
  await requireUser();
  try {
    const where = companyId ? { companyId } : {};
    return await prisma.deliveryBatch.findMany({
      where,
      include: {
        company: {
          select: { name: true }
        },
        _count: {
          select: { employees: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
  } catch (error) {
    console.warn('Error fetching delivery batches:', error);
    throw new Error("Impossible de récupérer les lots d'expédition");
  }
}

export async function createDeliveryBatch({ companyId, employeeIds, cardDocumentTypeSlug }: { companyId: string, employeeIds: string[], cardDocumentTypeSlug?: string }) {
  await requirePermission('employees', 'print');
  await assertNotFieldMode("La création d'un lot d'expédition");
  if (!employeeIds.length) throw new Error('Aucun employé sélectionné');
  
  try {
    const timestamp = Date.now().toString().slice(-6);
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new Error('Entreprise introuvable');
    
    // Create a readable batch number like LOT-ACME-123456
    const batchNumber = `LOT-${company.name.substring(0, 4).toUpperCase()}-${timestamp}`;

    const batch = await prisma.deliveryBatch.create({
      data: {
        batchNumber,
        companyId,
        status: 'PREPARE',
        cardDocumentTypeSlug: cardDocumentTypeSlug || null,
      }
    });

    await prisma.$executeRawUnsafe(
      `UPDATE "Employee" SET "deliveryBatchId" = $1 WHERE id = ANY($2)`,
      batch.id,
      employeeIds
    );
    
    revalidatePath('/dashboard/delivery-batches');
    return batch;
  } catch (error) {
    console.warn('Error creating delivery batch:', error);
    throw new Error("Impossible de créer le lot d'expédition");
  }
}

export async function updateBatchStatus(batchId: string, status: string) {
  await requirePermission('employees', 'print');
  try {
    const data: any = { status };
    if (status === 'EN_TRANSIT') {
      data.shippedAt = new Date();
    } else if (status === 'LIVRE') {
      data.deliveredAt = new Date();
    }
    
    const batch = await prisma.deliveryBatch.update({
      where: { id: batchId },
      data
    });
    
    revalidatePath('/dashboard/delivery-batches');
    return batch;
  } catch (error) {
    console.warn('Error updating batch status:', error);
    throw new Error('Impossible de mettre à jour le statut du lot');
  }
}

export async function getPrintQueue(companyId?: string) {
  await requireUser();
  try {
    // A card is ready to print if it has a photo, status is PHOTO_VALIDEE or REIMPRESSION,
    // and the badge is not blocked
    const where: any = {
      photoUrl: { not: null },
      isBlocked: false,
      status: { in: ['PHOTO_VALIDEE', 'REIMPRESSION'] },
    };
    if (companyId) {
      where.companyId = companyId;
    }
    
    return await prisma.employee.findMany({
      where,
      include: {
        company: {
          select: { name: true }
        }
      },
      orderBy: { createdAt: 'asc' }
    });
  } catch (error) {
    console.warn('Error fetching print queue:', error);
    throw new Error('Impossible de récupérer la file d\'impression');
  }
}

export async function markAsPrinted(employeeIds: string[], templateType?: string, categoryId?: string, physicalTypeId?: string) {
  await requirePermission('employees', 'print');
  if (!employeeIds.length) return;
  try {
    // Use the new confirmPrint workflow if available
    const { confirmPrint } = await import('@/app/actions/employees');
    const result = await confirmPrint(
      employeeIds,
      templateType || 'BADGE',
      categoryId,
      physicalTypeId
    );
    revalidatePath('/dashboard/print-queue');
    revalidatePath('/dashboard/delivery-batches');
    return result;
  } catch (error) {
    console.warn('Error marking as printed:', error);
    throw new Error('Impossible de marquer les cartes comme imprimées');
  }
}

export async function getUnassignedPrintedEmployees(companyId: string) {
  await requireUser();
  try {
    const employees = await prisma.employee.findMany({
      where: {
        companyId,
        status: { in: ['IMPRIME', 'REIMPRIME'] },
      },
      include: {
        deliveryBatch: {
          select: { id: true, createdAt: true }
        },
        company: {
          select: { name: true }
        },
        printJobs: {
          where: {
            cardNumber: { not: 'REIMPRESSION_DEMANDEE' },
            templateType: { not: 'DEBLOCAGE' }
          },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { printedAt: 'desc' }
    });

    // Filter to employees that are unassigned or whose current batch was created before their latest print (reprint)
    return employees.filter(emp => {
      // 1. If not attached to any delivery batch, it's unassigned and available
      if (!emp.deliveryBatchId || !emp.deliveryBatch) return true;

      // 2. If status is REIMPRIME (or has a reprint job), check if batch was created BEFORE the latest print date (printedAt)
      if (emp.status === 'REIMPRIME' && emp.printedAt) {
        const lastPrintTime = new Date(emp.printedAt).getTime();
        const batchTime = new Date(emp.deliveryBatch.createdAt).getTime();
        if (lastPrintTime > batchTime) {
          return true;
        }
      }

      return false;
    });
  } catch (error) {
    console.warn('Error fetching unassigned printed employees:', error);
    throw new Error('Impossible de récupérer les employés imprimés non assignés');
  }
}

export async function getBatchEmployees(batchId: string) {
  await requireUser();
  try {
    return await prisma.employee.findMany({
      where: { deliveryBatchId: batchId },
      include: {
        deliveryBatch: {
          select: { id: true, createdAt: true }
        },
        company: {
          select: { name: true }
        },
        printJobs: {
          where: {
            cardNumber: { not: 'REIMPRESSION_DEMANDEE' },
            templateType: { not: 'DEBLOCAGE' }
          },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { uniqueIdentifier: 'asc' }
    });
  } catch (error) {
    console.warn('Error fetching batch employees:', error);
    throw new Error('Impossible de récupérer les employés du lot');
  }
}

export async function deleteDeliveryBatch(batchId: string) {
  await requirePermission('employees', 'print');
  try {
    await prisma.deliveryBatch.delete({
      where: { id: batchId }
    });
    revalidatePath('/dashboard/delivery-batches');
  } catch (error) {
    console.warn('Error deleting delivery batch:', error);
    throw new Error("Impossible de supprimer le lot d'expédition");
  }
}

export async function updateDeliveryBatch(batchId: string, customBatchNumber: string, employeeIds: string[], cardDocumentTypeSlug?: string) {
  await requirePermission('employees', 'print');
  await assertNotFieldMode("La modification d'un lot d'expédition");
  if (!employeeIds.length) throw new Error('Aucun employé sélectionné');
  
  try {
    // We update the batch number, and set the new list of employees
    const updateData: any = { batchNumber: customBatchNumber };
    if (cardDocumentTypeSlug !== undefined) {
      updateData.cardDocumentTypeSlug = cardDocumentTypeSlug || null;
    }
    const batch = await prisma.deliveryBatch.update({
      where: { id: batchId },
      data: updateData
    });
    
    // Break previous employee connections using raw SQL to bypass transactions
    await prisma.$executeRawUnsafe(
      `UPDATE "Employee" SET "deliveryBatchId" = NULL WHERE "deliveryBatchId" = $1`,
      batchId
    );
    
    // Establish new employee connections using raw SQL to bypass transactions
    await prisma.$executeRawUnsafe(
      `UPDATE "Employee" SET "deliveryBatchId" = $1 WHERE id = ANY($2)`,
      batchId,
      employeeIds
    );
    
    revalidatePath('/dashboard/delivery-batches');
    return batch;
  } catch (error) {
    console.warn('Error updating delivery batch:', error);
    throw new Error("Impossible de mettre à jour le lot d'expédition");
  }
}

export async function uploadDeliveryBatchProof(
  batchId: string,
  proofBase64: string,
  proofName: string,
  proofType: string
) {
  await requirePermission('employees', 'print');
  try {
    const batch = await prisma.deliveryBatch.update({
      where: { id: batchId },
      data: {
        signedProof: proofBase64,
        signedProofName: proofName,
        signedProofType: proofType,
      },
    });
    revalidatePath('/dashboard/delivery-batches');
    return batch;
  } catch (error: any) {
    console.warn('Error uploading delivery batch proof:', error);
    throw new Error(error.message || "Impossible de charger la preuve du bon de livraison");
  }
}
