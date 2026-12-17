saas-whatsapp-omnichannel-expert
Specialized expert skill for designing, architecting, and building a multi-tenant conversational AI SaaS across WhatsApp (Cloud API/BSP), Facebook Messenger, and Instagram Direct. Use when designing multi-tenant schemas, handling Webhooks, Meta Graph API integration, message queuing (Redis/RabbitMQ/Kafka), session state, and agent orchestration.

Instructions
SaaS Multi-tenant Conversational AI Expert (WhatsApp, Facebook & Instagram)
Overview
This skill provides production-grade architectural guidance, multi-tenant patterns, API integration standards, and resilience strategies for building scalable multi-tenant SaaS platforms handling conversational agents on WhatsApp, Facebook Messenger, and Instagram Direct.

Key Architecture & Core Patterns
1. Multi-Tenant Data Isolation Strategy
Row-Level Security / Discriminator (tenant_id): Required on every database entity (Users, Conversations, Messages, Channels, Credentials).
Credential Storage: Encrypt Meta Access Tokens, WhatsApp Phone Number IDs, and BSP API keys per tenant at rest using envelope encryption (e.g., AWS KMS or Vault) before storing in DB.
Webhook Routing: Route incoming Meta webhooks by identifying the target tenant_id via phone number ID (WhatsApp) or Page/Instagram Account ID (Facebook/Instagram).
2. Multi-Channel Webhook Architecture
WhatsApp Cloud API: Process messages, statuses (sent, delivered, read), and interactive button responses.
Facebook Messenger / Instagram Direct: Handle messaging events, quick replies, attachments, and story mentions.
Ingestion Pipeline:
Receive webhook HTTP POST -> Immediately validate signature (X-Hub-Signature-256).
Enqueue payload into high-throughput message queue (Redis Stream, RabbitMQ, or Kafka) partitioned by tenant_id.
Return HTTP 200 OK immediately to Meta (must be < 3 seconds to avoid webhook retries/circuit breakers).
3. Asynchronous Processing & State Machine
Session/State Management: Store active conversation state per (tenant_id, channel, user_id) in Redis with TTL (e.g., 24-hour WhatsApp session window).
Outbound Rate Limiting: Token bucket per tenant channel to comply with Meta Graph API & WhatsApp Cloud API rate limits (e.g., WhatsApp tier limits: 1k, 10k, 100k messaging limits).
Agent Orchestration: Route incoming user messages to LLM pipelines, RAG engines, or human-in-the-loop fallback logic.
Implementation Rules
Webhook Signature Verification:
Always derive HMAC-SHA256 of raw request body using tenant's Meta App Secret. Compare in constant-time (crypto.timingSafeEqual or equivalent) to prevent timing attacks.
Idempotency & Deduplication:
Cache Meta message IDs (wamid.xxx or mid.xxx) in Redis with a 24-hour TTL. Ignore incoming webhooks if message ID was already processed.
24-Hour Messaging Window Compliance:
For WhatsApp: If last user message > 24 hours ago, force system to send Message Templates (approved_template), not freeform messages.
For Facebook/Instagram: Use human agent tags (HUMAN_AGENT) or standard messaging tags within policy windows.
Graceful Failover & Error Handling:
Handle Meta API error codes (e.g., Code 190: Expired OAuth Token; Code 131026: Message undeliverable). Trigger tenant notification / alert on credential expiration.
Common Gotchas & Troubleshooting
Payload Differences: WhatsApp payloads use entry[].changes[].value, while Messenger/Instagram payloads use entry[].messaging[]. Unify into an internal standard CanonicalMessage schema before processing.
Race Conditions: Parallel webhooks from the same user can cause out-of-order agent responses. Lock user conversation key in Redis (redlock) during processing.
Media Ingestion: Meta media URLs are short-lived and require authentication. Immediately fetch and upload media to S3/GCS under tenant-isolated paths (/tenants/{tenant_id}/media/{message_id}).