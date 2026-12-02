import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef } from "react";
import { supabase } from "../lib/supabase";
import {
  broadcastWishlistChange,
  createWishlistChannel,
} from "../services/realtime";

export function useWishlistRealtime(
  slug: string,
  onWishlistChanged: () => void,
) {
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!slug) {
      return;
    }

    const channel = createWishlistChannel(slug, onWishlistChanged);

    realtimeChannelRef.current = channel;

    channel.subscribe((status) => {
      if (status === "CHANNEL_ERROR") {
        console.error(`Could not connect to live updates for ${slug}.`);
      }

      if (status === "TIMED_OUT") {
        console.error(`Live update connection timed out for ${slug}.`);
      }
    });

    return () => {
      if (realtimeChannelRef.current === channel) {
        realtimeChannelRef.current = null;
      }

      void supabase.removeChannel(channel);
    };
  }, [onWishlistChanged, slug]);

  const notifyOtherVisitors = useCallback(async () => {
    const channel = realtimeChannelRef.current;

    if (!channel) {
      return;
    }

    try {
      await broadcastWishlistChange(channel);
    } catch (broadcastError) {
      console.error(
        `Could not broadcast an update for ${slug}:`,
        broadcastError,
      );
    }
  }, [slug]);

  return notifyOtherVisitors;
}
