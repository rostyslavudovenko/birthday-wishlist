import { useCallback, useEffect, useState } from "react";
import {
  getCachedWishlistPage,
  refreshWishlistPage,
  type WishlistPageData,
} from "../services/wishlistCache";
import type { Gift } from "../types/gift";
import type { Wishlist } from "../types/wishlist";
import { loadReservationIds, saveReservationIds } from "../utils/storage";

export function useWishlistData(slug: string) {
  const cachedData = getCachedWishlistPage(slug);

  const [wishlist, setWishlist] = useState<Wishlist | null>(
    () => cachedData?.wishlist ?? null,
  );
  const [gifts, setGifts] = useState<Gift[]>(() => cachedData?.gifts ?? []);
  const [reservationIds, setReservationIds] = useState<number[]>(() =>
    loadReservationIds(slug),
  );
  const [isLoading, setIsLoading] = useState(() => cachedData === null);
  const [pageError, setPageError] = useState<string | null>(null);

  const applyWishlistData = useCallback(
    (data: WishlistPageData | null) => {
      setPageError(null);
      setWishlist(data?.wishlist ?? null);
      setGifts(data?.gifts ?? []);

      if (!data) {
        setReservationIds([]);
        saveReservationIds(slug, []);
        return;
      }

      setReservationIds((currentIds) => {
        const validIds = currentIds.filter((giftId) =>
          data.gifts.some((gift) => gift.id === giftId && gift.isReserved),
        );
        saveReservationIds(slug, validIds);
        return validIds;
      });
    },
    [slug],
  );

  const loadWishlist = useCallback(async () => {
    try {
      const data = await refreshWishlistPage(slug);
      applyWishlistData(data);
    } catch (loadError) {
      console.error("Could not load wishlist:", loadError);
      setPageError("The wishlist could not be loaded. Please try again.");
    }
  }, [applyWishlistData, slug]);

  useEffect(() => {
    let isActive = true;

    void refreshWishlistPage(slug)
      .then((data) => {
        if (!isActive) {
          return;
        }

        applyWishlistData(data);
      })
      .catch((loadError: unknown) => {
        if (!isActive) {
          return;
        }

        console.error("Could not load wishlist:", loadError);
        setPageError("The wishlist could not be loaded. Please try again.");
      })
      .finally(() => {
        if (!isActive) {
          return;
        }

        setIsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [applyWishlistData, slug]);

  const retryLoading = () => {
    setIsLoading(wishlist === null);
    void loadWishlist().finally(() => {
      setIsLoading(false);
    });
  };

  return {
    wishlist,
    gifts,
    setGifts,
    reservationIds,
    setReservationIds,
    isLoading,
    pageError,
    setPageError,
    loadWishlist,
    retryLoading,
  };
}
