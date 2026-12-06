/* Unit tests for the X generator's safety filter (`unsafe`). Run by `npm run test:site`. No network. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { unsafe } from "./generate.mjs";

const refused = (t, why) => { const got = unsafe(t); assert.ok(got, `should be refused: ${t}`); if (why) assert.equal(got, why, t); };
const accepted = (t) => assert.equal(unsafe(t), "", `should be accepted: ${t}`);

test("money in any common form is refused", () => {
  for (const t of ["GBP 40", "USD 5", "EUR 3", "40 GBP", "£40", "$5", "€3", "40p", "40 pence", "Spent 40 quid", "40 quid", "Cost 12 pounds", "It was 7p", "paid 99p today", "Paid 720p for it", "Paid 240 p for it", "Paid 1000p for it", "It cost me about 1080p", "Spent just 480p", "Priced 5000p", "Only 2000p", "I paid roughly 1080p per install on the latest campaign.", "The ad cost nearly 720p per click."])
    refused(t, "a sum of money");
});

test("video resolutions and clock times are not money", () => {
  for (const t of ["Exported at 1080p", "720p", "4K at 2160p", "Back at 4 p.m.", "Back at 4 pm", "Back at 4 P.M.", "Shot at 480p and 1440p", "Up to 4320p", "1,080p", "Exported at 576p", "Exported at 540p", "Rendered in 1080p", "Exported at 720p", "Back at 4p.m.", "Back at 4 p. m.", "Back at 4 p.m", "Exported at 2880p"])
    accepted(t);
});

test("file paths are refused, bare or in backticks", () => {
  for (const p of ["C:/Users/Tom/notes.txt", "C:\\Users\\Tom\\notes.txt", "~tom/notes.txt", "~/notes.txt", "/srv/private/notes.txt", "/opt/app/log", "/var/log/x", "/etc/hosts", "/home/tom/x", "/tmp/x.txt", "/private/var/x", "/Volumes/Data/x", "/usr/local/bin", "/Library/Caches/x", "/Applications/Foo.app", "/Users/someone/x"]) {
    refused(`See ${p} now`, "a file path");
    refused(`See \`${p}\` now`, "a file path");
    refused(p, "a file path");
  }
});

test("ordinary prose and public URLs are not paths", () => {
  for (const t of ["https://www.tommurton.com/log/november-2026", "and/or", "24/7", "iOS/Android", "w/ friends", "~10 minutes", "5/12/2026", "Read it at https://example.com/home/page", "~10/12 done"])
    accepted(t);
});

test("other filters still work", () => {
  refused("mail me at tom@example.com", "an email address");
  refused("see github.com/someone/repo", "a repository reference");
  assert.equal(unsafe("a secret phrase here", ["Secret Phrase"]), "a phrase on the private deny list");
  accepted("Shipped the new build today.");
});

test("email addresses are refused in quoted and percent-encoded forms", () => {
  for (const t of ['Contact "tom"@example.com', "https://example.org/?email=tom%40example.com", "tom%2540example.com", "tom%40example.com", "%22tom%22%40example.com"])
    refused(t, "an email address");
  accepted("A bad escape 100%zz and 50% off, 5 @ home, https://example.org/?q=a%20b");
});
