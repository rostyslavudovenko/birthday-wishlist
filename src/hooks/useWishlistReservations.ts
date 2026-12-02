import {
  useCallback,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  releaseGift as releaseGiftRequest,
  reserveGift as reserveGiftRequest,
} from "../services/gifts";
import { updateCachedWishlistGifts } from "../services/wishlistCache";
import type { Gift } from "../types/gift";
import { getVisitorToken, saveReservationIds } from "../utils/storage";

type UseWishlistReservationsOptions = {
  activeWishlistSlug: string;
  setGifts: Dispatch<SetStateAction<Gift[]>>;
  setReservationIds: Dispatch<SetStateAction<number[]>>;
  setPageError: Dispatch<SetStateAction<string | null>>;
  loadWishlist: () => Promise<void>;
  notifyOtherVisitors: () => Promise<void>;
  celebrateReservation: () => void;
};

export function useWishlistReservations({
  activeWishlistSlug,
  setGifts,
  setReservationIds,
  setPageError,
  loadWishlist,
  notifyOtherVisitors,
  celebrateReservation,
}: UseWishlistReservationsOptions) {
  const [selectedGift, setSelectedGift] = useState<Gift | null>(null);
  const [visitorToken] = useState(() => getVisitorToken());
  const [updatingGiftId, setUpdatingGiftId] = useState<number | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const closeReservationDialog = useCallback(() => {
    if (updatingGiftId !== null) {
      return;
    }

    setSelectedGift(null);
    setDialogError(null);
  }, [updatingGiftId]);

  const openReservationDialog = (gift: Gift) => {
    if (gift.isReserved || updatingGiftId !== null) {
      return;
    }

    setDialogError(null);
    setSelectedGift(gift);
  };

  const reserveGift = async (name: string) => {
    const giftId = selectedGift?.id;

    if (giftId === undefined || !activeWishlistSlug) {
      return;
    }

    setUpdatingGiftId(giftId);
    setDialogError(null);

    try {
      const wasReserved = await reserveGiftRequest(
        activeWishlistSlug,
        giftId,
        name,
        visitorToken,
      );

      if (!wasReserved) {
        setDialogError(
          "Someone has already reserved this gift. The wishlist has been refreshed.",
        );
        await loadWishlist();
        return;
      }

      setReservationIds((currentIds) => {
        const nextIds = currentIds.includes(giftId)
          ? currentIds
          : [...currentIds, giftId];
        saveReservationIds(activeWishlistSlug, nextIds);
        return nextIds;
      });

      setGifts((currentGifts) => {
        const nextGifts = currentGifts.map((gift) =>
          gift.id === giftId
            ? {
                ...gift,
                isReserved: true,
              }
            : gift,
        );
        updateCachedWishlistGifts(activeWishlistSlug, nextGifts);
        return nextGifts;
      });

      setSelectedGift(null);
      celebrateReservation();
      await notifyOtherVisitors();
    } catch (reservationError) {
      console.error("Could not reserve gift:", reservationError);
      setDialogError("The gift could not be reserved. Please try again.");
    } finally {
      setUpdatingGiftId(null);
    }
  };

  const releaseGift = async (giftId: number) => {
    if (!activeWishlistSlug) {
      return;
    }

    setUpdatingGiftId(giftId);
    setPageError(null);

    try {
      const wasReleased = await releaseGiftRequest(
        activeWishlistSlug,
        giftId,
        visitorToken,
      );

      if (!wasReleased) {
        setPageError(
          "This reservation could not be released. It may belong to another browser.",
        );
        await loadWishlist();
        return;
      }

      setReservationIds((currentIds) => {
        const nextIds = currentIds.filter((currentId) => currentId !== giftId);
        saveReservationIds(activeWishlistSlug, nextIds);
        return nextIds;
      });

      setGifts((currentGifts) => {
        const nextGifts = currentGifts.map((gift) =>
          gift.id === giftId
            ? {
                ...gift,
                isReserved: false,
              }
            : gift,
        );
        updateCachedWishlistGifts(activeWishlistSlug, nextGifts);
        return nextGifts;
      });

      await notifyOtherVisitors();
    } catch (releaseError) {
      console.error("Could not release gift:", releaseError);
      setPageError("The reservation could not be released. Please try again.");
    } finally {
      setUpdatingGiftId(null);
    }
  };

  return {
    selectedGift,
    updatingGiftId,
    dialogError,
    openReservationDialog,
    closeReservationDialog,
    reserveGift,
    releaseGift,
  };
}
