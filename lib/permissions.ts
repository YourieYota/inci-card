// Fichier de constantes partagées côté client ET serveur
// Ne PAS marquer 'use server' ici

export const PERMISSION_KEYS = [
  { key: 'dashboard',        label: 'Tableau de bord',               category: 'Navigation' },
  { key: 'companies_view',   label: 'Voir les entreprises',           category: 'Entreprises' },
  { key: 'companies_manage', label: 'Créer / modifier entreprises',   category: 'Entreprises' },
  { key: 'employees',        label: 'Enrôlement des employés',        category: 'Employés' },
  { key: 'print',            label: 'Impression de badges',           category: 'Employés' },
  { key: 'studio',           label: 'Studio (création de modèles)',   category: 'Design' },
  { key: 'settings',         label: 'Modifier son profil',            category: 'Compte' },
  { key: 'accounts',         label: 'Gérer les comptes utilisateurs', category: 'Administration' },
  { key: 'roles',            label: 'Gérer les rôles & permissions',  category: 'Administration' },
  { key: 'system',           label: 'Accès complet au système',       category: 'Administration' },
];

export type PermissionKey = typeof PERMISSION_KEYS[number]['key'];

// --- System roles default permissions -----------------------------------------
export const SYSTEM_ROLES = [
  {
    name: 'Administrateur',
    slug: 'ADMIN',
    description: 'Contrôle total sur toutes les fonctionnalités du système.',
    color: '#f43f5e',
    isSystem: true,
    permissions: {
      dashboard: true, companies_view: true, companies_manage: true,
      employees: true, print: true, studio: true, settings: true,
      accounts: true, roles: true, system: true,
    },
  },
  {
    name: 'Designer',
    slug: 'DESIGNER',
    description: 'Accès au studio de création de modèles de badges.',
    color: '#6366f1',
    isSystem: true,
    permissions: {
      dashboard: true, companies_view: true, companies_manage: true,
      employees: false, print: false, studio: true, settings: true,
      accounts: false, roles: false, system: false,
    },
  },
  {
    name: 'Opérateur',
    slug: 'OPERATEUR',
    description: "Accès à l'enrôlement et à l'impression des badges.",
    color: '#64748b',
    isSystem: true,
    permissions: {
      dashboard: true, companies_view: true, companies_manage: false,
      employees: true, print: true, studio: false, settings: true,
      accounts: false, roles: false, system: false,
    },
  },
];
