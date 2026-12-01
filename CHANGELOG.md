# Changelog

## 0.15.0

### Added

- **Schedule Article → Additional Fields → Original Article** (Medium and Ghost only): the page
  those copies name as the original for search engines. Enter a full HTTPS address, `auto` for the
  article's Substack version, or `none`. Leave it empty to keep the article's saved choice.

### Changed

- The client header reports `n8n-nodes-narrareach/0.15.0`.

## 0.14.0

### Added

- **List Saved Posts**: reads the writer's saved posts, the same list as Saved posts on the Notes
  page: their Substack saves, then posts saved in Narrareach, without duplicates. Filter by kind
  (Notes or other posts), platform or tag, and page with `page.nextCursor`.
  `sources.substack.status` and `message` say whether the Substack saves are included. Needs
  `notes:read` or `research:read`.

### Changed

- The client header reports `n8n-nodes-narrareach/0.14.0`.

## 0.13.0

### Added

- **Schedule Article → Saved Draft → Subtitle**: replaces the saved draft's subtitle when it is
  scheduled. Leave it blank to keep the saved one. A different subtitle is refused while that draft
  is already scheduled.

### Changed

- The client header reports `n8n-nodes-narrareach/0.13.0`.

## 0.12.0

### Added

- **Schedule Note → Additional Fields → Thread Posts**: posts 2 to n of a thread, in order, with
  **Note Content** as post 1. X, Threads and Bluesky post the whole thread, each post replying to
  the one before, exactly as written; other platforms post **Note Content** only. Up to 25 posts
  in all. A post over a selected platform's limit is refused with `THREAD_POST_TOO_LONG` and
  `details.field` naming it (e.g. `threadPosts[2]`). When set, **First Reply** is not sent. The
  response's `thread` lists where it posts in full.

### Changed

- The client header reports `n8n-nodes-narrareach/0.12.0`.

## 0.11.0

### Added

- **List Conversations** takes a **Type**: **Direct Messages** (the writer and one other person),
  **Group Chats** (Substack group chats) or **All** (the default). Each conversation now carries
  `kind` (`direct` or `group`) and `memberCount` (everyone in the chat, the writer included, or
  `null` when the platform does not say). Group chats get no reply suggestion: **Draft Conversation
  Reply** there needs **Reply Text**.

### Changed

- **Narrareach Trigger → New Direct Message** has the same **Type**, defaulting to **Direct
  Messages**: a busy Substack group chat no longer starts the workflow for every message. Choose
  **All** to keep the old behaviour.

- The client header reports `n8n-nodes-narrareach/0.11.0`.

## 0.10.0

### Added

- **Draft Conversation Reply**, **Update Conversation Reply** and **Send Conversation Reply** answer
  direct messages from the writer's own account. Draft saves a reply for review (leave **Reply Text**
  empty for a suggestion in the writer's voice); nothing is sent. Send takes the draft's `updatedAt`
  as **Expected Updated At** and returns `status` `POSTED` once sent. `SENDING` with
  `failureCode` `DELIVERY_UNCONFIRMED` means it may have been sent: check the conversation, never
  draft a replacement to retry. Instagram and Facebook take replies up to 7 days after the reader's
  last message, TikTok 48 hours, Bluesky and Substack any time. Needs `activity:write` and the
  Revenue Writer plan or above.

### Changed

- The client header reports `n8n-nodes-narrareach/0.10.0`.

## 0.9.0

### Added

- **List Conversations** and **Get Conversation** read the writer's direct messages from Instagram,
  Facebook, TikTok, Bluesky and Substack (`GET /api/v1/conversations`, `GET /api/v1/conversations/{id}`).
  **State** picks **Inbox** (the reader wrote last, within the past 7 days), **History** or **All**,
  and **Platform** narrows to one platform. Messages come newest first; pass `page.nextCursor` as
  **Cursor** for older ones. Needs `activity:read` and the Revenue Writer plan or above.
- **Narrareach Trigger**, a polling trigger with the event **New Direct Message**. It starts the
  workflow once each time a reader writes the latest message in a conversation, oldest first, and
  outputs the conversation; use **Get Conversation** for its messages. The first poll after
  activation only learns what is already there. Narrareach reads DMs every few minutes (Substack
  about once an hour), so a message can take that long to start the workflow.

### Changed

- The client header reports `n8n-nodes-narrareach/0.9.0`.

## 0.8.1

### Changed

- **Reschedule** of a scheduled Substack article that Substack holds for a verification code now
  returns `scheduleChangePending: true`, the server's message, `notice`, `keptScheduledFor`,
  `requestedScheduledFor` and `verification.scheduledPostId`. The article keeps its current time;
  run **Confirm Substack Connection** with that **Article Schedule** and the code applies the new
  time. There is no need to send the reschedule again.
- The client header reports `n8n-nodes-narrareach/0.8.1`.

## 0.8.0

### Added

- **List Reader Activities** has a **Platform** option. **All Platforms** adds reader comments on
  posts Narrareach published in the last 30 days to LinkedIn, Threads, Facebook, Bluesky, Instagram
  and TikTok; a single platform lists only its comments. The default, **Substack**, returns the same items as before, each
  now with `platform: "substack"`.
- **Reply to Reader Activity** replies to LinkedIn, Threads, Bluesky, Instagram, TikTok and Facebook comments with `canReply: true`,
  threaded under the reader's comment. Comments with `canReply: false` are read-only;
  **Update Reader Activity** moves them to History.

### Changed

- The client header reports `n8n-nodes-narrareach/0.8.0`.

## 0.7.0

### Added

- **Generate Article Briefs** plans 3 or 5 long-form articles from timely topics, the writer's
  profile, or your own topic: a working title, the question each answers, why now, the pillar, an
  outline, and evidence links. It takes about 20 seconds; 10 runs a day.
- **Queue Article Draft** has Narrareach write a brief into a full first draft in the writer's voice,
  saved to their Drafts. Run **Get Article Brief** about every 30 seconds until `status` is `READY`
  (`draftUrl` opens it). Drafts count toward the plan's monthly allowance (8 on Revenue Writer,
  30 on Full Agentic); **List Article Briefs** shows the writer's briefs and `draftAllowance`.
- Generating and queueing need `research:write`; reading needs `research:read` or `research:write`.

## 0.6.0

### Added

- **List Topic Suggestions** returns timely topics for the writer's content pillars, with why now,
  a suggested angle, and the sources and headline links behind each. **Pillar ID** narrows it to
  one pillar and **Number of Suggestions** sets how many (1 to 20). An empty list carries `emptyReason`;
  `refreshing` means run it again in about 30 seconds.
- Needs an automation token with `research:read` or `research:write`, and Full Agentic Mode.

### Changed

- The client header reports `n8n-nodes-narrareach/0.6.0`.

## 0.5.0

### Added

- **Get Transcript** transcribes a YouTube video, podcast episode or feed, Apple Podcasts link, audio
  link, or a file uploaded to Narrareach. Long audio returns `processing` with a `transcriptId`.
- **Get Transcript Status** reads a processing transcript until it is ready.
- Get Transcript needs an automation token with the new `research:write` permission; Get
  Transcript Status accepts `research:read` or `research:write`. Tokens created earlier do not
  include them; create a new token in Narrareach settings. Both need Full Agentic Mode, like the
  rest of the node, and use the token user's own plan and daily allowance.

### Changed

- The client header reports `n8n-nodes-narrareach/0.5.0`.

## 0.4.1

### Fixed

- When Substack needs a code while scheduling, the article schedule is saved and returned as
  `verification.scheduledPostId` (also `scheduleId`), so the workflow resumes that same job.
- **Confirm Substack Connection** takes an **Article Schedule** field to select that job on every
  verification step.

### Changed

- The client header reports `n8n-nodes-narrareach/0.4.1`.

## 0.4.0

### Added

- **Confirm Substack Connection** lets a workflow request a verification code and accept it through
  an n8n form or another input step, without sending the writer to Narrareach to sign in again.
- Check whether confirmation is needed, request a code, submit it, or cancel a code request.

### Fixed

- Scheduling and status checks now clearly report when Substack needs a code and retain the saved
  article and schedule details so the workflow can continue with the same article.
- Confirmation messages explain that confirming the connection does not itself schedule or publish
  an article. Existing schedules should be checked; unscheduled saved articles should be retried
  with their original settings.

### Changed

- The client header reports `n8n-nodes-narrareach/0.4.0`.
- The README explains code entry, retries, and scheduled Note webhook results.

Existing workflows keep their behaviour. To collect a code, connect the new operation to a form or
another input step in your workflow.

## 0.3.0

### Added

- **List Reader Activities** (`GET /api/v1/reader-activities`) with state, activity type, sort,
  cursor, limit, and Substack connection ID. Requires `activity:read`.
- **Update Reader Activity** (`PATCH /api/v1/reader-activities/{id}`) moves an item to Inbox or
  History (`triageState`). Requires `activity:write`.
- **Reply to Reader Activity** (`POST /api/v1/reader-activities/{id}/replies`) publishes a reply
  with a required idempotency key, sent in the body. Requires `activity:write`.
- **Get Stats Outcomes** (`GET /api/v1/stats/outcomes`) with period, custom from/to dates,
  platforms, content types, and publication ID. Requires `notes:read`.

### Changed

- The client header reports `n8n-nodes-narrareach/0.3.0`.

Existing workflows keep their behaviour; the new actions are additional operations.

## 0.2.0

### Added

- **Schedule Note → Publish Timing → Post Now** sends `mode: "now"` for immediate publishing.
- Note **Instagram Destinations**: target up to 5 Instagram accounts, each with an optional caption.
- Note **Additional Fields**: **First Reply** and per-platform **Platform Versions**.
- **Schedule Article → Article Source → Existing Narrareach Draft** schedules a draft by `draftId`.
- **Schedule Article → Schedule Timing → Different Time per Platform** sends `platformSchedules`.
- Article **Additional Fields**: Medium publication and follower notification, LinkedIn article
  author, publication type, newsletter, and share commentary, search metadata, and the deprecated
  Substack connection ID.
- Dropdowns loaded from the account for LinkedIn Note destinations, Instagram destinations,
  LinkedIn article authors and newsletters, and Medium publications. Expressions still work.
- **Cancel Schedule → Confirm Uncertain Delete** for Notes still being verified
  (`confirm_uncertain=true`).

### Changed

- LinkedIn Note destination fields are shown only when LinkedIn is selected.
- The client header reports `n8n-nodes-narrareach/0.2.0`.
- The README describes article video handling as implemented: YouTube and Vimeo embeds stay inline on
  Medium, YouTube stays inline on Substack, other embeds stay as links, and uploaded or HTML video is
  Substack-only.

Existing workflows keep their behaviour: new options default to the previous scheduled, shared-time,
new-article flow.
