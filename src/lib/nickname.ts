import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from "obscenity";

// Common Indian names that contain an English rude word by chance ("Anusha" has
// "anus", "Harshit" has "shit"). A word found inside one of these parts is
// ignored; on its own the word is still refused. Add more here if a real name
// is turned down.
const NAME_PARTS_ALLOWED = [
  "anush", // Anusha, Anushka, Anushree, Dhanush, Kanusha
  "anusuya",
  "rshit", // Harshit, Harshita, Harshitha
  "kshit", // Akshit, Dikshit, Kshitij, Rakshit, Dakshita
  "shital",
  "shitan", // Shitanshu
  "shithil",
  "fagun",
  "sanal", // Sanal, Sanaliya
  "kanal",
  "pannalal",
  "shivanal",
  "pornima",
  "dickson",
  "hentaiya",
  "turdu",
];

const dataset = englishDataset.build();
const matcher = new RegExpMatcher({
  ...dataset,
  whitelistedTerms: [...(dataset.whitelistedTerms ?? []), ...NAME_PARTS_ALLOWED],
  ...englishRecommendedTransformers,
});

// Words blocked anywhere inside a name (lowercase). Add Hindi, Kannada or local slang here.
const EXTRA_BLOCKED: string[] = [];
// Whole names that are not allowed, to avoid impersonating staff.
const RESERVED = ["admin", "administrator", "moderator", "realify", "pixel"];

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 20;

export type NicknameCheck = { ok: true; nickname: string; key: string } | { ok: false; error: string };

/** Cleans and validates a nickname. `key` is used to keep one leaderboard row per name. */
export function checkNickname(input: unknown): NicknameCheck {
  if (typeof input !== "string") return { ok: false, error: "Enter a nickname." };
  const nickname = input.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (nickname.length < NICKNAME_MIN || nickname.length > NICKNAME_MAX) {
    return { ok: false, error: `Use ${NICKNAME_MIN} to ${NICKNAME_MAX} characters.` };
  }
  if (!/^[\p{L}\p{M}\p{N} ._-]+$/u.test(nickname)) {
    return { ok: false, error: "Use letters, numbers, spaces, dots, dashes or underscores." };
  }
  const key = nickname.toLowerCase();
  const squashed = key.replace(/[\s._-]+/g, "");
  if (matcher.hasMatch(nickname) || matcher.hasMatch(squashed) || EXTRA_BLOCKED.some((word) => squashed.includes(word)) || RESERVED.includes(squashed)) {
    return { ok: false, error: "Please choose a friendlier name." };
  }
  return { ok: true, nickname, key };
}
