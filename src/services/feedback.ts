import { prisma } from '../lib/prisma.js';
import { FOLLOW_UP_DELAY_DAYS, DIAGNOSIS_DEDUP_HOURS } from '../lib/constants.js';
import type { Prisma } from '@prisma/client';

export interface FeedbackResponse {
  message: string;
  escalateToAgent: boolean;
}

export async function createDiagnosisEvent(
  profileId: string,
  conversationId: string,
  diagnosisText: string,
  sourceType: 'photo' | 'text' = 'text',
  regionId?: string | null,
): Promise<string | null> {
  // Dedup: skip if a recent event exists for this profile+conversation
  const cutoff = new Date();
  cutoff.setHours(cutoff.getHours() - DIAGNOSIS_DEDUP_HOURS);

  const existing = await prisma.diagnosisEvent.findFirst({
    where: {
      profileId,
      conversationId,
      createdAt: { gte: cutoff },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existing) return null;

  const followUpAt = new Date();
  followUpAt.setDate(followUpAt.getDate() + FOLLOW_UP_DELAY_DAYS);

  const event = await prisma.diagnosisEvent.create({
    data: {
      profileId,
      conversationId,
      diagnosisText,
      sourceType,
      followUpAt,
      regionId: regionId ?? null,
    },
  });

  return event.id;
}

// Which diagnosis a feedback button answers. Buttons sent since shared-phone
// support carry the event id; older ones in chat history do not.
export interface FeedbackTarget {
  // Set for the immediate buttons under a diagnosis; absent for the follow-up.
  conversationId?: string;
  // The event id from the button, and the replying phone's account — the event
  // must belong to one of its profiles, whichever is active now.
  eventRef?: { eventId: string; accountId: string };
}

// Locate the diagnosis being answered. Legacy buttons: the latest unanswered
// event in this conversation (immediate), else the latest unanswered follow-up.
function feedbackEventQuery(profileId: string, { conversationId, eventRef }: FeedbackTarget): Prisma.DiagnosisEventFindFirstArgs {
  if (eventRef) {
    return { where: { id: eventRef.eventId, profile: { accountId: eventRef.accountId } } };
  }
  if (conversationId) {
    return { where: { profileId, conversationId, feedbackResult: null }, orderBy: { createdAt: 'desc' } };
  }
  return { where: { profileId, followUpSentAt: { not: null }, feedbackResult: null }, orderBy: { followUpSentAt: 'desc' } };
}

export async function handleFeedbackReply(
  profileId: string,
  feedbackResult: string,
  target: FeedbackTarget = {},
): Promise<FeedbackResponse> {
  const { conversationId } = target;
  const event = await prisma.diagnosisEvent.findFirst(feedbackEventQuery(profileId, target));

  if (!event) {
    return conversationId
      ? { message: 'Merci pour votre retour ! Nous n\'avons pas trouvé de diagnostic récent associé.', escalateToAgent: false }
      : { message: 'Merci pour votre retour !', escalateToAgent: false };
  }

  // A second tap (or a tap on another of the three buttons) keeps the first
  // answer. Conditional write, so two concurrent taps can't both record.
  const recorded = await prisma.diagnosisEvent.updateMany({
    where: { id: event.id, feedbackResult: null },
    data: { feedbackResult },
  });
  if (recorded.count === 0) {
    return { message: 'Merci, votre réponse a déjà été enregistrée.', escalateToAgent: false };
  }

  const isPhoto = event.sourceType === 'photo';

  const responses: Record<string, FeedbackResponse> = {
    'oui': {
      message: conversationId
        ? (isPhoto
          ? 'Excellent ! Nous sommes contents que le diagnostic ait été utile. Bonne continuation avec vos cultures !'
          : 'Excellent ! Nous sommes contents que ce conseil vous ait aidé. Bonne continuation avec vos cultures !')
        : 'Excellent ! Nous sommes ravis que nos conseils aient été utiles. Bonne continuation !',
      escalateToAgent: false,
    },
    'non': {
      message: conversationId
        ? 'Nous sommes désolés. Nous vous recommandons de contacter un agent agricole pour un diagnostic sur le terrain.'
        : 'Désolé que nos conseils n\'aient pas été suffisants. Nous vous recommandons de contacter un agent agricole pour un diagnostic sur le terrain.',
      escalateToAgent: true,
    },
    'pas_sur': {
      message: conversationId
        ? (isPhoto
          ? 'Merci pour votre retour. Continuez à observer vos cultures et n\'hésitez pas à envoyer une nouvelle photo si les symptômes persistent.'
          : 'Merci pour votre retour. N\'hésitez pas à me reposer la question avec plus de détails si vous avez besoin de précisions.')
        : 'Merci pour votre retour. Continuez à surveiller vos cultures et n\'hésitez pas à nous recontacter.',
      escalateToAgent: false,
    },
  };

  return responses[feedbackResult] ?? { message: 'Merci pour votre retour !', escalateToAgent: false };
}
