import { sculptMarbleSong, type SongSculptOptions } from "./MarbleSongSculptor.ts";
import type { MarbleSongDef } from "../data/marbleSongs.ts";
import type { WorldState } from "../engine/types.ts";

export interface SculptWorkerRequest {
  id: number;
  song: MarbleSongDef;
  options: SongSculptOptions;
}

export interface SculptWorkerResponse {
  id: number;
  world?: WorldState;
  error?: string;
}

self.onmessage = (event: MessageEvent<SculptWorkerRequest>) => {
  const { id, song, options } = event.data;
  try {
    const world = sculptMarbleSong(song, options);
    const resp: SculptWorkerResponse = { id, world };
    self.postMessage(resp);
  } catch (err) {
    const resp: SculptWorkerResponse = {
      id,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(resp);
  }
};
