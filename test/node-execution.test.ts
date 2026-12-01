import type { IHttpRequestOptions } from 'n8n-workflow';

import { Narrareach, substackAudienceToPaidContent } from '../nodes/Narrareach/Narrareach.node';
import { NarrareachApi } from '../credentials/NarrareachApi.credentials';
import { NARRAREACH_CLIENT_HEADER, getInstagramDestinations, getLinkedInPages, getMediumPublications } from '../nodes/Narrareach/loadOptions';

function assert(condition: unknown, message: string): asserts condition {
	if (!condition) throw new Error(message);
}

function assertEqual(actual: unknown, expected: unknown, message: string) {
	assert(JSON.stringify(actual) === JSON.stringify(expected), message);
}

assertEqual(new NarrareachApi().test.request.headers, { 'x-narrareach-client': NARRAREACH_CLIENT_HEADER },
	'credential checks must identify the n8n integration just like executions and lookups');

function executionContext(
	parameters: Record<string, unknown>,
	request: (options: IHttpRequestOptions) => unknown,
	continueOnFail = false,
) {
	return {
		getInputData: () => [{ json: { sourceId: 'source-1' } }],
		getNodeParameter: (name: string, _itemIndex: number, fallback?: unknown) =>
			parameters[name] ?? fallback,
		getCredentials: async () => ({
			apiToken: 'nrr_api_test',
			baseUrl: 'https://www.narrareach.com/',
		}),
		getNode: () => ({ name: 'Narrareach', type: 'narrareach', typeVersion: 1, position: [0, 0] }),
		continueOnFail: () => continueOnFail,
		helpers: {
			httpRequestWithAuthentication: async function (
				this: unknown,
				credentialType: string,
				options: IHttpRequestOptions,
			) {
				assert(credentialType === 'narrareachApi', 'the request must use Narrareach credentials');
				return request(options);
			},
		},
	};
}

async function testScheduleNoteExecution() {
	let capturedRequest: IHttpRequestOptions | null = null;
	const context = executionContext(
		{
			operation: 'scheduleNote',
			content: 'A concise update',
			contentJson: '{"type":"doc"}',
			notePlatforms: ['THREADS', 'BLUESKY'],
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			timezone: 'America/Toronto',
			imageUrls: 'https://cdn.example.com/one.jpg, https://cdn.example.com/two.jpg',
			videoUrls: '',
			threadsTopicTag: 'Independent publishing',
			idempotencyKey: 'source-1',
		},
		(options) => {
			capturedRequest = options;
			return { success: true, scheduled: [{ id: 'note-1' }] };
		},
	);

	const output = await new Narrareach().execute.call(context as never);

	assertEqual(capturedRequest, {
		method: 'POST',
		url: 'https://www.narrareach.com/api/v1/notes',
		json: true,
		headers: { 'x-narrareach-client': 'n8n-nodes-narrareach/0.15.0' },
		body: {
			content: 'A concise update',
			contentJson: { type: 'doc' },
			platforms: ['THREADS', 'BLUESKY'],
			mode: 'schedule',
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			timezone: 'America/Toronto',
			imageUrls: ['https://cdn.example.com/one.jpg', 'https://cdn.example.com/two.jpg'],
			threadsTopicTag: 'Independent publishing',
			idempotencyKey: 'source-1',
		},
	}, 'Schedule Note must map parameters to the public Notes request');
	assertEqual(output, [[{
		json: { success: true, scheduled: [{ id: 'note-1' }] },
		pairedItem: 0,
	}]], 'Schedule Note must return the provider response with item pairing');
}

async function testScheduleNoteLinkedInDestination() {
	const bodies: unknown[] = [];
	const request = (options: IHttpRequestOptions) => {
		bodies.push(options.body);
		return { success: true };
	};
	const base = {
		operation: 'scheduleNote',
		content: 'A Page update',
		scheduledFor: '2026-08-22T16:48:07.475+02:00',
		idempotencyKey: 'source-1',
		linkedInAccountId: ' account_1 ',
		linkedInOrganizationUrn: 'urn:li:organization:123',
	};

	await new Narrareach().execute.call(
		executionContext({ ...base, notePlatforms: ['LINKEDIN', 'X'] }, request) as never,
	);
	await new Narrareach().execute.call(
		executionContext({ ...base, notePlatforms: ['X'] }, request) as never,
	);
	await new Narrareach().execute.call(
		executionContext({
			...base,
			notePlatforms: ['LINKEDIN'],
			linkedInAccountId: '',
			linkedInOrganizationUrn: '',
		}, request) as never,
	);

	const selectors = bodies.map((body) => {
		const { linkedInAccountId, linkedInOrganizationUrn } = body as Record<string, unknown>;
		return { linkedInAccountId, linkedInOrganizationUrn };
	});
	assertEqual(selectors, [
		{ linkedInAccountId: 'account_1', linkedInOrganizationUrn: 'urn:li:organization:123' },
		{},
		{},
	], 'LinkedIn selectors must be sent, trimmed, only with LinkedIn and only when set');
}

async function testScheduleArticleExecution() {
	let capturedRequest: IHttpRequestOptions | null = null;
	const context = executionContext(
		{
			operation: 'scheduleArticle',
			title: 'A Hugo article',
			subtitle: 'Imported through RSS',
			contentHtml: '<p>Before</p>{{NARRAREACH_PAYWALL}}<video><source src="../../media/demo.mp4" type="video/mp4"></video>',
			sourceUrl: 'https://example.com/posts/a-hugo-article/',
			articlePlatforms: ['SUBSTACK'],
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			timezone: 'America/Toronto',
			coverImageUrl: 'https://cdn.example.com/cover.jpg',
			mediaJson: '',
			tags: 'hugo, publishing',
			sendToNewsletter: true,
			substackAudience: 'paid',
			paywallMarker: '{{NARRAREACH_PAYWALL}}',
			idempotencyKey: 'source-1',
		},
		(options) => {
			capturedRequest = options;
			return { success: true, schedules: [{ id: 'article-1' }] };
		},
	);

	const output = await new Narrareach().execute.call(context as never);

	assertEqual(capturedRequest, {
		method: 'POST',
		url: 'https://www.narrareach.com/api/v1/articles',
		json: true,
		headers: { 'x-narrareach-client': 'n8n-nodes-narrareach/0.15.0' },
		body: {
			title: 'A Hugo article',
			subtitle: 'Imported through RSS',
			contentHtml: '<p>Before</p>{{NARRAREACH_PAYWALL}}<video><source src="https://example.com/media/demo.mp4" type="video/mp4"></video>',
			platforms: ['SUBSTACK'],
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			timezone: 'America/Toronto',
			coverImage: { sourceType: 'url', url: 'https://cdn.example.com/cover.jpg' },
			tags: ['hugo', 'publishing'],
			sendToNewsletter: true,
			isPaidContent: true,
			paywallMarker: '{{NARRAREACH_PAYWALL}}',
			idempotencyKey: 'source-1',
		},
	}, 'Schedule Article must resolve Hugo media URLs and map parameters to the public Articles request');
	assertEqual(output, [[{
		json: { success: true, schedules: [{ id: 'article-1' }] },
		pairedItem: 0,
	}]], 'Schedule Article must return the provider response with item pairing');
}

async function testSubscriberOnlyArticleExecution() {
	const base = {
		operation: 'scheduleArticle',
		articleSource: 'new',
		title: 'Subscriber article',
		contentHtml: '<p>Preview</p>{{ACCESS}}<p>Subscribers only</p>',
		articlePlatforms: ['SUBSTACK'],
		scheduledFor: '2030-12-31T14:00:00.000Z',
		substackAudience: 'subscribers',
		sendToNewsletter: false,
		idempotencyKey: 'subscriber-test',
	};
	for (const paywallMarker of ['', '{{ACCESS}}']) {
		let body: Record<string, unknown> = {};
		await new Narrareach().execute.call(executionContext({ ...base, paywallMarker }, (options) => {
			body = options.body as Record<string, unknown>;
			return { success: true };
		}) as never);
		assert(body.freewall === true, 'A new subscribers-only article must request a native freewall');
		assert(body.isPaidContent !== true, 'A subscriber freewall must not accidentally become paid');
		assert(body.sendToNewsletter === false, 'Subscriber-only web publication must not turn on email');
		assert(body.paywallMarker === (paywallMarker || undefined), 'An optional preview marker must survive the subscribers-only mapping');
	}

	for (const parameters of [
		{ ...base, articleSource: 'draft', draftId: 'saved-draft', paywallMarker: '{{STALE}}' },
		{ ...base, articlePlatforms: ['MEDIUM'], paywallMarker: '{{STALE}}' },
	]) {
		let body: Record<string, unknown> = {};
		await new Narrareach().execute.call(executionContext(parameters, (options) => {
			body = options.body as Record<string, unknown>;
			return { success: true };
		}) as never);
		assert(!('freewall' in body) && !('paywallMarker' in body), 'Hidden freewall controls must not modify saved drafts or non-Substack requests');
		assert(!('isPaidContent' in body), 'A stale subscribers choice must not reset existing paid access');
		if (parameters.articleSource === 'draft') {
			assert(body.draftId === 'saved-draft' && !('contentHtml' in body), 'Saved drafts must retain their stored content');
		}
	}
	for (const [draftSubtitle, expected] of [['  New subtitle ', 'New subtitle'], ['', undefined]] as const) {
		let body: Record<string, unknown> = {};
		await new Narrareach().execute.call(executionContext(
			{ ...base, articleSource: 'draft', draftId: 'saved-draft', subtitle: 'Stale hidden value', draftSubtitle },
			(options) => {
				body = options.body as Record<string, unknown>;
				return { success: true };
			},
		) as never);
		assert(body.subtitle === expected, 'A saved draft takes only its own subtitle field, and blank leaves it unchanged');
	}
	const audienceProperty = new Narrareach().description.properties.find((property) => property.name === 'substackAudience');
	assert(audienceProperty?.options?.some((option) => 'value' in option && option.value === 'subscribers'),
		'Substack Access must expose a subscribers-only choice');

}

async function testPaidArticleWithoutEmail() {
	let body: Record<string, unknown> = {};
	await new Narrareach().execute.call(executionContext({
		operation: 'scheduleArticle', title: 'Paid article', contentHtml: '<p>Paid content</p>',
		articlePlatforms: ['SUBSTACK'], substackAudience: 'paid', sendToNewsletter: false,
		scheduledFor: '2030-12-31T14:00:00.000Z', idempotencyKey: 'paid-web-only',
	}, (options) => {
		body = options.body as Record<string, unknown>;
		return { success: true };
	}) as never);
	assert(body.isPaidContent === true && body.sendToNewsletter === false,
		'Paid audience and newsletter delivery must remain independent');
	assert(!('freewall' in body), 'Paid content must not insert a subscriber freewall');
}

async function testScheduleArticleOmitsStalePaywallMarkerWithoutSubstack() {
	let capturedRequest: IHttpRequestOptions | null = null;
	const context = executionContext(
		{
			operation: 'scheduleArticle',
			title: 'A cross-posted article',
			contentHtml: '<p>Public article</p>',
			articlePlatforms: ['MEDIUM', 'LINKEDIN'],
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			timezone: 'America/Toronto',
			paywallMarker: '{{NARRAREACH_PAYWALL}}',
			idempotencyKey: 'source-1',
		},
		(options) => {
			capturedRequest = options;
			return { success: true, schedules: [{ id: 'article-2' }] };
		},
	);

	await new Narrareach().execute.call(context as never);

	assert(
		capturedRequest !== null
			&& capturedRequest.body !== undefined
			&& !('paywallMarker' in capturedRequest.body),
		'a hidden Substack paywall marker must not leak into non-Substack requests',
	);
}

function testPaywallMarkerIsDiscoverable() {
	const property = new Narrareach().description.properties.find(
		(candidate) => candidate.name === 'paywallMarker',
	);
	assert(property, 'the n8n article form must expose paywall placement');
	assert(
		typeof property.description === 'string'
			&& property.description.includes('free preview')
			&& property.description.includes('exactly once'),
		'the paywall marker instructions must explain placement and validation',
	);
}

function testSoleSubstackPublicationCanBeOmitted() {
	const publicationProperty = new Narrareach().description.properties.find(
		(property) => property.name === 'publication',
	);
	assert(publicationProperty, 'the n8n node must expose the Substack publication field');
	assert(
		publicationProperty.required !== true,
		'the publication field must be optional when Narrareach can select the sole active publication',
	);
}

function testArticleVideoCompatibilityNotice() {
	const notice = new Narrareach().description.properties.find(
		(property) => property.name === 'articleVideoCompatibilityNotice',
	);
	assert(notice && typeof notice.displayName === 'string', 'the article form must explain video compatibility');
	assert(
		notice.displayName.includes('YouTube and Vimeo') && notice.displayName.includes('Medium'),
		'the n8n node must not incorrectly describe all inline video as Substack-only',
	);
}

function testSubstackAudienceMapping() {
	assertEqual(substackAudienceToPaidContent('default'), undefined, 'legacy workflows must omit the field');
	assertEqual(substackAudienceToPaidContent('free'), false, 'free articles must disable the paywall');
	assertEqual(substackAudienceToPaidContent('paid'), true, 'paid articles must enable the paywall');
}

async function testAcceptedArticleVerification() {
	const response = { success: true, draftId: 'saved-article', scheduled: [
		{ id: 'medium-job', platforms: ['MEDIUM'], status: 'PENDING', substackDelivery: null },
		{ id: 'substack-job', platforms: ['SUBSTACK'], status: 'PENDING', substackDelivery: {
			state: 'waiting', requiresVerification: true, verification: { connectionId: 'exact-publication', scheduledPostId: 'substack-job' },
		} },
	] };
	let calls = 0;
	const output = await new Narrareach().execute.call(executionContext({
		operation: 'scheduleArticle', articleSource: 'draft', draftId: 'saved-article', articlePlatforms: ['SUBSTACK', 'MEDIUM'],
		scheduledFor: '2027-01-01T15:00:00Z',
	}, options => { calls++; assert(options.method === 'POST', 'use normal schedule admission'); return response; }) as never);
	const result = output[0][0].json;
	assert(result.status === 'verification_required', 'accepted waiting jobs enter the code branch');
	assertEqual(result.scheduled, response.scheduled, 'all other destination results must survive');
	assert(result.deliveryConfirmed === false, 'accepted is not published');
	assertEqual(result.verification, { connectionId: 'exact-publication', draftId: 'saved-article', scheduleId: 'substack-job', scheduledPostId: 'substack-job', action: 'status' }, 'bind verification to the same article and publication');
	assert(calls === 1, 'do not automatically retry or request a code');
	for (const action of ['status', 'start', 'complete', 'cancel']) {
		await new Narrareach().execute.call(executionContext({ operation: 'verifySubstack', verificationAction: action,
			verificationConnectionId: 'exact-publication', verificationScheduledPostId: 'substack-job', verificationId: 'request-1', verificationCode: '123456',
		}, options => { assert((options.body as Record<string, unknown>).scheduledPostId === 'substack-job', 'every action preserves the selected job'); return { deliveryConfirmed: false }; }) as never);
	}
}

async function testSubstackDeliveryStatusExecution() {
	for (const state of ['waiting', 'publishing'] as const) {
		const response = { success: true, schedule: {
			id: 'article-1', status: 'PENDING', publishedAt: null,
			substackDelivery: { state, ...(state === 'waiting' ? {verificationUrl:'https://www.narrareach.com/articles?verifySubstack=publication-B'} : {}), requiresVerification: state === 'waiting', note: state === 'waiting' ? 'Confirm your Substack connection.' : 'Delivery to Substack is in progress.' },
		} };
		let calls = 0;
		const output = await new Narrareach().execute.call(executionContext(
			{ operation: 'getStatus', resource: 'article', id: 'article-1' },
			(options) => {
				calls++;
				assert(options.method === 'GET', 'observing delivery must not retry publication');
				assert(options.url === 'https://www.narrareach.com/api/v1/article-schedules/article-1', 'article status must use its owner-scoped REST route');
				return response;
			},
		) as never);
		assert(calls === 1, 'each observation must perform one read');
		assertEqual(output[0][0].json.schedule, response.schedule, 'n8n must preserve the original schedule and delivery state');
		assert(output[0][0].pairedItem === 0, 'delivery status must retain item pairing');
		if (state === 'waiting') {
			assert((output[0][0].json.verification as { connectionId: string }).connectionId === 'publication-B', 'older URL-only status responses must provide the connection for code entry');
		}
		if (state === 'publishing') {
			assertEqual(output, [[{ json: response, pairedItem: 0 }]], 'ordinary delivery in progress must not be normalized as a code request');
		}
	}
}

async function testVerificationConnectionFallback() {
	for (const [verificationUrl, directId, expected] of [
		['https://www.narrareach.com/articles?verifySubstack=publication%2DB', undefined, 'publication-B'],
		['https://www.narrareach.com/articles?verifySubstack=older-id', 'current-id', 'current-id'],
		['not a URL', undefined, null],
		['https://www.narrareach.com/articles', undefined, null],
	] as const) {
		const response = { schedule: { id: 'article-1', substackDelivery: {
			requiresVerification: true, verificationUrl,
			...(directId ? { verification: { connectionId: directId } } : {}),
		} } };
		const output = await new Narrareach().execute.call(executionContext(
			{ operation: 'getStatus', resource: 'article', id: 'article-1' }, () => response,
		) as never);
		assertEqual((output[0][0].json.verification as { connectionId: string | null }).connectionId,
			expected, 'prefer the explicit connection, decode legacy links, and never invent an ID');
		assertEqual(output[0][0].json.schedule, response.schedule, 'retain status evidence when a link is missing or invalid');
	}
}

async function testSuccessfulArticleStatusVerificationHandoff() {
	const schedule = {
		id: 'schedule-status-42', status: 'PENDING', publishedAt: null,
		scheduledFor: '2026-10-12T15:00:00.000Z', timezone: 'America/Toronto',
		draft: { id: 'saved-draft-status-17', title: 'Keep this saved article' },
		substackDelivery: {
			state: 'waiting', requiresVerification: true,
			note: 'Substack needs you to confirm it’s you.',
			verification: { connectionId: 'publication-status-B', action: 'status',
				tool: 'verify_substack', endpoint: '/api/v1/substack/verification' },
		},
	};
	const response = { success: true, schedule };
	let calls = 0;
	const output = await new Narrareach().execute.call(executionContext(
		{ operation: 'getStatus', resource: 'article', id: schedule.id },
		options => {
			calls++;
			assert(options.method === 'GET', 'a status handoff must not request a code or publish an article');
			return response;
		},
	) as never);
	const result = output[0][0].json;
	assert(result.status === 'verification_required', 'an HTTP-success article status waiting for a code must enter the verification workflow branch');
	assert(result.deliveryConfirmed === false, 'a successful status read must not imply successful delivery');
	const verification = result.verification as { connectionId: string; draftId: string; scheduleId: string; action: string };
	assert(verification.connectionId === 'publication-status-B', 'use the exact challenged publication from the delivery status');
	assert(verification.draftId === schedule.draft.id, 'retain the saved article for same-draft recovery');
	assert(verification.scheduleId === schedule.id, 'retain the schedule to check after entering the code');
	assert(verification.action === 'status', 'check for an existing code request before requesting another');
	assertEqual(result.schedule, schedule, 'normalizing the workflow branch must preserve the complete schedule payload');
	assert(calls === 1, 'checking status must remain one read');
	assert(output[0][0].pairedItem === 0, 'the verification branch must retain input item pairing');

	for (const status of ['PENDING', 'PUBLISHED', 'CANCELLED']) {
		const ordinary = { success: true, schedule: {
			...schedule, status,
			substackDelivery: { state: 'publishing', requiresVerification: false, note: 'Delivery to Substack is in progress.' },
		} };
		const normalOutput = await new Narrareach().execute.call(executionContext(
			{ operation: 'getStatus', resource: 'article', id: schedule.id }, () => ordinary,
		) as never);
		assertEqual(normalOutput, [[{ json: ordinary, pairedItem: 0 }]], 'a status without a verification requirement must pass through unchanged');
	}
}

async function testArticleStatusAndCancelExecution() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { success: true };
	};

	await new Narrareach().execute.call(executionContext({
		operation: 'getStatus',
		resource: 'article',
		id: 'article/1',
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'cancel',
		mutableResource: 'article',
		id: 'article/1',
	}, request) as never);

	assertEqual(requests, [
		{ method: 'GET', url: 'https://www.narrareach.com/api/v1/article-schedules/article%2F1', json: true, headers: { 'x-narrareach-client': 'n8n-nodes-narrareach/0.15.0' } },
		{ method: 'DELETE', url: 'https://www.narrareach.com/api/v1/article-schedules/article%2F1', json: true, headers: { 'x-narrareach-client': 'n8n-nodes-narrareach/0.15.0' } },
	], 'Article status and cancellation must use the stable public schedule routes');
}

async function testApiErrorPropagation() {
	const providerError = Object.assign(new Error('Request rejected'), {
		response: {
			status: 400,
			data: {
				error: {
					code: 'VALIDATION_ERROR',
					message: 'Invalid article request.',
					details: { fieldErrors: { scheduledFor: ['Invalid ISO datetime'] } },
				},
			},
		},
	});
	const context = executionContext(
		{
			operation: 'getStatus',
			resource: 'note',
			id: 'note-1',
		},
		() => { throw providerError; },
	);

	let thrown: unknown;
	try {
		await new Narrareach().execute.call(context as never);
	} catch (error) {
		thrown = error;
	}
	assert(thrown instanceof Error, 'HTTP failures must reject execution');
	assert(thrown.name !== 'NodeOperationError', 'HTTP failures must be surfaced as Node API errors');
	assert(
		thrown.message === 'Invalid article request.',
		'HTTP failures must retain Narrareach\'s safe API message instead of a generic status label',
	);
	assert(
		'description' in thrown && thrown.description === 'VALIDATION_ERROR — scheduledFor: Invalid ISO datetime',
		'HTTP failures must retain the structured code and bounded field validation details',
	);

	const continued = await new Narrareach().execute.call(executionContext(
		{
			operation: 'getStatus',
			resource: 'note',
			id: 'note-1',
		},
		() => { throw providerError; },
		true,
	) as never);
	const continuedError = continued[0][0]?.error;
	assert(
		continuedError?.message === 'Invalid article request.'
			&& continuedError.description === 'VALIDATION_ERROR — scheduledFor: Invalid ISO datetime',
		'Continue On Fail must preserve the same safe structured Narrareach error per item',
	);
}

async function testPostNoteNow() {
	let capturedBody: unknown;
	await new Narrareach().execute.call(executionContext(
		{
			operation: 'scheduleNote',
			noteMode: 'now',
			content: 'Live now',
			notePlatforms: ['BLUESKY', 'X'],
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			idempotencyKey: 'source-1',
			noteOptions: {
				firstReply: ' Read more at example.com ',
				threadPosts: { post: [{ text: ' Post two ' }, { text: 'Post three' }] },
				platformVersions: {
					version: [
						{ platform: 'BLUESKY', content: 'Short Bluesky text' },
						{ platform: 'THREADS', content: 'Stale Threads row' },
					],
				},
			},
		},
		(options) => {
			capturedBody = options.body;
			return { success: true, mode: 'now' };
		},
	) as never);

	assertEqual(capturedBody, {
		content: 'Live now',
		platforms: ['BLUESKY', 'X'],
		mode: 'now',
		timezone: 'UTC',
		firstReply: 'Read more at example.com',
		threadPosts: ['Post two', 'Post three'],
		platformVersions: { BLUESKY: 'Short Bluesky text' },
		idempotencyKey: 'source-1',
	}, 'Post Now must send mode now without scheduledFor, and only versions for selected platforms');
}

async function testInstagramDestinations() {
	const bodies: Record<string, unknown>[] = [];
	const request = (options: IHttpRequestOptions) => {
		bodies.push(options.body as Record<string, unknown>);
		return { success: true };
	};
	const base = {
		operation: 'scheduleNote',
		content: 'Photo day',
		imageUrls: 'https://cdn.example.com/photo.jpg',
		scheduledFor: '2026-08-22T16:48:07.475+02:00',
		idempotencyKey: 'source-1',
		instagramDestinations: {
			destination: [
				{ accountId: ' ig_1 ', caption: ' Caption for the brand account ' },
				{ accountId: 'ig_2', caption: '   ' },
				{ accountId: '' },
			],
		},
	};

	await new Narrareach().execute.call(
		executionContext({ ...base, notePlatforms: ['INSTAGRAM'] }, request) as never,
	);
	await new Narrareach().execute.call(
		executionContext({ ...base, notePlatforms: ['X'] }, request) as never,
	);

	assertEqual(bodies[0].instagramDestinations, [
		{ accountId: 'ig_1', caption: 'Caption for the brand account' },
		{ accountId: 'ig_2' },
	], 'Instagram destinations must be sent as [{ accountId, caption? }] with blank captions omitted');
	assert(
		!('instagramDestinations' in bodies[1]),
		'Instagram destinations must be sent only when Instagram is selected',
	);
}

async function testArticlePlatformSchedulesAndOptions() {
	let capturedBody: unknown;
	await new Narrareach().execute.call(executionContext(
		{
			operation: 'scheduleArticle',
			articleSource: 'draft',
			draftId: ' draft_1 ',
			title: 'Hidden stale title',
			contentHtml: '<p>Hidden stale body</p>',
			paywallMarker: '{{NARRAREACH_PAYWALL}}',
			articlePlatforms: ['MEDIUM', 'LINKEDIN'],
			articleScheduleMode: 'perPlatform',
			scheduledFor: '2026-08-22T16:48:07.475+02:00',
			platformSchedules: {
				schedule: [
					{ platform: 'MEDIUM', scheduledFor: '2026-09-01T09:00:00.000Z' },
					{ platform: 'LINKEDIN', scheduledFor: '2026-09-02T09:00:00.000Z' },
				],
			},
			timezone: 'Europe/London',
			idempotencyKey: 'source-1',
			articleOptions: {
				addSearchMetadata: true,
				mediumPublicationId: 'pub_1',
				mediumNotifyFollowers: true,
				originalArticle: ' https://example.com/story ',
				linkedinPublicationType: 'newsletter',
				linkedinAuthorUrn: 'urn:li:fsd_profile:abc',
				linkedinNewsletterUrn: 'urn:li:fsd_contentSeries:xyz',
				linkedinShareCommentary: 'New issue',
				substackConnectionId: 'stale_substack_connection',
			},
		},
		(options) => {
			capturedBody = options.body;
			return { success: true };
		},
	) as never);

	assertEqual(capturedBody, {
		draftId: 'draft_1',
		platforms: ['MEDIUM', 'LINKEDIN'],
		platformSchedules: [
			{ platform: 'MEDIUM', scheduledFor: '2026-09-01T09:00:00.000Z' },
			{ platform: 'LINKEDIN', scheduledFor: '2026-09-02T09:00:00.000Z' },
		],
		timezone: 'Europe/London',
		sendToNewsletter: false,
		addSearchMetadata: true,
		mediumPublicationId: 'pub_1',
		mediumNotifyFollowers: true,
		originalArticle: 'https://example.com/story',
		linkedinPublicationType: 'newsletter',
		linkedinAuthorUrn: 'urn:li:fsd_profile:abc',
		linkedinNewsletterUrn: 'urn:li:fsd_contentSeries:xyz',
		linkedinShareCommentary: 'New issue',
		idempotencyKey: 'source-1',
	}, 'Per-platform article schedules must replace scheduledFor, use draftId alone, and send only fields for selected platforms');

	let articleTypeBody: unknown;
	await new Narrareach().execute.call(executionContext(
		{
			operation: 'scheduleArticle',
			title: 'Launch',
			contentHtml: '<p>Body</p>',
			articlePlatforms: ['LINKEDIN'],
			scheduledFor: '2026-09-02T09:00:00.000Z',
			idempotencyKey: 'source-2',
			articleOptions: {
				linkedinPublicationType: 'article',
				linkedinNewsletterUrn: 'urn:li:fsd_contentSeries:stale',
			},
		},
		(options) => {
			articleTypeBody = options.body;
			return { success: true };
		},
	) as never);
	assert(
		(articleTypeBody as Record<string, unknown>).linkedinPublicationType === 'article'
			&& !('linkedinNewsletterUrn' in (articleTypeBody as Record<string, unknown>)),
		'A newsletter left over from switching back to Article must not be sent',
	);

	let missingSchedulesError: unknown;
	try {
		await new Narrareach().execute.call(executionContext(
			{
				operation: 'scheduleArticle',
				title: 'Launch',
				contentHtml: '<p>Body</p>',
				articlePlatforms: ['SUBSTACK'],
				articleScheduleMode: 'perPlatform',
				idempotencyKey: 'source-1',
			},
			() => { throw new Error('no request may be sent without platform schedules'); },
		) as never);
	} catch (error) {
		missingSchedulesError = error;
	}
	assert(
		missingSchedulesError instanceof Error
			&& missingSchedulesError.message.includes('Platform Schedules'),
		'Per-platform timing without rows must fail before calling the API',
	);
}

async function testNoteCancelConfirmUncertain() {
	const urls: unknown[] = [];
	const request = (options: IHttpRequestOptions) => {
		urls.push(`${options.method} ${options.url}`);
		return { success: true };
	};

	await new Narrareach().execute.call(executionContext({
		operation: 'cancel',
		mutableResource: 'note',
		id: 'note-1',
		confirmUncertain: true,
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'cancel',
		mutableResource: 'note',
		id: 'note-1',
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'cancel',
		mutableResource: 'article',
		id: 'article-1',
		confirmUncertain: true,
	}, request) as never);

	assertEqual(urls, [
		'DELETE https://www.narrareach.com/api/v1/notes/note-1?confirm_uncertain=true',
		'DELETE https://www.narrareach.com/api/v1/notes/note-1',
		'DELETE https://www.narrareach.com/api/v1/article-schedules/article-1',
	], 'confirm_uncertain must be sent only for confirmed Note cancellations');
}

function loadOptionsContext(
	parameters: Record<string, unknown>,
	response: unknown,
	requests: IHttpRequestOptions[],
) {
	return {
		getCurrentNodeParameter: (path: string) => parameters[path],
		getCredentials: async () => ({ apiToken: 'nrr_api_test', baseUrl: 'https://www.narrareach.com/' }),
		helpers: {
			httpRequestWithAuthentication: async function (
				this: unknown,
				credentialType: string,
				options: IHttpRequestOptions,
			) {
				assert(credentialType === 'narrareachApi', 'lookups must use Narrareach credentials');
				requests.push(options);
				return response;
			},
		},
	};
}

async function testLoadOptionsLookups() {
	const requests: IHttpRequestOptions[] = [];
	const pages = await getLinkedInPages.call(loadOptionsContext(
		{ linkedInAccountId: 'acct_1' },
		{
			success: true,
			destinations: [
				{ accountId: 'acct_1', label: 'Ada Lovelace', kind: 'profile' },
				{ accountId: 'acct_1', organizationUrn: 'urn:li:organization:1', label: 'Analytical Engines', kind: 'page' },
				{ accountId: 'acct_2', organizationUrn: 'urn:li:organization:2', label: 'Other Account Page', kind: 'page' },
			],
		},
		requests,
	) as never);
	assertEqual(pages, [
		{ name: 'None (Post as the Profile)', value: '' },
		{ name: 'Analytical Engines', value: 'urn:li:organization:1' },
	], 'LinkedIn Page lookup must list only Pages for the selected account');

	const missingAccountRequests: IHttpRequestOptions[] = [];
	const missingAccountPages = await getLinkedInPages.call(loadOptionsContext(
		{ linkedInAccountId: '   ' },
		{ destinations: [{ accountId: 'acct_1', organizationUrn: 'urn:li:organization:1', label: 'Page' }] },
		missingAccountRequests,
	) as never);
	assertEqual(missingAccountPages, [{ name: 'None (Post as the Profile)', value: '' }], 'Pages require an explicit account selection');
	assertEqual(missingAccountRequests, [], 'Do not fetch Pages before an account is selected');

	const publications = await getMediumPublications.call(loadOptionsContext(
		{},
		{
			success: true,
			connected: true,
			publications: [
				{ id: 'pub_1', name: 'Better Programming', slug: 'better', avatarId: null, canPublish: true },
				{ id: 'pub_2', name: 'Writers Only', slug: 'writers', avatarId: null, canPublish: false },
			],
		},
		requests,
	) as never);
	assertEqual(publications, [
		{ name: 'Personal Profile', value: '' },
		{ name: 'Better Programming', value: 'pub_1' },
		{ name: 'Writers Only (submitted for editor review)', value: 'pub_2' },
	], 'Medium publication lookup must keep the personal profile and flag review-only publications');

	const instagram = await getInstagramDestinations.call(loadOptionsContext(
		{},
		{
			success: true,
			destinations: [
				{ accountId: 'ig_1', label: '@studio', isDefault: true, available: true },
				{ accountId: 'ig_2', label: '@archive', isDefault: false, available: false },
			],
		},
		requests,
	) as never);
	assertEqual(instagram, [
		{ name: '@studio (default)', value: 'ig_1' },
	], 'Instagram lookup must leave out accounts the plan cannot post to');

	assertEqual(requests.map((options) => `${options.method} ${options.url}`), [
		'GET https://www.narrareach.com/api/v1/linkedin/destinations',
		'GET https://www.narrareach.com/api/v1/medium/publications',
		'GET https://www.narrareach.com/api/v1/instagram/destinations',
	], 'Lookups must call the public GET routes');
	assert(
		requests.every((options) => (options.headers as Record<string, string>)['x-narrareach-client'] === 'n8n-nodes-narrareach/0.15.0'),
		'Lookups must identify the n8n client',
	);
}

const clientHeaders = { 'x-narrareach-client': 'n8n-nodes-narrareach/0.15.0' };

async function testListReaderActivities() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { success: true, activities: [], page: { nextCursor: null, hasMore: false } };
	};

	await new Narrareach().execute.call(executionContext({
		operation: 'listReaderActivities',
		activityState: 'history',
		activityConnectionId: ' conn_1 ',
		readerActivityOptions: { type: 'comment', sort: 'relevance', cursor: 'cursor/2', limit: 25 },
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'listReaderActivities',
		activityConnectionId: '',
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'listReaderActivities',
		activityConnectionId: '',
		readerActivityOptions: { platform: 'all' },
	}, request) as never);

	assertEqual(requests, [
		{
			method: 'GET',
			url: 'https://www.narrareach.com/api/v1/reader-activities?state=history&type=comment&sort=relevance&cursor=cursor%2F2&limit=25&substackConnectionId=conn_1',
			json: true,
			headers: clientHeaders,
		},
		{
			method: 'GET',
			url: 'https://www.narrareach.com/api/v1/reader-activities?state=inbox',
			json: true,
			headers: clientHeaders,
		},
		{
			method: 'GET',
			url: 'https://www.narrareach.com/api/v1/reader-activities?state=inbox&platform=all',
			json: true,
			headers: clientHeaders,
		},
	], 'List Reader Activities must send only the query parameters that are set');
}

async function testConversations() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { success: true, conversations: [], page: { nextCursor: null, hasMore: false } };
	};
	await new Narrareach().execute.call(executionContext({ operation: 'listConversations' }, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'listConversations',
		conversationState: 'history',
		conversationPlatform: 'substack',
		conversationKind: 'group',
		conversationOptions: { cursor: 'c/2', limit: 100 },
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'getConversation',
		conversationId: ' dmc/1 ',
		conversationOptions: { limit: 10 },
	}, request) as never);
	assertEqual(requests.map((options) => options.url), [
		'https://www.narrareach.com/api/v1/conversations?state=inbox&platform=all&kind=all',
		'https://www.narrareach.com/api/v1/conversations?cursor=c%2F2&limit=50&state=history&platform=substack&kind=group',
		'https://www.narrareach.com/api/v1/conversations/dmc%2F1?limit=10',
	], 'conversation reads send the set query values, cap List at 50, and encode the id');
	assert(requests.every((options) => options.method === 'GET' && !options.body), 'conversation reads are GETs with no body');
}

async function testConversationReplies() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { success: true, draft: { id: 'd1', updatedAt: '2026-11-11T12:00:00.000Z', status: 'PENDING_REVIEW' } };
	};
	await new Narrareach().execute.call(executionContext({ operation: 'draftConversationReply', conversationId: ' dmc/1 ', conversationReplyText: '  ' }, request) as never);
	await new Narrareach().execute.call(executionContext({ operation: 'draftConversationReply', conversationId: 'dmc1', conversationReplyText: 'Thanks!' }, request) as never);
	await new Narrareach().execute.call(executionContext({ operation: 'updateConversationReply', conversationReplyDraftId: 'd1', conversationReplyNewText: 'Thanks so much!', conversationReplyUpdatedAt: '2026-11-11T12:00:00.000Z' }, request) as never);
	await new Narrareach().execute.call(executionContext({ operation: 'sendConversationReply', conversationReplyDraftId: 'd1', conversationReplyUpdatedAt: '2026-11-11T12:00:00.000Z' }, request) as never);
	assertEqual(requests.map((options) => `${options.method} ${options.url}`), [
		'POST https://www.narrareach.com/api/v1/conversations/dmc%2F1/reply-drafts',
		'POST https://www.narrareach.com/api/v1/conversations/dmc1/reply-drafts',
		'PATCH https://www.narrareach.com/api/v1/conversation-reply-drafts/d1',
		'POST https://www.narrareach.com/api/v1/conversation-reply-drafts/d1/send',
	], 'reply operations use the public reply-draft routes');
	assertEqual(requests.map((options) => JSON.stringify(options.body)), [
		'{}',
		'{"text":"Thanks!"}',
		'{"text":"Thanks so much!","expectedUpdatedAt":"2026-11-11T12:00:00.000Z"}',
		'{"expectedUpdatedAt":"2026-11-11T12:00:00.000Z"}',
	], 'an empty reply text asks for a suggestion; send carries only the revision');
}

async function testUpdateReaderActivity() {
	let capturedRequest: IHttpRequestOptions | null = null;
	await new Narrareach().execute.call(executionContext({
		operation: 'updateReaderActivity',
		activityId: 'activity/1',
		triageState: 'HISTORY',
		activityConnectionId: 'conn_1',
	}, (options) => {
		capturedRequest = options;
		return { success: true };
	}) as never);

	assertEqual(capturedRequest, {
		method: 'PATCH',
		url: 'https://www.narrareach.com/api/v1/reader-activities/activity%2F1?substackConnectionId=conn_1',
		json: true,
		headers: clientHeaders,
		body: { triageState: 'HISTORY' },
	}, 'Update Reader Activity must PATCH the triage state');
}

async function testReplyToReaderActivity() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { success: true };
	};
	const base = {
		operation: 'replyToReaderActivity',
		activityId: 'activity-1',
		replyText: 'Thanks for reading!',
	};

	await new Narrareach().execute.call(
		executionContext({ ...base, idempotencyKey: ' comment-1 ' }, request) as never,
	);
	for (const idempotencyKey of ['', '   ']) {
		let rejected = false;
		try {
			await new Narrareach().execute.call(executionContext({ ...base, idempotencyKey }, request) as never);
		} catch {
			rejected = true;
		}
		assert(rejected, 'Blank reply keys must fail before sending a request');
	}
	const failedItems = await new Narrareach().execute.call(executionContext({ ...base, idempotencyKey: ' ' }, request, true) as never);
	assert(Boolean(failedItems[0][0].error), 'Continue on fail must return an item error for a blank reply key');

	assertEqual(requests, [
		{
			method: 'POST',
			url: 'https://www.narrareach.com/api/v1/reader-activities/activity-1/replies',
			json: true,
			headers: clientHeaders,
			body: { text: 'Thanks for reading!', idempotencyKey: 'comment-1' },
		},
	], 'Reply must send the text and a trimmed idempotency key in the body, never an Idempotency-Key header');
}

async function testGetStatsOutcomes() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { success: true };
	};

	await new Narrareach().execute.call(executionContext({
		operation: 'getStatsOutcomes',
		statsPeriod: 'custom',
		statsFrom: '2026-09-01',
		statsTo: '2026-09-30',
		statsOptions: {
			platforms: ['SUBSTACK', 'LINKEDIN'],
			contentTypes: ['note', 'social_post'],
			publicationId: 'pub_1',
		},
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'getStatsOutcomes',
		statsPeriod: '7d',
		statsFrom: '2026-09-01',
		statsTo: '2026-09-30',
		statsOptions: { platforms: [] },
	}, request) as never);

	assertEqual(requests, [
		{
			method: 'GET',
			url: 'https://www.narrareach.com/api/v1/stats/outcomes?period=custom&from=2026-09-01&to=2026-09-30&platforms=SUBSTACK%2CLINKEDIN&contentTypes=note%2Csocial_post&publicationId=pub_1',
			json: true,
			headers: clientHeaders,
		},
		{
			method: 'GET',
			url: 'https://www.narrareach.com/api/v1/stats/outcomes?period=7d',
			json: true,
			headers: clientHeaders,
		},
	], 'Stats Outcomes must send from and to only for a custom period and omit empty filters');
}

async function testTranscripts() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { status: 'processing', transcriptId: 'tr_1', pollAfterSeconds: 20 };
	};
	const output = await new Narrareach().execute.call(executionContext({
		operation: 'getTranscript',
		transcriptUrl: ' https://feeds.example.com/show.xml ',
		transcriptOptions: { episode: 'Episode 12', maxChars: 1000 },
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'getTranscript',
		transcriptUrl: 'https://store.supabase.co/storage/v1/object/public/editor-assets/notes-video/u/a.mp3',
		transcriptOptions: { isUpload: true },
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'getTranscriptStatus',
		transcriptId: 'tr/1',
		transcriptStatusOptions: {},
	}, request) as never);

	assertEqual(requests, [
		{
			method: 'POST',
			url: 'https://www.narrareach.com/api/v1/transcripts',
			json: true,
			headers: clientHeaders,
			body: { url: 'https://feeds.example.com/show.xml', episode: 'Episode 12', maxChars: 1000 },
		},
		{
			method: 'POST',
			url: 'https://www.narrareach.com/api/v1/transcripts',
			json: true,
			headers: clientHeaders,
			body: { uploadUrl: 'https://store.supabase.co/storage/v1/object/public/editor-assets/notes-video/u/a.mp3' },
		},
		{
			method: 'GET',
			url: 'https://www.narrareach.com/api/v1/transcripts/tr%2F1',
			json: true,
			headers: clientHeaders,
		},
	], 'Get Transcript must send url or uploadUrl with only the fields set; status must encode the id');
	assert(output[0][0].json.transcriptId === 'tr_1', 'a processing transcript must pass its id to the next node');
}

async function testListTopicSuggestions() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return { pillars: [], recommendations: [], emptyReason: 'refreshing' };
	};
	const output = await new Narrareach().execute.call(executionContext({
		operation: 'listTopicSuggestions',
		topicOptions: { pillarId: ' tag:ai ', suggestionCount: 5 },
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'listTopicSuggestions',
		topicOptions: {},
	}, request) as never);
	assertEqual(requests, [
		{ method: 'GET', url: 'https://www.narrareach.com/api/v1/topics?pillar=tag%3Aai&limit=5', json: true, headers: clientHeaders },
		{ method: 'GET', url: 'https://www.narrareach.com/api/v1/topics', json: true, headers: clientHeaders },
	], 'List Topic Suggestions must send only the filters that are set');
	assert(output[0][0].json.emptyReason === 'refreshing', 'an empty result keeps its reason for the next node');
}

async function testListSavedPosts() {
	const requests: IHttpRequestOptions[] = [];
	const request = (options: IHttpRequestOptions) => {
		requests.push(options);
		return {
			success: true,
			posts: [{ id: 'substack-saved:p-1', source: 'substack_saved', platform: 'SUBSTACK' }],
			page: { nextCursor: 'c2F2ZWQ6MjU', hasMore: true },
			sources: { substack: { status: 'needs_reconnect', message: 'Reconnect Substack in Narrareach.' }, narrareach: { itemCount: 0, hasMore: false } },
		};
	};
	const output = await new Narrareach().execute.call(executionContext({
		operation: 'listSavedPosts',
		savedPostOptions: { limit: 10, cursor: ' c2F2ZWQ6MjU ', kind: 'notes', platform: 'SUBSTACK', tag: ' ' },
	}, request) as never);
	await new Narrareach().execute.call(executionContext({
		operation: 'listSavedPosts',
		savedPostOptions: { kind: 'all' },
	}, request) as never);
	assertEqual(requests, [
		{ method: 'GET', url: 'https://www.narrareach.com/api/v1/saved-posts?limit=10&cursor=c2F2ZWQ6MjU&kind=notes&platform=SUBSTACK', json: true, headers: clientHeaders },
		{ method: 'GET', url: 'https://www.narrareach.com/api/v1/saved-posts', json: true, headers: clientHeaders },
	], 'List Saved Posts must send only the filters that are set');
	const result = output[0][0].json as { page: { nextCursor: string }; sources: { substack: { status: string } } };
	assert(result.page.nextCursor === 'c2F2ZWQ6MjU', 'the next cursor must reach the next node');
	assert(result.sources.substack.status === 'needs_reconnect', 'the Substack source status must reach the next node');
}

async function testSubstackVerificationHandoff() {
	const context = executionContext({ operation: 'scheduleArticle', articleSource: 'draft', draftId: 'saved-draft', articlePlatforms: ['SUBSTACK'] }, () => {
		throw { response: { status: 409, data: { error: { code: 'SUBSTACK_REAUTHENTICATION_REQUIRED',
			message: 'Substack needs you to confirm it’s you.', details: { verification: { connectionId: 'connection-1', draftId: 'saved-draft', tool: 'verify_substack', endpoint: '/api/v1/substack/verification', action: 'status' } } } } } };
	});
	const output = await new Narrareach().execute.call(context as never);
	assert(output[0][0].json.status === 'verification_required', 'a code challenge must pause the workflow with an explicit state');
	assert(output[0][0].json.deliveryConfirmed === false, 'code needed must not mean scheduled');
	assert((output[0][0].json.verification as {connectionId: string}).connectionId === 'connection-1', 'the next node needs the exact challenged connection');
	assert((output[0][0].json.verification as {draftId: string}).draftId === 'saved-draft', 'keep the saved draft for the retry');
}

async function testRescheduleWaitingForCode() {
	const message = 'To comply with Substack\'s Terms of Use, your changes need a code before they go live. The article keeps its current time until the code is entered.';
	const context = executionContext({ operation: 'reschedule', mutableResource: 'article', id: 'post-1', scheduledFor: '2026-11-02T15:00:00Z', timezone: 'UTC' }, (options) => {
		assert(options.method === 'PATCH' && String(options.url).endsWith('/api/v1/article-schedules/post-1'), 'reschedule uses the article schedule route');
		throw { response: { status: 409, data: { error: { code: 'SUBSTACK_REAUTHENTICATION_REQUIRED', message,
			details: { scheduleChangePending: true, notice: 'To comply with Substack\'s Terms of Use, your changes need a code before they go live.',
				scheduledPostId: 'post-1', keptScheduledFor: '2026-11-01T15:00:00.000Z', requestedScheduledFor: '2026-11-02T15:00:00.000Z',
				verification: { connectionId: 'connection-1', scheduledPostId: 'post-1', action: 'status' } } } } } };
	});
	const output = await new Narrareach().execute.call(context as never);
	const json = output[0][0].json as Record<string, unknown>;
	assert(json.status === 'verification_required' && json.deliveryConfirmed === false, 'a waiting change is not a saved time');
	assert(json.message === message, 'the server message leads with the approved notice');
	assert(json.scheduleChangePending === true, 'the workflow can tell the change is recorded');
	assert(json.keptScheduledFor === '2026-11-01T15:00:00.000Z' && json.requestedScheduledFor === '2026-11-02T15:00:00.000Z', 'both times are returned');
	const verification = json.verification as Record<string, unknown>;
	assert(verification.connectionId === 'connection-1', 'the challenged connection');
	assert(verification.scheduledPostId === 'post-1', 'Confirm Substack Connection resumes this article');

	// Other code refusals keep the existing message and fields.
	const generic = executionContext({ operation: 'reschedule', mutableResource: 'article', id: 'post-2', scheduledFor: '2026-11-02T15:00:00Z', timezone: 'UTC' }, () => {
		throw { response: { status: 409, data: { error: { code: 'SUBSTACK_REAUTHENTICATION_REQUIRED', message: 'Substack needs you to confirm it’s you.',
			details: { verification: { connectionId: 'connection-1' } } } } } };
	});
	const genericJson = (await new Narrareach().execute.call(generic as never))[0][0].json as Record<string, unknown>;
	assert(genericJson.scheduleChangePending === undefined, 'no pending change without the server saying so');
	assert(String(genericJson.message).startsWith('Substack needs a verification code'), 'the generic message is unchanged');
}

async function testVerificationErrorsDoNotExposeCodes() {
	for (const responseError of [false, true]) {
		for (const continueOnFail of [false, true]) {
			const context = executionContext({ operation: 'verifySubstack', verificationAction: 'complete',
				verificationConnectionId: 'connection-1', verificationId: 'request-1', verificationCode: '123456' }, () => {
				const error = new Error('Unexpected response for code 123456');
				Object.assign(error, { request: { body: { code: '123456' } }, ...(responseError ? { response: { status: 502, data: '123456' } } : {}) });
				throw error;
			}, continueOnFail);
			context.getInputData = () => [{ json: { sourceId: '123456' } }];
			let result: unknown;
			try { result = await new Narrareach().execute.call(context as never); } catch (error) { result = error; }
			assert(!JSON.stringify(result).includes('123456'), 'unknown verification errors must not expose codes or input data');
			assert(JSON.stringify(result).includes('Check the code request'), 'unknown failures must explain the safe next step');
		}
	}
}

async function testSubstackVerification() {
	for (const action of ['status', 'start', 'complete', 'cancel']) {
		let captured: IHttpRequestOptions | undefined;
		const response = { connectionId: 'connection-1', publication: 'writer', deliveryConfirmed: false, message: 'Enter your code here.' };
		const context = executionContext({ operation: 'verifySubstack', verificationAction: action,
			verificationConnectionId: 'connection-1', verificationId: 'request-1', verificationCode: '123456' }, options => { captured = options; return response; });
		const output = await new Narrareach().execute.call(context as never);
		assert(captured?.url === 'https://www.narrareach.com/api/v1/substack/verification', 'verification must stay in the authenticated workflow');
		assertEqual(captured?.body, { action, connectionId: 'connection-1',
			...(['complete', 'cancel'].includes(action) ? { id: 'request-1' } : {}),
			...(action === 'complete' ? { code: '123456' } : {}),
		}, 'only code submission may carry a code, including with stale fields');
		assertEqual(output[0][0].json, response, 'verification must preserve the plain prompt and delivery status');
	}
}

async function run() {
	await testSubscriberOnlyArticleExecution();
	await testPaidArticleWithoutEmail();
	await testAcceptedArticleVerification();
	await testSubstackVerification();
	await testVerificationErrorsDoNotExposeCodes();
	await testSubstackVerificationHandoff();
	await testRescheduleWaitingForCode();
	await testSuccessfulArticleStatusVerificationHandoff();
	await testVerificationConnectionFallback();
	testSubstackAudienceMapping();
	testSoleSubstackPublicationCanBeOmitted();
	testArticleVideoCompatibilityNotice();
	testPaywallMarkerIsDiscoverable();
	await testScheduleArticleExecution();
	await testScheduleArticleOmitsStalePaywallMarkerWithoutSubstack();
	await testScheduleNoteExecution();
	await testScheduleNoteLinkedInDestination();
	await testArticleStatusAndCancelExecution();
	await testSubstackDeliveryStatusExecution();
	await testApiErrorPropagation();
	await testPostNoteNow();
	await testInstagramDestinations();
	await testArticlePlatformSchedulesAndOptions();
	await testNoteCancelConfirmUncertain();
	await testLoadOptionsLookups();
	await testListReaderActivities();
	await testUpdateReaderActivity();
	await testReplyToReaderActivity();
	await testGetStatsOutcomes();
	await testTranscripts();
	await testListTopicSuggestions();
	await testListSavedPosts();
	await testConversations();
	await testConversationReplies();
}

run().catch((error: unknown) => {
	throw error;
});
