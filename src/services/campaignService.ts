import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../firestoreErrors';
import {
  Campaign,
  CampaignFormDraft,
  CAMPAIGN_ID_REGEX,
  createSample20036233Draft,
  normalizeDraftForFirestore,
} from '../types/campaign';

const CAMPAIGNS_COLLECTION = 'campaigns';

export async function getPublicCampaign(campaignId: string): Promise<Campaign | null> {
  const cleanId = campaignId.trim();
  if (!CAMPAIGN_ID_REGEX.test(cleanId)) {
    return null;
  }
  const path = `${CAMPAIGNS_COLLECTION}/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, CAMPAIGNS_COLLECTION, cleanId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Campaign, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function recordPublicPageView(
  campaignId: string,
  hasFbclid: boolean
): Promise<void> {
  const cleanId = campaignId.trim();
  if (!CAMPAIGN_ID_REGEX.test(cleanId)) return;
  const path = `${CAMPAIGNS_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(
      doc(db, CAMPAIGNS_COLLECTION, cleanId),
      hasFbclid
        ? { views: increment(1), fbclidHits: increment(1) }
        : { views: increment(1) }
    );
  } catch (error) {
    console.warn('Could not record public view:', path, error);
  }
}

export async function recordPublicCtaClick(campaignId: string): Promise<void> {
  const cleanId = campaignId.trim();
  if (!CAMPAIGN_ID_REGEX.test(cleanId)) return;
  const path = `${CAMPAIGNS_COLLECTION}/${cleanId}`;
  try {
    await updateDoc(doc(db, CAMPAIGNS_COLLECTION, cleanId), {
      clicks: increment(1),
    });
  } catch (error) {
    console.warn('Could not record public click:', path, error);
  }
}

export function subscribeUserCampaigns(
  uid: string,
  email: string | null | undefined,
  onData: (campaigns: Campaign[]) => void,
  onError?: (err: Error) => void
): () => void {
  const isBootstrappedAdmin = email === 'k9258479@gmail.com';
  const q = isBootstrappedAdmin
    ? query(collection(db, CAMPAIGNS_COLLECTION), limit(50))
    : query(collection(db, CAMPAIGNS_COLLECTION), where('ownerId', '==', uid), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Campaign[] = snapshot.docs.map((docSnap) => ({
        id: docSnap.id,
        ...(docSnap.data() as Omit<Campaign, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, CAMPAIGNS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped);
        }
      }
    }
  );
}

export async function saveCampaign(
  draft: CampaignFormDraft,
  ownerId: string,
  isEditingExisting: boolean
): Promise<string> {
  const slug = draft.slug.trim();
  if (!CAMPAIGN_ID_REGEX.test(slug)) {
    throw new Error('Link Slug / ID must be 1–64 letters, numbers, hyphens, or underscores.');
  }

  const normalized = normalizeDraftForFirestore(draft);
  const ref = doc(db, CAMPAIGNS_COLLECTION, slug);
  const path = `${CAMPAIGNS_COLLECTION}/${slug}`;

  try {
    if (isEditingExisting) {
      await updateDoc(ref, {
        ...normalized,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        throw new Error(`Link ID "${slug}" already exists. Please choose another ID.`);
      }
      await setDoc(ref, {
        ownerId,
        ...normalized,
        views: 0,
        clicks: 0,
        fbclidHits: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return slug;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(
      error,
      isEditingExisting ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function createSampleCampaign20036233(ownerId: string): Promise<string> {
  const sampleDraft = createSample20036233Draft();
  const normalized = normalizeDraftForFirestore(sampleDraft);
  const ref = doc(db, CAMPAIGNS_COLLECTION, '20036233');
  const path = `${CAMPAIGNS_COLLECTION}/20036233`;

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        ...normalized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId,
        ...normalized,
        views: 0,
        clicks: 0,
        fbclidHits: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return '20036233';
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteCampaign(campaignId: string): Promise<void> {
  const cleanId = campaignId.trim();
  const path = `${CAMPAIGNS_COLLECTION}/${cleanId}`;
  try {
    await deleteDoc(doc(db, CAMPAIGNS_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
