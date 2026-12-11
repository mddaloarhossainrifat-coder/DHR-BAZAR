import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AdminUser,
  AllSettings,
  Banner,
  BuilderConfig,
  BuilderSectionBlock,
  Category,
  Coupon,
  PopupCampaign,
  RecycleBinItem,
  RecycleBinItemType,
  SiteConfigSnapshot,
  SiteVersionSnapshot,
  VersionControlState,
} from '../types';
import { DEFAULT_BUILDER_CONFIG, DEFAULT_SETTINGS } from '../data/initialData';
import { broadcastCustomizationPublished } from '../utils/customizationSync';

const MAX_VERSIONS = 25;

/**
 * Recursively strips `undefined` properties so Firestore never rejects payloads.
 */
export function stripUndefined<T>(input: T): T {
  if (input === null || input === undefined) {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (typeof input === 'object') {
    const proto = Object.getPrototypeOf(input);
    if (proto !== null && proto !== Object.prototype) {
      return input;
    }
    const out: Record<string, unknown> = {};
    Object.entries(input as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return input;
}

export function extractVisualSnapshot(settings: AllSettings): SiteConfigSnapshot {
  return stripUndefined({
    logo: settings.logo || DEFAULT_SETTINGS.logo,
    website: settings.website || DEFAULT_SETTINGS.website,
    theme: settings.theme || DEFAULT_SETTINGS.theme,
    footer: settings.footer || DEFAULT_SETTINGS.footer,
    contact: settings.contact || DEFAULT_SETTINGS.contact,
    sections: settings.sections || DEFAULT_SETTINGS.sections || [],
    navigation: settings.navigation || DEFAULT_SETTINGS.navigation!,
    promotions: settings.promotions || DEFAULT_SETTINGS.promotions!,
    announcement: settings.announcement || DEFAULT_SETTINGS.announcement!,
    animations: settings.animations || DEFAULT_SETTINGS.animations,
    builderPublished: settings.builderPublished || DEFAULT_BUILDER_CONFIG,
    menuDesign: settings.menuDesign || DEFAULT_SETTINGS.menuDesign!,
    interactiveExperience: settings.interactiveExperience || DEFAULT_SETTINGS.interactiveExperience!,
    loadingExperience: settings.loadingExperience || DEFAULT_SETTINGS.loadingExperience!,
    layoutSize: settings.layoutSize || DEFAULT_SETTINGS.layoutSize!,
  });
}

export function subscribeSiteVersions(
  onData: (versions: SiteVersionSnapshot[]) => void
) {
  return onSnapshot(
    collection(db, 'siteVersions'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SiteVersionSnapshot)
        .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
      onData(list);
    },
    (error) => {
      console.warn('Site versions snapshot warning:', error.message);
    }
  );
}

export function subscribeRecycleBin(
  onData: (items: RecycleBinItem[]) => void
) {
  return onSnapshot(
    collection(db, 'recycleBin'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as RecycleBinItem)
        .sort((a, b) => (b.deletedAtIso || '').localeCompare(a.deletedAtIso || ''));
      onData(list);
    },
    (error) => {
      console.warn('Recycle bin snapshot warning:', error.message);
    }
  );
}

export async function recordGlobalVersion(params: {
  nextSettings: AllSettings;
  previousSettings?: AllSettings;
  actor: Pick<AdminUser, 'uid' | 'name'> | null;
  actionLabelBn: string;
  actionLabelEn: string;
  module: string;
}): Promise<VersionControlState | null> {
  const uid = auth.currentUser?.uid || params.actor?.uid;
  if (!uid) return null;

  const actorName = (params.actor?.name || auth.currentUser?.displayName || 'Admin').slice(0, 120);
  const vc = params.nextSettings.versionControl || {
    activeIndex: -1,
    activeVersionId: '',
    versionIds: [],
  };
  const existingIds = Array.isArray(vc.versionIds) ? vc.versionIds : [];
  const activeIdx =
    typeof vc.activeIndex === 'number' && vc.activeIndex >= 0 && vc.activeIndex < existingIds.length
      ? vc.activeIndex
      : existingIds.length - 1;

  const batch = writeBatch(db);
  const now = Date.now();
  let keptIds = existingIds.slice(0, activeIdx + 1);
  const droppedIds = existingIds.slice(activeIdx + 1);

  // If this is the very first tracked change, record a baseline version first so Undo works immediately
  if (keptIds.length === 0 && params.previousSettings) {
    const baseId = `ver-${now - 1}-${Math.random().toString(36).slice(2, 6)}`;
    const baseDoc: SiteVersionSnapshot = {
      id: baseId,
      orderIndex: now - 1,
      actionLabelBn: 'পূর্ববর্তী প্রাথমিক অবস্থা',
      actionLabelEn: 'Initial baseline state',
      module: params.module.slice(0, 64),
      actorUid: uid,
      actorName,
      createdAtIso: new Date(now - 1).toISOString(),
      snapshot: extractVisualSnapshot(params.previousSettings),
      createdAt: serverTimestamp(),
    };
    batch.set(doc(db, 'siteVersions', baseId), baseDoc);
    keptIds.push(baseId);
  }

  const newId = `ver-${now}-${Math.random().toString(36).slice(2, 6)}`;
  const nextDoc: SiteVersionSnapshot = {
    id: newId,
    orderIndex: now,
    actionLabelBn: params.actionLabelBn.slice(0, 160),
    actionLabelEn: params.actionLabelEn.slice(0, 160),
    module: params.module.slice(0, 64),
    actorUid: uid,
    actorName,
    createdAtIso: new Date(now).toISOString(),
    snapshot: extractVisualSnapshot(params.nextSettings),
    createdAt: serverTimestamp(),
  };
  batch.set(doc(db, 'siteVersions', newId), nextDoc);
  keptIds.push(newId);

  if (keptIds.length > MAX_VERSIONS) {
    const overflow = keptIds.slice(0, keptIds.length - MAX_VERSIONS);
    droppedIds.push(...overflow);
    keptIds = keptIds.slice(keptIds.length - MAX_VERSIONS);
  }

  droppedIds.forEach((dropId) => {
    if (dropId) {
      batch.delete(doc(db, 'siteVersions', dropId));
    }
  });

  const nextVersionControl: VersionControlState = {
    activeIndex: keptIds.length - 1,
    activeVersionId: newId,
    versionIds: keptIds,
    updatedAtIso: new Date(now).toISOString(),
  };

  batch.set(doc(db, 'settings', 'versionControl'), {
    key: 'versionControl',
    data: nextVersionControl,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return nextVersionControl;
  } catch (err) {
    console.warn('Version history commit warning:', err instanceof Error ? err.message : err);
    return null;
  }
}

export async function applySiteSnapshot(
  snapshot: SiteConfigSnapshot,
  nextVersionControl?: VersionControlState
) {
  const cleanSnap = stripUndefined(snapshot);
  const batch = writeBatch(db);

  const settingsEntries: [string, unknown][] = [
    ['logo', cleanSnap.logo],
    ['website', cleanSnap.website],
    ['theme', cleanSnap.theme],
    ['footer', cleanSnap.footer],
    ['contact', cleanSnap.contact],
    ['sections', cleanSnap.sections],
    ['navigation', cleanSnap.navigation],
    ['promotions', cleanSnap.promotions],
    ['announcement', cleanSnap.announcement],
    ['animations', cleanSnap.animations],
    ['builderPublished', cleanSnap.builderPublished],
    ['builderDraft', cleanSnap.builderPublished],
    ['menuDesign', cleanSnap.menuDesign],
    ['interactiveExperience', cleanSnap.interactiveExperience],
    ['loadingExperience', cleanSnap.loadingExperience],
    ['layoutSize', cleanSnap.layoutSize],
    ['visualDraft', {}],
  ];

  settingsEntries.forEach(([key, data]) => {
    if (data !== undefined) {
      batch.set(doc(db, 'settings', key), {
        key,
        data,
        updatedAt: serverTimestamp(),
      });
    }
  });

  if (nextVersionControl) {
    batch.set(doc(db, 'settings', 'versionControl'), {
      key: 'versionControl',
      data: stripUndefined(nextVersionControl),
      updatedAt: serverTimestamp(),
    });
  }

  const nowIso = new Date().toISOString();
  const versionStamp = `restore-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  batch.set(doc(db, 'settings', 'publishMeta'), {
    key: 'publishMeta',
    data: {
      lastPublishedAtIso: nowIso,
      lastPublishedBy: auth.currentUser?.displayName || 'Admin',
      publishedVersionId: nextVersionControl?.activeVersionId || versionStamp,
      publishedCount: Date.now(),
    },
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    broadcastCustomizationPublished({
      versionId: nextVersionControl?.activeVersionId || versionStamp,
      publishedAtIso: nowIso,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/versionControl');
  }
}

export async function performGlobalUndo(
  versions: SiteVersionSnapshot[],
  versionControl?: VersionControlState
): Promise<SiteVersionSnapshot | null> {
  const ids = versionControl?.versionIds || versions.map((v) => v.id);
  if (ids.length < 2) return null;

  const currIdx =
    typeof versionControl?.activeIndex === 'number' &&
    versionControl.activeIndex >= 0 &&
    versionControl.activeIndex < ids.length
      ? versionControl.activeIndex
      : ids.length - 1;

  if (currIdx <= 0) return null;

  const targetIdx = currIdx - 1;
  const targetId = ids[targetIdx];
  const targetVersion = versions.find((v) => v.id === targetId);
  if (!targetVersion) return null;

  await applySiteSnapshot(targetVersion.snapshot, {
    activeIndex: targetIdx,
    activeVersionId: targetVersion.id,
    versionIds: ids,
    updatedAtIso: new Date().toISOString(),
  });
  return targetVersion;
}

export async function performGlobalRedo(
  versions: SiteVersionSnapshot[],
  versionControl?: VersionControlState
): Promise<SiteVersionSnapshot | null> {
  const ids = versionControl?.versionIds || versions.map((v) => v.id);
  if (ids.length < 2) return null;

  const currIdx =
    typeof versionControl?.activeIndex === 'number' &&
    versionControl.activeIndex >= 0 &&
    versionControl.activeIndex < ids.length
      ? versionControl.activeIndex
      : ids.length - 1;

  if (currIdx >= ids.length - 1) return null;

  const targetIdx = currIdx + 1;
  const targetId = ids[targetIdx];
  const targetVersion = versions.find((v) => v.id === targetId);
  if (!targetVersion) return null;

  await applySiteSnapshot(targetVersion.snapshot, {
    activeIndex: targetIdx,
    activeVersionId: targetVersion.id,
    versionIds: ids,
    updatedAtIso: new Date().toISOString(),
  });
  return targetVersion;
}

export async function restoreVersionById(params: {
  targetVersion: SiteVersionSnapshot;
  currentSettings: AllSettings;
  actor: Pick<AdminUser, 'uid' | 'name'> | null;
}) {
  const { targetVersion, currentSettings, actor } = params;
  await applySiteSnapshot(targetVersion.snapshot);
  const restoredSettings: AllSettings = {
    ...currentSettings,
    ...targetVersion.snapshot,
    builderDraft: targetVersion.snapshot.builderPublished,
    visualDraft: {},
  };
  await recordGlobalVersion({
    nextSettings: restoredSettings,
    previousSettings: currentSettings,
    actor,
    actionLabelBn: `সংস্করণ পুনরুদ্ধার: ${targetVersion.actionLabelBn}`,
    actionLabelEn: `Restored version: ${targetVersion.actionLabelEn}`,
    module: 'history',
  });
}

export async function moveToRecycleBin(params: {
  itemType: RecycleBinItemType;
  originalId: string;
  titleEn: string;
  titleBn: string;
  deletedBy: string;
  payload: Record<string, unknown>;
}) {
  const id = `rb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const docPayload: RecycleBinItem = {
    id,
    itemType: params.itemType,
    originalId: (params.originalId || id).slice(0, 128),
    titleEn: (params.titleEn || 'Deleted Item').slice(0, 200),
    titleBn: (params.titleBn || params.titleEn || 'মুছে ফেলা আইটেম').slice(0, 200),
    deletedBy: (params.deletedBy || 'Admin').slice(0, 120),
    deletedAtIso: new Date().toISOString(),
    payload: stripUndefined(params.payload),
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'recycleBin', id), docPayload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `recycleBin/${id}`);
  }
}

export async function restoreRecycleBinItem(
  item: RecycleBinItem,
  currentSettings: AllSettings
): Promise<void> {
  try {
    if (item.itemType === 'banner') {
      const bannerPayload = stripUndefined(item.payload as unknown as Banner);
      await setDoc(doc(db, 'banners', bannerPayload.id || item.originalId), bannerPayload);
    } else if (item.itemType === 'category') {
      const catPayload = stripUndefined(item.payload as unknown as Category);
      await setDoc(doc(db, 'categories', catPayload.id || item.originalId), catPayload);
    } else if (item.itemType === 'coupon') {
      const couponPayload = stripUndefined(item.payload as unknown as Coupon);
      await setDoc(doc(db, 'coupons', couponPayload.id || item.originalId), couponPayload);
    } else if (item.itemType === 'popup') {
      const popupPayload = stripUndefined(item.payload as unknown as PopupCampaign);
      const existing = currentSettings.popups?.campaigns || [];
      const filtered = existing.filter((c) => c.id !== popupPayload.id);
      await setDoc(doc(db, 'settings', 'popups'), {
        key: 'popups',
        data: { campaigns: [popupPayload, ...filtered] },
        updatedAt: serverTimestamp(),
      });
    } else if (item.itemType === 'builderSection') {
      const secPayload = stripUndefined(item.payload as unknown as BuilderSectionBlock);
      const draft: BuilderConfig = currentSettings.builderDraft || DEFAULT_BUILDER_CONFIG;
      const withoutDup = draft.sections.filter((s) => s.id !== secPayload.id);
      const nextSections = [...withoutDup, secPayload]
        .sort((a, b) => a.order - b.order)
        .map((s, idx) => ({ ...s, order: idx + 1 }));
      await setDoc(doc(db, 'settings', 'builderDraft'), {
        key: 'builderDraft',
        data: {
          ...draft,
          sections: nextSections,
          updatedAtIso: new Date().toISOString(),
        },
        updatedAt: serverTimestamp(),
      });
    } else if (item.itemType === 'siteSnapshot') {
      await applySiteSnapshot(item.payload as unknown as SiteConfigSnapshot);
    }

    await deleteDoc(doc(db, 'recycleBin', item.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `recycleBin/${item.id}`);
  }
}

export async function permanentlyDeleteRecycleBinItem(itemId: string): Promise<void> {
  const path = `recycleBin/${itemId}`;
  try {
    await deleteDoc(doc(db, 'recycleBin', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
