import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { releaseGift, reserveGift } from "../services/gifts";
import {
  getCachedWishlistPage,
  refreshWishlistPage,
  updateCachedWishlistGifts,
  type WishlistPageData,
} from "../services/wishlistCache";
import type { Gift } from "../types/gift";
import { loadReservationIds, saveReservationIds } from "../utils/storage";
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
  broadcastWishlistChange: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../services/gifts", () => ({
  reserveGift: vi.fn(),
  releaseGift: vi.fn(),
}));
vi.mock("../utils/storage", () => ({
  getVisitorToken: vi.fn(() => "test-visitor"),
  loadReservationIds: vi.fn(),
  saveReservationIds: vi.fn(),
}));

const slug = "sample";
const visitorToken = "test-visitor";
const gift: Gift = {
  id: 1,
  name: "Notebook",
  description: "A small notebook.",
  price: "€10",
  image: "📓",
  storeUrl: null,
  displayOrder: 10,
  isReserved: false,
};
const reservedGift: Gift = { ...gift, isReserved: true };
const cachedData: WishlistPageData = {
  wishlist: {
    slug,
    title: "Sample Birthday Wishlist",
    ownerName: "Sample Guest",
    description: "A few birthday gift ideas.",
    icon: "🎁",
    theme: "classic",
    visibility: "public",
    giftCount: 1,
    availableCount: 1,
  },
  gifts: [gift],
};
const reservedData: WishlistPageData = {
  wishlist: { ...cachedData.wishlist, availableCount: 0 },
  gifts: [reservedGift],
};

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function renderWishlist() {
  render(
    <MemoryRouter initialEntries={[`/w/${slug}`]}>
      <Routes>
        <Route path="/w/:slug" element={<WishlistPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function getGiftGrid() {
  return within(
    screen.getByRole("region", { name: "Sample Birthday Wishlist gifts" }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCachedWishlistPage).mockReturnValue(cachedData);
  vi.mocked(refreshWishlistPage).mockResolvedValue(cachedData);
  vi.mocked(loadReservationIds).mockReturnValue([]);
});

afterEach(cleanup);

it("renders cached gifts immediately and applies the background refresh", async () => {
  const refresh = createDeferred<WishlistPageData>();
  vi.mocked(refreshWishlistPage).mockReturnValue(refresh.promise);

  renderWishlist();

  expect(refreshWishlistPage).toHaveBeenCalledWith(slug);
  expect(screen.queryByText("Loading wishlist...")).toBeNull();
  expect(getGiftGrid().getByRole("heading", { name: gift.name })).toBeTruthy();
  const chooseButton = getGiftGrid().getByRole("button", {
    name: "Choose this gift",
  });
  expect(chooseButton.matches(":disabled")).toBe(false);
  expect(screen.getByText("1 is still available")).toBeTruthy();

  await act(async () => {
    refresh.resolve(reservedData);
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

it("updates the gift, cache and local IDs after a successful reservation", async () => {
  vi.mocked(reserveGift).mockResolvedValueOnce(true);
  await act(async () => {
    renderWishlist();
  });

  fireEvent.click(
    getGiftGrid().getByRole("button", { name: "Choose this gift" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByRole("textbox", { name: "Your name" }), {
    target: { value: "Alex" },
  });
  await act(async () => {
    fireEvent.click(dialog.getByRole("button", { name: "Reserve gift" }));
  });

  expect(reserveGift).toHaveBeenCalledWith(slug, gift.id, "Alex", visitorToken);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    getGiftGrid()
      .getByRole("button", { name: "Release my reservation" })
      .matches(":disabled"),
  ).toBe(false);
  expect(screen.getByText("0 are still available")).toBeTruthy();
  expect(updateCachedWishlistGifts).toHaveBeenLastCalledWith(slug, [
    reservedGift,
  ]);
  expect(saveReservationIds).toHaveBeenLastCalledWith(slug, [gift.id]);
});

it("updates the gift, cache and local IDs after releasing a reservation", async () => {
  vi.mocked(getCachedWishlistPage).mockReturnValue(reservedData);
  vi.mocked(refreshWishlistPage).mockResolvedValue(reservedData);
  vi.mocked(loadReservationIds).mockReturnValue([gift.id]);
  vi.mocked(releaseGift).mockResolvedValueOnce(true);
  await act(async () => {
    renderWishlist();
  });

  await act(async () => {
    fireEvent.click(
      getGiftGrid().getByRole("button", { name: "Release my reservation" }),
    );
  });

  expect(releaseGift).toHaveBeenCalledWith(slug, gift.id, visitorToken);
  expect(
    getGiftGrid().queryByRole("button", { name: "Release my reservation" }),
  ).toBeNull();
  expect(
    getGiftGrid()
      .getByRole("button", { name: "Choose this gift" })
      .matches(":disabled"),
  ).toBe(false);
  expect(screen.getByText("1 is still available")).toBeTruthy();
  expect(updateCachedWishlistGifts).toHaveBeenLastCalledWith(slug, [gift]);
  expect(saveReservationIds).toHaveBeenLastCalledWith(slug, []);
});
