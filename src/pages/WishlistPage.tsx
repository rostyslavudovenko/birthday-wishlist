import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import AppFooter from "../components/AppFooter";
import CandyBurst from "../components/CandyBurst";
import GiftCard from "../components/GiftCard";
import MacWindow from "../components/MacWindow";
import ReservationDialog from "../components/ReservationDialog";
import { useWishlistData } from "../hooks/useWishlistData";
import { useWishlistRealtime } from "../hooks/useWishlistRealtime";
import { useWishlistReservations } from "../hooks/useWishlistReservations";

function WishlistPage() {
  const { slug = "" } = useParams();
  const {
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
  } = useWishlistData(slug);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>("");
  const [showCandyBurst, setShowCandyBurst] = useState(false);
  const candyBurstTimerRef = useRef<number | null>(null);

  const activeWishlistSlug = wishlist?.slug ?? slug;
  const wishlistTitle = wishlist?.title ?? "Wishlist";
  const wishlistDescription = wishlist?.description ?? "";
  const wishlistIcon = wishlist?.icon ?? "🎁";
  const wishlistTheme = wishlist?.theme ?? "classic";
  const wishlistVisibility = wishlist?.visibility ?? null;
  const availableCount = gifts.filter((gift) => !gift.isReserved).length;

  const handleWishlistChanged = useCallback(() => {
    void loadWishlist();
    setLiveAnnouncement("The wishlist was updated by another guest.");
  }, [loadWishlist]);
  const notifyOtherVisitors = useWishlistRealtime(slug, handleWishlistChanged);

  useEffect(() => {
    const handleWindowFocus = () => {
      void loadWishlist();
    };

    window.addEventListener("focus", handleWindowFocus);

    return () => {
      window.removeEventListener("focus", handleWindowFocus);
    };
  }, [loadWishlist]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void loadWishlist();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [loadWishlist]);

  useEffect(() => {
    if (isLoading) {
      document.title = "Loading Wishlist… — Birthday Wishlist";
    } else if (pageError || !wishlist) {
      document.title = "Wishlist Not Found — Birthday Wishlist";
    } else {
      document.title = `${wishlist.title} — Birthday Wishlist`;
    }
  }, [isLoading, pageError, wishlist]);

  useEffect(() => {
    return () => {
      if (candyBurstTimerRef.current !== null) {
        window.clearTimeout(candyBurstTimerRef.current);
      }
    };
  }, []);

  const celebrateReservation = useCallback(() => {
    if (wishlistTheme !== "bubblegum") {
      return;
    }

    if (candyBurstTimerRef.current !== null) {
      window.clearTimeout(candyBurstTimerRef.current);
    }

    setShowCandyBurst(true);
    candyBurstTimerRef.current = window.setTimeout(() => {
      setShowCandyBurst(false);
      candyBurstTimerRef.current = null;
    }, 2000);
  }, [wishlistTheme]);

  const {
    selectedGift,
    updatingGiftId,
    dialogError,
    openReservationDialog,
    closeReservationDialog,
    reserveGift,
    releaseGift,
  } = useWishlistReservations({
    activeWishlistSlug,
    setGifts,
    setReservationIds,
    setPageError,
    loadWishlist,
    notifyOtherVisitors,
    celebrateReservation,
  });

  if (isLoading) {
    return (
      <div className="wishlist-theme" data-wishlist-theme={wishlistTheme}>
        <main className="desktop">
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {liveAnnouncement}
          </div>
          <MacWindow title="Opening Wishlist">
            <div className="wishlist-content">
              <div className="state-window" role="status">
                <span className="state-icon" aria-hidden="true">
                  ⌛
                </span>
                <p>Loading wishlist...</p>
              </div>
            </div>
          </MacWindow>
        </main>
      </div>
    );
  }

  if (!wishlist) {
    const hasLoadingError = Boolean(pageError);

    return (
      <div className="wishlist-theme" data-wishlist-theme={wishlistTheme}>
        <main className="desktop">
          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {liveAnnouncement}
          </div>
          <MacWindow
            title={hasLoadingError ? "Wishlist Error" : "Wishlist Not Found"}
          >
            <div className="wishlist-content">
              {pageError && (
                <div className="notice notice--error" role="alert">
                  <span>{pageError}</span>
                  <button
                    className="notice-action"
                    type="button"
                    onClick={retryLoading}
                  >
                    Try again
                  </button>
                </div>
              )}
              <div className="not-found-content">
                <span className="not-found-icon" aria-hidden="true">
                  {hasLoadingError ? "!" : "?"}
                </span>
                <h2>
                  {hasLoadingError
                    ? "The wishlist is temporarily unavailable."
                    : "This wishlist could not be found."}
                </h2>
                <p>
                  {hasLoadingError
                    ? "Try loading the wishlist again or return to the public directory."
                    : "Check the link or return to the public wishlist directory."}
                </p>
                <Link
                  className="retro-button retro-button--primary retro-button--inline directory-link"
                  to="/"
                >
                  Return home
                </Link>
              </div>
            </div>
          </MacWindow>
        </main>
      </div>
    );
  }

  return (
    <div className="wishlist-theme" data-wishlist-theme={wishlistTheme}>
      <main className="desktop">
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>
        <MacWindow title={wishlistTitle}>
          <div className="wishlist-content">
            <nav className="page-navigation" aria-label="Page navigation">
              <Link className="back-link" to="/">
                ← Wishlist directory
              </Link>
              {wishlistVisibility === "unlisted" && (
                <span className="privacy-label">Unlisted</span>
              )}
            </nav>
            <section className="intro">
              <div className="intro-icon" aria-hidden="true">
                {wishlistIcon}
              </div>
              <div>
                <h2>{wishlistTitle}</h2>
                <p>{wishlistDescription}</p>
              </div>
            </section>
            {pageError && (
              <div className="notice notice--error" role="alert">
                <span>{pageError}</span>
                <button
                  className="notice-action"
                  type="button"
                  onClick={retryLoading}
                >
                  Try again
                </button>
              </div>
            )}
            {gifts.length > 0 && (
              <div className="toolbar" aria-label="Wishlist summary">
                <span>
                  {gifts.length} {gifts.length === 1 ? "gift" : "gifts"}
                </span>
                <span>
                  {availableCount} {availableCount === 1 ? "is" : "are"} still
                  available
                </span>
              </div>
            )}
            {gifts.length === 0 && !pageError && (
              <div className="state-window">
                <span className="state-icon" aria-hidden="true">
                  □
                </span>
                <p>No gifts have been added to this wishlist yet.</p>
              </div>
            )}
            {gifts.length > 0 && (
              <section
                className="gift-grid"
                aria-label={`${wishlistTitle} gifts`}
              >
                {gifts.map((gift) => (
                  <GiftCard
                    key={gift.id}
                    gift={gift}
                    canRelease={reservationIds.includes(gift.id)}
                    isUpdating={updatingGiftId === gift.id}
                    onChoose={openReservationDialog}
                    onRelease={releaseGift}
                  />
                ))}
              </section>
            )}
            <AppFooter />
          </div>
        </MacWindow>
        {selectedGift !== null && (
          <ReservationDialog
            gift={selectedGift}
            isSubmitting={updatingGiftId === selectedGift.id}
            submitError={dialogError}
            onCancel={closeReservationDialog}
            onConfirm={reserveGift}
          />
        )}
        {showCandyBurst && <CandyBurst />}
      </main>
    </div>
  );
}

export default WishlistPage;
