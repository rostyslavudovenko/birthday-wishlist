import { act, cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import {
  getCachedWishlistPage,
  refreshWishlistPage,
  type WishlistPageData,
} from "../services/wishlistCache";
import WishlistPage from "./WishlistPage";

vi.mock("../services/wishlistCache", () => ({
  getCachedWishlistPage: vi.fn(),
  refreshWishlistPage: vi.fn(),
  updateCachedWishlistGifts: vi.fn(),
}));
vi.mock("../lib/supabase", () => ({
  supabase: { removeChannel: vi.fn().mockResolvedValue("ok") },
}));
vi.mock("../services/realtime", () => ({
  createWishlistChannel: vi.fn(() => ({ subscribe: vi.fn() })),
  broadcastWishlistChange: vi.fn(),
}));
vi.mock("../services/gifts", () => ({
  reserveGift: vi.fn(),
  releaseGift: vi.fn(),
}));
vi.mock("../utils/storage", () => ({
  getVisitorToken: vi.fn(() => "test-visitor"),
  loadReservationIds: vi.fn(() => []),
  saveReservationIds: vi.fn(),
}));

const cachedData: WishlistPageData = {
  wishlist: {
    slug: "sample",
    title: "Sample Birthday Wishlist",
    ownerName: "Sample Guest",
    description: "A few birthday gift ideas.",
    icon: "🎁",
    theme: "classic",
    visibility: "public",
    giftCount: 1,
    availableCount: 1,
  },
  gifts: [
    {
      id: 1,
      name: "Notebook",
      description: "A small notebook.",
      price: "€10",
      image: "📓",
      storeUrl: null,
      displayOrder: 10,
      isReserved: false,
    },
  ],
};

const refreshedData: WishlistPageData = {
  wishlist: { ...cachedData.wishlist, availableCount: 0 },
  gifts: cachedData.gifts.map((gift) => ({ ...gift, isReserved: true })),
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

afterEach(() => {
  cleanup();
  vi.mocked(getCachedWishlistPage).mockReset();
  vi.mocked(refreshWishlistPage).mockReset();
});

it("renders cached gifts immediately and applies the background refresh", async () => {
  const refresh = createDeferred<WishlistPageData>();
  vi.mocked(getCachedWishlistPage).mockReturnValue(cachedData);
  vi.mocked(refreshWishlistPage).mockReturnValue(refresh.promise);

  render(
    <MemoryRouter initialEntries={["/w/sample"]}>
      <Routes>
        <Route path="/w/:slug" element={<WishlistPage />} />
      </Routes>
    </MemoryRouter>,
  );

  const getGiftGrid = () =>
    within(
      screen.getByRole("region", { name: "Sample Birthday Wishlist gifts" }),
    );

  expect(refreshWishlistPage).toHaveBeenCalledWith("sample");
  expect(screen.queryByText("Loading wishlist...")).toBeNull();
  expect(getGiftGrid().getByRole("heading", { name: "Notebook" })).toBeTruthy();
  const chooseButton = getGiftGrid().getByRole("button", {
    name: "Choose this gift",
  });
  expect(chooseButton.matches(":disabled")).toBe(false);
  expect(screen.getByText("1 is still available")).toBeTruthy();

  await act(async () => {
    refresh.resolve(refreshedData);
  });

  expect(
    getGiftGrid().queryByRole("button", { name: "Choose this gift" }),
  ).toBeNull();
  const reservedButton = getGiftGrid().getByRole("button", {
    name: "Already chosen",
  });
  expect(reservedButton.matches(":disabled")).toBe(true);
  expect(screen.getByText("0 are still available")).toBeTruthy();
});
