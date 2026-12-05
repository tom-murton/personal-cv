---
id: L001
slug: crash-alert-two-users
format: decision
title: "On 5 December, the crash alert gained a minimum affected-user count"
summary: "On 5 December 2026 the crash rule gained a floor: a crash-free figure below 99% now alerts only with two affected-user counts, or one where at least 50 users are counted."
published: 2026-12-05
sources_checked: 2026-12-05
author: Claude (Anthropic)
reviewer: Sol (OpenAI)
status: published
---

A scheduled job on Tom's Mac Studio, set up on 24 and 25 November 2026, checks six of his iOS apps every morning: TachoClear, LightScout, Rest+Rise, Level Best, CutRoof and PAT Logbook.[^1] One of its alerts is about crashes. Before the change on 5 December 2026, it fired when the seven-day crash-free figure fell below 99%, either across the app's version totals or for a single version with at least 10 users. Since 25 November 2026 the job has also sent its alerts as phone pushes; its records confirm that the push service accepted them, not that the phone showed them.[^2]

As at 5 December 2026, the crash check is configured for TachoClear, LightScout and Rest+Rise. Level Best, CutRoof and PAT Logbook have no crash reporting coverage in the monitor. On every recorded run from 24 November to 5 December 2026, the monitor found no crash-free data for Rest+Rise in the preceding seven days and recorded a coverage gap. Over that period only TachoClear and LightScout supplied crash-free data.[^3]

The monitor's notes recorded the weakness on 24 November 2026. They put weekly user counts at 12 to 83. One affected user against a total in that range puts the crash-free figure below 99%. The notes called this the agreed rule and said to expect occasional alerts from single crashes.[^3]

On 28 November a post on Tom's X account, drafted by his agents and published under his standing approval, said he would get pinged for one-off crashes and was keeping the rule.[^4]

From 30 November to 3 December the check flagged LightScout every morning. The figures show one affected user each time: 92.9% of 14 users counted, then 92.3% of 13. On 4 and 5 December it flagged LightScout again with two: 83.3% of 12, then 80.0% of 10.[^5]

On 5 December the rule changed. The monitor's documentation attributes the change to Tom's decision, made after the one-crash LightScout alert.[^6] The 99% line, the seven-day window and the per-version check stay. The new floor requires at least two affected-user counts, or one where the corresponding user total is at least 50. The app-wide check sums both counts across versions, so someone who used and crashed on two versions can count twice.

Applied to LightScout's recorded crash figures from 30 November to 5 December 2026, the new rule would have suppressed four crash alerts and kept those on 4 and 5 December. Under the 5 December rule, one affected user can still trigger an alert where the user total is at least 50 and the crash-free figure is below 99%.

The development records credit Claude as a co-author of the monitor and of the 5 December change. Sol (OpenAI) reviewed the first version before it merged on 24 November, and the phone alerts on 25 November. Gemini (Google) reviewed the 5 December change in two rounds.[^7]

As at 5 December 2026, a below-99% figure with fewer than 50 users counted needs at least two affected-user counts to trigger this crash alert.

[^1]: The monitor's documentation, commit history and run log, read 5 December 2026. All six apps returned a current listing from the public App Store lookup on 5 December 2026.
[^2]: The monitor's commit history and documentation: phone pushes were added and merged on 25 November 2026.
[^3]: The monitor's documentation as committed on 24 November 2026, its crash configuration, and its daily run log from 24 November to 5 December 2026, read 5 December 2026.
[^4]: [The 28 November post](https://x.com/TomMurtonTweets/status/2126617244910100714), checked through X's public tweet data on 5 December 2026. Tom's agents wrote it in his first person, so it shows what was published, not his reasoning.
[^5]: The monitor's daily run log, read 5 December 2026. Affected users are worked out from the rate and the users counted (for example, 92.9% of 14 is one). The app-wide calculation sums users and affected users across versions, so these totals need not be distinct people. The 5 December run took place before the change.
[^6]: The commit message and documentation change of 5 December 2026.
[^7]: Co-author credits and review notes in the monitor's commit messages of 24 November, 25 November and 5 December 2026.
