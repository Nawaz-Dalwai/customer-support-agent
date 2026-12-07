// Server-only: where approvals live. Upstash Redis when configured (production), otherwise an
// in-memory store kept on globalThis so it survives hot reloads in local development.
// Every sandbox key expires SANDBOX_TTL_DAYS after its last write.
import { getRedis } from "@/app/lib/access";
import {
  MemoryApprovalStore,
  SANDBOX_TTL_DAYS,
  type ApprovalRequest,
  type ApprovalStore,
  type AuditEvent,
} from "@/app/lib/approvals";
import type { QueueTicket } from "@/app/lib/queue";

const TTL_SECONDS = SANDBOX_TTL_DAYS * 24 * 60 * 60;
const MAX_APPROVALS = 50; // per sandbox
const MAX_AUDIT = 200; // per sandbox
const approvalsKey = (sandboxId: string) => `csa:sbx:${sandboxId}:approvals`;
const auditKey = (sandboxId: string) => `csa:sbx:${sandboxId}:audit`;
const ticketsKey = (sandboxId: string) => `csa:sbx:${sandboxId}:tickets`;
const MAX_TICKETS = 20; // per sandbox; visitors can open 3 a day anyway

const parse = <T,>(v: T | string): T => (typeof v === "string" ? (JSON.parse(v) as T) : v);

class RedisApprovalStore implements ApprovalStore {
  constructor(private redis: NonNullable<ReturnType<typeof getRedis>>) {}

  async listApprovals(sandboxId: string): Promise<ApprovalRequest[]> {
    const raw = (await this.redis.hvals(approvalsKey(sandboxId))) as (ApprovalRequest | string)[];
    return raw.map(parse<ApprovalRequest>).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async saveApproval(approval: ApprovalRequest): Promise<void> {
    const key = approvalsKey(approval.sandbox_id);
    if ((await this.redis.hlen(key)) >= MAX_APPROVALS && !(await this.redis.hexists(key, approval.id))) {
      throw new Error("Too many refund requests in this sandbox");
    }
    await this.redis.hset(key, { [approval.id]: JSON.stringify(approval) });
    await this.redis.expire(key, TTL_SECONDS);
  }

  async appendAudit(sandboxId: string, event: AuditEvent): Promise<void> {
    const key = auditKey(sandboxId);
    await this.redis.lpush(key, JSON.stringify(event));
    await this.redis.ltrim(key, 0, MAX_AUDIT - 1);
    await this.redis.expire(key, TTL_SECONDS);
  }

  async listAudit(sandboxId: string): Promise<AuditEvent[]> {
    const raw = await this.redis.lrange<AuditEvent | string>(auditKey(sandboxId), 0, MAX_AUDIT - 1);
    return raw.map(parse<AuditEvent>);
  }

  async listTickets(sandboxId: string): Promise<QueueTicket[]> {
    const raw = (await this.redis.hvals(ticketsKey(sandboxId))) as (QueueTicket | string)[];
    return raw.map(parse<QueueTicket>);
  }

  async saveTicket(ticket: QueueTicket): Promise<void> {
    const key = ticketsKey(ticket.sandbox_id);
    if ((await this.redis.hlen(key)) >= MAX_TICKETS && !(await this.redis.hexists(key, ticket.id))) {
      throw new Error("Too many tickets in this sandbox");
    }
    await this.redis.hset(key, { [ticket.id]: JSON.stringify(ticket) });
    await this.redis.expire(key, TTL_SECONDS);
  }
}

const globalForStore = globalThis as unknown as { __csaApprovalStore?: ApprovalStore };

export function getApprovalStore(): ApprovalStore {
  const redis = getRedis();
  if (redis) return new RedisApprovalStore(redis);
  globalForStore.__csaApprovalStore ??= new MemoryApprovalStore();
  return globalForStore.__csaApprovalStore;
}
