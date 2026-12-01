import type {
	IDataObject,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
	IPollFunctions,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { NARRAREACH_CLIENT_HEADER } from '../Narrareach/loadOptions';
import { conversationPlatformOptions } from '../Narrareach/Narrareach.node';
import { buildNarrareachRequest } from '../Narrareach/transport';

/** Seen conversations are kept a little longer than the Inbox window, then forgotten. */
const SEEN_RETENTION_MS = 8 * 24 * 60 * 60_000;

type Conversation = IDataObject & { id: string; lastMessageAt: string };
type TriggerState = { seen?: Record<string, string> };

function isConversation(value: unknown): value is Conversation {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const item = value as Record<string, unknown>;
	return typeof item.id === 'string' && typeof item.lastMessageAt === 'string'
		&& !Number.isNaN(Date.parse(item.lastMessageAt));
}

async function readInbox(context: IPollFunctions, platform: string, kind: string, firstPageOnly: boolean): Promise<Conversation[]> {
	const credentials = await context.getCredentials('narrareachApi');
	const baseUrl = String(credentials.baseUrl).replace(/\/$/, '');
	const conversations: Conversation[] = [];
	let cursor: string | undefined;
	const visitedCursors = new Set<string>();
	do {
		const request = buildNarrareachRequest({
			operation: 'listConversations',
			query: { state: 'inbox', platform, kind, limit: 50, cursor },
		});
		const response = await context.helpers.httpRequestWithAuthentication.call(context, 'narrareachApi', {
			method: request.method,
			url: `${baseUrl}${request.path}`,
			json: true,
			headers: { 'x-narrareach-client': NARRAREACH_CLIENT_HEADER },
		}) as { conversations?: unknown[]; page?: { hasMore?: boolean; nextCursor?: string | null } };
		conversations.push(...(response.conversations ?? []).filter(isConversation));
		cursor = response.page?.hasMore && response.page.nextCursor ? response.page.nextCursor : undefined;
		if (firstPageOnly || !cursor) break;
		if (visitedCursors.has(cursor)) throw new NodeOperationError(context.getNode(), 'Narrareach returned a repeated Inbox cursor.');
		visitedCursors.add(cursor);
	} while (cursor);
	return conversations;
}

export class NarrareachTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Narrareach Trigger',
		name: 'narrareachTrigger',
		icon: {
			light: 'file:../../icons/narrareach.svg',
			dark: 'file:../../icons/narrareach.dark.svg',
		},
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["event"]}}',
		description: 'Starts the workflow when a reader sends a new direct message on a connected account',
		defaults: { name: 'Narrareach Trigger' },
		polling: true,
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'narrareachApi', required: true }],
		properties: [
			{
				displayName: 'Event',
				name: 'event',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'New Direct Message',
						value: 'newDirectMessage',
						description: 'A reader wrote the latest message in a conversation. Requires the Revenue Writer plan or above.',
					},
				],
				default: 'newDirectMessage',
			},
			{
				displayName: 'Platform',
				name: 'platform',
				type: 'options',
				options: conversationPlatformOptions,
				default: 'all',
			},
			{
				displayName: 'Type',
				name: 'kind',
				type: 'options',
				options: [
					{ name: 'Direct Messages', value: 'direct', description: 'The writer and one other person' },
					{ name: 'Group Chats', value: 'group', description: 'Chats with two or more other people (Substack)' },
					{ name: 'All', value: 'all', description: 'Direct messages and group chats' },
				],
				default: 'direct',
			},
			{
				displayName: 'Narrareach reads direct messages from the platforms every few minutes (Substack about once an hour), so a message can take that long to start the workflow.',
				name: 'syncNotice',
				type: 'notice',
				default: '',
			},
		],
	};

	async poll(this: IPollFunctions): Promise<INodeExecutionData[][] | null> {
		const platform = this.getNodeParameter('platform', 'all') as string;
		const kind = this.getNodeParameter('kind', 'direct') as string;
		const state = this.getWorkflowStaticData('node') as TriggerState;

		if (this.getMode() === 'manual') {
			const [latest] = await readInbox(this, platform, kind, true);
			return latest ? [this.helpers.returnJsonArray([latest])] : null;
		}

		const conversations = await readInbox(this, platform, kind, false);
		const firstRun = state.seen === undefined;
		const seen = { ...(state.seen ?? {}) };
		const fresh: Conversation[] = [];
		for (const conversation of conversations) {
			const previous = seen[conversation.id];
			// Keyed per conversation, so a message stored late by a slower platform still fires.
			if (previous === undefined || Date.parse(conversation.lastMessageAt) > Date.parse(previous)) {
				if (!firstRun) fresh.push(conversation);
				seen[conversation.id] = conversation.lastMessageAt;
			}
		}
		const cutoff = Date.now() - SEEN_RETENTION_MS;
		for (const [id, at] of Object.entries(seen)) {
			if (Date.parse(at) < cutoff) delete seen[id];
		}
		state.seen = seen;

		if (fresh.length === 0) return null;
		fresh.sort((a, b) => Date.parse(a.lastMessageAt) - Date.parse(b.lastMessageAt));
		return [this.helpers.returnJsonArray(fresh)];
	}
}
