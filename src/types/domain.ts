/**
 * Contrats TypeScript du domaine PortVerif, alignés sur ARCHITECTURE.md
 * et les règles de sécurité Cloud Firestore (firestore.rules).
 */

/**
 * Interface structurelle compatible avec les Timestamp du SDK client
 * (`firebase/firestore`) et du SDK serveur (`firebase-admin/firestore`),
 * sans créer de dépendance croisée entre client et serveur.
 */
export interface FirestoreTimestamp {
  readonly seconds: number;
  readonly nanoseconds: number;
  toDate(): Date;
  toMillis(): number;
}

export type WithId<T> = T & {
  readonly id: string;
};

export const COLLECTIONS = {
  ports: 'ports',
  users: 'users',
  boats: 'boats',
  privateAccess: 'private_access',
  inspections: 'inspections',
  amendments: 'amendments',
  quotes: 'quotes',
  auditLogs: 'audit_logs',
} as const;

export type RootCollectionName =
  | typeof COLLECTIONS.ports
  | typeof COLLECTIONS.users
  | typeof COLLECTIONS.boats
  | typeof COLLECTIONS.inspections
  | typeof COLLECTIONS.quotes
  | typeof COLLECTIONS.auditLogs;

export type SubcollectionName =
  | typeof COLLECTIONS.privateAccess
  | typeof COLLECTIONS.amendments;

/**
 * Rôles gérés exclusivement via Firebase Auth Custom Claims (`token.role`).
 * Ne jamais stocker de champ `role` dans `users/{uid}`.
 */
export type UserRole = 'admin' | 'operator' | 'owner';

export interface CustomUserClaims {
  role?: UserRole;
}

export type SupportedLocale = 'fr' | 'en';
export type PreferredChannel = 'email' | 'whatsapp' | 'sms';

// =============================================================================
// 1. Collection `ports/{portId}` — Catalogue public SEO
// =============================================================================

export type CorePortSlug =
  | 'port-vauban-antibes'
  | 'port-gallice-juan-les-pins'
  | 'marina-baie-des-anges'
  | 'port-saint-laurent-du-var'
  | 'port-lympia-nice';

export interface Port {
  slug: string;
  name: string;
  city: string;
  postalCode: string;
  active: boolean;
  description?: string;
  createdAt?: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

// =============================================================================
// 2. Collection `users/{userId}` — Profils utilisateurs
// =============================================================================

export interface UserProfile {
  email: string;
  displayName: string;
  phone: string;
  preferredChannel: PreferredChannel;
  locale: SupportedLocale;
  createdAt: FirestoreTimestamp;
  updatedAt: FirestoreTimestamp;
}

// =============================================================================
// 3. Collection `boats/{boatId}` & sous-collection `private_access/{secretDoc}`
// =============================================================================

export type BoatType = 'sailboat' | 'motorboat' | 'catamaran' | 'rib' | 'other';

export interface Boat {
  ownerId: string;
  name: string;
  model: string;
  boatType: BoatType;
  lengthMeters: number;
  portId: string;
  berthZone?: string;
  planTier?: string;
  active: boolean;
  createdAt: FirestoreTimestamp;
  updatedAt: FirestoreTimestamp;
}

export interface PrivateAccessSecrets {
  berthNumber: string;
  pontoonCode?: string;
  keyCustodyRef?: string;
  alarmNotes?: string;
  updatedAt: FirestoreTimestamp;
  updatedBy: string;
}

// =============================================================================
// 4. Collection `inspections/{inspectionId}` & sous-collection `amendments`
// =============================================================================

export type InspectionType = 'routine' | 'bms_pre' | 'bms_post' | 'adhoc';
export type InspectionStatus = 'draft' | 'published' | 'archived';
export type InspectionOverallStatus = 'ok' | 'watch' | 'urgent';
export type ChecklistItemState = 'ok' | 'watch' | 'urgent' | 'na';

export type InspectionChecklistKey =
  | 'mooringLines'
  | 'fenders'
  | 'bilge'
  | 'seacocks'
  | 'shorePower'
  | 'batteries'
  | 'ventilation'
  | 'deckSecurity';

export interface ChecklistItem {
  state: ChecklistItemState;
  note?: string;
}

export interface InspectionPhoto {
  storagePath: string;
  category?: InspectionChecklistKey | 'general';
  caption?: string;
  takenAt?: FirestoreTimestamp;
  width?: number;
  height?: number;
}

export interface Inspection {
  boatId: string;
  ownerId: string;
  portId: string;
  operatorId: string;
  type: InspectionType;
  status: InspectionStatus;
  overallStatus: InspectionOverallStatus;
  checklist: Record<string, ChecklistItem>;
  photos: InspectionPhoto[];
  summary: string;
  publishedAt?: FirestoreTimestamp;
  createdAt: FirestoreTimestamp;
  updatedAt: FirestoreTimestamp;
}

export interface InspectionAmendment {
  authorId: string;
  reason: string;
  note: string;
  createdAt: FirestoreTimestamp;
}

// =============================================================================
// 5. Collection `quotes/{quoteId}` — Demandes de devis (création serveur)
// =============================================================================

export type QuoteFrequency = 'mensuel' | 'bimensuel' | 'hebdomadaire' | 'ponctuel_bms';
export type QuoteStatus =
  | 'new'
  | 'contacted'
  | 'quoted'
  | 'accepted'
  | 'declined'
  | 'archived';

export interface Quote {
  fullName: string;
  email: string;
  phone: string;
  portId: string;
  boatLengthMeters: number;
  desiredFrequency: QuoteFrequency;
  locale?: SupportedLocale;
  boatName?: string;
  boatType?: BoatType;
  message?: string;
  status: QuoteStatus;
  consentRgpdAt: FirestoreTimestamp;
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

// =============================================================================
// 6. Collection `audit_logs/{logId}` — Journal d'audit serveur (append-only)
// =============================================================================

export type AuditAction =
  | 'READ_PRIVATE_ACCESS'
  | 'UPDATE_PRIVATE_ACCESS'
  | 'SET_CUSTOM_CLAIMS'
  | 'ARCHIVE_INSPECTION'
  | 'CREATE_AMENDMENT'
  | 'CREATE_QUOTE'
  | 'PURGE_USER_DATA';

export type AuditLogMetadataValue = string | number | boolean | null;

export interface AuditLog {
  actorId: string;
  action: AuditAction;
  targetPath: string;
  metadata?: Record<string, AuditLogMetadataValue>;
  createdAt: FirestoreTimestamp;
}
