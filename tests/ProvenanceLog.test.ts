import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV, bufferCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_ARTIFACT_ID = 101;
const ERR_EVENT_LIMIT_EXCEEDED = 102;
const ERR_INVALID_EVENT_TYPE = 103;
const ERR_INVALID_DETAILS = 104;
const ERR_INVALID_TIMESTAMP = 105;
const ERR_AUTHORITY_NOT_VERIFIED = 106;
const ERR_INVALID_CALLER = 107;
const ERR_INVALID_EVENT_INDEX = 109;
const ERR_MAX_EVENTS_EXCEEDED = 110;

interface ProvenanceEvent {
  eventType: string;
  timestamp: number;
  actor: string;
  details: string;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class ProvenanceLogMock {
  state: {
    nextEventId: number;
    maxEvents: number;
    authorityContract: string | null;
    provenanceEvents: Map<string, ProvenanceEvent>;
    artifactEventCount: Map<string, number>;
    eventIndex: Map<string, number[]>;
  } = {
    nextEventId: 0,
    maxEvents: 10000,
    authorityContract: null,
    provenanceEvents: new Map(),
    artifactEventCount: new Map(),
    eventIndex: new Map(),
  };
  blockHeight: number = 0;
  caller: string = "ST1TEST";
  authorities: Set<string> = new Set(["ST1TEST"]);

  constructor() {
    this.reset();
  }

  reset() {
    this.state = {
      nextEventId: 0,
      maxEvents: 10000,
      authorityContract: null,
      provenanceEvents: new Map(),
      artifactEventCount: new Map(),
      eventIndex: new Map(),
    };
    this.blockHeight = 0;
    this.caller = "ST1TEST";
    this.authorities = new Set(["ST1TEST"]);
  }

  setAuthorityContract(contractPrincipal: string): Result<boolean> {
    if (contractPrincipal === "SP000000000000000000002Q6VF78") return { ok: false, value: false };
    if (this.state.authorityContract !== null) return { ok: false, value: false };
    this.state.authorityContract = contractPrincipal;
    return { ok: true, value: true };
  }

  logEvent(artifactId: Buffer, eventType: string, details: string): Result<number> {
    if (this.state.nextEventId >= this.state.maxEvents) return { ok: false, value: ERR_MAX_EVENTS_EXCEEDED };
    if (artifactId.length === 0) return { ok: false, value: ERR_INVALID_ARTIFACT_ID };
    if (!["registration", "transfer", "verification", "blacklist", "dispute"].includes(eventType)) return { ok: false, value: ERR_INVALID_EVENT_TYPE };
    if (details.length === 0 || details.length > 256) return { ok: false, value: ERR_INVALID_DETAILS };
    if (!this.state.authorityContract) return { ok: false, value: ERR_AUTHORITY_NOT_VERIFIED };
    if (this.caller === "SP000000000000000000002Q6VF78") return { ok: false, value: ERR_INVALID_CALLER };
    
    const eventCount = this.state.artifactEventCount.get(artifactId.toString("hex")) || 0;
    if (eventCount >= 1000) return { ok: false, value: ERR_EVENT_LIMIT_EXCEEDED };
    
    const eventId = this.state.nextEventId;
    const eventKey = `${artifactId.toString("hex")}-${eventId}`;
    this.state.provenanceEvents.set(eventKey, { eventType, timestamp: this.blockHeight, actor: this.caller, details });
    this.state.artifactEventCount.set(artifactId.toString("hex"), eventCount + 1);
    const eventList = this.state.eventIndex.get(artifactId.toString("hex")) || [];
    this.state.eventIndex.set(artifactId.toString("hex"), [...eventList, eventId]);
    this.state.nextEventId++;
    return { ok: true, value: eventId };
  }

  getEvent(artifactId: Buffer, eventId: number): ProvenanceEvent | null {
    return this.state.provenanceEvents.get(`${artifactId.toString("hex")}-${eventId}`) || null;
  }

  updateEventDetails(artifactId: Buffer, eventId: number, newDetails: string): Result<boolean> {
    const eventKey = `${artifactId.toString("hex")}-${eventId}`;
    const event = this.state.provenanceEvents.get(eventKey);
    if (!event) return { ok: false, value: false };
    if (event.actor !== this.caller) return { ok: false, value: false };
    if (newDetails.length === 0 || newDetails.length > 256) return { ok: false, value: false };
    this.state.provenanceEvents.set(eventKey, { ...event, details: newDetails, timestamp: this.blockHeight });
    return { ok: true, value: true };
  }

  getEventCount(artifactId: Buffer): Result<number> {
    return { ok: true, value: this.state.artifactEventCount.get(artifactId.toString("hex")) || 0 };
  }

  getEventList(artifactId: Buffer): Result<number[]> {
    return { ok: true, value: this.state.eventIndex.get(artifactId.toString("hex")) || [] };
  }

  getTotalEvents(): Result<number> {
    return { ok: true, value: this.state.nextEventId };
  }

  setMaxEvents(newMax: number): Result<boolean> {
    if (newMax <= 0) return { ok: false, value: false };
    if (!this.state.authorityContract) return { ok: false, value: false };
    this.state.maxEvents = newMax;
    return { ok: true, value: true };
  }
}

describe("ProvenanceLog", () => {
  let contract: ProvenanceLogMock;
  const artifactId = Buffer.from("a".repeat(32), "hex");

  beforeEach(() => {
    contract = new ProvenanceLogMock();
    contract.reset();
  });

  it("logs event successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.logEvent(artifactId, "registration", "Artifact registered");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const event = contract.getEvent(artifactId, 0);
    expect(event?.eventType).toBe("registration");
    expect(event?.details).toBe("Artifact registered");
    expect(event?.actor).toBe("ST1TEST");
    expect(event?.timestamp).toBe(0);
  });

  it("rejects invalid event type", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.logEvent(artifactId, "invalid", "Invalid event");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_EVENT_TYPE);
  });

  it("rejects invalid artifact id", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.logEvent(Buffer.from(""), "registration", "Invalid artifact");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_ARTIFACT_ID);
  });

  it("rejects invalid caller", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.caller = "SP000000000000000000002Q6VF78";
    const result = contract.logEvent(artifactId, "registration", "Invalid caller");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CALLER);
  });

  it("rejects event without authority contract", () => {
    const result = contract.logEvent(artifactId, "registration", "No authority");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_AUTHORITY_NOT_VERIFIED);
  });

  it("updates event details successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.logEvent(artifactId, "registration", "Initial details");
    const result = contract.updateEventDetails(artifactId, 0, "Updated details");
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const event = contract.getEvent(artifactId, 0);
    expect(event?.details).toBe("Updated details");
  });

  it("rejects update by non-actor", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.logEvent(artifactId, "registration", "Initial details");
    contract.caller = "ST3FAKE";
    const result = contract.updateEventDetails(artifactId, 0, "Unauthorized update");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("rejects invalid event index", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.updateEventDetails(artifactId, 99, "Non-existent event");
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });

  it("gets event count correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.logEvent(artifactId, "registration", "Event 1");
    contract.logEvent(artifactId, "transfer", "Event 2");
    const result = contract.getEventCount(artifactId);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });

  it("gets event list correctly", () => {
    contract.setAuthorityContract("ST2TEST");
    contract.logEvent(artifactId, "registration", "Event 1");
    contract.logEvent(artifactId, "transfer", "Event 2");
    const result = contract.getEventList(artifactId);
    expect(result.ok).toBe(true);
    expect(result.value).toEqual([0, 1]);
  });

  it("sets max events successfully", () => {
    contract.setAuthorityContract("ST2TEST");
    const result = contract.setMaxEvents(5000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.maxEvents).toBe(5000);
  });

  it("rejects max events change without authority", () => {
    const result = contract.setMaxEvents(5000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(false);
  });
});