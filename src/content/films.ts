/*
 * The films in home's Marketing section. Each file lives under public/films/ (web-ready MP4 under about 4 MB,
 * plus a poster image) and is listed here from the staging manifest the film worker prepared: only the
 * manifest's facts, captions in Tom's plain first-person voice. An empty list renders the section's text
 * only, with no player and no placeholder.
 *
 * Every film renders as <video controls preload="none" playsinline poster=...>: never autoplay, no sound
 * on load, nothing downloaded until the visitor presses play. scripts/verify-site.mjs checks that.
 */
export interface Film {
  /** Path under the site root, e.g. "/films/come-bye-astra.mp4". */
  src: string;
  /** Poster image path under the site root. */
  poster: string;
  width: number;
  height: number;
  /** One plain caption: what it is, which app, when, how it was made. */
  caption: string;
  /** Accessible name for the player, e.g. "Come Bye promo film". */
  label: string;
}

export const films: Film[] = [
  {
    src: "/films/lightscout-where-is-this.mp4", poster: "/films/lightscout-where-is-this.jpg", width: 720, height: 1280,
    label: "LightScout film: where is this?",
    caption: "LightScout, November 2026. A guess-the-place quiz in motion graphics over a licensed photo of a Brooklyn street, made with code in HyperFrames. A real screen recording of the app gives the answer.",
  },
  {
    src: "/films/lightscout-the-light-moves.mp4", poster: "/films/lightscout-the-light-moves.jpg", width: 720, height: 1280,
    label: "LightScout film: the light moves",
    caption: "LightScout, November 2026. A paper-style pier and bridge I built in Blender with Python, going from flat midday light to golden hour, beside a real LightScout screen.",
  },
];
