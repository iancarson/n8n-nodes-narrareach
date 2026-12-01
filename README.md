# n8n-nodes-narrareach

An n8n community node for scheduling and managing Narrareach articles and Notes, confirming a
Substack connection with a code when Substack asks for one, triaging and replying to Substack
reader activity, reading direct messages and starting workflows on new ones, reading Stats outcomes, transcribing videos and podcasts, and listing timely topic
suggestions. See the
[Narrareach n8n Substack integration guide](https://www.narrareach.com/integrations/n8n) for
supported destinations, setup steps, plan requirements, and current limitations.

## Operations

- Schedule an article for Substack, Medium, LinkedIn, or X, either from new title and HTML or from
  an existing Narrareach draft (**Article Source → Existing Narrareach Draft** with its **Draft ID**).
- Schedule a Note for Narrareach-supported social destinations, or post it immediately
  (**Publish Timing → Post Now**).
- Read an article schedule, Note, or asynchronous operation status.
- Reschedule an article or Note.
- Cancel an article or Note before publication.
- Confirm a Substack connection when Substack asks for a code (**Confirm Substack Connection**):
  check for a code request, request a code, submit it, or cancel the request. See
  [When Substack asks for a code](#when-substack-asks-for-a-code).
- List, triage, and reply to Substack reader activity (likes, comments, and restacks), and list
  reader comments on LinkedIn, Threads, Facebook, Bluesky, Instagram and TikTok posts.
- Read and reply to direct-message conversations from Instagram, Facebook, TikTok, Bluesky and
  Substack (**List Conversations**, **Get Conversation**, **Draft**/**Update**/**Send Conversation
  Reply**), and start a workflow when a reader sends a new
  one (**Narrareach Trigger → New Direct Message**). Reading needs node 0.9.0 or later, replying 0.10.0.
- Read stored Stats outcomes for a period.
- Transcribe a YouTube video, podcast episode or feed, Apple Podcasts link, audio link, or uploaded
  file (**Get Transcript**), and read a long transcript once it is ready (**Get Transcript
  Status**). Requires node version 0.5.0 or later.
- List timely topic suggestions for the writer's content pillars (**List Topic Suggestions**).
- Read the writer's saved posts, their Substack saves and posts saved in Narrareach (**List Saved
  Posts**). Requires node version 0.14.0 or later.
- Plan long-form articles and have Narrareach write them into drafts in the writer's voice (**Generate Article Briefs**, **Queue Article Draft**).
  Requires node version 0.6.0 or later.

The npm registry may still list an earlier release than this README describes. Check the installed
version under **Settings → Community Nodes** in n8n; operations marked with a version need that
release or later. See [CHANGELOG.md](./CHANGELOG.md) for what each release added.

Every create action, and **Reply to Reader Activity**, requires a stable idempotency key. Use the source record ID from your RSS,
CMS, database, or content calendar so retrying an n8n execution cannot create a duplicate.

## Picking destinations

Destination fields load their choices from your Narrareach account, so you can pick instead of
pasting IDs. Each field also accepts an expression, for example an ID mapped from an earlier node.

| Field | Lookup route |
| --- | --- |
| **LinkedIn Account** and **LinkedIn Page** (Notes) | `GET /api/v1/linkedin/destinations` |
| **Instagram Destinations → Account** (Notes) | `GET /api/v1/instagram/destinations` |
| **LinkedIn Article Author** and **LinkedIn Newsletter** (articles) | `GET /api/v1/linkedin/article-destinations` |
| **Medium Publication** (articles) | `GET /api/v1/medium/publications` |

The lookups need the same token scopes as the action that uses them: `notes:write` for the Note
fields and `articles:write` for the article fields.

## Notes

- **Publish Timing**: **Schedule** publishes at **Scheduled For**; **Post Now** publishes
  immediately and hides **Scheduled For**.
- **LinkedIn Account** and **LinkedIn Page**: leave both at their defaults to use the LinkedIn
  default set in Narrareach. When several destinations exist and none is set as default,
  Narrareach asks for one. Choose a **LinkedIn Page** to post as a Company Page; it requires the
  account that manages it. These fields are shown and sent only when LinkedIn is selected.
- **Instagram Destinations**: shown and sent only when Instagram is selected. Add up to 5 accounts,
  each once. Each row can have its own **Caption** (up to 2,200 characters); leave it empty to use
  **Note Content**. Leave the list empty to post to the Instagram default. Accounts marked
  *not available* cannot be targeted on your current allowance.
- **Additional Fields → First Reply**: a reply posted under the Note where the platform supports it.
  The response lists the platforms that accepted or omitted it.
- **Additional Fields → Thread Posts** (node 0.12.0+): posts 2 to n of a thread, in order, with
  **Note Content** as post 1. X, Threads and Bluesky post the whole thread as written; other
  platforms post **Note Content** only. Up to 25 posts, each within the platform's per-post limit
  (X 280, or 25,000 with X Premium; Threads 500; Bluesky 300). When set, **First Reply** is not sent.
- **Additional Fields → Platform Versions**: text written for Bluesky, LinkedIn, Threads, or X,
  delivered as written. Each version must fit that platform's character limit; platforms without a
  version are shortened automatically. Rows for platforms that are not selected are ignored.

## Articles

For Substack articles, **Substack Access** controls whether the article is **Free for Everyone**
or **Paid Subscribers Only**. It is separate from **Send to Newsletter**, which controls email
delivery. In a Notion workflow, add an `Access` select property with `Free` and `Paid` options,
then map it to **Substack Access**. The included Notion starter workflow demonstrates that mapping.
If only one Substack publication is active, Narrareach selects it automatically. If you have
several, enter the exact publication name, handle, or URL in **Substack Publication**.

To keep a free preview at the top of a paid Substack article, place a unique token such as
`{{NARRAREACH_PAYWALL}}` between the free and paid sections of **Content HTML**, then enter the
same token in **Paywall Marker**. The marker must appear exactly once. Narrareach removes it,
inserts Substack's native paywall at that position, and enables paid delivery. Substack renders
the appropriate subscribe or upgrade prompt for each reader. **Paywall Marker** is available only
for new articles, not for an existing draft.

**Schedule Timing → Different Time per Platform** replaces **Scheduled For** with **Platform
Schedules**: add one row per selected platform. The rows must match **Article Platforms** exactly.

**Additional Fields** for articles:

- **Medium Publication** and **Medium Notify Followers** (Medium only). With writer-only access to
  a publication, the story is submitted for editor review instead of going live at the scheduled
  time.
- **Original Article** (Medium and Ghost only): the page those copies name as the original for
  search engines. Enter a full HTTPS address, `auto` to use the article's Substack version, or
  `none`. Leave it empty to keep the article's saved choice. Requires node version 0.15.0 or later.
- **LinkedIn Article Author**, **LinkedIn Publication Type**, **LinkedIn Newsletter**, and
  **LinkedIn Share Commentary** (LinkedIn only). A newsletter needs **LinkedIn Publication Type**
  set to **Newsletter** and a **LinkedIn Newsletter** of the selected author.
- **Add Search Metadata**: generate SEO titles, descriptions, and a Substack slug where supported.
  Requires article SEO access.
- **Substack Connection ID** (Substack only, deprecated): prefer **Substack Publication**.

Platform-specific fields are sent only when their platform is selected, so a value left over from
an earlier configuration cannot fail another platform's request.

### Video in articles

- **YouTube and Vimeo embeds** (iframes in **Content HTML**): both stay inline on Medium. YouTube
  stays inline on Substack. Every other combination, including LinkedIn and X, keeps the video as
  a visible link, and Narrareach returns a warning naming those destinations. It does not remove a
  destination or drop the video reference.
- **Uploaded video files and HTML `<video>` elements** (from RSS/Hugo sources or **Article Media
  JSON**): Substack only. Select Substack as the only destination; a request that also includes
  Medium, LinkedIn, or X is rejected before anything is scheduled, so the source content is never
  silently changed. Create a separate video-free article action for those destinations. Map the
  RSS item's article link into **Source URL** so relative Hugo video paths resolve before
  scheduling.

## Cancelling a Note that may already be live

A Note that Narrareach is still verifying may already be published. **Cancel Schedule** returns
`UNCERTAIN_DELETE_CONFIRMATION_REQUIRED` for it. Turn on **Confirm Uncertain Delete** to remove
only the Narrareach record (`DELETE /api/v1/notes/{id}?confirm_uncertain=true`); a post that already
went live stays on the platform. The option applies to Notes only.

## Reader activity

- **List Reader Activities** (`GET /api/v1/reader-activities`): choose **State** (**Inbox** or
  **History**). **Additional Fields** add **Activity Type** (all, like, comment, restack),
  **Sort** (time or relevance), **Platform**, **Limit** (1–50), and **Cursor**. To read the next
  page, map `page.nextCursor` from the previous response into **Cursor** while `page.hasMore` is true.
  **Platform** defaults to **Substack**. **All Platforms** adds reader comments on posts Narrareach
  published in the last 30 days to LinkedIn, Threads, Facebook, Bluesky, Instagram and TikTok, newest
  first; pick one platform to list only its comments. Every item has a `platform` field. Comments have
  `canReply: true` when their account is connected; for the rest, move them to History with
  **Update Reader Activity** and reply on the platform.
  **Relevance** sort works with **Substack** only.
- **Update Reader Activity** (`PATCH /api/v1/reader-activities/{id}`): moves an item to
  **Inbox** or **History** with **Triage State**.
- **Reply to Reader Activity** (`POST /api/v1/reader-activities/{id}/replies`): publishes
  **Reply Text** (up to 5,000 characters) under a comment with `canReply: true` (Substack, LinkedIn,
  Threads, Bluesky, Instagram or TikTok) and moves the item to History. Use the comment's activity ID
  as the **Idempotency Key** so a retried execution does not post the reply twice. The node sends the key in the request body.

**Substack Connection ID** is optional on all three actions. Leave it empty to use your default
Substack publication.

## Direct messages

Reading needs node version 0.9.0 or later and an `activity:read` token; replying needs 0.10.0 and `activity:write`. Both need the Revenue Writer plan or above.

- **List Conversations** (`GET /api/v1/conversations`): **State** is **Inbox** (the reader wrote
  last, within the past 7 days), **History**, or **All**; **Platform** narrows to Instagram,
  Facebook, TikTok, Bluesky or Substack; **Type** (node 0.11.0+) is **Direct Messages**, **Group
  Chats** (Substack) or **All**. Each conversation has `kind` (`direct` or `group`), `memberCount`,
  the writer's account name, the other person (for a group chat, the chat's title), a last-message
  preview, `unreadCount`, and `messagesComplete` (false while some messages
  are still being read). `sync.lastSyncedAt` says when DMs were last read from the platforms.
- **Get Conversation** (`GET /api/v1/conversations/{id}`): the conversation and its messages,
  newest first, each with `direction` (`incoming` or `outgoing`). Pass `page.nextCursor` as
  **Cursor** for older messages.
- **Narrareach Trigger → New Direct Message** (one-to-one DMs by default; set **Type** for group
  chats) polls the Inbox on n8n's schedule and starts the
  workflow once each time a reader writes the latest message in a conversation. The first poll after
  activation only learns what is already there; a manual test run returns the newest conversation.
  Narrareach reads DMs every few minutes (Substack about once an hour), so a message can take that
  long to arrive.
- **Draft Conversation Reply** (`POST /api/v1/conversations/{id}/reply-drafts`, node 0.10.0+): saves
  a reply for review. Leave **Reply Text** empty for a suggestion in your voice (not in group chats). Nothing is sent. The
  response has `replyWindow`: whether a reply can go out now and until when (Instagram and Facebook
  up to 7 days after the reader's last message, TikTok 48 hours, Bluesky and Substack any time).
- **Update Conversation Reply** (`PATCH /api/v1/conversation-reply-drafts/{id}`): changes the text.
- **Send Conversation Reply** (`POST /api/v1/conversation-reply-drafts/{id}/send`): sends the
  approved draft from your own account. Pass the draft's `updatedAt` as **Expected Updated At**.
  `POSTED` means sent; `SENDING` with `DELIVERY_UNCONFIRMED` means it may have been sent, so check
  the conversation before anything else. Sending the same draft again never sends it twice.

## Stats outcomes

**Get Stats Outcomes** (`GET /api/v1/stats/outcomes`) returns stored Stats for a **Period**: the
last day, 7, 30, or 90 days, or a **Custom Range** with **From** and **To** dates (`YYYY-MM-DD`,
ending before today in your account timezone). **Additional Fields** narrow the result by
**Platforms** (connected platforms only), **Content Types** (article, note, social post), and
**Publication ID**. It reads stored data and does not refresh Substack.

## Transcripts

Requires node version 0.5.0 or later.

**Get Transcript** (`POST /api/v1/transcripts`) transcribes a YouTube video, a podcast feed or
episode, an Apple Podcasts link, or a direct link to an audio file. For a feed, **Episode** picks
an episode by title or guid; the latest is used otherwise. Turn on **File Uploaded to Narrareach**
for a file uploaded to Narrareach. Short sources return `status: ready` with the `text`. Long audio
returns `status: processing` with a `transcriptId`: add a **Wait** node (20 seconds or more) and
**Get Transcript Status** in a loop until the status is `ready`. Spotify links cannot be
transcribed. New transcripts use the daily allowance, which resets at midnight UTC; cached
transcripts and status checks are free. When the day's audio minutes are used up, podcast feed and Apple Podcasts links are refused, even for an episode already in the cache; cached YouTube videos, audio file links (with or without an extension) and uploads still work. Transcripts need Revenue Writer or above,
the same as in MCP. Transcripts belong to the token's own
user: their plan and allowance apply, not a team workspace owner's.

## Topic suggestions

Requires node version 0.6.0 or later.

**List Topic Suggestions** (`GET /api/v1/topics`) returns the writer's content pillars and timely
topics for them: each with a fit score, why it is timely now, a suggested angle, and the sources
and headline links behind it. **Additional Fields** narrow it to one **Pillar ID** (from the
`pillars` in an earlier result) and set the **Number of Suggestions** (1 to 20, default 10). When `recommendations`
is empty, `emptyReason` says why; for `refreshing` (the response carries `Retry-After: 30`), add a
**Wait** node of 30 seconds and run it again. For `no_trends` or `no_matches`, nothing timely fits
right now, so don't loop on it. Each run spends 3 units of a per-user request budget shared with
your AI assistant (Get Transcript spends 5); past it, the API answers 429 `RESEARCH_RATE_LIMITED`
with `Retry-After`. Suggestions use the token user's own plan and profile.

## Saved posts

Requires node version 0.14.0 or later.

**List Saved Posts** (`GET /api/v1/saved-posts`) returns the same list as Saved posts on the Notes
page: posts and Notes the writer saved on Substack, then posts saved in Narrareach, without
duplicates. Each item's `source` is `substack_saved` or `narrareach`. **Additional Fields** set the
**Limit** (1 to 100; 25 when not added), **Kind** (**Notes Only** or **Other Posts**), **Platform** and
**Tag**; a platform other than Substack, or any tag, leaves Substack saves out. To read further,
pass `page.nextCursor` as **Cursor** while `page.hasMore` is true.

`sources.substack.status` says whether the Substack saves are in the list: `synced`, `partial`
(the newest are, some older ones are not), `unavailable`, `not_connected` or `needs_reconnect`, and
`sources.substack.message` says it in a sentence you can show the writer. The posts saved in
Narrareach are returned either way; when Substack can't be read, the last good Substack saves (up
to 30 minutes old) may come back with status `unavailable`. Substack saves can be a few
minutes old (`fromCache: true`), so running this often returns the same Substack saves; when
Substack asks Narrareach to slow down, they refresh a few minutes later. `olderSavesNotListed` is
true when older saves exist beyond the newest 50 from each source. If a post is saved while you
page through the list, one post may repeat or be skipped. Saves belong to the token's
own user, never a team workspace owner.

### Article briefs

Requires node version 0.7.0 or later.

**Generate Article Briefs** (`POST /api/v1/article-briefs`) plans 3 or 5 long-form articles, each
with a working title, the question it answers, why now, the pillar, an outline, and evidence
links. **Build From** picks timely topics, the writer's profile, or **My Own Topic**. It takes about
20 seconds and spends 5 units of the shared request budget; 10 runs a day.

**Queue Article Draft** (`POST /api/v1/article-briefs/{id}/draft`) has Narrareach write a brief into a
full first draft in the writer's voice, saved to their Drafts. Add a **Wait** node of 30 seconds and
run **Get Article Brief** until `status` is `READY`; `draftUrl` opens the draft. Where the piece
needs the writer's own experience, the draft leaves a marked `[Your experience: …]` prompt. Drafts
count toward the plan's monthly allowance (8 on Revenue Writer, 30 on Full Agentic); a failed draft
does not count. **List Article Briefs** shows the writer's briefs and `draftAllowance`.

## Token scopes for reader activity, Stats, saved posts and transcripts


| Action | Required scope |
| --- | --- |
| **List Reader Activities** | `activity:read` |
| **Update Reader Activity**, **Reply to Reader Activity** | `activity:write` |
| **List Conversations**, **Get Conversation**, **Narrareach Trigger** | `activity:read` (Revenue Writer and above) |
| **Draft**, **Update** and **Send Conversation Reply** | `activity:write` (Revenue Writer and above) |
| **Get Stats Outcomes** | `notes:read` |
| **Get Transcript** | `research:write` (tokens created before it existed do not include it; create a new token) |
| **Get Transcript Status** | `research:read` or `research:write` |
| **List Topic Suggestions** | `research:read` or `research:write` |
| **List Saved Posts** | `notes:read` or `research:read` |
| **Generate Article Briefs**, **Queue Article Draft** | `research:write` |
| **List Article Briefs**, **Get Article Brief** | `research:read` or `research:write` |

These actions also need a Narrareach plan that includes API access. Grant only the scopes your
workflow uses.

## Credentials

Create an automation token in Narrareach settings and paste it into the **Narrareach API**
credential. The default base URL is `https://www.narrareach.com`. n8n's credential test calls
`GET /api/v1/auth/check` to confirm the token is valid. For transcripts, the token needs
`research:write`; tokens created before transcripts existed must be replaced.

## Development

```bash
npm install
npm test
npm run lint
npm run build
```

## Starter workflows

Import the JSON files in [`examples`](./examples) for RSS, Logseq, Notion, Google Docs, and
spreadsheet content-calendar starting points. Replace the placeholder field mappings with the
fields from your source. Use the source record's immutable ID as the idempotency key.

The RSS starter schedules 24 hours ahead and defaults to Substack-only so feeds containing inline
video are safe. After scheduling, use **Get Status** with the returned schedule ID; use **Cancel
Schedule** with the same ID to remove a future canary.

## Current scope

**Narrareach Trigger** starts workflows on new direct messages only. To start a workflow when a Note
publishes or fails, add n8n's built-in **Webhook** node (HTTP method `POST`), activate the workflow,
and paste its production URL under Webhooks in Narrareach Settings → Integrations → REST API &
webhooks. Copy the signing secret when it is shown, choose **Test** to send a `webhook.test` event,
then branch on `body.event` (`note.published` or `note.failed`). Scheduled Notes send events for
Substack, LinkedIn, X, Threads, Instagram, Facebook, TikTok, and Pinterest, and Notes posted right
away through the API send them for every platform. Articles do not send them yet, and scheduled
Bluesky Notes may not send them, so use **Get Status** for those. See
https://www.narrareach.com/docs/n8n.md for the payload and signature check.

See [CHANGELOG.md](./CHANGELOG.md) for release notes.

## License

MIT

## When Substack asks for a code

Both **Schedule Article** and a later **Get Status** can return
`status: verification_required`. Add an **If** step for that status on both paths.
Keep `verification.connectionId`, `verification.draftId`, and
`verification.scheduledPostId` (also returned as `scheduleId`) from that step.
A returned schedule ID means the job is saved and visible under **All** while
waiting for the code. It does not mean the article has been published.

1. Choose **Confirm Substack Connection → Check Code Request** with the returned connection. Set **Article Schedule** to `verification.scheduledPostId` on every verification step so it selects the same job (the **Article Schedule** field requires node version 0.4.1 or later).
2. If no code request is waiting, choose **Request a Code**. If it returns `verified: true`, skip the form and code submission and go directly to step 4. Otherwise keep the returned `id`; an existing request uses `challenge.id` from Check Code Request.
3. Collect the user's code in an n8n form or approval step. Choose **Submit Your Code** with that code, the same connection, and the code request `id`.
4. If a schedule ID is available, use **Get Status** for that schedule. Keep polling if it is still waiting; do not create another article. If the original attempt returned only a draft ID, promptly retry **Schedule Article → Existing Draft** with that draft and the original time, audience, publication, and newsletter settings. Narrareach checks for a matching existing schedule before creating one. Do not recreate the draft.

For a failed **Reschedule**, check the saved time after confirmation. If the
requested change was not applied, retry that same time change on the original
schedule ID. Do not create another article.

Use an automation token with `articles:write`. Codes may come from email or an
authenticator app. Follow the returned message for an expired or incorrect code;
do not automatically retry code submissions. Avoid saving execution data containing
codes in n8n. Narrareach does not return or log submitted codes.

When changing an article request from new content to `draftId` (Existing Draft),
use a new `idempotencyKey`, then reuse that key only for retries of that exact
request. When retrying the unchanged original body, keep its original key.

Code entry needs the form/approval branch above; the node does not display a form
automatically. Only report scheduling or publishing after the article response
confirms it. Unsupported Substack security checks still need Substack’s own site.
