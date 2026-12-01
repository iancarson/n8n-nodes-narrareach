import type { IHttpRequestOptions } from 'n8n-workflow';

import { NarrareachTrigger } from '../nodes/NarrareachTrigger/NarrareachTrigger.node';
import packageMetadata from '../package.json';

function assert(condition: unknown, message: string): asserts condition {
	if (!condition) throw new Error(message);
}

function assertEqual(actual: unknown, expected: unknown, message: string) {
	assert(JSON.stringify(actual) === JSON.stringify(expected), `${message}\n  actual:   ${JSON.stringify(actual)}\n  expected: ${JSON.stringify(expected)}`);
}

assert(packageMetadata.n8n.nodes.includes('dist/nodes/NarrareachTrigger/NarrareachTrigger.node.js'), 'the trigger is registered in package.json');

const recent = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();

function pollContext(pages: unknown[][], mode: 'trigger' | 'manual', staticData: Record<string, unknown>, platform = 'all') {
	const requests: string[] = [];
	return {
		requests,
		context: {
			getNodeParameter: (name: string, fallback?: unknown) => (name === 'platform' ? platform : fallback),
			getWorkflowStaticData: () => staticData,
			getMode: () => mode,
			getCredentials: async () => ({ apiToken: 'nrr_api_test', baseUrl: 'https://www.narrareach.com/' }),
			helpers: {
				returnJsonArray: (items: unknown[]) => items.map((json) => ({ json })),
				httpRequestWithAuthentication: async function (this: unknown, credentialType: string, options: IHttpRequestOptions) {
					assert(credentialType === 'narrareachApi', 'the poll uses Narrareach credentials');
					requests.push(options.url);
					const index = requests.length - 1;
					const conversations = pages[index] ?? [];
					const hasMore = index < pages.length - 1;
					return { success: true, conversations, page: { hasMore, nextCursor: hasMore ? `p${index + 1}` : null } };
				},
			},
		},
	};
}

async function run() {
	const trigger = new NarrareachTrigger();
	const staticData: Record<string, unknown> = {};
	const a = { id: 'a', platform: 'instagram', lastMessageAt: recent(30) };
	const b = { id: 'b', platform: 'substack', lastMessageAt: recent(20) };

	// First poll learns what is already there and fires nothing.
	let poll = pollContext([[b, a]], 'trigger', staticData);
	assertEqual(await trigger.poll.call(poll.context as never), null, 'the first poll does not replay old messages');
	assertEqual(poll.requests, ['https://www.narrareach.com/api/v1/conversations?state=inbox&platform=all&kind=direct&limit=50'], 'the poll reads the Inbox');

	// A new reader message in a, a brand-new conversation c, and b unchanged.
	const a2 = { ...a, lastMessageAt: recent(5) };
	const c = { id: 'c', platform: 'tiktok', lastMessageAt: recent(2) };
	poll = pollContext([[c, a2], [b]], 'trigger', staticData);
	const fired = await trigger.poll.call(poll.context as never);
	assertEqual(fired?.[0].map((item) => item.json.id), ['a', 'c'], 'new and updated conversations fire once, oldest first');
	assertEqual(poll.requests[1], 'https://www.narrareach.com/api/v1/conversations?state=inbox&platform=all&kind=direct&limit=50&cursor=p1', 'the poll follows the next page');

	// Nothing new: nothing fires.
	poll = pollContext([[c, a2, b]], 'trigger', staticData);
	assertEqual(await trigger.poll.call(poll.context as never), null, 'an unchanged Inbox fires nothing');

	// A message stored late (an hourly Substack read) with an older time than the last one seen still fires.
	const d = { id: 'd', platform: 'substack', lastMessageAt: recent(40) };
	poll = pollContext([[c, a2, b, d]], 'trigger', staticData);
	assertEqual((await trigger.poll.call(poll.context as never))?.[0].map((item) => item.json.id), ['d'], 'a late-synced conversation still fires');

	// The last of five pages must be part of the initial baseline and every later poll.
	const busyInbox = Array.from({ length: 5 }, (_, page) => Array.from({ length: 50 }, (_, i) => ({
		id: String(50 * page + i), lastMessageAt: recent(page + 1),
	})));
	const busyState = {};
	poll = pollContext(busyInbox, 'trigger', busyState);
	assertEqual(await trigger.poll.call(poll.context as never), null, 'the full initial Inbox is a baseline');
	assertEqual(poll.requests.length, 5, 'the trigger reads beyond 200 conversations');
	busyInbox[4].push({ id: 'late', lastMessageAt: recent(15) });
	poll = pollContext(busyInbox, 'trigger', busyState);
	assertEqual((await trigger.poll.call(poll.context as never))?.[0].map(item => item.json.id), ['late'],
		'a late arrival on page five fires without replaying the baseline');

	// Conversations seen long ago are forgotten.
	(staticData.seen as Record<string, string>).old = new Date(Date.now() - 9 * 24 * 60 * 60_000).toISOString();
	await trigger.poll.call(pollContext([[]], 'trigger', staticData).context as never);
	assert(!('old' in (staticData.seen as Record<string, string>)), 'seen entries past the Inbox window are pruned');

	// Manual test runs show the newest conversation and leave the state alone.
	const before = JSON.stringify(staticData);
	poll = pollContext([[c, a2], [b]], 'manual', staticData, 'tiktok');
	assertEqual((await trigger.poll.call(poll.context as never))?.[0].map((item) => item.json.id), ['c'], 'a manual run returns the newest conversation');
	assertEqual(poll.requests, ['https://www.narrareach.com/api/v1/conversations?state=inbox&platform=tiktok&kind=direct&limit=50'], 'the platform filter is sent');
	assertEqual(JSON.stringify(staticData), before, 'a manual run does not move the trigger state');
}

void run();
